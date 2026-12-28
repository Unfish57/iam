# 技术栈与中间件

[项目首页](../README.md) · [系统架构](architecture.md) · [部署指南](install.md) · [数据访问](persistence.md)

部署 IAM 的最小开发环境使用 Java、MySQL 和 Redis。前端静态页通过 Node.js 网关访问 IAM。运行完整演示时增加 Nacos、订单服务、对象存储和 OIDC。下表列出项目使用的主要框架、库及运行组件。实际依赖以各模块的 POM、锁文件、Dockerfile 和交付制品为准。

## 后端和持久层

| 领域 | 技术 | 作用 |
| --- | --- | --- |
| 工程 | Java 21、Maven 3.9、Lombok | 聚合构建 `iam-common`、`iam-client`、`backend`、`examples/orders` |
| Web | Spring Boot 4.0.11、Spring MVC 7.0.12、Tomcat 11.0.30 | 管理 API、内部鉴权接口和订单示例 |
| 校验与切面 | Jakarta Validation、Hibernate Validator 9.0.3、Spring AOP、AspectJ、TransmittableThreadLocal 2.14.4 | 参数校验、权限和日志切面、上下文传递 |
| 数据访问 | MyBatis-Plus 3.5.19、JSqlParser 5.4 | 统一 Mapper、Lambda 条件、MySQL 分页和事务。底层依赖为 MyBatis 3.5.20、MyBatis-Spring 4.1.0 |
| 关系数据库 | MySQL 8.4、InnoDB、Connector/J 26.10.0、HikariCP 7.0.2 | 用户、应用、角色、部门、菜单、公告、审计与共享授权版本 |
| 会话与缓存 | Redis 7.2、Spring Data Redis 4.0.10、Lettuce 6.8.2、Caffeine 3.2.4 | Redis 共享登录会话与验证码，各 IAM 实例按[授权版本](auth-cache.md)校验本地权限缓存 |
| 身份与权限 | Spring Security Crypto 7.0.10、BCrypt、JJWT 0.9.1、应用级 RBAC | 密码散列、登录令牌、应用入口和操作权限，管理端角色额外控制[可见数据](application-rbac.md) |
| 输出与工具 | Jackson、Fastjson2 2.0.57、Apache POI 5.5.1、Commons IO、Commons Lang、Guava | JSON、Excel 导入导出及通用工具 |
| 运维 | Spring Boot Actuator、Micrometer 1.16.10、SLF4J、Logback 1.5.38 | 健康状态、指标接口和日志。监控采集和存储由部署方选择 |

## 服务通信和可选组件

| 领域 | 组件 | 使用位置 |
| --- | --- | --- |
| 注册与配置 | Nacos 3.3.1、Spring Cloud 2025.1.6、Spring Cloud Alibaba 2025.1.0.0 | [发现、配置订阅和热更新范围](nacos-config.md)。独立开发模式可指定 IAM 地址 |
| 内部 RPC | Spring Cloud OpenFeign 5.0.4、Feign 13.6.1、Apache HttpClient 5.6.6、Spring Cloud LoadBalancer 5.0.6 | [订单服务和 iam-client](rpc.md)按服务名选择 IAM 实例，通过 HTTP 传递用户令牌和服务凭证 |
| 实例隔离 | Resilience4j CircuitBreaker 2.3.0 | 订单服务按 IAM 实例隔离故障，结合超时、可重试请求和半开探测恢复调用 |
| 网页网关 | Node.js 24、原生 HTTP | [管理端、报表和 WMS](gateway.md)同源入口，负责静态资源、健康检查与请求转发 |
| 单点登录 | OAuth 2.0、OpenID Connect、授权码与 PKCE、oidc-provider 9.16.3、openid-client 6.9.1、node-redis 5.12.5 | [独立身份服务](oidc.md)共享 Redis 状态和持久化签名密钥。OIDC 客户端分别校验所属应用的权限 |
| 私有对象存储 | MinIO Java SDK 9.0.4、SILO 兼容服务 | [私有头像](storage.md)采用 S3 兼容接口。默认镜像见 [Dockerfile](../deploy/storage/Dockerfile)，其他云 OSS 由存储接口扩展 |
| 外部对接 | 阿里云短信 SDK 4.1.2、飞书 | 短信默认使用演示模式。真实短信或飞书绑定需要另行配置渠道和凭据 |

## 前端、构建与验证

| 场景 | 技术 |
| --- | --- |
| 管理端 | React 和 React DOM 18.3.1、Umi Max 4.7.50、Ant Design 5.29.3、Pro Components 2.8.10、Ant Design Icons 4.8.3 |
| 样式与工具 | antd-style 3.7.1、Less、Day.js 1.11.23、CryptoJS 4.2.0。登录参数的客户端编码无法替代 HTTPS |
| 演示应用 | 原生 HTML、CSS、JavaScript，同源示例与独立 OIDC 客户端分别展示登录和授权流程 |
| 包管理 | pnpm 11.29.1、Node.js 24。管理端也支持 Node.js 22.13 及以上的 22.x |
| 代码检查 | ESLint 8.57.1、Prettier 2.8.8、Umi Lint、cross-env |
| 构建部署 | Docker、Docker Compose、Bash、OpenSSL。[完整构建](../compose.build.yaml)与[运行编排](../compose.stack.yaml)分离 |
| 验证 | JUnit Jupiter、Node.js 测试运行器、Playwright、Chromium、Python 3、openpyxl、Trivy、pnpm audit。参见[验证指南](../qa/README.md)和[发布检查](release.md) |

## 核对版本

从仓库根目录执行以下命令。前端和 OIDC 先按各自的锁文件安装。将 `--depth 0` 改为 `--depth Infinity` 可查看间接依赖。

```bash
mvn -B -pl backend,examples/orders -am dependency:tree
pnpm --dir frontend list --depth 0
pnpm --dir identity list --depth 0
```

直接依赖见[父 POM](../pom.xml)、[IAM](../backend/pom.xml)、[公共模块](../iam-common/pom.xml)、[客户端](../iam-client/pom.xml)、[订单](../examples/orders/pom.xml)、[管理端](../frontend/package.json)和[身份服务](../identity/package.json)。镜像选择和校验方式见 [deploy](../deploy/)。
