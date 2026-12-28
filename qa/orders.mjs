import assert from 'node:assert/strict';
import { createCipheriv } from 'node:crypto';

const offset = process.env.IAM_DISPOSABLE_QA === 'yes' ? 10000 : 0;
const iam = 'http://127.0.0.1:' + (18081 + offset);
const orders = 'http://127.0.0.1:' + (18082 + offset) + '/orders';
function encode(value) {
  const cipher = createCipheriv('aes-128-cbc', 'IamLocalDemoKey1', 'IamLocalDemoIv01');
  return Buffer.concat([cipher.update(value), cipher.final()]).toString('base64');
}
async function auth(path, body) {
  const response = await fetch(iam + '/api/v1/auth/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  assert.equal(result.code, 200, result.msg);
  return result.data;
}

for (const url of [orders, orders + '/export']) {
  assert.equal((await fetch(url)).status, 401);
}
assert.equal((await fetch(orders, { headers: { Authorization: 'Bearer invalid' } })).status, 401);
for (const [name, password] of [
  ['reader', 'IamRead2026!'],
  ['admin', '@Admin1234'],
]) {
  const creds = { username: encode(name), password: encode(password) };
  const loginRequest = (body) =>
    fetch(iam + '/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  assert.equal((await loginRequest(creds)).status, 400);
  const uuid = await auth('sendOtpSms', creds);
  const body = { ...creds, code: '123456', uuid };
  const login = await auth('login', body);
  const headers = { Authorization: 'Bearer ' + login.access_token };
  try {
    assert.equal((await loginRequest(body)).status, 400, '验证码不可重用');
    const identity = await (
      await fetch(iam + '/api/v1/system/user/getInfo?appCode=demo', { headers })
    ).json();
    assert.equal(identity.user.userName, name);
    assert.ok(!identity.user.password);
    if (name === 'reader') {
      assert.ok(identity.permissions.includes('demo:report:read'));
      assert.ok(!identity.permissions.includes('demo:report:export'));
    }
    const direct = await fetch(iam + '/rpc/v1/iam/inner/auth/getLoginInfo', {
      method: 'POST',
      headers,
    });
    assert.equal(direct.status, 403, '用户令牌不能单独调用内部 RPC');
    const list = await fetch(orders, { headers });
    assert.equal(list.status, 200, name + ' 查询订单');
    assert.deepEqual(await list.json(), { orders: 647, user: name });
    const refresh = await fetch(iam + '/api/v1/auth/refresh', { method: 'POST', headers });
    assert.equal((await refresh.json()).code, 200);
    const report = await fetch(orders + '/export', { headers });
    assert.equal(report.status, name === 'admin' ? 200 : 403);
    if (report.ok) assert.match(await report.text(), /2026-Q4,647/);
  } finally {
    const logout = await fetch(iam + '/api/v1/auth/logout', { method: 'DELETE', headers });
    assert.equal((await logout.json()).code, 200);
  }
  assert.equal((await fetch(orders, { headers })).status, 401);
  assert.equal((await fetch(orders + '/export', { headers })).status, 401);
  console.log(
    name,
    'OTP/replay, identity, RPC, orders=647, refresh, export=' +
      (name === 'admin' ? 200 : 403) +
      ', logout=401 OK',
  );
}
