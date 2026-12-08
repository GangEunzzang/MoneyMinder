#!/bin/bash

DEPLOY_DIR="$(cd "$(dirname "$0")" && pwd)"
BASE_DIR="$(cd "$DEPLOY_DIR/../.." && pwd)"
LOG_FILE="$BASE_DIR/log/deploy.log"

cd "$DEPLOY_DIR" || exit 1
. ./lib.sh

# autodeploy.sh 는 같은 잠금을 쥔 채로 부른다.
if [[ -z "${DEPLOY_LOCK_HELD:-}" ]] && command -v flock > /dev/null; then
  mkdir -p "$BASE_DIR/log"
  exec 9>"$BASE_DIR/log/deploy.lock"
  flock -w 300 9 || { echo "다른 배포가 5분 넘게 돌고 있다. 끝난 뒤 다시 돌린다." >&2; exit 1; }
fi

if [[ -n "$API_DOMAIN" ]]; then
  switched_domain=$(sed "s#api\\.moneyminder\\.co\\.kr#${API_DOMAIN}#g" "$NGINX_CONF")
  printf '%s\n' "$switched_domain" > "$NGINX_CONF"
fi

# 로그 파일이 없으면 생성
if [ ! -f "$LOG_FILE" ]; then
  mkdir -p $(dirname "$LOG_FILE")
  touch "$LOG_FILE"
fi

# 로그 출력 함수
log() {
  echo -e "$1" >> $LOG_FILE
}

# 공통 Docker Compose 명령 함수
docker_compose_cmd() {
  local action=$1  # pull, up 등
  local service=$2  # nginx, moneyMinder-backend-blue 등
  $COMPOSE $action $service
}

# Health Check
health_check() {
  local container_name=$1
  local port=$2

  for i in {1..18}; do
    response=$(curl -s http://localhost:${port}/actuator/health)
    success=$(echo "$response" | grep -o '"status":"UP"' | head -1)

    if [[ -n $success ]]; then
      log "   - Health Check 성공\n"
      return 0  # 성공 시 0 반환 (정상)
    else
      log "  - Health Check 실패.. Response: ${response}"
    fi

    if [[ $i -eq 18 ]]; then
      log "-----------------------------------------------"
      log "Health Check 실패"
      log "Nginx에 연결하지 않고 배포를 종료합니다."
      log "컨테이너를 종료합니다."
      log "-----------------------------------------------"
      docker stop ${container_name}
      exit 1
    fi

    log "  - 10초 후 재시도합니다.\n"
    sleep 10
  done
}

# nginx.conf 변경
change_nginx_config() {
  local target=$1  # Blue 또는 Green으로 배포할 대상

  local from="green"
  [[ "$target" == "green" ]] && from="blue"

  # 파일을 새로 만들지 않고 내용만 바꾼다. 새 파일이 되면 컨테이너에 물린 마운트가 끊긴다.
  local switched
  switched=$(sed "s#${from}#${target}#g" "$NGINX_CONF")
  printf '%s\n' "$switched" > "$NGINX_CONF"
  log "Nginx 설정이 ${target} 으로 변경되었습니다."

  # 업스트림 컨테이너가 떠 있어야 nginx 가 시작된다. 첫 배포에서는 여기서 처음 띄운다.
  if [[ -z $(docker ps -q -f name='^moneyMinder-nginx$') ]]; then
    docker rm -f moneyMinder-nginx > /dev/null 2>&1
    docker_compose_cmd "pull" "nginx"
    docker_compose_cmd "up -d" "nginx"
    sleep 3
    [[ -n $(docker ps -q -f name='^moneyMinder-nginx$') ]]
  else
    # 마운트가 바뀌었을 때만 컨테이너를 다시 만든다.
    docker_compose_cmd "up -d" "nginx"
    # 배포 때 파일이 통째로 바뀌면 컨테이너는 옛 파일을 물고 있다. 컨테이너 안에도 직접 써 준다.
    printf '%s\n' "$switched" | docker exec -i moneyMinder-nginx tee /etc/nginx/nginx.conf > /dev/null
    docker exec moneyMinder-nginx nginx -t && docker exec moneyMinder-nginx nginx -s reload
  fi

  if [[ $? -eq 0 ]]; then
    log "Nginx 설정이 성공적으로 적용되고 재시작되었습니다.\n"
  else
    log "Nginx 설정 적용 중 오류가 발생했습니다.\n"
    exit 1
  fi
}


# 빌드 시작
log "\n\n\n\n-----------------------------------------------"
log "배포 시작"
log "시작시간 : $(date +"%Y.%m.%d - %H:%M:%S")"
log "-----------------------------------------------"

# Green 컨테이너 실행 중인지 확인
IS_GREEN=$(docker ps -q -f name='^moneyMinder-backend-green$')

# Green 컨테이너가 실행 중일 경우 Blue로 배포
if [[ -n $IS_GREEN ]]; then
  log " Green 컨테이너가 실행 중입니다. Blue 컨테이너로 배포합니다.\n"

  log "1. 도커 컴포즈 pull 시작 \n"
  docker_compose_cmd "pull" "moneyMinder-backend-blue"

  log "2. 도커 컴포즈 up 시작 \n"
  docker_compose_cmd "up -d" "moneyMinder-backend-blue"

  log "3. Health Check 시작 \n"
  health_check "moneyMinder-backend-blue" "$BLUE_PORT"

  log "4. Nginx 설정 변경 시작 \n"
  change_nginx_config "blue"

  log "5. Green 컨테이너 종료 \n"
  docker stop moneyMinder-backend-green > /dev/null 2>&1

# Blue 컨테이너가 실행중이거나 둘 다 실행 중이 아닐 경우 Green으로 배포
else
  log " Blue 컨테이너가 실행 중이거나 둘 다 실행 중이 아닙니다. Green 컨테이너로 배포합니다.\n"

  log "1. 도커 이미지 빌드 시작 \n"
  docker_compose_cmd "pull" "moneyMinder-backend-green"

  log "2. 도커 컨테이너 실행 시작 \n"
  docker_compose_cmd "up -d" "moneyMinder-backend-green"

  log "3. Health Check 시작 "
  health_check "moneyMinder-backend-green" "$GREEN_PORT"

  log "4. Nginx 설정 변경 시작 \n"
  change_nginx_config "green"

  log "5. Blue 컨테이너 종료 \n"
  docker stop moneyMinder-backend-blue > /dev/null 2>&1
fi

log "-----------------------------------------------"
log "배포가 완료되었습니다."
log "종료시간 : $(date +"%Y.%m.%d - %H:%M:%S")"
log "-----------------------------------------------"