import { createCipheriv } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
assert.equal(process.env.IAM_DISPOSABLE_QA, 'yes');
const root = 'http://127.0.0.1:28080';
const pid = Number(process.env.QA_IAM_PID);
assert.ok(Number.isInteger(pid) && pid > 1);
const processInfo = execFileSync('ps', ['-p', String(pid), '-o', 'args='], { encoding: 'utf8' });
assert.match(processInfo, /iam-service-.*\.jar --server.port=28081 /);
function encrypt(s) {
  const c = createCipheriv('aes-128-cbc', 'IamLocalDemoKey1', 'IamLocalDemoIv01');
  return Buffer.concat([c.update(s), c.final()]).toString('base64');
}
async function post(action, data) {
  const response = await fetch(root + '/api/v1/auth/' + action, {
    method: 'POST',
    body: JSON.stringify(data),
    headers: { 'Content-Type': 'application/json' },
  });
  const json = await response.json();
  assert.equal(json.code, 200, json.msg);
  return json.data;
}
const creds = { username: encrypt('warehouse'), password: encrypt('WmsStock2026!') };
const uuid = await post('sendOtpSms', creds);
const token = (await post('login', { ...creds, uuid, code: '123456' })).access_token;
const headers = { Authorization: 'Bearer ' + token };
const read = async () => {
  const response = await fetch(root + '/api/v1/system/user/getInfo?appCode=wms', { headers });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).roles, ['warehouse_operator']);
  return response.headers.get('x-iam-upstream-port');
};
async function both() {
  const ports = new Set();
  for (let i = 0; i < 6; i++) ports.add(await read());
  assert.deepEqual([...ports].sort(), ['28081', '28083']);
}
await both();
try {
  process.kill(pid, 'SIGSTOP');
  const ports = await Promise.all(Array.from({ length: 24 }, read));
  assert.ok(ports.every((port) => port === '28083'));
  for (const [path, status] of [
    ['/wms/stock', 200],
    ['/wms/pick', 200],
    ['/wms/approve', 403],
    ['/demo/report', 403],
  ]) {
    const response = await fetch(root + path, {
      headers,
      method: /pick|approve/.test(path) ? 'POST' : 'GET',
    });
    assert.equal(response.status, status, path);
  }
  console.log('24 concurrent reads OK, B only, WMS 200/200/403, sales 403');
} finally {
  process.kill(pid, 'SIGCONT');
}
await sleep(4800);
await both();
await fetch(root + '/api/v1/auth/logout', { method: 'DELETE', headers });
assert.equal((await fetch(root + '/wms/stock', { headers })).status, 401);
console.log('A+B recovered, logout 401 OK');
