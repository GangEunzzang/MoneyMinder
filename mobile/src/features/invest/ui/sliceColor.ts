import type { ColorName } from "@/shared/theme";

const COLORS: ColorName[] = [
  "brandFill",
  "accentViolet",
  "positive",
  "caution",
];

export function sliceColor(index: number): ColorName {
  return COLORS[index % COLORS.length];
}
