// 仅供一次性 QA 容器，包含日志清理和演示账户资料修改。
import { createCipheriv } from 'node:crypto';
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
assert.equal(process.env.IAM_DISPOSABLE_QA, 'yes');
const base = 'http://127.0.0.1:28081/api/v1/';
const tag = 'qa' + Date.now().toString().slice(-7);
let token,
  passed = 0,
  failed = 0;
function encrypt(s) {
  const c = createCipheriv('aes-128-cbc', 'IamLocalDemoKey1', 'IamLocalDemoIv01');
  return Buffer.concat([c.update(s), c.final()]).toString('base64');
}
async function call(path, method = 'GET', data, expected = 200, auth = token) {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(auth && { Authorization: 'Bearer ' + auth }),
      ...(data && { 'Content-Type': 'application/json' }),
    },
    body: JSON.stringify(data),
  });
  const result = await res.json();
  if (expected === 404) assert.equal(res.status, 404);
  if (Number(result.code ?? res.status) !== expected)
    throw Error(
      path + ' ' + res.status + ' ' + result.code + ' ' + String(result.msg).slice(0, 140),
    );
  passed++;
  console.log('OK', method, path.startsWith('system/online/') ? 'system/online' : path);
  return result;
}
async function test(name, fn) {
  try {
    await fn();
  } catch (e) {
    failed++;
    console.log('FAIL', name, e.message);
  }
}
async function login(name, password) {
  const creds = { username: encrypt(name), password: encrypt(password) };
  const sms = await call('auth/sendOtpSms', 'POST', creds, 200, null);
  return (await call('auth/login', 'POST', { ...creds, code: '123456', uuid: sms.data }, 200, null))
    .data.access_token;
}
token = await login('admin', '@Admin1234');
const get = (p) => call('system/' + p);
const put = (p, d) => call('system/' + p, 'PUT', d);
const del = (p) => call('system/' + p, 'DELETE');
const cleanup = [];
const ids = {};
async function crud(name, id, key, fields) {
  const input = { status: '0', ...fields, [key]: tag };
  const app = name === 'app';
  await call('system/' + name + (app ? '/add' : ''), 'POST', input);
  const result = await get(name + '/list?pageNum=1&pageSize=200&' + key + '=' + tag);
  const row = (result.rows || result.data).find((r) => r[key] === tag);
  assert.ok(row, name + ' missing');
  const n = (ids[name] = row[id]);
  assert.ok(n > 1 || (n === 1 && !['user', 'role', 'dept', 'app', 'menu'].includes(name)));
  const detail = name + (app ? '/detail/' : '/') + n;
  const remove = name + (app ? '/delete/' : '/') + n;
  cleanup.unshift([
    name,
    async () => {
      await del(remove);
      const list = await get(name + '/list?pageSize=200&' + key + '=' + tag);
      assert.ok(!(list.rows || list.data).some((r) => r[id] === n));
    },
  ]);
  assert.equal((await get(detail)).data[key], tag);
  const edit = { ...input, [id]: n, [key]: tag + 'x' };
  if (app) {
    delete edit.appCode;
    await call('system/app/edit', 'POST', edit);
  } else await put(name, edit);
  assert.equal((await get(detail)).data[key], tag + 'x');
}
for (const path of [
  'user/',
  'user/profile',
  'user/authRole/1',
  'user/deptTree',
  'role/optionselect',
  'role/deptTree/1',
  'menu/treeselect',
  'menu/roleMenuTreeselect/1',
  'dept/list/exclude/1',
  'dict/type/optionselect',
  'dict/data/type/sys_normal_disable',
  'post/optionselect',
  'online/list',
  'app/accessible',
  'menu/getRouters',
  'user/getInfo?appCode=iam',
])
  await test(path, () => get(path));
for (const args of [
  [
    'app',
    'appId',
    'appName',
    {
      appCode: tag,
      appType: 'WEB',
      status: 1,
      isInternal: 1,
      redirectUrl: '/home',
    },
  ],
  ['dept', 'deptId', 'deptName', { parentId: 1, orderNum: 2 }],
  ['post', 'postId', 'postName', { postCode: tag, postSort: 1 }],
  [
    'menu',
    'menuId',
    'menuName',
    {
      parentId: 1,
      menuType: 'C',
      path: tag,
      component: 'system/user/index',
      orderNum: 6,
      isFrame: '1',
      visible: '0',
      perms: tag,
    },
  ],
  [
    'role',
    'roleId',
    'roleName',
    { roleKey: tag, roleSort: 2, dataScope: '1', menuIds: [], deptIds: [] },
  ],
  ['dict/type', 'dictId', 'dictName', { dictType: tag }],
  [
    'dict/data',
    'dictCode',
    'dictLabel',
    { dictType: tag, dictSort: 1, dictValue: '1', isDefault: 'N' },
  ],
  ['config', 'configId', 'configName', { configKey: tag, configValue: 'test', configType: 'N' }],
  ['notice', 'noticeId', 'noticeTitle', { noticeType: '1', noticeContent: 'demo' }],
])
  await test(args[0], () => crud(...args));
const roleId = ids.role;
await test('user', () =>
  crud('user', 'userId', 'nickName', {
    userName: tag,
    password: 'IamTemp123!',
    deptId: ids.dept,
    roleIds: [roleId],
    postIds: [ids.post],
    phonenumber: '138' + Date.now().toString().slice(-8),
  }));
const userId = ids.user;
if (roleId && userId) {
  for (const state of ['1', '0'])
    for (const name of ['user', 'role'])
      await test(name + ' status', () =>
        put(name + '/changeStatus', { [name + 'Id']: ids[name], status: state }),
      );
  await test('scope', () => put('role/dataScope', { roleId, dataScope: '2', deptIds: [ids.dept] }));
  await test('assign', async () => {
    const query = '?roleId=' + roleId + '&userIds=' + userId;
    assert.ok(
      (await get('role/authUser/allocatedList?roleId=' + roleId)).rows.some(
        (x) => x.userId === userId,
      ),
    );
    await put('role/authUser/cancel', { roleId, userId });
    assert.ok(
      (await get('role/authUser/unallocatedList?roleId=' + roleId)).rows.some(
        (x) => x.userId === userId,
      ),
    );
    await put('role/authUser/selectAll' + query);
    await put('role/authUser/cancelAll' + query);
    await put('user/authRole', { userId, roleIds: [roleId] });
  });
  await test('password policy', async () => {
    // 绕过前端直接调用，覆盖缺少各类字符、长度、重复串及常见弱密码。
    for (const password of [
      'MissingSymbol7',
      'missingupper7!',
      'MISSINGLOWER7!',
      'MissingDigit!',
      'Ax5!',
      'ReallyLongAndComplex99!',
      'Word Space1!',
      'Password123!',
      'Aa1!Aa1!',
      '@Admin1234',
    ]) {
      await call('system/user/resetPwd', 'PUT', { userId, password }, 400);
    }
    await call(
      'system/user',
      'POST',
      {
        userName: tag + 'w',
        nickName: tag,
        password: 'Password1!',
        deptId: ids.dept,
      },
      400,
    );
  });
  await test('password', async () => {
    await put('user/resetPwd', { userId, password: 'TempNew2026!' });
    const session = await login(tag, 'TempNew2026!');
    await call(
      'system/user/profile/updatePwd',
      'PUT',
      { oldPassword: 'TempNew2026!', newPassword: 'Abc12345!' },
      400,
      session,
    );
    const forbidden = await fetch(base + 'system/role/list', {
      headers: { Authorization: 'Bearer ' + session },
    });
    const denial = await forbidden.json();
    assert.ok(Number(denial.code) === 403 && !denial.rows, 'permission denial ' + denial.code);
    await call(
      'system/user/profile/updatePwd',
      'PUT',
      { oldPassword: 'TempNew2026!', newPassword: 'TempOther2026!' },
      200,
      session,
    );
    const online = (await get('online/list?userName=' + tag)).rows.find((x) => x.userName === tag);
    await del('online/' + online.tokenId);
    await call('system/user/profile', 'GET', undefined, 401, session);
  });
  await test('unlock', () => get('logininfor/unlock/' + tag));
}
await test('profile', () =>
  put('user/profile', {
    nickName: '本地管理员',
    phonenumber: '10000000000',
    email: 'demo@example.invalid',
    sex: '0',
  }));
await test('config value', async () =>
  assert.equal((await get('config/configKey/' + tag)).msg, 'test'));
for (const path of ['dict/type/refreshCache', 'config/refreshCache'])
  await test(path, () => del(path));
for (const path of [
  'user/importTemplate',
  ...['user', 'dict/data', 'dict/type', 'post', 'config', 'operlog', 'logininfor'].map(
    (s) => s + '/export',
  ),
])
  await test(path, async () => {
    const r = await fetch(base + 'system/' + path, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token },
    });
    const data = Buffer.from(await r.arrayBuffer());
    assert.equal(
      data.slice(0, 2).toString(),
      'PK',
      String(r.status) + ' ' + r.headers.get('content-type'),
    );
    writeFileSync(path.replaceAll('/', '-') + '.xlsx', data);
    console.log('XLSX', path, data.length);
  });
await test('Excel validation and import', async () => {
  execFileSync('python3', [
    '-c',
    `
from pathlib import Path
from openpyxl import load_workbook
for f in Path('.').glob('*.xlsx'):
    wb=load_workbook(f)
    assert wb.active.max_column>1
wb=load_workbook('user-importTemplate.xlsx')
wb.active.append([1,'${tag}imp','QA Import','qa@example.invalid','139${tag.slice(2)}0','男','正常'])
wb.save('input.xlsx')
`,
  ]);
  const form = new FormData();
  form.append('file', new Blob([readFileSync('input.xlsx')]), 'input.xlsx');
  form.append('updateSupport', 'false');
  const upload = await fetch(base + 'system/user/importData', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token },
    body: form,
  });
  const result = await upload.json();
  assert.equal(result.code, 200, result.msg);
  const rows = (await get('user/list?userName=' + tag + 'imp')).rows;
  assert.equal(rows[0].nickName, 'QA Import');
  await del('user/' + rows[0].userId);
  console.log('Excel validated and imported');
});
for (const [name, fn] of cleanup) await test('delete ' + name, fn);
for (const [name, key] of [
  ['operlog', 'operId'],
  ['logininfor', 'infoId'],
])
  await test(name, async () => {
    const rows = (await get(name + '/list')).rows;
    assert.ok(rows.length);
    await del(name + '/' + rows[0][key]);
    await del(name + '/clean');
  });
await call('system/user/profile/avatar', 'POST', undefined, 400);
await call('auth/refresh', 'POST');
await call('auth/logout', 'DELETE');
await call('system/user/profile', 'GET', undefined, 401);
console.log({ passed, failed });
if (failed) process.exitCode = 1;
