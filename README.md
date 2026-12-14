# MoneyMinder

무지출 미션 가계부 · iOS · Android

### [▶ 웹 데모](https://gangeunzzang.github.io/MoneyMinder/prototype/)

- 실제 앱 웹 빌드 (서버 없음, 브라우저 저장)
- 오늘 기준 3개월치 데모 데이터
- master 머지 시 GitHub Actions 자동 배포
- 웹 미지원: 푸시 알림 · 공유 · iOS 단축어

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

| 기능 | 내용 |
|---|---|
| 무지출 미션 | 연속 일수 · 주 목표 · 캘린더 · 저금통 · 배지, 카페 다이어트 · 배달 줄이기 · 예산 지키기 |
| 기록 | 금액 키패드 한 화면, 결제 문자 붙여넣기 · iOS 단축어 자동 기록 |
| 내역 | 월 요약 · 주 단위 날짜 줄 · 검색 · 필터 · 달력 |
| 예산 · 리포트 | 월 · 카테고리 예산, 오늘 쓸 수 있는 돈, 지난달 비교, 지출 추이, 월 결산 |
| 고정 지출 | 결제일 자동 기록 · 결제 전 알림 |
| 투자 첫걸음 | 비상금 · 절세 계좌 · 지수 투자 순서 안내, 절세 계좌 비교, 정부 지원 상품, 연말정산 환급 계산 |
| 서버 동기화 | 기기 우선 저장, 서버 장애 시 기기 데이터로 동작 |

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
* Docker Compose (nginx · 백엔드 blue/green · MySQL · Redis)
* Cloudflare Tunnel
* GitHub Actions (테스트 · 배포)
* DB 매일 서버 밖 백업

- - -
## 로컬 실행

백엔드 (local 프로필 기본, H2 메모리 · 내장 Redis, 외부 서비스 없음)
```bash
cd backend && ./gradlew bootRun
```
- 6379 를 이미 다른 Redis 가 쓰면 `./gradlew bootRun --args='--spring.data.redis.port=16379'`
- H2 메모리라 끄면 데이터가 사라진다

- - -
<details>
<summary>이전 버전 (웹, 2024)</summary>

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
