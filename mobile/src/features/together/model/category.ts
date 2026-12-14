import { useCallback } from 'react';

import { categoryIdOfCode, useCategories } from '@/entities/category/store';

import { type CategoryResolver, resolveCategory } from '../adapter/server';

export function useCategoryResolver(): CategoryResolver {
  const categories = useCategories();

  return useCallback(
    (code: string, name: string) => resolveCategory(code, name, categoryIdOfCode, categories),
    [categories],
  );
}
