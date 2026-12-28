import { createCipheriv } from 'node:crypto';
import assert from 'node:assert/strict';

const base = 'http://127.0.0.1:' + (process.env.IAM_PORT || 18081) + '/api/v1/';
function encrypt(value) {
  const cipher = createCipheriv('aes-128-cbc', 'IamLocalDemoKey1', 'IamLocalDemoIv01');
  return Buffer.concat([cipher.update(value), cipher.final()]).toString('base64');
}

async function call(path, method = 'GET', data, token) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: 'Bearer ' + token }),
    },
    body: JSON.stringify(data),
  });
  const result = await res.json();
  if (res.status === 400) result.code = 400;
  console.log(method, path, res.status, result.code, result.msg);
  return result;
}

const info = 'system/user/getInfo?appCode=iam';
const credentials = { username: encrypt('admin'), password: encrypt('@Admin1234') };
assert.equal(Number((await call(info)).code), 401);
assert.equal(Number((await call('auth/login', 'POST', credentials)).code), 400);
const sms = await call('auth/sendOtpSms', 'POST', credentials);
assert.ok(sms.data);
const body = { ...credentials, code: '123456', uuid: sms.data };
const login = await call('auth/login', 'POST', body);
const token = login.data?.access_token;
assert.ok(token);
assert.equal((await call('auth/login', 'POST', body)).code, 400);
const user = await call(info, 'GET', undefined, token);
assert.equal(user.user.userName, 'admin');
assert.ok(!user.user.password);
assert.ok(user.roles.includes('admin'));
for (const path of [
  'system/app/accessible',
  'system/menu/getRouters',
  'system/user/list',
  'auth/refresh',
  'auth/logout',
]) {
  const method = path === 'auth/logout' ? 'DELETE' : path === 'auth/refresh' ? 'POST' : 'GET';
  const result = await call(path, method, undefined, token);
  assert.equal(result.code, 200);
  if (path === 'system/app/accessible') assert.ok(result.data.some((app) => app.appType === 'WEB'));
  if (path === 'system/menu/getRouters') assert.ok(result.data.length);
  if (path === 'system/user/list')
    assert.ok(result.rows.length && result.rows.every((row) => !row.password));
}
assert.equal(Number((await call(info, 'GET', undefined, token)).code), 401);
