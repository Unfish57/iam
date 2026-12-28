# OIDC 共享会话与撤销

[OIDC 登录流程](oidc.md) · [适配器](../identity/redis.mjs) · [专项回归](../qa/oidc-redis.mjs)

## 配置

所有 OIDC 节点应使用相同的 Redis 地址、键前缀和持久密钥。不同环境使用不同数据库或不同前缀。

| 变量 | 本机演示 | 隔离测试（IAM_DISPOSABLE_QA=yes） |
| --- | --- | --- |
| OIDC_REDIS_URL | `redis://127.0.0.1:16389` | `redis://127.0.0.1:26389` |
| OIDC_REDIS_PREFIX | `iam:oidc:local:v1` | `iam:oidc:qa:v1` |

配置项只作用于 OIDC 模块。示例按 Redis 7 单主端点设计，脚本访问动态索引键，未实现 Redis Cluster 分片。使用托管主从切换时，让地址始终解析到可写主库，并在部署环境验证重连、复制延迟及故障恢复。不要把带密码的连接串放到源码或浏览器。

## 存储和过期

| 数据 | 作用 | 生命周期 |
| --- | --- | --- |
| Session 与 UID 索引 | 在其他节点还原登录态，支持会话 ID 轮换 | 与提供方会话 TTL 一致 |
| Interaction、Grant | 保存登录交互及授权范围 | 由提供方指定 TTL |
| AuthorizationCode、AccessToken | 保存授权码消费标识与访问令牌 | 保留至过期，或按授权撤销 |
| grant 索引 | 按同一授权查找关联令牌 | 不早于最后一项令牌过期 |
| 业务会话及回调交易 | 仅在服务端保存会话信息和回调验证数据 | 由调用方指定 TTL，回调交易使用后删除 |

模型及辅助索引通过 Redis Lua 一起更新。UID 索引变更后，旧会话被删除时不会清除指向新会话的索引。并发消费同一授权码时，只有首次写入消费时间的请求可以继续。客户端通过 GETDEL 领取回调交易，重复领取返回空结果。撤销授权会清理其关联令牌。常规注销与故障处理都无需清空整个数据库。

## 故障边界

Redis 连接中断时节点就绪探测失败，停止使用无法核验的授权。客户端禁用断线命令队列，连接恢复后再次探测。密钥持久化保障重启前后的签名连续性，无法恢复已丢失的 Redis 状态。Redis 数据丢失后用户需重新认证。不要将旧备份中的已经撤销的会话当作有效凭据恢复。

## 运行专项回归

在仓库根目录执行。脚本使用随机测试前缀及短期键，仅连接隔离 Redis。密钥、令牌值均不输出。

```sh
docker compose -f qa/compose.yaml up --build -d --wait redis
pnpm --dir identity install --frozen-lockfile --ignore-scripts --prod
IAM_DISPOSABLE_QA=yes node qa/oidc-redis.mjs
```

覆盖会话 ID 轮换、TTL、授权级撤销、辅助索引清理以及 64 路并发授权码消费与客户端回调领取。两项并发用例要求恰好一次成功。
