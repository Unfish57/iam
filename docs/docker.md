# 使用 Docker Compose 部署完整演示环境

[返回首页](../README.md) · [构建服务](../compose.build.yaml) · [运行服务](../compose.stack.yaml) · [启动脚本](../scripts/stack.sh)

## 首次运行

本节适用于全新安装。已有数据请先按[数据库升级路径](platform.md#已有数据库)核对版本。MySQL 8.0 需备份并恢复至 8.4 新卷。已完成 08 的 8.4 库仍需补齐[管理资源](platform.md#09-管理资源)。两套演示的数据库和卷相互独立，完整部署选择 `demo`。

按操作系统准备 Docker。使用支持 `docker compose up --wait` 的 Compose 插件、Bash 和 OpenSSL，验证步骤还需要 curl。首次构建需要访问镜像仓库、Maven Central 和 npm。无需在宿主机安装 Java 或 Node.js。

| 系统 | 执行位置 | 准备步骤 |
| --- | --- | --- |
| macOS | 终端 | [安装 Docker Desktop](install.md#macos)，允许挂载项目目录 |
| Windows | WSL 2 的 Ubuntu 终端 | [启用 WSL 集成](install.md#windows)，将仓库克隆到 Linux 家目录 |
| Linux | 普通用户的 Bash 终端 | [安装 Docker Engine 与 Compose](install.md#linux)，确认当前用户能访问引擎 |

已取得源码时跳过克隆步骤，直接进入仓库根目录。需要沿用其他目录的数据时，先[恢复配套凭据](install.md#复用已有环境)。

```bash
git clone --config core.autocrlf=false https://github.com/Unfish57/iam.git
cd iam
```

启动前确认引擎使用 Linux 容器，Compose 支持 `--wait`。检查是否已有 `iam-demo` 卷，若有旧数据，请先核对迁移状态和对应的 `.env.stack`。预留 18080、18082、18084 至 18086 和 18088 端口。

```bash
docker info --format '{{.OSType}} {{.Architecture}}'
docker compose up --help | grep -- --wait
docker volume ls --filter name=iam-demo
```

确认环境后启动并查看服务状态。

```bash
bash scripts/stack.sh up
bash scripts/stack.sh status
```

脚本首次运行时生成仅当前用户可读写的 `.env.stack`，再按锁文件构建前端及 OIDC 依赖，打包 Java 服务，最后通过 Compose 启动应用。配置初始化容器 `config` 正常结束时状态为 `Exited (0)`。

确认 `iam-a`、`iam-b` 等带健康检查的服务为 `healthy` 后，[验证登录、权限和 OIDC](install.md#验证登录与权限)。停止时执行 `bash scripts/stack.sh down`。如果只执行默认的 `docker compose up`，会启动开发用的基础组件，无法访问管理端。

| 地址或服务 | 用途 |
| --- | --- |
| [管理端](http://127.0.0.1:18080/user/login) | 按[体验账号](../README.md#体验账号)登录，进入销售报表或 WMS |
| [订单服务](http://127.0.0.1:18082/orders) | 需提供用户令牌，匿名访问返回 401 |
| [OIDC 就绪状态](http://127.0.0.1:18084/healthz) | ready 包含 A 和 B 表示两个工作进程均可服务 |
| [独立销售应用](http://127.0.0.1:18085/) · [独立仓库应用](http://127.0.0.1:18086/) | 使用同一个浏览器体验跨应用登录及退出 |
| [Nacos 控制台](http://127.0.0.1:18088/) | 用户名 nacos，密码取自 .env.stack 的 NACOS_PASSWORD |
| iam-a、iam-b、mysql、redis、minio | 仅使用容器网络，无宿主机端口映射 |

## 升级存储和应用

先备份 `.env.stack` 和命名卷。若已使用对象存储但丢失凭证，先恢复原密钥，重新生成的值不能替代原凭证。首次从没有对象存储的版本升级时，以下第一条命令会为旧配置补齐缺失的 `IAM_MINIO_SECRET_KEY`，保留所有已有值，同时校验编排。日志、状态和停止命令也会执行同样的缺项检查。

先完成[数据库检查、备份与迁移](platform.md#已有数据库)。执行 `bash scripts/migrate.sh demo 09` 时要保留 MySQL 容器运行，待[核对列和权限资源](platform.md#09-管理资源)后再执行下面的 `down`。按需重建固定摘要的 SILO 非 root 存储镜像并更新服务。

```bash
bash scripts/stack.sh prepare
bash scripts/stack.sh down
docker compose --env-file .env.stack -f compose.stack.yaml build minio
bash scripts/stack.sh up
bash scripts/stack.sh status
```

升级后先检查两个 IAM 实例与订单服务的状态，再用[体验账号](../README.md#体验账号)核对允许和拒绝两条路径。对已有数据，确认旧头像可读取、原有角色仍然生效，并按 [OIDC 验证步骤](oidc-ha-test.md)检查会话与签名密钥。

如果验证失败，暂停写入并保留新卷和日志。回退时使用同一备份时间点的旧版本配置、镜像和数据卷，按[数据库恢复步骤](platform.md#已有数据库)切回旧库。不要用 MySQL 8.0 打开已由 8.4 写入的数据目录。

## 镜像与依赖更新

Compose 从 [deploy](../deploy/) 下的 Dockerfile 构建。上游镜像按摘要固定，系统更新使用签名软件源。首次构建需要访问 Docker Hub、Alpine、Oracle Linux、Maven Central 和 npm 注册表。Maven 与 pnpm 在本项目 `target/` 下独立缓存下载内容，构建不挂载个人开发凭据。遇到下载中断时重试，保留 TLS、签名、冻结锁文件和完整性校验。

| 目标 | 补丁与兼容性 |
| --- | --- |
| [MySQL](../deploy/mysql/Dockerfile) | 保留 MySQL 8.4、官方入口、mysql 客户端和 mysqldump，移除 mysqlsh 与 gosu。首次建库限制 root 仅从 localhost 登录。旧库账号不自动改变。命名卷按 mysql 用户使用，自定义绑定目录需核对 UID/GID 999 的读写权限 |
| [Nacos](../deploy/nacos/README.md) | 使用 3.3.1 单机版和锁定的 Java 组件。升级前备份数据卷，核对 Derby 升级与回滚流程 |
| [Redis](../deploy/redis/Dockerfile) 与 [JRE](../deploy/jre/Dockerfile) | 从签名 Alpine 仓库获取系统补丁 |
| [Node.js](../deploy/node/Dockerfile) | 网关、初始化和 OIDC 运行镜像不带包管理器。构建阶段校验 pnpm 11.29.1 的摘要，两个项目独立冻结安装 |
| [Maven](../deploy/maven/Dockerfile) | 单独更新构建工具随附的 Guava，项目依赖仍由各模块 POM 管理 |
| [SILO](../deploy/storage/SECURITY.md) | 按平台核对上游发行物、二进制和安全补丁 |

上游包更新不会自动使 Docker 缓存失效。刷新补丁时，在安装了所需密钥文件的独立环境中先执行以下命令。保存镜像摘要后按[发布检查](release.md)重扫，并确保交付与验证使用同一组文件系统层。

```bash
docker compose -f compose.build.yaml build --no-cache
docker compose --env-file .env.stack -f compose.stack.yaml build --no-cache
```

每次完整构建先在 `target/` 下的独立目录生成两个 JAR、管理端静态包和 OIDC 依赖。三个构建和完整性检查都成功后才替换对应产物。静态包和 OIDC 依赖按目录换入，避免旧版本残留。不要把自定义文件放在 `frontend/dist/` 或 `identity/node_modules/`，也不要在同一工作目录并行构建。若换入过程中断，按报错路径核实保留的暂存目录，重新执行完整构建，避免混用版本。

## 运行机制

- Nacos 启动后，config 初始化管理员并补齐 public 命名空间下 IAM_LOCAL 的两份模板，已有配置不会被模板覆盖。服务注册组为 DEFAULT_GROUP。
- 两个 Java 实例共用 MySQL、Redis、[私有头像桶](storage.md)和签名密钥。订单服务从 Nacos 发现它们，网关按容器 DNS 名与健康状态转发管理 API。
- OIDC 与网页网关共享网络命名空间，协议地址固定为 127.0.0.1。回调登录时不要混用 localhost 和其他主机名。两个 OIDC 节点仍为独立进程。
- MySQL 首次使用空卷时按编号执行 db 脚本。已有库先备份并核对[迁移说明](platform.md#已有数据库)。Redis 使用 AOF，OIDC 密钥保存在独立命名卷。请将 .env.stack 与卷一并保护，遗失后重新生成的凭证无法访问旧库。

## 日常维护

```bash
bash scripts/stack.sh logs
bash scripts/stack.sh down
bash scripts/stack.sh up --skip-build
```

down 保留命名卷。仅在构建产物已存在且与源码一致时使用 --skip-build。修改源码或依赖后，先停止再运行完整 up。直接使用 Compose 时需显式指定参数，例如 `docker compose --env-file .env.stack -f compose.stack.yaml ps -a`。切换至[开发模式基础组件](../compose.yaml)时先运行 `bash scripts/check-mysql.sh local`，确认没有待迁移的旧卷。

## 对象存储检查

完整部署只在 Compose 网络中开放存储 API。可从网关容器检查服务就绪状态，无需向宿主机发布存储端口。

```bash
docker compose --env-file .env.stack -f compose.stack.yaml ps minio
docker compose --env-file .env.stack -f compose.stack.yaml exec -T gateway \
  node -e "fetch('http://minio:9000/minio/health/ready').then(r => { console.log(r.status); process.exitCode = Number(!r.ok) })"
```

返回 200 后，通过[个人中心验证实际读写](storage.md#验证与排障)。首次上传前演示桶可能尚未创建。升级前保留 `minio-data` 卷和 `.env.stack`，不要用删除卷的方式排查访问错误。

## 故障定位

| 现象 | 检查建议 |
| --- | --- |
| 构建无法获取依赖 | 检查 Docker 的代理、DNS 与仓库连通性。不要将私有凭证写入镜像或仓库 |
| config 退出码非零 | 核对 Nacos 数据卷与 .env.stack 是否配套，确认未修改已有管理员凭证 |
| IAM 未就绪 | 检查数据库初始化、授权版本行、Nacos 订阅和 JVM 内存限制 |
| 入口返回 503 | 查看两个 IAM 的健康状态、Redis 和 OIDC 就绪探测，避免直接重放已提交的写操作 |

这套编排使用公开示例账号和模拟短信，只向宿主机回环接口发布端口。请勿转发到公网或在不受信任的共享主机运行。正式部署另行配置独立凭证、TLS、最小权限、备份和跨主机冗余。参阅[部署手册](deployment.md)与[安全说明](../SECURITY.md)。
