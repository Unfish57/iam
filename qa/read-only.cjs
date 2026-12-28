const { chromium } = require('playwright');
const { watchPage } = require('./check-response.cjs');
(async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1550, height: 960 } });
    p.setDefaultTimeout(5000);
    const root =
      process.env.IAM_DISPOSABLE_QA === 'yes' ? 'http://127.0.0.1:28080' : 'http://127.0.0.1:18080';
    watchPage(p);
    await p.goto(root + '/user/login');
    for (let [name, value] of [
      ['username', 'admin'],
      ['password', '@Admin1234'],
    ])
      await p.locator('#' + name).fill(value);
    await p.getByText('获取验证码', { exact: true }).click();
    await p.getByText('验证码已发送').waitFor();
    await p.locator('#code').fill('123456');
    await p.getByRole('button', { name: /登\s*录/ }).click();
    await p.waitForURL('**/home');
    for (let path of [
      'home',
      'user/center',
      ...[
        'app',
        'user',
        'role',
        'role-auth/user/1',
        'menu',
        'dict-data',
        'dict-data/index/1',
        'post',
        'dept',
        'config',
        'online',
        'notice',
        'log/operlog',
        'log/logininfor',
      ].map((x) => 'system/' + x),
    ]) {
      await p.goto(root + '/' + path, { waitUntil: 'networkidle' });
      let txt = (await p.locator('body').innerText()).replace(/\s+/g, ' ');
      console.log(path, txt.slice(-195));
      if (/Something went wrong|系统异常|Cannot read/.test(txt)) process.exitCode = 1;
      const btn = p.getByRole('button', { name: /新\s*建|新\s*增|添\s*加/ }).first();
      if (await btn.isVisible()) {
        await btn.click();
        await p.waitForTimeout(550);
        console.log('form', (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(-90));
      }
    }

    await p.route('**/api/v1/system/role/list*', async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      json.rows[0].createTime = null;
      await route.fulfill({ response, json });
    });
    await p.goto(root + '/system/role', { waitUntil: 'networkidle' });
    await p.getByRole('row').filter({ hasText: 'admin' }).getByText('—', { exact: true }).waitFor();
    console.log('null timestamp rendered OK');
    await p.unrouteAll();
    await p.reload({ waitUntil: 'networkidle' });
    await p
      .getByRole('row')
      .filter({ hasText: 'admin' })
      .getByText(/20[0-9][0-9]-/)
      .waitFor();
    console.log('admin timestamp rendered OK');
  } finally {
    await browser.close();
  }
})();
