import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { api, ApiError, type ServerCategory } from '@/shared/lib/api';
import { createWithKey, newClientKey } from '@/shared/lib/clientKey';
import { persistStorage } from '@/shared/lib/storage';
import {
  edited,
  forget,
  hasEdit,
  push,
  registerSender,
  removed,
  removedUnsaved,
  retryPartial,
  type SendContext,
  type Sent,
} from '@/entities/unsent/store';

import { type Category, findCategory, SEED_CATEGORIES } from './model';
import { toCategoryInput } from './serverAdapter';

/** 서버에 올라간 카테고리의 좌표. 수정·삭제는 id 로, 거래는 code 로 물고 간다. */
type ServerRef = { id: number; code: string };

type State = {
  categories: Category[];
  server: Record<string, ServerRef>;
};

type Actions = {
  add: (c: Omit<Category, 'id'>) => void;
  update: (id: string, patch: Partial<Omit<Category, 'id'>>) => void;
  /** 기록은 남기고 분류만 끊는다 — 과거 내역이 사라지면 가계부가 망가진다. */
  remove: (id: string) => void;
  linkServer: (map: Record<string, ServerRef>) => void;
};

const SEED_IDS = new Set(SEED_CATEGORIES.map((c) => c.id));

const removeListeners: ((id: string) => void)[] = [];

export function onCategoryRemoved(listener: (id: string) => void): void {
  removeListeners.push(listener);
}

/** 서버에서 지운 카테고리를 같은 키로 다시 만들려 했다. */
const GONE = 410;

let seq = 0;

function nextId(): string {
  seq += 1;

  return `c${Date.now().toString(36)}-${seq}`;
}

export const useCategoryStore = create<State & Actions>()(
  persist(
    (set, get) => ({
      categories: [...SEED_CATEGORIES],
      server: {},

      add: (c) => {
        const local = { ...c, id: nextId(), clientKey: newClientKey() };
        set((s) => ({ categories: [...s.categories, local] }));

        void edited('category', local.id);
      },

      update: (id, patch) => {
        const current = get().categories.find((c) => c.id === id);
        if (!current) return;

        const next = { ...current, ...patch };
        set((s) => ({ categories: s.categories.map((c) => (c.id === id ? next : c)) }));

        // 기본 카테고리는 모두가 함께 쓰는 서버 행이라 이름 · 색을 바꿔도 이 기기에만 남는다.
        if (!SEED_IDS.has(id)) void edited('category', id);
      },

      remove: (id) => {
        const ref = get().server[id];
        const clientKey = get().categories.find((c) => c.id === id)?.clientKey;

        set((s) => {
          const server = { ...s.server };
          delete server[id];

          return { categories: s.categories.filter((c) => c.id !== id), server };
        });

        if (ref) void removed('category', ref.id, id);
        else removedUnsaved('category', id, clientKey);
        removeListeners.forEach((listener) => listener(id));
      },

      linkServer: (map) => set((s) => ({ server: { ...s.server, ...map } })),
    }),
    { name: 'moneyminder.categories.v1', storage: persistStorage },
  ),
);

/** 직접 만들었는데 서버에 아직 없는 카테고리인가. */
export function categoryUnsent(id: string): boolean {
  const { categories, server } = useCategoryStore.getState();

  return !SEED_IDS.has(id) && server[id] == null && categories.some((c) => c.id === id);
}

/** 거래보다 먼저 올린다. 거래가 이 카테고리의 코드를 물고 간다. */
export function sendCategory(id: string): Promise<unknown> {
  return hasEdit('category', id) ? push('category', id) : edited('category', id);
}

async function send(id: string, context: SendContext): Promise<Sent> {
  const wanted = useCategoryStore.getState().categories.find((c) => c.id === id);
  if (!wanted || SEED_IDS.has(id)) return;

  const ref = useCategoryStore.getState().server[id];
  if (ref) {
    await api.categories.update(ref.id, toCategoryInput(wanted));

    return;
  }

  let saved = context.tried && !wanted.clientKey ? await adopt(wanted) : null;
  if (context.stale()) return;

  if (!saved) {
    const keyed = wanted.clientKey ? wanted : { ...wanted, clientKey: newClientKey() };

    if (keyed !== wanted) replaceCategory(id, (c) => ({ ...c, clientKey: keyed.clientKey }));
    try {
      saved = await createWithKey(() => api.categories.create(toCategoryInput(keyed)));
    } catch (error) {
      if (!context.stale() && error instanceof ApiError && error.status === GONE) {
        dropLocally(id);

        return;
      }

      throw error;
    }
  }
  if (context.stale()) return;

  if (!useCategoryStore.getState().categories.some((c) => c.id === id)) {
    void removed('category', saved.categoryId, id, saved.clientKey);

    return;
  }

  useCategoryStore.getState().linkServer({ [id]: { id: saved.categoryId, code: saved.categoryCode } });
  setTimeout(retryPartial, 0);
}

function replaceCategory(id: string, change: (c: Category) => Category): void {
  useCategoryStore.setState((s) => ({ categories: s.categories.map((c) => (c.id === id ? change(c) : c)) }));
}

/** 키 없이 만들던 앱이 답을 잃은 것을 서버에서 찾아 잇는다. */
async function adopt(category: Category): Promise<ServerCategory | null> {
  const input = toCategoryInput(category);
  const taken = new Set(Object.values(useCategoryStore.getState().server).map((ref) => ref.id));
  const found = (await api.categories.list()).find(
    (c) =>
      c.isCustom &&
      !c.clientKey &&
      !taken.has(c.categoryId) &&
      c.categoryType === input.categoryType &&
      c.categoryName.trim() === input.categoryName.trim(),
  );

  return found ? api.categories.update(found.categoryId, input) : null;
}

registerSender('category', {
  send,
  remove: (serverId) => api.categories.remove(serverId),
  removeByKey: async (clientKey) => {
    const found = (await api.categories.list()).find((c) => c.clientKey === clientKey);

    if (found) await api.categories.remove(found.categoryId);
  },
  exists: (id) => useCategoryStore.getState().server[id] != null,
});

export function useCategories(): Category[] {
  return useCategoryStore((s) => s.categories);
}

/** 화면 한 곳에서 카테고리 하나만 필요할 때. */
export function useCategory(id: string): Category {
  return useCategoryStore((s) => findCategory(s.categories, id));
}

export function serverCodeOf(categoryId: string): string | null {
  return useCategoryStore.getState().server[categoryId]?.code ?? null;
}

export function categoryIdOfCode(code: string): string | null {
  const found = Object.entries(useCategoryStore.getState().server).find(
    ([, ref]) => ref.code === code,
  );

  return found ? found[0] : null;
}

/** 목록에 없는 id 는 null — 지워졌거나 다른 기기에서 온 옛 id 다. */
export function isIncomeCategory(categoryId: string): boolean | null {
  const found = useCategoryStore.getState().categories.find((c) => c.id === categoryId);

  return found ? found.income === true : null;
}

function dropLocally(id: string): void {
  forget('category', id);
  useCategoryStore.setState((s) => {
    const { [id]: _gone, ...server } = s.server;

    return { categories: s.categories.filter((c) => c.id !== id), server };
  });
  removeListeners.forEach((listener) => listener(id));
}

/** 다른 기기에서 지운 카테고리면 이 기기에서도 없앤다. 그 카테고리의 기록은 기타로 간다. */
export async function dropIfDeleted(id: string): Promise<boolean> {
  const ref = useCategoryStore.getState().server[id];
  if (!ref || SEED_IDS.has(id)) return false;
  if ((await api.categories.list()).some((c) => c.categoryId === ref.id)) return false;

  dropLocally(id);

  return true;
}
