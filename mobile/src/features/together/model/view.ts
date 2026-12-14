import { withParticle, won, wonShort, wonUnit } from '@/shared/lib/format';
import { type ColorName, type Hue, hueName } from '@/shared/theme';

import { type Entry, type GroupSummary, ME, type Member } from './types';

export const OTHER_ID = 'other';

export function manWon(n: number): string {
  const v = Math.abs(Math.round(n));
  if (v >= 10_000_000 && v < 100_000_000) return `${won(Math.round(v / 10_000))}만 원`;
  const s = wonShort(v);

  return s.endsWith('원') ? s : `${s} 원`;
}

export function latestFirst(entries: readonly Entry[]): Entry[] {
  return [...entries].sort((a, b) =>
    a.date < b.date ? 1 : a.date > b.date ? -1 : Number(b.id) - Number(a.id),
  );
}

export function sumOf(entries: readonly Entry[], type: Entry['type']): number {
  return entries.filter((e) => e.type === type).reduce((s, e) => s + e.amount, 0);
}

export function groupSubtitle(group: GroupSummary): string {
  const left = group.remainingBudget;
  if (left == null) return `${group.memberCount}명 · 예산 안 정함`;
  const money = left < 0 ? `예산 ${wonUnit(-left)} 넘음` : `남은 예산 ${wonUnit(left)}`;

  return `${group.memberCount}명 · ${money}`;
}

export type CategoryUse = { id: string; count: number; amount: number; share: number };

export function categoryUse(entries: readonly Entry[], defaults: ReadonlySet<string>): CategoryUse[] {
  const map = new Map<string, { count: number; amount: number }>();
  const expenses = entries.filter((e) => e.type === 'expense');
  const total = expenses.reduce((s, e) => s + e.amount, 0);

  for (const e of expenses) {
    const id = e.custom || !defaults.has(e.categoryId) ? OTHER_ID : e.categoryId;
    const cur = map.get(id) ?? { count: 0, amount: 0 };
    map.set(id, { count: cur.count + 1, amount: cur.amount + e.amount });
  }

  const rows = [...map.entries()].map(([id, v]) => ({
    id,
    ...v,
    share: total > 0 ? Math.round((v.amount / total) * 100) : 0,
  }));

  return rows.sort((a, b) => {
    if (a.id === OTHER_ID) return 1;
    if (b.id === OTHER_ID) return -1;

    return b.amount - a.amount;
  });
}

export function byMember(entries: readonly Entry[], memberId: string) {
  const mine = entries.filter((e) => e.by === memberId && e.type === 'expense');

  return { count: mine.length, amount: mine.reduce((s, e) => s + e.amount, 0) };
}

export type LeaveImpact = {
  who?: string;
  count?: number;
  amount?: number;
  cards?: number;
  assets?: number;
  nextAdmin?: string;
  last?: boolean;
};

function spentLines(subject: string, count: number | undefined, amount: number, assets: number): string[] {
  const shared = assets > 0 ? `공유한 자산 ${assets}개` : null;

  if (count == null) {
    const spent = `지금까지 ${subject}공유한 지출`;

    return shared
      ? [`${withParticle(spent, '과', '와')} ${withParticle(shared, '이', '가')}`, '그룹에서 빠져요']
      : [`${withParticle(spent, '이', '가')} 모두 그룹에서 빠져요`];
  }

  const spent = count > 0 ? `지금까지 ${subject}공유한 지출 ${count}건 · ${won(amount)}원` : null;
  if (spent && shared) return [`${spent},`, `${withParticle(shared, '이', '가')} 그룹에서 빠져요`];
  if (spent) return [withParticle(spent, '이', '가'), '그룹에서 빠져요'];
  if (shared) return [`${withParticle(shared, '이', '가')} 그룹에서 빠져요`];

  return [`지금까지 ${subject}공유한 지출은 없어요`];
}

export function leaveLines({
  who,
  count,
  amount = 0,
  cards = 0,
  assets = 0,
  nextAdmin,
  last,
}: LeaveImpact): string {
  const lines = spentLines(who ? `${who}님이 ` : '', count, amount, assets);
  if (cards > 0) lines.push(`자동 공유 카드 ${cards}장도 꺼져요`);
  if (last) lines.push('남은 멤버가 없어 그룹이 사라져요');
  else if (nextAdmin) lines.push(`관리자는 ${nextAdmin}님이 맡아요`);
  lines.push(`${who ? `${who}님` : '내'} 가계부 기록은 그대로 남아요`);

  return lines.join('\n');
}

export function memberName(members: readonly Member[], id: string): string {
  return members.find((m) => m.id === id)?.name ?? '나간 멤버';
}

export function nextAdmin(members: readonly Member[], leaving: string): Member[] {
  const rest = members.filter((m) => m.id !== leaving);
  if (rest.length === 0 || rest.some((m) => m.role === 'admin')) return rest;

  const oldest = [...rest].sort((a, b) => ((a.joinedAt ?? '') < (b.joinedAt ?? '') ? -1 : 1))[0];

  return rest.map((m) => (m.id === oldest.id ? { ...m, role: 'admin' as const } : m));
}

export function handover(members: readonly Member[], leaving: string): { nextAdmin?: string; last: boolean } {
  const rest = nextAdmin(members, leaving);
  if (rest.length === 0) return { last: true };
  const wasAdmin = members.find((m) => m.id === leaving)?.role === 'admin';
  const others = members.some((m) => m.id !== leaving && m.role === 'admin');
  if (!wasAdmin || others) return { last: false };

  return { last: false, nextAdmin: rest.find((m) => m.role === 'admin')?.name };
}

export function hoursLeft(iso: string, now = new Date()): number {
  return Math.max(0, Math.floor((new Date(iso).getTime() - now.getTime()) / 3_600_000));
}

export function isLive(iso: string, now = new Date()): boolean {
  return new Date(iso).getTime() > now.getTime();
}

export function leftLine(iso: string, now = new Date()): string {
  const h = hoursLeft(iso, now);
  if (h > 0) return `${h}시간 남음`;
  const m = Math.max(1, Math.floor((new Date(iso).getTime() - now.getTime()) / 60_000));

  return `${m}분 남음`;
}

export function expiryLine(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  const min = d.getMinutes();
  const time = `${h < 12 ? '오전' : '오후'} ${h % 12 === 0 ? 12 : h % 12}시${min > 0 ? ` ${min}분` : ''}`;

  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${time}`;
}

export function dayGroups(entries: readonly Entry[]): { date: string; rows: Entry[] }[] {
  const out: { date: string; rows: Entry[] }[] = [];

  for (const e of entries) {
    const last = out[out.length - 1];
    if (last && last.date === e.date) last.rows.push(e);
    else out.push({ date: e.date, rows: [e] });
  }

  return out;
}

const MEMBER_HUES: readonly Hue[] = [
  'violet',
  'cyan',
  'orange',
  'pink',
  'green',
  'blue',
  'lime',
  'purple',
  'redOrange',
  'lightBlue',
];

export function memberTint(members: readonly Member[], id: string): { tint: ColorName; soft: ColorName } {
  const others = members.filter((m) => m.id !== ME);
  const at =
    id === ME
      ? 0
      : Math.max(
          0,
          others.findIndex((m) => m.id === id),
        ) + 1;
  const hue = MEMBER_HUES[at % MEMBER_HUES.length];

  return { tint: hueName(hue), soft: hueName(hue, 'Soft') };
}

export function inviteToken(text: string): string {
  const trimmed = text.trim();
  const match = /[?&]token=([^&#\s]+)/.exec(trimmed);

  return match ? decodeURIComponent(match[1]) : trimmed;
}
