import { handleApp } from '../examples/shared/gateway.mjs';
import { sales } from '../examples/reports/app.mjs';
import { warehouse } from '../examples/wms/app.mjs';
import { createServer } from 'node:http';
import { createGateway, upstreamPorts } from './iam-gateway.mjs';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

// 预览环境只允许日常和隔离测试两组回环端口。
const testing = process.env.IAM_DISPOSABLE_QA === 'yes';
const port = testing ? 28080 : 18080;
const gateway = await createGateway(upstreamPorts(port));
// 同源业务服务将身份查询提交给同一入口，共享探测状态和切换逻辑。
const gatewayOrigin = 'http://127.0.0.1:' + port;
const dist = new URL('../frontend/dist/', import.meta.url);
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
};

createServer(async (req, res) => {
  // 统一登录来源，避免 localhost 与 127.0.0.1 分别保存会话。
  if (req.headers.host === 'localhost:' + port && ['GET', 'HEAD'].includes(req.method)) {
    if (!req.url.startsWith('/')) return res.writeHead(400).end();
    return res.writeHead(302, { Location: 'http://127.0.0.1:' + port + req.url }).end();
  }
  if (req.headers.host !== '127.0.0.1:' + port) return res.writeHead(403).end();
  // 在同一可信来源挂载演示应用，浏览器无需跨域复制令牌。
  const app = { demo: sales, wms: warehouse }[req.url.split('/')[1]?.split('?')[0]];
  if (app === sales || app === warehouse) {
    const root = '/' + app.code + '/';
    if (!req.url.startsWith(root)) return res.writeHead(302, { Location: root }).end();
    return handleApp(req, res, gatewayOrigin, app).catch(() => res.writeHead(500).end());
  }
  if (req.url.startsWith('/api/')) return gateway.proxy(req, res);
  try {
    const path = new URL(req.url, 'http://127.0.0.1').pathname;
    const file = new URL(extname(path) ? '.' + path : 'index.html', dist);
    if (!file.href.startsWith(dist.href)) return res.writeHead(403).end();
    const data = await readFile(file);
    res.setHeader('Content-Type', types[extname(file.pathname)] || 'application/octet-stream');
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
})
  .on('close', gateway.close)
  .listen(port, process.env.IAM_COMPOSE === 'yes' ? '0.0.0.0' : '127.0.0.1', () =>
    console.log('http://127.0.0.1:' + port + '/user/login'),
  );
