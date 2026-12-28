// 在一次性环境里复用 Playwright 的管理端页面，所有写入都可由本轮自行还原。
const assert = require('node:assert/strict');

module.exports = async function management(p, root) {
  assert.equal(process.env.IAM_DISPOSABLE_QA, 'yes');
  assert.equal(root, 'http://127.0.0.1:28080');
  const { api, login } = await import('./qa-session.mjs');
  const shot = async (name) => {
    if (process.env.IAM_SCREENSHOTS) {
      await p.screenshot({
        path: process.env.IAM_SCREENSHOTS + '/' + name + '.png',
        animations: 'disabled',
        fullPage: true,
      });
    }
  };
  const go = (path) => p.goto(root + path, { waitUntil: 'networkidle' });
  const button = (name) => p.getByRole('button', { name }).last();
  const dialog = p.locator('.ant-modal:visible').last();
  const row = (text) => p.locator('tbody tr.ant-table-row').filter({ hasText: text }).first();

  // 使用普通业务用户的另一条真实会话，管理端点击下线后由另一实例验证。
  const other = await login('warehouse', 'WmsStock2026!');
  try {
    await go('/system/online');
    await row('warehouse').waitFor();
    await p.getByText('当前会话', { exact: true }).first().waitFor();
    await shot('online');
    await p.locator('#userName:visible').fill('warehouse');
    await button(/查\s*询/).click();
    await row('admin').waitFor({ state: 'hidden' });
    await row('warehouse').getByText('强制下线').click();
    await button('确认下线').click();
    await row('warehouse').waitFor({ state: 'hidden' });
    assert.equal(Number((await api(other, 'system/user/profile', null, 'GET', 28083)).code), 401);
  } finally {
    await api(other, 'auth/logout', null, 'DELETE');
  }
  console.log('session search and revoke OK');

  const title = '销售报表与仓储系统访问指南';
  const body =
    '已获授权的同事可以从应用列表打开销售报表或仓储系统。\n如需导出报表或审批出库，请联系所属部门的管理员。';
  await go('/system/notice');
  await button('新建公告').click();
  await dialog.locator('#noticeTitle').fill(title);
  await dialog.locator('#noticeContent').fill(body);
  await dialog.getByText('公告', { exact: true }).click();
  await shot('notice-editor');
  await button('保存草稿').click();
  await row(title).getByText('草稿').waitFor();
  await go('/home');
  assert.equal(await p.getByText(title, { exact: true }).count(), 0);
  await go('/system/notice');
  await row(title).getByText('编辑').click();
  await dialog.getByText('已发布', { exact: true }).click();
  await button(/^发\s*布$/).click();
  await button('确认发布').click();
  await row(title).getByText('已发布', { exact: true }).waitFor();
  await go('/home');
  await p.getByText(title, { exact: true }).waitFor();
  await shot('bulletins');
  await p.getByText(title, { exact: true }).click();
  await dialog.getByText(/审批出库/).waitFor();
  await go('/system/notice');
  await row(title).getByText('编辑').click();
  await dialog.getByText('草稿', { exact: true }).click();
  await button('保存草稿').click();
  await row(title).getByText('草稿').waitFor();
  await row(title).getByText('删除').click();
  await button('确认删除').click();
  await row(title).waitFor({ state: 'hidden' });
  console.log('notice draft, publish, portal, withdraw and delete OK');

  await go('/system/role');
  const role = row('普通用户');
  const choose = async (name) => {
    await role.getByText('更多').hover();
    await p.getByRole('menuitem', { name: '数据范围' }).click();
    await dialog.locator('.ant-select-selector').click();
    await p.locator('.ant-select-dropdown:visible').getByText(name, { exact: true }).click();
  };
  await role.getByText('仅本人').waitFor();
  await choose('指定部门');
  await dialog.locator('.ant-tree-checkbox').first().click();
  await shot('data-scope');
  await button('保存范围').click();
  await role.getByText('指定部门').waitFor();
  await choose('仅本人');
  await button('保存范围').click();
  await role.getByText('仅本人').waitFor();
  await go('/system/role');
  await role.getByText('仅本人').waitFor();
  await shot('role');
  console.log('role scope and restore OK');
};
