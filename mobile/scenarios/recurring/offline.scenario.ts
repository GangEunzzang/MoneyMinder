import { type Fault, Person, Phone } from '../phone';
import {
  addMethod,
  addRecurring,
  autosOf,
  beforeReply,
  type Change,
  change,
  expectSame,
  FAULT_NAME,
  forgetStamp,
  methodOf,
  on,
  once,
  onPhone,
  phoneWithTabs,
  plus,
  recurring,
  recurringOf,
  replaced,
  savedNamed,
  showTabs,
  survives,
  today,
  usedPhone,
  without,
} from './helpers';

const PATH = '/api/v1/recurrings';
const AUTO = `POST ${PATH}/auto-record`;
const add = (phone: Phone, name: string) => void addRecurring(phone, { name, amount: 500_000, cycleDay: 1, autoRecord: false });
const update = (phone: Phone, name: string, patch: Parameters<typeof change>[2]) =>
  recurring(phone).update(recurringOf(phone, name).id, patch);

const CHANGES = {
  '고정지출 추가': { act: (p) => add(p, '보험'), look: 'recurrings', want: plus('보험|500000|수동'), adds: true },
  '고정지출 수정': { act: (p) => update(p, '월세', { amount: 550_000 }), look: 'recurrings', want: replaced('월세', '월세|550000|수동') },
  '고정지출 삭제': { act: (p) => recurring(p).remove(recurringOf(p, '월세').id), look: 'recurrings', want: without('월세') },
  '고정지출 자동기록 켜기': { act: (p) => update(p, '월세', { autoRecord: true }), look: 'recurrings', want: replaced('월세', '월세|500000|자동') },
} satisfies Record<string, Change>;

const BEFORE = ['월세|500000|수동'];

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** 첫 수정 요청이 길에서 늦어져 다음 요청보다 나중에 서버에 닿는 폰. */
class LatePhone extends Phone {
  private late: Promise<unknown> | null = null;
  private passed: () => void = () => undefined;

  override async request(method: string, path: string, init?: RequestInit): Promise<Response> {
    if (method !== 'PATCH' && method !== 'PUT') {
      if (this.late) await this.late;

      return super.request(method, path, init);
    }
    if (!this.late) {
      // 앞 요청의 답을 기다렸다 보내는 앱에서는 다음 요청이 먼저 오지 않는다.
      this.late = Promise.race([new Promise<void>((go) => (this.passed = go)), pause(300)]);
      await this.late;

      return super.request(method, path, init);
    }
    const reply = await super.request(method, path, init);
    this.passed();

    return reply;
  }
}

describe('고정지출 · 끊김', () => {
  const RECOVERED: { what: keyof typeof CHANGES; faults: NonNullable<Fault>[] }[] = [
    { what: '고정지출 추가', faults: ['lostReply'] },
    { what: '고정지출 수정', faults: ['lostReply', 404, 403] },
    { what: '고정지출 삭제', faults: ['lostReply', 404, 403] },
    { what: '고정지출 자동기록 켜기', faults: ['lostReply', 404, 403] },
  ];

  it.each(RECOVERED.map((c) => ({ ...c, how: c.faults.map((f) => FAULT_NAME[f] ?? f).join(' · ') })))(
    '$what: $how 뒤에 껐다 켜도 폰과 서버가 같다',
    ({ what, faults }) => survives(CHANGES[what], faults),
  );

  it('연결이 끊긴 사이 추가한 고정지출은 사라지지 않는다 (#312)', () => survives(CHANGES['고정지출 추가'], ['drop', 500, 404, 403]));
  it('연결이 끊긴 사이 고친 고정지출은 껐다 켜도 고친 값이다 (#312)', () => survives(CHANGES['고정지출 수정'], ['drop', 500]));
  it('연결이 끊긴 사이 지운 고정지출은 되살아나지 않는다 (#312)', () => survives(CHANGES['고정지출 삭제'], ['drop', 500]));
  it('연결이 끊긴 사이 켠 자동기록은 꺼지지 않는다 (#312)', () => survives(CHANGES['고정지출 자동기록 켜기'], ['drop', 500]));

  it('추가한 고정지출을 답이 오기 전에 고치면 고친 금액으로 남는다 (#312)', () =>
    beforeReply(`POST ${PATH}`, (p) => add(p, '보험'), (p) => update(p, '보험', { amount: 70_000 }), {
      recurrings: [...BEFORE, '보험|70000|수동'].sort(),
    }));

  it('추가한 고정지출을 답이 오기 전에 지우면 되살아나지 않는다 (#312)', () =>
    beforeReply(`POST ${PATH}`, (p) => add(p, '보험'), (p) => recurring(p).remove(recurringOf(p, '보험').id), {
      recurrings: BEFORE,
    }));

  /** 한 번도 연결되지 않은 채 결제일이 지난 고정지출을 만든 폰. */
  async function neverConnected(): Promise<Phone> {
    const phone = phoneWithTabs();
    phone.network = 'off';
    await phone.open();
    const paymentMethodId = await addMethod(phone, { name: '우리카드' });
    await addRecurring(phone, { name: '월세', amount: 500_000, cycleDay: 1, paymentMethodId });

    return phone;
  }

  it('한 번도 연결되지 않은 폰이 대신 적은 자동기록은 연결되면 서버 것 한 건이 되고 결제수단을 지킨다', async () => {
    const phone = await neverConnected();
    for (let time = 0; time < 2; time += 1) {
      await phone.open();
      await showTabs(phone);
      expect(autosOf(phone, '월세')).toHaveLength(1);
    }
    phone.network = 'on';
    await phone.open();
    await showTabs(phone);
    await phone.open();

    expect(autosOf(phone, '월세').map((t) => t.paymentMethodId)).toEqual([methodOf(phone, '우리카드').id]);
    expect(await savedNamed(phone.guest()!, '월세')).toHaveLength(1);
  });

  it('첫 올리기에서 고정지출 하나만 거절돼도 그 고정지출은 사라지지 않는다 (#312)', async () => {
    const phone = await neverConnected();
    const { recurrings } = onPhone(phone);
    phone.network = once(500, `POST ${PATH}`);
    await phone.open();
    phone.network = 'on';
    await phone.open();

    await expectSame(phone, { recurrings });
  });

  it('첫 올리기에서 고정지출의 응답을 잃어도 다시 켜면 한 벌이고 자동기록도 한 건이다', async () => {
    const phone = await neverConnected();
    const { recurrings } = onPhone(phone);
    phone.network = once('lostReply', `POST ${PATH}`);
    await phone.open();
    phone.network = 'on';
    await phone.open();

    await expectSame(phone, { recurrings });
    expect(autosOf(phone, '월세')).toHaveLength(1);
  });

  it('자동기록 요청이 끊기거나 거절되거나 응답을 잃어도 다음에 켜면 이번 달 것이 한 건이다', async () => {
    await Promise.all(
      (['drop', 500, 'lostReply'] as const).map(async (fault) => {
        const phone = await usedPhone(phoneWithTabs());
        await change(phone, '월세', { autoRecord: true });
        phone.network = once(fault, AUTO);
        await phone.open();
        await showTabs(phone);
        phone.network = 'on';
        await phone.open();

        expect([fault, autosOf(phone, '월세').length]).toEqual([fault, 1]);
        expect([fault, (await savedNamed(phone.guest()!, '월세')).length]).toEqual([fault, 1]);
      }),
    );
  });

  it('결제일이 지나 서버가 기록한 뒤 연결 없이 켜도 기기가 한 번 더 적지 않는다', async () => {
    // 매달 1일에는 지난 결제일이 없다.
    if (today.getDate() === 1) return;
    const phone = await usedPhone(phoneWithTabs());
    await change(phone, '월세', { autoRecord: true });
    await phone.open();
    phone.network = 'off';
    await phone.open();
    await showTabs(phone);

    expect(autosOf(phone, '월세')).toHaveLength(1);
  });

  it('결제일 당일 서버가 기록한 뒤 연결 없이 다시 켜도 같은 결제가 두 건으로 보이지 않는다 (#325)', async () => {
    const phone = await usedPhone(phoneWithTabs());
    await change(phone, '월세', { autoRecord: true, cycleDay: today.getDate() });
    await phone.open();
    expect(autosOf(phone, '월세')).toHaveLength(1);
    phone.network = 'off';
    await phone.open();
    await showTabs(phone);

    expect(autosOf(phone, '월세')).toHaveLength(1);
  });

  it('서버가 자동기록한 뒤 목록 하나를 못 받아도 기기가 같은 결제를 서버에 또 올리지 않는다 (#325)', async () => {
    const phone = await usedPhone(phoneWithTabs());
    await change(phone, '월세', { autoRecord: true });
    phone.network = on(500, (method, path) => method === 'GET' && path === PATH);
    await phone.open();
    forgetStamp(phone, '월세');
    phone.network = 'on';
    await showTabs(phone);
    await phone.open();

    expect(await savedNamed(phone.guest()!, '월세')).toHaveLength(1);
    expect(autosOf(phone, '월세')).toHaveLength(1);
  });

  it('자동기록과 알림 스위치를 잇달아 누르면 앞 요청이 늦게 닿아도 둘 다 고른 대로 저장된다 (#325)', async () => {
    const phone = await usedPhone(new LatePhone());
    update(phone, '월세', { autoRecord: true });
    update(phone, '월세', { remindBeforeDays: 0 });
    await phone.quiet();
    await phone.open();

    expect(recurringOf(phone, '월세')).toMatchObject({ autoRecord: true, remindBeforeDays: 0 });
  });

  it('기기가 대신 적은 자동기록이 남아 있어도 로그아웃할 수 있고, 다시 들어오면 한 건이다', async () => {
    const phone = await usedPhone(phoneWithTabs());
    const person = new Person();
    await phone.login(person);
    await change(phone, '월세', { autoRecord: true });
    phone.network = 'off';
    await phone.open();
    forgetStamp(phone, '월세');
    await showTabs(phone);
    expect(onPhone(phone).autos).toContain('월세');

    phone.network = 'on';
    expect(await phone.logout()).toBe(0);

    await phone.login(person);
    expect(autosOf(phone, '월세')).toHaveLength(1);
    await expectSame(phone, {}, person.account!);
  });
});
