#!/usr/bin/env bash
# 扫描运行与构建镜像的最终文件系统。只给 Trivy 提供临时输入和自己的数据库。
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
cache="$PWD/target/trivy-cache"
[[ ! -L target && ! -L "$cache" ]] || exit 1
mkdir -p "$cache"
scan=$(mktemp -d "$PWD/target/release-scan.XXXXXXXX")
echo "检查目录 $scan"
container=
cleanup() {
  if [[ -n "$container" ]]; then docker rm -v "$container" >/dev/null; fi
  rm -rf -- "$scan/apps" "$scan/image.tar" "$scan/silo"
}
trap cleanup EXIT
mkdir "$scan/apps" "$scan/reports"
cp backend/target/iam-service-*.jar examples/orders/target/orders-example-*.jar "$scan/apps/"
trivy=aquasec/trivy:0.69.3@sha256:bcc376de8d77cfe086a917230e818dc9f8528e3c852f7b1aff648949b6258d1c
run_trivy() {
  docker run --rm -v "$scan:/scan" -v "$cache:/root/.cache/trivy" "$trivy" "$@"
}
# 一轮扫描始终使用同一份数据库。离线模式只接受仍在上游更新周期内的快照。
if [[ "$*" == --cached-db ]]; then
  python3 qa/release_scan.py --check-db
elif [[ $# == 0 ]]; then
  run_trivy image --timeout 1h --download-db-only
  run_trivy image --timeout 1h --download-java-db-only
else
  echo '用法 bash qa/scan-release.sh [--cached-db]' >&2
  exit 1
fi
cp "$cache/db/metadata.json" "$scan/db.json"
cp "$cache/java-db/metadata.json" "$scan/java-db.json"
scan_with_trivy() {
  run_trivy "$@" --skip-db-update --skip-java-db-update \
    --timeout 1h --scanners vuln --list-all-pkgs --format json
}
python3 qa/release_scan.py --inventory > "$scan/targets"
scan_with_trivy rootfs -o /scan/reports/java.json /scan/apps
while read -r context stage; do
  name="$context${stage:+-$stage}"
  args=(--iidfile "$scan/$name.id")
  if [[ -n "$stage" ]]; then
    args+=(--target "$stage")
  fi
  docker build "${args[@]}" "deploy/$context"
  image=$(cat "$scan/$name.id")
  echo "$name $image"
  docker image inspect --format '{{json .RootFS.Layers}}' "$image" > "$scan/$name.layers"
  if [[ "$name" == storage ]]; then
    # 通过相同的不可变 ID 读取二进制，不启动容器或联网。
    container=$(docker create --network none "$image")
    docker cp "$container:/usr/bin/silo" "$scan/silo"
    [[ -f "$scan/silo" && ! -L "$scan/silo" ]]
    docker rm -v "$container" >/dev/null
    container=
  fi
  docker save "$image" -o "$scan/image.tar"
  scan_with_trivy image --input /scan/image.tar -o "/scan/reports/$name.json"
done < "$scan/targets"
python3 qa/release_scan.py "$scan/reports"
