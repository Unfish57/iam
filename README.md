<p align="center">
  <img src="frontend/public/icons/icon-192x192.png" width="84" height="84" alt="IAM 盾牌标识">
</p>
<h1 align="center">IAM · 统一身份与权限管理</h1>
<p align="center">一套账号登录多个应用。每个应用只获得自己需要的权限。</p>
<p align="center">
  <a href="#快速启动">快速启动</a> ·
  <a href="#功能展示">功能展示</a> ·
  <a href="#系统架构">系统架构</a> ·
  <a href="#技术栈与中间件">技术栈与中间件</a> ·
  <a href="docs/access-control.md#管理端授权清单">授权清单</a> ·
  <a href="docs/storage.md">对象存储</a> ·
  <a href="docs/install.md">跨平台部署</a> ·
  <a href="docs/docker.md">Docker Compose</a> ·
  <a href="examples/orders/README.md">接入微服务</a> ·
  <a href="#安全与升级">安全与升级</a> ·
  <a href="LICENSE">MIT</a>
</p>

![管理员在 IAM 工作台查看应用、账号和权限来源](docs/images/console-admin.png)

## 为什么用 IAM

销售部门能看订单，只有主管能导出。仓库操作员能拣货，复核要交给另一人。把这些规则分别写在门户、报表和仓储系统里，人员调岗时就要逐一修改，还很难回答某个账号为什么能访问。

| 团队遇到的问题 | IAM 的处理方式 |
| --- | --- |
| 每个系统都要做登录和退出 | 同源应用复用门户会话，独立站点通过 OIDC 授权码和 PKCE 登录 |
| 同一个人在不同应用承担不同职责 | 角色归属应用，按应用编码筛选入口、角色与操作权限 |
| 部门主管可以看下级账号，但只能导出本部门账号 | 分别为查询和导出配置角色及数据范围，IAM 按当前操作计算可见记录 |
| 隐藏按钮后，用户仍可能直接请求接口 | 业务服务在服务端校验权限。查看和导出使用不同的授权点 |
| 管理员不知道权限来自哪个角色 | 工作台按账号和应用展示授权来源、缺少的权限及拒绝原因 |
| 撤权后还要等令牌过期 | 每次请求核对在线会话与主库授权版本。变更提交后，新请求重新加载权限 |
| 单个 IAM 实例下线影响业务 | 共享会话和签名密钥，网页网关探测可用实例，订单服务通过 Nacos 发现实例并隔离故障节点 |

适合需要统一账号和应用级授权的 Java 微服务团队。销售报表、WMS 和订单服务演示接入方式，业务数据为示例。租户隔离、仓库归属和订单数据范围仍由业务系统负责。

## 快速启动

首次体验推荐 **Docker Compose**，无需在宿主机安装 Java 或 Node.js。需要调试源码时，按操作系统准备开发工具，运行[双实例开发环境](docs/install.md#本机开发启动)。

| 环境 | 安装与启动 |
| --- | --- |
| [macOS](docs/install.md#macos) | Docker Desktop、Homebrew、Apple 芯片与 Intel 的工具路径 |
| [Windows](docs/install.md#windows) | 在 PowerShell 安装 WSL 2，在 Ubuntu 终端构建和启动 |
| [Linux](docs/install.md#linux) | 以 Ubuntu 为例安装 Docker Engine，支持 [SSH 访问](docs/install.md#远程访问) |
| [Docker Compose](docs/docker.md#首次运行) | 三种系统通用，容器内构建并启动双 IAM、订单、OIDC、网关和基础组件 |

下列命令从仓库根目录执行，选择一种方式即可。演示环境仅监听回环地址，使用模拟验证码，禁止直接暴露到公网。已有源码或数据请先看[换目录与复用已有环境](docs/install.md#复用已有环境)。

> **已有数据库请先备份。** 空卷首次启动会自动执行 01 至 09。已有 MySQL 8.0 数据时，先按[数据库迁移指南](docs/platform.md#已有数据库)恢复到 8.4 新卷。已完成 08 的 MySQL 8.4 库仍需执行 [09 管理资源迁移](docs/platform.md#09-管理资源)，再启动新版应用。

### Docker Compose

准备支持 `up --wait` 的 Docker Compose、Bash 和 OpenSSL。构建工具和应用均在容器中运行。首次构建需要访问[软件源](docs/docker.md#镜像与依赖更新)。部署前可按[发布检查](docs/release.md#发布安全检查)核对实际镜像和服务包。

```bash
bash scripts/stack.sh up
bash scripts/stack.sh status
```

打开 [IAM 管理端](http://127.0.0.1:18080/user/login)，[验证登录与权限](docs/install.md#验证登录与权限)。停止时运行 `bash scripts/stack.sh down`，保留数据卷和凭证。参见[完整部署、服务清单和排障](docs/docker.md)。

### 本地开发

以下命令仅启动单实例 IAM 和网页入口。完整微服务环境请使用[本机开发启动](docs/install.md#本机开发启动)。

准备 JDK 21、Maven 3.9、Node.js 24（或 22.13 及以上的 22.x）、pnpm 11.29.1 和 Docker Compose。以下方式容器化 MySQL、Redis 和 MinIO 社区分支 SILO，方便断点调试。前端构建与 OIDC 运行环境的区别见[开发指南](docs/platform.md)。

```bash
bash scripts/check-mysql.sh local && docker compose up --build -d --wait
mvn -B package
(cd frontend && pnpm install --frozen-lockfile --ignore-scripts && pnpm run build)
java -jar backend/target/iam-service-1.0.0-SNAPSHOT.jar
```

保持 Java 进程运行，在另一个终端进入仓库根目录执行 `node scripts/serve.mjs`，打开 [IAM 登录页](http://127.0.0.1:18080/user/login)。需要双 IAM、订单、OIDC 和配置中心时，按[多服务启动](docs/platform.md)或 [IDEA 联调](docs/deployment.md#本机-idea-联调)操作。

### 体验账号

**仅限隔离演示环境。** 输入账号和密码后先点「获取验证码」，再填写模拟验证码 `123456`。验证码与本次请求绑定，不能直接跳过获取步骤。

| 账号 | 演示密码 | 可体验的操作 |
| --- | --- | --- |
| admin | `@Admin1234` | 管理应用、分配角色、诊断权限、导出报表、复核出库 |
| reader | `IamRead2026!` | 查看销售报表，不能导出或进入 WMS |
| warehouse | `WmsStock2026!` | 查看库存、模拟拣货，不能复核出库 |

演示密码与浏览器端兼容参数均公开。请勿将演示部署直接暴露到公网。上线前阅读[安全说明](SECURITY.md)。

## 功能展示

### 从应用入口追溯到角色

在「我的应用」查看当前账号的入口，在工作台选择用户与应用，核对角色来源。普通用户必须同时拥有应用入口和对应操作权限。

| 应用门户 | 角色归属 |
| --- | --- |
| [![我的应用](docs/images/home.png)](docs/images/home.png) | [![为角色选择所属应用](docs/images/role-scope.png)](docs/images/role-scope.png) |

### 从账号查角色，从角色查成员

员工调岗时，先在「账号管理 → 更多 → 分配角色」核对当前授权，再到「角色管理 → 更多 → 分配用户」检查原角色还包含哪些人。

| 账号管理 | 角色成员 |
| --- | --- |
| [![账号管理](docs/images/accounts.png)](docs/images/accounts.png) | [![角色成员](docs/images/role-members.png)](docs/images/role-members.png) |

部门层级决定「本部门及下级」包含哪些人员。岗位用于描述工作职责，角色决定用户能进入哪些应用、执行哪些操作。

| 部门管理 | 岗位管理 |
| --- | --- |
| [![部门管理](docs/images/departments.png)](docs/images/departments.png) | [![岗位管理](docs/images/posts.png)](docs/images/posts.png) |

### 配置字典与追踪操作

列表里显示的「正常」「停用」来自状态字典。点击字典类型可以核对每个标签对应的接口值和排序。

| 字典管理 | 字典数据 |
| --- | --- |
| [![字典管理](docs/images/dictionary-types.png)](docs/images/dictionary-types.png) | [![字典数据](docs/images/dictionary-values.png)](docs/images/dictionary-values.png) |

遇到用户反馈「进不去」时，先在登录日志确认认证结果，再到操作日志按人员和时间查找请求。登录成功只说明身份已确认，还需核对应用入口和操作权限。

| 登录日志 | 操作日志 |
| --- | --- |
| [![登录日志](docs/images/login-audit.png)](docs/images/login-audit.png) | [![操作日志](docs/images/operation-audit.png)](docs/images/operation-audit.png) |

[逐页查看操作说明与大图](docs/walkthrough.md#管理端页面导览)

### 管理数据范围和登录会话

管理端角色可以按全部数据、指定部门、本部门、本部门及下级或仅本人授权。查询和导出分别校验权限。发现异常登录时，管理员可单独终止指定会话。[查看授权清单与配置示例](docs/access-control.md#管理端授权清单)

| 角色可见范围 | 在线会话 |
| --- | --- |
| [![按角色选择可见部门](docs/images/data-scope.png)](docs/images/data-scope.png) | [![查看并终止指定登录会话](docs/images/online.png)](docs/images/online.png) |

<details>
<summary>通知公告如何从管理端发布到应用门户</summary>

管理员可先保存草稿，确认发布后，登录用户在「我的应用」中即可阅读。将公告改回草稿即可撤回。[查看操作步骤](docs/walkthrough.md#管理数据范围会话和公告)

| 编辑与预览 | 门户展示 |
| --- | --- |
| [![编辑通知公告草稿](docs/images/notice-editor.png)](docs/images/notice-editor.png) | [![应用门户展示已发布内容](docs/images/bulletins.png)](docs/images/bulletins.png) |

</details>

### 同一账号体系，两套业务规则

| [销售报表](examples/reports/README.md) | [WMS 仓储](examples/wms/README.md) |
| --- | --- |
| [![报表管理员查看趋势及导出](docs/images/report-admin.png)](docs/images/report-admin.png) | [![仓库操作员查看库存及拣货](docs/images/wms-warehouse.png)](docs/images/wms-warehouse.png) |
| 用 reader 对比[只读视图](docs/images/report-reader.png)，核对导出限制 | 用 admin 对比[复核权限](docs/images/wms-admin.png)，区分拣货与复核 |

### 单点登录与应用授权

完整部署后先登录[独立销售客户端](http://127.0.0.1:18085/)，再打开 [WMS 客户端](http://127.0.0.1:18086/)。管理员可免重复登录。读者已经认证，但仍会被 WMS 拒绝。

| 登录后进入销售系统 | 同一读者访问 WMS |
| --- | --- |
| [![读者销售权限](docs/images/oidc-sales-reader.png)](docs/images/oidc-sales-reader.png) | [![WMS 拒绝缺少权限的用户](docs/images/oidc-denied.png)](docs/images/oidc-denied.png) |

[完整图文导览](docs/walkthrough.md) · [权限诊断](docs/access-control.md) · [OIDC 协议与统一退出](docs/oidc.md)

### 个人中心与私有头像

从右上角账号菜单进入「个人中心」，选择「更换头像」。支持 PNG 和 JPEG，文件最大 1 MiB，宽高各不超过 1024 像素。上传后刷新页面即可查看，选择「移除头像」可恢复默认图标。

[![个人中心展示演示账号的头像、基本资料和更换入口](docs/images/profile-avatar.png)](docs/images/profile-avatar.png)

两个 IAM 实例通过 MinIO Java SDK 访问同一个私有桶。请求切换到另一实例时，用户仍能读取自己的头像。浏览器只与 IAM 通信，无需持有存储密钥。

[存储架构与接入](docs/storage.md) · [云 OSS 扩展](docs/storage.md#扩展云-oss) · [验证账号隔离](qa/README.md#私有对象存储)

## 系统架构

```mermaid
flowchart TB
  U[用户浏览器] --> G[网页网关 · 管理端 / 报表 / WMS]
  U --> C[独立销售与 WMS 客户端]
  C --> OP[OIDC 双工作进程]
  OP --> G
  OP --> R[(Redis 会话与验证码)]
  G --> A[IAM A]
  G --> B[IAM B]
  U --> O[订单微服务]
  O -->|OpenFeign 鉴权| A
  O -->|OpenFeign 鉴权| B
  N[Nacos 服务发现与配置] -.->|实例列表与配置| O
  A & B -.->|注册与订阅| N
  A & B --> R
  A & B -->|私有头像| F[(MinIO / SILO)]
  A & B --> M[(MySQL 账号 / 角色 / 授权版本)]
```

订单服务通过 Nacos 获取地址，直接调用 IAM。Nacos 不转发业务请求。业务服务不读取 IAM 的数据库或 Redis。两个 IAM 实例共享登录状态，各自缓存权限快照。单机 Compose 中入口、数据库、对象存储、Redis 与 Nacos 仍有单点风险。

## 技术栈与中间件

只运行 IAM 后端时准备 Java 21、MySQL 和 Redis。使用网页管理端时增加 Node.js 网关。完整演示通过 Docker Compose 编排服务，按场景接入服务发现、对象存储和独立单点登录。

| 模块 | 技术栈 | 在项目中的作用 |
| --- | --- | --- |
| [管理端](frontend/) | React 18、Umi Max 4、Ant Design 5、Pro Components、Less | 应用门户、权限诊断、管理表单与审计查询 |
| [网页网关](docs/gateway.md) | Node.js 24、原生 HTTP | 托管静态页、转发同源请求、探测 IAM 实例 |
| [IAM 服务](backend/) | Java 21、Spring Boot 4、Spring MVC、AOP、BCrypt、JJWT | 登录认证、应用级 RBAC、操作审计 |
| [数据访问](docs/persistence.md) | MyBatis-Plus 3.5.19、JSqlParser、HikariCP、Apache POI | Mapper 查询、分页、连接池和 Excel 导入导出 |
| [订单微服务](examples/orders/) | Spring Cloud、OpenFeign、LoadBalancer、Resilience4j | 通过 [iam-client](iam-client/) 调用 IAM，选择实例并隔离故障 |
| [单点登录](identity/) | OAuth 2.0、OpenID Connect、PKCE、oidc-provider、openid-client | 独立站点复用登录，客户端分别校验应用权限 |
| 构建与运维 | Maven 3.9、pnpm、Docker Compose、Actuator、Micrometer | 多模块构建、服务编排、健康检查与指标 |

| 中间件与存储 | 使用场景 | 保存或提供的内容 |
| --- | --- | --- |
| [MySQL 8.4](db/) | 核心依赖 | 账号、组织、应用、角色、授权版本和审计记录 |
| [Redis 7.2](docs/oidc-redis.md) | 核心依赖 | 多实例共享登录会话与验证码，启用 OIDC 后还保存授权流程状态 |
| [Nacos 3.3.1](docs/nacos-config.md) | 微服务模式 | [服务注册与发现](docs/deployment.md#注册结果)、[集中配置](docs/nacos-config.md#本机启动)和[热更新](docs/nacos-config.md#热更新清单) |
| [SILO 与 MinIO Java SDK](docs/storage.md) | 私有头像 | 通过 S3 兼容接口读写私有对象，可扩展云 OSS |

[Caffeine](docs/auth-cache.md) 在每个 IAM 进程内缓存权限快照，无需单独部署。实例通过 MySQL 中的授权版本判断是否重新加载权限。

[完整技术栈与组件版本](docs/technology.md) · [数据访问与分页](docs/persistence.md) · [部署方式](docs/install.md)

<details>
<summary>应用 + RBAC 如何判定一次访问</summary>

![应用与角色权限模型](docs/images/application-rbac.svg)

[授权关系与边界](docs/application-rbac.md) · [权限版本与撤权时机](docs/auth-cache.md)
</details>

<details>
<summary>用户登录、订单鉴权和双实例故障转移</summary>

![微服务调用关系](docs/images/architecture.svg)
![认证授权时序](docs/images/auth-sequence.svg)
![双实例切换时序](docs/images/ha-sequence.svg)

[架构说明](docs/architecture.md) · [网页网关](docs/gateway.md) · [OIDC 会话和撤销](docs/oidc-redis.md)
</details>

## 接入微服务

[新应用接入示例](docs/rpc.md)展示采购服务如何通过 Nacos 发现 IAM。OpenFeign 和 LoadBalancer 位于调用方的 `iam-client`，IAM 服务端通过 Spring MVC 提供内部接口。

1. 在管理端登记业务应用，例如 `demo`，分别建立入口、查询和导出权限。创建角色并分配给账号。
2. 引入 `iam-client`，配置应用编码和服务凭证，在服务端声明操作要求。
3. 使用不同角色调用业务接口，检查用户身份、授权拒绝、退出和撤权。完整代码见[订单服务接入指南](examples/orders/README.md)。

```java
@GetMapping("/orders/export")
@RequiresPermissions({"demo:report:read", "demo:report:export"})
public String export() {
    return reportService.export();
}
```

## 如何验证接入

| 场景 | 预期结果 | 验证说明 |
| --- | --- | --- |
| 报表读者进入销售系统 | 允许查看，拒绝导出和仓储操作。注销后原令牌失效 | [应用和角色授权](docs/application-rbac.md) |
| 管理员撤回角色 | 同一会话在另一台 IAM 上的下一次查询重新计算权限 | [授权版本与缓存](docs/auth-cache.md) |
| 给部门主管分配不同的查看和导出范围 | 列表可查看下级部门，导出只包含获准导出的部门 | [按操作配置数据范围](docs/access-control.md#按操作配置数据范围) |
| 终止普通用户的一条会话 | 该会话再次请求受保护接口时需要重新登录，其他终端的会话不受影响 | [在线会话](docs/walkthrough.md#管理数据范围会话和公告) |
| 某个 IAM 失联 | 订单服务从 Nacos 获取实例列表，隔离故障节点并对只读鉴权重选一次。全部不可用时拒绝放行 | [故障转移与并发验证](qa/README.md#64-并发故障对照) |
| 头像存储暂时不可用 | 头像单独报错，网关保留健康节点处理登录及权限查询 | [网关切换规则](docs/gateway.md#切换规则) |
| 独立站点登录后更换 OIDC 节点 | 共享密钥与 Redis 会话，保留原登录和授权。会话存储不可用时拒绝访问 | [OIDC 演练](docs/oidc-ha-test.md) |

## 安全与升级

| 场景 | 操作 |
| --- | --- |
| 从旧版 Compose 升级 | 先[备份并迁移 MySQL](docs/platform.md#已有数据库)，保留原有配置、存储凭据和 OIDC 密钥，再[重建服务并验证](docs/docker.md#升级存储和应用) |
| 升级到 MyBatis-Plus | 现有调用方继续使用 `pageNum`、`pageSize` 和 `rows`、`total`。自定义查询请核对[分页与排序约定](docs/persistence.md#列表接口约定)，权限调整见[管理端授权清单](docs/access-control.md#管理端授权清单) |
| 从 npm 切换到 pnpm | 使用 Node.js 24 和 pnpm 11.29.1，分别按管理端和 OIDC 的锁文件[重新安装依赖](docs/platform.md#准备) |
| 准备分发 | 按[发布安全检查](docs/release.md#发布安全检查)审计依赖、两个可执行 JAR 和构建及运行镜像，核对[第三方许可](THIRD_PARTY_NOTICES.md) |
| 发现安全问题 | 按[安全报告流程](SECURITY.md#报告问题)私下提交脱敏信息，避免在公开 issue 中暴露凭据或用户数据 |

## 部署与参与

[版本变更](CHANGELOG.md) · [发布检查](docs/release.md) · [部署参数](docs/deployment.md) · [Nacos 热更新](docs/nacos-config.md) · [运维与恢复](docs/operations.md) · [贡献指南](CONTRIBUTING.md) · [安全报告](SECURITY.md)

原创代码采用 [MIT](LICENSE)。第三方代码、模板与依赖保留其各自的许可和署名，详见[第三方声明](THIRD_PARTY_NOTICES.md)。
