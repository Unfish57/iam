import { request } from 'node:http';

const container = process.env.IAM_COMPOSE === 'yes';
const retryable = new Set([502, 503, 504]);

export function upstreamPorts(port, override = process.env.IAM_UPSTREAM_PORTS) {
  const ports = (override ?? [port + 1, port + 3].join(',')).split(',').map((s) => s.trim());
  if (
    ports.length > 2 ||
    ports.some((s) => !/^[1-9]\d{0,4}$/.test(s) || +s > 65535 || +s === port) ||
    new Set(ports).size !== ports.length
  ) {
    throw Error('IAM_UPSTREAM_PORTS 需要一到两个不同的本机 IAM 端口，不能指向网关自身');
  }
  return ports.map(Number);
}

// 每一跳由 Node 重新管理连接和分块编码。
function forwardHeaders(input) {
  const headers = { ...input };
  const nominated = (headers.connection ?? '').toLowerCase().split(',');
  for (const name of [
    'connection',
    // 仅保留用户授权头，内部调用凭据和身份信息由受信任的服务生成。
    'x-iam-service-key',
    'x-iam-app-code',
    'from-source',
    'user_id',
    'username',
    'nickname',
    'user_key',
    'login_user',
    'keep-alive',
    'transfer-encoding',
    'upgrade',
    'proxy-connection',
    'proxy-authorization',
    'proxy-authenticate',
    'trailer',
    'te',
    ...nominated,
  ])
    delete headers[name.trim()];
  return headers;
}

export async function createGateway(
  ports,
  {
    checkMs = 1000,
    probeMs = 750,
    cooldownMs = 2000,
    readMs = 1500,
    avatarReadMs = 8000,
    writeMs = 15000,
  } = {},
) {
  const pool = ports.map((port) => ({
    port,
    host: container ? (port === 18081 ? 'iam-a' : 'iam-b') : '127.0.0.1',
    ready: false,
    retryAt: 0,
    probing: false,
  }));
  let cursor = 0;

  function isolate(node) {
    node.ready = false;
    node.retryAt = Date.now() + cooldownMs;
  }

  async function probe(node) {
    if (node.probing || Date.now() < node.retryAt) return;
    node.probing = true;
    try {
      const response = await fetch('http://' + node.host + ':' + node.port + '/actuator/health', {
        signal: AbortSignal.timeout(probeMs),
        redirect: 'error',
      });
      const body = await response.json();
      if (!response.ok || body.status !== 'UP') {
        isolate(node);
      } else if (Date.now() >= node.retryAt) {
        // 在探测期间发生的业务请求故障优先，避免过早恢复。
        node.ready = true;
      }
    } catch {
      isolate(node);
    } finally {
      node.probing = false;
    }
  }
  await Promise.all(pool.map(probe));
  const timer = setInterval(() => pool.forEach(probe), checkMs);
  timer.unref();

  function proxy(req, res) {
    const healthy = pool.filter((node) => node.ready);
    const start = healthy.length ? cursor++ % healthy.length : 0;
    const candidates = [...healthy.slice(start), ...healthy.slice(0, start)];
    // 只有无请求体、尚未开始对外响应的 GET 能切换。写请求即使连接断开也不能重放。
    const safe =
      req.method === 'GET' &&
      !req.headers['transfer-encoding'] &&
      Number(req.headers['content-length'] ?? 0) === 0;
    // 两个节点共享头像桶。为对象读取留出连接和读取时间，依赖故障只影响头像。
    const avatar = req.url.split('?', 1)[0] === '/api/v1/system/user/profile/avatar';
    const timeoutMs = safe ? (avatar ? avatarReadMs : readMs) : writeMs;
    function dispatch() {
      const node = candidates.shift();
      if (!node) {
        req.resume();
        res.writeHead(503, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        return res.end(JSON.stringify({ code: 503, msg: 'IAM 暂不可用，请稍后再试' }));
      }
      let settled = false;
      const upstream = request({
        hostname: node.host,
        port: node.port,
        path: req.url,
        method: req.method,
        headers: { ...forwardHeaders(req.headers), host: node.host + ':' + node.port },
      });
      let timedOut = false;
      const deadline = setTimeout(() => {
        timedOut = true;
        upstream.destroy(Error('IAM upstream timeout'));
      }, timeoutMs);
      function cancel() {
        if (!res.writableFinished) upstream.destroy();
      }
      res.once('close', cancel);
      function finish() {
        settled = true;
        clearTimeout(deadline);
        res.off('close', cancel);
      }
      function failure() {
        if (settled) return;
        finish();
        if (req.aborted || res.destroyed) return;
        if (avatar && timedOut) {
          // 等待存储超时本身不能证明 IAM 掉线。只有健康检查失败才隔离该节点。
          void probe(node);
          if (node.ready) candidates.length = 0;
        } else {
          isolate(node);
        }
        if (res.headersSent) return res.destroy();
        if (!safe) {
          req.unpipe(upstream);
          candidates.length = 0;
        }
        dispatch();
      }
      upstream.on('error', failure);
      upstream.on('response', (response) => {
        if (!avatar && retryable.has(response.statusCode)) {
          response.destroy();
          failure();
          return;
        }
        response.on('error', failure);
        response.on('end', finish);
        res.writeHead(response.statusCode, {
          ...forwardHeaders(response.headers),
          'X-IAM-Upstream-Port': String(node.port),
        });
        response.pipe(res);
      });
      if (safe) upstream.end();
      else req.pipe(upstream);
    }
    dispatch();
  }
  return { proxy, close: () => clearInterval(timer) };
}
