const assert = require('node:assert/strict');
const { test } = require('node:test');
const { checkResponse } = require('./check-response.cjs');

const avatar = '/api/v1/system/user/profile/avatar';
const login = '/api/v1/auth/login';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

// 模拟 Playwright 的响应接口，验证响应契约时不需要浏览器或网络。
function response({ path = avatar, method = 'GET', status = 200, type, body = Buffer.alloc(0) }) {
  return {
    url: () => 'http://127.0.0.1' + path,
    request: () => ({ method: () => method }),
    status: () => status,
    headers: () => ({ 'content-type': type }),
    body: async () => body,
    json: async () => JSON.parse(body.toString()),
  };
}

const success = { type: 'application/json;charset=UTF-8', body: '{"code":200}' };
for (const [name, options] of [
  ['无头像时接受 204', { status: 204 }],
  ['带查询参数的头像返回有效 PNG', { path: avatar + '?v=1', type: 'image/png', body: png }],
  ['上传头像返回成功业务码', { ...success, method: 'POST' }],
  ['删除头像返回成功业务码', { ...success, method: 'DELETE' }],
  ['登录返回 JSON 及成功业务码', { ...success, path: login, method: 'POST' }],
]) {
  test(name, async () => checkResponse(response(options)));
}

for (const [name, options, expected] of [
  ['PNG 数据缺失', { type: 'image/png' }, /HTTP 200/],
  ['PNG 签名错误', { type: 'image/png', body: Buffer.from('wrong') }, /HTTP 200/],
  ['头像类型错误', { type: 'image/jpeg', body: png }, /HTTP 200/],
  ['头像读取错返 JSON', success, /HTTP 200/],
  ['上传头像错返 204', { method: 'POST', status: 204 }, /HTTP 204/],
  ['普通 API 错返 204', { path: '/api/check', status: 204 }, /HTTP 204/],
  ['会话已过期', { status: 401 }, /HTTP 401/],
  ['图片过大', { method: 'POST', status: 413 }, /HTTP 413/],
  ['不支持的图片格式', { method: 'POST', status: 415 }, /HTTP 415/],
  ['存储不可用', { status: 503 }, /HTTP 503/],
  ['删除头像失败', { method: 'DELETE', status: 503 }, /HTTP 503/],
  [
    '业务失败，即使 HTTP 为 200',
    { ...success, path: login, method: 'POST', body: '{"code":401}' },
    /业务码 401/,
  ],
  ['JSON 业务码缺失', { ...success, path: login, method: 'POST', body: '{}' }, /业务码/],
  ['JSON 内容不完整', { ...success, path: login, method: 'POST', body: '{' }, SyntaxError],
]) {
  test('拒绝' + name, async () => assert.rejects(checkResponse(response(options)), expected));
}
