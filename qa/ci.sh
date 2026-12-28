#!/usr/bin/env bash
# 用独立 Compose 项目在临时运行器中检查两个 IAM 和对象存储。
set -euo pipefail
cd "$(dirname "$0")/.."
[[ ${IAM_DISPOSABLE_QA:-} == yes ]] || { echo '只允许在一次性环境运行' >&2; exit 1; }
project="iam-qa-$(openssl rand -hex 8)"
compose=(docker compose -p "$project" -f qa/compose.yaml)
logdir=$(mktemp -d)
pids=()
cleanup() {
  for pid in "${pids[@]:-}"; do
    if [[ -n "$pid" ]]; then kill -TERM "$pid" 2>/dev/null || true; fi
  done
  wait || true
  "${compose[@]}" down -v
  rm -rf -- "$logdir"
}
trap cleanup EXIT
export IAM_JWT_SECRET="$(openssl rand -base64 64 | tr -d '\n')"
export IAM_RPC_SECRET="$(openssl rand -hex 32)"
export IAM_DB_PASSWORD="$(openssl rand -hex 24)"
export SPRING_DATASOURCE_URL='jdbc:mysql://127.0.0.1:23316/iam?allowPublicKeyRetrieval=true&useSSL=false&serverTimezone=Asia/Shanghai'
export SPRING_DATA_REDIS_PORT=26389 IAM_MINIO_ENDPOINT=http://127.0.0.1:29000
export IAM_MINIO_ACCESS_KEY=iam-qa IAM_MINIO_SECRET_KEY=iam-qa-disposable
"${compose[@]}" up --build -d --wait
for port in 28081 28083; do
  java -Xmx384m -jar backend/target/iam-service-1.0.0-SNAPSHOT.jar \
    --server.port="$port" --server.address=127.0.0.1 --spring.profiles.active=local \
    >"$logdir/$port.log" 2>&1 &
  pids+=("$!")
done
for i in 0 1; do
  port=$((28081 + 2 * i))
  for attempt in {1..90}; do
    kill -0 "${pids[i]}" || { echo "IAM $port 启动失败" >&2; exit 1; }
    if curl -fs --max-time 3 "http://127.0.0.1:$port/actuator/health" | grep -q '"UP"'; then break; fi
    sleep 1
  done
  curl -fsS --max-time 3 "http://127.0.0.1:$port/actuator/health" | grep -q '"UP"'
  kill -0 "${pids[i]}"
done
node qa/storage.mjs
node qa/oidc-redis.mjs
node qa/management.mjs
# 两组写入测试都要重新登录管理员，保留真实的短信发送间隔。
sleep 61
mkdir -p target/qa
(cd target/qa && node ../../qa/api.mjs)
