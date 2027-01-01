import { type ActiveMission, findMission, type MissionId } from '@/entities/mission/model';
import type { NewTransaction } from '@/entities/transaction/model';
import { badgeStates } from '@/features/mission/model/badges';
import { noSpendCalendar } from '@/features/mission/model/calendar';
import { completion } from '@/features/mission/model/complete';
import {
  currentStreak,
  longestStreak,
  noSpendDaysInMonth,
  noSpendSavings,
  pendingDay,
  startOfWeek,
  weekProgress,
} from '@/features/mission/model/no-spend';
import { missionProgress, remainingLabel } from '@/features/mission/model/progress';
import { monthKey } from '@/shared/lib/format';

import { Phone } from '../phone';

export const MISSIONS = '/api/v1/missions';

export const missions = (phone: Phone) => phone.app.mission.useMissions.getState();
export const ledger = (phone: Phone) => phone.app.ledger.useLedger.getState();
export const at = (day: string) => new Date(`${day}T12:00:00`);

export const goals = (phone: Phone) =>
  Object.fromEntries(missions(phone).active.map((m) => [m.id, `${m.target}/${m.period}`]));

/** 예시 고정 지출(#301)이 없는 폰. 있으면 자동기록이 무지출 날을 바꾼다. */
export function plainPhone(): Phone {
  const phone = new Phone();
  phone.disk.set('moneyminder.recurring.v1', JSON.stringify({ state: { items: [] }, version: 0 }));

  return phone;
}

type Entry = Partial<NewTransaction> & { date: string };

/** 여러 건을 적고 서버 번호를 받을 때까지 기다린다. 가게를 안 적으면 날짜가 가게다. */
export async function write(phone: Phone, ...entries: (string | Entry)[]): Promise<void> {
  for (const entry of entries) {
    const input = typeof entry === 'string' ? { date: entry } : entry;
    ledger(phone).add({ type: 'expense', amount: 10_000, categoryId: 'food', paymentMethodId: null, merchant: input.date, ...input });
  }
  await phone.quiet();
}

const idOf = (phone: Phone, merchant: string) => {
  const found = phone.records.find((t) => t.merchant === merchant);
  if (!found) throw new Error(`기록이 없다: ${merchant}`);

  return found.id;
};

export async function erase(phone: Phone, ...merchants: string[]): Promise<void> {
  for (const merchant of merchants) ledger(phone).remove(idOf(phone, merchant));
  await phone.quiet();
}

export async function edit(phone: Phone, merchant: string, patch: Partial<NewTransaction>): Promise<void> {
  ledger(phone).update(idOf(phone, merchant), patch);
  await phone.quiet();
}

/** 켜져 있고 그 날들에 지출이 하나씩 있는 폰. */
export async function phoneWith(...entries: (string | Entry)[]): Promise<Phone> {
  const phone = plainPhone();
  await phone.open();
  await write(phone, ...entries);

  return phone;
}

export async function begin(phone: Phone, id: MissionId, over: Partial<ActiveMission> & { startedOn: string }): Promise<void> {
  missions(phone).start({ id, target: findMission(id)!.defaultTarget, period: 'week', ...over });
  await phone.quiet();
}

const inputs = (phone: Phone, day: string) => {
  const today = at(day);
  const { confirmedDays, weeklyGoal, celebrated, badges: received } = missions(phone);

  return { today, ym: monthKey(today), pending: pendingDay(confirmedDays, today), weeklyGoal, celebrated, received, records: phone.records };
};

/** 홈 · 미션 탭 위쪽의 숫자. 연속 · 최장 · 이번 주 · 이번 달. */
export function streaks(phone: Phone, day: string) {
  const { today, ym, pending, records } = inputs(phone, day);

  return {
    streak: currentStreak(records, today, pending),
    longest: longestStreak(records, today, pending),
    week: weekProgress(records, startOfWeek(today), today, pending).achieved,
    month: noSpendDaysInMonth(records, ym, today, pending),
  };
}

export function calendar(phone: Phone, day: string, month?: string) {
  const { today, ym, pending, weeklyGoal, records } = inputs(phone, day);

  return noSpendCalendar(records, month ?? ym, today, weeklyGoal, pending);
}

export function jar(phone: Phone, day: string): number | null {
  const { ym, records } = inputs(phone, day);

  return noSpendSavings(records.filter((t) => t.date.startsWith(ym)), streaks(phone, day).month)?.amount ?? null;
}

export function badges(phone: Phone, day: string): string[] {
  const { today, ym, pending, celebrated, received, records } = inputs(phone, day);

  return badgeStates(records, ym, today, celebrated, pending, received).filter((b) => b.earned).map((b) => b.id);
}

const running = (phone: Phone, id: MissionId) => {
  const active = missions(phone).active.find((m) => m.id === id);
  if (!active) throw new Error(`진행 중이 아니다: ${id}`);

  return { spec: findMission(id)!, active };
};

export function progress(phone: Phone, id: MissionId, day: string) {
  const { spec, active } = running(phone, id);
  const { today, pending, records } = inputs(phone, day);
  const now = missionProgress(spec, active, records, today, pending);

  return { done: now.done, achieved: now.achieved, label: remainingLabel(spec, now) };
}

export function report(phone: Phone, id: MissionId, day: string) {
  const { spec, active } = running(phone, id);

  return completion(spec, active, phone.records, at(day), missions(phone).confirmedDays);
}

/** missions/[id].tsx 를 연 것. 축하 화면이 떴으면 그 회차를, 아니면 null 을 준다. */
export function openDetail(phone: Phone, id: MissionId, day: string): string | null {
  const done = report(phone, id, day);
  if (!done || missions(phone).celebrated.includes(`${id}:${done.periodKey}`)) return null;
  missions(phone).celebrate(id, done.periodKey);

  return done.periodKey;
}
