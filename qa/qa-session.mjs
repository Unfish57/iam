// 仅连接独立演示端口。不得向日常或生产环境发送测试身份。
import { createCipheriv } from 'node:crypto';
import assert from 'node:assert/strict';
assert.equal(process.env.IAM_DISPOSABLE_QA, 'yes');
export const api = async (token, path, body, method = 'GET', port = 28081) => {
  const response = await fetch('http://127.0.0.1:' + port + '/api/v1/' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.match(
    response.headers.get('content-type') ?? '',
    /application\/json/,
    method + ' ' + path.split('?')[0] + ' ' + response.status,
  );
  return response.json();
};
export const ok = async (...args) => {
  const r = await api(...args);
  assert.equal(Number(r.code), 200, args[1] + ' ' + r.msg);
  return r;
};
function encode(s) {
  const cipher = createCipheriv('aes-128-cbc', 'IamLocalDemoKey1', 'IamLocalDemoIv01');
  return Buffer.concat([cipher.update(s), cipher.final()]).toString('base64');
}
export async function login(name, password) {
  const creds = { username: encode(name), password: encode(password) };
  const sms = await ok(null, 'auth/sendOtpSms', creds, 'POST');
  return (await ok(null, 'auth/login', { ...creds, code: '123456', uuid: sms.data }, 'POST')).data
    .access_token;
}
