# 新业务应用怎样调用 IAM

[返回首页](../README.md) · [完整订单示例](../examples/orders/README.md) · [客户端依赖](../iam-client/pom.xml) · [服务端接口](../backend/src/main/java/com/iam/gateway/controller/AuthController.java)

IAM 在这里提供内部 HTTP 接口，业务服务是调用方。OpenFeign 和 LoadBalancer 由调用方的 [iam-client](../iam-client/pom.xml) 引入。服务端负责注册和接收请求，无需为此创建出站 Feign 客户端。

```mermaid
sequenceDiagram
  participant U as 用户
  participant S as 新业务服务
  participant C as iam-client
  participant N as Nacos
  participant I as IAM A 或 B
  C->>N: 订阅 iam-service 实例列表
  N-->>C: 返回可用实例并推送变化
  U->>S: 请求业务接口，携带 IAM Bearer 令牌
  S->>C: AuthFilter 获取当前应用身份
  C->>I: LoadBalancer 选址，Feign 调用 getLoginInfo
  I->>I: 校验服务凭证、用户会话和应用入口
  I-->>C: 返回用户标识与当前应用角色和权限
  C-->>S: 绑定本次请求的身份
  S->>S: 检查权限注解和业务数据范围
  S-->>U: 业务结果或拒绝访问
```

## 1. 登记应用

以新建采购服务为例，在 IAM 登记并启用应用 `purchase`，创建入口权限 `purchase` 和操作权限 `purchase:order:read`。在该应用下建角色、绑定这两个权限并分配给用户。应用编码与微服务注册名可以不同。

## 2. 引入客户端

在 IAM 仓库根目录执行 `mvn -pl iam-client -am install`。团队协作时将父 POM、iam-common 和 iam-client 一起发布到受控 Maven 仓库。

业务工程采用 Java 21、Spring Boot 4.0.11、Spring Cloud 2025.1.6 依赖管理，参照[父 POM](../pom.xml)。以下示例继承本项目的父 POM。独立工程也需同步父 POM 中的版本管理与 Nacos 排除项，避免同时引入普通版和 pure 版客户端。

```xml
<dependency>
  <groupId>com.iam</groupId>
  <artifactId>iam-client</artifactId>
  <version>1.0.0-SNAPSHOT</version>
</dependency>
<dependency>
  <groupId>com.alibaba.cloud</groupId>
  <artifactId>spring-cloud-starter-alibaba-nacos-discovery</artifactId>
</dependency>
<dependency>
  <groupId>com.alibaba.nacos</groupId>
  <artifactId>nacos-client</artifactId>
  <version>${nacos-client.version}</version>
  <classifier>pure</classifier>
</dependency>
<dependency>
  <groupId>com.alibaba.nacos</groupId>
  <artifactId>nacos-common</artifactId>
  <version>${nacos-client.version}</version>
</dependency>
```

Nacos Config 仅在订阅远端配置时需要。无需引入 IAM 服务端 JAR、JWT 签名密钥、IAM 数据源或 Redis 连接。

## 3. 配置发现与服务凭证

```yaml
spring:
  application:
    name: purchase-service
  cloud:
    nacos:
      discovery:
        server-addr: ${NACOS_SERVER_ADDR}
        namespace: ${NACOS_NAMESPACE:}
        username: ${NACOS_USERNAME}
        password: ${NACOS_PASSWORD}
    loadbalancer:
      cache:
        enabled: false
iam:
  app:
    code: purchase
  rpc:
    secret: ${IAM_RPC_SECRET}
  failover:
    enabled: true
    connect-timeout: 300ms
    read-timeout: 800ms
    open-duration: 3s
```

请与 IAM 使用相同的发现命名空间、服务分组和 RPC 凭证。地址需从业务服务可达。默认寻找 `iam-service`，设置 `iam.server.url` 会改用固定地址并跳过实例选址。不要把服务凭证下发到浏览器。当前共享凭证只适合受信任的服务域，生产应进一步限制每个服务可使用的应用编码。

## 4. 声明接口权限

```java
package example.purchase;

import com.iam.verify.annotation.RequiresPermissions;
import com.iam.verify.feign.RemoteAuthService;
import com.iam.verify.utils.SecurityUtils;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@SpringBootApplication(scanBasePackages = {"example.purchase", "com.iam.verify"})
@EnableFeignClients(clients = RemoteAuthService.class)
@RestController
@RequiresPermissions("purchase")
public class PurchaseApplication {
    public static void main(String[] args) {
        SpringApplication.run(PurchaseApplication.class, args);
    }

    @GetMapping("/purchase/orders/viewer")
    @RequiresPermissions("purchase:order:read")
    public String viewer() {
        return SecurityUtils.getUserName();
    }
}
```

已有 Feign 接口时，请保留原来的客户端扫描范围，加入 `com.iam.verify.feign` 或将 RemoteAuthService 追加到原客户端列表。避免扫描整个 com.iam 包。

[AuthFilter](../iam-client/src/main/java/com/iam/verify/fillter/AuthFilter.java) 自动调用 [RemoteAuthService.getLoginInfo()](../iam-client/src/main/java/com/iam/verify/feign/RemoteAuthService.java)，向 `POST /rpc/v1/iam/inner/auth/getLoginInfo` 发送用户 Authorization、应用编码 X-Iam-App-Code、服务凭证 X-Iam-Service-Key 和内部来源标记。业务方法可使用 `SecurityUtils.getLoginUser()` 读取本次请求的结果，重复调用 Feign 会多发一次网络请求。

这个流程针对携带 IAM 用户令牌的 Spring MVC 请求。后台定时任务没有当前 Servlet 请求，不能直接复用此流程。纯服务身份或 OIDC 客户端应单独设计相应凭证和授权策略。

## 5. 检查调用结果

向业务端口发送 `GET /purchase/orders/viewer`，携带 `Authorization: Bearer <IAM 用户令牌>`。有权限时返回当前用户名。401 时检查登录态，403 时检查 RPC 凭证、角色归属和入口及操作权限，503 时检查实例发现和可达性。应用仍须校验采购单所属组织和数据范围。
