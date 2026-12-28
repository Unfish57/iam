import { readFileSync, mkdtempSync, openSync, closeSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createCipheriv } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const baseline = process.argv.includes('--baseline');
console.log('failover enabled', !baseline);
const api = (port) => 'http://127.0.0.1:' + port + '/api/v1/';
const orders = 'http://127.0.0.1:18182/orders';
const users = [];
const count = () =>
  [18181, 18183].map(
    (port) =>
      readFileSync('target/iam-access/iam-' + port + '.log', 'utf8')
        .split('\n')
        .filter((line) => line.includes(' POST /rpc/v1/iam/inner/auth/getLoginInfo 200')).length,
  );
const delta = (before) => count().map((n, i) => n - before[i]);
function encode(value) {
  const cipher = createCipheriv('aes-128-cbc', 'IamLocalDemoKey1', 'IamLocalDemoIv01');
  return Buffer.concat([cipher.update(value), cipher.final()]).toString('base64');
}
async function call(port, path, method, headers = {}, body) {
  const res = await fetch(api(port) + path, {
    method,
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  const result = await res.json();
  assert.equal(Number(result.code), 200, path + ' ' + result.msg);
  return result;
}
async function check(user, exportCsv) {
  const res = await fetch(orders + (exportCsv ? '/export' : ''), {
    headers: user.headers,
    signal: AbortSignal.timeout(11000),
  });
  const expected = exportCsv && user.name === 'reader' ? 403 : 200;
  if (res.status !== expected)
    throw Error(user.name + ' HTTP ' + res.status + ' expected ' + expected);
  if (!exportCsv) assert.deepEqual(await res.json(), { orders: 647, user: user.name });
  else if (expected === 200) assert.match(await res.text(), /2026-Q4,647/);
  else await res.text();
}
async function identity(user) {
  const result = await call(18181, 'system/user/getInfo?appCode=demo', 'GET', user.headers);
  assert.equal(result.user.userName, user.name);
  if (user.name === 'reader') {
    assert.ok(result.permissions.includes('demo:report:read'));
    assert.ok(!result.permissions.includes('demo:report:export'));
  } else assert.ok(result.permissions.includes('*:*:*'));
}
const base = 'http://127.0.0.1:18848/nacos/v3';
const password = readFileSync('.env.nacos', 'utf8').match(/^NACOS_PASSWORD=(.+)$/m)?.[1];
assert.ok(password, '缺少本机 Nacos 凭证');
async function post(path, data) {
  const res = await fetch(base + path, {
    method: 'POST',
    redirect: 'error',
    body: new URLSearchParams(data),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.headers.get('content-type')?.includes('json')) throw Error(path + ' HTTP ' + res.status);
  return res.json();
}
async function login() {
  const auth = await post('/auth/user/login', { username: 'nacos', password });
  return auth.accessToken || auth.data?.accessToken;
}
const token = await login();
assert.ok(token, 'Nacos 登录失败');
async function ports() {
  const q = new URLSearchParams({ serviceName: 'iam-service', groupName, healthyOnly: 'true' });
  const res = await fetch(base + '/client/ns/instance/list?' + q, {
    headers: { accessToken: token },
    signal: AbortSignal.timeout(2000),
  });
  const { data } = await res.json();
  return (data.hosts ?? data)
    .filter((i) => i.enabled && i.healthy && i.ip === host)
    .map((i) => i.port)
    .sort()
    .join(',');
}
async function waitPorts(expected) {
  const t = Date.now();
  while (Date.now() - t < 45000) {
    if ((await ports()) === expected) return Date.now() - t;
    await delay(100);
  }
  throw Error('registry timeout ' + (await ports()));
}

// 独立分组和回环端口，复用本地演示库。只管理本脚本创建的子进程。
const dir = mkdtempSync(join(tmpdir(), 'iam-load-'));
const groupName = 'IAM_LOAD_' + process.pid;
const processes = new Set(),
  sockets = new Set();
const host = '127.0.0.1',
  dual = '18181,18184';
let proxy,
  mode = 'normal',
  hits = 0;
console.log('logs', dir, 'group', groupName);
function launch(port) {
  const jar =
    port === 18182
      ? 'examples/orders/target/orders-example-1.0.0-SNAPSHOT.jar'
      : 'backend/target/iam-service-1.0.0-SNAPSHOT.jar';
  const fd = openSync(join(dir, port + '.log'), 'a', 0o600);
  const p = spawn(
    'java',
    [
      '-Xmx400m',
      '-XX:ActiveProcessorCount=3',
      '-jar',
      jar,
      '--spring.profiles.active=local-nacos',
      '--server.address=127.0.0.1',
      ...(port === 18182 ? ['--iam.failover.enabled=' + !baseline] : []),
      '--server.port=' + port,
      '--spring.cloud.nacos.discovery.group=' + groupName,
      ...(port === 18183 ? ['--spring.cloud.nacos.discovery.port=18184'] : []),
    ],
    { stdio: ['ignore', fd, fd] },
  );
  closeSync(fd);
  processes.add(p);
  p.once('exit', () => processes.delete(p));
  return p;
}
function disconnect() {
  for (const s of sockets) s.destroy();
}
async function startProxy() {
  proxy = net.createServer((s) => {
    sockets.add(s);
    s.on('error', () => s.destroy());
    s.on('close', () => sockets.delete(s));
    // 仅阻断订单到 B 的业务连接，Nacos 仍认为 B 健康。
    if (mode !== 'normal') {
      hits++;
      if (mode === 'reset') s.resetAndDestroy();
      else s.resume();
      return;
    }
    const upstream = net.connect(18183, host);
    upstream.on('error', () => s.destroy());
    upstream.on('close', () => s.destroy());
    s.on('close', () => upstream.destroy());
    s.pipe(upstream);
    upstream.pipe(s);
  });
  await once(proxy.listen(18184, host), 'listening');
}
function shutdown() {
  proxy?.close();
  disconnect();
  for (const p of processes) p.kill('SIGTERM');
}
for (const sig of ['SIGINT', 'SIGTERM'])
  process.on(sig, () => {
    shutdown();
    process.exit(1);
  });

let failed = 0;
async function wave(name, n) {
  const logs = count(),
    times = [],
    errors = {};
  let next = 0,
    passed = 0;
  hits = 0;
  const start = performance.now();
  // 64 个并发客户端，按固定比例循环两个账号的查询与导出。
  await Promise.all(
    Array.from({ length: 64 }, async () => {
      while (next < n) {
        const i = next++,
          t = performance.now();
        try {
          await check(users[i % 2], i % 4 >= 2);
          passed++;
        } catch (e) {
          const key = e.message.match(/HTTP \d+/)?.[0] || e.name;
          errors[key] = (errors[key] || 0) + 1;
        }
        times.push(performance.now() - t);
      }
    }),
  );
  const ms = Math.round(performance.now() - start);
  times.sort((a, b) => a - b);
  await delay(200);
  const rpc = delta(logs);
  console.log(
    name,
    JSON.stringify({
      n,
      passed,
      errors,
      ms,
      p95: Math.round(times[Math.ceil(0.95 * n) - 1]),
      max: Math.round(times.at(-1)),
      rpc,
      hits,
    }),
  );
  failed += n - passed;
  return rpc;
}
async function verify() {
  for (const u of users) {
    await identity(u);
    await call(18181, 'auth/refresh', 'POST', u.headers);
    await identity(u);
  }
  console.log('原令牌、权限和刷新通过');
}
async function recover() {
  mode = 'normal';
  disconnect();
  await delay(3500);
  await wave('probe', 64);
  const rpc = await wave('recovered', 128);
  assert.ok(
    rpc.every((v) => v > 0),
    '双实例未恢复分流',
  );
}
for (const port of [18181, 18182, 18183, 18184]) {
  const t = net.createServer();
  await once(t.listen(port, host), 'listening');
  t.close();
}
try {
  await startProxy();
  launch(18181);
  let replica = launch(18183);
  launch(18182);
  await waitPorts(dual);
  await delay(2000);
  assert.equal(
    (await fetch(orders, { signal: AbortSignal.timeout(3000) })).status,
    401,
    '订单服务未就绪',
  );
  for (const [name, password] of [
    ['reader', 'IamRead2026!'],
    ['admin', '@Admin1234'],
  ]) {
    const creds = { username: encode(name), password: encode(password) };
    const { data: uuid } = await call(18181, 'auth/sendOtpSms', 'POST', {}, creds);
    const login = await call(18183, 'auth/login', 'POST', {}, { ...creds, code: '123456', uuid });
    assert.ok(login.data?.access_token);
    const user = { name, headers: { Authorization: 'Bearer ' + login.data.access_token } };
    users.push(user);
    await identity(user);
    console.log(name, 'OTP 18181, login 18183, identity 18181 OK');
  }
  await wave('warmup', 128);
  const both = await wave('healthy', 512);
  assert.ok(both.every((v) => v > 0));
  for (const fault of ['reset', 'silent']) {
    mode = fault;
    disconnect();
    await wave(fault, fault === 'silent' ? 256 : 512);
    assert.equal(await ports(), dual);
    await verify();
    await recover();
  }
  // 严格限定为本轮启动的临时 B；关闭代理以模拟端口消失。
  replica.kill('SIGKILL');
  proxy.close();
  disconnect();
  await wave('crash', 512);
  await waitPorts('18181');
  await verify();
  await startProxy();
  replica = launch(18183);
  await waitPorts(dual);
  await recover();
  await verify();
  if (!baseline) {
    const log = readFileSync(join(dir, '18182.log'), 'utf8');
    for (const transition of ['CLOSED to OPEN', 'OPEN to HALF_OPEN', 'HALF_OPEN to CLOSED']) {
      const events = log.split('18184 State transition from ' + transition).length - 1;
      console.log(transition, events);
      assert.ok(events >= 3, '未观测到三轮状态切换');
    }
  }
} finally {
  try {
    await Promise.all(
      users.map(async ({ name, headers }) => {
        await call(18181, 'auth/logout', 'DELETE', headers);
        for (const path of ['', '/export']) {
          assert.equal((await fetch(orders + path, { headers })).status, 401);
        }
        console.log(name, '退出后查询及导出 401 OK');
      }),
    );
  } finally {
    shutdown();
  }
}
if (failed) process.exitCode = 1;
