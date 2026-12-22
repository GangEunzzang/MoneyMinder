import type * as Invest from '@/features/invest/application/useInvest';
import type * as Readiness from '@/features/invest/application/readiness';
import type { Slice } from '@/features/invest/model/plan';
import type { Profile } from '@/features/invest/model/profile';
import type { InvestType } from '@/features/invest/model/product';

import { type Network, Phone, until } from '../phone';
import { call, type Credential, signInTo } from '../server';

export const THIS_YEAR = new Date().getFullYear();

export const PROFILE: Profile = { age: 27, salary: 30_000_000, work: 'sme', homeless: true };

/** 투자 탭이 켤 때 하는 일(useInvestSync)까지 켠다. */
export function withInvest(phone: Phone): Phone {
  phone.extras.invest = () => {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const React = require('react') as typeof import('react');
    const renderer = require('react-test-renderer') as { create: (e: unknown) => unknown };
    const invest = require('@/features/invest/application/useInvest') as typeof Invest;
    const readiness = require('@/features/invest/application/readiness') as typeof Readiness;
    /* eslint-enable @typescript-eslint/no-require-imports */
    const Root = () => {
      invest.useInvestSync();

      return null;
    };
    renderer.create(React.createElement(Root));

    return { ...invest, ...readiness };
  };

  return phone;
}

const loaded = (phone: Phone) => phone.extra<typeof Invest & typeof Readiness>('invest');

export const invest = (phone: Phone) => loaded(phone).useInvest.getState();
export const readiness = (phone: Phone) => loaded(phone).useReadiness.getState();

/** 투자 탭이 서버와 맞추기를 끝낼 때까지 기다린다. */
export async function investSettled(phone: Phone): Promise<void> {
  await until(() => invest(phone).status === 'ready', '투자 탭 불러오기');
  await phone.quiet();
}

export async function openInvest(phone: Phone): Promise<Phone> {
  await phone.open();
  await investSettled(phone);

  return phone;
}

export async function investPhone(network: Network = 'on'): Promise<Phone> {
  const phone = withInvest(new Phone());
  phone.network = network;

  return openInvest(phone);
}

/** back 달 전의 날짜. day 0 은 그 달의 마지막 날이다. */
export function monthsAgo(back: number, day = 10): string {
  const now = new Date();
  const date =
    day === 0
      ? new Date(now.getFullYear(), now.getMonth() - back + 1, 0)
      : new Date(now.getFullYear(), now.getMonth() - back, day);

  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

/** 그 날짜에 수입과 지출을 한 건씩 적는다. */
export async function flow(phone: Phone, date: string, income: number, expense: number): Promise<void> {
  if (income > 0) await phone.record({ type: 'income', categoryId: 'salary', amount: income, date, merchant: '월급' });
  if (expense > 0) await phone.record({ amount: expense, date, merchant: '생활비' });
}

/** 지난 두 달에 달마다 300만원 벌고 180만원 쓴 폰. 매달 120만원이 남는다. */
export async function phoneWithSurplus(): Promise<Phone> {
  const phone = await investPhone();
  await flow(phone, monthsAgo(1), 3_000_000, 1_800_000);
  await flow(phone, monthsAgo(2), 3_000_000, 1_800_000);

  return openInvest(phone);
}

/** 배분 화면에 늘 보이는 세 줄. allocation.tsx 와 같다. */
const BASE_SLICES = [
  { id: 'emergency', label: '비상금' },
  { id: 'saving', label: '저축' },
  { id: 'invest', label: '투자' },
];

/** emergency.tsx · setup.tsx 의 저장. */
export async function saveEmergency(phone: Phone, months: number, saved: number, monthly: number): Promise<void> {
  const { plan, savePlan } = invest(phone);
  const slice = { id: 'emergency', label: '비상금', amount: monthly };
  const has = plan.allocation.some((s) => s.id === slice.id);

  await savePlan({
    emergencyMonths: months,
    emergencySaved: saved,
    allocation: has ? plan.allocation.map((s) => (s.id === slice.id ? slice : s)) : [...plan.allocation, slice],
  });
}

/** type/[id].tsx 의 「내 배분에 넣기」. */
export async function addToAllocation(phone: Phone, id: string): Promise<InvestType> {
  await invest(phone).loadProduct(id);

  const item = invest(phone).details[id]!;
  const { plan, savePlan } = invest(phone);
  await savePlan({ allocation: [...plan.allocation, { id, label: item.name, amount: 0 }] });

  return item;
}

/** allocation.tsx 의 「배분 저장」. */
export async function saveAllocation(phone: Phone, edits: Record<string, number>): Promise<void> {
  const { plan, savePlan } = invest(phone);
  const rows: Slice[] = [
    ...BASE_SLICES.map((b) => plan.allocation.find((s) => s.id === b.id) ?? { ...b, amount: 0 }),
    ...plan.allocation.filter((s) => !BASE_SLICES.some((b) => b.id === s.id)),
  ].map((s) => ({ ...s, amount: edits[s.id] ?? s.amount }));

  await savePlan({ allocation: rows.filter((s) => s.amount > 0 || s.id === 'emergency') });
}

function forget(phone: Phone): void {
  const { useInvest } = loaded(phone);

  useInvest.setState(useInvest.getInitialState(), true);
}

/** preferences.tsx 의 로그아웃. 올리지 못한 기록이 있으면 로그아웃하지 않는다. */
export async function logout(phone: Phone): Promise<number> {
  const left = await phone.logout();
  if (left === 0) forget(phone);

  return left;
}

/** data.tsx 의 탈퇴. */
export async function withdraw(phone: Phone): Promise<void> {
  await phone.withdraw();
  forget(phone);
}

type SavedProfile = { birthYear: number; annualSalary: number; workType: string; homeless: boolean };
type SavedPlan = {
  emergencyMonths: number;
  emergencySaved: number;
  portfolioType: string;
  pensionPaid: number;
  pensionYear: number;
  allocations: { productCode: string; label: string; amount: number }[];
};

/** 앱을 거치지 않고 서버에 실제로 남은 내 조건과 계획. */
export async function investOn(account: Credential): Promise<{ profile: SavedProfile | null; plan: SavedPlan }> {
  const { accessToken } = (await signInTo(account))!;
  const read = async <T>(path: string) => (await call<T>('GET', `/api/v1/${path}`, undefined, accessToken)).data;

  return { profile: await read<SavedProfile | null>('invest-profiles'), plan: await read<SavedPlan>('savings-plans') };
}

export const amounts = (plan: { allocations: { productCode: string; amount: number }[] }) =>
  Object.fromEntries(plan.allocations.map((a) => [a.productCode, a.amount]));

export const slices = (phone: Phone) => Object.fromEntries(invest(phone).plan.allocation.map((s) => [s.id, s.amount]));
