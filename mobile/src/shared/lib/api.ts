/**
 * 백엔드 호출. 앱은 로컬 저장으로도 완결되므로, 서버가 없거나 죽어 있어도
 * 화면이 깨지지 않게 실패는 호출한 쪽이 삼킬 수 있는 형태로 던진다.
 */

import { DEMO_USER_ID, demoAnswer } from './demoServer';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080';

/** 서버 없이 도는 웹 데모 빌드. 요청은 보내지 않는다. 예시가 있는 조회만 답하고 나머지는 오프라인처럼 실패한다. */
export const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** 서버가 정한 사유 번호. */
    readonly code: number | null = null,
  ) {
    super(message);
  }
}

let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

type ApiEnvelope<T> = { code: number; message: string; data: T };

/** 응답 없는 서버를 기다리다 화면이 멈추지 않게 끊는다. */
export const REQUEST_TIMEOUT_MS = 10_000;

/** 액세스 토큰이 만료됐거나(expired) 아직 없을 때(missing) 새 토큰을 구해 온다. 못 구하면 null. */
type SessionRefresher = (why: 'expired' | 'missing') => Promise<string | null>;

let refresher: SessionRefresher | null = null;

export function setSessionRefresher(next: SessionRefresher | null): void {
  refresher = next;
}

/**
 * token 을 주면 그 토큰으로만 보낸다 — 기기 계정처럼 지금 세션이 아닌 계정으로 부를 때다.
 * 그런 호출은 401 이어도 세션을 갱신하지 않는다.
 */
type RequestOptions = { token?: string | null };

async function send<T>(path: string, init: RequestInit, token: string | null): Promise<T> {
  if (DEMO) {
    const answer = demoAnswer(init.method ?? 'GET', path);
    if (answer === undefined) throw new Error('데모에서는 서버에 연결하지 않아요');

    return answer as T;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) ?? {}),
  };

  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });
    const text = await response.text();
    const body = text ? (JSON.parse(text) as ApiEnvelope<T>) : ({} as ApiEnvelope<T>);

    if (!response.ok) throw new ApiError(response.status, body.message ?? response.statusText, body.code ?? null);

    return body.data;
  } catch (error) {
    if (controller.signal.aborted) throw new Error('서버가 응답하지 않아요');

    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function request<T>(path: string, init: RequestInit = {}, options?: RequestOptions): Promise<T> {
  if (options) return send<T>(path, init, options.token ?? null);

  const sentWith = accessToken;

  try {
    return await send<T>(path, init, sentWith);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401 || !refresher) throw error;

    // 다른 요청이 먼저 갱신해 뒀으면 그 토큰으로 간다
    const fresh = accessToken !== sentWith ? accessToken : await refresher(sentWith ? 'expired' : 'missing');
    if (!fresh) throw error;

    return send<T>(path, init, fresh);
  }
}

export type SocialProvider = 'kakao' | 'naver' | 'google';

export function authorizationUrl(provider: SocialProvider, params: Record<string, string>): string {
  const query = Object.entries(params)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return `${BASE_URL}/oauth2/authorization/${provider}?${query}`;
}

/* 서버 응답 모양 — 앱 모델과 다르므로 그대로 두고 어댑터에서 옮긴다. */

export type ServerCategory = {
  categoryId: number;
  categoryName: string;
  categoryCode: string;
  categoryType: 'INCOME' | 'EXPENSE' | 'ETC';
  description: string;
  icon: string | null;
  color: string | null;
  isCustom: boolean;
  clientKey?: string | null;
};

export type ServerTransaction = {
  accountId: number;
  amount: number;
  transactionDate: string;
  memo: string | null;
  paymentMethodId: number | null;
  merchant: string | null;
  autoRecorded: boolean;
  categoryCode: string;
  categoryName: string;
  categoryType: 'INCOME' | 'EXPENSE' | 'ETC';
  /** 아래 셋은 결제 알림 자동기록이 붙은 서버부터 온다. */
  source?: ServerRecordSource;
  occurredAt?: string | null;
  needsReview?: boolean;
  captureKey?: string | null;
};

export type ServerRecordSource = 'MANUAL' | 'RECURRING' | 'NOTIFICATION' | 'PASTE' | 'SHORTCUT';

export type ServerPaymentMethod = {
  paymentMethodId: number;
  name: string;
  kind: 'CARD' | 'CASH' | 'ACCOUNT';
  color: string | null;
  billingDay: number | null;
  sortOrder: number;
  captureAlias?: string | null;
  clientKey?: string | null;
};

export type ServerRecurring = {
  recurringId: number;
  name: string;
  amount: number;
  cycleDay: number;
  categoryCode: string;
  paymentMethodId: number | null;
  autoRecord: boolean;
  remindBeforeDays: number;
  nextBillingDate: string;
  daysUntilBilling: number;
  settledThisMonth: boolean;
  /** 아래 둘은 빠진 달을 채우는 서버부터 온다(YYYY-MM). */
  lastRecordedMonth?: string | null;
  recordFrom?: string | null;
};

export type ServerMission = {
  missionId: number;
  missionCode: string;
  target: number;
  period: 'WEEK' | 'MONTH' | 'FOREVER';
  startedOn: string;
  status: 'ACTIVE' | 'STOPPED';
  currentPeriodKey: string;
  goals: { changedOn: string; target: number; period: 'WEEK' | 'MONTH' | 'FOREVER' }[];
};

export type ServerMissionMark = { kind: 'CONFIRMED_DAY' | 'CELEBRATION' | 'BADGE'; key: string };

export type ServerBudget = {
  budgetId: number;
  year: number;
  month: number;
  amount: number;
  /** 없으면 그 달 전체 한도다. */
  categoryCode: string | null;
  categoryName: string | null;
};

export type TransactionInput = {
  amount: number;
  categoryCode: string;
  transactionDate: string;
  memo: string;
  merchant: string;
  paymentMethodId: number | null;
  /** RECURRING 은 고정지출 회차 열쇠가 있을 때만 받는다. */
  source?: ServerRecordSource;
  /** 같은 키로 다시 보내면 서버가 있는 행을 돌려준다. 지운 행의 키면 410 이다. */
  captureKey?: string;
  occurredAt?: string;
  needsReview?: boolean;
};

/** 승인 취소 알림. 키를 알면 키로, 모르면 금액과 날짜로 맞는 자동기록을 찾는다. */
export type CaptureCancelInput =
  | { captureKey: string }
  | { amount: number; transactionDate: string; merchant?: string; paymentMethodId?: number };

export type CategoryInput = {
  categoryName: string;
  categoryType: 'INCOME' | 'EXPENSE' | 'ETC';
  description: string;
  icon: string;
  color: string;
  /** 같은 키로 다시 만들면 서버가 있는 행을 돌려준다. 지운 행의 키면 410 이다. 수정에서는 보지 않는다. */
  clientKey?: string;
};

export type PaymentMethodInput = {
  name: string;
  kind: 'CARD' | 'CASH' | 'ACCOUNT';
  color: string | null;
  billingDay: number | null;
  captureAlias?: string | null;
  clientKey?: string;
};

/** 보낸 칸만 바뀐다. 결제일은 0, 결제 알림 이름은 빈 문자열을 보내야 끊긴다. */
export type PaymentMethodPatch = Partial<PaymentMethodInput>;

export type RecurringInput = {
  name: string;
  amount: number;
  cycleDay: number;
  categoryCode: string;
  paymentMethodId: number | null;
  autoRecord: boolean;
  remindBeforeDays: number;
  lastRecordedMonth?: string | null;
  recordFrom?: string | null;
};

/** 보낸 칸만 바뀐다. 결제수단은 0 을 보내야 끊긴다. */
export type RecurringPatch = Partial<RecurringInput>;

export type MissionInput = {
  missionCode: string;
  target: number;
  period: 'WEEK' | 'MONTH' | 'FOREVER';
  startedOn: string;
  goals: ServerMission['goals'];
};

export type ServerSurplus = {
  average: number;
  income: number;
  expense: number;
  enough: boolean;
  months: { year: number; month: number; income: number; expense: number; surplus: number }[];
};

export type ServerWorkType = 'EMPLOYEE' | 'SME' | 'SELF' | 'NONE';

export type ServerInvestProfile = {
  birthYear: number;
  annualSalary: number;
  workType: ServerWorkType;
  homeless: boolean;
  age: number;
};

export type InvestProfileInput = Omit<ServerInvestProfile, 'age'>;

export type ServerSavingsPlan = {
  emergencyMonths: number;
  emergencySaved: number;
  portfolioType: 'STABLE' | 'BALANCED' | 'GROWTH';
  pensionPaid: number;
  pensionYear: number;
  allocations: { productCode: string; label: string; amount: number }[];
};

export type ServerInvestProduct = {
  code: string;
  /** 묶음 코드. 서버에서 늘 수 있다. */
  group: string;
  name: string;
  icon: string;
  summary: string;
  riskGrade: '1' | '2' | '3' | '4' | '5' | '6' | 'NONE' | 'VARIES' | 'UNGRADED';
  lockText: string;
  detailType: 'GENERIC' | 'POLICY';
};

export type ServerInvestProductDetail = ServerInvestProduct & {
  facts: { label: string; value: string }[];
  goods: string[];
  cautions: string[];
  faqs: { question: string; answer: string }[];
  source: string;
  asOf: string;
  calcType: 'NONE' | 'ACCUMULATE' | 'REFUND';
  rangeLow: number | null;
  rangeHigh: number | null;
};

export type ServerPolicyVerdict = 'MET' | 'NOT_MET' | 'NEED_INPUT' | 'SELF_CHECK';

export type ServerPolicyEligibility = {
  code: string;
  name: string;
  monthlyLimit: number;
  months: number;
  recruiting: boolean;
  roundNote: string;
  asOf: string;
  source: string;
  profileEntered: boolean;
  conditions: { key: 'AGE' | 'INCOME' | 'HOUSEHOLD'; verdict: ServerPolicyVerdict }[];
  contributionType: 'GENERAL' | 'PREFERRED' | 'NONE' | 'INELIGIBLE' | 'UNKNOWN';
  contributionRate: number;
  generalRate: number;
  preferredRate: number;
  /** 아래 다섯은 기준 숫자를 내려 주는 서버부터 온다. */
  ageMin?: number;
  ageMax?: number;
  incomeMax?: number;
  generalIncomeMax?: number;
  preferredIncomeMax?: number;
};

export type ServerMarket = {
  rates: { code: string; label: string; value: number; asOf: string }[];
  quotes: {
    code: string;
    name: string;
    group: string;
    value: number;
    changePercent: number;
    asOf?: string;
    source?: string;
  }[];
  quotesAvailable: boolean;
};

/* 공유 그룹 · 자산. 화면이 서버에서 바로 읽는다(기기에 저장하지 않음). */

export type ServerShareRole = 'ADMIN' | 'MEMBER';

export type ServerMyShareGroup = {
  groupId: number;
  name: string;
  memberCount: number;
  myRole: ServerShareRole;
  /** 이번 달 예산이 없으면 null. 넘었으면 음수. */
  remainingBudget: number | null;
};

export type ServerShareMember = {
  userId: number;
  nickname: string;
  role: ServerShareRole;
  joinedAt: string;
  /** 로그인 없이 쓰는 기기 계정이다. */
  guest: boolean;
};

export type ServerLeavePreview = {
  sharedExpenseCount: number;
  sharedExpenseTotal: number;
  sharedAssetCount: number;
  autoShareCardCount: number;
  /** 빠지는 사람이 관리자이고 남는 멤버가 있을 때만 온다. */
  nextAdminName: string | null;
  groupWillBeDeleted: boolean;
};

export type ServerShareGroupSummary = {
  groupId: number;
  name: string;
  memberCount: number;
  myRole: ServerShareRole;
  members: ServerShareMember[];
};

export type ServerShareInvite = { inviteId: number; token: string; expiresAt: string };

export type ServerShareInvitePreview = {
  groupId: number;
  groupName: string;
  memberCount: number;
  alreadyMember: boolean;
  full: boolean;
  expiresAt: string;
  /** 링크를 만든 사람이 그룹을 떠났으면 null. */
  inviterName: string | null;
};

export type ServerCategoryType = 'INCOME' | 'EXPENSE' | 'ETC';

export type ServerGroupRecord = {
  accountId: number;
  amount: number;
  transactionDate: string;
  categoryCode: string;
  categoryName: string;
  categoryType: ServerCategoryType;
  /** 공유한 내역에만 온다. */
  defaultCategory?: boolean;
  merchant: string | null;
  sharerUserId: number;
  sharerName: string;
};

export type ServerBudgetStatus = {
  /** 예산이 없으면 amount · remaining · percentUsed 가 null. */
  amount: number | null;
  spent: number;
  remaining: number | null;
  percentUsed: number | null;
  daysLeft: number;
};

export type ServerGroupHome = {
  groupId: number;
  name: string;
  myRole: ServerShareRole;
  memberCount: number;
  members: { userId: number; nickname: string; role: ServerShareRole; guest: boolean }[];
  year: number;
  month: number;
  budget: ServerBudgetStatus;
  recentExpenses: ServerGroupRecord[];
  autoShareCards: { paymentMethodId: number; name: string; kind: string; color: string | null }[];
  sharedAssets: {
    assetId: number;
    name: string;
    amount: number;
    asOf: string;
    kind: ServerAssetKind;
    ownerUserId: number;
    ownerName: string;
  }[];
};

export type ServerGroupBudgetUsage = {
  groupId: number;
  year: number;
  month: number;
  myRole: ServerShareRole;
  budget: ServerBudgetStatus;
  expenseCount: number;
  sharedIncome: number;
  categories: { categoryCode: string; categoryName: string; amount: number; count: number; percent: number }[];
};

export type ServerRecordShare = {
  accountId: number;
  shared: boolean;
  groupId: number | null;
  groupName: string | null;
  state: 'SHARED' | 'OPTED_OUT' | null;
  via: 'RULE' | 'MANUAL' | null;
};

export type ServerAutoShareState = {
  paymentMethodId: number;
  enabled: boolean;
  groupId: number | null;
  groupName: string | null;
};

export type ServerAssetKind = 'BANK' | 'SAVINGS' | 'CASH';

export type ServerAsset = { assetId: number; name: string; amount: number; asOf: string; kind: ServerAssetKind };

export type AssetInput = { name: string; amount: number; asOf: string; kind: ServerAssetKind; clientKey?: string };

export type ServerAssetShareState = { groupId: number; groupName: string; shared: boolean };

/** 액세스 토큰의 sub 가 서버 사용자 id 다. 그룹 멤버 중 누가 나인지 여기로 안다. */
export function tokenUserId(token: string | null = accessToken): number | null {
  if (DEMO) return DEMO_USER_ID;

  const payload = token?.split('.')[1];
  if (!payload) return null;

  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const sub = Number((JSON.parse(json) as { sub?: unknown }).sub);

    return Number.isInteger(sub) && sub > 0 ? sub : null;
  } catch {
    return null;
  }
}

const PAGE_SIZE = 20;

export async function collectPages(
  fetchPage: (cursorId?: number) => Promise<ServerTransaction[]>,
): Promise<ServerTransaction[]> {
  const all: ServerTransaction[] = [];
  let cursorId: number | undefined;

  for (;;) {
    const page = await fetchPage(cursorId);
    all.push(...page);

    if (page.length < PAGE_SIZE) return all;

    cursorId = page[page.length - 1].accountId;
  }
}

export const api = {
  appVersion: {
    /** 로그인 전에 부른다. 응답 모양은 부르는 쪽이 확인한다. */
    check: (platform: string, version: string) =>
      request<unknown>(
        `/api/v1/app-versions/check?platform=${encodeURIComponent(platform)}&version=${encodeURIComponent(version)}`,
      ),
  },

  signup: (email: string, name: string, password: string) =>
    request<void>('/api/v1/users/signup', {
      method: 'POST',
      body: JSON.stringify({ email, name, password }),
    }, {}),

  login: (email: string, password: string) =>
    request<{ accessToken: string; refreshToken: string }>('/api/v1/users/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }, {}),

  logout: (refreshToken: string) =>
    request<void>('/api/v1/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    }),

  withdraw: () => request<void>('/api/v1/users/me', { method: 'DELETE' }),

  /** 토큰을 직접 받는다. 세션을 만들거나 끝내는 호출이라 지금 세션에 기대지 않는다. */
  auth: {
    /** 로그인 전에 부른다. 응답 모양은 부르는 쪽이 확인한다. */
    providers: () => request<unknown>('/api/v1/auth/providers', {}, {}),
    exchange: (code: string, codeVerifier: string) =>
      request<{ accessToken: string; refreshToken: string }>(
        '/api/v1/auth/exchange',
        { method: 'POST', body: JSON.stringify({ code, codeVerifier }) },
        {},
      ),
    apple: (body: {
      identityToken: string;
      authorizationCode: string | null;
      nonce: string;
      fullName: string | null;
      linkTicket?: string;
    }) =>
      request<{ accessToken: string; refreshToken: string; link: string | null }>(
        '/api/v1/auth/apple',
        { method: 'POST', body: JSON.stringify(body) },
        {},
      ),
    reissue: (refreshToken: string) =>
      request<{ accessToken: string; refreshToken: string }>(
        '/api/v1/auth/reissue',
        { method: 'POST', body: JSON.stringify({ refreshToken }) },
        {},
      ),
    logout: (token: string, refreshToken: string) =>
      request<void>(
        '/api/v1/auth/logout',
        { method: 'POST', body: JSON.stringify({ refreshToken }) },
        { token },
      ),
    recordCount: async (token: string) =>
      (
        await collectPages((cursorId) =>
          request<ServerTransaction[]>(
            cursorId == null ? '/api/v1/account-books' : `/api/v1/account-books?cursorId=${cursorId}`,
            {},
            { token },
          ),
        )
      ).length,
    assetCount: async (token: string) =>
      (await request<{ assets: ServerAsset[] }>('/api/v1/assets', {}, { token })).assets.length,
    linkTicket: (token: string) =>
      request<{ ticket: string }>('/api/v1/auth/link-ticket', { method: 'POST' }, { token }),
    withdraw: (token: string) => request<void>('/api/v1/users/me', { method: 'DELETE' }, { token }),
  },

  categories: {
    list: () => request<ServerCategory[]>('/api/v1/categories'),
    create: (input: CategoryInput) =>
      request<ServerCategory>('/api/v1/categories', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    update: (id: number, input: CategoryInput) =>
      request<ServerCategory>(`/api/v1/categories/${id}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    remove: (id: number) => request<void>(`/api/v1/categories/${id}`, { method: 'DELETE' }),
    /** 모양은 받는 쪽에서 검사한다. */
    keywords: () => request<unknown>('/api/v1/category-keywords'),
    keywordsVersion: () => request<unknown>('/api/v1/category-keywords/version'),
  },

  transactions: {
    /** 서버는 한 번에 20건씩, id 내림차순으로 준다. 다음 장은 마지막 id 를 커서로 넘겨 받는다. */
    list: (cursorId?: number) =>
      request<ServerTransaction[]>(
        cursorId == null ? '/api/v1/account-books' : `/api/v1/account-books?cursorId=${cursorId}`,
      ),
    /** 전부 받는다. 첫 장만 받아 기기 내역을 바꾸면 21번째부터가 사라진다. */
    listAll: () => collectPages((cursorId) => api.transactions.list(cursorId)),
    create: (input: TransactionInput) =>
      request<ServerTransaction>('/api/v1/account-books', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    update: (id: number, input: TransactionInput) =>
      request<ServerTransaction>(`/api/v1/account-books/${id}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    remove: (id: number) => request<void>(`/api/v1/account-books/${id}`, { method: 'DELETE' }),
    markReviewed: (id: number) =>
      request<ServerTransaction>(`/api/v1/account-books/${id}/reviewed`, { method: 'PUT' }),
    cancelCapture: (input: CaptureCancelInput) =>
      request<ServerTransaction>('/api/v1/account-books/captures/cancel', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
  },

  paymentMethods: {
    list: () => request<ServerPaymentMethod[]>('/api/v1/payment-methods'),
    create: (input: PaymentMethodInput) =>
      request<ServerPaymentMethod>('/api/v1/payment-methods', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    patch: (id: number, input: PaymentMethodPatch) =>
      request<ServerPaymentMethod>(`/api/v1/payment-methods/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
    remove: (id: number) => request<void>(`/api/v1/payment-methods/${id}`, { method: 'DELETE' }),
  },

  recurrings: {
    list: () => request<ServerRecurring[]>('/api/v1/recurrings'),
    create: (input: RecurringInput) =>
      request<ServerRecurring>('/api/v1/recurrings', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    patch: (id: number, input: RecurringPatch) =>
      request<ServerRecurring>(`/api/v1/recurrings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
    remove: (id: number) => request<void>(`/api/v1/recurrings/${id}`, { method: 'DELETE' }),
    runAutoRecord: () =>
      request<ServerRecurring[]>('/api/v1/recurrings/auto-record', {
        method: 'POST',
        body: JSON.stringify({ includeMissed: true }),
      }),
  },

  missions: {
    list: () => request<ServerMission[]>('/api/v1/missions'),
    start: (input: MissionInput) =>
      request<ServerMission>('/api/v1/missions', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    update: (id: number, target: number, period: MissionInput['period'], goals: ServerMission['goals']) =>
      request<ServerMission>(`/api/v1/missions/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ target, period, goals }),
      }),
    stop: (id: number) => request<void>(`/api/v1/missions/${id}`, { method: 'DELETE' }),
  },

  missionMarks: {
    list: () => request<ServerMissionMark[]>('/api/v1/mission-marks'),
    add: (mark: ServerMissionMark) =>
      request<void>('/api/v1/mission-marks', { method: 'POST', body: JSON.stringify(mark) }),
    remove: ({ kind, key }: ServerMissionMark) =>
      request<void>(`/api/v1/mission-marks?kind=${kind}&key=${encodeURIComponent(key)}`, { method: 'DELETE' }),
  },

  missionReminders: {
    find: () => request<{ remindHour: number } | null>('/api/v1/mission-reminders'),
    save: (remindHour: number) =>
      request<{ remindHour: number }>('/api/v1/mission-reminders', {
        method: 'PUT',
        body: JSON.stringify({ remindHour }),
      }),
  },

  deviceTokens: {
    register: (token: string, platform: 'IOS' | 'ANDROID') =>
      request<void>('/api/v1/device-tokens', {
        method: 'POST',
        body: JSON.stringify({ token, platform }),
      }),
    unregister: (token: string) =>
      request<void>(`/api/v1/device-tokens/${encodeURIComponent(token)}`, { method: 'DELETE' }),
  },

  budgets: {
    /** 모든 달. 이번 달에 정한 것이 없으면 앞 달에 정한 것을 이어 쓴다. */
    list: () => request<ServerBudget[]>('/api/v1/budgets'),
    create: (year: number, month: number, amount: number, categoryCode: string | null) =>
      request<ServerBudget>('/api/v1/budgets', {
        method: 'POST',
        body: JSON.stringify({ year: String(year), month: String(month), amount, categoryCode }),
      }),
    update: (id: number, amount: number) =>
      request<ServerBudget>(`/api/v1/budgets/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ amount }),
      }),
    remove: (id: number) => request<void>(`/api/v1/budgets/${id}`, { method: 'DELETE' }),
  },

  monthSummary: (year: number, month: number) =>
    request<{ monthTotalIncome: number; monthTotalExpense: number }>(
      `/api/v1/account-books/summaries/monthly?year=${year}&month=${month}`,
    ),

  users: {
    me: () => request<{ userId: number; nickname: string | null; guest: boolean }>('/api/v1/users/me'),
    changeNickname: (nickname: string) =>
      request<unknown>('/api/v1/users/me/nickname', {
        method: 'PUT',
        body: JSON.stringify({ nickname }),
      }),
  },

  sharing: {
    groups: () => request<ServerMyShareGroup[]>('/api/v1/share-groups'),
    /** requestKey 가 같으면 두 번 보내도 한 그룹이다. */
    create: (name: string, requestKey?: string) =>
      request<ServerShareGroupSummary>('/api/v1/share-groups', {
        method: 'POST',
        body: JSON.stringify({ name, requestKey }),
      }),
    /** 게스트가 받은 확인표를 새 계정의 토큰으로 낸다. */
    transfer: (ticket: string, token: string) =>
      request<void>('/api/v1/share-group-transfers', { method: 'POST', body: JSON.stringify({ ticket }) }, { token }),
    summary: (groupId: number) => request<ServerShareGroupSummary>(`/api/v1/share-groups/${groupId}`),
    members: (groupId: number) => request<ServerShareMember[]>(`/api/v1/share-groups/${groupId}/members`),
    leave: (groupId: number) =>
      request<void>(`/api/v1/share-groups/${groupId}/members/me`, { method: 'DELETE' }),
    kick: (groupId: number, userId: number) =>
      request<void>(`/api/v1/share-groups/${groupId}/members/${userId}`, { method: 'DELETE' }),
    leavePreview: (groupId: number, userId: number | 'me') =>
      request<ServerLeavePreview>(`/api/v1/share-groups/${groupId}/members/${userId}/leave-previews`),
    home: (groupId: number, year: number, month: number) =>
      request<ServerGroupHome>(`/api/v1/share-groups/${groupId}/home?year=${year}&month=${month}`),
    records: (groupId: number, year: number, month: number) =>
      request<ServerGroupRecord[]>(`/api/v1/share-groups/${groupId}/records?year=${year}&month=${month}`),
    budget: (groupId: number, ym: string) =>
      request<ServerGroupBudgetUsage>(`/api/v1/share-groups/${groupId}/budgets/${ym}`),
    setBudget: (groupId: number, ym: string, amount: number) =>
      request<unknown>(`/api/v1/share-groups/${groupId}/budgets/${ym}`, {
        method: 'PUT',
        body: JSON.stringify({ amount }),
      }),
    clearBudget: (groupId: number, ym: string) =>
      request<void>(`/api/v1/share-groups/${groupId}/budgets/${ym}`, { method: 'DELETE' }),
    invite: (groupId: number) =>
      request<ServerShareInvite>(`/api/v1/share-groups/${groupId}/invites`, { method: 'POST' }),
    revokeInvite: (groupId: number, inviteId: number) =>
      request<void>(`/api/v1/share-groups/${groupId}/invites/${inviteId}`, { method: 'DELETE' }),
    previewInvite: (token: string) =>
      request<ServerShareInvitePreview>('/api/v1/share-invites/previews', {
        method: 'POST',
        body: JSON.stringify({ token }),
      }),
    acceptInvite: (token: string) =>
      request<ServerShareGroupSummary>('/api/v1/share-invites/acceptances', {
        method: 'POST',
        body: JSON.stringify({ token }),
      }),
    recordShare: (accountId: number) => request<ServerRecordShare>(`/api/v1/account-books/${accountId}/share`),
    shareRecord: (accountId: number, groupId: number) =>
      request<ServerRecordShare>(`/api/v1/account-books/${accountId}/share`, {
        method: 'PUT',
        body: JSON.stringify({ groupId }),
      }),
    unshareRecord: (accountId: number) =>
      request<void>(`/api/v1/account-books/${accountId}/share`, { method: 'DELETE' }),
    autoShare: (paymentMethodId: number) =>
      request<ServerAutoShareState>(`/api/v1/payment-methods/${paymentMethodId}/auto-share`),
    autoSharePreview: (paymentMethodId: number, groupId: number) =>
      request<{ count: number; totalAmount: number }>(
        `/api/v1/payment-methods/${paymentMethodId}/auto-share/previews?groupId=${groupId}`,
      ),
    setAutoShare: (paymentMethodId: number, groupId: number, includeThisMonth: boolean) =>
      request<{ paymentMethodId: number; groupId: number; sharedThisMonth: number }>(
        `/api/v1/payment-methods/${paymentMethodId}/auto-share`,
        { method: 'PUT', body: JSON.stringify({ groupId, includeThisMonth }) },
      ),
    clearAutoShare: (paymentMethodId: number) =>
      request<void>(`/api/v1/payment-methods/${paymentMethodId}/auto-share`, { method: 'DELETE' }),
  },

  assets: {
    list: () => request<{ total: number; assets: ServerAsset[] }>('/api/v1/assets'),
    get: (assetId: number) => request<ServerAsset>(`/api/v1/assets/${assetId}`),
    create: (input: AssetInput) =>
      request<ServerAsset>('/api/v1/assets', { method: 'POST', body: JSON.stringify(input) }),
    update: (assetId: number, input: AssetInput) =>
      request<ServerAsset>(`/api/v1/assets/${assetId}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (assetId: number) => request<void>(`/api/v1/assets/${assetId}`, { method: 'DELETE' }),
    shares: (assetId: number) => request<ServerAssetShareState[]>(`/api/v1/assets/${assetId}/shares`),
    share: (assetId: number, groupId: number) =>
      request<ServerAssetShareState>(`/api/v1/assets/${assetId}/shares/${groupId}`, { method: 'PUT' }),
    unshare: (assetId: number, groupId: number) =>
      request<void>(`/api/v1/assets/${assetId}/shares/${groupId}`, { method: 'DELETE' }),
    sharedIds: () => request<{ assetId: number; groupIds: number[] }[]>('/api/v1/asset-shares'),
  },

  invest: {
    surplus: (months = 3) => request<ServerSurplus>(`/api/v1/surpluses?months=${months}`),
    profile: () => request<ServerInvestProfile | null>('/api/v1/invest-profiles'),
    /** 보낸 칸만 바꾼다. */
    patchProfile: (input: Partial<InvestProfileInput>) =>
      request<ServerInvestProfile>('/api/v1/invest-profiles', {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
    plan: () => request<ServerSavingsPlan>('/api/v1/savings-plans'),
    /** 보낸 칸만 바꾼다. */
    patchPlan: (input: Partial<ServerSavingsPlan>) =>
      request<ServerSavingsPlan>('/api/v1/savings-plans', {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
    products: () => request<ServerInvestProduct[]>('/api/v1/invest-products'),
    product: (code: string) =>
      request<ServerInvestProductDetail>(`/api/v1/invest-products/${encodeURIComponent(code)}`),
    policy: (code: string) =>
      request<ServerPolicyEligibility>(
        `/api/v1/policy-products/${encodeURIComponent(code)}/eligibility`,
      ),
    market: () => request<ServerMarket>('/api/v1/market-indicators'),
    /** 모양은 받는 쪽에서 검사한다. */
    content: () => request<unknown>('/api/v1/invest-contents'),
    contentVersion: () => request<unknown>('/api/v1/invest-contents/version'),
  },
};
