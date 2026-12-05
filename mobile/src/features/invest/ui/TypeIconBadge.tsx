import { useColors } from "@/shared/theme";
import {
  IconBadge,
  IconBank,
  IconCertificate,
  IconDiamond,
  IconGlobe,
  IconGraduation,
  IconHome,
  IconLock,
  IconPersons,
  IconPresentation,
  IconStar,
  IconTag,
  IconThunder,
  IconUmbrella,
  IconWallet,
} from "@/shared/ui";

import type { TypeIcon } from "../model/product";

const ICON = {
  wallet: IconWallet,
  bank: IconBank,
  lock: IconLock,
  graduation: IconGraduation,
  home: IconHome,
  umbrella: IconUmbrella,
  persons: IconPersons,
  tag: IconTag,
  chart: IconPresentation,
  globe: IconGlobe,
  certificate: IconCertificate,
  diamond: IconDiamond,
  thunder: IconThunder,
  star: IconStar,
} as const;

export function TypeIconBadge({ icon }: { icon: TypeIcon }) {
  const c = useColors();
  const Icon = ICON[icon];

  return (
    <IconBadge>
      <Icon size={20} color={c.inkSoft} />
    </IconBadge>
  );
}
