import type { CategoryInput, ServerCategory } from '@/shared/lib/api';

import { CATEGORY_ICONS, CATEGORY_TINTS, type Category, type IconKey, TINT_CHOICES, tintPair } from './model';

/** 서버는 tint 만 안다. 짝인 tintSoft 는 여기서 되찾는다. */
function tintOf(color: string | null): Pick<Category, 'tint' | 'tintSoft'> {
  const tint = [...CATEGORY_TINTS.map((t) => t.tint), ...TINT_CHOICES].find((t) => t === color);

  return tint ? tintPair(tint) : CATEGORY_TINTS[0];
}

function iconOf(icon: string | null): IconKey {
  return CATEGORY_ICONS.includes(icon as IconKey) ? (icon as IconKey) : 'wallet';
}

export function toAppCategory(server: ServerCategory, id: string): Category {
  return {
    id,
    label: server.categoryName,
    icon: iconOf(server.icon),
    ...tintOf(server.color),
    ...(server.categoryType === 'INCOME' ? { income: true } : {}),
    ...(server.clientKey ? { clientKey: server.clientKey } : {}),
  };
}

export function toCategoryInput(category: Category): CategoryInput {
  return {
    categoryName: category.label,
    categoryType: category.income ? 'INCOME' : 'EXPENSE',
    description: category.label,
    icon: category.icon,
    color: category.tint,
    ...(category.clientKey ? { clientKey: category.clientKey } : {}),
  };
}
