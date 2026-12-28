#!/usr/bin/env bash
# 仅支持默认项目。显式选库，不根据当前运行中的容器自动推断。
set -euo pipefail
cd "$(dirname "$0")/.."

die() { echo "$*" >&2; exit 1; }
usage() { die '用法 bash scripts/migrate.sh local|demo inspect|backup|restore|07|08|09'; }
[[ $# == 2 ]] || usage
case "$2" in inspect|backup|restore|07|08|09) ;; *) usage ;; esac
case "$1" in
  local) project=iam-local; files=(-f compose.yaml) ;;
  demo) project=iam-demo; files=(--env-file .env.stack -f compose.stack.yaml) ;;
  *) usage ;;
esac
[[ -z ${COMPOSE_PROJECT_NAME:-} || "$COMPOSE_PROJECT_NAME" == "$project" ]] ||
  die "COMPOSE_PROJECT_NAME 与 $project 不一致，请先核实目标环境"
if [[ "$1" == demo ]]; then bash scripts/stack.sh prepare; fi

# 从目标容器读取凭证，项目名和配置文件均显式指定，避免两个演示环境相互影响。
mysql_exec() { docker compose -p "$project" "${files[@]}" exec -T mysql sh -c "$1"; }
query() { mysql_exec 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -h127.0.0.1 -uiam -NB iam'; }

[[ $(query <<< 'SELECT DATABASE()') == iam ]] || die '无法确认数据库，请核实目标 MySQL 已启动'
version=$(query <<< 'SELECT VERSION()')
echo "目标项目 ${project}，服务 mysql ${version}，数据库 iam" >&2
case "$2" in
  backup)
    [[ ! -t 1 ]] || die '请将备份重定向到仓库外的私有文件'
    mysql_exec 'MYSQL_PWD="$MYSQL_PASSWORD" mysqldump -h127.0.0.1 -uiam --single-transaction --no-tablespaces --set-gtid-purged=OFF --default-character-set=utf8mb4 iam'
    exit 0
    ;;
  inspect) ;;
  *)
    [[ "$version" == 8.4.* ]] || die '只向 MySQL 8.4 目标库写入，请先完成新卷准备'
    if [[ "$2" == restore ]]; then
      [[ ! -t 0 ]] || die '请从已核实的 iam 逻辑备份读取'
      [[ $(query <<< 'SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()') == 0 ]] ||
        die '仅允许恢复到空库，请核实新卷与 compose.restore.yaml'
      query
    fi
    ;;
esac
state=$(query <<'SQL'
SELECT
  EXISTS(SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='sys_role'),
  EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='sys_role' AND column_name='app_code'),
  EXISTS(SELECT 1 FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='sys_role' AND index_name='idx_role_app'),
  EXISTS(SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='sys_auth_version');
SQL
)
read -r roles scoped indexed versions <<< "$state"
[[ "$roles" == 1 ]] || die '缺少 sys_role，请先核实数据库与此前版本的迁移'
echo "sys_role.app_code=$scoped  idx_role_app=$indexed  sys_auth_version=$versions"

revision() { query <<< 'SELECT revision FROM sys_auth_version WHERE id=1'; }
case "$2" in
  inspect|restore)
    if [[ "$versions" == 1 ]]; then
      value=$(revision)
      echo "sys_auth_version(id=1) revision=${value:-缺失}"
    fi
    ;;
  07)
    [[ "$scoped" == 0 && "$indexed" == 0 ]] || die '角色列或索引已存在，拒绝重复执行 07，请核对角色和迁移状态'
    query < db/07-role-scope.sql
    echo '请核对自定义角色归属，再执行 08'
    ;;
  08)
    [[ "$scoped" == 1 && "$indexed" == 1 ]] || die '请先完成 07 角色迁移并核对索引'
    query < db/08-auth-version.sql
    [[ $(revision) =~ ^[0-9]+$ ]] || die '授权版本行无效，请检查主键 1'
    echo '授权版本行已就绪'
    ;;
  09)
    [[ "$scoped" == 1 && "$indexed" == 1 && "$versions" == 1 ]] || die '请先完成 07 和 08'
    [[ $(revision) =~ ^[0-9]+$ ]] || die '请先核实授权版本行'
    query < db/09-management.sql
    echo '管理资源和飞书绑定列已就绪，请按需授权'
    ;;
esac
