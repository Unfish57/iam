FROM redis:7.2-alpine@sha256:2f66de68111e64c3927859f158f8e666066dae2b97d9f82770a6f37a5aa1c335
# 只缓存签名软件包，仓库不可用或更新失败时中止构建。
RUN --mount=type=cache,id=iam-redis-apk,target=/var/cache/apk,sharing=locked \
    set -e; for attempt in 1 2 3 4 5 6 7 8; do \
        apk upgrade && redis-server --version && exit 0; \
        sleep "$attempt"; \
    done; exit 1
