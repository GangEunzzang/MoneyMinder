# 머니마인더 앱

React Native · Expo 57 · Expo Router · TypeScript

## 실행

```bash
npm ci
npx expo run:ios      # iOS 시뮬레이터 (Xcode 필요)
npx expo run:android  # Android 에뮬레이터
```

- Expo Go 로는 열리지 않는다. 네이티브 모듈이 있어 개발 빌드가 필요하다
- `ios/` · `android/` 는 커밋하지 않는다. 실행할 때 `app.json` 으로 새로 만든다

| 환경 변수 | 뜻 |
|---|---|
| `EXPO_PUBLIC_API_URL` | 서버 주소. 기본 `http://localhost:8080`, 출시 빌드는 https 만 허용 |
| `EXPO_PUBLIC_DEMO=1` | 서버 없이 도는 웹 데모 |

## 검사

```bash
npx tsc --noEmit
npx expo lint
npx jest
```

## 구조

`app → features → entities → shared` 한 방향. 자세한 내용은 [ARCHITECTURE.md](ARCHITECTURE.md)

## 출시

`master` → `app-release` PR 을 머지하면 GitHub Actions 가 iOS 빌드 · TestFlight 제출 · 태그까지 한다
