FROM eclipse-temurin:21-jre-alpine@sha256:5d7689f47d670aca766b9503a70bccc2d73b4eb9221ae8f714ae958313c4ce70
# 只缓存签名软件包，仓库不可用或更新失败时中止构建。
RUN --mount=type=cache,id=iam-jre-apk,target=/var/cache/apk,sharing=locked \
    set -e; for attempt in 1 2 3 4 5 6 7 8; do \
        apk upgrade && java -version && exit 0; \
        sleep "$attempt"; \
    done; exit 1
