// 仅使用独立的 QA 数据库。验证分页、部门范围、公告和会话在两实例间的一致性。
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { api, login, ok } from './qa-session.mjs';

const id = 'mg' + Date.now().toString().slice(-9);
const admin = await login('admin', '@Admin1234');
const get = (path) => ok(admin, 'system/' + path);
const post = (path, body) => ok(admin, 'system/' + path, body, 'POST');
const put = (path, body) => ok(admin, 'system/' + path, body, 'PUT');
const cleanup = [];
let reader;

async function seed(path, key, field, data) {
  await post(path, data);
  const result = await get(path + '/list?pageSize=100&' + field + '=' + data[field]);
  const item = (result.rows || result.data).find((r) => r[field] === data[field]);
  assert.ok(item?.[key], path + ' seed missing');
  cleanup.unshift(path + '/' + item[key]);
  return item;
}

async function tables(roleId, expected) {
  for (const [path, key] of [
    ['app', 'appId'],
    ['user', 'userId'],
    ['role', 'roleId'],
    ['notice', 'noticeId'],
    ['dict/data', 'dictCode'],
    ['dict/type', 'dictId'],
    ['config', 'configId'],
    ['post', 'postId'],
    ['operlog', 'operId'],
    ['logininfor', 'infoId'],
    ['role/authUser/allocatedList?roleId=' + roleId, 'userId'],
    ['role/authUser/unallocatedList?roleId=' + roleId, 'userId'],
  ]) {
    const prefix = path.includes('?') ? path + '&' : path + '/list?';
    const page = (n) => get(prefix + 'pageSize=1&pageNum=' + n);
    const first = await page(1);
    assert.equal(first.rows.length, 1, path);
    assert.ok(first.total >= 1 && first.rows[0][key] != null, path);
    // 联表的同名审计字段、授权列表未展示的登录时间也必须可以稳定排序。
    const order = path.startsWith('role/authUser/')
      ? 'loginDate'
      : ['role', 'user'].includes(path)
      ? 'updateTime'
      : null;
    if (order) {
      const sorted = await get(prefix + 'pageSize=1&orderByColumn=' + order + '&isAsc=descending');
      assert.equal(sorted.total, first.total, path + ' sort total');
      assert.equal(sorted.rows.length, 1, path + ' sort records');
      assert.equal(sorted.rows[0].password, undefined);
    }
    if (path === 'operlog') continue; // 查询自身会写审计日志，总数可能增长。
    const second = await page(2);
    assert.equal(second.total, first.total, path);
    assert.equal(second.rows.length, Number(first.total > 1), path);
    if (first.total > 1) assert.notEqual(second.rows[0][key], first.rows[0][key], path);
    if (path === 'role/authUser/allocatedList?roleId=' + roleId) {
      assert.equal(first.total, 1);
      assert.equal(first.rows[0].userId, expected);
    }
  }
  for (const [path, stamp] of [
    ['user', 'createTime'],
    ['role', 'createTime'],
    ['config', 'createTime'],
    ['dict/type', 'createTime'],
    ['dict/data', 'createTime'],
    ['operlog', 'operTime'],
    ['logininfor', 'accessTime'],
  ]) {
    const sample = (await get(path + '/list?pageSize=100')).rows.find((r) => r[stamp]);
    assert.ok(sample, path + ' missing timestamp');
    const day = (v) =>
      typeof v === 'string'
        ? v.slice(0, 10)
        : new Date(v).toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
    const date = day(sample[stamp]);
    const range = (d) => new URLSearchParams({ 'params[beginTime]': d, 'params[endTime]': d });
    const today = await get(path + '/list?' + range(date));
    assert.ok(
      today.total > 0 && today.rows.every((r) => day(r[stamp]) === date),
      path + ' inclusive date ' + date,
    );
    assert.equal((await get(path + '/list?' + range('1990-01-01'))).total, 0, path);
  }
  const sort = await get('user/list?pageSize=100&orderByColumn=userId&isAsc=descending');
  assert.ok(sort.rows[0].userId > sort.rows.at(-1).userId);
  for (const query of [
    'pageSize=-1',
    'pageNum=0',
    'pageSize=1001',
    'orderByColumn=password',
    new URLSearchParams({ 'params[beginTime]': '2025-02-29' }).toString(),
  ]) {
    const result = await api(admin, 'system/user/list?' + query);
    assert.equal(Number(result.code), 400, query);
  }
  console.log('12 paginated queries, 7 inclusive date ranges, sorting and page limits OK');
}

async function notices() {
  const data = {
    noticeTitle: id,
    noticeType: '1',
    noticeContent: '可见内容\n第二段',
    remark: '内部备注',
  };
  const item = await seed('notice', 'noticeId', 'noticeTitle', data);
  const other = await seed('notice', 'noticeId', 'noticeTitle', {
    ...data,
    noticeTitle: id + 'b',
    status: '1',
  });
  const feed = async () => (await ok(reader, 'system/notice/published', null, 'GET', 28083)).data;
  assert.equal(item.status, '1');
  assert.ok(!(await feed()).some((n) => n.noticeId === item.noticeId));
  assert.equal(Number((await api(reader, 'system/notice/list')).code), 403);
  await put('notice', { ...data, noticeId: item.noticeId, status: '0' });
  const rows = await feed();
  assert.ok(!rows.some((n) => n.noticeId === other.noticeId));
  const published = rows.find((n) => n.noticeId === item.noticeId);
  assert.equal(published?.noticeContent, data.noticeContent);
  assert.ok(published.publishedAt && !('remark' in published) && !('createBy' in published));
  await put('notice', { ...data, noticeId: item.noticeId, status: '1' });
  assert.ok(!(await feed()).some((n) => n.noticeId === item.noticeId));
  console.log('notice draft, publication, projection and withdrawal OK');
}

async function checkScope(role, dept, account, child) {
  const page = async (query = '') =>
    ok(reader, 'system/user/list?pageSize=100' + query, null, 'GET', 28083);
  const setScope = (dataScope, deptIds = []) =>
    put('role/dataScope', {
      roleId: role.roleId,
      dataScope,
      deptIds,
      status: '1',
      roleName: 'must-not-overwrite',
    });
  const assigned = (allocated) =>
    ok(
      reader,
      'system/role/authUser/' +
        (allocated ? 'allocatedList' : 'unallocatedList') +
        '?roleId=' +
        role.roleId +
        '&orderByColumn=loginDate',
      null,
      'GET',
      28083,
    );
  const roles = () =>
    ok(
      reader,
      'system/role/list?roleId=' + role.roleId + '&orderByColumn=updateTime',
      null,
      'GET',
      28083,
    );
  const self = await page();
  assert.equal(self.total, 1);
  assert.equal(self.rows[0].userId, account.userId);
  assert.deepEqual((await page('&pageNum=2')).rows, []);
  const single = await fetch(
    'http://127.0.0.1:28083/api/v1/system/user/export?pageNum=2&pageSize=1',
    { method: 'POST', headers: { Authorization: 'Bearer ' + reader } },
  );
  const bytes = Buffer.from(await single.arrayBuffer());
  assert.equal(bytes.subarray(0, 2).toString(), 'PK');
  const exported = execFileSync(
    'python3',
    [
      '-c',
      `
import io, sys
from openpyxl import load_workbook
sheet = load_workbook(io.BytesIO(sys.stdin.buffer.read()), read_only=True).active
rows = list(sheet.values)
assert len(rows) == 2 and sys.argv[1] in [str(v) for v in rows[1]]
print('ok')
`,
      account.userName,
    ],
    { input: bytes, encoding: 'utf8' },
  );
  assert.equal(exported.trim(), 'ok');
  await setScope('3');
  assert.ok(!(await page()).rows.some((r) => r.userId === child.userId));
  assert.equal((await roles()).total, 1);
  assert.deepEqual(
    (await assigned(true)).rows.map((r) => r.userId),
    [account.userId],
  );
  assert.ok(!(await assigned(false)).rows.some((r) => r.userId === child.userId));
  await setScope('4');
  assert.ok((await page()).rows.some((r) => r.userId === child.userId));
  assert.ok((await assigned(false)).rows.some((r) => r.userId === child.userId));
  await setScope('2', [dept.deptId, dept.deptId]);
  assert.equal((await roles()).total, 0);
  const scoped = await page();
  assert.deepEqual(
    scoped.rows.map((r) => r.userId),
    [child.userId],
  );
  assert.deepEqual((await get('role/deptTree/' + role.roleId)).checkedKeys, [dept.deptId]);
  for (const [dataScope, deptIds] of [
    ['2', []],
    ['2', [999999999]],
    ['0', []],
    [null, []],
  ]) {
    const error = await api(
      admin,
      'system/role/dataScope',
      { roleId: role.roleId, dataScope, deptIds },
      'PUT',
    );
    assert.equal(Number(error.code), 400);
  }
  assert.equal((await page()).total, 1);
  const stored = (await get('role/' + role.roleId)).data;
  assert.equal(stored.status, '0');
  assert.equal(stored.roleName, role.roleName);
  await setScope('1');
  assert.equal((await page()).total, (await get('user/list')).total);
  assert.deepEqual((await get('role/deptTree/' + role.roleId)).checkedKeys, []);
  await setScope('5');
  assert.equal((await page()).total, 1);
  console.log(
    'all five scopes, XLSX export, cross-instance invalidation and invalid scope rollback OK',
  );
}

async function sessions(name) {
  const sessions = (await get('online/list?userName=' + name)).rows;
  assert.equal(sessions.length, 1);
  const { tokenId, loginTime } = sessions[0];
  assert.ok(tokenId && !('password' in sessions[0]) && !('permissions' in sessions[0]));
  const mine = (await get('online/list?userName=admin')).rows.find((r) => r.current);
  assert.ok(mine);
  assert.equal(
    Number((await api(admin, 'system/online/logout', { tokenId: mine.tokenId }, 'POST')).code),
    400,
  );
  const listed = (await ok(reader, 'system/online/list?userName=admin')).rows;
  assert.ok(listed.length && listed.every((r) => r.protectedAccount));
  assert.equal(
    Number((await api(reader, 'system/online/logout', { tokenId: mine.tokenId }, 'POST')).code),
    403,
  );
  await ok(reader, 'auth/refresh', null, 'POST', 28083);
  assert.equal((await get('online/list?userName=' + name)).rows[0].loginTime, loginTime);
  const refreshes = Array.from({ length: 16 }, (_, i) =>
    api(reader, 'auth/refresh', null, 'POST', i % 2 ? 28081 : 28083),
  );
  await post('online/logout', { tokenId });
  await Promise.all(refreshes);
  for (const port of [28081, 28083]) {
    assert.equal(Number((await api(reader, 'system/user/profile', null, 'GET', port)).code), 401);
    assert.equal(Number((await api(reader, 'auth/refresh', null, 'POST', port)).code), 401);
  }
  await post('online/logout', { tokenId });
  assert.equal((await get('online/list?userName=' + name)).total, 0);
  console.log('protected sessions, refresh time, concurrent revoke and idempotent logout OK');
}

try {
  const menus = (await get('menu/list')).data;
  const perms = [
    'system:user:query',
    'system:user:list',
    'system:user:export',
    'system:role:list',
    'system:online:list',
    'system:online:forceLogout',
  ];
  const role = await seed('role', 'roleId', 'roleKey', {
    roleName: id,
    roleKey: id,
    appCode: 'iam',
    status: '0',
    roleSort: 4,
    menuIds: perms.map((p) => menus.find((m) => m.perms === p).menuId),
  });
  const dept = await seed('dept', 'deptId', 'deptName', {
    deptName: id,
    parentId: 1,
    orderNum: 1,
    status: '0',
  });
  const password = 'IamTemp123!';
  const create = (suffix, deptId, roleIds) =>
    seed('user', 'userId', 'userName', {
      userName: id + suffix,
      nickName: id + suffix,
      deptId,
      roleIds,
      postIds: [],
      status: '0',
      phonenumber: '139' + id.slice(-7) + suffix,
      password,
    });
  const account = await create('1', 1, [role.roleId]);
  const child = await create('2', dept.deptId, []);
  reader = await login(account.userName, password);
  await seed('post', 'postId', 'postName', {
    postName: id,
    postCode: id,
    postSort: 1,
    status: '0',
  });
  await seed('config', 'configId', 'configName', {
    configName: id,
    configKey: id,
    configValue: 'example',
    configType: 'N',
  });
  await notices();
  await tables(role.roleId, account.userId);
  await checkScope(role, dept, account, child);
  await sessions(account.userName);
} finally {
  if (reader) await api(reader, 'auth/logout', null, 'DELETE');
  for (const entry of cleanup) {
    const response = await api(admin, 'system/' + entry, null, 'DELETE');
    if (Number(response.code) !== 200) {
      console.error('cleanup failed', entry.split('/')[0], response.code);
      process.exitCode = 1;
    }
  }
  await ok(admin, 'auth/logout', null, 'DELETE');
}
