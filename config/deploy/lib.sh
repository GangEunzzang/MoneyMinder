# deploy.sh · server.sh 가 같이 쓴다. config/deploy 안에서 source 한다.

envval() {
  { grep -E "^$1=" .env 2>/dev/null || true; } | head -1 | cut -d= -f2-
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
