import Provider from 'oidc-provider';
import { createCipheriv, createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { apps, keys, escape, gateway, html, id, issuer, listen, page } from './common.mjs';
import { startClient } from './client.mjs';

import { RedisAdapter, cache } from './redis.mjs';
const sessions = cache('iam');
const loginScript = await readFile(new URL('login.js', import.meta.url));
const { jwk, salt } = keys;
const appFor = (clientId) => apps.find((app) => app.code === clientId);

// IAM 令牌只保存在共享 Redis，两个业务应用分别获取自己的 OIDC 令牌。
async function iam(path, options) {
  const response = await fetch(gateway + '/api/v1/' + path, {
    ...options,
    redirect: 'error',
    signal: AbortSignal.timeout(6000),
  });
  if (response.status >= 500) throw Error('IAM unavailable');
  return response.json();
}
async function profile(session, code) {
  const result = await iam('system/user/getInfo?appCode=' + code, {
    headers: { Authorization: 'Bearer ' + session.token },
  });
  return Number(result.code) === 200 && result.user ? result : undefined;
}
function encrypt(value) {
  const cipher = createCipheriv('aes-128-cbc', 'IamLocalDemoKey1', 'IamLocalDemoIv01');
  return Buffer.concat([cipher.update(value), cipher.final()]).toString('base64');
}
const provider = new Provider(issuer, {
  adapter: RedisAdapter,
  clients: apps.map((app) => ({
    client_id: app.code,
    client_secret: app.secret,
    redirect_uris: [app.origin + '/callback'],
    post_logout_redirect_uris: [app.origin + '/signed-out'],
    grant_types: ['authorization_code'],
    response_types: ['code'],
    token_endpoint_auth_method: 'client_secret_post',
    subject_type: 'pairwise',
  })),
  subjectTypes: ['pairwise'],
  pairwiseIdentifier: async (_ctx, accountId, client) => {
    const user = await sessions.get(accountId);
    if (!user) throw Error('expired session');
    return createHmac('sha256', salt)
      .update(client.clientId + ':' + user.uid)
      .digest('hex');
  },
  jwks: { keys: [jwk] },
  cookies: { keys: [keys.cookie] },
  features: {
    devInteractions: { enabled: false },
    rpInitiatedLogout: {
      enabled: true,
      logoutSource(ctx, form) {
        ctx.body = page(
          '退出所有示例应用',
          form +
            '<p>将同时结束销售报表和仓储管理的 OIDC 登录会话。</p><button form="op.logoutForm" name="logout" value="yes">确认退出</button>',
        );
      },
    },
  },
  responseTypes: ['code'],
  pkce: { required: () => true },
  ttl: {
    AccessToken: 900,
    Session: 3600,
    Grant: 3600,
    Interaction: 300,
    AuthorizationCode: 60,
    IdToken: 900,
  },
  claims: { openid: ['sub'], profile: ['name', 'app_code', 'permissions'] },
  interactions: { url: (_ctx, interaction) => '/interaction/' + interaction.uid },
  async findAccount(ctx, accountId) {
    const session = await sessions.get(accountId);
    if (!session) return;
    const app = appFor(ctx.oidc.client?.clientId);
    const info = await profile(session, app?.code || 'iam');
    if (!info) return;
    return {
      accountId,
      claims: async () => ({
        name: info.user.nickName,
        app_code: app?.code,
        permissions: info.permissions,
      }),
    };
  },
});
provider.on('end_session.success', (ctx) => {
  revoke(ctx).catch(() => console.error('OIDC logout storage unavailable'));
});
async function revoke(ctx) {
  if (!ctx.oidc.params.logout) return;
  const key = ctx.oidc.session.accountId;
  const session = await sessions.take(key);
  if (session)
    await iam('auth/logout', {
      method: 'DELETE',
      headers: { Authorization: 'Bearer ' + session.token },
    }).catch(() => console.error('IAM logout unavailable'));
}
const callback = provider.callback();
function login(res, label, error = '') {
  html(
    res,
    page(
      '登录 ' + label,
      `<p>使用统一身份账号，登录后可访问已获授权的应用。</p><form method="post">
    <label>账号<input id="username" name="username" autocomplete="username" required></label>
    <label>密码<input type="password" id="password" name="password" autocomplete="current-password" required></label>
    <input type="hidden" name="uuid" id="uuid"><section><input placeholder="验证码" aria-label="验证码" name="code" id="code" required><button type="button" id="send" class="secondary">获取验证码</button></section>
    <p id="message" role="status">${escape(
      error,
    )}</p><button type="submit">登录</button></form><script src="/login.js" defer></script>`,
    ),
  );
}
await listen(issuer, async (req, res, url) => {
  if (url.pathname === '/login.js')
    return res.writeHead(200, { 'Content-Type': 'text/javascript' }).end(loginScript);
  const match = url.pathname.match(/^\/interaction\/([\w-]+)(\/otp)?$/);
  if (!match) return callback(req, res);
  const { uid, prompt, params, session, grantId } = await provider.interactionDetails(req, res);
  const app = appFor(params.client_id);
  if (!app || uid !== match[1]) return res.writeHead(400).end();
  if (prompt.name === 'consent') {
    // 固定的第一方客户端，仅授权预置的 openid 和 profile 范围。
    const grant = grantId
      ? await provider.Grant.find(grantId)
      : new provider.Grant({ accountId: session.accountId, clientId: app.code });
    grant.addOIDCScope('openid profile');
    return provider.interactionFinished(req, res, { consent: { grantId: await grant.save() } });
  }
  if (prompt.name !== 'login') return res.writeHead(400).end();
  if (req.method === 'GET') return login(res, app.label);
  if (req.method !== 'POST' || req.headers.origin !== issuer) return res.writeHead(403).end();
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 4096) return res.writeHead(413).end();
  }
  const { username, password, uuid, code } = Object.fromEntries(new URLSearchParams(body));
  if (!username || !password) return res.writeHead(400).end();
  const otp = !!match[2];
  if (!otp && (!uuid || !code)) return login(res, app.label, '请先获取验证码。');
  const result = await iam('auth/' + (otp ? 'sendOtpSms' : 'login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: encrypt(username),
      password: encrypt(password),
      ...(otp ? {} : { uuid, code }),
    }),
  });
  const ok = Number(result.code) === 200;
  if (otp)
    return res
      .writeHead(ok ? 200 : 400, { 'Content-Type': 'application/json' })
      .end(
        JSON.stringify(
          ok ? { uuid: result.data } : { message: result.msg || '获取失败，请稍后重试' },
        ),
      );
  if (!ok) return login(res, app.label, result.msg || '登录失败，请重新获取验证码。');
  const entry = { token: result.data.access_token };
  const info = await profile(entry, 'iam');
  if (!info) return login(res, app.label, '无法读取身份，请重新登录。');
  entry.uid = info.user.userId;
  const accountId = id();
  await sessions.set(accountId, entry, 3600);
  return provider.interactionFinished(
    req,
    res,
    { login: { accountId } },
    { mergeWithLastSubmission: false },
  );
});
for (const app of apps) await startClient(app);

// 入口进程被强制结束时回收子进程，避免遗留内部监听端口。
process.once('disconnect', () => process.exit(0));
process.send?.('listening');
