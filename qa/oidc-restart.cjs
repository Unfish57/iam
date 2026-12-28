// 仅在隔离库运行，测试程序自己启动并关闭 OIDC。运行前确保 28084–6 和内部端口空闲。
const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: sleep } = require('node:timers/promises');
const { chromium } = require('playwright');
assert.equal(process.env.IAM_DISPOSABLE_QA, 'yes');
assert.ok(!process.env.OIDC_REDIS_URL && !process.env.OIDC_KEY_FILE);
const op = 'http://127.0.0.1:28084',
  sales = 'http://127.0.0.1:28085/';
const project = process.env.QA_COMPOSE_PROJECT || 'iam-ha26';
assert.match(project, /^iam-(?:ha|qa|rc)[a-z0-9-]*$/, '仅允许一次性 QA 项目');
const redis = (action) =>
  execFileSync('docker', ['compose', '-p', project, '-f', 'qa/compose.yaml', action, 'redis'], {
    timeout: 10000,
  });
let server;
async function ready(count) {
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw Error('OIDC failed to start');
    try {
      const health = await (
        await fetch(op + '/healthz', { signal: AbortSignal.timeout(900) })
      ).json();
      if (health.ready.length === count) return;
    } catch {}
    await sleep(150);
  }
  throw Error('OIDC health timeout');
}
// OIDC 工作者只探测 Redis。网关还会等待 IAM 的健康检查和故障隔离期结束。
// 匿名读必须被 IAM 拒绝，不能用真实会话反复重试来掩盖登录状态丢失。
async function waitGateway(available) {
  const start = performance.now();
  const ports = new Set();
  while (performance.now() - start < 8000) {
    const response = await fetch('http://127.0.0.1:28080/api/v1/system/user/profile', {
      redirect: 'error',
      signal: AbortSignal.timeout(1200),
    });
    await response.body?.cancel();
    if (response.status === 503) {
      if (!available) return;
      ports.clear();
    } else {
      assert.equal(response.status, 401, '未登录时必须拒绝个人资料访问');
      const port = response.headers.get('x-iam-upstream-port');
      assert.ok(['28081', '28083'].includes(port), '网关未命中隔离 IAM');
      ports.add(port);
      if (available && ports.size === 2) return;
    }
    await sleep(150);
  }
  throw Error(available ? 'IAM 双实例恢复超时' : 'Redis 中断后网关未隔离 IAM');
}
async function start() {
  server = spawn(process.execPath, ['identity/server.mjs'], { stdio: 'inherit' });
  await ready(2);
  const metadata = await (await fetch(op + '/.well-known/openid-configuration')).json();
  const keyset = await (await fetch(metadata.jwks_uri)).json();
  assert.ok(keyset.keys?.length);
  return keyset;
}
async function stop() {
  if (server && server.exitCode === null && server.signalCode === null) {
    const done = once(server, 'exit');
    server.kill('SIGTERM');
    await done;
  }
}
(async () => {
  const browser = await chromium.launch();
  try {
    const original = await start();
    const page = await browser.newPage();
    page.setDefaultTimeout(8000);
    await page.goto(sales);
    await page.fill('#username', 'reader');
    await page.fill('#password', 'IamRead2026!');
    await page.click('#send');
    await page.getByText(/验证码已发送/).waitFor();
    await page.fill('#code', '123456');
    await page.click('button[type=submit]');
    await page.locator('#name').waitFor();
    const check = async () => {
      const r = await page.request.get(sales, { maxRedirects: 0 });
      assert.equal(r.status(), 200);
      const text = await r.text();
      assert.ok(text.includes('demo:report:read') && !text.includes('demo:report:export'));
    };
    await check();
    await stop();
    assert.deepEqual(await start(), original);
    await check();
    console.log('full restart: same JWKS, original cookie and read-only grant OK');
    redis('pause');
    try {
      await Promise.all([ready(0), waitGateway(false)]);
      assert.equal((await page.request.get(sales, { maxRedirects: 0 })).status(), 503);
    } finally {
      redis('unpause');
    }
    const resumed = performance.now();
    const elapsed = () => Math.round(performance.now() - resumed);
    const [oidcReadyMs, gatewayReadyMs] = await Promise.all([
      ready(2).then(elapsed),
      waitGateway(true).then(elapsed),
    ]);
    await check();
    console.log('Redis recovery', { oidcReadyMs, gatewayReadyMs, sessionVerifiedMs: elapsed() });
    console.log('Redis outage: fail closed 503, both workers recovered, original cookie OK');
    await page.goto(sales + 'logout');
    await page.getByText('确认退出').click();
    await page.waitForURL(sales + 'signed-out');
  } finally {
    await browser.close();
    await stop();
  }
})().catch((e) => {
  console.error(e.message.split('\n')[0].split('?')[0]);
  process.exitCode = 1;
});
