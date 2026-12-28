#!/usr/bin/env bash
# 用一次性目录和替身 CLI 测试升级分支，不连接 Docker 守护进程。
set -euo pipefail
cd "$(dirname "$0")/.."
testdir=$(mktemp -d)
trap 'rm -rf -- "$testdir"' EXIT
mkdir "$testdir"/{scripts,bin,db,frontend,identity}
cp scripts/{stack,migrate,check-mysql}.sh "$testdir/scripts/"
cp db/0{7,8,9}-*.sql "$testdir/db/"
cd "$testdir"

cat > bin/docker <<'DOCKER'
#!/usr/bin/env bash
set -euo pipefail
echo "$*" >> calls
case "$*" in
  "volume ls "*) echo "${VOLUMES:-}" ;;
  *java-build)
    touch "$BUILD_OUTPUT/iam/iam-service-1.0.0-SNAPSHOT.jar" \
          "$BUILD_OUTPUT/orders/orders-example-1.0.0-SNAPSHOT.jar" ;;
  *web-build) touch "$BUILD_OUTPUT/web/index.html" ;;
  *oidc-build)
    [[ ${FAIL_OIDC:-} != yes ]] || exit 1
    for pkg in oidc-provider openid-client redis; do
      mkdir "$BUILD_OUTPUT/oidc/$pkg"
      touch "$BUILD_OUTPUT/oidc/$pkg/package.json"
    done ;;
  *'exec -T mysql'*)
    if [[ "$*" == *mysqldump* ]]; then echo '-- example'; exit 0; fi
    sql=$(cat)
    case "$sql" in
      'SELECT DATABASE()') echo iam ;;
      'SELECT VERSION()') echo "${VERSION:-8.4.0}" ;;
      'SELECT COUNT(*) FROM information_schema.tables'*) echo "${TABLES:-1}" ;;
      '-- example') echo restored >> calls ;;
      *"PREPARE add_column"*) echo applied-09 >> calls ;;
      *information_schema*) echo "${SCHEMA:-1 1 1 1}" ;;
      'SELECT revision'*) echo "${REVISION-1}" ;;
      *'ALTER TABLE sys_role'*) echo applied-07 >> calls ;;
      *'INSERT IGNORE INTO sys_auth_version'*) echo applied-08 >> calls ;;
      *) exit 2 ;;
    esac ;;
esac
DOCKER
chmod +x bin/docker
PATH="$testdir/bin:$PATH"
[[ $(command -v docker) == "$testdir/bin/docker" ]]
unset COMPOSE_PROJECT_NAME
expect_error() { if "$@" >/dev/null 2>&1; then echo "命令应失败 $*" >&2; exit 1; fi; }
stack() { bash scripts/stack.sh "$@"; }
migrate() { bash scripts/migrate.sh "$@"; }

expect_error stack status
VOLUMES=iam-demo_mysql expect_error stack up
VOLUMES=iam-local_mysql-data expect_error bash scripts/check-mysql.sh local
VOLUMES=$'iam-demo_mysql\niam-demo_mysql84' bash scripts/check-mysql.sh demo
stack up
grep -v '^IAM_MINIO_SECRET_KEY=' .env.stack > original
for action in down logs status prepare up 'up --skip-build'; do
  cp original .env.stack
  read -ra args <<< "$action"
  stack "${args[@]}"
  grep -Eq '^IAM_MINIO_SECRET_KEY=[a-f0-9]{64}$' .env.stack
  grep -v '^IAM_MINIO_SECRET_KEY=' .env.stack | sed '/^$/d' | cmp - original
  cp .env.stack saved
  stack prepare
  cmp .env.stack saved
done

touch frontend/dist/stale identity/node_modules/stale backend/target/keep
FAIL_OIDC=yes expect_error stack up
[[ -e frontend/dist/stale && -e identity/node_modules/stale ]]
stack up
[[ ! -e frontend/dist/stale && ! -e identity/node_modules/stale && -e backend/target/keep ]]
mv frontend/dist frontend/original
ln -s original frontend/dist
expect_error stack up
[[ -f frontend/original/index.html ]]

migrate local inspect
VERSION=8.0.0 migrate local backup > backup.sql
VERSION=8.0.0 TABLES=0 expect_error migrate local restore < backup.sql
expect_error migrate local restore < backup.sql
if grep -q '^restored' calls; then exit 1; fi
TABLES=0 migrate local restore < backup.sql
grep -q '^restored' calls
migrate demo inspect
grep -q 'compose -p iam-local -f compose.yaml exec -T mysql' calls
grep -q 'compose -p iam-demo --env-file .env.stack -f compose.stack.yaml exec -T mysql' calls
COMPOSE_PROJECT_NAME=iam-local expect_error migrate demo inspect
expect_error migrate demo 07
SCHEMA='1 0 0 0' expect_error migrate local 08
SCHEMA='1 1 1 0' expect_error migrate local 09
REVISION= expect_error migrate demo 09
if grep -q '^applied-' calls; then exit 1; fi
SCHEMA='1 0 0 0' migrate local 07
REVISION= expect_error migrate demo 08
migrate demo 08
grep -q '^applied-07' calls
grep -q '^applied-08' calls
migrate demo 09
grep -q '^applied-09' calls
echo 'OK 旧版配置、暂存构建、目标库选择、迁移前置检查和版本行校验'
