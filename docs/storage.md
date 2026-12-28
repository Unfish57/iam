# 文件存储与云 OSS 扩展

[返回首页](../README.md) · [存储接口](../backend/src/main/java/com/iam/storage/ObjectStorage.java) · [MinIO 实现](../backend/src/main/java/com/iam/storage/MinioStorage.java)

管理端「个人中心」支持更换和移除头像。默认使用官方 MinIO Java SDK，Compose 独立运行 [SILO](https://silo.pgsty.com/download/)（维护中的 MinIO 社区分支）。IAM 负责验证会话和图片，浏览器不接触存储凭证。订单服务不依赖对象存储。用户导入文件和导出报表按请求处理，不自动归档。

## 双实例如何共享头像

下图展示上传和读取分别由不同实例处理的情况。网关也可以把两次请求转发到同一实例。

```mermaid
sequenceDiagram
    actor U as 登录用户
    participant G as 网页网关
    participant A as IAM A
    participant B as IAM B
    participant R as Redis
    participant S as SILO 私有桶
    U->>G: POST 上传图片
    G->>A: 转发请求与登录令牌
    A->>R: 核对在线会话
    R-->>A: 当前用户身份
    A->>A: 校验大小、格式与尺寸，重编码为 PNG
    A->>S: 写入当前用户的头像
    S-->>A: 写入完成
    A-->>G: 上传成功
    G-->>U: 更新完成
    U->>G: GET 读取头像
    G->>B: 转发请求与登录令牌
    B->>R: 核对在线会话
    R-->>B: 当前用户身份
    B->>S: 按会话中的用户 ID 读取
    S-->>B: 图片或对象不存在
    B-->>G: 200 PNG 或 204 无头像
    G-->>U: 展示头像或默认图标
```

应用角色决定业务操作权限。个人头像按用户 ID 隔离，同一个人切换业务应用时无需重新上传。即使拥有管理角色，调用此接口时也只能操作自己的头像。

## 部署

- 本地开发使用根目录的 `docker compose up --build -d --wait`。S3 API 仅绑定到 `127.0.0.1:19000`。默认演示凭证见 [compose.yaml](../compose.yaml)，仅限本机。
- 完整演示运行 `bash scripts/stack.sh up`。脚本为新旧环境生成缺失的独立存储密钥，保留原凭证。两个 IAM 实例连接内部地址 `http://minio:9000`，存储端口不映射到宿主机。首次上传时创建私有桶，数据位于命名卷 `minio-data`。请备份对象数据及凭证，删除卷将删除文件。
- 生产环境预建私有桶，使用 HTTPS 和专用服务账号。仅授予该账号对 `avatars/*` 的读、写、删除权限，并按服务要求提供必要的桶位置查询权限。禁止匿名读写。演示环境的根凭证和自动建桶权限不得沿用。配置备份、版本保留、账号注销后的对象清理和恢复演练。

| IAM 环境变量 | 用途 |
| --- | --- |
| IAM_STORAGE_PROVIDER | 默认 minio，选择适配器 |
| IAM_MINIO_ENDPOINT | S3 API 地址，非控制台地址 |
| IAM_MINIO_ACCESS_KEY、IAM_MINIO_SECRET_KEY | cloud 必填，由密钥管理系统注入 |
| IAM_MINIO_BUCKET | 默认 iam-private，各环境应隔离 |
| IAM_MINIO_CREATE_BUCKET | cloud 默认 false，完整演示显式开启 |

更换端点、桶或凭证后滚动重启 IAM。迁移存量数据需先复制并核对对象键。不同数据集不要共用同一桶和前缀。

## 个人头像 API

请求路径为 `/api/v1/system/user/profile/avatar`，使用登录令牌。对象键为 `avatars/{用户ID}.png`，ID 取自认证会话。接口不接受目标用户或任意对象路径。

| 方法 | 行为 |
| --- | --- |
| POST | multipart/form-data 的 file 字段。PNG 或 JPEG，最多 1 MiB，宽高各不超过 1024 像素。服务端按图片内容校验并重编码为 PNG，覆盖当前头像 |
| GET | 返回私有 PNG，禁止缓存。无头像返回 204 |
| DELETE | 删除当前用户头像，支持重复调用 |

存储失败返回 503，组件异常不应阻止其他业务登录。旧系统数据库中的 avatar 字段不会自动迁移。私有头像由专用接口读取。

## 验证与排障

1. 用演示账号在[个人中心](http://127.0.0.1:18080/user/center)上传图片，刷新后检查头像。若要保留已有头像，请使用空白测试账号。
2. 在独立浏览器会话中登录另一个账号，确认显示该账号自己的头像或默认图标。
3. 回到原账号移除头像，再次读取应返回 204。要明确指定不同实例完成上传和读取，按[隔离环境说明](../qa/README.md#私有对象存储)运行[自动化脚本](../qa/storage.mjs)。

| 现象 | 排查方法 |
| --- | --- |
| 401 | 确认登录会话仍有效。直接在地址栏打开头像接口不会附带 Bearer 令牌 |
| 400 或 415 | 检查表单字段 file 和图片实际格式，修改文件扩展名不会转换图片内容 |
| 413 | 在上传前压缩图片或缩小尺寸，同时检查反向代理的请求体上限 |
| 503 | 检查存储端点、桶权限和凭证。写入超时后先重新读取头像，确认结果再决定是否重试 |
| 切换实例后看不到头像 | 对照两个 IAM 实例的端点、桶名和用户身份，确认没有连接到不同环境 |

开发模式可检查 [SILO 就绪端点](http://127.0.0.1:19000/minio/health/ready)。完整 Compose 环境请使用[容器内检查命令](docker.md#对象存储检查)。就绪检查只确认服务可响应，不能证明 IAM 具有桶的读写权限。

## 扩展云 OSS

兼容 S3 的服务可以先验证现有适配器是否满足端点、签名、区域和寻址要求。使用专有协议时，在 backend 中实现 `ObjectStorage`，用 `@Component` 和 `@ConditionalOnProperty(name = "iam.storage.provider", havingValue = "oss")` 注册，注入独立的云凭证，并设置 `IAM_STORAGE_PROVIDER=oss`。按需引入对应 SDK。当前仓库只包含 MinIO 实现。

实现需支持带长度和内容类型的流式写入、可关闭的读取流、幂等删除。只在对象不存在时返回空，权限拒绝、超时或服务错误转换为 IOException。不得将云密钥或签名链接写入响应和日志。上线前用同一套隔离测试验证跨实例访问、账号隔离与删除。
