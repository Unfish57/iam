# 将 IAM 部署到微服务系统

**首次部署**请从 [macOS](install.md#macos)、[Windows](install.md#windows)、[Linux](install.md#linux) 或 [Docker Compose](docker.md) 开始。本页说明服务拓扑、IDEA 联调和生产配置。

构建产物为 `backend/target/iam-service-1.0.0-SNAPSHOT.jar`。IAM 持有自己的 MySQL、Redis 和私有对象桶，禁止业务服务直连这些存储。管理端可以独立部署，系统网关将公开的 IAM 管理 API 转发到 iam-service。Java 示例只用于验证接入，不需要随 IAM 上线。

从旧环境升级时，先完成[数据库迁移](platform.md#已有数据库)并核对 Nacos 的配置与授权备份。演示环境的 8.4 新数据卷不复用 8.0 数据目录。恢复后保留旧卷，待验收通过再决定留存时间。

## 部署拓扑与端口

[完整容器部署](docker.md)可启动全部应用。下表为开发模式，基础 Compose 只启动组件。Java 进程由 IDEA 或命令行启动，管理端由 Node 预览。下表均为本机回环地址，容器之间或跨主机部署时需改用实际可达的服务地址。

| 服务 | 主机端口 | 容器端口 | 作用 |
| --- | --- | --- | --- |
| 管理端与报表 | 18080 | — | 本地网关，探测 18081、18083 |
| iam-service | 18081、18083 | — | IAM Discovery 和 IAM Replica |
| orders-example | 18082 | — | 订单查询、导出 |
| OIDC 认证服务 | 18084 | — | 本机授权、令牌、UserInfo、退出 |
| OIDC 客户端 | 18085、18086 | — | 销售与 WMS 跨源演示 |
| MySQL 8.4 | 13316 | 3306 | IAM 数据，首次空卷执行 db/01 至 09 脚本 |
| MinIO 社区分支 SILO | 19000 | 9000 | [私有头像与云 OSS 接入](storage.md) |
| Redis 7.2 | 16389 | 6379 | 会话、验证码，演示环境未配置命名卷 |
| Nacos 3.3.1 | 18088 | 8080 | 管理控制台 |
| Nacos 3.3.1 | 18848、19848 | 8848、9848 | 服务发现 HTTP 与客户端 gRPC |

配置来源包括 [Compose 基础服务](../compose.yaml)、[Nacos 扩展](../compose.nacos.yaml)、[IAM 本地注册配置](../backend/src/main/resources/application-local-nacos.yml)和[订单本地注册配置](../examples/orders/src/main/resources/application-local-nacos.yml)。

## 本机 IDEA 联调

1. 在仓库根目录执行 `bash scripts/nacos-local.sh`。需要 Docker Compose、OpenSSL 和 Node.js，推荐使用[开发环境](install.md)中的 Node.js 24。该脚本复用 MySQL 和 Redis，创建 Nacos 3.3.1 单机实例，首次初始化管理员并核对登录。凭证位于 Git 忽略的 `.env.nacos`，重启复用此文件和持久卷。不要提交或转发该文件。
2. 打开[控制台](http://127.0.0.1:18088/)，使用 nacos 和本机文件中 NACOS_PASSWORD 的值。只绑定回环网络，HTTP 服务端口为 18848，客户端 gRPC 端口为 19848。本机演示使用管理员凭证，仅适用于独占开发环境。
3. 在 IDEA 同步根 Maven 工程，运行 **Nacos Local**。两个配置使用仓库根目录作为工作目录，并显式传入 `--spring.profiles.active=local-nacos`。直接运行 main 方法可能遗漏此参数。该环境保留模拟短信，不启用静态服务实例。请勿设置 IAM_SERVER_URL，以免跳过服务发现。
4. 确认 IDEA 两个控制台均出现 register finished。运行 `node scripts/nacos.mjs` 验证 DEFAULT_GROUP 中的两个健康实例，再执行 `node qa/orders.mjs` 验证权限链路。前一次登录后等 60 秒，避免触发短信限流。
5. 先在 IDEA 停止两个 Java 进程。仅停止 Nacos 时运行 `docker compose --env-file .env.nacos -f compose.yaml -f compose.nacos.yaml stop nacos`。保留持久卷与凭证文件。

本机 local-nacos 同时使用服务发现和 [Nacos 配置中心](nacos-config.md)。首次启动前必须初始化 IAM_LOCAL 下的两份配置。

### 双实例运行

运行过旧版脚本的环境也需先执行一次 `bash scripts/nacos-local.sh`。脚本仅在缺失时生成独立的 `.env.iam-jwt`。该文件仅由 IAM 加载，不随订单服务发布。所有 local-nacos 实例使用同一签名密钥和 Redis，切勿将密钥提交到仓库。首次从进程随机密钥切换、或更换密钥后需要重新登录。

停止已有单实例组合，在 IDEA 运行 **Nacos HA**，同时启动 IAM Discovery（18081）、IAM Replica（18083）和 Orders Discovery（18082）。使用 `node scripts/nacos.mjs --ha` 确认两个 iam-service 实例健康。

订单服务在 Nacos 模式下使用注册客户端维护的列表，关闭 Spring Cloud LoadBalancer 的额外缓存。订单示例为身份查询启用[实例级熔断](../examples/orders/README.md#实例级熔断)，连接与读取超时分别为 300 ms 和 800 ms。更新已有 IDEA 工程时请重新同步 Maven 并重启订单进程。复测步骤见[故障转移测试](../qa/README.md#双实例故障转移)。

仅订单服务到 IAM 这一段按服务名选址。本机[网页网关](gateway.md)独立探测两台 IAM。两实例必须共享签名密钥、Redis 和数据库。完整部署见[一键启动](platform.md)，旧库先执行[角色迁移](access-control.md#升级已有数据库)。

## 注册结果

在 Nacos 3.3.1 控制台顶部选择 `public` 命名空间，打开「服务管理 → 服务列表」。核对 `DEFAULT_GROUP` 下的「IP 数」和「健康实例数」。双实例模式下，`iam-service` 两列都应为 2，`orders-example` 两列都应为 1。

服务注册使用 `DEFAULT_GROUP`，本机演示配置使用 [`IAM_LOCAL` 配置组](nacos-config.md#本机启动)。若能找到服务但配置未生效，请在「配置管理 → 配置列表」核对分组和 Data ID。

![Nacos 服务列表中两个 IAM 实例和一个订单实例](images/nacos.png)

点击 `iam-service` 右侧的「详情」。在 `DEFAULT` 集群中，IDEA 的 **Nacos HA** 应显示端口 18081 和 18083，两行均标为「健康」。**Nacos Local** 只启动 18081。容器部署请按容器网络中的实例地址核对。

![IAM 服务详情中的 18081 和 18083 均健康](images/instances.png)

注册成功只表明服务可被发现。验证请求是否实际到达两个实例，需按[测试步骤](../qa/README.md#双实例故障转移)对照访问日志。遇到异常请查阅[运维手册](operations.md)。

## 选择环境

| 配置 | local | cloud |
| --- | --- | --- |
| 服务发现 | 订单示例使用静态实例列表 | Nacos Discovery |
| 配置来源 | application.yml 与环境变量 | application-cloud.yml、环境变量与可选 Nacos 配置 |
| 短信 | 本地模拟 | 阿里云短信，需自行提供凭证和模板 |
| 会话签名 | 未指定密钥时每次启动随机生成 | 所有 IAM 实例共享外部密钥 |
| 内部调用 | 没有服务凭证时拒绝 | 需注入服务凭证 |

## 启动前配置

参考[服务配置](../backend/src/main/resources/application-cloud.yml)。敏感配置由部署平台注入。不要提交真实凭证，也不要将其放入启动命令或镜像。

| 变量 | 设置说明 |
| --- | --- |
| SPRING_PROFILES_ACTIVE | 设置为 cloud |
| NACOS_SERVER_ADDR、NACOS_USERNAME、NACOS_PASSWORD | Nacos 服务端地址 host:port 和认证信息 |
| NACOS_NAMESPACE | 可选，使用命名空间 ID。调用方与 IAM 使用同一命名空间和 DEFAULT_GROUP |
| IAM_BIND_ADDRESS、SERVER_PORT | 默认回环地址和 18081。跨主机部署设置受控内网监听地址，注册 IP 必须可从调用方访问 |
| IAM_MINIO_ENDPOINT、IAM_MINIO_ACCESS_KEY、IAM_MINIO_SECRET_KEY | 对象存储 API 和私有凭证。生产预建 IAM_MINIO_BUCKET 指定的桶 |
| IAM_DB_URL、IAM_DB_USER、IAM_DB_PASSWORD | 已初始化的 MySQL JDBC 地址和专用账号。生产库单独设计迁移，不要导入演示用户 |
| IAM_REDIS_HOST、IAM_REDIS_PORT、IAM_REDIS_PASSWORD | 专用 Redis 实例，端口默认 6379 |
| IAM_JWT_SECRET | IAM 实例间共享的 Base64 编码随机密钥，可用 openssl rand -base64 64 生成。不要下发给业务客户端 |
| IAM_RPC_SECRET | IAM 与受信任的接入服务共享。仅限私网，轮换时协调双方更新 |
| IAM_AES_KEY、IAM_AES_IV | 登录兼容参数，各使用 16 字节。管理端构建时也需要提供相同值。它们会进入浏览器资源，不能替代 TLS |
| IAM_SMS_SIGN、IAM_SMS_TEMPLATE、IAM_SMS_ACCESS_KEY、IAM_SMS_SECRET | 短信签名、模板及短信服务凭证 |

cloud 环境下两个服务默认分别订阅 DEFAULT_GROUP 的 iam-service.yaml 和 orders-example.yaml。注册与配置地址默认一致。跨容器部署时确认 Nacos 客户端的 gRPC 端口可达，按需用 SPRING_CLOUD_NACOS_DISCOVERY_IP 指定注册 IP。仅本机验证时使用 127.0.0.1。不要在共享注册中心登记本地测试实例。

## 部署与验收

1. 备份数据库，核对表结构、唯一索引、管理员账号和权限数据。演示 SQL 仅用于空开发库。先在独立命名空间验证。
2. 注入上表变量，执行 `java -jar backend/target/iam-service-1.0.0-SNAPSHOT.jar`。检查启动日志中服务名、注册 IP、端口及命名空间。
3. 从受控网络访问 `GET /actuator/health`，确认状态 UP。健康检查只公开聚合状态。另从调用方验证服务发现及登录、查询、权限拒绝和登出。
4. 网关仅允许需要的公开路由，禁止公网访问 /rpc/ 和标有 @InnerAuth 的内部管理操作。剥离客户端提交的内部来源、服务密钥和用户身份头。内部流量使用受控网络和加密通道。
5. 新版本通过验证后再切换流量。回滚时恢复匹配版本的 IAM 和客户端。若密钥变更，用户需重新登录。

## OIDC 升级

已有库先执行 [08 迁移](auth-cache.md)。在同一主机为两个工作进程预留 18104–18106 和 18114–18116，仅开放入口供本机使用。部署前核对[密钥与会话配置](oidc.md)。
