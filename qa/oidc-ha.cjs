// 只允许在一次性双实例环境执行。不得配置外部目标或传入待操作的 PID。
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { setTimeout: sleep } = require('node:timers/promises');
assert.equal(process.env.IAM_DISPOSABLE_QA, 'yes', '仅允许专用 QA 环境');
const { chromium } = require('playwright');
const base = 'http://127.0.0.1:';
const issuer = base + 28084;
const sales = base + 28085 + '/';
const wms = base + 28086 + '/';
const ports = { A: 28104, B: 28114 };
const nodes = Object.keys(ports);
const nameOf = (response) => response.headers.get('x-oidc-node');
const get = (url) => fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(5000) });

async function worker(node) {
  assert.ok(nodes.includes(node));
  const response = await get(base + ports[node] + '/ready');
  const { ready, pid } = await response.json();
  assert.ok(
    response.ok && ready === true && Number.isSafeInteger(pid) && pid > 1 && pid !== process.pid,
    'QA 节点未就绪',
  );
  return { node, pid };
}

// 健康检查的 PID 还必须是目标 QA 端口唯一监听进程，且进程参数指向同名节点。
function verify({ node, pid }) {
  const port = ports[node];
  const run = (bin, args) =>
    execFileSync(bin, args, {
      encoding: 'utf8',
      timeout: 3000,
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  const owner = run('lsof', ['-nP', '-t', '-iTCP@127.0.0.1:' + port, '-sTCP:LISTEN']);
  assert.equal(owner, String(pid), 'QA 端口归属不符');
  const command = run('ps', ['-ww', '-p', String(pid), '-o', 'args=']);
  assert.ok(
    /^(?:[^\s]*\/)?node\s+(?:[^\s]*\/)?identity\/worker\.mjs\s+[AB]$/.test(command) &&
      command.endsWith(' ' + node),
    '仅允许匹配的 OIDC QA 工作进程',
  );
}
let stopped;
function resume() {
  if (!stopped) return;
  verify(stopped);
  process.kill(stopped.pid, 'SIGCONT');
  stopped = undefined;
}
for (const sig of ['SIGINT', 'SIGTERM'])
  process.once(sig, () => {
    resume();
    process.exit(1);
  });
process.on('exit', resume);
async function interrupt(node, signal) {
  const target = await worker(node);
  const standby = await worker(nodes.find((n) => n !== node));
  assert.notEqual(target.pid, standby.pid);
  verify(standby);
  verify(target);
  process.kill(target.pid, signal);
  if (signal === 'SIGSTOP') stopped = target;
  return target;
}

let jwksUrl, expectedKeys;
async function checkKeys() {
  const response = await get(jwksUrl);
  assert.ok(response.ok, 'JWKS 读取失败');
  const node = nameOf(response);
  assert.ok(nodes.includes(node), '缺少 OIDC 节点标记');
  const { keys } = await response.json();
  assert.ok(keys?.length && keys.every((k) => k.kid && !k.d), '未取得带 kid 的公钥');
  expectedKeys ??= keys;
  assert.deepEqual(keys, expectedKeys, '轮换节点或重启后公钥发生变化');
  return node;
}

async function waitForPool(previous) {
  const start = Date.now();
  while (Date.now() - start < 30000) {
    let current;
    try {
      current = await Promise.all(nodes.map(worker));
    } catch {
      await sleep(250);
      continue;
    }
    if (previous && current.some((w) => w.pid === previous.pid)) {
      await sleep(250);
      continue;
    }
    const seen = new Set();
    for (let i = 0; i < 6 && seen.size < 2; i++) seen.add(await checkKeys());
    if (seen.size === 2) {
      current.forEach(verify);
      console.log(
        'pool ready, same JWKS',
        JSON.stringify({ replaced: previous?.node, elapsedMs: Date.now() - start }),
      );
      return;
    }
    await sleep(250);
  }
  throw Error('30 秒内未恢复双节点分流');
}

const count = 256,
  concurrency = 32;
const results = [];
async function wave(scenario, page, only) {
  // 同一浏览器上下文中的两个客户端共用既有会话。禁止重定向，避免把登录页当作成功。
  const times = [],
    errors = {},
    routes = { A: 0, B: 0 };
  const started = performance.now();
  let next = 0,
    passed = 0;
  const name = await page.locator('#name').innerText();
  assert.ok(name.includes('已登录'));
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (next < count) {
        const isWms = next++ % 2;
        const before = performance.now();
        let failure;
        let response;
        try {
          response = await page
            .context()
            .request.get(isWms ? wms : sales, { maxRedirects: 0, timeout: 15000 });
          const node = response.headers()['x-oidc-node'];
          const body = await response.text();
          if (response.status() !== 200) failure = 'HTTP ' + response.status();
          else if (!nodes.includes(node) || (only && node !== only)) failure = 'route';
          else if (
            !body.includes(name) ||
            !body.includes('<strong>' + (isWms ? 'wms' : 'demo') + '</strong>') ||
            !body.includes('*:*:*')
          )
            failure = 'identity';
          else {
            routes[node]++;
            passed++;
          }
        } catch (e) {
          failure = e.name;
        } finally {
          times.push(performance.now() - before);
          await response?.dispose();
        }
        if (failure) errors[failure] = (errors[failure] || 0) + 1;
      }
    }),
  );
  const elapsedMs = Math.round(performance.now() - started);
  times.sort((a, b) => a - b);
  const summary = {
    scenario,
    concurrency,
    count,
    passed,
    failed: count - passed,
    routes,
    elapsedMs,
    p95Ms: Math.round(times[Math.ceil(times.length * 0.95) - 1]),
    maxMs: Math.round(times.at(-1)),
    errors,
  };
  results.push(summary);
  console.log(JSON.stringify(summary));
}

async function run(page) {
  const discovery = await (await get(issuer + '/.well-known/openid-configuration')).json();
  assert.equal(discovery.issuer, issuer);
  assert.equal(new URL(discovery.jwks_uri).origin, issuer);
  jwksUrl = discovery.jwks_uri;
  await waitForPool();
  const login = await page.goto(sales);
  await page.locator('#send').waitFor();
  const original = login.headers()['x-oidc-node'];
  assert.ok(nodes.includes(original));
  const other = nodes.find((n) => n !== original);
  await page.fill('#username', 'admin');
  await page.fill('#password', '@Admin1234');
  await page.click('#send');
  await page.getByText(/验证码已发送/).waitFor();
  await page.fill('#code', '123456');
  try {
    await interrupt(original, 'SIGSTOP');
    // 让探测标记原节点不可用；登录 POST 不允许自动重放。
    await sleep(2500);
    assert.equal(await checkKeys(), other);
    await page.click('button[type="submit"]');
    await page.waitForURL(sales);
    await page.locator('#name').waitFor();
    await page.getByText('打开WMS 仓储管理').click();
    await page.waitForURL(wms);
    await page.locator('#name').waitFor();
    console.log('interaction ' + original + ' -> ' + other + ', sales and WMS SSO OK');
    await wave('paused', page, other);
  } finally {
    resume();
  }
  await waitForPool();
  await wave('healthy', page);
  const crashed = await interrupt(other, 'SIGKILL');
  await wave('crash', page);
  await waitForPool(crashed);
  // 两台原进程都被替换后，仍用原浏览器的客户端会话读取 UserInfo。
  await waitForPool(await interrupt(original, 'SIGKILL'));
  await wave('recovered', page);
  await page.getByText('统一退出').click();
  await page.getByText('确认退出').click();
  await page.waitForURL(wms + 'signed-out');
  for (const app of [sales, wms]) {
    await page.goto(app);
    await page.waitForURL(issuer + '/interaction/**');
    await page.locator('#send').waitFor();
  }
  console.log('Unified logout OK');
  for (const result of results) {
    assert.equal(result.failed, 0, result.scenario + ' 有请求失败');
    if (['healthy', 'recovered'].includes(result.scenario))
      assert.ok(result.routes.A && result.routes.B, '双实例未分流');
  }
}
(async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage();
    p.setDefaultTimeout(15000);
    await run(p);
  } finally {
    resume();
    await browser.close();
  }
})().catch((e) => {
  console.error(e.name, e.message.split('\n')[0].split('?')[0]);
  process.exitCode = 1;
});
