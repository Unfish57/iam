#!/usr/bin/env bash
# 一键启动本机演示应用。只停止本脚本启动且仍携带对应启动标记的进程。
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
state=target/platform
iam=backend/target/iam-service-1.0.0-SNAPSHOT.jar
orders=examples/orders/target/orders-example-1.0.0-SNAPSHOT.jar
names=(identity gateway orders iam-b iam-a)
unset IAM_DISPOSABLE_QA IAM_SERVER_URL IAM_UPSTREAM_PORTS SPRING_PROFILES_ACTIVE

die() { echo "$*" >&2; exit 1; }

owned() {
  local record="$state/$1.pid" marker
  [[ -f "$record" ]] || return 1
  read -r pid marker <"$record" || return 1
  [[ "$pid" =~ ^[1-9][0-9]*$ && "$marker" =~ ^[0-9a-f]{32}$ ]] || return 1
  [[ "$(ps -ww -p "$pid" -o args= 2>/dev/null)" == *"iam.platform=$marker"* ]]
}

status() {
  local name
  for name in "${names[@]}"; do
    if owned "$name"; then
      printf '%-10s %s\n' "$name" "运行中 PID $pid"
    else
      printf '%-10s %s\n' "$name" '未托管'
    fi
  done
  if owned identity; then
    curl -sS --max-time 2 http://127.0.0.1:18084/healthz || true
    echo
  fi
  if [[ -f .env.nacos ]]; then
    docker compose --env-file .env.nacos -f compose.yaml -f compose.nacos.yaml ps
  fi
}

stop_apps() {
  local name
  for name in "${names[@]}"; do
    if owned "$name"; then
      echo "停止 $name ($pid)"
      kill -TERM "$pid" || true
    fi
  done
  echo '保留 Docker 组件、卷和密钥。Java 进程优雅退出可能需要数秒。'
}

build() {
  mvn -B package
  [[ "$(pnpm --version)" == 11.29.1 ]] || die '请安装 pnpm 11.29.1'
  pnpm --dir identity install --frozen-lockfile --ignore-scripts --prod
  (
    cd frontend
    if [[ -n "${NODE22_BIN:-}" ]]; then export PATH="$NODE22_BIN:$PATH"; fi
    [[ "$(node -v)" =~ ^v(22\.(1[3-9]|[2-9][0-9])|24)\. ]] || die '管理端构建需要 Node 22.13+（22.x）或 24，可设置 NODE22_BIN'
    [[ "$(pnpm --version)" == 11.29.1 ]] || die '请安装 pnpm 11.29.1'
    pnpm install --frozen-lockfile --ignore-scripts
    pnpm run build
  )
}

check_schema() {
  local present
  present=$(docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -uiam -N -B iam' <<'SQL'
SELECT COUNT(*) FROM information_schema.columns
WHERE table_schema=DATABASE() AND table_name='sys_role' AND column_name='app_code';
SQL
  ) || die '无法读取本机 MySQL 元数据，启动已中止。'
  [[ "$present" == 1 ]] || die '旧库缺少 sys_role.app_code，先核对 db/07-role-scope.sql'
  present=$(docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -uiam -N -B iam -e "SELECT COUNT(*) FROM sys_auth_version WHERE id=1"') || die '请执行 db/08-auth-version.sql'
  [[ "$present" == 1 ]] || die '授权版本未初始化，请执行 db/08-auth-version.sql'
}

start() {
  local name="$1" marker
  shift
  marker=$(openssl rand -hex 16)
  # 标记为无敏感信息的独立进程参数，用于识别 PID 复用。
  nohup "$@" "--iam.platform=$marker" </dev/null >>"$state/$name.log" 2>&1 &
  printf '%s %s\n' "$!" "$marker" >"$state/$name.pid"
}

wait_http() {
  local name=$1 url=$2 i
  sleep 1
  for ((i=0; i<60; i++)); do
    owned "$name" || die "$name 启动失败，查看 $state/$name.log"
    if curl --max-time 2 -fsS "http://127.0.0.1:$url" >/dev/null 2>&1; then return; fi
    sleep 1
  done
  die "$name 未就绪，请查看 $state/$name.log"
}

up() {
  node -e 'process.exit(Number(process.versions.node.split(".")[0])>=22?0:1)' || die '默认 Node 需为 22 或更高版本'
  for name in "${names[@]}"; do
    if owned "$name"; then die "$name 已由本脚本托管，请先运行 down"; fi
  done
  # 不接管已运行的 IDEA 服务或任意本机进程。
  node --input-type=module <<'JS'
import {createServer} from 'node:net';
import {once} from 'node:events';
for(const port of [18080,18081,18082,18083,18084,18085,18086,18104,18105,18106,18114,18115,18116]){
  const server=createServer();
  server.listen(port,'127.0.0.1');
  try {await once(server,'listening');}
  catch(error){console.error('无法使用端口',port,error.code);process.exit(1);}
  server.close();
}
JS
  if [[ -n "$(docker compose ps --status running -q mysql)" ]]; then check_schema; fi
  if [[ "${1:-}" != --skip-build ]]; then build; fi
  for file in "$iam" "$orders" frontend/dist/index.html identity/server.mjs identity/node_modules/oidc-provider/package.json identity/node_modules/openid-client/package.json identity/node_modules/redis/package.json; do
    [[ -f "$file" ]] || die "缺少构建产物或源码 $file"
  done
  bash scripts/nacos-local.sh
  check_schema
  mkdir -p "$state"
  trap 'if [[ $? != 0 ]]; then stop_apps; fi' EXIT
  start iam-a java -jar "$iam" --spring.profiles.active=local-nacos --server.port=18081
  start iam-b java -jar "$iam" --spring.profiles.active=local-nacos --server.port=18083
  start orders java -jar "$orders" --spring.profiles.active=local-nacos --server.port=18082
  wait_http iam-a 18081/actuator/health
  wait_http iam-b 18083/actuator/health
  for ((i=0; i<45; i++)); do
    owned orders || die "订单服务启动失败，查看 $state/orders.log"
    if node scripts/nacos.mjs --ha >"$state/discovery.log" 2>&1; then break; fi
    sleep 1
  done
  ((i<45)) || die "服务注册未就绪，查看 $state/discovery.log"
  start gateway node scripts/serve.mjs
  wait_http gateway 18080/user/login
  start identity node identity/server.mjs
  wait_http identity 18084/.well-known/openid-configuration
  for ((i=0; i<30; i++)); do
    if curl -fsS --max-time 2 http://127.0.0.1:18084/healthz | grep -Fq '["A","B"]'; then break; fi
    sleep 1
  done
  ((i<30)) || die 'OIDC 双节点未全部就绪'
  node --input-type=module <<'JS'
import {connect} from 'node:net';
import {once} from 'node:events';
for (const port of [18085,18086]){
  const socket=connect(port,'127.0.0.1');
  await once(socket,'connect');
  socket.end();
}
JS
  trap - EXIT
  cat "$state/discovery.log"
  echo '就绪 http://127.0.0.1:18080/user/login'
}

case "$*" in
  status) status ;;
  down) stop_apps ;;
  up|'up --skip-build') up "${2:-}" ;;
  *) die '用法 bash scripts/platform.sh up [--skip-build] | down | status' ;;
esac
