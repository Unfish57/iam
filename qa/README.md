# 贡献者验证指南

运行环境为 JDK 21、Node 24、Playwright Chromium、Python 3 和 openpyxl。先按根目录 README 构建前端和后端。Playwright 可通过 NODE_PATH 指向已安装的包目录。浏览器脚本使用全新会话，不读取个人浏览器数据。

## 自动化检查

先执行 `mvn -B clean verify`，按根目录说明构建前端并执行 `pnpm --dir identity install --frozen-lockfile --ignore-scripts --prod`。浏览器脚本可使用 Playwright 1.58.2 和配套 Chromium，表格回读使用 openpyxl 3.1.5。

```bash
python3 qa/check-distribution.py --java --web
python3 -B -m unittest discover -s qa -p test_release_scan.py
node --test qa/check-response.test.cjs
node qa/gateway.mjs
bash qa/stack.sh
```

在只运行本次测试的干净环境执行 `IAM_DISPOSABLE_QA=yes bash qa/ci.sh`。脚本生成随机项目名和临时密钥，启动测试依赖与两个 IAM，验证头像、OIDC 的 Redis 适配器、MyBatis-Plus 分页与授权范围、会话和管理 API 后回收专用容器与卷。需要下文列出的隔离端口。运行前确认没有其他程序使用这些端口。

## 日常检查

保持本机 18080 和 18081 运行，执行 `node qa/read-only.cjs`。设置 `IAM_DISPOSABLE_QA=yes` 可切换到 28080。此脚本使用演示管理员登录、访问各路由和打开表单。通过浏览器拦截一次角色列表响应，将第一条记录的创建时间临时置空，并验证横线占位，随后重新读取原始数据。不会写入业务表单，登录会产生审计记录。

执行 `node qa/reports.cjs` 验证[报表示例](../examples/reports/README.md)的两种角色和登录回跳。两轮使用同一账号的测试请间隔至少一分钟。

如需验证 Java 微服务，按[订单示例](../examples/orders/README.md)启动两个 JVM，执行 `node qa/orders.mjs`。该脚本使用两种演示身份。

## 隔离测试

以下步骤只适合一次性环境。接口测试包含日志清理、密码重置和强制下线，页面测试会写入临时账号并修改演示资料。不得将端口映射到现有业务服务。确认 23316、26389、28080、28081、28083、29000 空闲，在项目根目录启动独立组件和后端。

```sh
docker compose -f qa/compose.yaml up --build -d --wait
export IAM_JWT_SECRET="$(openssl rand -base64 64 | tr -d '\n')"
export IAM_RPC_SECRET="$(openssl rand -hex 32)"
for port in 28081 28083; do
  java -jar backend/target/iam-service-1.0.0-SNAPSHOT.jar --server.port="$port" \
  --server.address=127.0.0.1 --spring.profiles.active=local \
  '--spring.datasource.url=jdbc:mysql://127.0.0.1:23316/iam?allowPublicKeyRetrieval=true&useSSL=false&serverTimezone=Asia/Shanghai' \
  --spring.data.redis.port=26389 \
  --iam.storage.minio.endpoint=http://127.0.0.1:29000 \
  --iam.storage.minio.access-key=iam-qa --iam.storage.minio.secret-key=iam-qa-disposable &
  echo "IAM $port PID $!"
done
```

记录两个进程号，确认两个端口的 `/actuator/health` 均返回 `UP`。测试结束后用 `kill -TERM` 停止这两个进程。

另开终端启动临时预览。使用与日常预览相同的静态资源，端口独立。

```sh
IAM_DISPOSABLE_QA=yes node scripts/serve.mjs
```

第三个终端执行测试。Excel 文件只写入 target 下的临时目录。两轮登录之间保留一分钟短信限流时间。

```sh
IAM_DISPOSABLE_QA=yes node qa/management.mjs
sleep 61
mkdir -p target/qa
(cd target/qa && IAM_DISPOSABLE_QA=yes node ../../qa/api.mjs)
sleep 61
IAM_DISPOSABLE_QA=yes node qa/browser.cjs
sleep 61
IAM_DISPOSABLE_QA=yes node qa/reports.cjs
```

完成后停止临时预览和两个 IAM 进程，执行 `docker compose -f qa/compose.yaml down -v` 释放隔离库。不要对日常环境执行带 -v 的清理命令。


## 可选的隔离服务间测试

在上述隔离环境中为 IAM 和订单两个进程注入同一个随机 IAM_RPC_SECRET，在 IAM 启动前设置。以 local 模式运行订单服务时执行下列命令。

```sh
IAM_SERVICE_URI=http://127.0.0.1:28081 java -jar examples/orders/target/orders-example-1.0.0-SNAPSHOT.jar --server.port=28082
```

另开终端执行 `IAM_DISPOSABLE_QA=yes node qa/orders.mjs`。切换至 Nacos 验证时，按[部署说明](../docs/deployment.md)给两端设置 cloud 环境和独立的测试命名空间，确认注册 IP 和端口。脚本只适用于模拟短信环境，禁止连接真实短信服务。默认 cloud 配置不使用模拟验证码。

## 双实例故障转移

1. 按[本机联调说明](../docs/deployment.md#双实例运行)运行 **Nacos HA**。测试期间暂停其他订单流量，以免干扰按端口统计的 RPC 数量。同一演示账号的两次登录需间隔至少 60 秒。
2. 在根目录执行 `node qa/ha.mjs`。脚本从 18081 申请验证码，在 18083 登录，随后持原令牌访问 18081 与订单服务。按两个实例的 `target/iam-access/iam-*.log` 增量统计成功的鉴权请求。
3. 出现 READY 提示后两分钟内，在 IDEA 中只停止 **IAM Replica**。等待测试检查注册表、原会话、刷新、导出和退出。测试不会自行终止服务。
4. 单独启动 **IAM Replica**，用 `node scripts/nacos.mjs --ha` 检查恢复。超过限流时间后运行 `node qa/orders.mjs`，核对两个实例的访问日志均出现新的成功 RPC。测试仅使用本机演示账号。

## 64 并发故障对照

在本机演示环境的仓库根目录运行。需要 JDK 21、Maven、Node 18 以上、Docker Compose 和 OpenSSL。预留 18181 至 18184 四个回环端口，不要设置 IAM_SERVER_URL。使用独立的 Nacos 分组，复用演示数据库、Redis 和模拟短信账号。测试期间避免其他人使用相同账号，严禁连接生产环境。

```sh
bash scripts/nacos-local.sh
mvn package
node qa/failover-load.mjs --baseline
```

基线关闭实例熔断，使用旧的 Feign 超时和一次普通重试。若出现非预期响应，脚本在完成测试后以非零状态退出。确认最后两行出现两账号注销检查结果。若启动、登录或权限断言异常，请先排查错误。距上次申请验证码至少 60 秒后，使用同一个 JAR 运行优化组。

```sh
node qa/failover-load.mjs
```

[脚本](failover-load.mjs)会启动两个 IAM 和一个订单服务，仅对临时 B 执行 SIGKILL，自动重启 B，并在结束时停止临时服务。不要在共享环境中并行执行两轮。临时日志路径见启动输出。默认组额外检查熔断、半开和恢复日志。若更改熔断等待时间，相应调整脚本的恢复等待时间。

每轮先预热 128 次，再执行 512 次健康请求，依次注入 TCP 重置、静默超时和进程崩溃。每个故障结束后，恢复网络或重启 B，等待 3.5 秒，再发出 64 次探测及 128 次恢复验证请求。无固定发包速率，每个客户端完成一次请求后立即发下一次。

- `passed` 按账号核对订单内容、CSV 或预期的 403。所有操作均需验证，不能只看 HTTP 200。
- `p95`、`max` 是客户端耗时（毫秒），含重试及失败响应。客户端超时为 11 秒。
- `rpc` 是 A 和 B 分别成功返回身份信息的次数，`hits` 是异常代理接收的 TCP 连接数，可能包含底层重新连接。
- `errors` 汇总非预期结果，非空时进程返回失败。另检查原令牌权限、刷新和注销后的 401。

## 管理员工作台与跨实例授权

安装 Playwright 及 Chromium 后，使用两台共用 MySQL、Redis、IAM_JWT_SECRET 和 IAM_RPC_SECRET 的一次性 IAM 实例。沿用上文隔离端口，第二台监听 28083，两台启动前在同一终端生成一次密钥。禁止使用真实环境凭据。

```sh
export IAM_DISPOSABLE_QA=yes
export IAM_JWT_SECRET="$(openssl rand -base64 64 | tr -d '\n')"
export IAM_RPC_SECRET="$(openssl rand -hex 32)"
```

| 命令 | 覆盖内容 |
| --- | --- |
| `node qa/gateway.mjs` | 独立模拟服务的读超时、断连、写请求、全下线和恢复 |
| `node qa/authorization.mjs` | 隔离库跨实例分配和撤销角色、诊断来源、跨应用拒绝及回滚 |
| `node qa/management.mjs` | [持久层回归](../docs/persistence.md)覆盖分页、排序、日期边界、五种数据范围、导出、撤权与会话下线 |
| `node qa/browser.cjs` | 管理端 CRUD、工作台、角色数据范围、在线会话、公告发布和撤回 |
| `node qa/apps.cjs` | 三账号门户、报表和 WMS |
| `node qa/oidc.cjs` | 启动隔离身份服务后验证 OIDC，设置 OIDC_READER=yes 再测拒绝 |
| `QA_IAM_PID=本次隔离实例进程号 node qa/gateway-live.mjs` | 仅对专用 28081 测试进程执行暂停和恢复，需另一实例在线 |

各脚本使用模拟验证码，同一账号两轮之间至少间隔 60 秒。工作台截图可通过 IAM_SCREENSHOTS 指定本地输出目录。

## OIDC 故障和权限压力复现

使用上文双 IAM 隔离环境。首次启动隔离组件时使用 `docker compose -p iam-ha26 -f qa/compose.yaml up --build -d --wait`，确保没有其他项目占用相同端口。两个 IAM 共用相同临时密钥和隔离数据库，启动 28080 网关。仅在专用测试终端执行下列命令，确保同一账号两次申请验证码间隔超过一分钟。

```sh
export IAM_DISPOSABLE_QA=yes
pnpm --dir identity install --frozen-lockfile --ignore-scripts --prod
node qa/oidc-redis.mjs
node qa/permission-load.mjs
sleep 65
node qa/oidc-restart.cjs
node identity/server.mjs
```

可以用 `QA_COMPOSE_PROJECT` 指定以 iam-qa、iam-ha 或 iam-rc 开头的专用测试项目，必须与本次启动的 Compose 项目一致。默认情况下，重启脚本自行启动和关闭 OIDC，暂停并恢复 iam-ha26 的 Redis。异常中断时检查容器状态，必要时运行 `docker compose -p iam-ha26 -f qa/compose.yaml unpause redis`。最后一行保持前台运行，再开终端执行 `IAM_DISPOSABLE_QA=yes node qa/oidc-ha.cjs`。该脚本会暂停和终止专用工作进程，详见[故障演练](../docs/oidc-ha-test.md)。

Redis 故障测试分别记录 OIDC 就绪、网关重新连通两个 IAM 以及原会话可用的时间。中断期间必须拒绝访问。恢复阶段只轮询匿名探针，两台 IAM 分别返回 401 后，使用原 Cookie 单次检查页面与权限。未重新登录，也不重放写请求。

测试 SELECT 时不要并行运行其他数据库负载。对照组使用变更前的两个 IAM，实验组升级数据库 08 和两个 IAM 后执行同一脚本。


## 私有对象存储

在上述一次性环境中用相同的 IAM_JWT_SECRET 启动两个实例，第二个实例只将 server.port 改为 28083。两个实例使用同一测试数据库、Redis 和 29000 端口的临时对象存储。运行 `IAM_DISPOSABLE_QA=yes node qa/storage.mjs` 验证匿名拒绝、错误格式、大小上限、跨实例读写、账号隔离和删除。与其他登录脚本间隔至少一分钟。
