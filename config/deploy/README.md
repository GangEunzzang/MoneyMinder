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
| `GOOGLE_OAUTH2_CLIENT_ID` `GOOGLE_OAUTH2_CLIENT_SECRET` `NAVER_OAUTH2_CLIENT_ID` `NAVER_OAUTH2_CLIENT_SECRET` | 소셜 로그인 |
| `MAIL_USER_NAME` `MAIL_PASSWORD` `SLACK_WEBHOOK_URL` | (선택) 메일 · 배포 알림 |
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
