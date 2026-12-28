#!/usr/bin/env bash
# 仅供本机联调，两个独立进程共享临时 RPC 凭证，不写入仓库。
set -euo pipefail
cd "$(dirname "$0")/.."
iam=backend/target/iam-service-1.0.0-SNAPSHOT.jar
orders=examples/orders/target/orders-example-1.0.0-SNAPSHOT.jar
if [[ ! -f "$iam" || ! -f "$orders" ]]; then
  echo '请先在根目录执行 mvn package' >&2
  exit 1
fi
export SPRING_PROFILES_ACTIVE=local
export IAM_RPC_SECRET="$(openssl rand -hex 32)"
export IAM_SERVICE_URI=http://127.0.0.1:18081
unset IAM_SERVER_URL
children=()
shutdown() {
  for pid in "${children[@]}"; do
    kill -TERM "$pid" 2> /dev/null || true
  done
  wait || true
}
java -jar "$iam" --server.port=18081 --server.address=127.0.0.1 &
children+=("$!")
trap shutdown EXIT
trap 'exit 0' TERM INT
java -jar "$orders" --server.port=18082 --server.address=127.0.0.1 &
children+=("$!")
while kill -0 "${children[0]}" 2> /dev/null && kill -0 "${children[1]}" 2> /dev/null; do
  sleep 2
done
echo '服务已退出，请检查上方启动日志和端口占用。' >&2
exit 1
