const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const root =
  process.env.IAM_DISPOSABLE_QA === 'yes' ? 'http://127.0.0.1:28080' : 'http://127.0.0.1:18080';

(async () => {
  const browser = await chromium.launch();
  try {
    for (const [name, password] of [
      ['admin', '@Admin1234'],
      ['reader', 'IamRead2026!'],
    ]) {
      const context = await browser.newContext();
      const p = await context.newPage();
      p.setDefaultTimeout(8000);
      try {
        assert.equal((await context.request.get(root + '/demo/report')).status(), 401);
        await p.goto(root + '/demo/');
        await p.waitForURL('**/user/login**');
        await p.locator('#username').fill(name);
        await p.locator('#password').fill(password);
        await p.getByText('获取验证码', { exact: true }).click();
        await p.getByText('验证码已发送').waitFor();
        await p.locator('#code').fill('123456');
        await p.getByRole('button', { name: /登\s*录/ }).click();
        await p.waitForURL('**/demo/');
        await p.locator('#panel').waitFor();
        assert.equal(await p.locator('tbody tr').count(), 3);
        assert.equal(await p.locator('#export').isVisible(), name === 'admin');
        if (name === 'admin') {
          const pending = p.waitForEvent('download');
          await p.locator('#export').click();
          const file = await pending;
          assert.match(fs.readFileSync(await file.path(), 'utf8'), /2026-12,249,54780/);
        } else {
          // 即使绕过按钮直接请求，服务端也应拒绝只读账号。
          const status = await p.evaluate(
            async () =>
              (
                await fetch('/demo/export', {
                  headers: { Authorization: 'Bearer ' + localStorage.getItem('access_token') },
                })
              ).status,
          );
          assert.equal(status, 403);
        }
        console.log(name, 'login, read and export policy OK');
        await p.goto(root + '/home');
        const card = p.getByText('销售报表', { exact: true }).first();
        await card.waitFor();
        const newTab = context.waitForEvent('page', { timeout: 8000 });
        await card
          .locator('xpath=ancestor::*[.//button[contains(., "开")]][1]')
          .getByRole('button', { name: /打\s*开/ })
          .first()
          .click();
        const report = await newTab;
        await report.locator('#panel').waitFor({ timeout: 8000 });
        assert.equal(report.url(), root + '/demo/');
        console.log(name, 'portal OK');
      } catch (error) {
        console.error(
          name,
          p.url(),
          (await p.locator('body').innerText()).slice(-280),
          error.message,
        );
        process.exitCode = 1;
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
})();
