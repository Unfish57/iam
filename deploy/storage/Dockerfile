FROM pgsty/silo:RELEASE.2026-12-26T00-00-00Z@sha256:4689ceceda2aa0fd266c3c25036442a5c3af47abff78598a29c6df567c0942b8 AS release
USER 0
RUN mkdir -p /runtime/data /runtime/tmp /runtime/home/silo && chmod 1777 /runtime/tmp

# SILO 是静态二进制，单节点演示无需 shell、系统包管理器或管理客户端。
FROM scratch
COPY --from=release --chown=10001:10001 /runtime/ /
COPY --from=release /usr/bin/silo /usr/bin/silo
ENV HOME=/home/silo
USER 10001:10001
ENTRYPOINT ["/usr/bin/silo"]
CMD ["server", "/data", "--console-address", ":9001"]
