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
  /** 게스트 계정으로 로그인해 연결 티켓을 받는다. 서버에 그 계정이 없으면 null. */
  linkTicket(guest: GuestCredential): Promise<string | null>;
  withdraw(accessToken: string): Promise<void>;
  withdrawGuest(guest: GuestCredential): Promise<void>;
  /** 그 계정에 쌓인 거래 수. 기기 기록과 부딪히는지 가릴 때만 센다. */
  recordCount(accessToken: string): Promise<number>;
}

export type GuestCredential =
  | { kind: 'guest'; guestId: string; secret: string }
  | { kind: 'legacy'; email: string; password: string };

export type BrowserResult = { type: 'returned'; url: string } | { type: 'dismissed' };

/** 앱 안 웹뷰가 아니라 시스템 브라우저다. 제공자가 웹뷰 로그인을 막는다. */
export interface AuthBrowser {
  open(url: string, returnUrl: string): Promise<BrowserResult>;
}

/** refreshToken 이 null 이면 제 손으로 로그아웃한 기기다. 게스트로 내려가지 않게 제공자만 남겨 둔다. */
export type StoredSession = { refreshToken: string | null; provider: Provider };

export interface SessionVault {
  load(): Promise<StoredSession | null>;
  save(session: StoredSession): Promise<void>;
  clear(): Promise<void>;
}

export interface Pkce {
  verifier(): Promise<string>;
  challenge(verifier: string): Promise<string>;
}

export interface GuestBook {
  stored(): Promise<GuestCredential | null>;
  forget(): Promise<void>;
}
