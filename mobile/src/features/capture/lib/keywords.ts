import { useEffect } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { useSession } from '@/entities/session/store';
import { api } from '@/shared/lib/api';
import { persistStorage } from '@/shared/lib/storage';

import { CATEGORY_KEYWORDS, type KeywordGroup } from '../model/keywords';
import { readKeywords } from '../model/read-keywords';

type State = { version: string | null; groups: KeywordGroup[] | null };

export const useCategoryKeywords = create<State>()(
  persist(() => ({ version: null, groups: null }) as State, {
    name: 'moneyminder.category-keywords.v1',
    storage: persistStorage,
  }),
);

export function currentKeywords(): readonly KeywordGroup[] {
  return useCategoryKeywords.getState().groups ?? CATEGORY_KEYWORDS;
}

export async function refreshKeywords(): Promise<void> {
  try {
    const latest = await api.categories.keywordsVersion();
    const version = (latest as { version?: unknown } | null)?.version;
    if (typeof version === 'string' && version === useCategoryKeywords.getState().version) return;

    const table = readKeywords(await api.categories.keywords());
    if (table) useCategoryKeywords.setState(table);
  } catch {
    // 마지막으로 받은 표, 없으면 앱에 든 기본표로 계속 간다.
  }
}

/** 로그인이 끝났을 때 한 번 판을 묻고, 바뀌었으면 표를 받아 둔다. 결제가 올 때는 받아 둔 표만 본다. */
export function useKeywordSync(allowed = true): void {
  const status = useSession((s) => s.status);

  useEffect(() => {
    if (allowed && status === 'connected') void refreshKeywords();
  }, [status, allowed]);
}
