import type { ServerMissionMark } from '@/shared/lib/api';

/** 사용자가 남긴 표시. 거래에서 다시 계산할 수 없어 계정에 따로 저장한다. */
export type Marks = {
  confirmedDays: string[];
  celebrated: string[];
  badges: string[];
};

const SERVER_KIND = { day: 'CONFIRMED_DAY', done: 'CELEBRATION', badge: 'BADGE' } as const;

type Prefix = keyof typeof SERVER_KIND;

export const REMINDER_ID = 'remind';

export const dayMark = (dateKey: string) => `day:${dateKey}`;
export const celebrationMark = (key: string) => `done:${key}`;
export const badgeMark = (id: string) => `badge:${id}`;

export function markIds({ confirmedDays, celebrated, badges }: Marks): string[] {
  return [...confirmedDays.map(dayMark), ...celebrated.map(celebrationMark), ...badges.map(badgeMark)];
}

export function fromMarkIds(ids: readonly string[]): Marks {
  const keysOf = (prefix: Prefix) =>
    ids.filter((id) => id.startsWith(`${prefix}:`)).map((id) => id.slice(prefix.length + 1));

  return { confirmedDays: keysOf('day').sort(), celebrated: keysOf('done'), badges: keysOf('badge') };
}

export function toMarkId({ kind, key }: ServerMissionMark): string {
  const prefix = (Object.keys(SERVER_KIND) as Prefix[]).find((p) => SERVER_KIND[p] === kind);

  return `${prefix}:${key}`;
}

export function toServerMark(id: string): ServerMissionMark {
  const at = id.indexOf(':');

  return { kind: SERVER_KIND[id.slice(0, at) as Prefix], key: id.slice(at + 1) };
}
