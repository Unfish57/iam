# IAM 的单机 Nacos 镜像

[返回部署指南](../../docs/platform.md) · [发布检查](../../docs/release.md)

本目录从固定摘要的 [Nacos 3.3.1](https://github.com/alibaba/nacos/releases/tag/3.3.1) 构建 IAM 演示环境使用的镜像。服务发现、配置中心和控制台共用单机实例，管理端和客户端均要求认证。镜像关闭 AI 扩展，运行层不包含上游 Python 环境、开发工具及示例技能。需要集群模式或其他扩展时，请单独规划受维护的 Nacos 集群。

## 构建与更新

在项目根目录执行以下命令。构建需要 Docker BuildKit、Maven Central、Alpine 签名软件源和镜像仓库访问权限。

```bash
docker build --no-cache -t iam-nacos:review deploy/nacos
```

- [jars.lock](jars.lock) 每行依次列出新文件的 SHA-256、原文件名和新文件在 Maven Central 的相对路径。构建校验下载及缓存内容，更新 Spring Boot 包内依赖、类路径索引、分层索引和外部 Derby 插件。原始许可证、NOTICE 和替换清单位于镜像内的 `/home/nacos`。
- 更新版本时，先核对上游发布物和对应类库的兼容性，再替换镜像摘要与锁文件。构建会合入当前软件源提供的系统安全补丁。按目标架构记录成品镜像摘要，重新扫描并验证登录、配置读写、注册发现和控制台。不同时间构建的成品摘要可能不同。

## 旧数据卷

升级前先停写并备份专用的 `/home/nacos/data` 数据卷，保留旧镜像摘要和配套凭据。启动脚本会把根用户持有的旧卷交给 UID 10001，再以该用户运行 Java。只挂载 Nacos 的专用数据目录，避免挂入宿主机共享目录。

嵌入式数据库使用 Java 21 和 [Derby 10.17.1.0](https://db.apache.org/derby/releases/release-10_17_1_0.cgi)，保留[软升级](https://db.apache.org/derby/docs/10.17/devguide/tdevupgradedb.html)路径。请先用备份副本验证，避免执行不可逆的完整升级。若需回退，使用升级前的卷备份、旧镜像和原凭据一并恢复。Derby 项目已[停止维护](https://db.apache.org/derby/derby_downloads.html)，此嵌入式配置仅用于隔离演示。
