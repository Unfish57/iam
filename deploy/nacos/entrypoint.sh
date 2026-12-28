#!/bin/sh
set -eu
: "${NACOS_AUTH_TOKEN:?Nacos token required}"
: "${NACOS_AUTH_IDENTITY_KEY:?Nacos identity key required}"
: "${NACOS_AUTH_IDENTITY_VALUE:?Nacos identity value required}"
[ "$MODE" = standalone ] && [ "$NACOS_AUTH_ENABLE" = true ] || {
  echo "IAM requires authenticated standalone Nacos" >&2
  exit 1
}

# The upstream image used root. Migrate only this instance's named data volume.
if [ "$(id -u)" = 0 ]; then
  if [ "$(stat -c %u data)" = 0 ]; then
    chown -Rh nacos:nacos data
  fi
  exec su-exec nacos sh entrypoint.sh
fi

exec java "-Xms${JVM_XMS:-256m}" "-Xmx${JVM_XMX:-384m}" \
  --add-opens=java.base/java.lang=ALL-UNNAMED \
  --add-opens=java.base/java.lang.reflect=ALL-UNNAMED \
  --add-opens=java.base/java.util=ALL-UNNAMED \
  -Duser.timezone=Asia/Shanghai -Dderby.stream.error.file=/home/nacos/logs/derby.log \
  -Dnacos.home=/home/nacos -Dloader.path=/home/nacos/plugins \
  -Dnacos.standalone=true -Dnacos.core.auth.enabled=true \
  -Dnacos.extension.ai.enabled=false -Dnacos.plugin.ai-resource-import.enabled=false \
  -jar target/nacos-server.jar \
  --spring.config.additional-location=file:/home/nacos/conf/ \
  --logging.config=/home/nacos/conf/nacos-logback.xml
