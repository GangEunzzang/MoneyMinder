import { SEED_CATEGORIES } from '@/entities/category/model';
import { toDateKey } from '@/shared/lib/format';

import { type Fault, Person, Phone, until } from '../phone';
import { type Credential, savedOn } from '../server';
import { eraseOnScreen, expectRows, fillIn, lastMonth, newPhone, openPage, undo, write } from './helpers';

type View = {
  records: string[];
  autos: string[];
  methods: string[];
  recurrings: string[];
  missions: string[];
  categories: string[];
  budget: number | null;
  foodBudget: number | null;
};

const FOOD_CODE = 'DC006';
const seedLabels = new Set(SEED_CATEGORIES.map((c) => c.label));
const today = () => toDateKey(new Date());
const isWrite = (method: string, path: string) => method !== 'GET' && !path.startsWith('/api/v1/users/');

function recordLine(r: { merchant: string | null; amount: number; needsReview: boolean }, method = '-', category = '기본') {
  return [r.merchant, r.amount, method, category, ...(r.needsReview ? ['확인 필요'] : [])].join('|');
}

function onPhone(phone: Phone): View {
  const { category, ledger, mission, recurring } = phone.app;
  const { budget, categoryBudgets } = ledger.useLedger.getState();
  const custom = category.useCategoryStore.getState().categories.filter((c) => !seedLabels.has(c.label));

  return {
    records: phone.records
      .filter((t) => t.source !== 'recurring')
      .map((t) =>
        recordLine(
          t,
          phone.methods.find((m) => m.id === t.paymentMethodId)?.name,
          custom.find((c) => c.id === t.categoryId)?.label,
        ),
      )
      .sort(),
    autos: phone.records.filter((t) => t.source === 'recurring').map((t) => t.merchant).sort(),
    methods: phone.methods.map((m) => `${m.name}|${m.captureAlias ?? ''}`).sort(),
    recurrings: recurring.useRecurring
      .getState()
      .items.map((r) => `${r.name}|${r.amount}|${r.autoRecord ? '자동' : '수동'}`)
      .sort(),
    missions: mission.useMissions.getState().active.map((m) => `${m.id}|${m.target}`).sort(),
    categories: custom.map((c) => c.label).sort(),
    budget,
    foodBudget: categoryBudgets.food ?? null,
  };
}

async function onServer(account: Credential): Promise<View> {
  const saved = await savedOn(account);
  const methods = saved.methods as ((typeof saved.methods)[number] & { captureAlias: string | null })[];
  const recurrings = saved.recurrings as ((typeof saved.recurrings)[number] & { autoRecord: boolean })[];
  const missions = saved.missions as ((typeof saved.missions)[number] & { target: number })[];

  return {
    records: saved.records
      .map((r) =>
        recordLine(
          r,
          methods.find((m) => m.paymentMethodId === r.paymentMethodId)?.name,
          saved.categories.find((c) => c.categoryCode === r.categoryCode)?.categoryName,
        ),
      )
      .sort(),
    autos: saved.autoRecords.map((r) => r.merchant ?? '').sort(),
    methods: methods.map((m) => `${m.name}|${m.captureAlias ?? ''}`).sort(),
    recurrings: recurrings.map((r) => `${r.name}|${r.amount}|${r.autoRecord ? '자동' : '수동'}`).sort(),
    missions: missions.filter((m) => m.status === 'ACTIVE').map((m) => `${m.missionCode}|${m.target}`).sort(),
    categories: saved.categories.map((c) => c.categoryName).sort(),
    budget: saved.budgets.find((b) => b.categoryCode == null)?.amount ?? null,
    foodBudget: saved.budgets.find((b) => b.categoryCode === FOOD_CODE)?.amount ?? null,
  };
}

const methodId = (phone: Phone, name: string) => phone.methods.find((m) => m.name === name)!.id;
const recordId = (phone: Phone, merchant: string) => phone.records.find((t) => t.merchant === merchant)!.id;
const categoryId = (phone: Phone, label: string) =>
  phone.app.category.useCategoryStore.getState().categories.find((c) => c.label === label)!.id;

const ledger = (phone: Phone) => phone.app.ledger.useLedger.getState();
const methods = (phone: Phone) => phone.app.method.usePaymentMethods.getState();
const recurring = (phone: Phone) => phone.app.recurring.useRecurring.getState();
const missions = (phone: Phone) => phone.app.mission.useMissions.getState();
const categories = (phone: Phone) => phone.app.category.useCategoryStore.getState();

const addRecord = (phone: Phone, merchant: string, amount = 8000, extra: { memo?: string } = {}) =>
  ledger(phone).add({ type: 'expense', categoryId: 'food', paymentMethodId: null, date: today(), merchant, amount, ...extra });
const addMethod = (phone: Phone, name: string) =>
  methods(phone).add({ id: `local-${name}`, name, kind: 'card', color: 'violet', billingDay: null, captureAlias: null });
const addCategory = (phone: Phone, label: string) =>
  categories(phone).add({ label, icon: 'film', tint: 'violet', tintSoft: 'violetSoft' });
const addRecurring = (phone: Phone, name: string, autoRecord: boolean, paymentMethodId: string | null = null) =>
  recurring(phone).add({
    id: `local-${name}`,
    name,
    amount: 500_000,
    cycleDay: 1,
    categoryId: 'living',
    paymentMethodId,
    autoRecord,
    remindBeforeDays: 3,
    lastRecordedMonth: null,
  });
const startMission = (phone: Phone, id: 'cafe-diet' | 'delivery-cut', target: number) =>
  missions(phone).start({ id, target, period: 'week', startedOn: today() });

/** 이미 쓰고 있던 폰. 고치고 지울 것이 종류마다 하나씩 서버에 올라가 있다. */
async function usedPhone<T extends Phone>(phone: T): Promise<T> {
  await phone.open();
  if (!phone.connected) throw new Error(`준비 실패: ${JSON.stringify(phone.requests)}`);
  addCategory(phone, '취미');
  addMethod(phone, '우리카드');
  await phone.quiet();

  const { add } = ledger(phone);
  const paymentMethodId = methodId(phone, '우리카드');
  add({ type: 'expense', amount: 30_000, merchant: '학원', categoryId: categoryId(phone, '취미'), paymentMethodId, date: today() });
  add({
    type: 'expense',
    amount: 5000,
    merchant: '편의점',
    categoryId: 'food',
    paymentMethodId: null,
    date: today(),
    source: 'shortcut',
    captureKey: `key-${Math.random()}`,
    needsReview: true,
  });
  addRecurring(phone, '월세', false, paymentMethodId);
  startMission(phone, 'cafe-diet', 5);
  await phone.quiet();

  return phone;
}

/** 서버에 한 번도 닿지 못한 채 쓴 폰. */
async function phoneUsedOffline(): Promise<Phone> {
  const phone = new Phone();
  phone.network = 'off';
  await phone.open();
  addCategory(phone, '취미');
  addMethod(phone, '우리카드');
  addRecord(phone, '점심');
  ledger(phone).add({
    type: 'expense',
    amount: 30_000,
    merchant: '학원',
    categoryId: categoryId(phone, '취미'),
    paymentMethodId: methodId(phone, '우리카드'),
    date: today(),
  });
  addRecurring(phone, '월세', true, methodId(phone, '우리카드'));
  startMission(phone, 'cafe-diet', 5);
  ledger(phone).setBudget(900_000);
  ledger(phone).setCategoryBudget('food', 300_000);
  await phone.quiet();

  return phone;
}

/** 서버는 처리했지만 답이 늦는 폰. release 하지 않고 close 하면 답을 못 받고 꺼진 것이다. */
class SlowPhone extends Phone {
  hold: (method: string, path: string) => boolean = () => false;
  private waiting: { key: string; go: () => void }[] = [];

  override async request(method: string, path: string, init?: RequestInit): Promise<Response> {
    const held = this.hold(method, path);
    const reply = await super.request(method, path, init);
    if (held) await new Promise<void>((go) => this.waiting.push({ key: `${method} ${path}`, go }));

    return reply;
  }

  async held(key: string): Promise<void> {
    await until(() => this.waiting.some((w) => w.key === key), `${key} 의 답을 붙잡기`);
  }

  async release(key?: string): Promise<void> {
    if (!key) this.hold = () => false;
    for (const w of this.waiting) if (!key || w.key === key) w.go();
    this.waiting = this.waiting.filter((w) => key != null && w.key !== key);
    await this.quiet();
  }
}

async function expectSame(phone: Phone, want: Partial<View> = {}, account = phone.guest()!): Promise<void> {
  const [screen, server] = [onPhone(phone), await onServer(account)];

  expect(screen).toMatchObject(want);
  expect(server).toMatchObject(want);
  expect(screen).toEqual(server);
}

async function loggedIn(phone = new Phone()): Promise<{ phone: Phone; account: Credential }> {
  const person = new Person();
  if (!phone.disk.size) await usedPhone(phone);
  await phone.login(person);

  return { phone, account: person.account! };
}

type Change = {
  what: string;
  act: (phone: Phone) => void;
  look: keyof View;
  /** 되기 전 모습에서 바라는 모습을 만든다. */
  want: (before: string[]) => string[] | number;
  adds?: boolean;
};

const without = (word: string) => (rows: string[]) => rows.filter((r) => !r.startsWith(word));
const replaced = (word: string, next: string) => (rows: string[]) => [...without(word)(rows), next].sort();
const plus = (next: string) => (rows: string[]) => [...rows, next].sort();

const CHANGES: Change[] = [
  { what: '기록 추가', act: (p) => void addRecord(p, '점심'), look: 'records', want: plus('점심|8000|-|기본'), adds: true },
  {
    what: '기록 수정',
    act: (p) => ledger(p).update(recordId(p, '학원'), { amount: 45_000 }),
    look: 'records',
    want: replaced('학원', '학원|45000|우리카드|취미'),
  },
  { what: '기록 삭제', act: (p) => ledger(p).remove(recordId(p, '학원')), look: 'records', want: without('학원') },
  {
    what: '확인 완료',
    act: (p) => ledger(p).markReviewed(recordId(p, '편의점')),
    look: 'records',
    want: replaced('편의점', '편의점|5000|-|기본'),
  },
];

const on = (fault: Fault, hits: (method: string, path: string) => boolean) => (method: string, path: string) =>
  hits(method, path) ? fault : null;

/** 그 일을 하는 동안만 서버가 망가졌다가 돌아온 폰을 껐다 켠다. 폰과 서버가 모두 바라는 모습이어야 한다. */
async function survives(what: string, faults: NonNullable<Fault>[]): Promise<void> {
  const { act, look, want, adds } = CHANGES.find((c) => c.what === what)!;

  await Promise.all(
    faults.map(async (fault) => {
      const phone = await usedPhone(new Phone());
      const before = onPhone(phone)[look];
      const after = want(Array.isArray(before) ? before : []);

      phone.network = on(fault, isWrite);
      act(phone);
      await phone.quiet();
      phone.network = 'on';
      await phone.open();

      // 서버가 403 · 404 로 거절한 수정 · 삭제는 되돌아가도 된다. 화면과 서버가 갈리는 것만 막는다.
      const mayRevert = !adds && (fault === 403 || fault === 404);
      expect(mayRevert ? [before, after] : [after]).toContainEqual(onPhone(phone)[look]);
      await expectSame(phone);
    }),
  );
}

/** 첫 올리기에서 그 요청의 첫 번째만 망가뜨린다. */
async function firstUploadWith(fault: Fault, key: string): Promise<{ phone: Phone; want: Partial<View> }> {
  const phone = await phoneUsedOffline();
  const { autos: _, ...want } = onPhone(phone);
  let done = false;
  phone.network = (method, path) => {
    if (done || `${method} ${path}` !== key) return null;
    done = true;

    return fault;
  };
  await phone.open();
  phone.network = 'on';
  await phone.open();
  expect(done).toBe(true);

  return { phone, want };
}

/** 답이 오기 전에 이어서 손댄다. 답이 온 뒤에도, 껐다 켠 뒤에도 마지막 모습이어야 한다. */
async function beforeReply(key: string, act: (phone: SlowPhone) => void, then: (phone: SlowPhone) => void, want: Partial<View>) {
  const phone = await usedPhone(new SlowPhone());
  phone.hold = (method, path) => `${method} ${path}` === key;
  act(phone);
  await phone.held(key);
  then(phone);
  await phone.release();
  expect(onPhone(phone)).toMatchObject(want);
  await phone.open();
  await expectSame(phone, want);
}

/** 서버가 낡은 목록을 이미 내보낸 뒤, 그 답이 폰에 닿기 전에 손댄다. */
async function duringSync(key: string, act: (phone: SlowPhone) => void, want: Partial<View>) {
  const phone = await usedPhone(new SlowPhone());
  phone.hold = (method, path) => `${method} ${path}` === key;
  const opening = phone.open();
  await phone.held(key);
  act(phone);
  await phone.quiet();
  await phone.release();
  await opening;
  await expectSame(phone, want);
}

const RECORDS = '/api/v1/account-books';
const LOGIN = '/api/v1/users/login';
const HOBBY_RECORD = '학원|30000|우리카드|취미';
const TO_REVIEW = '편의점|5000|-|기본|확인 필요';

/** 액세스 토큰이 끝난 서버. renew 로 새 토큰을 받을 때까지 모두 401 이다. */
function expired(phone: Phone, renew: string): void {
  let over = true;
  phone.network = (_, path) => {
    if (path === renew) over = false;

    return over ? 401 : null;
  };
}

describe('끊긴 채 적고 고치고 지운 기록', () => {
  const FAULT_NAME = { drop: '끊김', lostReply: '응답 유실' };
  const RECOVERED: { what: string; faults: NonNullable<Fault>[] }[] = [
    { what: '기록 추가', faults: ['drop', 500, 404, 403] },
    { what: '기록 수정', faults: ['lostReply', 404, 403] },
    { what: '기록 삭제', faults: ['drop', 'lostReply', 500, 404, 403] },
    { what: '확인 완료', faults: ['lostReply', 404, 403] },
  ];

  it.each(
    RECOVERED.map((c) => ({ ...c, how: c.faults.map((f) => (typeof f === 'number' ? f : FAULT_NAME[f])).join(' · ') })),
  )('$what: $how 뒤에 껐다 켜도 폰과 서버가 같다', ({ what, faults }) => survives(what, faults));

  it.failing('기록을 추가하다 응답을 잃어도 두 건이 되지 않는다 (#313)', () => survives('기록 추가', ['lostReply']));
  it.failing('연결이 끊긴 사이 고친 기록은 껐다 켜도 고친 값이다 (#312)', () => survives('기록 수정', ['drop', 500]));
  it.failing('연결이 끊긴 사이 확인을 끝낸 기록은 다시 확인 필요로 돌아가지 않는다 (#312)', () => survives('확인 완료', ['drop', 500]));

  it.failing('연결이 끊긴 사이 만든 카테고리와 결제수단으로 적은 기록은 그 분류와 결제수단을 지킨다 (#312)', async () => {
    const phone = await usedPhone(new Phone());
    phone.network = 'off';
    addCategory(phone, '반려동물');
    addMethod(phone, '하나카드');
    ledger(phone).add({
      type: 'expense',
      amount: 12_000,
      merchant: '동물병원',
      categoryId: categoryId(phone, '반려동물'),
      paymentMethodId: methodId(phone, '하나카드'),
      date: today(),
    });
    await phone.quiet();
    phone.network = 'on';
    await phone.open();

    await expectSame(phone, { records: ['동물병원|12000|하나카드|반려동물', TO_REVIEW, HOBBY_RECORD].sort() });
  });

  it.failing('첫 올리기에서 기록 하나만 거절돼도 그 기록은 사라지지 않는다 (#312)', async () => {
    const { phone, want } = await firstUploadWith(500, `POST ${RECORDS}`);

    await expectSame(phone, want);
  });

  it.failing('첫 올리기에서 카테고리나 결제수단이 거절돼도 기록은 분류와 결제수단을 지킨다 (#312)', async () => {
    for (const path of ['/api/v1/categories', '/api/v1/payment-methods']) {
      const { phone, want } = await firstUploadWith(500, `POST ${path}`);
      await expectSame(phone, want);
    }
  });

  it.each([RECORDS])(
    '맞추는 도중 %s 만 못 받아도 폰의 것은 그대로고 다음에 켜면 맞는다',
    async (path) => {
      await Promise.all(
        (['drop', 500] as const).map(async (fault) => {
          const phone = await usedPhone(new Phone());
          phone.network = 'off';
          addRecord(phone, '점심');
          await phone.quiet();
          const want = onPhone(phone);

          phone.network = on(fault, (method, p) => method === 'GET' && p.startsWith(path));
          await phone.open();
          expect(phone.connected).toBe(false);
          expect(onPhone(phone)).toEqual(want);

          phone.network = 'on';
          await phone.open();
          await expectSame(phone, want);
        }),
      );
    },
  );

  it('올리지 못한 기록이 있으면 로그아웃을 막고, 연결이 돌아오면 올린 뒤 로그아웃된다', async () => {
    await Promise.all(
      (['drop', 500] as const).map(async (fault) => {
        const { phone, account } = await loggedIn();
        phone.network = on(fault, () => true);
        addRecord(phone, '점심');
        await phone.quiet();
        expect(await phone.logout()).toBe(1);
        expect(phone.merchants).toContain('점심');

        phone.network = 'on';
        expect(await phone.logout()).toBe(0);
        expect((await onServer(account)).records).toEqual([HOBBY_RECORD, '점심|8000|-|기본', TO_REVIEW].sort());
        expect(phone.records).toEqual([]);
      }),
    );
  });

  it.failing('오프라인으로 켠 폰도 연결이 돌아오면 다시 켜지 않고 로그아웃할 수 있다 (#312)', async () => {
    const { phone, account } = await loggedIn();
    phone.network = 'off';
    await phone.open();
    addRecord(phone, '점심');
    await phone.quiet();
    expect(await phone.logout()).toBe(1);

    phone.network = 'on';
    expect(await phone.logout()).toBe(0);
    expect((await onServer(account)).records).toContain('점심|8000|-|기본');
  });

  it('서버가 받지 않는 긴 메모를 적어도 기록이 서버에 남고 로그아웃할 수 있다', async () => {
    const { phone, account } = await loggedIn();
    addRecord(phone, '점심', 8000, { memo: '가'.repeat(300) });
    await phone.quiet();
    await phone.open();

    expect(await phone.logout()).toBe(0);
    expect((await onServer(account)).records).toContain('점심|8000|-|기본');
  });

  it.failing('연결이 끊긴 사이 고친 기록은 로그아웃할 때 올라가거나 로그아웃이 막힌다 (#312)', async () => {
    const { phone, account } = await loggedIn();
    phone.network = on('drop', isWrite);
    ledger(phone).update(recordId(phone, '학원'), { amount: 45_000 });
    await phone.quiet();
    phone.network = 'on';

    const left = await phone.logout();
    if (left === 0) expect((await onServer(account)).records).toContain('학원|45000|우리카드|취미');
  });

  it.failing('연결이 끊긴 사이 지운 기록은 로그아웃했다 들어와도 되살아나지 않는다 (#312)', async () => {
    const { phone, account } = await loggedIn();
    phone.network = on('drop', isWrite);
    ledger(phone).remove(recordId(phone, '학원'));
    await phone.quiet();
    phone.network = 'on';

    const left = await phone.logout();
    if (left === 0) expect((await onServer(account)).records).toEqual([TO_REVIEW]);
  });

  it.failing('게스트로 오래 켜 둬 토큰이 끝난 뒤 고친 기록도 서버에 남는다 (#312)', async () => {
    const phone = await usedPhone(new Phone());
    expired(phone, LOGIN);
    ledger(phone).update(recordId(phone, '학원'), { amount: 45_000 });
    await phone.quiet();
    await phone.open();

    await expectSame(phone, { records: ['학원|45000|우리카드|취미', TO_REVIEW].sort() });
  });

  it.failing('맞추는 도중 추가한 기록은 한 건으로 남는다 (#312)', () =>
    duringSync(`GET ${RECORDS}`, (p) => void addRecord(p, '점심'), { records: [HOBBY_RECORD, '점심|8000|-|기본', TO_REVIEW].sort() }));

  it('맞추는 도중 지운 기록은 되살아나지 않는다', () =>
    duringSync(`GET ${RECORDS}`, (p) => ledger(p).remove(recordId(p, '학원')), { records: [TO_REVIEW] }));

  it.failing('맞추는 도중 고친 기록은 화면에서 옛 값으로 돌아가지 않는다 (#312)', () =>
    duringSync(`GET ${RECORDS}`, (p) => ledger(p).update(recordId(p, '학원'), { amount: 45_000 }), {
      records: ['학원|45000|우리카드|취미', TO_REVIEW].sort(),
    }));

  it.failing('맞추는 도중 적은 기록의 답이 목록보다 늦게 와도 두 건이 되지 않는다 (#313)', async () => {
    const phone = await usedPhone(new SlowPhone());
    const auto = 'POST /api/v1/recurrings/auto-record';
    phone.hold = (method, path) => [auto, `POST ${RECORDS}`].includes(`${method} ${path}`);
    const opening = phone.open();
    await phone.held(auto);
    addRecord(phone, '점심');
    await phone.held(`POST ${RECORDS}`);
    await phone.release(auto);
    await phone.release();
    await opening;
    await phone.quiet();

    await expectSame(phone, { records: [HOBBY_RECORD, '점심|8000|-|기본', TO_REVIEW].sort() });
  });

  it.each<{ how: string; then: (phone: Phone) => void; rows: string[] }>([
    { how: '고치면 고친 값으로', then: (p) => ledger(p).update(recordId(p, '점심'), { amount: 9000 }), rows: ['점심|9000|-|기본'] },
    { how: '지우면 지워진 채로', then: (p) => ledger(p).remove(recordId(p, '점심')), rows: [] },
    {
      how: '고치고 지우면 지워진 채로',
      then: (p) => {
        ledger(p).update(recordId(p, '점심'), { amount: 9000 });
        ledger(p).remove(recordId(p, '점심'));
      },
      rows: [],
    },
  ])('기록을 추가하고 답이 오기 전에 $how 남는다', ({ then, rows }) =>
    beforeReply(`POST ${RECORDS}`, (p) => void addRecord(p, '점심'), then, { records: [HOBBY_RECORD, TO_REVIEW, ...rows].sort() }),
  );

  it.failing('추가하자마자 지운 기록은 추가의 응답을 잃어도 되살아나지 않는다 (#313)', async () => {
    const phone = await usedPhone(new Phone());
    phone.network = on('lostReply', isWrite);
    ledger(phone).remove(addRecord(phone, '점심'));
    await phone.quiet();
    phone.network = 'on';
    await phone.open();

    await expectSame(phone, { records: [HOBBY_RECORD, TO_REVIEW].sort() });
  });

  const closedBeforeReply = async (act: (phone: Phone) => void) => {
    const phone = await usedPhone(new SlowPhone());
    phone.hold = (method, path) => `${method} ${path}` === `POST ${RECORDS}`;
    act(phone);
    await phone.held(`POST ${RECORDS}`);
    phone.close();
    phone.hold = () => false;
    await phone.open();

    return phone;
  };

  it.failing('직접 적은 기록은 답이 오기 전에 앱이 꺼져도 한 건이다 (#313)', async () => {
    const phone = await closedBeforeReply((p) => void addRecord(p, '점심'));

    await expectSame(phone, { records: [HOBBY_RECORD, '점심|8000|-|기본', TO_REVIEW].sort() });
  });

  /** 진짜 화면을 열 수 있고 기록이 하나도 없는 폰. */
  const emptyPhone = () => newPhone(new SlowPhone());

  it('끊긴 채 적은 기록을 끊긴 채 고치면, 연결된 뒤 고친 값으로 한 건만 올라간다', async () => {
    const phone = await emptyPhone();
    phone.network = 'off';
    await write(phone, { amount: 4500, merchant: '점심' });
    const page = await openPage(phone, '/add', { id: recordId(phone, '점심') });
    await fillIn(page, { amount: 5000, memo: '김밥' });
    await page.press('수정하기');
    page.close();
    await phone.open();
    phone.network = 'on';
    await phone.open();
    await phone.open();

    await expectRows(phone, [`점심|5000|${today()}|김밥`]);
  });

  it('끊긴 채 적었다가 끊긴 채 지운 기록은 연결돼도 올라가지 않는다', async () => {
    const phone = await emptyPhone();
    phone.network = 'off';
    await write(phone, { amount: 4500, merchant: '점심' });
    await eraseOnScreen(phone, '점심');
    phone.network = 'on';
    await phone.open();

    await expectRows(phone, []);
  });

  it('끊긴 채 지웠다가 되돌린 기록은 앱을 껐다 켜고 연결돼도 한 건이다', async () => {
    const phone = await emptyPhone();
    await write(phone, { amount: 4500, merchant: '점심', memo: '김밥' });
    phone.network = 'off';
    await eraseOnScreen(phone, '점심');
    await undo(phone);
    await phone.open();
    phone.network = 'on';
    await phone.open();
    await phone.open();

    await expectRows(phone, [`점심|4500|${today()}|김밥`]);
  });

  it.failing('끊긴 채 고정지출 자동기록을 지웠다가 되돌리면 연결된 뒤에도 그 기록이 남아 있다 (#324)', async () => {
    const phone = await emptyPhone();
    addRecurring(phone, '월세', true);
    await phone.quiet();
    await phone.open();
    expect(phone.records.map((t) => t.merchant)).toEqual(['월세']);
    phone.network = 'off';
    await eraseOnScreen(phone, '월세');
    await undo(phone);
    phone.network = 'on';
    await phone.open();

    await expectRows(phone, [`월세|500000|${today().slice(0, 7)}-01|`]);
  });

  it('끊긴 채 적은 여러 건은 적은 순서와 날짜 그대로 올라간다', async () => {
    const phone = await emptyPhone();
    phone.network = 'off';
    for (const merchant of ['하나', '둘', '셋']) addRecord(phone, merchant);
    ledger(phone).add({ type: 'expense', amount: 1, categoryId: 'food', paymentMethodId: null, merchant: '지난달', date: `${lastMonth}-15` });
    await phone.open();
    phone.network = 'on';
    await phone.open();
    const order = ['지난달', '셋', '둘', '하나'];

    expect(phone.records.map((t) => t.merchant)).toEqual(order);
    expect((await savedOn(phone.guest()!)).records.map((r) => r.merchant)).toEqual(order);
    expect(phone.records[0].date).toBe(`${lastMonth}-15`);
  });

  it('밀린 세 건을 올리다 한 건만 거절돼도 그 건은 폰에 남고, 다음에 켤 때 마저 올라간다', async () => {
    const phone = await emptyPhone();
    await phone.record({ amount: 1, merchant: '먼저' });
    phone.network = 'off';
    for (const merchant of ['하나', '둘', '셋']) addRecord(phone, merchant);
    await phone.quiet();
    let posts = 0;
    phone.network = (method, path) => (method === 'POST' && path === RECORDS && ++posts === 2 ? 500 : null);
    await phone.open();
    expect(phone.merchants).toEqual(['둘', '먼저', '셋', '하나']);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(3);
    phone.network = 'on';
    await phone.open();

    await expectRows(phone, [`먼저|1|${today()}|`, ...['하나', '둘', '셋'].map((m) => `${m}|8000|${today()}|`)]);
  });

  it.failing('방금 적은 기록을 고치는 화면에 있는 동안 저장 답이 와도, 고친 값 한 건만 남는다 (#324)', async () => {
    const phone = await emptyPhone();
    phone.hold = (method, path) => `${method} ${path}` === `POST ${RECORDS}`;
    addRecord(phone, '점심');
    await phone.held(`POST ${RECORDS}`);
    const page = await openPage(phone, '/add', { id: recordId(phone, '점심') });
    await fillIn(page, { amount: 5000 });
    await phone.release();
    await page.press(page.can('수정하기') ? '수정하기' : '저장하기');
    page.close();

    await expectRows(phone, [`점심|5000|${today()}|`]);
  });

  it.failing('방금 적은 기록의 상세를 보는 동안 저장 답이 와도 「삭제된 거래예요」로 바뀌지 않는다 (#324)', async () => {
    const phone = await emptyPhone();
    phone.hold = (method, path) => `${method} ${path}` === `POST ${RECORDS}`;
    addRecord(phone, '점심');
    await phone.held(`POST ${RECORDS}`);
    const page = await openPage(phone, `/transaction/${recordId(phone, '점심')}`);
    expect(page.texts).toContain('점심');
    await phone.release();
    const { texts } = page;
    page.close();

    expect(texts).not.toContain('삭제된 거래예요');
  });

  it.failing('저장 답이 늦는 사이 바로 로그아웃해도 계정에 두 건이 되지 않는다 (#313)', async () => {
    const phone = await emptyPhone();
    const person = new Person();
    await phone.login(person);
    let first = true;
    phone.hold = (method, path) => {
      if (`${method} ${path}` !== `POST ${RECORDS}` || !first) return false;
      first = false;

      return true;
    };
    addRecord(phone, '점심');
    await phone.held(`POST ${RECORDS}`);
    const leaving = phone.logout();
    await until(() => phone.records.length === 0, '로그아웃');
    await phone.release();
    expect(await leaving).toBe(0);

    expect((await savedOn(person.account!)).records.map((r) => r.merchant)).toEqual(['점심']);
  });
});
