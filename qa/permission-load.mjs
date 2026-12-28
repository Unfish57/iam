// 仅对隔离库运行，使用 MySQL 全局计数，需避免并行运行其他数据库测试。
import { execFileSync } from 'node:child_process';
import { createCipheriv } from 'node:crypto';
import assert from 'node:assert/strict';
assert.equal(process.env.IAM_DISPOSABLE_QA, 'yes');
function counter() {
  const args = [
    'compose',
    '-p',
    process.env.QA_COMPOSE_PROJECT || 'iam-ha26',
    '-f',
    'qa/compose.yaml',
    'exec',
    '-T',
    'mysql',
    'sh',
    '-c',
    'MYSQL_PWD="$MYSQL_PASSWORD" mysql -N -uiam iam',
  ];
  const n = Number(
    execFileSync('docker', args, {
      input: "show global status like 'Com_select';",
      encoding: 'utf8',
    })
      .trim()
      .split(/\s+/)[1],
  );
  assert.ok(Number.isFinite(n));
  return n;
}
function encode(s) {
  const c = createCipheriv('aes-128-cbc', 'IamLocalDemoKey1', 'IamLocalDemoIv01');
  return Buffer.concat([c.update(s), c.final()]).toString('base64');
}
const base = 'http://127.0.0.1:28080/api/v1/';
const creds = { username: encode('reader'), password: encode('IamRead2026!') };
async function auth(path, data) {
  const r = await fetch(base + 'auth/' + path, {
    method: 'POST',
    body: JSON.stringify(data),
    headers: { 'content-type': 'application/json' },
  });
  const result = await r.json();
  assert.equal(result.code, 200, result.msg);
  return result.data;
}
const uuid = await auth('sendOtpSms', creds);
const { access_token } = await auth('login', { ...creds, uuid, code: '123456' });
const headers = { Authorization: 'Bearer ' + access_token };
async function wave(n) {
  const times = [],
    ports = {};
  let next = 0;
  const before = counter(),
    start = performance.now();
  await Promise.all(
    Array.from({ length: 32 }, async () => {
      while (next++ < n) {
        const t = performance.now();
        const r = await fetch(base + 'system/user/getInfo?appCode=demo', {
          headers,
          signal: AbortSignal.timeout(5000),
        });
        const data = await r.json();
        assert.equal(data.code, 200);
        assert.deepEqual(data.permissions.sort(), ['demo', 'demo:report:read']);
        const port = r.headers.get('x-iam-upstream-port');
        ports[port] = (ports[port] || 0) + 1;
        times.push(performance.now() - t);
      }
    }),
  );
  const ms = Math.round(performance.now() - start),
    selects = counter() - before;
  assert.equal(times.length, n);
  assert.deepEqual(Object.keys(ports).sort(), ['28081', '28083']);
  times.sort((a, b) => a - b);
  console.log(
    JSON.stringify({ n, ports, ms, selects, p95: Math.round(times[Math.ceil(0.95 * n) - 1]) }),
  );
}
try {
  await wave(256);
  for (let i = 0; i < 3; i++) await wave(1024);
} finally {
  await fetch(base + 'auth/logout', { method: 'DELETE', headers });
}
