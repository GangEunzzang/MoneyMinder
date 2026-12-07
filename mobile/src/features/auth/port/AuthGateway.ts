export type Provider = 'kakao' | 'naver' | 'google';

export type Tokens = { accessToken: string; refreshToken: string };

/** LINKED: 기기 계정이 소셜 계정이 됐다. ACCOUNT_EXISTS: 그 소셜 계정에 이미 회원이 있어 붙이지 않았다. */
export type LinkOutcome = 'NONE' | 'LINKED' | 'ACCOUNT_EXISTS';

export type StartOptions = { provider: Provider; challenge: string; returnUrl: string; linkTicket?: string };

export interface AuthGateway {
  startUrl(options: StartOptions): string;
  exchange(code: string, verifier: string): Promise<Tokens & { link: LinkOutcome }>;
  reissue(refreshToken: string): Promise<Tokens>;
  logout(accessToken: string, refreshToken: string): Promise<void>;
  /** 기기 계정으로 로그인해 연결 티켓을 받는다. 서버에 그 계정이 없으면 null. */
  linkTicket(device: DeviceCredential): Promise<string | null>;
  withdraw(accessToken: string): Promise<void>;
  withdrawDevice(device: DeviceCredential): Promise<void>;
}

export type DeviceCredential = { email: string; password: string };

export type BrowserResult = { type: 'returned'; url: string } | { type: 'dismissed' };

/** 앱 안 웹뷰가 아니라 시스템 브라우저다. 제공자가 웹뷰 로그인을 막는다. */
export interface AuthBrowser {
  open(url: string, returnUrl: string): Promise<BrowserResult>;
}

export type StoredSession = { refreshToken: string; provider: Provider };

export interface SessionVault {
  load(): Promise<StoredSession | null>;
  save(session: StoredSession): Promise<void>;
  clear(): Promise<void>;
}

export interface Pkce {
  verifier(): Promise<string>;
  challenge(verifier: string): Promise<string>;
}

export interface DeviceAccountBook {
  stored(): Promise<DeviceCredential | null>;
  forget(): Promise<void>;
}
