import { StyleSheet, View } from 'react-native';

import { useColors } from '../theme';

const OPACITY = { light: 0.09, normal: 0.12, strong: 0.18 } as const;

export function PressOverlay({
  pressed,
  strength = 'normal',
  color,
  radius = 0,
  bleed = 0,
}: {
  pressed: boolean;
  strength?: keyof typeof OPACITY;
  color?: string;
  radius?: number;
  bleed?: number;
}) {
  const c = useColors();

  if (!pressed) return null;

  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          left: -bleed,
          right: -bleed,
          borderRadius: radius,
          backgroundColor: color ?? c.ink,
          opacity: OPACITY[strength],
        },
      ]}
    />
  );
}
