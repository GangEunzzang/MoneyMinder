/** YYYY-MM-DD → 2026년 12월 6일 */
export function koreanDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);

  return `${y}년 ${m}월 ${d}일`;
}
