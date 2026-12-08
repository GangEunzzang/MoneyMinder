import { Redirect } from "expo-router";

/** 지출 추이는 리포트 막대로 합쳤다. 예전 링크(홈 · 알림)가 여기로 와도 리포트를 연다. */
export default function StatsTrend() {
  return <Redirect href="/stats" />;
}
