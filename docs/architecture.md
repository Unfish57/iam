# 架构与调用链

[应用 + RBAC 详解图与订单权限判定表](application-rbac.md)

IAM 的发布边界是一个可横向扩展的身份微服务。账号、角色、菜单和应用共享 IAM 的数据与事务边界。管理端、订单服务与 IAM 可以独立发布。包名中的 gateway 指 IAM 自身的 Servlet 入口，本机使用独立 [Node 网关](gateway.md)，生产入口由部署方提供。

```mermaid
flowchart LR
  Web[管理端] -->|/api/v1| Ingress[系统网关]
  Ingress --> IAM[iam-service]
  Web -->|/demo/| Report[同源报表服务]
  Web -->|/wms/| WMS[同源仓储服务]
  WMS -->|Bearer + getInfo| Ingress
  Report -->|Bearer + getInfo| Ingress
  Clients[跨源销售与 WMS 客户端] -->|授权码 + PKCE| OP[OIDC 服务]
  OP -->|登录与身份查询| Ingress
  OP -->|共享授权与会话| Cache
  Order[orders-example + iam-client] -->|Feign /rpc/v1| IAM
  IAM -->|ObjectStorage| Files[(MinIO / SILO)]
  IAM --> DB[(MySQL)]
  IAM --> Cache[(Redis)]
  Order -.发现.-> Nacos
  IAM -.注册和配置.-> Nacos
```

## 模块边界

- `iam-common` 提供两端共用的 HTTP 上下文、常量、通用类型与工具。数据库映射、Excel、分页和 JWT 签名在服务端。
- `iam-client` 只依赖公共库与接入所需的框架。Feign 通过服务名定位 IAM。鉴权服务不可用时禁止放行，业务异常交给宿主应用处理。
- `backend` 中的 gateway 完成请求过滤，auth 处理登录与验证码，security 负责会话和注解授权，facade 承接管理 API，application 组合应用身份查询，data 管理 Mapper 和数据服务。客户端过滤器不会装入服务端。
- `examples/orders` 作为 SDK 消费方独立构建。它复用 demo 应用的权限，不依赖 backend。独立产品应注册自己的应用编码。

IAM 服务通过 [MyBatis-Plus](persistence.md) 独占账号、角色和授权版本的写入。应用、订单和 OIDC 通过接口获取身份与权限。Redis 保存会话，各 IAM 实例的 Caffeine 缓存只负责加速授权查询。组件版本及边界见[技术栈](technology.md)。

## 请求如何获得权限

1. 管理端先请求 `POST /api/v1/auth/sendOtpSms`，拿到本次请求标识，再调用 `POST /api/v1/auth/login`。Redis 原子取出验证码，校验后不能重复使用。
2. IAM 签发用户令牌，Redis 保存登录状态。每次请求检查签名和在线会话。退出或强制下线后，原令牌不能继续访问受保护的资源。
3. 网页报表由服务端请求 `GET /api/v1/system/user/getInfo?appCode=demo`。Java 客户端使用 `POST /rpc/v1/iam/inner/auth/getLoginInfo`，同时提交用户令牌、应用编码和服务凭证。
4. TokenService 在主库读取授权版本，按版本复用[本机授权快照](auth-cache.md)，未命中时重新加载角色和授权。ApplicationIdentityService 检查应用状态并筛选所属角色。响应只裁剪副本，普通账号匹配完整编码或编码加冒号的前缀，demo 不会匹配 demo2。管理端 iam 沿用 system 权限前缀。管理员使用全局通配符。
5. 业务端再次检查操作权限。进入应用和导出数据是两项独立授权。示例不包含多租户行级隔离，业务数据范围需要由各业务服务处理。

## 为什么可以跨实例登录

两个 IAM 实例使用同一组签名密钥、Redis 会话和 MySQL 授权数据。JWT 用于验证令牌，Redis 记录会话是否仍在线。一个实例签发的令牌可由另一个实例校验，退出后也不能靠切换节点继续访问。登录过程中的验证码同样存放在共享 Redis 中。

```mermaid
sequenceDiagram
    participant U as 调用方
    participant A as IAM 18081
    participant B as IAM 18083
    participant R as Redis
    participant O as 订单服务
    participant N as Nacos
    U->>A: 申请验证码
    A->>R: 保存限时验证码
    U->>B: 提交登录请求
    B->>R: 消费验证码并写入会话
    B-->>U: 返回令牌
    O->>N: 订阅 iam-service
    N-->>O: 返回两个可用实例
    Note over B,N: 受控停止 18083 后，注册列表更新
    N-->>O: 仅剩 18081
    U->>O: 携带原令牌请求导出
    O->>A: 查询 demo 身份，携带服务凭证
    A->>R: 核验在线会话
    A-->>O: 返回应用内权限
    alt 具备读取和导出权限
        O-->>U: 200 CSV
    else 只有读取权限
        O-->>U: 403
    end
```

Nacos 提供实例列表并向两个 Java 服务推送[运行配置](nacos-config.md)。实际 HTTP 请求由订单进程中的负载均衡器选址，经 Feign 直接发送到 IAM。订单示例关闭额外的实例缓存，降低下线通知和实际路由之间的延迟。连接失败时仅对身份查询重选一次，仍失败则拒绝请求。注册中心与数据库、Redis 在本机均为单节点。

## 授权数据与责任边界

| 数据 | 存储位置 | 谁负责判断 |
| --- | --- | --- |
| 应用编码、状态和入口 | sys_application | IAM 校验目标应用 |
| 用户和角色 | sys_user → sys_user_role → sys_role | IAM 汇总角色 |
| 操作权限 | sys_role → sys_role_menu → sys_menu.perms | IAM 按应用筛选，订单服务检查方法权限 |
| 登录会话与验证码 | Redis | IAM 校验、刷新及撤销 |
| 订单归属、业务数据范围 | 业务服务自有存储 | 业务服务自行判断，示例只返回固定汇总 |

排查权限时先检查应用是否启用，再沿用户、角色、菜单检查授权关系，最后核对业务代码要求的权限。可从[演示数据](../db/05-reports.sql)、[身份过滤器](../iam-client/src/main/java/com/iam/verify/fillter/AuthFilter.java)和[订单控制器](../examples/orders/src/main/java/example/orders/OrdersApplication.java)对照阅读。

## 升级旧项目

- 根 pom 改为 Maven 聚合工程。清理旧 target，刷新 IDEA Maven 模型。部署产物改为 `backend/target/iam-service-1.0.0-SNAPSHOT.jar`。
- 原 verify 包已移至 iam-client。旧版通过 userKey 查询 Redis 的调用方式已移除。请同步升级服务端和客户端，在测试命名空间联调后切换流量。应用头改用 X-Iam-App-Code，所有 @InnerAuth 方法增加服务凭证校验。
- 个人中心的[头像接口](storage.md)通过统一存储接口访问私有对象桶。登录继续使用短信验证码，未使用的图片验证码生成器已移除。
- 升级时按[数据库迁移说明](platform.md#已有数据库)核对角色归属、授权版本和管理资源。已有库如缺少演示数据，先备份并对照 db 目录核对，避免重复插入。
