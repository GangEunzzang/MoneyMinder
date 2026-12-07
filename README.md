# MoneyMinder

무지출 미션으로 지출 습관을 바꾸는 가계부 앱. 결제 알림으로 지출을 자동 기록하고, 예산 · 리포트 · 투자 첫걸음까지 한 앱에서 본다.

### [▶ 브라우저에서 바로 써 보기](https://gangeunzzang.github.io/MoneyMinder/prototype/)

캡처가 아니라 실제 앱이다. 같은 코드를 웹으로 내보내 서버 없이 브라우저에만 저장되게 돌린다. 오늘 기준 3개월치 데모 가계부가 들어 있고, 지출을 기록하면 홈 예산 · 내역 · 무지출 미션이 바로 바뀐다. master 에 머지될 때마다 GitHub Actions 가 다시 빌드해 올린다. 푸시 알림 · 공유 · iOS 단축어처럼 폰 기능이 필요한 동작은 웹에서 되지 않는다.

<table>
  <tr>
    <td align="center"><img src="docs/app/home.jpg" width="180" alt="홈"><br>홈</td>
    <td align="center"><img src="docs/app/history.jpg" width="180" alt="내역"><br>내역</td>
    <td align="center"><img src="docs/app/add.jpg" width="180" alt="기록하기"><br>기록하기</td>
    <td align="center"><img src="docs/app/mission.jpg" width="180" alt="미션"><br>미션</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/app/stats.jpg" width="180" alt="리포트"><br>리포트</td>
    <td align="center"><img src="docs/app/invest.jpg" width="180" alt="투자"><br>투자</td>
    <td align="center"><img src="docs/app/capture-shortcut.jpg" width="180" alt="결제 알림 자동기록"><br>결제 알림 자동기록</td>
    <td align="center"><img src="docs/app/missions-celebrate.jpg" width="180" alt="미션 성공"><br>미션 성공</td>
  </tr>
</table>

- - -
## 기능

- **무지출 미션** — 연속 무지출(스트릭), 주 목표, 무지출 캘린더 · 저금통 · 배지. 카페 다이어트 · 배달 줄이기 · 예산 지키기 같은 미션을 골라 시작한다.
- **기록** — 금액 키패드 한 화면에서 카테고리 · 결제수단을 고른다. 결제 문자를 붙여넣거나 iOS 단축어로 결제 알림을 받아 자동으로 남긴다.
- **내역** — 월 요약, 주 단위 날짜 줄, 검색 · 필터 · 달력.
- **예산 · 리포트** — 월 예산과 카테고리 예산, 오늘 쓸 수 있는 돈, 지난달 같은 기간 비교, 지출 추이, 월 결산.
- **고정 지출** — 구독 · 통신비를 결제일에 자동 기록하고 미리 알린다.
- **투자 첫걸음** — 매달 남는 돈에서 시작해 비상금 → 절세 계좌 → 지수 투자 순서로 안내. 절세 계좌 비교, 정부 지원 상품, 연말정산 환급 계산.
- **서버 동기화** — 기기에 먼저 저장하고 서버로 올린다. 서버에 닿지 않아도 기기 데이터로 화면이 그려진다.

- - -
## 기술 스택

### 앱
* React Native 0.86 · Expo 57 · Expo Router
* TypeScript · Zustand · Zod
* Reanimated
* Jest

### 백엔드
* Spring Boot 3.3 · Java 17
* JPA · QueryDSL
* Spring Security · OAuth2 · JWT
* MySQL · Flyway
* Redis
* Actuator · Prometheus

### 인프라
* Oracle Cloud ARM 서버 한 대 (Terraform)
* Docker Compose — nginx · 백엔드 blue/green · MySQL · Redis
* Cloudflare Tunnel
* GitHub Actions (테스트 · 배포)
* DB 매일 서버 밖 백업

- - -
<details>
<summary>이전 버전 — 웹 (2024)</summary>

Vue.js 3 웹과 AWS(EC2 · RDS · ElastiCache · S3 · CloudFront)로 운영하던 첫 버전.

### 서버 아키텍처
![system_architecture.png](docs%2Fsystem_architecture.png)

### 배포 과정
![CICD.drawio.png](docs%2FCICD.drawio.png)

### 화면
1. OAuth2 로그인
![login.png](docs%2Flogin.png)

2. 대시보드
![dashboard.png](docs%2Fdashboard.png)

3. 거래내역
![transaction.png](docs%2Ftransaction.png)

4. 예산
![budget.png](frontend%2Fsrc%2Fassets%2Fbudget.png)

</details>
