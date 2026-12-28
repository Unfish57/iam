# 跨源单点登录与统一退出

[返回首页](../README.md) · [协议服务](../identity/server.mjs) · [客户端](../identity/client.mjs) · [浏览器回归](../qa/oidc.cjs)

原有 `/demo/` 与 `/wms/` 继续演示同源业务页面。这里另设两个独立来源的客户端，专门演示跨源认证和应用授权。客户端页面显示身份和权限，业务操作仍在原有页面中。

## 启动与验证

先启动 IAM 和网关，确保本机 `18080` 可访问。在项目根目录使用 Node.js 22.13+（22.x）或 24 的 LTS 版本运行以下命令。

```sh
pnpm --dir identity install --frozen-lockfile --ignore-scripts --prod
node identity/server.mjs
```

| 组件 | 本机入口 | 用途 |
| --- | --- | --- |
| OIDC 提供方 | [Discovery](http://127.0.0.1:18084/.well-known/openid-configuration) | 发布 issuer、授权端点、令牌端点、UserInfo、JWKS 与注销端点 |
| 销售客户端 | [销售报表](http://127.0.0.1:18085/) | 客户端 ID 为 `demo`，需要应用入口与 `demo:report:read` |
| 仓储客户端 | [WMS](http://127.0.0.1:18086/) | 客户端 ID 为 `wms`，需要应用入口与 `wms:stock:read` |

1. 打开销售客户端。首次访问会跳转到认证中心，使用演示库的管理员账号，点击「获取验证码」并输入本地模拟码。成功后浏览器回到销售客户端。
2. 点击「打开 WMS 仓储管理」。第二个应用发起独立的授权码请求，已有认证会话会跳过账号密码步骤。两个应用使用独立的客户端会话。
3. 点击「统一退出」并在认证中心确认。再次打开两个应用都应返回登录页。
4. 在新浏览器会话用 `reader` 登录销售客户端，切换到仓储客户端，预期显示无权访问。单点登录不会额外授予业务权限。

安装 Playwright 和 Chromium 后执行 `node qa/oidc.cjs`。设置 `OIDC_READER=yes` 可测试报表读者。若刚使用过相同账号，请等待 60 秒验证码冷却。设置 `IAM_DISPOSABLE_QA=yes` 时，网关、认证服务和客户端统一改用 28080、28084、28085 和 28086，运行测试脚本时也需要设置此变量。

## 认证链路

```mermaid
sequenceDiagram
    actor U as 用户
    participant S as 销售客户端
    participant OP as OIDC 提供方
    participant G as 网关与 IAM
    participant W as 仓储客户端
    U->>S: 访问受保护页面
    S->>OP: 授权码请求 + S256 + state + nonce
    OP->>G: 请求验证码并提交 IAM 登录
    G-->>OP: IAM 会话令牌
    OP-->>S: 回调授权码
    S->>OP: 后端使用 verifier 与客户端凭证换取令牌
    S->>OP: UserInfo
    OP->>G: 查询 demo 身份
    OP-->>S: 受限的用户信息
    U->>W: 切换应用
    W->>OP: 独立授权码请求
    OP-->>W: 复用已有认证会话并返回新授权码
    W->>OP: 换取令牌并获取 UserInfo
    OP->>G: 查询 wms 身份
    W-->>U: 根据入口与读取权限展示或拒绝
    U->>OP: 确认统一注销
    OP->>G: 注销本次 IAM 会话
```

- 认证服务使用 `oidc-provider`，禁用内置演示登录。仅注册两个第一方客户端及精确回调地址，自动批准预设的 `openid profile` 范围。浏览器不会接收 IAM 令牌、客户端密钥或 OIDC 访问令牌。
- 客户端使用 `openid-client` 执行发现、授权码交换和 ID Token 验证。每次授权使用新的 PKCE verifier、state、nonce，交易记录五分钟过期，回调后即删除。客户端服务端保存访问令牌，浏览器持有独立的 HttpOnly 会话 Cookie。
- 认证中心使用固定的客户端与应用映射向 IAM 请求最新身份。客户端检查 UserInfo 的 subject、应用编码及授权项。登录成功但缺少业务权限时，受保护页面返回 HTTP 403。
- 注销通过 RP-Initiated Logout 进行。确认后提供方撤销该会话的授权并请求 IAM 注销，其他客户端下次请求 UserInfo 时识别令牌失效。门户原先通过常规登录创建的另一条独立会话不受影响。

## 双实例与持久化

```mermaid
flowchart LR
  C[浏览器] --> P[统一入口 18084 / 18085 / 18086]
  P --> A[工作进程 A]
  P --> B[工作进程 B]
  A & B --> K[持久密钥文件]
  A & B --> R[(Redis 共享会话)]
  A & B --> G[IAM 网关 18080]
  G --> I[IAM A / B]
  I --> R
  I --> M[(MySQL 授权版本与角色)]
```

每个工作进程同时服务提供方和两个客户端。进程 A 使用 18104–18106，B 使用 18114–18116。入口按就绪状态轮询，定期探测 Redis 和节点身份，进程退出后自动拉起。只对限定的只读请求在响应头到达前尝试一次切换。登录提交、授权、回调和注销不自动重放，若操作中途断开，请从业务入口重新开始。

默认首次启动在 `.iam-secrets/local.json` 创建 RSA 3072 位签名私钥、Cookie 签名密钥、两个客户端密钥及 subject 盐。隔离测试使用 qa.json。文件为明文，目录权限 0700，文件 0600。单独加密备份，禁止提交仓库。默认文件丢失会生成新身份，不能继续验证旧凭据。升级旧版内存服务需重新登录一次。

跨主机部署时通过 `OIDC_KEY_FILE` 指定同一份预置 JSON 的受限副本，权限 0400 或 0600，文件缺失或无效时启动失败。保持 issuer、回调地址和 [Redis 配置](oidc-redis.md) 一致。示例未提供自动密钥轮换。

## 部署边界

本机 HTTP 回环环境的 Cookie 不按端口隔离，仅适合可信演示。仅签发短期令牌，不提供刷新令牌。生产环境需独立可信域、HTTPS、冗余入口及跨主机部署，另行配置 Redis 和 MySQL 高可用。进程故障演练见[复现步骤](oidc-ha-test.md)。

## 体验截图

| 统一登录 | 已登录的销售客户端 |
| --- | --- |
| [![认证页](images/oidc-login.png)](images/oidc-login.png) | [![销售客户端](images/oidc-sales.png)](images/oidc-sales.png) |

| 管理员免重复登录进入 WMS | 读者认证成功但缺少 WMS 权限 |
| --- | --- |
| [![WMS 登录](images/oidc-wms.png)](images/oidc-wms.png) | [![读者拒绝](images/oidc-denied.png)](images/oidc-denied.png) |

[查看读者在销售客户端拿到的应用权限](images/oidc-sales-reader.png)
