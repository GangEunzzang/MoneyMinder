import { type Transaction, transactionSchema } from './model';
import { categoryMonth, shopHistory, shopKey, shopName, sinceLastLabel } from './shopHistory';

let seq = 0;

function txn(over: Partial<Transaction>): Transaction {
  seq += 1;

  return transactionSchema.parse({
    id: `t${String(seq).padStart(3, '0')}`,
    type: 'expense',
    amount: 10_000,
    categoryId: 'food',
    paymentMethodId: null,
    date: '2026-12-05',
    ...over,
  });
}

describe('shopKey', () => {
  it('로고가 있는 브랜드는 지점이 달라도 한 가게다', () => {
    expect(shopKey('이마트 성수점')).toBe(shopKey('이마트'));
    expect(shopKey('EMART 왕십리')).toBe(shopKey('이마트'));
  });

  it('더 긴 브랜드 이름이 먼저 맞는다', () => {
    expect(shopKey('이마트24 성수점')).not.toBe(shopKey('이마트'));
  });

  it('이름이 겹쳐 보여도 다른 가게다', () => {
    expect(shopKey('하이마트')).not.toBe(shopKey('이마트'));
    expect(shopKey('롯데하이마트')).not.toBe(shopKey('하이마트'));
    expect(shopKey('이마트24')).toBe(shopKey('이마트 24 성수점'));
  });

  it('로고가 없으면 이름이 똑같을 때만 한 가게다', () => {
    expect(shopKey('김밥천국 역삼점')).not.toBe(shopKey('김밥천국 강남점'));
    expect(shopKey('  동네   꽃집 ')).toBe(shopKey('동네 꽃집'));
    expect(shopKey('Blue Bottle')).toBe(shopKey('blue bottle'));
  });

  it('이름이 없으면 묶지 않는다', () => {
    expect(shopKey('')).toBeNull();
    expect(shopKey('   ')).toBeNull();
  });
});

describe('shopName', () => {
  it('브랜드는 브랜드 이름, 나머지는 적힌 이름', () => {
    expect(shopName('이마트 성수점')).toBe('이마트');
    expect(shopName(' 동네  꽃집 ')).toBe('동네 꽃집');
  });
});

describe('shopHistory', () => {
  it('지점이 다른 같은 브랜드를 모아 최신순으로 준다', () => {
    const a = txn({ merchant: '이마트', date: '2026-11-14', amount: 71_900 });
    const b = txn({ merchant: '이마트 성수점', date: '2026-11-28', amount: 64_200 });
    const c = txn({ merchant: '이마트 성수점', date: '2026-12-05', amount: 86_400 });
    const other = txn({ merchant: '홈플러스', date: '2026-12-01' });

    const h = shopHistory([a, other, c, b], c);

    expect(h?.rows.map((t) => t.id)).toEqual([c.id, b.id, a.id]);
    expect(h?.all).toEqual(h?.rows);
    expect(h?.total).toBe(3);
    expect(h?.daysSinceLast).toBe(7);
  });

  it('이름만 같은 다른 지점은 섞지 않는다', () => {
    const a = txn({ merchant: '김밥천국 역삼점', date: '2026-12-01' });
    const b = txn({ merchant: '김밥천국 강남점', date: '2026-12-05' });

    expect(shopHistory([a, b], b)?.total).toBe(1);
  });

  it('지출과 수입은 섞지 않는다', () => {
    const refund = txn({ merchant: '쿠팡', type: 'income', date: '2026-12-02', amount: 30_000 });
    const buy = txn({ merchant: '쿠팡', date: '2026-12-05', amount: 12_000 });

    const h = shopHistory([refund, buy], buy);

    expect(h?.total).toBe(1);
    expect(h?.usual).toBeNull();
  });

  it('이번 달 횟수와 합계는 그 거래의 달만 센다', () => {
    const nov = txn({ merchant: '스타벅스', date: '2026-11-30', amount: 5_000 });
    const dec1 = txn({ merchant: '스타벅스 강남점', date: '2026-12-01', amount: 5_700 });
    const dec7 = txn({ merchant: '스타벅스', date: '2026-12-07', amount: 5_600 });

    const h = shopHistory([nov, dec1, dec7], dec7);

    expect(h?.monthCount).toBe(2);
    expect(h?.monthTotal).toBe(11_300);
    expect(shopHistory([nov, dec1, dec7], nov)?.monthCount).toBe(1);
  });

  it('평소 금액은 앞선 방문의 평균을 백 원 단위로 맞춘다', () => {
    const a = txn({ merchant: '스타벅스', date: '2026-12-01', amount: 5_700 });
    const b = txn({ merchant: '스타벅스', date: '2026-12-04', amount: 6_150 });
    const c = txn({ merchant: '스타벅스', date: '2026-12-07', amount: 50_000 });

    expect(shopHistory([a, b, c], c)?.usual).toBe(5_900);
    expect(shopHistory([a, b, c], b)?.usual).toBe(5_700);
  });

  it('처음 간 가게는 평소 금액도 지난 방문도 없다', () => {
    const only = txn({ merchant: '동네 꽃집' });
    const h = shopHistory([only], only);

    expect(h?.rows).toEqual([only]);
    expect(h?.usual).toBeNull();
    expect(h?.daysSinceLast).toBeNull();
    expect(sinceLastLabel(h?.daysSinceLast ?? null)).toBe('처음');
  });

  it('같은 날 두 번이면 결제 시각으로 앞뒤를 가린다', () => {
    const first = txn({ merchant: '스타벅스', occurredAt: '2026-12-05T08:10:00' });
    const second = txn({ merchant: '스타벅스', occurredAt: '2026-12-05T15:40:00' });

    const h = shopHistory([second, first], second);

    expect(h?.daysSinceLast).toBe(0);
    expect(sinceLastLabel(0)).toBe('같은 날');
    expect(shopHistory([second, first], first)?.daysSinceLast).toBeNull();
  });

  it('줄은 네 개까지, 이번 거래는 꼭 들어간다', () => {
    const days = ['01', '02', '03', '04', '05', '06'];
    const all = days.map((d) => txn({ merchant: '스타벅스', date: `2026-12-${d}` }));
    const ids = (t: Transaction) => shopHistory(all, t)?.rows.map((r) => r.date.slice(8));

    expect(ids(all[5])).toEqual(['06', '05', '04', '03']);
    expect(ids(all[3])).toEqual(['04', '03', '02', '01']);
    expect(ids(all[0])).toEqual(['04', '03', '02', '01']);
  });

  it('하이마트와 이마트24 는 이마트 이력에 들어오지 않는다', () => {
    const mart = txn({ merchant: '이마트 성수점', date: '2026-12-05' });
    const hi = txn({ merchant: '하이마트', date: '2026-12-04' });
    const conv = txn({ merchant: '이마트24 성수점', date: '2026-12-03' });
    const all = [mart, hi, conv];

    expect(shopHistory(all, mart)?.all).toEqual([mart]);
    expect(shopHistory(all, hi)?.all).toEqual([hi]);
    expect(shopHistory(all, conv)?.all).toEqual([conv]);
  });

  it('전체 목록은 구역이 센 수와 같다', () => {
    const all = ['01', '02', '03', '04', '05', '06'].map((d) => txn({ merchant: '스타벅스', date: `2026-12-${d}` }));
    const h = shopHistory(all, all[2]);

    expect(h?.all).toHaveLength(6);
    expect(h?.total).toBe(h?.all.length);
    expect(h?.rows).toHaveLength(4);
  });

  it('가게 이름이 없으면 이력이 없다', () => {
    const t = txn({ merchant: '' });

    expect(shopHistory([t], t)).toBeNull();
  });
});

describe('categoryMonth', () => {
  it('그 달 같은 카테고리와 그날 쓴 돈을 준다', () => {
    const lunch = txn({ date: '2026-12-06', amount: 12_000 });
    const mart = txn({ date: '2026-12-05', amount: 86_400, merchant: '이마트' });
    const taxi = txn({ date: '2026-12-06', amount: 9_000, categoryId: 'transport' });
    const pay = txn({ date: '2026-12-06', amount: 2_000_000, type: 'income', categoryId: 'salary' });
    const old = txn({ date: '2026-11-30', amount: 7_000 });

    const m = categoryMonth([lunch, mart, taxi, pay, old], lunch);

    expect(m.rows.map((t) => t.id)).toEqual([lunch.id, mart.id]);
    expect(m.monthCount).toBe(2);
    expect(m.monthTotal).toBe(98_400);
    expect(m.dayTotal).toBe(21_000);
  });
});
