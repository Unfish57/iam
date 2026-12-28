import { readFile } from 'node:fs/promises';

const assets = new Map([
  ['', ['index.html', 'text/html']],
  ['client.js', ['client.js', 'text/javascript']],
  ['style.css', ['style.css', 'text/css']],
]);

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

// 应用和操作都由服务端路由确定，浏览器不能指定权限范围。
export async function handleApp(req, res, iamOrigin, app) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  );
  const path = req.url.split('?')[0].slice(app.code.length + 2);
  if (assets.has(path) && req.method === 'GET') {
    const [file, mime] = assets.get(path);
    const content = await readFile(new URL(file, import.meta.url));
    res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8' });
    return res.end(content);
  }
  const action = app.actions.find((item) => item.path === path);
  if (!action) return json(res, 404, { message: '操作不存在' });
  if (req.method !== action.method) return json(res, 405, { message: '请求方法不支持' });
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) return json(res, 401, { message: '请登录' });
  let identity;
  try {
    const response = await fetch(iamOrigin + '/api/v1/system/user/getInfo?appCode=' + app.code, {
      headers: { authorization },
      redirect: 'error',
      signal: AbortSignal.timeout(4000),
    });
    if (response.status === 401) return json(res, 401, { message: '会话已失效' });
    if (response.status >= 500) throw new Error('IAM unavailable');
    identity = await response.json();
  } catch {
    return json(res, 503, { message: 'IAM 暂不可用，请稍后刷新' });
  }
  if (Number(identity?.code) === 401) return json(res, 401, { message: '会话已失效' });
  const permissions = new Set(Array.isArray(identity?.permissions) ? identity.permissions : []);
  const can = (key) => permissions.has('*:*:*') || permissions.has(key);
  // 所有操作都必须同时有应用入口和基础读取权限。
  const read = app.actions[0];
  if (
    identity?.code !== 200 ||
    !identity.user ||
    !can(app.code) ||
    !can(read.key) ||
    !can(action.key)
  ) {
    return json(res, 403, {
      message: '当前账号未获授权或应用已停用。请联系管理员核对入口及操作权限。',
    });
  }
  if (action !== read) return action.run(res, (body) => json(res, 200, body));
  json(res, 200, {
    name: identity.user.nickName,
    roles: identity.roles,
    appCode: app.code,
    grants: app.actions.map(({ key, label }) => ({ key, label, allowed: can(key) })),
    ...app.data(can),
  });
}
