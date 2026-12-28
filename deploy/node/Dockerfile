FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS runtime
# 只缓存签名软件包，仓库不可用或更新失败时中止构建。
RUN --mount=type=cache,id=iam-node-apk,target=/var/cache/apk,sharing=locked \
    set -e; for attempt in 1 2 3 4 5 6 7 8; do \
        apk upgrade && node -v && exit 0; \
        sleep "$attempt"; \
    done; exit 1

# Node 运行时不需要全局包管理器及其依赖。
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
    /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg

# 构建工具只在 builder 目标中安装，管理端和 OIDC 共用锁定版本。
FROM runtime AS builder
RUN set -eu; mkdir /opt/pnpm; \
    for attempt in 1 2 3 4 5 6; do \
        wget -T 60 -O /tmp/pnpm.tgz https://registry.npmjs.org/pnpm/-/pnpm-11.29.1.tgz && break; \
        sleep "$attempt"; \
    done; \
    echo '80db3c56a93e915268e9e0f44cf98df41be811a0014bc01bbb9c1a732fc211cf  /tmp/pnpm.tgz' | sha256sum -c -; \
    tar -xzf /tmp/pnpm.tgz -C /opt/pnpm --strip-components=1; rm /tmp/pnpm.tgz; \
    ln -s /opt/pnpm/bin/pnpm.mjs /usr/local/bin/pnpm; pnpm --version

FROM runtime AS server
