export type Provider = 'kakao' | 'naver' | 'google' | 'apple';

/** 시스템 브라우저로 서버 OAuth 를 도는 제공자. Apple 은 iOS 네이티브 창으로 받는다. */
export type BrowserProvider = Exclude<Provider, 'apple'>;

export type Tokens = { accessToken: string; refreshToken: string };

/** 서버가 돌려보내는 주소의 link 값. LINKED: 기기 계정이 소셜 계정이 됐다. ACCOUNT_EXISTS: 그 소셜 계정에 이미 회원이 있어 붙이지 않았다. */
export type LinkOutcome = 'NONE' | 'LINKED' | 'ACCOUNT_EXISTS';

export type StartOptions = { provider: BrowserProvider; challenge: string; returnUrl: string; linkTicket?: string };

export interface AuthGateway {
  startUrl(options: StartOptions): string;
  exchange(code: string, verifier: string): Promise<Tokens>;
  apple(request: AppleLoginRequest): Promise<AppleAnswer>;
  reissue(refreshToken: string): Promise<Tokens>;
  logout(accessToken: string, refreshToken: string): Promise<void>;
  /** 게스트 계정으로 로그인해 연결 티켓을 받는다. 서버에 그 계정이 없으면 만들고 받는다. */
  linkTicket(guest: GuestCredential): Promise<string | null>;
  withdraw(accessToken: string): Promise<void>;
  withdrawGuest(guest: GuestCredential): Promise<void>;
  /** 게스트가 들어가 있던 공유 그룹을 로그인한 계정으로 옮긴다. */
  moveGroups(guest: GuestCredential, accessToken: string): Promise<void>;
  /** 게스트 계정에 적어 둔 자산 수. */
  guestAssetCount(guest: GuestCredential): Promise<number>;
  /** 그 계정에 쌓인 거래 수. 기기 기록과 부딪히는지 가릴 때만 센다. */
  recordCount(accessToken: string): Promise<number>;
}

export type GuestCredential = { email: string; password: string };

export type AppleLoginRequest = {
  identityToken: string;
  authorizationCode: string | null;
  /** Apple 에는 이 값의 SHA-256 을 넘겼다. 서버가 토큰의 nonce 와 맞춰 본다. */
  nonce: string;
  fullName: string | null;
  linkTicket?: string;
};

/** link 는 다른 제공자의 복귀 주소에 붙는 값과 같다(linked · existing). */
export type AppleAnswer =
  | { kind: 'tokens'; tokens: Tokens; link: string | null }
  /** 서버가 받지 않았다. reason 은 사용자에게 할 말을 고르는 열쇠다. */
  | { kind: 'refused'; reason: string };

export type AppleCredential = { identityToken: string; authorizationCode: string | null; fullName: string | null };

/** iOS 의 Sign in with Apple 창. 사용자가 닫으면 null. */
export interface AppleAuthenticator {
  available(): Promise<boolean>;
  signIn(hashedNonce: string): Promise<AppleCredential | null>;
}

export interface Nonce {
  raw(): Promise<string>;
  hash(raw: string): Promise<string>;
}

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

/** 이 폰의 기록이 누구 것인지. */
export interface RecordBook {
  /** 화면에 있는 기록 수. */
  count(): number;
  /** 어느 계정에도 아직 못 올린 기록 수. */
  unsentCount(): number;
  belongsTo(accessToken: string): boolean;
  /** 기록을 다음에 들어가는 계정으로 가져간다. */
  carry(): void;
  /** 이 토큰의 계정이 주인이 된다. 다른 사람이면 앞사람 것을 비운다. 토큰을 싣기 전에 부른다. */
  claim(accessToken: string): void;
}

export interface GuestBook {
  stored(): Promise<GuestCredential | null>;
  forget(): Promise<void>;
}
