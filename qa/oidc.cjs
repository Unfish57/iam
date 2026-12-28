const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const root = (n) =>
  'http://127.0.0.1:' + ((process.env.IAM_DISPOSABLE_QA === 'yes' ? 28080 : 18080) + n);
async function shot(p, name) {
  if (process.env.IAM_SCREENSHOTS)
    await p.screenshot({
      path: process.env.IAM_SCREENSHOTS + '/oidc-' + name + '.png',
      animations: 'disabled',
    });
}
(async () => {
  const discovery = await (await fetch(root(4) + '/.well-known/openid-configuration')).json();
  assert.equal(discovery.issuer, root(4));
  assert.ok(discovery.code_challenge_methods_supported.includes('S256'));
  assert.ok((await (await fetch(discovery.jwks_uri)).json()).keys.length);
  assert.equal((await fetch(root(5) + '/callback?code=invalid&state=invalid')).status, 400);
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1240, height: 810 } });
    p.setDefaultTimeout(7000);
    const requests = [];
    p.on('request', (request) => {
      const url = new URL(request.url());
      if (url.origin + url.pathname === discovery.authorization_endpoint)
        requests.push(url.searchParams);
    });
    await p.goto(root(5));
    await p.locator('#send').waitFor();
    await shot(p, 'login');
    if (process.env.OIDC_LOGIN_ONLY === 'yes') return;
    const reader = process.env.OIDC_READER === 'yes';
    await p.fill('#username', reader ? 'reader' : 'admin');
    await p.fill('#password', reader ? 'IamRead2026!' : '@Admin1234');
    await p.click('#send');
    await p.getByText(/验证码已发送/).waitFor();
    await p.fill('#code', '123456');
    await p.click('button[type="submit"]');
    await p.waitForURL(root(5) + '/');
    await p.locator('#name').waitFor();
    await shot(p, reader ? 'sales-reader' : 'sales');
    console.log('Sales callback + UserInfo OK');
    await p.getByText('打开WMS 仓储管理').click();
    await p.waitForURL(root(6) + '/');
    await p.locator(reader ? 'h1' : '#name').waitFor();
    if (reader) assert.match(await p.locator('h1').textContent(), /无权访问/);
    await shot(p, reader ? 'denied' : 'wms');
    assert.equal(requests.length, 2);
    for (const q of requests) {
      assert.equal(q.get('code_challenge_method'), 'S256');
      assert.ok(q.get('state') && q.get('nonce'));
    }
    assert.notEqual(requests[0].get('state'), requests[1].get('state'));
    console.log(reader ? 'Warehouse denied OK' : 'Warehouse SSO OK');
    await p.getByText('统一退出').click();
    await p.getByText('确认退出').click();
    await p.waitForURL(root(6) + '/signed-out');
    for (const port of [5, 6]) {
      await p.goto(root(port));
      await p.waitForURL(root(4) + '/interaction/**');
      await p.locator('#send').waitFor();
    }
    console.log('Unified logout OK');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.name, e.message.split('\n')[0].split('?')[0]);
  process.exitCode = 1;
});
