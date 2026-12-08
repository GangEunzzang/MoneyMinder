#!/bin/bash
# 내 컴퓨터에서 서버를 다루는 명령. 서버 이름은 ssh 가 아는 이름(~/.ssh/config)을 쓴다.
#
#   ./ops.sh sync <서버>              배포 파일을 서버에 올린다
#   ./ops.sh env <서버> <파일>        .env 를 올린다 (백업용은 env-backup)
#   ./ops.sh deploy <서버>            서버에서 배포를 돌린다
#   ./ops.sh status <서버>
#   ./ops.sh autodeploy-on|autodeploy-off <서버>   master 머지를 서버가 저절로 가져가 배포한다
#   ./ops.sh tunnel-up|tunnel-down <서버>
#   ./ops.sh switch <지금 서버> <새 서버>     서버를 바꾼다
#   ./ops.sh rollback <예전 서버> <새 서버>   switch 를 되돌린다
#   ./ops.sh wipe <서버> --confirm-delete     서버에서 전부 지운다
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REMOTE_DIR="moneyminder/config/deploy"
REMOTE_LEGAL_DIR="moneyminder/docs/legal"
RSH="${OPS_RSH:-ssh}"
DUMP_DIR="${OPS_DUMP_DIR:-$HOME/.moneyminder-switch}"

r() { local host=$1; shift; $RSH "$host" "$*"; }
srv() { local host=$1; shift; r "$host" "cd $REMOTE_DIR && ./server.sh $*"; }
say() { printf '\n== %s\n' "$*"; }
die() { printf '중단: %s\n' "$*" >&2; exit 1; }

public_health() {
  [[ -n "${OPS_PUBLIC_URL:-}" ]] || return 0
  for _ in $(seq 1 30); do
    curl -fsS --max-time 5 "$OPS_PUBLIC_URL/actuator/health" 2>/dev/null | grep -q '"status":"UP"' && return 0
    sleep 2
  done
  return 1
}

cmd_sync() {
  r "$1" "mkdir -p $REMOTE_DIR"
  COPYFILE_DISABLE=1 tar -C "$HERE" --no-xattrs --exclude .env --exclude .backup.env -cf - . | r "$1" "tar -C $REMOTE_DIR -xf - && chmod +x $REMOTE_DIR/*.sh"
  r "$1" "mkdir -p $REMOTE_LEGAL_DIR"
  COPYFILE_DISABLE=1 tar -C "$HERE/../../docs/legal" --no-xattrs -cf - . | r "$1" "tar -C $REMOTE_LEGAL_DIR -xf -"
}

cmd_env() {
  local name=${3:-.env}
  [[ -f "$2" ]] || die "$2 가 없다"
  r "$1" "mkdir -p $REMOTE_DIR && umask 077 && cat > $REMOTE_DIR/$name" < "$2"
}

cmd_switch() {
  local old=$1 new=$2 stamp dump
  stamp="$(date -u +%Y-%m-%dT%H%M%SZ)"
  umask 077
  mkdir -p "$DUMP_DIR" && chmod 700 "$DUMP_DIR"
  dump="$DUMP_DIR/switch-$stamp.sql.gz"

  say "1/7 미리 확인"
  srv "$old" status > /dev/null || die "$old 에 닿지 않는다"
  cmd_sync "$new"
  r "$new" "test -f $REMOTE_DIR/.env" || die "$new 에 .env 가 없다 (./ops.sh env $new <파일>)"
  srv "$new" status | grep -q '^up    moneyMinder-tunnel' && die "$new 가 이미 트래픽을 받고 있다"

  say "2/7 새 서버의 DB 를 띄운다 (아직 서비스는 예전 서버)"
  srv "$new" db-up

  say "3/7 예전 서버의 앱을 멈춘다 — 여기부터 앱은 기기에 저장한다"
  srv "$old" app-stop

  say "4/7 DB 를 옮긴다"
  srv "$old" db-dump > "$dump"
  gzip -t "$dump" || die "덤프가 깨졌다. 예전 서버를 다시 켠다: ./ops.sh rollback $old $new"
  [[ $(gzip -dc "$dump" | grep -c '^CREATE TABLE') -gt 0 ]] || die "덤프에 표가 없다. ./ops.sh rollback $old $new"
  srv "$new" db-load < "$dump"
  local a b
  a="$(srv "$old" db-count)"; b="$(srv "$new" db-count)"
  [[ "$a" == "$b" ]] || die "표 수가 다르다 (예전 ${a} · 새 ${b}). ./ops.sh rollback $old $new"
  echo "표 ${b}개 · 사본 ${dump}"

  say "5/7 새 서버의 앱을 띄운다"
  r "$new" "cd $REMOTE_DIR && ./deploy.sh" > /dev/null
  srv "$new" app-health || die "새 서버의 앱이 뜨지 않았다. ./ops.sh rollback $old $new"

  say "6/7 주소를 새 서버로 넘긴다"
  srv "$old" tunnel-down
  srv "$new" tunnel-up

  say "7/7 바깥에서 확인"
  public_health || die "바깥 주소가 대답하지 않는다. ./ops.sh rollback $old $new"

  printf '\n끝. 예전 서버의 데이터는 그대로 있다(앱 · 터널만 멈춤).\n되돌리기: ./ops.sh rollback %s %s\n확인이 끝나면: ./ops.sh wipe %s --confirm-delete\n' "$old" "$new" "$old"
}

cmd_rollback() {
  local old=$1 new=$2
  say "새 서버의 터널과 앱을 멈춘다"
  srv "$new" tunnel-down || true
  srv "$new" app-stop || true
  say "예전 서버를 다시 켠다"
  r "$old" "cd $REMOTE_DIR && ./deploy.sh" > /dev/null
  srv "$old" app-health || die "예전 서버의 앱이 뜨지 않는다"
  srv "$old" tunnel-up
  public_health || die "바깥 주소가 대답하지 않는다"
  printf '\n되돌렸다. 전환 뒤 새 서버에만 쌓인 기록은 예전 서버에 없다.\n'
}

case "${1:-}" in
  sync)        cmd_sync "$2" ;;
  env)         cmd_env "$2" "$3" .env ;;
  env-backup)  cmd_env "$2" "$3" .backup.env ;;
  deploy)      cmd_sync "$2"; r "$2" "cd $REMOTE_DIR && ./deploy.sh"; srv "$2" status ;;
  status)      srv "$2" status ;;
  autodeploy-on)
    r "$2" "test -f $REMOTE_DIR/autodeploy.sh" || die "$2 에 autodeploy.sh 가 없다. 먼저 ./ops.sh deploy $2"
    srv "$2" autodeploy-on; srv "$2" status ;;
  autodeploy-off) srv "$2" autodeploy-off; srv "$2" status ;;
  tunnel-up)   srv "$2" tunnel-up ;;
  tunnel-down) srv "$2" tunnel-down ;;
  switch)      cmd_switch "$2" "$3" ;;
  rollback)    cmd_rollback "$2" "$3" ;;
  wipe)        srv "$2" wipe "${3:-}" ;;
  *)           sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
