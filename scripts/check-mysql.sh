#!/usr/bin/env bash
# 只检查卷名，不挂载旧卷。旧环境须先做逻辑迁移，避免误用空库。
set -euo pipefail
case "${1:-}" in
  local) project=${COMPOSE_PROJECT_NAME:-iam-local}; old=mysql-data; new=mysql84-data ;;
  demo) project=${COMPOSE_PROJECT_NAME:-iam-demo}; old=mysql; new=mysql84 ;;
  *) echo '用法 bash scripts/check-mysql.sh local|demo' >&2; exit 1 ;;
esac
volumes=$(docker volume ls -q --filter "name=${project}_mysql")
if grep -Fxq "${project}_$old" <<< "$volumes" && ! grep -Fxq "${project}_$new" <<< "$volumes"; then
  echo "检测到旧卷 ${project}_$old，请按 docs/platform.md 的已有数据库说明迁移到 ${project}_$new" >&2
  exit 1
fi
