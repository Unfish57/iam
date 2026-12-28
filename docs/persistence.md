# IAM 数据访问与 MyBatis-Plus

IAM 的 MySQL 查询和写入统一由 MyBatis-Plus 管理。微服务边界保持不变，订单服务通过 [iam-client](rpc.md) 调用 IAM，独立 OIDC 服务使用 [Redis 适配器](oidc-redis.md)。两者都不直接读写 IAM 表。

## 代码入口

| 场景 | 实现与边界 |
| --- | --- |
| 启动与映射 | [Boot 4 Starter](../backend/pom.xml) 和 [mybatis-plus 配置](../backend/src/main/resources/application.yml) 注册同一套 Mapper。父 POM 约束底层 MyBatis 引擎版本 |
| 单主键表 | [数据映射器](../backend/src/main/java/com/iam/data/mapper/)使用 `BaseMapper<T>`，按需组合 Lambda 查询和更新条件。用户、角色、部门通过 `@TableLogic` 标注删除状态 |
| 联合主键表 | 用户与角色、用户与岗位、角色与菜单、角色与部门均实现 MyBatis-Plus 的 `Mapper<T>`。按成对的键维护关联，避免误用单主键的按 ID 更新和删除 |
| 多表读写 | [Mapper XML](../backend/src/main/resources/mapper/system/) 保留联表、组织树、关联批量写入等查询。业务参数通过 `#{}` 绑定，服务端生成数据范围 |
| 工作台与授权 | [工作台汇总](../backend/src/main/java/com/iam/data/service/ConsoleQueryService.java)和[授权版本](../backend/src/main/java/com/iam/data/mapper/SysAuthVersionMapper.java)均通过映射器访问 |
| 会话 | 在线列表由 Redis 提供，使用游标扫描、分批读取和独立分页。会话下线后，续期只能更新仍存在的会话 |

MyBatis-Plus 3.5.19 使用 MyBatis 3.5.20 作为执行引擎，因此依赖树会同时列出两个项目。XML、`@Param` 和执行器插件仍由这套配置加载。无需另装 MyBatis Starter 或 PageHelper。订单服务通过 RPC 获取身份，无需引入 IAM 的 Mapper 或数据库驱动。

## 列表接口约定

已有客户端可以继续沿用原有的请求和响应字段。以具备 `system:user:list` 权限的账号为例，下面的请求按更新时间降序读取第二页。

```http
GET /api/v1/system/user/list?pageNum=2&pageSize=20&orderByColumn=updateTime&isAsc=desc
Authorization: Bearer <登录令牌>
```

| 参数或返回值 | 约定 |
| --- | --- |
| `pageNum`、`pageSize` | 默认第 1 页，每页 10 条。MySQL 列表每页最多 1000 条，Redis 在线会话列表最多 100 条 |
| `orderByColumn`、`isAsc` | 数据库列表使用可查询的映射字段，例如 `updateTime`。方向支持 `asc`、`desc`，兼容 `ascending`、`descending` |
| `params[beginTime]`、`params[endTime]` | 支持时间筛选的接口使用这两个参数，传输时对方括号做 URL 编码 |
| `rows`、`total` | `rows` 是当前页，`total` 是符合筛选条件和当前权限范围的总数。超过最后一页时，当前页为空 |

账号导出使用 `POST /api/v1/system/user/export`，需要 `system:user:export`。接口保留筛选条件，按导出权限限定数据范围，忽略分页参数。若导出条数与列表总数不同，先核对[两个操作的角色授权](access-control.md#按操作配置数据范围)。

## 一次账号查询

1. 控制器接收分页和筛选条件。[PageUtils](../backend/src/main/java/com/iam/common/core/utils/PageUtils.java) 从映射元数据核对排序字段。主键和可查询的字段可以排序，密码等敏感字段、非映射属性和 SQL 表达式会被拒绝。
2. [DataScope](../backend/src/main/java/com/iam/common/datascope/DataScope.java) 从当前身份和当前操作权限求出范围。内置管理员可查看全部数据。其他用户只合并启用且拥有该权限的管理端角色，范围支持全部、指定部门、本部门、本部门及下级、仅本人。无匹配角色时返回空范围，报表与 WMS 的权限不会扩大管理端范围。
3. [账号查询](../backend/src/main/resources/mapper/system/SysUserMapper.xml) 把可见范围与搜索条件一起交给数据库。列表和导出使用同一套范围规则，导出时不传分页对象。导出仍需单独的权限。角色列表限制部门时，用 `EXISTS` 检查成员是否可见。分配用户时，`EXISTS` 与 `NOT EXISTS` 分别选择已分配和未分配的账号。每个账号只参与一次分页，避免多角色导致重复计数。
4. [分页配置](../backend/src/main/java/com/iam/data/config/MybatisPlusConfig.java) 使用 `PaginationInnerInterceptor(DbType.MYSQL)` 处理显式传入的 `IPage`。返回值保留 `rows` 和 `total`，内部鉴权和导出不会继承其他查询的页码。插件用法可查阅 [MyBatis-Plus 分页文档](https://baomidou.com/plugins/pagination/)。
5. [日期条件](../backend/src/main/java/com/iam/data/mapper/QueryDates.java) 接受 `yyyy-MM-dd` 或 `yyyy-MM-dd HH:mm:ss`。开始日期包含当天零点。仅提供结束日期时查询到次日零点之前，提供精确结束时间时包含该时刻。客户端应对 `params[beginTime]` 与 `params[endTime]` 的方括号做 URL 编码。

## 新增表和权限时

- 单主键实体显式声明表名与主键，展示字段使用 `@TableField(exist = false)`。敏感字段排除在默认查询和普通更新之外。密码通过专用流程写入，避免通用资料编辑覆盖凭据。
- 不从请求接收 SQL、Wrapper 或可见范围。查询列表、详情、选择器及导出分别检查所需权限。业务服务自行限定订单、仓库等业务数据的归属。
- 变更授权的映射器需加入[授权版本拦截器](../backend/src/main/java/com/iam/security/service/AuthorizationRevisionInterceptor.java)。版本推进与业务写入使用同一执行器、连接和事务。事务回滚时版本同步回滚。单独更新登录时间和 IP 不触发全局失效。详见[授权缓存](auth-cache.md)。
- 已有 MySQL 库先[备份并核对 07 至 09](platform.md#已有数据库)。空卷由 Compose 顺序执行 [db 目录](../db/)的初始化脚本。

## 如何复核

```bash
mvn -B clean verify
mvn -pl backend -am dependency:tree "-Dincludes=com.baomidou:*,org.mybatis:*,com.github.jsqlparser:*,com.github.pagehelper:*"
```

[Mapper 映射测试](../backend/src/test/java/com/iam/data/mapper/MapperContractTest.java)随 Maven 测试运行，会离线加载映射文件，逐个检查自定义方法的 SQL 是否存在，并核对联合主键表没有注入单主键方法。

执行[隔离验证](../qa/README.md#隔离测试)时，[管理测试](../qa/management.mjs)会对照两页数据、总数、日期边界、账号导出、五种数据范围、跨实例撤权与失败回滚。隔离验证会创建和清理测试数据，只能连接专用测试库。
