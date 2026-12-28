// 本机演示入口。两个独立工作进程共享 issuer，并按端口分别提供 OP 和客户端。
import { createServer, request } from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { initialize } from './keys.mjs';

const { jwk } = await initialize();
const host = '127.0.0.1';
const base = process.env.IAM_DISPOSABLE_QA === 'yes' ? 28084 : 18084;
const pool = ['A', 'B'].map((name, i) => ({
  name,
  port: base + 20 + 10 * i,
  ready: false,
  attempt: 0,
}));
const listeners = [];
let stopping = false;
const worker = fileURLToPath(new URL('worker.mjs', import.meta.url));

function start(node) {
  if (stopping) return;
  const child = spawn(process.execPath, [worker, node.name], {
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  });
  node.child = child;
  node.listening = false;
  child.once('message', (message) => {
    if (node.child === child && message === 'listening') node.listening = true;
  });
  child.on('error', (err) => console.error(node.name, err.code));
  child.once('exit', () => {
    node.ready = false;
    if (!stopping)
      node.restart = setTimeout(
        () => start(node),
        Math.min(10000, 1000 * 2 ** Math.min(node.attempt++, 4)),
      );
  });
}
async function probe(node) {
  if (node.checking || stopping || !node.child) return;
  node.checking = true;
  try {
    const r = await fetch('http://' + host + ':' + node.port + '/ready', {
      signal: AbortSignal.timeout(450),
      redirect: 'error',
    });
    const status = await r.json();
    node.ready =
      node.listening &&
      r.ok &&
      status.ready &&
      status.pid === node.child.pid &&
      status.kid === jwk.kid;
    if (node.ready) node.attempt = 0;
  } catch {
    node.ready = false;
  } finally {
    node.checking = false;
  }
}
function entry(port) {
  let cursor = 0;
  return createServer((req, res) => {
    if (
      req.headers.host !== host + ':' + port ||
      !req.url.startsWith('/') ||
      req.url.startsWith('//') ||
      req.url.split('?')[0] === '/ready'
    )
      return res.writeHead(400).end();
    const candidates = pool.filter((n) => n.ready);
    if (port === base && req.url === '/healthz') {
      res.writeHead(candidates.length ? 200 : 503, {
        'Cache-Control': 'no-store',
        'Content-Type': 'application/json',
      });
      return res.end(JSON.stringify({ ready: candidates.map((n) => n.name), expected: 2 }));
    }
    if (candidates.length === 2 && cursor++ % 2) candidates.reverse();
    // 授权、回调及注销即使用 GET 也可能消费一次性状态，绝不重放。
    const safe =
      req.method === 'GET' &&
      !req.headers['transfer-encoding'] &&
      !Number(req.headers['content-length'] || 0) &&
      (port === base
        ? ['/.well-known/openid-configuration', '/jwks', '/me', '/login.js'].includes(req.url)
        : req.url === '/');
    function send() {
      const node = candidates.shift();
      if (!node) {
        req.resume();
        return res
          .writeHead(503, { 'Cache-Control': 'no-store', 'Retry-After': '1' })
          .end('Identity service unavailable');
      }
      const headers = { ...req.headers };
      for (const key of [
        'connection',
        'upgrade',
        'transfer-encoding',
        'forwarded',
        'x-forwarded-host',
        'x-forwarded-proto',
        'x-forwarded-for',
        'keep-alive',
        'proxy-authorization',
      ])
        delete headers[key];
      const upstream = request({
        hostname: host,
        port: node.port + port - base,
        path: req.url,
        headers,
        method: req.method,
      });
      const deadline = setTimeout(
        () => upstream.destroy(Error('OIDC timeout')),
        safe ? 3500 : 12000,
      );
      let done = false;
      function cancel() {
        if (!res.writableFinished) upstream.destroy();
      }
      res.once('close', cancel);
      function finish() {
        done = true;
        clearTimeout(deadline);
        res.off('close', cancel);
      }
      function failed() {
        if (done) return;
        finish();
        node.ready = false;
        if (res.destroyed) return;
        if (res.headersSent) return res.destroy();
        if (!safe) {
          req.unpipe(upstream);
          candidates.length = 0;
        }
        send();
      }
      upstream.on('error', failed);
      upstream.on('response', (reply) => {
        reply.on('error', failed);
        reply.on('end', finish);
        res.writeHead(reply.statusCode, { ...reply.headers, 'X-OIDC-Node': node.name });
        reply.pipe(res);
      });
      if (safe) upstream.end();
      else req.pipe(upstream);
    }
    send();
  });
}
function stop() {
  if (stopping) return;
  stopping = true;
  clearInterval(timer);
  for (const server of listeners) server.close();
  for (const node of pool) {
    clearTimeout(node.restart);
    node.child?.kill('SIGTERM');
  }
  setTimeout(() => {
    for (const node of pool) if (node.child?.exitCode === null) node.child.kill('SIGKILL');
    process.exit();
  }, 3500).unref();
}
const timer = setInterval(() => pool.forEach(probe), 500);
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, stop);
for (const port of [base, base + 1, base + 2]) {
  const server = entry(port);
  listeners.push(server);
  server.on('error', (err) => {
    console.error(port, err.code);
    process.exitCode = 1;
    stop();
  });
  server.listen(port, process.env.IAM_COMPOSE === 'yes' ? '0.0.0.0' : host);
}
pool.forEach(start);
