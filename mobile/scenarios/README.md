# 가상 폰 시나리오

앱의 실제 저장 · 동기화 · 로그인 코드를 화면 없이 켜서 로컬 서버(MySQL · Redis 포함)에 붙인다. 계정이 바뀌거나, 예전 데이터가 남거나, 연결이 끊기는 폰을 만들어 본다. 화면 여정은 Threadline 기능지도(`threadline/map.json`)가 맡는다.

```bash
cd mobile
scenarios/run.sh                 # 전부
scenarios/run.sh scenarios/ledger/          # 도메인 하나
scenarios/run.sh scenarios/ledger/offline   # 관점 하나
scenarios/run.sh scenarios/account/ -t 로그아웃
scenarios/run.sh down            # 서버 끄기
SCENARIO_ID=1 scenarios/run.sh … # 다른 워크트리와 함께 돌릴 때 (서버 · DB 를 따로 켠다)
```

Docker 가 필요하다. 처음 한 번은 서버를 빌드하느라 1분쯤 걸린다. 운영 서버에는 닿지 않는다.

파일은 `<도메인>/<관점>.scenario.ts` 로 나눈다. 관점은 normal(기본 흐름) · edge(값 · 날짜 경계) · account(계정 전환 · 남은 데이터) · offline(끊김 · 거절) · devices(여러 기기 · 동시) · permission(권한 · 잘못된 요청)이고, 그 도메인에 해당하는 것만 둔다.

- `Phone` — 폰 한 대. `open()` 켜기 · 다시 켜기, `reinstall()` 지웠다 깔기, `network` 끊기 · 응답 잃기 · 거절
- `Person` — 소셜 계정의 주인. 같은 사람으로 여러 폰에 로그인할 수 있다
- `savedOn(계정)` — 앱을 거치지 않고 서버에 실제로 남은 것

소셜 로그인 창과 제공자 확인만 흉내 낸다. 회원 연결은 서버 규칙을 따라 했으니 진짜 제공자 로그인은 TestFlight 에서 본다.

알려진 문제는 바라는 동작을 `it.failing` 으로 적고 이슈 번호를 붙인다. 고치면 그 시나리오가 실패로 바뀌어 `it` 로 돌리라고 알려 준다.

## 기능지도에 올리기

시나리오는 기능지도에 도메인마다 「가상 시나리오 · …」 영역으로 있다. 더하거나 이름을 바꾸면 지도를 다시 만든다.

```bash
scenarios/run.sh --json --outputFile=/tmp/scenarios.json
node scenarios/update-map.mjs /tmp/scenarios.json
```
