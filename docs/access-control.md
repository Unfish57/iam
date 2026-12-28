# 应用角色与权限诊断

在[管理员工作台](http://127.0.0.1:18080/console)选择一个应用。左侧列出编码、跳转地址、角色人数与权限资源，右侧输入账号并选择操作。只有超级管理员能读取控制台和诊断接口。诊断不会以目标账号登录或执行操作。

![销售读者缺少导出授权](images/console-sales.png)

切换到 WMS，查询仓库操作员的出库复核。系统先检查账号与应用状态，再检查入口、读取和复核权限。绿色行列出授权角色。将账号改为 admin 再查，结果显示通配授权。

| warehouse | admin |
| --- | --- |
| [![仓库操作员缺少复核](images/console-wms.png)](images/console-wms.png) | [![管理员可以复核](images/console-admin.png)](images/console-admin.png) |

## 新建角色

在「系统管理 → 角色管理 → 新建」选择所属应用。保存后不能更换应用，切换应用时表单清空已选菜单。应用角色编码仍在全局保持唯一。一个用户可同时拥有多个应用各自的角色。管理端使用 iam，对应 system 权限前缀。管理员保留全局通配能力。

![角色菜单按应用筛选](images/role-scope.png)

## 管理端授权清单

以下操作都属于管理端应用 `iam`。在「系统管理 → 角色管理」中选择管理端角色，按职责勾选菜单和操作。页面入口由[前端路由](../frontend/routes/system.js)控制，接口由[后端控制器](../backend/src/main/java/com/iam/facade/system/controller/)再次校验。

| 目标 | 页面和列表 | 额外操作权限 |
| --- | --- | --- |
| 查看账号 | `system:user:query` 进入页面，`system:user:list` 查询列表 | 导出接口使用 `system:user:export` |
| 管理角色 | `system:role:query` 进入页面，`system:role:list` 查询角色及已分配、未分配的账号 | 修改管理端角色的数据范围还需 `system:role:edit` |
| 查看在线会话 | `system:online:list` | 终止指定会话还需 `system:online:forceLogout` |
| 管理通知公告 | `system:notice:list` | 查看详情用 `system:notice:query`，新建用 `system:notice:add`，在页面编辑已有内容需要详情权限和 `system:notice:edit`，删除用 `system:notice:remove` |

[迁移 09](platform.md#09-管理资源)补齐列表、账号导出、会话和公告资源，保留已有角色授权。若需委派角色编辑权，先由管理员核对或登记 `system:role:edit`，再授权给指定角色。普通用户登录后即可在门户阅读已发布的公告，无需授予公告管理权限。

### 按操作配置数据范围

例如，华东区主管可以查看本部门及下级的账号，但只能导出本部门账号。为同一账号分配两个管理端角色，分别在「更多 → 数据范围」中设置范围。

| 角色示例 | 授予的操作 | 数据范围 |
| --- | --- | --- |
| 区域账号查看员 | `system:user:query`、`system:user:list` | 本部门及下级 |
| 部门账号导出员 | `system:user:export` | 本部门 |

查询列表时，IAM 只合并拥有列表权限的有效角色范围。调用导出接口时，IAM 按导出权限重新计算范围。若给「区域账号查看员」也勾选了导出权限，下级部门将随之进入导出范围。检查权限时应查看该账号持有的所有管理端角色。

可用普通账号复核这套配置。在本部门、下级部门和无关部门各选一条账号记录，列表应出现前两条，导出应只包含第一条。内置超级管理员具有全局权限，无法用来验证这种限制。详见[数据访问与分页](persistence.md#一次账号查询)。

## 权限生效时机

1. [会话服务](../backend/src/main/java/com/iam/security/service/TokenService.java)从 Redis 确认会话，每次受保护请求按[主库版本](auth-cache.md)复用或重载当前账号和角色。停用或删除账号后，请求会触发当前会话失效。
2. [权限计算](../backend/src/main/java/com/iam/data/service/impl/SysPermissionServiceImpl.java)只合并有效角色及其所属应用下的权限，身份响应再次按目标应用筛选。用户持有的其他角色不会出现在普通用户的该应用身份中。
3. 提交授权变更后，下一次请求就会重新判定。已打开的页面需要刷新或点击「刷新权限」。页面不会主动推送变更。读取数据库的成本随角色数增长，应以实际规模做容量测试。
4. 工作台按权限码解释授权。销售导出和 WMS 出库动作的读取依赖已单独列入。自定义业务接口还需要自行校验额外条件，例如仓库归属和订单状态。

## 升级已有数据库

全新演示库自动运行 [07-role-scope.sql](../db/07-role-scope.sql)。已有环境请先按[已有数据库迁移指南](platform.md#已有数据库)核实项目、备份并检查字段和索引。仅对缺列且缺索引的 8.4 目标库执行一次 07。开发模式使用 `bash scripts/migrate.sh local 07`，完整 Docker 演示使用 `bash scripts/migrate.sh demo 07`。

脚本将 report_reader 和 warehouse_operator 分别归到 demo 和 wms，其余默认为 iam。核对自定义角色，按实际归属调整映射。一个角色跨多个应用时先拆成多个角色并重新分配。MySQL DDL 会隐式提交。完成后初始化 [08 授权版本表](auth-cache.md#升级已有库)。

核对版本行后执行 [09 管理资源迁移](platform.md#09-管理资源)，再重新构建并更新全部 IAM 实例。只更新部分实例会使旧节点沿用旧授权规则。验证步骤见[隔离测试](../qa/README.md)。
