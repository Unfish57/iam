const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const root =
  process.env.IAM_DISPOSABLE_QA === 'yes' ? 'http://127.0.0.1:28080' : 'http://127.0.0.1:18080';
const shot = async (p, name) => {
  if (process.env.IAM_SCREENSHOTS)
    await p.screenshot({
      path: process.env.IAM_SCREENSHOTS + '/' + name + '.png',
      fullPage: true,
      animations: 'disabled',
    });
};
(async () => {
  const browser = await chromium.launch();
  try {
    for (const [name, password] of [
      ['warehouse', 'WmsStock2026!'],
      ['reader', 'IamRead2026!'],
      ['admin', '@Admin1234'],
    ]) {
      const ctx = await browser.newContext({ viewport: { width: 1340, height: 900 } });
      const p = await ctx.newPage();
      p.setDefaultTimeout(6000);
      try {
        const warehouse = name !== 'reader',
          sales = name !== 'warehouse',
          admin = name === 'admin';
        const target = warehouse ? '/wms/' : '/demo/';
        await p.goto(root + target);
        await p.waitForURL('**/user/login**');
        if (admin) await shot(p, 'login');
        await p.fill('#username', name);
        await p.fill('#password', password);
        await p.getByText('获取验证码', { exact: true }).click();
        await p.getByText('验证码已发送').waitFor();
        await p.fill('#code', '123456');
        await p.getByRole('button', { name: /登\s*录/ }).click();
        await p.waitForURL(root + target);
        await p.locator('#panel').waitFor();
        const statuses = await p.evaluate(async () => {
          const results = [];
          for (const path of [
            '/demo/report',
            '/demo/export',
            '/wms/stock',
            '/wms/pick',
            '/wms/approve',
          ]) {
            const response = await fetch(path, {
              method: /pick|approve/.test(path) ? 'POST' : 'GET',
              headers: { Authorization: 'Bearer ' + localStorage.getItem('access_token') },
            });
            results.push(response.status);
          }
          return results;
        });
        console.log(name, statuses);
        assert.deepEqual(statuses, [
          sales ? 200 : 403,
          admin ? 200 : 403,
          warehouse ? 200 : 403,
          warehouse ? 200 : 403,
          admin ? 200 : 403,
        ]);
        if (warehouse) {
          assert.equal(await p.isEnabled('#approve'), admin);
          await p.click('#pick');
          await p.getByText(/模拟拣货 28 件/).waitFor();
          if (admin) {
            await p.click('#approve');
            await p.getByText(/模拟出库单已通过复核/).waitFor();
          }
          await shot(p, 'wms-' + name);
        }
        await p.click('a[href="/home"]');
        await p.getByText('应用列表', { exact: true }).waitFor();
        await p
          .getByText(warehouse ? 'WMS 仓储管理' : '销售报表', { exact: true })
          .first()
          .waitFor();
        const buttons = p.getByRole('button', { name: /打\s*开/ });
        assert.equal(await buttons.count(), admin ? 2 : 1);
        assert.equal(await p.getByText('IAM', { exact: true }).count(), 0);
        if (admin) await shot(p, 'home');
        for (const app of [sales && '销售报表', warehouse && 'WMS 仓储管理'].filter(Boolean)) {
          const next = ctx.waitForEvent('page', { timeout: 7000 });
          await p
            .getByText(app, { exact: true })
            .first()
            .locator('xpath=ancestor::*[.//button[contains(., "开")]][1]')
            .getByRole('button', { name: /打\s*开/ })
            .first()
            .click();
          const tab = await next;
          await tab.locator('#panel').waitFor({ timeout: 6000 });
          if (app === '销售报表') {
            assert.equal(await tab.isVisible('#export'), admin);
            await shot(tab, 'report-' + name);
            if (admin) {
              const dl = tab.waitForEvent('download');
              await tab.click('#export');
              assert.equal((await dl).suggestedFilename(), 'sales.csv');
            }
          }
          await tab.selectOption('#metric', '1');
          await tab.setViewportSize({ width: 390, height: 844 });
          assert.ok(await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          await tab.close();
        }
        if (admin)
          for (const page of ['app', 'role', 'menu']) {
            await p.goto(root + '/system/' + page, { waitUntil: 'networkidle' });
            await shot(p, page);
          }
        await p.goto(root + '/user/logout');
        await p.waitForURL('**/user/login**');
        assert.equal((await ctx.request.get(root + '/wms/stock')).status(), 401);
        console.log(name, 'portal, SSO, actions and logout OK');
      } catch (e) {
        console.error(name, p.url(), (await p.locator('body').innerText()).slice(-200), e.message);
        process.exitCode = 1;
      } finally {
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
})();
