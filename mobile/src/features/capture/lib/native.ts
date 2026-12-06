import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

export type CapturedNotification = {
  packageName: string;
  title: string;
  text: string;
  /** 알림이 뜬 시각(ms). */
  postedAt: number;
  /** Android 가 내용을 가리고 넘긴 알림. 제목과 본문은 시스템 문구다. */
  redacted: boolean;
};

type NativeCapture = {
  isAccessGranted(): boolean;
  openAccessSettings(): void;
  setEnabled(on: boolean): void;
  setAllowedPackages(packages: string[]): void;
  /** 쌓인 알림을 꺼내고 비운다. */
  drainQueue(): CapturedNotification[];
  addListener(event: 'onCaptured', listener: () => void): { remove(): void };
};

/** Android 빌드에만 있다. iOS 와 Expo Go 에서는 null 이다. */
const native = Platform.OS === 'android' ? requireOptionalNativeModule<NativeCapture>('PaymentCapture') : null;

export const notificationCapture = {
  /** 이 빌드가 알림을 읽을 수 있는가. */
  supported: native != null,
  isAccessGranted: () => native?.isAccessGranted() ?? false,
  openAccessSettings: () => native?.openAccessSettings(),
  setEnabled: (on: boolean) => native?.setEnabled(on),
  setAllowedPackages: (packages: readonly string[]) => native?.setAllowedPackages([...packages]),
  drain: () => native?.drainQueue() ?? [],
  onCaptured: (listener: () => void) => native?.addListener('onCaptured', listener) ?? { remove: () => undefined },
};
