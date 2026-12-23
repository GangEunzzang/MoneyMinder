import { SEED_CATEGORIES } from '@/entities/category/model';
import { toDateKey } from '@/shared/lib/format';

import { type Fault, Person, Phone, until } from '../phone';
import { call, type Credential, savedOn, signInTo } from '../server';
import { goals, ledger, missions, MISSIONS, phoneWith, plainPhone, streaks, write } from './helpers';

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

async function marksOn(account: Credential): Promise<{ kind: string; key: string }[]> {
  const { accessToken } = (await signInTo(account))!;

  return (await call<{ kind: string; key: string }[]>('GET', '/api/v1/mission-marks', undefined, accessToken)).data;
}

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
const categoryId = (phone: Phone, label: string) =>
  phone.app.category.useCategoryStore.getState().categories.find((c) => c.label === label)!.id;

const methods = (phone: Phone) => phone.app.method.usePaymentMethods.getState();
const recurring = (phone: Phone) => phone.app.recurring.useRecurring.getState();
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

type Change = { act: (phone: Phone) => void; want: string[]; adds?: boolean };

const START: Change = { act: (p) => startMission(p, 'delivery-cut', 2), want: ['cafe-diet|5', 'delivery-cut|2', 'no-spend|4'], adds: true };
const UPDATE: Change = { act: (p) => missions(p).update('cafe-diet', { target: 3 }), want: ['cafe-diet|3', 'no-spend|4'] };
const STOP: Change = { act: (p) => missions(p).stop('cafe-diet'), want: ['no-spend|4'] };

const on = (fault: Fault, hits: (method: string, path: string) => boolean) => (method: string, path: string) =>
  hits(method, path) ? fault : null;

/** 그 일을 하는 동안만 서버가 망가졌다가 돌아온 폰을 껐다 켠다. 폰과 서버가 모두 바라는 모습이어야 한다. */
async function survives({ act, want, adds }: Change, faults: NonNullable<Fault>[]): Promise<void> {
  await Promise.all(
    faults.map(async (fault) => {
      const phone = await usedPhone(new Phone());
      const before = onPhone(phone).missions;

      phone.network = on(fault, isWrite);
      act(phone);
      await phone.quiet();
      phone.network = 'on';
      await phone.open();

      // 서버가 403 · 404 로 거절한 수정 · 삭제는 되돌아가도 된다. 화면과 서버가 갈리는 것만 막는다.
      const mayRevert = !adds && (fault === 403 || fault === 404);
      expect(mayRevert ? [before, want] : [want]).toContainEqual(onPhone(phone).missions);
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

describe('미션과 끊긴 연결', () => {
  it('미션 시작: 응답 유실 뒤에 껐다 켜도 폰과 서버가 같다', () => survives(START, ['lostReply']));
  it('미션 수정: 응답 유실 · 404 · 403 뒤에 껐다 켜도 폰과 서버가 같다', () => survives(UPDATE, ['lostReply', 404, 403]));
  it('미션 중단: 응답 유실 · 404 · 403 뒤에 껐다 켜도 폰과 서버가 같다', () => survives(STOP, ['lostReply', 404, 403]));

  it('연결이 끊긴 사이 시작한 미션은 사라지지 않는다 (#312)', () => survives(START, ['drop', 500, 404, 403]));
  it('연결이 끊긴 사이 고친 미션은 껐다 켜도 고친 값이다 (#312)', () => survives(UPDATE, ['drop', 500]));
  it('연결이 끊긴 사이 중단한 미션은 되살아나지 않는다 (#312)', () => survives(STOP, ['drop', 500]));

  it('맞추는 도중 /api/v1/missions 만 못 받아도 폰의 것은 그대로고 다음에 켜면 맞는다', async () => {
    await Promise.all(
      (['drop', 500] as const).map(async (fault) => {
        const phone = await usedPhone(new Phone());
        phone.network = 'off';
        addRecord(phone, '점심');
        await phone.quiet();
        const want = onPhone(phone);

        phone.network = on(fault, (method, p) => method === 'GET' && p.startsWith(MISSIONS));
        await phone.open();
        expect(phone.connected).toBe(false);
        expect(onPhone(phone)).toEqual(want);

        phone.network = 'on';
        await phone.open();
        await expectSame(phone, want);
      }),
    );
  });

  it('첫 올리기에서 미션 시작의 응답을 잃어도 나중에 로그아웃할 수 있다 (#312)', async () => {
    const { phone } = await firstUploadWith('lostReply', 'POST /api/v1/missions');
    await phone.login(new Person());
    await phone.open();

    expect(await phone.logout()).toBe(0);
  });

  it('시작한 미션을 답이 오기 전에 고치면 고친 목표로 남는다 (#312)', () =>
    beforeReply('POST /api/v1/missions', (p) => startMission(p, 'delivery-cut', 2), (p) => missions(p).update('delivery-cut', { target: 4 }), {
      missions: ['cafe-diet|5', 'delivery-cut|4', 'no-spend|4'],
    }));

  it('시작한 미션을 답이 오기 전에 중단하면 되살아나지 않는다 (#312)', () =>
    beforeReply('POST /api/v1/missions', (p) => startMission(p, 'delivery-cut', 2), (p) => missions(p).stop('delivery-cut'), {
      missions: ['cafe-diet|5', 'no-spend|4'],
    }));

  it('연결이 끊긴 채 확인한 오늘과 뒤늦게 적은 지출은 다시 이어진 뒤에도 연속 일수에 그대로 반영된다', async () => {
    const phone = await phoneWith('2026-03-02');
    phone.network = 'off';
    await phone.open();
    missions(phone).confirmDay('2026-03-11');
    await write(phone, '2026-03-07');
    const want = { streak: 4, longest: 4, week: 3, month: 8 };
    expect(streaks(phone, '2026-03-11')).toEqual(want);

    phone.network = 'on';
    await phone.open();
    expect(streaks(phone, '2026-03-11')).toEqual(want);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(2);
    expect((await marksOn(phone.guest()!)).map((m) => m.key)).toEqual(['2026-03-11']);
  });

  it('확인 · 축하의 응답을 잃거나 서버가 잠시 죽어도 한 번씩만 남고 로그아웃할 수 있다 (#320)', async () => {
    await Promise.all(
      (['lostReply', 'drop', 500] as const).map(async (fault) => {
        const phone = await phoneWith();
        await phone.login(new Person());
        phone.network = on(fault, isWrite);
        missions(phone).confirmDay('2026-03-11');
        missions(phone).celebrate('cafe-diet', '2026-03-02');
        await phone.quiet();
        phone.network = 'on';
        await phone.open();

        expect(missions(phone)).toMatchObject({ confirmedDays: ['2026-03-11'], celebrated: ['cafe-diet:2026-03-02'] });
        expect(await phone.logout()).toBe(0);
      }),
    );
  });

  it('첫 연결 전에 시작했다 그만둔 미션은 서버에 올라가지 않고 하고 있는 미션만 바꾼 목표로 올라간다', async () => {
    const phone = plainPhone();
    phone.network = 'off';
    await phone.open();
    startMission(phone, 'cafe-diet', 5);
    startMission(phone, 'delivery-cut', 2);
    missions(phone).update('cafe-diet', { target: 3 });
    missions(phone).stop('delivery-cut');
    phone.network = 'on';
    await phone.open();
    await phone.open();

    expect(goals(phone)).toEqual({ 'no-spend': '4/forever', 'cafe-diet': '3/week' });
    expect((await onServer(phone.guest()!)).missions).toEqual(['cafe-diet|3', 'no-spend|4']);
  });

  it('첫 연결 전에 시작한 미션은 며칠 뒤 이어져도 시작한 날이 바뀌지 않는다 (#319)', async () => {
    const started = new Date();
    started.setDate(started.getDate() - 10);
    const phone = plainPhone();
    phone.network = 'off';
    await phone.open();
    missions(phone).start({ id: 'cafe-diet', target: 5, period: 'week', startedOn: toDateKey(started) });
    phone.network = 'on';
    await phone.open();
    await phone.open();

    expect(missions(phone).active.find((m) => m.id === 'cafe-diet')?.startedOn).toBe(toDateKey(started));
  });
});
