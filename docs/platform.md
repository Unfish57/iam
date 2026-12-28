# 一键启动本机演示平台

在项目根目录执行 [platform.sh](../scripts/platform.sh)。脚本将 MySQL、Redis、SILO、Nacos 交给 Docker Compose 管理，将两个 IAM 实例、订单服务、网页网关与 OIDC 服务作为独立进程启动。仅用于本机演示。

## 准备

首次安装请先选择 [macOS](install.md#macos)、[Windows 与 WSL 2](install.md#windows) 或 [Linux](install.md#linux)。更换源码目录前请核对[旧数据卷与凭据](install.md#复用已有环境)。

- 安装 JDK 21、Maven 3.9、支持 `up --wait` 的 Docker Compose、OpenSSL、curl 和 Bash。确保 Docker 已启动。
- 推荐 Node.js 24 和 pnpm 11.29.1。也可使用 Node.js 22.13 及以上的 22.x 版本。容器构建使用 Node 24。需要单独选择管理端的 Node 22 时，可用 `NODE22_BIN` 指定可执行文件所在目录。
- 管理端与 OIDC 各自使用 pnpm 冻结锁文件。旧版使用 npm 时，先停掉服务并移走旧的 identity/node_modules，再执行完整构建。不要移动密钥和配置目录。
- 无需安装开发工具时，使用 [Docker Compose 完整部署](docker.md)。
- 保持 18080 至 18086、18104 至 18106、18114 至 18116 端口空闲。若已使用 IDEA 启动应用，继续使用[手动联调](deployment.md)或先自行停止相应进程。脚本不会接管这些进程。

## 常用命令

```bash
bash scripts/platform.sh up
bash scripts/platform.sh status
```

启动后[验证登录与权限](install.md#验证登录与权限)。结束开发时执行 `bash scripts/platform.sh down`。

首次启动执行 Maven 打包、按锁文件安装 OIDC 和前端依赖、构建管理端，并复用 [nacos-local.sh](../scripts/nacos-local.sh) 启动本地组件。随后检查数据库结构、两个 IAM 健康端点、Nacos 注册结果、网页入口及身份服务。已构建且源码和依赖没有变化时，可执行 `bash scripts/platform.sh up --skip-build` 跳过构建。

| 入口 | 用途 |
| --- | --- |
| [18080](http://127.0.0.1:18080/user/login) | 统一登录页、门户及[网页网关](gateway.md) |
| 18081、18083 | IAM 双实例，使用 local-nacos 配置 |
| 18082 | 订单微服务 |
| 18084、18085、18086 | 身份服务和两个独立回调应用 |

`status` 列出本脚本托管的进程和 Compose 状态。进程存在并不代表业务健康，仍可用 `node scripts/nacos.mjs --ha` 核查服务注册。服务日志和进程记录保存在 `target/platform/`。启动中断时先查看相应日志，避免把敏感内容发到公开仓库。

`down` 仅向本脚本记录且启动标记匹配的应用进程发送 TERM。等待几秒让 Java 进程释放端口再启动。为避免中断其他开发会话，Docker 服务继续运行，已有卷和凭证文件保留。如确定没有其他应用依赖这些组件，可按[运维手册](operations.md)单独停止。

## 已有数据库

全新环境自动执行 `db/` 下的初始化脚本。升级已有环境时先暂停写入，保留数据库、旧版编排、密钥和其他业务卷。**先确认环境，再运行迁移命令**。两个项目内的库均叫 `iam`，服务均叫 `mysql`，仅凭库名无法区分。下列命令在仓库根目录用 Bash 执行。

| 目标 | 脚本参数 | Compose 项目 | MySQL 8.0 旧卷 | MySQL 8.4 新卷 |
| --- | --- | --- | --- | --- |
| 开发模式 / IDEA | `local` | `iam-local` | `iam-local_mysql-data` | `iam-local_mysql84-data` |
| 完整 Docker 演示 | `demo` | `iam-demo` | `iam-demo_mysql` | `iam-demo_mysql84` |

[迁移工具](../scripts/migrate.sh) 仅操作上表对应项目内已运行的 MySQL。它会校验数据库和版本，拒绝与选定项目冲突的 `COMPOSE_PROJECT_NAME`。自定义项目名、外部数据库和生产环境须按实际编排另行制定迁移计划。

| 当前状态 | 下一步 |
| --- | --- |
| 首次使用空数据卷 | 按[安装指南](install.md)启动，由 MySQL 自动执行 01 至 09 |
| 使用 MySQL 8.0 旧卷 | [先检查和备份](#先检查和备份)，再[恢复到 8.4 新卷](#从-mysql-80-迁到-84) |
| 使用 MySQL 8.4，尚未确认迁移进度 | [先检查和备份](#先检查和备份)，再核对[角色与授权版本](#角色与授权版本) |
| 使用 MySQL 8.4，已完成 07、08 | 停写、[备份](#先检查和备份)后直接执行 [09 管理资源](#09-管理资源)。沿用原卷时重建镜像不会补跑初始化脚本 |

### 先检查和备份

1. 先用原版编排确认旧 MySQL 正常运行，停止 IAM 和其他写入方，保留数据库服务。保留完整栈的 `.env.stack`，开发模式保留 `.env.nacos`、`.env.iam-jwt` 与 `.iam-secrets`。若已有存储凭证遗失，先找回原值。
2. 以下示例假设使用开发模式。完整 Docker 演示将第一行换成 `mode=demo`。保持同一 Bash 会话，检查输出项目、版本和角色字段。检查失败时停止操作。

```bash
mode=local
bash scripts/migrate.sh "$mode" inspect
```

3. 创建仅当前用户可读的独立备份。核对命令退出码、文件内容和还原可用性。备份含用户数据和密码散列，须在仓库外加密保存。示例只针对项目默认的 InnoDB 演示表，额外的账号、存储过程、事件等需另行备份。

```bash
backup_dir=$(mktemp -d "$HOME/iam-backup.XXXXXXXX")
(umask 077 && set -C && bash scripts/migrate.sh "$mode" backup > "$backup_dir/iam.sql")
test -s "$backup_dir/iam.sql"
```

### 从 MySQL 8.0 迁到 8.4

已在 8.4 上的库跳到下节。先核对 [MySQL 升级路径](https://dev.mysql.com/doc/refman/8.4/en/upgrade-paths.html) 和[升级前检查](https://dev.mysql.com/doc/refman/8.4/en/upgrade-prerequisites.html)。**不要将旧数据目录直接挂给新镜像**。默认项目在全新卷中恢复逻辑备份，旧卷供回滚。启动脚本检测到只有旧卷时会中止。直接使用 Compose 会绕过脚本，未迁移前不要执行普通 `up`。

确认备份成功、目标新卷尚不存在之后，按上一步选定的环境执行。先停止并移除旧 MySQL **容器**，保留原命名卷，避免沿用旧的初始化目录挂载。恢复时通过[覆盖文件](../compose.restore.yaml)将初始化目录换成空目录，不加载演示数据。

```bash
case "$mode" in
  local) db_stack=(-p iam-local -f compose.yaml) ;;
  demo)  db_stack=(-p iam-demo --env-file .env.stack -f compose.stack.yaml) ;;
  *) echo "未选定目标环境" >&2; exit 1 ;;
esac
docker compose "${db_stack[@]}" stop mysql &&
  docker compose "${db_stack[@]}" rm mysql &&
  docker compose "${db_stack[@]}" -f compose.restore.yaml up -d mysql
```

等待 MySQL 完成初始化并接受 TCP 连接。此时业务表还不存在，业务健康检查暂未通过属预期。确认当前服务使用上表目标新卷后执行恢复，仅允许向没有业务表的 8.4 数据库导入受信任的备份。

```bash
bash scripts/migrate.sh "$mode" restore < "$backup_dir/iam.sql"
bash scripts/migrate.sh "$mode" inspect
```

对照备份核实账号、角色、菜单和应用的数量与关联。若新库已有表、导入中断或数量不一致，保持停写，先核对新卷、挂载和备份，禁止继续覆盖或删除旧卷。

### 角色与授权版本

1. 检查上一步输出。仅当 `sys_role.app_code=0` 且 `idx_role_app=0`，并确认已完成 01 至 06 的迁移后，执行 `bash scripts/migrate.sh "$mode" 07`。两项均为 1 则跳过。仅存在一项时先核实未完成的迁移。
2. [脚本 07](../db/07-role-scope.sql) 将报表读者和仓库操作员分别归到 `demo`、`wms`，其他角色默认归到 `iam`。检查自定义角色归属，跨应用的角色按应用拆分并重新分配。DDL 会隐式提交，不要重复执行 07。
3. 按[授权版本说明](auth-cache.md#升级已有库)执行 08，重新运行 `inspect` 确认主键 1 的版本值有效。
4. 继续完成 [09 管理资源](#09-管理资源)，再启动新版应用。

### 09 管理资源

保持业务停写和目标 MySQL 运行。完成备份后，从下表选择与目标环境对应的一行。先执行检查命令，确认是预期项目、MySQL 8.4、角色归属列及索引均存在，且主键 1 的授权版本有效，再执行迁移命令。

| 环境 | 只读检查 | 迁移 |
| --- | --- | --- |
| 开发模式或 IDEA | `bash scripts/migrate.sh local inspect` | `bash scripts/migrate.sh local 09` |
| 完整 Docker Compose | `bash scripts/migrate.sh demo inspect` | `bash scripts/migrate.sh demo 09` |

[09-management.sql](../db/09-management.sql) 会在 `sys_user` 中补齐 `open_id` 和 `open_id_cs`，在 `sys_menu` 中补齐账号列表、账号导出、角色列表、在线会话与通知公告的权限资源。新增资源时才推进授权版本。重复执行保留已有资源和授权关系，不会给已有角色追加权限。

**自定义菜单的库**请先核对父权限 `system`、`system:user:query` 和 `system:role:query`。脚本通过权限码定位父节点。缺少父节点时，相应的子资源不会插入。`inspect` 只检查角色和授权版本，无法确认 09 的每项资源。可在目标库使用以下只读查询核对缺失项。

```sql
SELECT column_name
FROM information_schema.columns
WHERE table_schema = DATABASE() AND table_name = 'sys_user'
  AND column_name IN ('open_id', 'open_id_cs');

SELECT perms, COUNT(*) AS resource_count
FROM sys_menu
WHERE perms IN (
  'system:user:list', 'system:user:export', 'system:role:list',
  'system:online:list', 'system:online:forceLogout',
  'system:notice:list', 'system:notice:query', 'system:notice:add',
  'system:notice:edit', 'system:notice:remove'
)
GROUP BY perms ORDER BY perms;
```

第一条应返回两个列名，第二条应列出十项权限，每项一行且计数为 1。若有差异，先核对自定义菜单和原有权限码，再决定如何合并。避免重放整套初始化脚本。

### 升级验收与回滚

迁移完成后用正常编排启动全部服务，不再带 `compose.restore.yaml`。开发模式用 `bash scripts/platform.sh up`，完整演示用 `bash scripts/stack.sh up`。

1. 用管理员核对新增菜单，再按[管理端授权清单](access-control.md#管理端授权清单)分配操作权限。
2. 用普通管理账号分别验证列表、导出和数据范围。确认普通业务账号仍只能访问已授权应用。
3. 检查登录、撤权、注销和跨实例会话，确认正常后恢复写入。

**回滚**　如验收失败，先停止新版应用，保全新卷。尚未恢复写入时，移除新版 MySQL 容器，使用原版本编排、原镜像、凭证与保留的 8.0 卷重新启动原系统。若只是 8.4 上的表结构迁移，需恢复迁移前备份。若已产生新写入，先制定数据对账与补偿方案。恢复后重启全部 IAM 实例，避免使用旧授权缓存。全程不要执行 `down -v`。
