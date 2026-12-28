import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { createGateway, upstreamPorts } from '../scripts/iam-gateway.mjs';
import { handleApp } from '../examples/shared/gateway.mjs';
import { sales } from '../examples/reports/app.mjs';
import { warehouse } from '../examples/wms/app.mjs';

assert.deepEqual(upstreamPorts(18080, '18081,18083'), [18081, 18083]);
for (const invalid of ['18080', '0', '22,22', 'foo', '65536', '1,2,3']) {
  assert.throws(() => upstreamPorts(18080, invalid));
}

const servers = [];
async function serve(handler) {
  const server = createServer(handler);
  servers.push(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}

const hits = [];
const avatarPath = '/api/v1/system/user/profile/avatar';
async function mock(name) {
  const state = { name, up: true, mode: 'ok', avatar: 'ok', probes: 0 };
  state.port = await serve(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/actuator/health') {
      state.probes++;
      return res.end(JSON.stringify({ status: state.up ? 'UP' : 'DOWN' }));
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    hits.push({
      name,
      method: req.method,
      url: req.url,
      auth: req.headers.authorization,
      internal: ['x-iam-service-key', 'from-source', 'user_id'].filter((key) => key in req.headers),
      body: Buffer.concat(chunks).toString(),
    });
    if (req.url.split('?', 1)[0] === avatarPath) {
      if (state.avatar === 'unavailable') {
        return res.writeHead(503).end(JSON.stringify({ code: 503, msg: '文件服务暂不可用' }));
      }
      if (state.avatar === 'hang') return;
    }
    if (state.mode === 'reset') return res.destroy();
    if (state.mode === 'hang') return;
    if (state.mode === 'unavailable') return res.writeHead(503).end();
    if (state.mode === 'denied') return res.writeHead(403).end();
    res.end(
      JSON.stringify({
        name,
        code: 200,
        user: { nickName: '本地演示' },
        roles: ['admin'],
        permissions: ['*:*:*'],
      }),
    );
  });
  return state;
}
async function until(fn) {
  const due = Date.now() + 3000;
  while (!fn()) {
    assert.ok(Date.now() < due, '等待探测超时');
    await delay(10);
  }
  await delay(10);
}

let gateway;
try {
  const a = await mock('A'),
    b = await mock('B');
  gateway = await createGateway([a.port, b.port], {
    checkMs: 25,
    probeMs: 300,
    cooldownMs: 120,
    readMs: 180,
    avatarReadMs: 220,
    writeMs: 300,
  });
  const port = await serve((req, res) => {
    if (req.url.startsWith('/api/')) return gateway.proxy(req, res);
    return handleApp(req, res, origin, req.url.startsWith('/wms/') ? warehouse : sales);
  });
  const origin = 'http://127.0.0.1:' + port;
  const call = (path = '/api/check?key=1', opts = {}) =>
    fetch(origin + path, {
      headers: {
        Authorization: 'Bearer gateway-test',
        'X-Iam-Service-Key': 'external',
        'from-source': 'external',
        user_id: 'external',
      },
      ...opts,
      signal: AbortSignal.timeout(4000),
    });
  const get = async () => (await (await call()).json()).name;
  assert.equal(await get(), 'A');
  assert.equal(await get(), 'B');
  assert.deepEqual(hits.at(-1).internal, []);
  assert.equal(hits.at(-1).auth, 'Bearer gateway-test');
  assert.equal(hits.at(-1).url, '/api/check?key=1');
  a.mode = 'denied';
  assert.equal((await call()).status, 403);
  assert.equal(hits.length, 3);
  assert.equal(await get(), 'B');
  console.log('OK round-robin, no retry on 403');

  a.mode = 'ok';
  for (const [mode, method] of [
    ['unavailable', 'GET'],
    ['hang', 'GET'],
    ['unavailable', 'POST'],
    ['hang', 'DELETE'],
  ]) {
    a.avatar = b.avatar = mode;
    const before = hits.length;
    const response = await call(avatarPath + '?v=1', { method });
    assert.equal(response.status, 503);
    if (mode === 'unavailable') assert.equal((await response.json()).msg, '文件服务暂不可用');
    assert.equal(hits.length, before + 1, '不向共享存储重复请求');
    const login = await call('/api/v1/auth/login', { method: 'POST' });
    assert.equal(login.status, 200);
    const identity = await call('/api/v1/system/user/getInfo');
    assert.equal(identity.status, 200);
    assert.notEqual((await login.json()).name, (await identity.json()).name);
    console.log('OK storage failure isolated to avatar:', method, mode);
  }
  a.avatar = b.avatar = 'ok';
  assert.equal((await call(avatarPath)).status, 200);
  assert.equal(await get(), 'B');

  for (const mode of ['reset', 'hang', 'unavailable']) {
    a.mode = mode;
    const count = hits.length;
    assert.equal(await get(), 'B');
    assert.deepEqual(
      hits.slice(count).map((x) => x.name),
      ['A', 'B'],
    );
    a.mode = 'ok';
    assert.equal((await call('/wms/stock')).status, 200);
    assert.equal((await call('/demo/report')).status, 200);
    for (const hit of hits.slice(-2)) {
      assert.equal(hit.auth, 'Bearer gateway-test');
      assert.equal(hit.name, 'B');
      assert.match(hit.url, /^\/api\/v1\/system\/user\/getInfo\?appCode=(demo|wms)$/);
    }
    const n = a.probes;
    await until(() => a.probes > n);
    assert.equal(await get(), 'B');
    assert.equal(await get(), 'A');
    assert.equal(await get(), 'B');
    console.log('OK GET retry, business isolation, recovery:', mode);
  }
  const writes = hits.length;
  a.mode = 'reset';
  const post = () => call('/api/write', { method: 'POST', body: 'test-body' });
  assert.equal((await post()).status, 503);
  assert.equal(hits.length, writes + 1);
  assert.equal(hits.at(-1).body, 'test-body');
  assert.equal((await post()).status, 200);
  assert.equal(hits.at(-1).name, 'B');
  console.log('OK lost write response not replayed');

  a.up = false;
  b.up = false;
  const n = b.probes;
  await until(() => b.probes > n);
  const count = hits.length;
  assert.equal((await call()).status, 503);
  assert.equal((await call('/wms/stock')).status, 503);
  assert.equal(hits.length, count);
  b.up = true;
  const prev = b.probes;
  await until(() => b.probes > prev);
  assert.equal(await get(), 'B');
  console.log('OK active health check, all down 503, B recovered');
} finally {
  gateway?.close();
  for (const server of servers) {
    server.close();
    server.closeAllConnections();
  }
}
