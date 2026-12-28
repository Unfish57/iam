# 版本验证与分发

[首页](../README.md) · [变更记录](../CHANGELOG.md) · [安全说明](../SECURITY.md) · [贡献指南](../CONTRIBUTING.md)

## 交付范围

| 交付物 | 检查重点 |
| --- | --- |
| IAM、订单示例与客户端 JAR | JDK 21、Maven 3.9，模块独立构建，成品包含 META-INF 下的许可。订单通过服务发现调用 IAM |
| 管理端 | Node.js 22.13+（22.x）或 24、pnpm 11.29.1，锁文件安装，静态目录包含 LICENSE、LICENSES 和第三方声明 |
| OIDC 与网关 | Node.js 24，按锁文件安装，确认签名密钥可恢复、多个工作进程共享 Redis、退出后客户端会话失效 |
| 运行组件 | MySQL 8.4、Redis 7.2、Nacos 3.3.1、MinIO 兼容服务 SILO。构建时以 Compose 和 Dockerfile 中的摘要为准 |

## 验证顺序

1. 从候选提交的空目录开始，按[开发方式](../README.md#本地开发)构建。执行[自动化检查](../qa/README.md#自动化检查)和[浏览器与角色验证](../qa/README.md#隔离测试)。核对三种账号的入口、操作和导出权限。
2. 另用空目录按[容器方式](docker.md)部署。确认应用启动后能登录，通过订单服务验证授权和拒绝两条路径。重复启动后配置、对象和签名密钥应保持。使用[升级指南](platform.md#已有数据库)独立演练备份、恢复、角色迁移和回滚。
3. 在专用环境验证[订单故障转移](../qa/README.md#64-并发故障对照)、[OIDC 切换](oidc-ha-test.md)、[跨实例撤权](auth-cache.md)和[私有头像](storage.md)。将异常、延迟分位数和恢复时间放入内部测试记录，不在源码中保留机器日志和账号信息。
4. 发布前核对构建、密钥、授权和集成测试结果，执行下方安全检查。将候选提交号、制品摘要和检查结果一并保存到内部发布记录。

## 发布安全检查

准备 Python 3.9 及以上版本和 Docker Compose v2。在仓库根目录依次执行以下命令，先验证扫描规则并列出构建目标，再检查依赖和成品。每条命令都应单独确认退出状态。

```bash
python3 -B -m unittest discover -s qa -p test_release_scan.py
python3 -B qa/release_scan.py --inventory
pnpm --dir frontend audit --prod --audit-level high
pnpm --dir frontend audit --audit-level high
pnpm --dir identity audit --prod --audit-level high
mvn -B clean package
bash qa/scan-release.sh
```

以上 pnpm 命令检查高危及以上公告。另按[完整依赖审计](../SECURITY.md#依赖公告复核)复核所有等级，包括前端开发依赖。若公告源不可用，应恢复连接后重试。

[成品扫描脚本](../qa/scan-release.sh)在 Docker 中运行 Trivy，扫描实际的两个可执行 JAR、编排所引用的镜像和重新构建的 SILO 镜像。扫描器不挂载 Docker 套接字。需要访问官方镜像和公告库并预留临时磁盘空间。更新镜像后检查所有使用该镜像的 Compose 文件，按发布目标架构分别重跑。没有检出 Java 包时检查失败。

脚本从 Compose 读取构建上下文和阶段，分别核对服务镜像和构建工具镜像。报告、镜像 ID、层摘要和数据库时间戳位于 `target/release-scan.*`。该目录仅供内部复核，执行 Maven clean 前先妥善保存。

| 输出 | 如何复核 |
| --- | --- |
| `reports/` | 按目标查看 Trivy 原始报告，核对包路径、版本和公告编号 |
| `summary.json` | `raw` 按等级统计原始告警，`vendorPatched` 单列已核实的上游修复，保留原始计数 |
| 终端输出 | 出现 `BLOCK` 时定位对应目标和依赖，更新后重新构建并复扫。脚本执行失败或缺少报告时不能判定通过 |

默认先更新 Trivy 漏洞库和 Java 数据库。使用预先从官方来源下载且校验过的快照时可运行 `bash qa/scan-release.sh --cached-db`，必须在两份元数据各自的更新时间窗口内。此选项仅控制数据库更新，构建仍可能访问软件源。

未处理的高危或严重匹配、关键组件缺失、镜像层不一致均导致非零退出。唯一的分支修复判定见 [SILO 公告核对](../deploy/storage/SECURITY.md)。先核实受影响版本、实际加载路径、供应商回补记录与基础层，再确定升级或更换方案。不要全局忽略同名包或整个公告。对可以确认不受影响的特定制品，单独保存版本、摘要、上游证据、责任人和下次复核日期。保留成品物料清单、摘要和审计证据，未完成确认前不要对外发布相关制品。

## 源码候选版本

- 确认对业务源码、模板、图片和其他资产具有分发权限。随包保留 [MIT](../LICENSE)、[第三方声明](../THIRD_PARTY_NOTICES.md) 及相应许可。独立检查分发镜像时的完整对应源码要求。
- 用 `git archive` 从已审定的提交生成纯源码归档，解压后复查文件清单、敏感信息和文档链接。不要直接压缩带有本地凭证、缓存或数据库备份的工作目录。
- 源码归档不携带提交历史。若要公开完整 Git 仓库，应另行检查所有分支、标签、历史对象及附件。确认私密漏洞报告入口可用，再由有权限的维护者决定发布范围。
