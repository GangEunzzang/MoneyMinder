import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconProps = { size?: number; color?: string; strokeWidth?: number };

const base = (size: number) => ({ width: size, height: size, viewBox: '0 0 24 24' as const });
const stroke = (color: string, w: number) => ({
  fill: 'none' as const,
  stroke: color,
  strokeWidth: w,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
});

export function IconCard({ size = 20, color = '#171719', strokeWidth = 2 }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Rect x={2} y={5} width={20} height={14} rx={3} {...stroke(color, strokeWidth)} />
      <Path d="M2 10h20" {...stroke(color, strokeWidth)} />
    </Svg>
  );
}

export function IconChart({ size = 20, color = '#171719', strokeWidth = 2 }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Path d="M3 20V10M9 20V4M15 20v-7M21 20V8" {...stroke(color, strokeWidth)} />
    </Svg>
  );
}

export function IconBus({ size = 20, color = '#171719', strokeWidth = 2 }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Rect x={4} y={3} width={16} height={14} rx={3} {...stroke(color, strokeWidth)} />
      <Path d="M4 10h16M7 21l2-4M17 21l-2-4" {...stroke(color, strokeWidth)} />
    </Svg>
  );
}

export function IconUtensils({ size = 20, color = '#171719', strokeWidth = 2 }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Path d="M4 3v7a3 3 0 0 0 6 0V3M7 10v11" {...stroke(color, strokeWidth)} />
      <Path d="M17 3c-1.5 2-2 4-2 6h4c0-2-.5-4-2-6ZM17 9v12" {...stroke(color, strokeWidth)} />
    </Svg>
  );
}

export function IconScissors({ size = 20, color = '#171719', strokeWidth = 2 }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Circle cx={6} cy={18} r={2.5} {...stroke(color, strokeWidth)} />
      <Circle cx={18} cy={18} r={2.5} {...stroke(color, strokeWidth)} />
      <Path d="M7.7 16.3 18 4M16.3 16.3 6 4" {...stroke(color, strokeWidth)} />
    </Svg>
  );
}

export function IconPlane({ size = 20, color = '#171719', strokeWidth = 2 }: IconProps) {
  return (
    <Svg {...base(size)}>
      <Path d="M2 13.5 21.5 5 15 21l-3.5-6.5L2 13.5Z" {...stroke(color, strokeWidth)} />
    </Svg>
  );
}

