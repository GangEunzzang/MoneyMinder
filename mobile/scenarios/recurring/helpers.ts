import {
  daysUntilBilling,
  isSettledThisMonth,
  monthlyTotal,
  remainingThisMonth,
  sortByUpcoming,
} from '@/entities/recurring/model';
import type * as Feature from '@/features/recurring';
import type { Recurring } from '@/entities/recurring/model';

import { savedOn } from '../server';
import { type Credential } from '../server';
import { Phone } from '../phone';
import { recurring } from '../payment-method/helpers';

export * from '../payment-method/helpers';

type Tabs = { hook: typeof Feature; react: typeof import('react'); renderer: { create: (e: unknown) => { unmount: () => void } } };

/** 탭 화면이 켜질 때 도는 기기 자동기록까지 갖춘 폰. */
export function phoneWithTabs(): Phone {
  const phone = new Phone();
  phone.extras.tabs = () => ({
    /* eslint-disable @typescript-eslint/no-require-imports */
    hook: require('@/features/recurring'),
    react: require('react'),
    renderer: require('react-test-renderer'),
    /* eslint-enable @typescript-eslint/no-require-imports */
  });

  return phone;
}

export async function showTabs(phone: Phone): Promise<void> {
  const { hook, react, renderer } = phone.extra<Tabs>('tabs');
  const Tab = () => {
    hook.useAutoRecord();

    return null;
  };
  const tree = renderer.create(react.createElement(Tab));
  await phone.quiet();
  tree.unmount();
}

/** 고정 지출 화면이 보여 주는 것. */
export function board(items: readonly Recurring[], today: Date) {
  const sorted = sortByUpcoming(items, today);
  const upcoming = sorted.filter((r) => !isSettledThisMonth(r, today));

  return {
    upcoming: upcoming.map((r) => r.name),
    settled: sorted.filter((r) => isSettledThisMonth(r, today)).map((r) => r.name),
    total: monthlyTotal(items),
    remaining: remainingThisMonth(items, today),
    dday: upcoming[0] ? daysUntilBilling(upcoming[0], today) : null,
  };
}

export const autosOf = (phone: Phone, name: string) => phone.records.filter((t) => t.merchant === name);

export async function savedNamed(account: Credential, name: string) {
  const { records, autoRecords } = await savedOn(account);

  return [...records, ...autoRecords].filter((r) => r.merchant === name);
}

/** 이번 달 도장을 지워, 달이 바뀐 뒤 처음 켠 폰으로 만든다. */
export function forgetStamp(phone: Phone, name: string): void {
  phone.app.recurring.useRecurring.setState((state) => ({
    items: state.items.map((r) => (r.name === name ? { ...r, lastRecordedMonth: null } : r)),
  }));
}

export async function change(phone: Phone, name: string, patch: Partial<Recurring>): Promise<void> {
  recurring(phone).update(recurring(phone).items.find((r) => r.name === name)!.id, patch);
  await phone.quiet();
}

export async function drop(phone: Phone, name: string): Promise<void> {
  recurring(phone).remove(recurring(phone).items.find((r) => r.name === name)!.id);
  await phone.quiet();
}
