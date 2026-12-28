#!/usr/bin/env bash
# 本机密钥只在第一次启动时生成，重启复用，保持与持久卷中的账号一致。
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/check-mysql.sh local
umask 077
if [[ ! -f .env.nacos ]]; then
  {
    echo "NACOS_AUTH_TOKEN=$(openssl rand -base64 48)"
    echo "NACOS_AUTH_IDENTITY_VALUE=$(openssl rand -hex 24)"
    echo "NACOS_PASSWORD=$(openssl rand -hex 20)"
    echo "IAM_RPC_SECRET=$(openssl rand -hex 32)"
  } > .env.nacos
fi
# JWT 签名密钥单独保存，订单服务不加载此文件。
if [[ ! -f .env.iam-jwt ]]; then
  key="$(openssl rand -base64 64 | tr -d '\n')"
  printf 'IAM_JWT_SECRET=%s\n' "$key" > .env.iam-jwt
fi
docker compose --env-file .env.nacos -f compose.yaml -f compose.nacos.yaml up --build -d --wait
node scripts/nacos.mjs --init
