#!/bin/bash
# 백업 하나를 DB 에 되살린다: ./restore.sh daily/moneyminder-2026-12-07T180000Z.sql.gz
# 인자 없이 돌리면 저장소에 있는 백업 목록을 보여 준다. 지금 DB 내용을 덮어쓴다.
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DEPLOY_DIR"
. ./lib.sh
set -a; . ./.backup.env; set +a

s3() {
  docker run --rm -i \
    -e AWS_ACCESS_KEY_ID="$BACKUP_ACCESS_KEY_ID" \
    -e AWS_SECRET_ACCESS_KEY="$BACKUP_SECRET_ACCESS_KEY" \
    -e AWS_DEFAULT_REGION=auto \
    -e AWS_REQUEST_CHECKSUM_CALCULATION=when_required \
    -e AWS_RESPONSE_CHECKSUM_VALIDATION=when_required \
    ${BACKUP_DOCKER_NETWORK:+--network "$BACKUP_DOCKER_NETWORK"} \
    amazon/aws-cli:2.22.35 s3 "$@" --endpoint-url "$BACKUP_ENDPOINT"
}

if [[ $# -eq 0 ]]; then
  s3 ls "s3://${BACKUP_BUCKET}/daily/"
  exit 0
fi

s3 cp "s3://${BACKUP_BUCKET}/$1" - \
  | gzip -dc \
  | docker exec -i moneyMinder-mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" moneyminder 2>/dev/null'

echo "되살림: $1"
