import { SEED_CATEGORIES } from '@/entities/category/model';
import { useCategoryStore } from '@/entities/category/store';
import { useMissions } from '@/entities/mission/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { useRecurring } from '@/entities/recurring/store';
import { useLedger } from '@/entities/transaction/store';
import { api, type ServerPaymentMethod } from '@/shared/lib/api';

import { clearUploadPending, uploadLocalData, uploadPending } from './upload';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@/shared/lib/api', () => ({
  ...jest.requireActual('@/shared/lib/api'),
  api: {
    categories: { list: jest.fn(), create: jest.fn() },
    paymentMethods: { list: jest.fn(), create: jest.fn() },
    transactions: { listAll: jest.fn(), create: jest.fn() },
    recurrings: { list: jest.fn(), create: jest.fn(), runAutoRecord: jest.fn() },
    missions: { start: jest.fn() },
    budgets: { create: jest.fn() },
  },
}));

const methods = jest.mocked(api.paymentMethods);
let nextId = 100;

function serverMethod(name: string, kind: ServerPaymentMethod['kind']): ServerPaymentMethod {
  nextId += 1;

  return { paymentMethodId: nextId, name, kind, color: null, billingDay: null, sortOrder: 0 };
}

const names = () => usePaymentMethods.getState().methods.map((m) => m.name);

beforeEach(async () => {
  jest.clearAllMocks();
  nextId = 100;
  await clearUploadPending();
  usePaymentMethods.setState(usePaymentMethods.getInitialState(), true);
  useRecurring.setState({ items: [] });
  useMissions.setState({ active: [], serverIds: {} });
  useLedger.setState({ transactions: [], budget: 0, categoryBudgets: {}, budgetIds: {} });

  jest.mocked(api.categories.list).mockResolvedValue([]);
  jest.mocked(api.categories.create).mockImplementation(async (input) => ({
    categoryId: (nextId += 1),
    categoryName: input.categoryName,
    categoryCode: `UC${nextId}`,
    categoryType: input.categoryType,
    description: input.description,
    icon: input.icon,
    color: input.color,
    isCustom: true,
  }));
  jest.mocked(api.transactions.listAll).mockResolvedValue([]);
  jest.mocked(api.recurrings.list).mockResolvedValue([]);
  jest.mocked(api.recurrings.runAutoRecord).mockResolvedValue([]);
  methods.list.mockResolvedValue([]);
});

describe('첫 올리기가 중간에 끊겨도 기기의 것을 잃지 않는다', () => {
  it('못 올린 결제수단은 기기에 남고, 올리다 만 것으로 표시된다', async () => {
    methods.create.mockImplementation(async (input) => {
      if (input.name === '카카오뱅크' || input.name === '현금') throw new Error('끊김');

      return serverMethod(input.name, input.kind);
    });

    await uploadLocalData();

    expect(names()).toEqual(['신한체크', '국민카드', '카카오뱅크', '현금']);
    expect(usePaymentMethods.getState().methods.map((m) => /^\d+$/.test(m.id))).toEqual([true, true, false, false]);
    expect(usePaymentMethods.getState().methods.slice(2).map((m) => m.id)).toEqual(['kakao', 'cash']);
    expect(await uploadPending()).toBe(true);
  });

  it('다음에 켜면 남은 것만 올리고 표시를 지운다', async () => {
    methods.create.mockImplementation(async (input) => {
      if (input.name === '현금') throw new Error('끊김');

      return serverMethod(input.name, input.kind);
    });
    await uploadLocalData();

    methods.create.mockClear();
    methods.create.mockImplementation(async (input) => serverMethod(input.name, input.kind));
    await uploadLocalData();

    expect(methods.create).toHaveBeenCalledTimes(1);
    expect(methods.create.mock.calls[0][0].name).toBe('현금');
    expect(names()).toEqual(['신한체크', '국민카드', '카카오뱅크', '현금']);
    expect(usePaymentMethods.getState().methods.every((m) => /^\d+$/.test(m.id))).toBe(true);
    expect(await uploadPending()).toBe(false);
  });

  it('응답만 못 받고 서버에는 들어간 수단은 다시 만들지 않고 잇는다', async () => {
    methods.create.mockRejectedValue(new Error('끊김'));
    await uploadLocalData();

    const onServer = serverMethod('신한체크', 'CARD');
    methods.list.mockResolvedValue([onServer]);
    methods.create.mockClear();
    methods.create.mockImplementation(async (input) => serverMethod(input.name, input.kind));
    await uploadLocalData();

    expect(methods.create.mock.calls.map(([input]) => input.name)).toEqual(['국민카드', '카카오뱅크', '현금']);
    expect(usePaymentMethods.getState().methods[0].id).toBe(String(onServer.paymentMethodId));
  });

  it('다 올라가면 올리다 만 표시가 남지 않는다', async () => {
    methods.create.mockImplementation(async (input) => serverMethod(input.name, input.kind));

    await uploadLocalData();

    expect(await uploadPending()).toBe(false);
  });
});

describe('카테고리는 직접 만든 것만 올린다', () => {
  it('기본 카테고리는 서버 기본 코드를 쓰고, 직접 만든 카테고리만 만들어 잇는다', async () => {
    useCategoryStore.setState({
      categories: [
        ...SEED_CATEGORIES,
        { id: 'pet', label: '반려동물', icon: 'health', tint: 'red', tintSoft: 'redSoft' },
      ],
      server: {},
    });
    methods.create.mockImplementation(async (input) => serverMethod(input.name, input.kind));

    await uploadLocalData();

    expect(api.categories.create).toHaveBeenCalledTimes(1);
    expect(jest.mocked(api.categories.create).mock.calls[0][0]).toMatchObject({ categoryName: '반려동물' });
    expect(Object.keys(useCategoryStore.getState().server)).toEqual(['pet']);
  });
});
