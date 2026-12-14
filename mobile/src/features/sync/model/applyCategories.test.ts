import { SEED_CATEGORIES } from '@/entities/category/model';
import { useCategoryStore } from '@/entities/category/store';
import type { ServerCategory } from '@/shared/lib/api';

import { applyCategories } from './useServerSync';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const custom = (categoryId: number, categoryCode: string, categoryName: string): ServerCategory => ({
  categoryId,
  categoryCode,
  categoryName,
  categoryType: 'EXPENSE',
  description: categoryName,
  icon: 'health',
  color: 'red',
  isCustom: true,
});

const ids = () => useCategoryStore.getState().categories.map((c) => c.id);

describe('서버 카테고리로 목록 맞추기', () => {
  it('기본 카테고리는 기기 것을 두고, 이어 둔 옛 사본 코드는 버린다', () => {
    const renamed = SEED_CATEGORIES.map((c) => (c.id === 'food' ? { ...c, label: '밥값' } : c));
    useCategoryStore.setState({
      categories: [...renamed, { id: 'pet', label: '반려동물', icon: 'health', tint: 'red', tintSoft: 'redSoft' }],
      server: { food: { id: 1, code: 'CC-FOOD' }, pet: { id: 2, code: 'CC-PET' } },
    });

    applyCategories([custom(2, 'CC-PET', '반려동물')]);

    const state = useCategoryStore.getState();
    expect(ids()).toEqual([...SEED_CATEGORIES.map((c) => c.id), 'pet']);
    expect(state.categories[0].label).toBe('밥값');
    expect(state.server).toEqual({ pet: { id: 2, code: 'CC-PET' } });
  });

  it('기본 카테고리까지 서버에서 받아 온 기기는 합쳐진 사본을 버리고 기본 카테고리를 되찾는다', () => {
    useCategoryStore.setState({
      categories: [
        { id: 's10', label: '식비', icon: 'utensils', tint: 'violet', tintSoft: 'violetSoft' },
        { id: 's11', label: '반려동물', icon: 'health', tint: 'red', tintSoft: 'redSoft' },
      ],
      server: { s10: { id: 10, code: 'CC-10' }, s11: { id: 11, code: 'CC-11' } },
    });

    applyCategories([custom(11, 'CC-11', '반려동물')]);

    expect(ids()).toEqual([...SEED_CATEGORIES.map((c) => c.id), 's11']);
  });

  it('아직 못 올린 내 카테고리는 남긴다', () => {
    useCategoryStore.setState({
      categories: [...SEED_CATEGORIES, { id: 'c-new', label: '부업', icon: 'wallet', tint: 'mint', tintSoft: 'mintSoft' }],
      server: {},
    });

    applyCategories([]);

    expect(ids()).toEqual([...SEED_CATEGORIES.map((c) => c.id), 'c-new']);
  });
});
