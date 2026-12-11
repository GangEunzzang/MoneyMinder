import type { KeywordGroup } from './keywords';

const strings = (v: unknown): string[] | null =>
  Array.isArray(v) && v.every((x) => typeof x === 'string') ? v : null;

/** 서버 응답을 표로 읽는다. 모양이 하나라도 어긋나면 통째로 버린다 — 반쪽 표보다 기본표가 낫다. */
export function readKeywords(raw: unknown): { version: string; groups: KeywordGroup[] } | null {
  if (!raw || typeof raw !== 'object') return null;
  const { version, groups } = raw as { version?: unknown; groups?: unknown };
  if (typeof version !== 'string' || !version || !Array.isArray(groups) || groups.length === 0) return null;

  const read: KeywordGroup[] = [];
  for (const g of groups) {
    const { categoryCode, labels, words } = (g ?? {}) as Record<string, unknown>;
    const l = strings(labels);
    const w = strings(words);
    if (typeof categoryCode !== 'string' || !l || !w) return null;
    read.push({ categoryId: categoryCode, labels: l, words: w });
  }

  return { version, groups: read };
}
