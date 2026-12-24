import http from 'node:http';

export const SERVER = process.env.SCENARIO_API_URL ?? 'http://127.0.0.1:18090';

export type Answer = { status: number; text: string };
export type Credential = { email: string; password: string };

export function send(method: string, path: string, body?: string | null, token?: string | null): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const request = http.request(
      `${SERVER}${path}`,
      {
        method,
        agent: false,
        headers: {
          'Content-Type': 'application/json',
          ...(body ? { 'Content-Length': Buffer.byteLength(body) } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      (response) => {
        const chunks: Buffer[] = [];

        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => resolve({ status: response.statusCode ?? 0, text: Buffer.concat(chunks).toString() }));
      },
    );

    request.on('error', reject);
    request.end(body ?? undefined);
  });
}

export async function call<T = unknown>(
  method: string,
  path: string,
  body?: unknown,
  token?: string | null,
): Promise<{ status: number; data: T }> {
  const answer = await send(method, path, body == null ? null : JSON.stringify(body), token);

  return { status: answer.status, data: answer.text ? (JSON.parse(answer.text) as { data: T }).data : (undefined as T) };
}

export type Tokens = { accessToken: string; refreshToken: string };

export async function signInTo(account: Credential): Promise<Tokens | null> {
  const { status, data } = await call<Tokens>('POST', '/api/v1/users/login', account);

  return status === 200 ? data : null;
}

let serial = 0;

export async function newAccount(): Promise<Credential> {
  serial += 1;

  const account = {
    email: `person-${process.pid}-${Date.now().toString(36)}-${serial}@scenario.test`,
    password: `Scenario-${Math.random().toString(36).slice(2)}1!`,
  };
  const { status } = await call('POST', '/api/v1/users/signup', { ...account, name: '시나리오' });
  if (status !== 200) throw new Error(`시나리오 계정을 만들지 못했다 (${status})`);

  return account;
}

export type SavedRecord = {
  accountId: number;
  amount: number;
  merchant: string | null;
  memo: string | null;
  transactionDate: string;
  paymentMethodId: number | null;
  categoryCode: string;
  categoryType: 'INCOME' | 'EXPENSE' | 'ETC';
  needsReview: boolean;
  source: string;
};

/** 앱을 거치지 않고 서버에 실제로 남은 것을 본다. */
export async function savedOn(account: Credential) {
  const tokens = await signInTo(account);
  if (!tokens) throw new Error('서버에 그 계정이 없다');

  const read = async <T>(path: string) => (await call<T>('GET', path, undefined, tokens.accessToken)).data;
  const now = new Date();
  const records: SavedRecord[] = [];

  for (let cursor = ''; ; ) {
    const page = await read<SavedRecord[]>(`/api/v1/account-books${cursor}`);
    records.push(...page);
    if (page.length < 20) break;
    cursor = `?cursorId=${page[page.length - 1].accountId}`;
  }

  return {
    /** 사용자가 적은 것. 고정 지출 자동기록은 autoRecords 에 있다. */
    records: records.filter((r) => r.source !== 'RECURRING'),
    autoRecords: records.filter((r) => r.source === 'RECURRING'),
    methods: await read<{ paymentMethodId: number; name: string }[]>('/api/v1/payment-methods'),
    recurrings: await read<{ recurringId: number; name: string; amount: number; paymentMethodId: number | null }[]>(
      '/api/v1/recurrings',
    ),
    missions: await read<{ missionId: number; missionCode: string; status: string }[]>('/api/v1/missions'),
    budgets: await read<{ budgetId: number; categoryCode: string | null; amount: number }[]>(
      `/api/v1/budgets?year=${now.getFullYear()}&month=${now.getMonth() + 1}`,
    ),
    categories: (
      await read<{ categoryId: number; categoryName: string; categoryCode: string; isCustom: boolean }[]>(
        '/api/v1/categories',
      )
    ).filter((c) => c.isCustom),
  };
}
