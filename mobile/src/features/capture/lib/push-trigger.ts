import { Platform } from 'react-native';

/** 「알림」 트리거는 iOS 27 단축어부터 있다. */
export const PUSH_TRIGGER = Platform.OS === 'ios' && Number.parseInt(String(Platform.Version), 10) >= 27;
