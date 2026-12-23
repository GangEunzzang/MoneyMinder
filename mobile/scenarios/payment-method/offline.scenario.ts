import { type Fault, Person, Phone } from '../phone';
import {
  addMethod,
  addRecurring,
  beforeReply,
  type Change,
  duringSync,
  expectSame,
  FAULT_NAME,
  isWrite,
  methodOf,
  methods,
  on,
  once,
  onPhone,
  onServer,
  plus,
  replaced,
  survives,
  usedPhone,
  without,
} from './helpers';

const PATH = '/api/v1/payment-methods';
const add = (phone: Phone, name: string) =>
  methods(phone).add({ id: `local-${name}`, name, kind: 'card', color: 'violet', billingDay: null, captureAlias: null });

const CHANGES = {
  '결제수단 추가': { act: (p) => add(p, '하나카드'), look: 'methods', want: plus('하나카드|'), adds: true },
  '결제수단 수정': {
    act: (p) => methods(p).update(methodOf(p, '우리카드').id, { name: '새우리카드' }),
    look: 'methods',
    want: replaced('우리카드', '새우리카드|'),
  },
  '결제수단 삭제': { act: (p) => methods(p).remove(methodOf(p, '우리카드').id), look: 'methods', want: without('우리카드') },
  '카드 표시 연결': {
    act: (p) => methods(p).linkAlias(methodOf(p, '우리카드').id, '우리 1234'),
    look: 'methods',
    want: replaced('우리카드', '우리카드|우리 1234'),
  },
} satisfies Record<string, Change>;

const SEEDS = ['국민카드|', '신한체크|', '우리카드|', '카카오뱅크|', '현금|'];

describe('결제수단 · 끊김', () => {
  const RECOVERED: { what: keyof typeof CHANGES; faults: NonNullable<Fault>[] }[] = [
    { what: '결제수단 추가', faults: ['lostReply'] },
    { what: '결제수단 수정', faults: ['lostReply', 404, 403] },
    { what: '결제수단 삭제', faults: ['lostReply', 404, 403] },
    { what: '카드 표시 연결', faults: ['lostReply', 404, 403] },
  ];

  it.each(RECOVERED.map((c) => ({ ...c, how: c.faults.map((f) => FAULT_NAME[f] ?? f).join(' · ') })))(
    '$what: $how 뒤에 껐다 켜도 폰과 서버가 같다',
    ({ what, faults }) => survives(CHANGES[what], faults),
  );

  it('연결이 끊긴 사이 추가한 결제수단은 사라지지 않는다 (#312)', () => survives(CHANGES['결제수단 추가'], ['drop', 500, 404, 403]));
  it('연결이 끊긴 사이 고친 결제수단은 껐다 켜도 고친 값이다 (#312)', () => survives(CHANGES['결제수단 수정'], ['drop', 500]));
  it('연결이 끊긴 사이 지운 결제수단은 되살아나지 않는다 (#312)', () => survives(CHANGES['결제수단 삭제'], ['drop', 500]));
  it('연결이 끊긴 사이 이은 카드 표시는 풀리지 않는다 (#312)', () => survives(CHANGES['카드 표시 연결'], ['drop', 500]));

  it('연결이 끊긴 사이 추가한 결제수단과 고정지출은 로그아웃할 때 올라가거나 로그아웃이 막힌다 (#312)', async () => {
    const phone = await usedPhone(new Phone());
    const person = new Person();
    await phone.login(person);
    phone.network = on('drop', isWrite);
    add(phone, '하나카드');
    await addRecurring(phone, { name: '보험', amount: 500_000, autoRecord: false });
    phone.network = 'on';

    const left = await phone.logout();
    if (left > 0) return;
    const server = await onServer(person.account!);
    expect(server.methods).toContain('하나카드|');
    expect(server.recurrings).toContain('보험|500000|수동');
  });

  it('맞추는 도중 추가한 결제수단은 화면에서 사라지지 않는다 (#312)', () =>
    duringSync(`GET ${PATH}`, (p) => add(p, '하나카드'), { methods: [...SEEDS, '하나카드|'].sort() }));

  it('추가한 결제수단을 답이 오기 전에 고치면 고친 이름으로 남는다 (#312)', () =>
    beforeReply(`POST ${PATH}`, (p) => add(p, '하나카드'), (p) => methods(p).update(methodOf(p, '하나카드').id, { name: '새하나카드' }), {
      methods: [...SEEDS, '새하나카드|'].sort(),
    }));

  it('추가한 결제수단을 답이 오기 전에 지우면 되살아나지 않는다 (#312)', () =>
    beforeReply(`POST ${PATH}`, (p) => add(p, '하나카드'), (p) => methods(p).remove(methodOf(p, '하나카드').id), {
      methods: [...SEEDS].sort(),
    }));

  it('추가하자마자 지운 결제수단은 추가의 응답을 잃어도 되살아나지 않는다 (#313)', async () => {
    const phone = await usedPhone(new Phone());
    phone.network = on('lostReply', isWrite);
    add(phone, '하나카드');
    methods(phone).remove(methodOf(phone, '하나카드').id);
    await phone.quiet();
    phone.network = 'on';
    await phone.open();

    await expectSame(phone, { methods: [...SEEDS].sort() });
  });

  it('추가의 응답을 잃은 뒤 이름을 고친 결제수단은 고친 이름 하나만 남는다 (#313)', async () => {
    const phone = await usedPhone(new Phone());
    phone.network = on('lostReply', isWrite);
    add(phone, '하나카드');
    await phone.quiet();
    phone.network = 'off';
    methods(phone).update(methodOf(phone, '하나카드').id, { name: '새하나카드' });
    await phone.quiet();
    phone.network = 'on';
    await phone.open();

    await expectSame(phone, { methods: [...SEEDS, '새하나카드|'].sort() });
  });

  it('추가한 결제수단의 답이 오기 전에 그 수단으로 적은 기록은 결제수단을 잃지 않는다 (#312)', () =>
    beforeReply(
      `POST ${PATH}`,
      (p) => add(p, '하나카드'),
      (p) => void p.record({ amount: 8000, merchant: '점심', paymentMethodId: methodOf(p, '하나카드').id }),
      { records: ['점심|8000|하나카드', '학원|30000|우리카드'] },
    ));

  it('한 번도 연결되지 않은 채 만든 결제수단은 연결되면 한 벌만 올라가고 기록도 그 수단을 지킨다', async () => {
    const phone = new Phone();
    phone.network = 'off';
    await phone.open();
    add(phone, '하나카드');
    await phone.record({ amount: 8000, merchant: '점심', paymentMethodId: 'local-하나카드' });
    phone.network = 'on';
    await phone.open();
    await phone.open();

    await expectSame(phone, { records: ['점심|8000|하나카드'], methods: ['국민카드|', '신한체크|', '카카오뱅크|', '하나카드|', '현금|'].sort() });
  });

  it('첫 올리기에서 결제수단 하나의 응답을 잃어도 다시 켜면 그 수단이 두 벌이 되지 않는다', async () => {
    const phone = new Phone();
    phone.network = 'off';
    await phone.open();
    add(phone, '하나카드');
    phone.network = once('lostReply', `POST ${PATH}`);
    await phone.open();
    phone.network = 'on';
    await phone.open();

    await expectSame(phone, { methods: ['국민카드|', '신한체크|', '카카오뱅크|', '하나카드|', '현금|'].sort() });
  });

  it('첫 올리기에서 결제수단의 응답을 잃어도 그 수단으로 적은 기록은 결제수단을 지킨다 (#312)', async () => {
    const phone = new Phone();
    phone.network = 'off';
    await phone.open();
    const first = phone.methods[0];
    await phone.record({ amount: 8000, merchant: '점심', paymentMethodId: first.id });
    phone.network = once('lostReply', `POST ${PATH}`);
    await phone.open();
    phone.network = 'on';
    await phone.open();

    await expectSame(phone, { records: [`점심|8000|${first.name}`] });
  });

  it('결제수단 목록을 못 받은 채 켜져도 화면의 결제수단과 기록의 연결은 그대로다', async () => {
    const phone = await usedPhone(new Phone());
    const before = onPhone(phone);
    for (const fault of ['drop', 500] as const) {
      phone.network = on(fault, (method, path) => method === 'GET' && path === PATH);
      await phone.open();
      expect(onPhone(phone)).toMatchObject({ methods: before.methods, records: before.records });
    }
    phone.network = 'on';
    await phone.open();

    await expectSame(phone, { methods: before.methods, records: before.records });
  });

  it('카드 표시를 옮기다 앞 카드를 푸는 요청이 끊겨도 옮긴 카드에 붙는다 (#312)', async () => {
    const phone = await usedPhone(new Phone());
    await addMethod(phone, { name: '하나카드', captureAlias: '우리 1234' });
    phone.network = once('drop', `PUT ${PATH}/${methodOf(phone, '하나카드').id}`);
    methods(phone).linkAlias(methodOf(phone, '우리카드').id, '우리 1234');
    await phone.quiet();
    phone.network = 'on';
    await phone.open();

    expect(phone.methods.filter((m) => m.captureAlias).map((m) => m.name)).toEqual(['우리카드']);
  });
});
