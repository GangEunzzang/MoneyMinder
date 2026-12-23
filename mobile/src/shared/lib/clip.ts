/** 서버가 받는 길이. 서버는 글자를 UTF-16 단위로 센다. */
export const LIMIT = { memo: 1000, merchant: 1000, name: 255 } as const;

/** 앞에서부터 max 까지만 남긴다. 이모지는 반으로 자르지 않는다. */
export function clip(text: string, max: number): string {
  const cut = text.slice(0, max);

  return text.length > max && /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}
