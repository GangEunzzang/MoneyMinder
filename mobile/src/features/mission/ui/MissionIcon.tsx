import type { MissionId, MissionSpec } from '@/entities/mission/model';
import { useColors } from '@/shared/theme';
import { IconBadge, IconCafe, IconClock, IconFlame, IconRepeat, IconUtensils, IconWallet } from '@/shared/ui';

const ICON: Record<MissionId, typeof IconCafe> = {
  'no-spend': IconFlame,
  'cafe-diet': IconCafe,
  'budget-keep': IconWallet,
  'delivery-cut': IconUtensils,
  'fixed-cost': IconRepeat,
  'daily-budget': IconClock,
};

/** 미션마다 다른 그림. 예전엔 전부 같은 과녁에 색만 달랐다. */
export function MissionIcon({ spec, size = 40, bare }: { spec: MissionSpec; size?: number; bare?: boolean }) {
  const c = useColors();
  const Icon = ICON[spec.id];

  if (bare) return <Icon size={size} color={c[spec.tint]} />;

  return (
    <IconBadge tone={spec.tintSoft} size={size} round="pill">
      <Icon size={Math.round(size * 0.5)} color={c[spec.tint]} />
    </IconBadge>
  );
}
