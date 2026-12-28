FROM nacos/nacos-server:v3.3.1-slim@sha256:587d1d3cc006a90ea007548485473619c5bf33f590a471097c77861b9edc9621 AS upstream
WORKDIR /home/nacos
COPY jars.lock assemble.py ./
RUN --mount=type=cache,id=iam-nacos-jars,target=/cache,sharing=locked python3 -IS assemble.py

# 仅运行 IAM 所需的注册发现、配置和控制台，不携带外部 AI 工具链。
FROM eclipse-temurin:21-jre-alpine@sha256:5d7689f47d670aca766b9503a70bccc2d73b4eb9221ae8f714ae958313c4ce70
RUN --mount=type=cache,id=iam-nacos-apk,target=/var/cache/apk,sharing=locked \
    set -e; for attempt in 1 2 3 4 5 6 7 8; do \
        apk upgrade && apk add libstdc++ su-exec && exit 0; \
        sleep "$attempt"; \
    done; exit 1
WORKDIR /home/nacos
COPY --from=upstream /home/nacos/LICENSE /home/nacos/NOTICE /home/nacos/jars.lock ./
COPY --from=upstream /home/nacos/conf/ conf/
COPY --from=upstream /home/nacos/plugins/ plugins/
COPY --from=upstream /home/nacos/target/nacos-server.jar target/nacos-server.jar
COPY entrypoint.sh ./
RUN mkdir data logs && addgroup -S -g 10001 nacos && adduser -H -S -u 10001 -G nacos -h /home/nacos nacos \
    && chown nacos:nacos data logs
ENTRYPOINT ["sh", "entrypoint.sh"]
