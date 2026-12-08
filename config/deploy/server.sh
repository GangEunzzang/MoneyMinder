#!/bin/bash
# 서버 안에서 도는 운영 명령. 바깥에서는 ops.sh 가 부른다.
set -euo pipefail

cd "$(cd "$(dirname "$0")" && pwd)"
. ./lib.sh

BACKENDS="moneyMinder-backend-blue moneyMinder-backend-green"

running() { [[ -n "$(docker ps -q -f "name=^$1\$")" ]]; }

AUTODEPLOY_CRON="*/2 * * * * $PWD/autodeploy.sh > /dev/null 2>&1"
LOG_DIR="$(cd ../.. && pwd)/log"
without_autodeploy() { crontab -l 2>/dev/null | grep -v 'config/deploy/autodeploy.sh' || true; }

mysql_root() {
  docker exec -i moneyMinder-mysql sh -c "$1"
}

case "${1:-}" in
  status)
    for c in $BACKENDS moneyMinder-nginx moneyMinder-mysql moneyMinder-redis moneyMinder-tunnel; do
      running "$c" && echo "up    $c" || echo "down  $c"
    done
    crontab -l 2>/dev/null | grep -q 'config/deploy/autodeploy.sh' && echo "on    autodeploy" || echo "off   autodeploy"
    [[ -f "$LOG_DIR/autodeploy.last" ]] && echo "last  $(cat "$LOG_DIR/autodeploy.last")"
    last_deploy="$(grep -E ' (deployed|deploy-failed) ' "$LOG_DIR/autodeploy.log" 2>/dev/null | tail -1 || true)"
    [[ -n "$last_deploy" ]] && echo "deploy $last_deploy"
    true
    ;;

  app-stop)
    # 자동 배포가 도는 중이면 끝날 때까지 기다린다. 멈춘 뒤에 새 색이 뜨면 안 된다.
    mkdir -p "$LOG_DIR"
    exec 9>"$LOG_DIR/deploy.lock"
    command -v flock > /dev/null && { flock -w 600 9 || { echo "배포가 끝나지 않는다" >&2; exit 1; }; }
    docker stop $BACKENDS > /dev/null 2>&1 || true
    ;;

  autodeploy-on)
    command -v flock > /dev/null || { echo "flock 이 없다 (util-linux)" >&2; exit 1; }
    chmod +x autodeploy.sh
    ( without_autodeploy; echo "$AUTODEPLOY_CRON" ) | crontab -
    ;;

  autodeploy-off)
    without_autodeploy | crontab -
    ;;

  app-health)
    for port in "$BLUE_PORT" "$GREEN_PORT"; do
      curl -s "http://localhost:${port}/actuator/health" | grep -q '"status":"UP"' && exit 0
    done
    exit 1
    ;;

  db-up)
    $COMPOSE up -d mysql redis
    for _ in $(seq 1 60); do
      [[ "$(docker inspect -f '{{.State.Health.Status}}' moneyMinder-mysql 2>/dev/null)" == "healthy" ]] && exit 0
      sleep 3
    done
    echo "MySQL 이 준비되지 않았다" >&2
    exit 1
    ;;

  db-dump)
    mysql_root 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --no-tablespaces moneyminder 2>/dev/null' | gzip
    ;;

  db-load)
    gzip -dc | mysql_root 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" moneyminder 2>/dev/null'
    ;;

  db-count)
    mysql_root 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N -e "select count(*) from information_schema.tables where table_schema=\"moneyminder\"" 2>/dev/null'
    ;;

  tunnel-up)
    [[ -n "$(envval TUNNEL_TOKEN)" ]] || { echo "TUNNEL_TOKEN 이 없다" >&2; exit 1; }
    $COMPOSE --profile tunnel up -d cloudflared
    ;;

  tunnel-down)
    $COMPOSE --profile tunnel rm -sf cloudflared > /dev/null 2>&1 || true
    ;;

  wipe)
    [[ "${2:-}" == "--confirm-delete" ]] || { echo "데이터까지 지운다. --confirm-delete 를 붙인다" >&2; exit 1; }
    $COMPOSE --profile tunnel down -v --remove-orphans
    ( without_autodeploy | grep -v 'config/deploy/backup.sh' ) | crontab - || true
    rm -f .env .backup.env
    ;;

  *)
    echo "usage: server.sh status|app-stop|app-health|autodeploy-on|autodeploy-off|db-up|db-dump|db-load|db-count|tunnel-up|tunnel-down|wipe" >&2
    exit 1
    ;;
esac
