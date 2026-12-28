// 仅在一次性双实例环境执行。遇到已有头像时拒绝覆盖。
import assert from 'node:assert/strict';
import { createCipheriv } from 'node:crypto';

assert.equal(process.env.IAM_DISPOSABLE_QA, 'yes');
const base = 'http://127.0.0.1:28081/api/v1/';
const a = base + 'system/user/profile/avatar';
const b = a.replace(':28081/', ':28083/');
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);
function encrypt(value) {
  const cipher = createCipheriv('aes-128-cbc', 'IamLocalDemoKey1', 'IamLocalDemoIv01');
  return Buffer.concat([cipher.update(value), cipher.final()]).toString('base64');
}
async function login(name, password) {
  const credentials = { username: encrypt(name), password: encrypt(password) };
  async function post(path, body) {
    const r = await fetch(base + 'auth/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await r.json();
    assert.equal(result.code, 200, result.msg);
    return result.data;
  }
  const uuid = await post('sendOtpSms', credentials);
  const { access_token } = await post('login', { ...credentials, uuid, code: '123456' });
  return { Authorization: 'Bearer ' + access_token };
}
assert.equal((await fetch(a)).status, 401);
const headers = await login('warehouse', 'WmsStock2026!');
const other = await login('reader', 'IamRead2026!');
async function upload(content) {
  const body = new FormData();
  body.append('file', new Blob([content], { type: 'image/png' }), 'avatar.png');
  return fetch(a, { method: 'POST', headers, body });
}
let created = false;
try {
  for (const account of [headers, other]) {
    assert.equal((await fetch(a, { headers: account })).status, 204);
  }
  assert.equal((await upload('invalid')).status, 415);
  assert.equal((await upload(Buffer.alloc(1024 * 1024 + 1))).status, 413);
  const saved = await upload(png);
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).code, 200);
  created = true;
  const result = await fetch(b, { headers });
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await result.arrayBuffer()).subarray(0, 8), png.subarray(0, 8));
  assert.equal((await fetch(b, { headers: other })).status, 204);
  assert.equal((await fetch(b, { method: 'DELETE', headers })).status, 200);
  assert.equal((await fetch(a, { headers })).status, 204);
  created = false;
  console.log('Private avatar upload, cross-instance read, account isolation and delete OK');
} finally {
  if (created) await fetch(a, { method: 'DELETE', headers });
  for (const account of [headers, other]) {
    await fetch(base + 'auth/logout', { method: 'DELETE', headers: account });
  }
}
