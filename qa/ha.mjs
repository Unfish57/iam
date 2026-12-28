import assert from 'node:assert/strict';
import { createCipheriv } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { execFileSync } from 'node:child_process';

// 仅针对本机 Nacos HA。脚本不管理进程，令牌只保存在本次测试的内存里。
const api = (port) => 'http://127.0.0.1:' + port + '/api/v1/';
const orders = 'http://127.0.0.1:18082/orders';
const registry = (mode) =>
  execFileSync(process.execPath, ['scripts/nacos.mjs', mode], { stdio: 'inherit' });
const users = [];
const count = () =>
  [18081, 18083].map(
    (port) =>
      readFileSync('target/iam-access/iam-' + port + '.log', 'utf8')
        .split('\n')
        .filter((line) => line.includes(' POST /rpc/v1/iam/inner/auth/getLoginInfo 200')).length,
  );
const delta = (before) => count().map((n, i) => n - before[i]);
function encode(value) {
  const cipher = createCipheriv('aes-128-cbc', 'IamLocalDemoKey1', 'IamLocalDemoIv01');
  return Buffer.concat([cipher.update(value), cipher.final()]).toString('base64');
}
async function call(port, path, method, headers = {}, body) {
  const res = await fetch(api(port) + path, {
    method,
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  const result = await res.json();
  assert.equal(Number(result.code), 200, path + ' ' + result.msg);
  return result;
}
async function check(user, exportCsv) {
  const res = await fetch(orders + (exportCsv ? '/export' : ''), {
    headers: user.headers,
    signal: AbortSignal.timeout(6000),
  });
  const expected = exportCsv && user.name === 'reader' ? 403 : 200;
  if (res.status !== expected)
    throw Error(user.name + ' HTTP ' + res.status + ' expected ' + expected);
  if (!exportCsv) assert.deepEqual(await res.json(), { orders: 647, user: user.name });
  else if (expected === 200) assert.match(await res.text(), /2026-Q4,647/);
  else await res.text();
}
async function batch(rounds) {
  const start = count();
  for (let i = 0; i < rounds; i++) {
    for (const csv of [false, true]) for (const user of users) await check(user, csv);
  }
  await delay(200);
  return delta(start);
}
async function identity(user) {
  const result = await call(18081, 'system/user/getInfo?appCode=demo', 'GET', user.headers);
  assert.equal(result.user.userName, user.name);
  if (user.name === 'reader') {
    assert.ok(result.permissions.includes('demo:report:read'));
    assert.ok(!result.permissions.includes('demo:report:export'));
  } else assert.ok(result.permissions.includes('*:*:*'));
}
async function alive() {
  try {
    const res = await fetch('http://127.0.0.1:18083/actuator/health', {
      signal: AbortSignal.timeout(1500),
    });
    return res.ok;
  } catch {
    return false;
  }
}

registry('--ha');
assert.ok(await alive());
try {
  for (const [name, password] of [
    ['reader', 'IamRead2026!'],
    ['admin', '@Admin1234'],
  ]) {
    const creds = { username: encode(name), password: encode(password) };
    const { data: uuid } = await call(18081, 'auth/sendOtpSms', 'POST', {}, creds);
    const login = await call(18083, 'auth/login', 'POST', {}, { ...creds, code: '123456', uuid });
    assert.ok(login.data?.access_token);
    const user = { name, headers: { Authorization: 'Bearer ' + login.data.access_token } };
    users.push(user);
    await identity(user);
    console.log(name, 'OTP 18081, login 18083, identity 18081 OK');
  }
  const before = await batch(10);
  console.log('双实例 RPC [18081, 18083]', before);
  assert.ok(before.every((n) => n > 0));
  console.log('READY 请在 IDEA 停止 IAM Replica (18083)，保留 IAM Discovery 和订单进程');
  const start = Date.now();
  let down = 0,
    attempts = 0;
  const errors = {};
  // 在切换时持续发出查询和导出请求，分别记录短暂故障和恢复后的结果。
  while (!down || Date.now() - down < 6000) {
    assert.ok(Date.now() - start < 120000, '未在规定时间内完成切换');
    try {
      await check(users[attempts % 2], attempts % 4 >= 2);
    } catch (e) {
      const kind = e.message.slice(0, 90);
      errors[kind] = (errors[kind] || 0) + 1;
      if (!kind.includes('HTTP 503')) throw e;
    }
    attempts++;
    if (!down && attempts % 4 === 0 && !(await alive())) down = Date.now();
    await delay(100);
  }
  console.log('切换期请求', attempts, '异常', JSON.stringify(errors));
  registry('--single');
  for (const user of users) {
    await identity(user);
    await call(18081, 'auth/refresh', 'POST', user.headers);
    console.log(user.name, '原令牌身份及刷新 OK');
  }
  const after = await batch(5);
  console.log('单实例 RPC [18081, 18083]', after);
  assert.deepEqual(after, [20, 0]);
  assert.deepEqual(errors, {}, '切换过程出现失败请求');
} finally {
  await Promise.all(
    users.map(async ({ name, headers }) => {
      await call(18081, 'auth/logout', 'DELETE', headers);
      for (const path of ['', '/export']) {
        assert.equal((await fetch(orders + path, { headers })).status, 401);
      }
      console.log(name, '退出后查询及导出 401 OK');
    }),
  );
}
