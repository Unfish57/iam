# 应用 + RBAC 如何决定一次访问

为什么读者能打开销售报表、查询订单，却不能导出 CSV？本项目在基于角色的访问控制（RBAC）上增加了应用登记和权限编码约定。**角色决定用户获得哪些权限，应用编码限定本次可用的权限，业务接口决定一次操作需要哪些权限。**

[![从角色分配到订单接口的权限判定](images/application-rbac.svg)](images/application-rbac.svg)

## 1. 配置如何落到表里

| 问题 | 数据来源 | 示例 |
| --- | --- | --- |
| 谁在访问 | `sys_user` | 账号 `reader` |
| 他有哪些角色 | `sys_user_role` 关联 `sys_role` | 报表读者 `report_reader` |
| 角色能做什么 | `sys_role_menu` 关联 `sys_menu.perms` | 入口 `demo`、查询 `demo:report:read` |
| 应用是否开放 | `sys_application.app_code` 和 `status` | `demo` 为销售报表，状态 1 表示启用 |

用户与角色、角色与菜单都是多对多关系。普通用户的有效权限取启用角色所授有效菜单与按钮权限的并集。若一个角色授予查询、另一个授予导出，用户可以同时获得两项操作。撤销其中一个角色时，要检查其他角色是否也授予了同一权限。超级管理员走 `*:*:*` 通配分支，仍需有效会话和已启用的应用。

应用和菜单通过编码约定匹配，数据库里没有额外的用户应用表或角色应用表。新增应用时，单独登记应用不会自动授予任何普通用户访问权。参见[示例数据](../db/05-reports.sql)。

## 2. 从登录到导出

1. **登录并建立会话**。用户通过密码和验证码验证后获得令牌。IAM 在 Redis 保存会话，多个 IAM 实例都可读取。Nacos 负责发现实例，权限由 IAM 判定。
2. **确定可见入口**。门户从会话中读取不带冒号的入口权限，与启用应用的编码匹配。`demo:report:read` 单独存在时不等于拥有 `demo`。刷新门户后会重新请求按最新角色计算的入口。
3. **请求应用身份**。订单服务携带用户令牌、服务凭据和配置中的 `appCode=demo` 调用 [IAM 内部接口](../backend/src/main/java/com/iam/gateway/controller/AuthController.java)。IAM 检查应用状态并重新计算权限，从最新授权集合筛选返回副本。内部接口还要求具有应用入口或管理员通配权限。
4. **限定权限范围**。对普通用户，[身份服务](../backend/src/main/java/com/iam/application/ApplicationIdentityService.java)只保留等于 `demo` 或以 `demo:` 开头的权限。`demo2:report:read` 不会混入。管理端 `iam` 沿用 `system` 权限前缀。普通用户只收到当前应用的角色和权限，详见[角色归属与诊断](access-control.md)。
5. **执行业务校验**。[鉴权切面](../iam-client/src/main/java/com/iam/verify/aspect/PreAuthorizeAspect.java)同时检查[订单控制器](../examples/orders/src/main/java/example/orders/OrdersApplication.java)的类注解和方法注解。类要求入口，查询要求读取，导出同时要求读取和导出。即使自行构造 HTTP 请求，也要通过同样的检查。

## 3. 用反例核对授权

以下假定服务凭据正确且应用已启用。操作列中的 `read` 和 `export` 分别指 `demo:report:read` 和 `demo:report:export`。

| 当前条件 | GET /orders | GET /orders/export | 判定依据 |
| --- | --- | --- | --- |
| 未登录或已退出 | 401 | 401 | 无有效用户会话 |
| 有 read 和 export，缺少 demo | 403 | 403 | 内部身份查询拒绝该应用 |
| 仅有 demo | 403 | 403 | 缺少读取权限 |
| demo + read（reader） | 200 | 403 | 可读，缺少导出权限 |
| demo + export | 403 | 403 | 导出也依赖读取 |
| demo + read + export | 200 | 200 | 两个接口的条件都满足 |
| 超级管理员（admin） | 200 | 200 | 通配授权 |

表中组合按代码规则推导。[订单回归脚本](../qa/orders.mjs)覆盖未登录、无效令牌、读者、管理员、令牌刷新和退出。IAM 全部不可用时订单服务返回 503，不能将鉴权失败视为放行。

## 4. 解决的问题与使用边界

- **减少逐人授权**。给一批新同事分配读者角色，即可复用相同的入口和操作权限。调整角色会影响所有持有者。
- **区分应用和操作**。不同应用可以都有“查询”按钮，完整权限码避免同名操作互相授权。前端控制按钮展示，后端独立校验请求。
- **控制共享范围**。当前网页报表和订单服务有意共用 `demo`。给读者增加报表导出权限，也会开放订单导出。若两项业务需要独立审批，登记 `orders`，创建 `orders`、`orders:order:read` 和 `orders:order:export`，同步修改订单服务的 `iam.app.code` 和类、方法注解，再给对应角色授权。只改应用名称不会改变边界。
- **明确数据边界**。管理端的账号查询与导出支持[按操作配置数据范围](access-control.md#按操作配置数据范围)。该范围只作用于 IAM 自身的管理数据。应用编码不能证明调用方独占该应用，尤其是多个服务共用 RPC 密钥时。订单归属、仓库范围和租户隔离仍需由业务服务在读写时校验。

[返回首页](../README.md) · [架构与调用链](architecture.md) · [订单接入步骤](../examples/orders/README.md)
