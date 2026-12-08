#!/bin/bash
# cron 이 몇 분마다 돌린다. 레지스트리의 이미지가 지금 도는 백엔드와 다르면 deploy.sh 를 돌린다.
set -uo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:$PATH"

DEPLOY_DIR="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="$(cd "$DEPLOY_DIR/../.." && pwd)/log"
LOG="$LOG_DIR/autodeploy.log"
LAST="$LOG_DIR/autodeploy.last"
FAILED="$LOG_DIR/autodeploy.failed"
LOG_MAX_BYTES=1048576

cd "$DEPLOY_DIR" || exit 1
mkdir -p "$LOG_DIR"
. ./lib.sh

IMAGE="$(envval BACKEND_IMAGE)"; IMAGE="${IMAGE:-gangeunlee/moneyminder-backend:latest}"
SLACK_WEBHOOK_URL="$(envval SLACK_WEBHOOK_URL)"

log() { echo "$(date '+%F %T') $*" >> "$LOG"; }
result() { echo "$(date '+%F %T') $*" > "$LAST"; }
short() { echo "${1#sha256:}" | cut -c1-12; }

notify() {
  [[ -n "$SLACK_WEBHOOK_URL" ]] || return 0
  curl -s -m 10 -X POST -H 'Content-type: application/json' \
    --data "{\"text\":\"$1\"}" "$SLACK_WEBHOOK_URL" > /dev/null || true
}

if [[ -f "$LOG" && $(wc -c < "$LOG") -gt $LOG_MAX_BYTES ]]; then
  tail -n 2000 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"
fi

command -v flock > /dev/null || { result "error flock 이 없다"; exit 1; }
# deploy.sh · server.sh app-stop 과 같은 잠금을 쓴다. 손으로 돌리는 배포와도 겹치지 않는다.
exec 9>"$LOG_DIR/deploy.lock"
flock -n 9 || { result "skip 다른 배포가 돌고 있다"; exit 0; }

ref="${IMAGE%@*}"
if [[ "${ref##*/}" == *:* ]]; then TAG="${ref##*:}"; NAME="${ref%:*}"; else TAG=latest; NAME="$ref"; fi
first="${NAME%%/*}"
if [[ "$NAME" == */* && ( "$first" == *.* || "$first" == *:* || "$first" == localhost ) ]]; then
  REGISTRY="$first"; REPO="${NAME#*/}"
else
  REGISTRY="registry-1.docker.io"; REPO="$NAME"; [[ "$REPO" == */* ]] || REPO="library/$REPO"
fi
SCHEME=https
[[ "$REGISTRY" == localhost* || "$REGISTRY" == 127.* ]] && SCHEME=http

ACCEPT="application/vnd.oci.image.index.v1+json,application/vnd.docker.distribution.manifest.list.v2+json,application/vnd.oci.image.manifest.v1+json,application/vnd.docker.distribution.manifest.v2+json"

# HEAD 만 보낸다. Docker Hub 는 HEAD 를 pull 횟수 제한에 세지 않는다.
remote_digest() {
  local url="$SCHEME://$REGISTRY/v2/$REPO/manifests/$TAG" headers auth realm service scope token
  headers="$(curl -sSI -m 20 -H "Accept: $ACCEPT" "$url" 2>&1)" || return 1
  if grep -qiE '^HTTP/[0-9.]+ 401' <<< "$headers"; then
    auth="$(grep -i '^www-authenticate:' <<< "$headers" | tr -d '\r')"
    realm="$(sed -n 's/.*realm="\([^"]*\)".*/\1/p' <<< "$auth")"
    service="$(sed -n 's/.*service="\([^"]*\)".*/\1/p' <<< "$auth")"
    scope="$(sed -n 's/.*scope="\([^"]*\)".*/\1/p' <<< "$auth")"
    token="$(curl -sS -m 20 -G "$realm" --data-urlencode "service=$service" --data-urlencode "scope=$scope" \
      | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')"
    [[ -n "$token" ]] || return 1
    headers="$(curl -sSI -m 20 -H "Accept: $ACCEPT" -H "Authorization: Bearer $token" "$url" 2>&1)" || return 1
  fi
  grep -qiE '^HTTP/[0-9.]+ 200' <<< "$headers" || return 1
  grep -i '^docker-content-digest:' <<< "$headers" | head -1 | awk '{print $2}' | tr -d '\r'
}

active_backend() {
  local c
  for c in $(grep -oE 'moneyMinder-backend-(blue|green)' "$NGINX_CONF" | head -1) \
           moneyMinder-backend-green moneyMinder-backend-blue; do
    [[ -n "$(docker ps -q -f "name=^$c\$")" ]] && { echo "$c"; return 0; }
  done
  return 1
}

runs_digest() {
  docker image inspect -f '{{range .RepoDigests}}{{println .}}{{end}}' \
    "$(docker inspect -f '{{.Image}}' "$1")" 2>/dev/null | grep -q "@$2\$"
}

backend="$(active_backend)" || { result "skip 돌고 있는 백엔드가 없다 (멈춘 서버는 저절로 켜지 않는다)"; exit 0; }

digest="$(remote_digest)"
if [[ -z "$digest" ]]; then
  result "error $IMAGE 를 레지스트리에서 확인하지 못했다 — 배포하지 않는다"
  log "확인 실패 $IMAGE — 배포하지 않는다"
  exit 1
fi

if runs_digest "$backend" "$digest"; then
  result "ok 최신 $(short "$digest") ($backend)"
  exit 0
fi

if [[ "$(cat "$FAILED" 2>/dev/null)" == "$digest" ]]; then
  result "hold $(short "$digest") 는 배포에 실패했다 — 새 이미지를 기다린다 (다시 돌리려면 ./ops.sh deploy)"
  exit 0
fi

log "새 이미지 $(short "$digest") — 지금 $backend"
if ! docker pull -q "$IMAGE" >> "$LOG" 2>&1; then
  result "error pull 실패 $(short "$digest") — 배포하지 않는다"
  log "pull 실패 — 배포하지 않는다"
  exit 1
fi

rev="$(docker image inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$IMAGE" 2>/dev/null | cut -c1-7)"
rev="${rev:-$(short "$digest")}"

log "deploy.sh 시작 ($rev)"
if DEPLOY_LOCK_HELD=1 bash ./deploy.sh >> "$LOG" 2>&1; then
  rm -f "$FAILED"
  now="$(active_backend || echo '?')"
  log "deployed $rev $(short "$digest") → $now"
  result "deployed $rev $(short "$digest") → $now"
  notify "MoneyMinder 백엔드 배포 완료 — $rev ($now)"
else
  echo "$digest" > "$FAILED"
  log "deploy-failed $rev $(short "$digest") — $backend 가 계속 서비스한다"
  result "deploy-failed $rev $(short "$digest") — $backend 가 계속 서비스한다"
  notify "MoneyMinder 백엔드 자동 배포 실패 — $rev. 예전 버전($backend)이 계속 서비스한다. 서버의 log/autodeploy.log · log/deploy.log 를 본다"
  exit 1
fi
