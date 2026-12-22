#!/usr/bin/env bash
# 가상 폰 시나리오를 로컬 서버에 붙여 돌린다. 인자는 jest 로 넘긴다. 예: scenarios/run.sh account
# 끄기: scenarios/run.sh down
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT=$(cd .. && pwd)
PORT=18090 MYSQL_PORT=13317 REDIS_PORT=16390
STATE="$HOME/.cache/moneyminder-scenarios"
mkdir -p "$STATE" && chmod 700 "$STATE"
secret() { [ -s "$STATE/$1" ] || openssl rand "$2" "$3" | tr -d '\n' > "$STATE/$1"; cat "$STATE/$1"; }

alive() { [ -s "$STATE/server.pid" ] && kill -0 "$(cat "$STATE/server.pid")" 2>/dev/null; }

down() {
  if alive; then
    kill "$(cat "$STATE/server.pid")" 2>/dev/null || true
    for _ in $(seq 40); do alive || break; sleep 1; done
    if alive; then kill -9 "$(cat "$STATE/server.pid")"; fi
  fi
  rm -f "$STATE/server.pid"
  docker rm -f mm-scenario-mysql mm-scenario-redis >/dev/null 2>&1 || true
}
up() { curl -s -o /dev/null -m 5 "http://127.0.0.1:$PORT/api/v1/auth/providers"; }
# 잠금은 이 프로세스가 끝나면 풀린다(shlock 이 죽은 pid 의 잠금을 넘겨준다).
lock() { until shlock -f "$STATE/$1.lock" -p $$; do sleep 1; done; }

if [ "${1:-}" = down ]; then down; exit 0; fi

lock start
if alive; then
  for _ in $(seq 60); do up && break; sleep 1; done
fi
if ! up; then
  down
  DB_PASSWORD=$(secret db -hex 12)
  export DB_PASSWORD
  docker run -d --name mm-scenario-mysql -p "127.0.0.1:$MYSQL_PORT:3306" -e MYSQL_ROOT_PASSWORD="$DB_PASSWORD" -e MYSQL_DATABASE=moneyminder mysql:8.0 >/dev/null
  docker run -d --name mm-scenario-redis -p "127.0.0.1:$REDIS_PORT:6379" redis:7-alpine >/dev/null
  (cd "$ROOT/backend" && ./gradlew bootJar -x test -q)
  for _ in $(seq 60); do
    docker exec -e MYSQL_PWD="$DB_PASSWORD" mm-scenario-mysql mysql -h127.0.0.1 -uroot -e 'select 1' moneyminder >/dev/null 2>&1 && break
    sleep 1
  done
  JAR=$(ls "$ROOT"/backend/build/libs/*.jar | grep -v plain | head -1)
  cd "$STATE"
  SPRING_PROFILES_ACTIVE=dev SERVER_PORT=$PORT \
    SPRING_DATASOURCE_URL="jdbc:mysql://127.0.0.1:$MYSQL_PORT/moneyminder?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Seoul&characterEncoding=UTF-8" \
    SPRING_DATASOURCE_USERNAME=root SPRING_DATASOURCE_PASSWORD="$DB_PASSWORD" \
    SPRING_REDIS_HOST=127.0.0.1 SPRING_REDIS_PORT=$REDIS_PORT \
    AUTH_TOKEN_SECRET_KEY="$(secret token -base64 64)" \
    SLACK_WEBHOOK_URL=http://127.0.0.1:9/none SPRING_MAIL_HOST=127.0.0.1 SPRING_MAIL_PORT=9 MAIL_USER_NAME=nobody@example.invalid MAIL_PASSWORD=none \
    GOOGLE_OAUTH2_CLIENT_ID=dummy GOOGLE_OAUTH2_CLIENT_SECRET=dummy \
    NAVER_OAUTH2_CLIENT_ID=dummy NAVER_OAUTH2_CLIENT_SECRET=dummy \
    KAKAO_OAUTH2_CLIENT_ID=dummy KAKAO_OAUTH2_CLIENT_SECRET=dummy \
    nohup java -jar "$JAR" > "$STATE/server.log" 2>&1 &
  echo $! > "$STATE/server.pid"
  cd "$ROOT/mobile"
  for _ in $(seq 90); do up && break; sleep 1; done
  up || { echo "서버가 켜지지 않았다. $STATE/server.log 를 본다" >&2; exit 1; }
fi

rm -f "$STATE/start.lock"

# 여러 곳에서 한꺼번에 돌려도 동시에 두 개까지만 돈다.
until shlock -f "$STATE/slot1.lock" -p $$ || shlock -f "$STATE/slot2.lock" -p $$; do sleep 1; done

SCENARIO_API_URL="http://127.0.0.1:$PORT" exec npx jest --watchman=false --maxWorkers=3 --config scenarios/jest.config.js "$@"
