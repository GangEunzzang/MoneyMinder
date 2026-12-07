#!/bin/bash
# DB 를 덤프해 S3 호환 저장소(Cloudflare R2)에 올린다. cron 이 매일 돌린다.
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DEPLOY_DIR"
. ./lib.sh
set -a; . ./.backup.env; set +a

STAMP="$(date -u +%Y-%m-%dT%H%M%SZ)"
FILE="moneyminder-${STAMP}.sql.gz"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

notify_failure() {
  [[ -n "${SLACK_WEBHOOK_URL:-}" ]] || return 0
  curl -s -X POST -H 'Content-type: application/json' \
    --data "{\"text\":\"MoneyMinder DB 백업 실패 (${STAMP}) — 서버의 log/backup.log 를 본다\"}" \
    "$SLACK_WEBHOOK_URL" > /dev/null || true
}
trap 'notify_failure' ERR

docker exec moneyMinder-mysql sh -c \
  'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --no-tablespaces moneyminder 2>/dev/null' \
  | gzip > "$TMP/$FILE"

# 빈 덤프를 올려 놓고 성공으로 치지 않는다.
gzip -t "$TMP/$FILE"
[[ $(gzip -dc "$TMP/$FILE" | grep -c '^CREATE TABLE') -gt 0 ]]

docker run --rm -v "$TMP:/backup:ro" \
  -e AWS_ACCESS_KEY_ID="$BACKUP_ACCESS_KEY_ID" \
  -e AWS_SECRET_ACCESS_KEY="$BACKUP_SECRET_ACCESS_KEY" \
  -e AWS_DEFAULT_REGION=auto \
  -e AWS_REQUEST_CHECKSUM_CALCULATION=when_required \
  -e AWS_RESPONSE_CHECKSUM_VALIDATION=when_required \
  ${BACKUP_DOCKER_NETWORK:+--network "$BACKUP_DOCKER_NETWORK"} \
  amazon/aws-cli:2.22.35 s3 cp "/backup/$FILE" "s3://${BACKUP_BUCKET}/daily/$FILE" \
  --endpoint-url "$BACKUP_ENDPOINT" --only-show-errors

echo "$(date -u +%FT%TZ) ok daily/$FILE $(du -h "$TMP/$FILE" | cut -f1)"
