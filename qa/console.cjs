const assert = require('node:assert/strict');

// 复用管理员会话，避免在回归期间重复申请验证码。
module.exports = async function consoleChecks(p, root) {
  const shot = async (name) => {
    if (process.env.IAM_SCREENSHOTS)
      await p.screenshot({
        path: process.env.IAM_SCREENSHOTS + '/' + name + '.png',
        animations: 'disabled',
        fullPage: true,
      });
  };
  await p.goto(root + '/console', { waitUntil: 'networkidle' });
  await p.getByText('身份与访问概览').waitFor();
  const submit = p.getByTestId('diagnose-submit');
  const result = p.getByTestId('diagnosis-result');
  await submit.click();
  await result.getByText('拒绝访问').waitFor();
  assert.match(await result.innerText(), /report_reader/);
  await shot('console-sales');
  await p.getByTestId('console-app').click();
  await p.locator('.ant-select-item-option').filter({ hasText: 'WMS' }).first().click();
  await submit.click();
  await result.getByText('拒绝访问').waitFor();
  assert.match(await result.innerText(), /warehouse_operator/);
  await shot('console-wms');
  await p.getByTestId('diagnose-username').fill('admin');
  await submit.click();
  await result.getByText('允许访问').waitFor();
  await shot('console-admin');
  await p.goto(root + '/system/role', { waitUntil: 'networkidle' });
  await p
    .getByRole('button', { name: /新\s*建|新\s*增/ })
    .first()
    .click();
  await p.locator('.ant-modal:visible .ant-select-selector:has(#appCode)').click();
  await p.locator('.ant-select-item-option').filter({ hasText: 'WMS' }).first().click();
  await p
    .locator('.ant-modal:visible')
    .getByText('WMS 仓储管理', { exact: true })
    .first()
    .waitFor();
  assert.equal(
    await p.locator('.ant-modal:visible').getByText('销售报表', { exact: true }).count(),
    0,
  );
  await shot('role-scope');
  console.log('console, diagnostics, scope OK');
};
