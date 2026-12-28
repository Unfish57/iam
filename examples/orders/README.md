# 在另一个 Spring Boot 服务中使用 IAM

[订单示例](src/main/java/example/orders/OrdersApplication.java)与 IAM 分别运行在两个 JVM，示例不配置数据库、Redis 或 IAM 签名密钥。为了直接使用初始化账号，订单页面复用销售报表的 demo 权限。

## 在本机验证

先停止已占用 18081 的旧 IAM 实例。在仓库根目录执行以下命令。

```sh
docker compose up -d --wait
mvn package
bash scripts/run-local.sh
```

脚本使用 OpenSSL 生成本次运行的随机 RPC 凭证，并启动两个服务。按 Ctrl+C 同时停止。使用 IDEA 时，按[本机 Nacos 联调步骤](../../docs/deployment.md#本机-idea-联调)运行 **Nacos Local**，不要同时运行上述脚本。凭证保存在本机，不要将它们写入共享的 .run 文件。

当服务启动完成，另开终端在仓库根目录执行 `node qa/orders.mjs`。该脚本使用演示账号登录，验证后退出。刚用同一账号登录过请等待 60 秒。

| 请求 | admin | reader | 无有效会话 |
| --- | --- | --- | --- |
| GET /orders | 200，返回账号和订单数 | 200，返回账号和订单数 | 401 |
| GET /orders/export | 200，返回 CSV 文本 | 403 | 401 |

请求需携带 `Authorization: Bearer <用户令牌>`。直接在浏览器地址栏打开订单接口返回 401 是预期行为。图形化操作见[网页报表示例](../reports/README.md)。

## 接入自己的业务服务

从零接入独立应用请参见[采购服务示例和 RPC 时序图](../../docs/rpc.md)。下文使用现成的销售报表角色说明订单查询和导出。

1. 在 IAM 登记应用，分配入口权限与操作权限。以 demo 为例，入口为 `demo`，读取和导出分别为 `demo:report:read` 与 `demo:report:export`。
2. 在本仓库执行 `mvn -pl iam-client -am install`，将父 POM、公共库和客户端安装到本机 Maven 仓库。其他工程添加以下依赖。团队使用时需将这些构件发布到受控的 Maven 仓库。

```xml
<dependency>
  <groupId>com.iam</groupId>
  <artifactId>iam-client</artifactId>
  <version>1.0.0-SNAPSHOT</version>
</dependency>
```

3. 在 Spring Boot 启动类的组件扫描中包含自己的应用包和 `com.iam.verify`，并添加 `@EnableFeignClients(clients = RemoteAuthService.class)`。已有 Feign 客户端时将它们一起保留。不要扫描整个 com.iam 包。
4. 参考[配置文件](src/main/resources/application.yml)设置 `iam.app.code` 和 `IAM_RPC_SECRET`。默认使用 Spring Cloud LoadBalancer 寻址 iam-service。本地通过 IAM_SERVICE_URI 指定实例地址，云端由 Nacos 提供实例。已有注册中心的项目可以使用对应的 DiscoveryClient。显式设置 iam.server.url 时使用固定地址。
5. 在 Spring 代理调用的控制器或方法上添加 `@RequiresPermissions`。类级和方法级约束都需通过。同一注解中多个权限默认全部满足，可用 `logical = Logical.OR` 改为任一匹配。仅在可信应用内开放白名单。业务服务根据当前用户自行验证数据归属。

```java
@GetMapping("/orders/export")
@RequiresPermissions({"demo:report:read", "demo:report:export"})
public String export() {
    return "quarter,orders\\n2026-Q4,647\\n";
}
```

SDK 会将用户令牌和服务凭证发送到 IAM 内部接口。单独的用户令牌不能直接调用内部接口。401 时检查会话，403 时检查应用授权及服务凭证，503 时检查服务发现、网络与 IAM 健康状态。客户端启用的是 Servlet 过滤器，不适用于 WebFlux。

## 实例级熔断

订单示例在 [application.yml](src/main/resources/application.yml) 中启用了 [IdentityFailover](../../iam-client/src/main/java/com/iam/verify/feign/IdentityFailover.java)。其他服务升级客户端后按需开启。配置仅适用于按服务名寻址的 Spring Cloud 阻塞式 Feign 客户端，显式 URL 和自定义传输客户端不会自动获得此策略。

```yaml
iam:
  failover:
    enabled: true
    connect-timeout: 300ms
    read-timeout: 800ms
    open-duration: 3s
```

- 每个订单进程为每个 IAM 地址独立维护 Resilience4j 熔断器。最近 10 次调用至少有 4 个样本后，失败率达到 50% 即隔离该地址。连接或读取异常、HTTP 5xx 计入失败，401 和 403 不计入失败。
- 隔离 3 秒后由新请求触发半开，允许 2 次探测，均正常时恢复分流。隔离只影响当前进程的身份查询，不会从 Nacos 注销共享实例。
- 收到 HTTP 响应后不重放。连接异常且未收到响应时，最多再访问一个不同的地址。所有实例不可用时返回 503，禁止绕过鉴权。审计写入沿用原 Feign 配置。
- 这些超时是每次尝试的连接和读取上限。结合部署网络延迟、IAM 高峰响应时间和上游总超时调整。压测方法见[并发故障对照](../../qa/README.md#64-并发故障对照)。
