import { load } from './keys.mjs';
import { ready } from './redis.mjs';
export const keys = await load();
export const node = process.argv[2];
if (!['A', 'B'].includes(node)) throw Error('需要实例名 A/B');
const offset = node === 'A' ? 20 : 30;
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
export const id = () => randomBytes(32).toString('hex');
const base = process.env.IAM_DISPOSABLE_QA === 'yes' ? 28080 : 18080;
const origin = (n) => 'http://127.0.0.1:' + (base + n);
export const gateway = origin(0);
export const issuer = origin(4);
export const apps = [
  {
    code: 'demo',
    label: '销售报表',
    origin: origin(5),
    secret: keys.demo,
    read: 'demo:report:read',
  },
  {
    code: 'wms',
    label: 'WMS 仓储管理',
    origin: origin(6),
    secret: keys.wms,
    read: 'wms:stock:read',
  },
];

export function escape(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
export function page(title, content) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>
  *{box-sizing:border-box}body{background:#f2f5fc;color:#162747;display:grid;place-items:center;margin:0;min-height:100vh;font:15px/1.6 "PingFang SC",sans-serif;padding:24px}
  main{width:min(530px,100%);padding:clamp(22px,5vw,42px);border-radius:22px;background:white;box-shadow:0 15px 50px #283a7812}small{color:#5144ce;font-weight:700;letter-spacing:.1em}
  h1{font-size:26px;margin:8px 0 14px}p{color:#516079;margin:12px 0}input,button,a{font:inherit;padding:10px 14px;border-radius:9px;border:1px solid #dce2eb;display:block;width:100%;margin:8px 0 15px;min-width:0}button,a{background:#5144ce;color:white;text-decoration:none;text-align:center;cursor:pointer;border:0}button:disabled{opacity:.5}section{display:flex;gap:8px}section button{width:145px;flex-shrink:0}article{background:#f4f6fc;border-radius:12px;padding:16px;margin:16px 0;overflow-wrap:anywhere}code{color:#08796e;font-size:13px}#message{color:#a43546}.secondary{color:#5144ce;background:#efefff}
  </style></head><body><main><small>IAM　/　OPENID CONNECT</small><h1>${title}</h1>${content}</main></body></html>`;
}
export function redirect(res, url) {
  res.writeHead(303, { location: String(url) });
  res.end();
}
export function html(res, content, status = 200) {
  res.writeHead(status, { 'Content-Type': 'text/html;charset=utf-8' });
  res.end(content);
}
// 只为固定回环来源提供 HTTP；不接受请求头指定的动态 issuer 或回调地址。
export function listen(origin, handler) {
  const addr = new URL(origin);
  return new Promise((resolve, reject) => {
    const server = createServer(async (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Referrer-Policy', 'same-origin');
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; style-src 'unsafe-inline'",
      );
      if (
        req.url === '/ready' &&
        req.headers.host === '127.0.0.1:' + (Number(addr.port) + offset)
      ) {
        const live = await ready();
        res.writeHead(live ? 200 : 503, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ ready: live, node, pid: process.pid, kid: keys.jwk.kid }));
      }
      if (req.headers.host !== addr.host || !req.url.startsWith('/') || req.url.startsWith('//'))
        return res.writeHead(400).end();
      try {
        await handler(req, res, new URL(origin + req.url));
      } catch (err) {
        console.error('OIDC', addr.port, err.name, err.code || err.status || 'failed');
        if (!res.headersSent)
          html(
            res,
            page('认证请求未完成', '<p>登录已过期或服务暂不可用，请从应用重新登录。</p>'),
            503,
          );
        else res.end();
      }
    });
    server.once('error', reject);
    server.listen(Number(addr.port) + offset, addr.hostname, () => {
      console.log(node, Number(addr.port) + offset);
      resolve(server);
    });
  });
}
