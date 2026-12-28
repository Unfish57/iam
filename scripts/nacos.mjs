// 仅连接回环地址或 Compose 内部服务。凭证只在进程内使用，不写入命令行、URL 或日志。
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const container = process.env.IAM_COMPOSE === 'yes';
const base = container ? 'http://nacos:8848/nacos/v3' : 'http://127.0.0.1:18848/nacos/v3';
const password = container
  ? process.env.NACOS_PASSWORD
  : readFileSync('.env.nacos', 'utf8').match(/^NACOS_PASSWORD=(.+)$/m)?.[1];
assert.ok(password, '缺少本机 Nacos 凭证');
async function post(path, data) {
  const res = await fetch(base + path, {
    method: 'POST',
    redirect: 'error',
    body: new URLSearchParams(data),
    signal: AbortSignal.timeout(5000),
  });
  // 空卷尚无管理员时，Nacos 3.3 登录可返回纯文本 403。仅由 --init 走一次性初始化接口。
  if (path === '/auth/user/login' && res.status === 403) return {};
  if (!res.headers.get('content-type')?.includes('json')) throw Error(path + ' HTTP ' + res.status);
  return res.json();
}
async function login() {
  const auth = await post('/auth/user/login', { username: 'nacos', password });
  return auth.accessToken || auth.data?.accessToken;
}
let token = await login();
if (!token && process.argv.includes('--init')) {
  // 仅初始化尚未设置管理员的空数据卷，不重置已有用户。
  await post('/auth/user/admin', { password });
  token = await login();
}
assert.ok(token, '请核对 .env.nacos 是否与本机数据卷匹配');
if (process.argv.includes('--init')) {
  console.log('Nacos 登录成功');
  await seedConfig('iam-service.yaml');
  await seedConfig('orders-example.yaml');
} else {
  for (const [serviceName, port] of [
    ['iam-service', 18081],
    ['orders-example', 18082],
  ]) {
    const query = new URLSearchParams({
      serviceName,
      groupName: 'DEFAULT_GROUP',
      healthyOnly: 'true',
    });
    const res = await fetch(base + '/client/ns/instance/list?' + query, {
      headers: { accessToken: token },
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    const result = await res.json();
    assert.equal(result.code, 0);
    const instances = result.data?.hosts ?? result.data;
    const ok = instances?.some(
      (i) => i.ip === '127.0.0.1' && i.port === port && i.healthy && i.enabled,
    );
    assert.ok(ok, serviceName + ' 未发现健康实例');
    const ports = instances
      .filter((i) => i.ip === '127.0.0.1' && i.healthy && i.enabled)
      .map((i) => i.port)
      .sort();
    console.log(serviceName, ports, 'healthy');
    if (serviceName === 'iam-service') {
      if (process.argv.includes('--ha')) assert.deepEqual(ports, [18081, 18083]);
      if (process.argv.includes('--single')) assert.deepEqual(ports, [18081]);
    }
  }
}

// 仅在本机创建缺失的模板。鉴权失败、网络错误等均中止，不能当作空配置。
async function seedConfig(dataId) {
  const params = { namespaceId: 'public', groupName: 'IAM_LOCAL', dataId };
  const path = '/admin/cs/config';
  const options = { headers: { accessToken: token }, redirect: 'error' };
  const read = async () => {
    const res = await fetch(base + path + '?' + new URLSearchParams(params), {
      ...options,
      signal: AbortSignal.timeout(5000),
    });
    const result = await res.json();
    if (res.status === 404 && result.code === 20004) return null;
    assert.ok(
      res.ok && result.code === 0 && typeof result.data?.content === 'string',
      dataId + ' 配置查询失败 ' + result.code,
    );
    return result.data.content;
  };
  if ((await read()) !== null) {
    console.log('保留 IAM_LOCAL/' + dataId);
    return;
  }
  const content = readFileSync(new URL('../nacos/' + dataId, import.meta.url), 'utf8');
  const res = await fetch(base + path, {
    ...options,
    method: 'POST',
    body: new URLSearchParams({ ...params, content, type: 'yaml' }),
    signal: AbortSignal.timeout(5000),
  });
  assert.ok(res.ok && (await res.json()).code === 0, dataId + ' 初始化失败');
  assert.ok((await read()) === content, dataId + ' 回读不一致');
  console.log('创建 IAM_LOCAL/' + dataId);
}
