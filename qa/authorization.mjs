// 仅在专用测试库短暂改变演示账号的角色。每次校验使用最初签发的同一枚令牌。
import assert from 'node:assert/strict';
import { api, login, ok } from './qa-session.mjs';

const admin = await login('admin', '@Admin1234');
const operator = await login('warehouse', 'WmsStock2026!');
const get = (path) => ok(admin, 'system/' + path);
const view = async (app, port = 28083) =>
  ok(operator, 'system/user/getInfo?appCode=' + app, null, 'GET', port);
const diagnose = async (key) =>
  (await get('console/explain?username=warehouse&app=wms&permission=wms:outbound:' + key)).data;
assert.notEqual(Number((await api(operator, 'system/console')).code), 200);
assert.equal((await diagnose('approve')).allowed, false);
assert.match((await diagnose('pick')).checks.at(-1).sources[0], /warehouse_operator/);
const userId = (await view('wms')).user.userId;
const roles = (await get('role/list?pageSize=100')).rows;
const { roleId } = roles.find((r) => r.roleKey === 'report_reader');
const menu = (await get('menu/list')).data;
const key = 'isolation' + Date.now();
const bad = await api(
  admin,
  'system/role',
  {
    roleKey: key,
    roleName: key,
    appCode: 'wms',
    roleSort: 6,
    status: '0',
    menuIds: [menu.find((m) => m.perms === 'demo').menuId],
  },
  'POST',
);
assert.notEqual(Number(bad.code), 200);
assert.ok(!(await get('role/list?roleKey=' + key)).rows.length);
console.log('diagnostics and mixed-role rollback OK');
assert.deepEqual((await view('demo')).roles, []);
const portal = async () =>
  (await ok(operator, 'system/app/accessible', null, 'GET', 28083)).data
    .map((a) => a.appCode)
    .sort();
assert.deepEqual(await portal(), ['wms']);
try {
  await ok(
    admin,
    'system/role/authUser/selectAll?roleId=' + roleId + '&userIds=' + userId,
    null,
    'PUT',
  );
  assert.deepEqual(await portal(), ['demo', 'wms']);
  const sales = await view('demo');
  assert.deepEqual(sales.roles, ['report_reader']);
  assert.deepEqual(
    sales.user.roles.map((r) => r.roleKey),
    ['report_reader'],
  );
  assert.deepEqual((await view('wms')).roles, ['warehouse_operator']);
  assert.ok(sales.permissions.includes('demo:report:read'));
  console.log('cross-instance grant, scoped roles and menus OK');
} finally {
  await ok(admin, 'system/role/authUser/cancel', { roleId, userId }, 'PUT');
}
for (const port of [28081, 28083]) assert.deepEqual((await view('demo', port)).permissions, []);
assert.deepEqual(await portal(), ['wms']);
console.log('same-session revocation OK');
for (const token of [admin, operator]) await ok(token, 'auth/logout', null, 'DELETE');
