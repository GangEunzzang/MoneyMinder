# 배포 (서버 한 대)

서버 한 대에 nginx · 백엔드(blue/green) · MySQL · Redis 를 컨테이너로 띄운다. 서버는 `infra/terraform` 으로 만든다.

## 처음 한 번

1. DNS 의 `api.<도메인>` 이 서버 주소를 가리키게 한다.
2. 서버에서 인증서를 받는다(80번이 비어 있을 때): `sudo ./issue-cert.sh api.<도메인> <메일>`
3. GitHub Actions 시크릿을 넣는다.

| 시크릿 | 무엇 |
|---|---|
| `SERVER_HOST` `SERVER_USER` `SERVER_SSH_KEY` | 서버 주소 · 계정(`ubuntu`) · SSH 개인 키 |
| `API_DOMAIN` | `api.<도메인>` — nginx 설정과 인증서 경로에 쓴다 |
| `SPRING_DATASOURCE_USERNAME` `SPRING_DATASOURCE_PASSWORD` | 앱이 쓰는 DB 계정. **`root` 는 안 된다** — MySQL 이 처음 뜰 때 이 이름으로 계정을 만든다 |
| `MYSQL_ROOT_PASSWORD` | DB 관리자 비밀번호(백업 · 복구용) |
| `AUTH_TOKEN_SECRET_KEY` | 토큰 서명 키 |
| `ECOS_API_KEY` | (선택) 한국은행 ECOS 인증키. 없으면 시장 지표의 지수 · 환율 비어 있음 |
| `GOOGLE_OAUTH2_CLIENT_ID` `GOOGLE_OAUTH2_CLIENT_SECRET` `NAVER_OAUTH2_CLIENT_ID` `NAVER_OAUTH2_CLIENT_SECRET` `KAKAO_OAUTH2_CLIENT_ID` `KAKAO_OAUTH2_CLIENT_SECRET` | 소셜 로그인 |
| `MAIL_USER_NAME` `MAIL_PASSWORD` `SLACK_WEBHOOK_URL` | (선택) 메일 · 배포 알림 |
| `APPLE_TEAM_ID` `APPLE_KEY_ID` `APPLE_PRIVATE_KEY` | (선택) Apple 로그인 키. 없으면 Apple 로그인은 되고 탈퇴 때 Apple 토큰 폐기만 건너뛴다. `APPLE_PRIVATE_KEY` 는 .p8 파일에서 `BEGIN` · `END` 줄과 줄바꿈을 뺀 한 줄 |
| `APPLE_BUNDLE_ID` | (선택) iOS bundle id. 없으면 `com.gangeunzzang.moneyminder` |
| `DOCKER_HUB_USERNAME` `DOCKER_HUB_ACCESS_TOKEN` | 이미지 올리기 |

DB 주소와 Redis 주소는 compose 가 정한다(`mysql:3306` · `redis:6379`). 시크릿으로 받지 않는다.

## 배포

`master` 에 올라간 커밋 메시지가 `[BE]` 로 시작하면 돈다. 이미지를 amd64 · arm64 둘 다로 올리고 서버에서 `deploy.sh` 를 돌린다.

## 알아 둘 것

- MySQL · Redis 는 바깥으로 포트를 열지 않는다. 백엔드의 8080 · 8081 도 서버 안(`127.0.0.1`)에서만 보인다.
- 데이터는 Docker 볼륨 `mysql-data` · `redis-data` 에 있다. `docker compose down -v` 는 데이터를 지운다.
- DB 계정 비밀번호는 MySQL 이 처음 뜰 때만 적용된다. 나중에 시크릿만 바꾸면 앱이 접속하지 못한다 — DB 안에서도 같이 바꾼다.

## 백업

매일 03:00(한국 시간)에 `backup.sh` 가 DB 를 덤프해 S3 호환 저장소(Cloudflare R2)에 올린다. 서버가 사라져도 백업은 남는다.

| 시크릿 | 무엇 |
|---|---|
| `BACKUP_BUCKET` | 버킷 이름. 비어 있으면 백업을 설치하지 않는다 |
| `BACKUP_ENDPOINT` | `https://<account-id>.r2.cloudflarestorage.com` |
| `BACKUP_ACCESS_KEY_ID` `BACKUP_SECRET_ACCESS_KEY` | 그 버킷만 읽고 쓰는 API 토큰 |

- 오래된 백업은 스크립트가 지우지 않는다. 버킷의 수명 규칙(예: `daily/` 30일 뒤 삭제)으로 지운다.
- 실패하면 `SLACK_WEBHOOK_URL` 로 알리고 `log/backup.log` 에 남는다. 빈 덤프는 올리지 않는다.
- 목록 보기: `./restore.sh` · 되살리기: `./restore.sh daily/<파일>` — **지금 DB 를 덮어쓴다.**
- 새 서버로 옮길 때: 배포를 한 번 돌려 빈 DB 를 띄운 뒤 백엔드를 멈추고(`docker stop moneyMinder-backend-blue moneyMinder-backend-green`) 되살리고 다시 배포한다.

## 터널 방식 (포트를 열 수 없는 서버)

`.env` 에 `DEPLOY_MODE=tunnel` 을 두면 nginx 가 80 · 443 을 잡지 않고, Cloudflare Tunnel 연결 프로그램이 바깥 주소를 nginx 로 이어 준다. 인증서가 필요 없다.

| `.env` | 무엇 |
|---|---|
| `DEPLOY_MODE=tunnel` | 터널 방식 |
| `TUNNEL_TOKEN` | Cloudflare 대시보드에서 만든 터널의 토큰. 터널의 공개 호스트 `api.<도메인>` 은 `http://nginx:80` 으로 보낸다 |
| `BLUE_PORT` `GREEN_PORT` | 8080 · 8081 이 차 있는 서버에서 다른 번호로 (서버 안에서만 보인다) |

배포해도 터널은 켜지지 않는다. **터널을 켠 서버가 트래픽을 받는 서버다.**

## 내 컴퓨터에서 다루기 — `ops.sh`

GitHub 이 SSH 로 못 들어가는 서버는 시크릿 `SERVER_HOST` 를 비워 둔다. 그러면 Actions 는 이미지만 올리고, 배포는 여기서 한다. 서버 이름은 `~/.ssh/config` 의 이름이다.

```sh
./ops.sh env <서버> <env 파일>       # 처음 한 번
./ops.sh env-backup <서버> <파일>    # 백업용, 처음 한 번
./ops.sh deploy <서버>               # 파일 올리고 배포
./ops.sh tunnel-up <서버>            # 트래픽 받기 시작
./ops.sh status <서버>
```

서버 계정이 `docker` 를 sudo 없이 쓸 수 있어야 한다(docker 그룹). 비밀번호를 묻는 sudo 로는 돌지 않는다.

## 서버 바꾸기

앱은 `https://api.<도메인>` 만 안다. 그 주소는 터널에 묶여 있고 터널은 서버를 가리지 않으므로, **앱을 다시 내지 않고** 서버를 바꾼다.

준비(한 번): 새 서버에 Docker 가 있고 `./ops.sh env <새 서버> <파일>` 로 `.env` 를 올려 둔다. `TUNNEL_TOKEN` 은 예전 서버와 같은 값.

```sh
OPS_PUBLIC_URL=https://api.<도메인> ./ops.sh switch <지금 서버> <새 서버>
```

| 단계 | 하는 일 | 서비스 |
|---|---|---|
| 1 · 2 | 두 서버 확인, 새 서버의 DB 를 띄움 | 예전 서버가 받는 중 |
| 3 | 예전 서버의 앱을 멈춤 | **멈춤 시작** — 앱은 기기에 저장 |
| 4 | DB 를 덤프해 새 서버에 넣고 표 수를 맞춰 봄 | 멈춤 |
| 5 | 새 서버의 앱을 띄우고 health 확인 | 멈춤 |
| 6 | 예전 서버의 터널을 내리고 새 서버의 터널을 켬 | **새 서버가 받기 시작** |
| 7 | 바깥 주소로 health 확인 | 정상 |

- 어느 단계든 실패하면 멈추고 되돌리는 명령을 알려 준다. 예전 서버의 데이터는 건드리지 않는다.
- 덤프 사본이 내 컴퓨터 `~/.moneyminder-switch/` 에 남는다(권한 600). 확인이 끝나면 지운다.
- 되돌리기: `./ops.sh rollback <예전 서버> <새 서버>` — 전환 뒤 새 서버에만 쌓인 기록은 예전 서버에 없다.
- 예전 서버 비우기: `./ops.sh wipe <예전 서버> --confirm-delete` — 컨테이너 · 볼륨 · `.env` · 백업 cron 을 지운다.

예전 서버에 들어갈 수 없게 됐을 때는 `switch` 를 쓸 수 없다. 새 서버에 배포한 뒤 `./restore.sh` 로 저장소의 최신 백업을 넣고 `tunnel-up` 을 한다(백업 이후의 기록은 없다).
