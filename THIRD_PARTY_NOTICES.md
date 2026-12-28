# 第三方代码与分发声明

[项目的 MIT 许可证](LICENSE)适用于项目作者有权授权的代码。下列第三方内容保留各自的版权与许可。分发源码、可执行 JAR 或静态资源时，请一并提供相应的版权和许可正文。

## Java 源码

`iam-common` 的部分通用工具和 Web 类型、`iam-client` 的部分数据模型、`backend` 的部分系统管理和鉴权代码沿用并修改了已有实现。[Java 组件 MIT 条款](LICENSES/Java-Components-MIT.txt)列出许可条件，重新分发前须核对并随附所用源码的上游版权声明与完整许可。项目的 Maven 依赖由各模块的 POM 定义，接入方无需引入该上游框架。

兼容类 `com.iam.common.core.utils.uuid.UUID` 的生成、解析、格式化和比较使用 JDK 的 `java.util.UUID`，保留原调用接口和序列化字段。

## 管理端

控制台使用 Ant Design Pro 模板。保留[模板 MIT 许可全文](LICENSES/Ant-Design-Pro-MIT.txt)，可对照[上游版本](https://github.com/ant-design/ant-design-pro/blob/75693deb826169d0d4a776e71b0e7010bd564729/LICENSE)。React、Ant Design、Umi 和其他第三方模块按各自的许可分发。

## 存储与其他组件

IAM 使用 [MinIO Java SDK](https://github.com/minio/minio-java)，适用 Apache-2.0。存储服务独立运行 [SILO](https://github.com/pgsty/silo)，适用 [AGPL-3.0](https://www.gnu.org/licenses/agpl-3.0.html)。分发存储镜像时，请核对所用版本的许可、版权声明、完整对应源码及构建材料。镜像版本和摘要见 [Dockerfile](deploy/storage/Dockerfile)。

SnakeYAML 由 Java 依赖引入，适用 [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)。产品截图仅用于说明操作流程，相关商标归各权利人所有。

## 分发检查

| 分发对象 | 对照文件 | 发布前检查 |
| --- | --- | --- |
| Java 服务和客户端 | [Maven 聚合工程](pom.xml) | 核对各 JAR 的许可文件和嵌套依赖中的 LICENSE、NOTICE |
| 管理端静态资源 | [pnpm 锁文件](frontend/pnpm-lock.yaml) | 按实际打包模块核对声明，将模板许可及所需的第三方声明随静态资源一并提供 |
| OIDC 服务 | [pnpm 锁文件](identity/pnpm-lock.yaml) | 核对安装版本及对应包内声明 |
| 基础服务和构建镜像 | [运行编排](compose.stack.yaml) · [构建编排](compose.build.yaml) | 制作或分发离线包时逐一核对镜像、基础层和随附工具的许可 |
