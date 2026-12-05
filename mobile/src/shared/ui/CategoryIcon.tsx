import type { ComponentProps } from 'react';

import type { ColorName } from '../theme';
import { useColors } from '../theme';
import { IconBus, IconCard, IconPlane, IconScissors, IconUtensils } from './icons';
import { IconBadge } from './ListRow';
import {
  IconBag,
  IconBook,
  IconCafe,
  IconFilm,
  IconHealth,
  IconHome,
  IconPhone,
  IconRepeat,
  IconTv,
  IconWallet,
} from './montage-icons';

const MAP = {
  cafe: IconCafe,
  utensils: IconUtensils,
  bus: IconBus,
  bag: IconBag,
  repeat: IconRepeat,
  wallet: IconWallet,
  card: IconCard,
  film: IconFilm,
  health: IconHealth,
  book: IconBook,
  house: IconHome,
  phone: IconPhone,
  scissors: IconScissors,
  plane: IconPlane,
  tv: IconTv,
} as const;

export type IconKey = keyof typeof MAP;

export function CategoryIcon({
  icon,
  tint = 'inkSoft',
  tintSoft = 'fill',
  size = 36,
  round,
  dimmed,
}: {
  icon: IconKey;
  tint?: ColorName;
  tintSoft?: ColorName;
  size?: number;
  round?: ComponentProps<typeof IconBadge>['round'];
  dimmed?: boolean;
}) {
  const c = useColors();
  const Cmp = MAP[icon] ?? IconWallet;

  return (
    <IconBadge tone={tintSoft} size={size} round={round} dimmed={dimmed}>
      <Cmp size={Math.round(size * 0.56)} color={c[tint]} />
    </IconBadge>
  );
}
