import { findAppCategoryId } from '@/entities/category/serverCode';

import { type CategoryResolver, resolveCategory } from '../adapter/server';

const resolver: CategoryResolver = (code, name) => resolveCategory(code, name, findAppCategoryId);

export function useCategoryResolver(): CategoryResolver {
  return resolver;
}
