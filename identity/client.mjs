import { cache } from './redis.mjs';
import * as oidc from 'openid-client';
import { apps, escape, html, id, issuer, listen, page, redirect } from './common.mjs';

function cookie(req, name) {
  return req.headers.cookie
    ?.split('; ')
    .find((item) => item.startsWith(name + '='))
    ?.slice(name.length + 1);
}
function writeCookie(res, name, value, maxAge) {
  res.setHeader(
    'Set-Cookie',
    name + '=' + value + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + maxAge,
  );
}

// 每个业务客户端只持有自己的授权码交易和 OIDC 会话，使用服务端 UserInfo 实时核对应用身份。
export async function startClient(app) {
  const other = apps.find((item) => item !== app);
  // 延迟发现，避免首个节点启动时等待尚未就绪的公共入口。
  let configPromise;
  const discover = () =>
    (configPromise ??= oidc
      .discovery(new URL(issuer), app.code, app.secret, oidc.ClientSecretPost(app.secret), {
        execute: [oidc.allowInsecureRequests, oidc.enableNonRepudiationChecks],
      })
      .catch((error) => {
        configPromise = undefined;
        throw error;
      }));
  const pending = cache(app.code + ':pending'),
    sessions = cache(app.code + ':sessions');
  const sessionKey = 'rp_' + app.code,
    transactionKey = 'txn_' + app.code;
  await listen(app.origin, async (req, res, url) => {
    if (req.method !== 'GET') return res.writeHead(405).end();
    const config = await discover();
    const sid = cookie(req, sessionKey);
    const session = await sessions.get(sid);
    if (url.pathname === '/login') {
      const verifier = oidc.randomPKCECodeVerifier(),
        state = oidc.randomState(),
        nonce = oidc.randomNonce(),
        handle = id();
      await pending.set(handle, { verifier, state, nonce }, 300);
      writeCookie(res, transactionKey, handle, 300);
      return redirect(
        res,
        oidc.buildAuthorizationUrl(config, {
          scope: 'openid profile',
          response_type: 'code',
          redirect_uri: app.origin + '/callback',
          state,
          nonce,
          code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
          code_challenge_method: 'S256',
        }),
      );
    }
    if (url.pathname === '/callback') {
      const handle = cookie(req, transactionKey);
      const txn = await pending.take(handle);
      if (!txn) return res.writeHead(400).end();
      const tokens = await oidc.authorizationCodeGrant(config, url, {
        pkceCodeVerifier: txn.verifier,
        expectedState: txn.state,
        expectedNonce: txn.nonce,
        idTokenExpected: true,
      });
      const key = id();
      await sessions.set(
        key,
        { access: tokens.access_token, subject: tokens.claims().sub },
        tokens.expires_in,
      );
      writeCookie(res, sessionKey, key, tokens.expires_in);
      return redirect(res, '/');
    }
    if (url.pathname === '/signed-out') {
      await sessions.drop(sid);
      writeCookie(res, sessionKey, '', 0);
      return html(
        res,
        page('已退出登录', '<p>两个 OIDC 示例的会话已结束。</p><a href="/login">重新登录</a>'),
      );
    }
    if (url.pathname === '/logout') {
      return redirect(
        res,
        oidc.buildEndSessionUrl(config, {
          client_id: app.code,
          post_logout_redirect_uri: app.origin + '/signed-out',
        }),
      );
    }
    if (url.pathname !== '/') return res.writeHead(404).end();
    if (!session) return redirect(res, '/login');
    let user;
    try {
      user = await oidc.fetchUserInfo(config, session.access, session.subject);
    } catch (error) {
      if (error.response?.status !== 401) throw error;
      await sessions.drop(sid);
      writeCookie(res, sessionKey, '', 0);
      return redirect(res, '/login');
    }
    const keys = new Set(user.permissions || []);
    const allowed =
      user.app_code === app.code &&
      (keys.has('*:*:*') || (keys.has(app.code) && keys.has(app.read)));
    const links = `<a href="${other.origin}">打开${other.label}</a><a class="secondary" href="/logout">统一退出</a>`;
    if (!allowed)
      return html(
        res,
        page('无权访问' + app.label, '<p>当前身份缺少应用入口或读取权限。</p>' + links),
        403,
      );
    return html(
      res,
      page(
        app.label,
        `<p id="name">已登录 · ${escape(user.name)}</p>
    <article>应用编码　<strong>${app.code}</strong><br>客户端来源　${
          app.origin
        }<br>认证来源　${issuer}<br>授权方式　授权码 + PKCE</article>
    <strong>当前权限</strong><article><code>${[...keys].map(escape).join('<br>')}</code></article>
    <p>可直接切换业务系统，目标应用会独立检查您的权限。</p>${links}`,
      ),
    );
  });
}
