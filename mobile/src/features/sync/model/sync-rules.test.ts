import { findAppCategoryId, toAppCategoryId, toServerTransactionCode } from '@/entities/category/serverCode';
import { useCategoryStore } from '@/entities/category/store';
import { SEED_CATEGORIES } from '@/entities/category/model';
import { toAppRecurring } from '@/entities/recurring/serverAdapter';
import { shouldAutoRecord } from '@/entities/recurring/model';
import { pendingAutoRecords, recordsLocally } from '@/features/recurring/model/auto-record';
import { settledByServer } from '@/features/sync/model/upload';
import { collectPages, type ServerRecurring, type ServerTransaction } from '@/shared/lib/api';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const TODAY = new Date(2026, 11, 6);

function serverRecurring(patch: Partial<ServerRecurring> = {}): ServerRecurring {
  return {
    recurringId: 7,
    name: '넷플릭스',
    amount: 17_000,
    cycleDay: 5,
    categoryCode: 'DC009',
    paymentMethodId: null,
    autoRecord: true,
    remindBeforeDays: 3,
    nextBillingDate: '2027-01-05',
    daysUntilBilling: 30,
    settledThisMonth: false,
    ...patch,
  };
}

describe('고정지출 자동기록은 서버 도장을 따른다', () => {
  it('서버가 이번 달을 기록했으면 기기는 다시 기록하지 않는다', () => {
    const settled = toAppRecurring(serverRecurring({ settledThisMonth: true }), TODAY);

    expect(settled.lastRecordedMonth).toBe('2026-12');
    expect(shouldAutoRecord(settled, TODAY)).toBe(false);
    expect(pendingAutoRecords([settled], TODAY)).toEqual([]);
  });

  it('서버가 아직 기록하지 않았으면 도장이 비어 있다', () => {
    const open = toAppRecurring(serverRecurring(), TODAY);

    expect(open.lastRecordedMonth).toBeNull();
    expect(shouldAutoRecord(open, TODAY)).toBe(true);
  });

  it('배열 map 에 그대로 넘겨도 인덱스를 날짜로 읽지 않는다', () => {
    const [first] = [serverRecurring({ settledThisMonth: true })].map((r) => toAppRecurring(r));

    expect(first.lastRecordedMonth).toMatch(/^\d{4}-\d{2}$/);
  });

  it('서버에 붙었거나 확인 중이면 기기가 기록하지 않고, 못 붙었을 때만 기록한다', () => {
    expect(recordsLocally('idle')).toBe(false);
    expect(recordsLocally('connecting')).toBe(false);
    expect(recordsLocally('connected')).toBe(false);
    expect(recordsLocally('offline')).toBe(true);
  });

  it('처음 올릴 때 이번 달 자동기록은 빼고, 지난달 것과 직접 적은 것은 올린다', () => {
    expect(settledByServer({ source: 'recurring', date: '2026-12-05' }, '2026-12')).toBe(true);
    expect(settledByServer({ source: 'recurring', date: '2026-11-05' }, '2026-12')).toBe(false);
    expect(settledByServer({ source: 'manual', date: '2026-12-05' }, '2026-12')).toBe(false);
  });
});

describe('거래 목록은 끝까지 받는다', () => {
  function row(accountId: number): ServerTransaction {
    return { accountId } as ServerTransaction;
  }

  it('20건씩 오는 장을 마지막 id 를 커서로 넘기며 전부 모은다', async () => {
    const ids = Array.from({ length: 45 }, (_, i) => 45 - i);
    const cursors: (number | undefined)[] = [];

    const all = await collectPages(async (cursorId) => {
      cursors.push(cursorId);
      const rest = cursorId == null ? ids : ids.filter((id) => id < cursorId);

      return rest.slice(0, 20).map(row);
    });

    expect(all.map((t) => t.accountId)).toEqual(ids);
    expect(cursors).toEqual([undefined, 26, 6]);
  });

  it('정확히 20건이면 한 번 더 물어 빈 장으로 끝난다', async () => {
    let calls = 0;

    const all = await collectPages(async (cursorId) => {
      calls += 1;

      return cursorId == null ? Array.from({ length: 20 }, (_, i) => row(20 - i)) : [];
    });

    expect(all).toHaveLength(20);
    expect(calls).toBe(2);
  });

  it('비어 있으면 한 번만 묻는다', async () => {
    const fetchPage = jest.fn(async () => [] as ServerTransaction[]);

    expect(await collectPages(fetchPage)).toEqual([]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });
});

describe('카테고리 코드', () => {
  const mine = [
    { id: 'pet', label: '반려동물', icon: 'health', tint: 'red', tintSoft: 'redSoft' },
    { id: 'side', label: '부업', icon: 'wallet', tint: 'mint', tintSoft: 'mintSoft', income: true },
  ] as const;

  beforeEach(() => {
    useCategoryStore.setState({
      categories: [...SEED_CATEGORIES, ...mine],
      // 고치기 전 기기는 기본 카테고리도 올린 코드로 이어 두었다.
      server: {
        food: { id: 1, code: 'C-FOOD' },
        pet: { id: 2, code: 'C-PET' },
        side: { id: 3, code: 'C-SIDE' },
      },
    });
  });

  it('기본 카테고리는 이어 둔 코드가 있어도 서버 기본 코드로 간다', () => {
    expect(toServerTransactionCode('food', 'expense')).toBe('DC006');
    expect(toServerTransactionCode('cafe', 'expense')).toBe('DC018');
    expect(toServerTransactionCode('etc', 'expense')).toBe('DC017');
  });

  it('직접 만든 카테고리는 올린 코드 그대로다', () => {
    expect(toServerTransactionCode('pet', 'expense')).toBe('C-PET');
    expect(toServerTransactionCode('side', 'income')).toBe('C-SIDE');
  });

  it('「기타」에 적은 수입은 서버의 수입 기타로, 수입에 적은 수입은 수입 코드로 간다', () => {
    expect(toServerTransactionCode('etc', 'income')).toBe('DC005');
    expect(toServerTransactionCode('salary', 'income')).toBe('DC001');
    expect(toServerTransactionCode('pet', 'income')).toBe('DC005');
  });

  it('목록에 없는 옛 id 는 기타로 간다', () => {
    useCategoryStore.setState({ categories: [], server: {} });

    expect(toServerTransactionCode('gone', 'expense')).toBe('DC017');
    expect(toServerTransactionCode('salary', 'income')).toBe('DC001');
  });

  it('서버 코드는 기본 카테고리 · 내 카테고리로 되돌아오고, 남의 것은 찾지 않는다', () => {
    expect(toAppCategoryId('DC006')).toBe('food');
    expect(toAppCategoryId('DC022')).toBe('subscription');
    expect(toAppCategoryId('DC015')).toBe('culture');
    expect(toAppCategoryId('C-PET')).toBe('pet');
    expect(findAppCategoryId('C-SOMEONE')).toBeNull();
    expect(toAppCategoryId('C-SOMEONE')).toBe('etc');
  });
});
