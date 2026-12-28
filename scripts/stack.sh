#!/usr/bin/env bash
# 独立的 Compose 演示环境。凭证和命名卷必须一起保留。
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077

die() { echo "$*" >&2; exit 1; }
case "$*" in
  prepare|up|'up --skip-build'|down|status|logs) ;;
  *) die '用法 bash scripts/stack.sh prepare | up [--skip-build] | down | status | logs' ;;
esac

# Compose 会在解析任意命令前检查所有必填变量，包括 down 和 status。
# 不执行 .env 文件内的代码。仅在首次启动或旧版缺少存储凭证时原子写入。
prepare_env() (
  mkdir .env.stack.lock 2>/dev/null || die '无法锁定 .env.stack，请检查并发操作或目录权限'
  tmp=
  trap 'if [[ -n "$tmp" ]]; then rm -f "$tmp"; fi; rmdir .env.stack.lock' EXIT
  [[ ! -L .env.stack ]] || die '请使用独立的 .env.stack 文件'
  if [[ -e .env.stack ]]; then
    [[ -f .env.stack ]] || die '.env.stack 必须为普通文件'
    chmod 600 .env.stack
    if grep -Eq '^[[:space:]]*(export[[:space:]]+)?IAM_MINIO_SECRET_KEY[[:space:]]*=' .env.stack; then
      exit 0
    fi
    tmp=$(mktemp .env.stack.XXXXXXXX)
    cat .env.stack > "$tmp"
    echo >> "$tmp"
  else
    [[ "$1" == up ]] || die '首次使用请运行 bash scripts/stack.sh up，已有数据卷请先恢复对应的 .env.stack'
    tmp=$(mktemp .env.stack.XXXXXXXX)
    {
      for name in IAM_DB_PASSWORD IAM_RPC_SECRET NACOS_PASSWORD NACOS_AUTH_IDENTITY_VALUE; do
        printf '%s=' "$name"
        openssl rand -hex 32
      done
      printf 'NACOS_AUTH_TOKEN='
      openssl rand -base64 48
      printf 'IAM_JWT_SECRET='
      openssl rand -base64 64 | tr -d '\n'
      echo
    } > "$tmp"
  fi
  printf 'IAM_MINIO_SECRET_KEY=' >> "$tmp"
  openssl rand -hex 32 >> "$tmp"
  mv "$tmp" .env.stack
)

if [[ "$1" == up ]]; then bash scripts/check-mysql.sh demo; fi
prepare_env "$1"
unset IAM_MINIO_SECRET_KEY NACOS_PASSWORD IAM_DB_PASSWORD IAM_RPC_SECRET NACOS_AUTH_IDENTITY_VALUE NACOS_AUTH_TOKEN IAM_JWT_SECRET
stack() { docker compose --env-file .env.stack -f compose.stack.yaml "$@"; }

iam=iam-service-1.0.0-SNAPSHOT.jar
orders=orders-example-1.0.0-SNAPSHOT.jar
check_outputs() {
  local file
  for file in "$1/$iam" "$2/$orders" "$3/index.html" "$4/oidc-provider/package.json" \
    "$4/openid-client/package.json" "$4/redis/package.json"; do
    [[ -f "$file" ]] || die "缺少构建产物 $file"
  done
}

build() (
  umask 022
  # 只换入两个 JAR 和两棵生成目录，保留 target 中的其他文件和运行数据。
  for path in target target/maven-cache target/pnpm-cache backend backend/target examples examples/orders examples/orders/target \
    frontend frontend/dist identity identity/node_modules; do
    [[ ! -L "$path" ]] || die "拒绝向符号链接写入 $path"
  done
  mkdir -p target/maven-cache target/pnpm-cache backend/target examples/orders/target
  BUILD_OUTPUT=$(mktemp -d ./target/stack-build.XXXXXXXX)
  export BUILD_OUTPUT BUILD_UID="$(id -u)" BUILD_GID="$(id -g)"
  trap 'rm -rf -- "$BUILD_OUTPUT"' EXIT
  mkdir "$BUILD_OUTPUT"/{iam,orders,web,oidc}
  for job in java-build web-build oidc-build; do
    docker compose -f compose.build.yaml run --build --rm "$job"
  done
  check_outputs "$BUILD_OUTPUT/iam" "$BUILD_OUTPUT/orders" "$BUILD_OUTPUT/web" "$BUILD_OUTPUT/oidc"

  # 三个构建和完整性检查均通过后才替换旧版本。换入中断时保留暂存目录供恢复。
  trap 'echo "换入产物未完成，请检查 $BUILD_OUTPUT 及其 previous 目录" >&2' EXIT
  mkdir "$BUILD_OUTPUT/previous"
  mv -f "$BUILD_OUTPUT/iam/$iam" "backend/target/$iam"
  mv -f "$BUILD_OUTPUT/orders/$orders" "examples/orders/target/$orders"
  if [[ -e frontend/dist ]]; then mv frontend/dist "$BUILD_OUTPUT/previous/dist"; fi
  mv "$BUILD_OUTPUT/web" frontend/dist
  if [[ -e identity/node_modules ]]; then mv identity/node_modules "$BUILD_OUTPUT/previous/node_modules"; fi
  mv "$BUILD_OUTPUT/oidc" identity/node_modules
  trap - EXIT
  rm -rf -- "$BUILD_OUTPUT"
)

case "$*" in
  prepare) stack config -q ;;
  up|'up --skip-build')
    if [[ ${2:-} != --skip-build ]]; then build; fi
    check_outputs backend/target examples/orders/target frontend/dist identity/node_modules
    stack up --build -d --wait
    echo 'http://127.0.0.1:18080/user/login'
    ;;
  down) stack down ;;
  status) stack ps -a ;;
  logs) stack logs --tail=100 ;;
esac
