FROM mysql:8.4@sha256:40cbe63f35f4ebcf8261d4bf3eceabce8a7d0043fef38b36315206a0c91a60ea AS patched

# IAM 只用标准客户端和 mysqldump。移除 mysqlsh 及其独立 Python 环境。
# 按体系结构核对下载内容和 Oracle 的 RPM 签名，再交给包管理器升级。
COPY SHA256SUMS /tmp/
RUN set -eux; \
    rpm -e mysql-shell; \
    arch="$(rpm --eval '%{_arch}')"; \
    cd /tmp; \
    for package in shadow-utils-4.9-17.el9_9.1 sqlite-libs-3.34.1-13.el9_9; do \
        file="$package.$arch.rpm"; \
        curl -fsSL --proto '=https' --retry 6 --retry-all-errors --connect-timeout 10 --max-time 60 \
            "https://yum.oracle.com/repo/OracleLinux/OL9/baseos/latest/$arch/getPackage/$file" -o "$file"; \
        grep -F "  $file" SHA256SUMS | sha256sum -c -; \
        signature="$(rpmkeys --checksig --verbose "$file")"; \
        echo "$signature" | grep -F 'Signature, key ID 8d8b756f: OK'; \
        rpm -U "$file"; \
        rpm -q "$package"; \
        rm "$file"; \
    done; \
    rm SHA256SUMS /usr/local/bin/gosu; \
    mysql --version; mysqldump --version; mysqladmin --version

# 仅交付升级后的文件系统，保留系统包清单和官方入口。命名卷沿用 mysql 的 UID/GID。
FROM scratch
COPY --from=patched / /
ENV MYSQL_MAJOR=8.4 MYSQL_VERSION=8.4.13.1-1.el9
USER mysql
VOLUME ["/var/lib/mysql"]
EXPOSE 3306 33060
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["mysqld"]
