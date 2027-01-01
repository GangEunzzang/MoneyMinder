# deploy.sh · server.sh 가 같이 쓴다. config/deploy 안에서 source 한다.

envval() {
  { grep -E "^$1=" .env 2>/dev/null || true; } | head -1 | cut -d= -f2-
}

# slack_alert ok|error 제목 [이름 값]... — 백엔드 알림(SlackMessage.java)과 같은 모양. 값에 큰따옴표를 넣지 않는다.
slack_alert() {
  [[ -n "${SLACK_WEBHOOK_URL:-}" ]] || return 0
  local color="#D92D20" title="$2" fields="" time
  [[ "$1" == ok ]] && color="#12B76A"
  shift 2
  while [[ $# -ge 2 ]]; do
    fields="$fields${fields:+,}{\"type\":\"mrkdwn\",\"verbatim\":true,\"text\":\"*$1*\\n$2\"}"
    shift 2
  done
  time="$(TZ=Asia/Seoul date '+%F %T KST')"
  curl -s -m 10 -X POST -H 'Content-type: application/json' --data "{\"attachments\":[{\"color\":\"$color\",\"fallback\":\"[MoneyMinder] $title\",\"blocks\":[
    {\"type\":\"section\",\"text\":{\"type\":\"mrkdwn\",\"text\":\"*$title*\"}},
    {\"type\":\"section\",\"fields\":[$fields]},
    {\"type\":\"context\",\"elements\":[{\"type\":\"mrkdwn\",\"text\":\"MoneyMinder 서버  |  $time\"}]}]}]}" \
    "$SLACK_WEBHOOK_URL" > /dev/null || true
}

if ! docker info > /dev/null 2>&1; then
  docker() { sudo -n docker "$@"; }
fi

if docker compose version > /dev/null 2>&1; then
  COMPOSE="docker compose"
else
  COMPOSE="docker-compose"
fi

DEPLOY_MODE="$(envval DEPLOY_MODE)"
API_DOMAIN="$(envval API_DOMAIN)"
BLUE_PORT="$(envval BLUE_PORT)"; BLUE_PORT="${BLUE_PORT:-8080}"
GREEN_PORT="$(envval GREEN_PORT)"; GREEN_PORT="${GREEN_PORT:-8081}"

# tunnel: 서버가 80 · 443 을 열지 않고 Cloudflare Tunnel 로 나간다.
if [[ "$DEPLOY_MODE" == "tunnel" ]]; then
  COMPOSE="$COMPOSE -f docker-compose-deploy.yml -f docker-compose-tunnel.yml"
  NGINX_CONF="$PWD/nginx-tunnel.conf"
else
  COMPOSE="$COMPOSE -f docker-compose-deploy.yml"
  NGINX_CONF="$PWD/nginx.conf"
fi
