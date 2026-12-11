import { CATEGORY_KEYWORDS } from './keywords';
import { readKeywords } from './read-keywords';

describe('readKeywords', () => {
  const good = { version: 'abc', groups: [{ categoryCode: 'cafe', labels: ['카페'], words: ['스타벅스'] }] };

  it('서버 모양을 앱 낱말표로 바꾼다', () => {
    expect(readKeywords(good)).toEqual({
      version: 'abc',
      groups: [{ categoryId: 'cafe', labels: ['카페'], words: ['스타벅스'] }],
    });
  });

  it('하나라도 어긋나면 통째로 버린다', () => {
    expect(readKeywords(null)).toBeNull();
    expect(readKeywords({ version: '', groups: good.groups })).toBeNull();
    expect(readKeywords({ version: 'abc', groups: [] })).toBeNull();
    expect(readKeywords({ version: 'abc', groups: [{ categoryCode: 'cafe', labels: ['카페'], words: [1] }] })).toBeNull();
  });
});

describe('기본 낱말표', () => {
  it('낱말은 대소문자를 무시해도 한 카테고리에만 있다', () => {
    const words = CATEGORY_KEYWORDS.flatMap((g) => g.words.map((w) => w.toUpperCase()));

    expect(new Set(words).size).toBe(words.length);
    expect(words.length).toBeGreaterThan(400);
  });
});
