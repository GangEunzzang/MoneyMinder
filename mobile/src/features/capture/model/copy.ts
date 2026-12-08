export type CaptureCopy = { title: string; tagline: string };

/** 알림을 읽지 못하는 빌드(iOS · 웹)는 붙여넣기만 있다. 없는 기능을 말하지 않는다. */
export function captureCopy(readsNotifications: boolean): CaptureCopy {
  return readsNotifications
    ? { title: '결제 알림 자동기록', tagline: '결제 알림을 자동으로 기록해요' }
    : { title: '결제 문자 기록', tagline: '붙여넣기 한 번으로 기록해요' };
}
