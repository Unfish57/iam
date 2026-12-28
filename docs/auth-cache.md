# 实时授权查询与版本失效

[返回首页](../README.md) · [授权诊断](access-control.md) · [跨实例回归](../qa/authorization.mjs)

## 为什么仍查询一次 MySQL

Redis 保存登录会话。每个受保护请求还要判断用户是否已被停用、原角色是否有效、当前应用是否开放。为了让撤权在下一次请求生效，两个 IAM 实例都从同一主库读取 `sys_auth_version` 中主键为 1 的版本行。版本号只在当前 HTTP 请求内复用，不能从有复制延迟的只读节点读取。

```mermaid
sequenceDiagram
    participant A as IAM A
    participant DB as MySQL 主库
    participant B as IAM B
    participant R as Redis
    A->>DB: 同一事务推进版本并移除角色
    DB-->>A: 提交，版本变为 N+1
    B->>R: 检查原令牌关联的会话
    R-->>B: 会话有效
    B->>DB: 按主键读取版本
    DB-->>B: N+1
    alt 当前版本的用户或应用缓存未命中
        B->>DB: 加载缺失的用户授权或启用应用集合
    end
    B->>B: 按应用筛选角色并拒绝已撤销的操作
```

[AuthorizationSnapshots](../backend/src/main/java/com/iam/security/service/AuthorizationSnapshots.java) 用 Caffeine 在每个实例内合并相同键的并发加载。用户快照按版本、用户 ID 和管理员身份区分，默认最多保留 4,096 项。启用应用编码集合按版本区分，最多保留 4 项。两类缓存写入后默认最多保留 5 分钟，容量与 TTL 可通过 [Nacos](nacos-config.md) 调整。版本变化使旧缓存立即不可命中，无须等到过期。用户密码散列在入缓存前移除，调用方获得独立副本。

以普通用户 `getInfo` 为例，原实现依次查询用户及角色、各角色对应权限、指定应用。现在热缓存下只执行一条主键查询。冷缓存仍需加载用户及其有效角色权限，当前版本的启用应用集合在同一实例内共享。登录、后台查询、审计写入和业务数据库访问不计入这个查询数。

[TokenService](../backend/src/main/java/com/iam/security/service/TokenService.java) 每次仍读取 Redis。会话不存在、账号停用、授权版本读取失败或快照加载异常时，不回退到旧权限。若并发中的请求先于撤权事务提交读到旧版本，该请求可能按旧授权执行。提交后发起的新请求使用新版本。业务页面需要刷新显示。

## 升级已有库

按[已有数据库迁移指南](platform.md#已有数据库)停写、备份并核实目标 MySQL 8.4 环境，先完成 [07 角色迁移](../db/07-role-scope.sql)。全新演示库会顺序运行全部脚本。已有库可按下表选择**一行**执行 [08 授权版本表](../db/08-auth-version.sql)，已有的版本值会保留。

| 目标项目 | 初始化版本表 | 查看版本 |
| --- | --- | --- |
| 开发模式 `iam-local` | `bash scripts/migrate.sh local 08` | `bash scripts/migrate.sh local inspect` |
| 完整演示 `iam-demo` | `bash scripts/migrate.sh demo 08` | `bash scripts/migrate.sh demo inspect` |

确认主键 1 的版本行存在，IAM 数据库账号具备读取和更新该行的权限。接着按[管理资源迁移步骤](platform.md#角色与授权版本)执行 09，再升级全部 IAM 实例。混合版本部署期间暂停后台授权变更，避免旧节点写入数据却未推进版本。

在隔离库中运行 `IAM_DISPOSABLE_QA=yes node qa/authorization.mjs`，核对同一令牌跨实例分配、撤销角色与应用入口变化。详细环境要求见 [QA 指南](../qa/README.md)。

## 写入边界

[MyBatis-Plus 授权版本拦截器](../backend/src/main/java/com/iam/security/service/AuthorizationRevisionInterceptor.java) 在授权映射器执行写入前，通过同一个执行器调用 `SysAuthVersionMapper.advance` 更新版本。已有事务交由 Spring 提交和回滚；单独自动提交的写语句由拦截器开启本地事务。覆盖应用、用户、角色、菜单、部门和相关关系映射器。只更新登录 IP 与时间时不使缓存失效。一个业务事务可能推进数次版本，版本差值不能作为变更次数。

直接 SQL、其他服务、绕过 [MyBatis-Plus 映射器](persistence.md)的批处理不会自动触发版本推进。此类写入应在同一 InnoDB 事务中先执行版本更新，确认影响一行，再执行变更并提交。新增授权映射器时须同步扩展拦截器名单。

```sql
START TRANSACTION;
UPDATE sys_auth_version SET revision = revision + 1 WHERE id = 1;
-- 确认影响一行，在同一连接完成授权变更。若出现错误，执行 ROLLBACK。
COMMIT;
```

不要在运行期间删除或重置版本行。恢复历史数据库备份后应在重新放流前重启全部 IAM 实例，避免命中旧版本缓存。若管理员频繁批量变更权限，全局版本行会串行化相关写入，缓存也会频繁失效。容量评估应同时观察主库版本更新锁等待、连接池占用、缓存冷启动查询数和授权接口延迟。
