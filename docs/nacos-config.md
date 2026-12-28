# Nacos 配置发布与回滚

[首页](../README.md) · [部署](deployment.md) · [IAM 模板](../nacos/iam-service.yaml) · [订单模板](../nacos/orders-example.yaml)

## 本机启动

默认使用 Nacos 3.3.1。空卷首次登录可能返回 403，初始化脚本仅在指定 `--init` 时调用服务端的一次性管理员初始化接口。已有管理员的密码不会被覆盖。升级已有实例时应先备份 Nacos 数据卷和凭证、导出配置，再核实原有账号、命名空间、配置组及注册列表。请勿用新凭证覆盖原文件。

在仓库根目录执行 `bash scripts/nacos-local.sh`。脚本只向本机 public 命名空间的 IAM_LOCAL 配置组补充缺失的 Data ID。保留已有配置，模板修改后需在控制台人工比对发布。运行脚本勿与人工发布同时进行。IDEA 选择 **Nacos HA**，或按[平台启动说明](platform.md)启动。

打开 [Nacos 控制台](http://127.0.0.1:18088/)，用户名为 `nacos`。macOS 在项目根目录执行以下命令将本机密码复制到剪贴板。不要复制其他密钥，也不要将凭证提交或截图公开。

```sh
awk -F= '$1=="NACOS_PASSWORD"{printf "%s",$2}' .env.nacos | pbcopy
```

在 Nacos 3.3.1 控制台顶部选择 `public`，打开「配置管理 → 配置列表」，在 Group 输入 `IAM_LOCAL` 后搜索。两个 IAM 进程订阅同一份 `iam-service.yaml`，订单进程订阅 `orders-example.yaml`。配置推送是异步的，节点间存在短暂生效时间差。

![Nacos 3.3.1 配置列表中 IAM_LOCAL 组的 IAM 和订单服务配置](images/nacos-config.png)

要确认两个 IAM 实例均已上线，请切换到[服务列表](deployment.md#注册结果)，查看 `DEFAULT_GROUP` 的健康实例数。

## 热更新清单

| Data ID | 配置项 | 默认值及影响范围 |
| --- | --- | --- |
| iam-service.yaml | token.effective-time / refresh-time | 60 / 15 分钟，续期窗口必须小于会话时长。新登录及下一次续期采用新时长 |
| iam-service.yaml | sms.code.effective-time / limit-time | 5 / 1 分钟，影响新验证码及发送限流 |
| iam-service.yaml | iam.login.max-attempts / lock-minutes | 5 次 / 10 分钟，下一次密码校验读取新策略 |
| iam-service.yaml | iam.authorization-cache.max-users / ttl-minutes | 4096 项 / 5 分钟，动态调整 Caffeine，仍逐请求查询主库版本 |
| iam-service.yaml | security.captcha.enabled / security.xss.enabled | 默认均为 true，过滤器读取当前设置。不要在共享环境关闭 |
| orders-example.yaml | iam.failover.connect-timeout / read-timeout / open-duration | 300ms / 800ms / 3s，仅作用于服务发现模式下的 IAM 身份查询。隔离窗口变化时重建熔断器 |
| 两份配置 | logging.level | 按包设置日志级别，默认 INFO。不要记录令牌或凭证 |

登录、缓存和订单鉴权参数各自整组校验。会话为 1–43200 分钟，续期窗口可为 0。验证码有效期为 1–30 分钟，间隔为 1–60 分钟。登录失败上限为 1–20 次，锁定为 1–1440 分钟。缓存容量为 1–100000，过期时间为 1–60 分钟。订单三个时长最低 1ms，上限依次为 30s、60s、600s。运行中拒绝越界组合并记录警告，保留上次有效值。启动时无效配置会导致启动失败。已写入 Redis 的过期时间不会被批量重写。IAM 会话时长与 OIDC 令牌寿命独立。

## 验证与回滚

1. 编辑前记录历史版本。一次只改一个策略组，检查 YAML 差异后发布。在 target/platform 下查看 iam-a.log、iam-b.log 和 orders.log，核对「登录策略已刷新」「授权缓存已调整」「IAM 鉴权策略已刷新」及进程号。
2. 在独占本机环境将 token.effective-time 临时改为 59，分别从 18081 和 18083 登录，核对返回的 expires_in。只记录时长，不保存令牌。可将订单 read-timeout 改为 850ms，再用 `node qa/orders.mjs` 验证订单授权。相同账号两次申请验证码请间隔一分钟。
3. 在配置历史中回滚并核对两个 IAM 及订单进程的实际值。用 `node scripts/nacos.mjs --ha` 核验注册状态。回滚时显式恢复字段，避免依赖删除字段的刷新行为。

## 配置边界

普通 local 模式不依赖 Nacos。local-nacos 先读取本机凭证，再导入远端 YAML。cloud 默认订阅 DEFAULT_GROUP 下同名的两份配置，可用 NACOS_CONFIG_GROUP 和 NACOS_NAMESPACE 分环境。生产配置请使用独立最小权限账号并限制发布权限。配置发布者能影响鉴权逻辑，不能向普通业务用户开放写权限。

服务身份、监听端口、发现地址、数据库与 Redis 连接、鉴权白名单、熔断开关及 Feign 基础参数保留为启动配置。数据库密码、短信密钥、JWT、AES、RPC 凭证和 OIDC 私钥保持独立注入。Node 网关和 OIDC 进程不订阅 Spring 配置变更。
