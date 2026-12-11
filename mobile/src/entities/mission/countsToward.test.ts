import { countsToward, findMission } from './model';

describe('countsToward', () => {
  const delivery = findMission('delivery-cut')!;
  const cafe = findMission('cafe-diet')!;

  it('배달 줄이기는 식비 전체가 아니라 배달 앱 결제만 센다', () => {
    expect(countsToward(delivery, { categoryId: 'food', merchant: '배달의민족' })).toBe(true);
    expect(countsToward(delivery, { categoryId: 'food', merchant: '쿠팡이츠 강남점' })).toBe(true);
    expect(countsToward(delivery, { categoryId: 'food', merchant: '김밥천국' })).toBe(false);
  });

  it('가게 목록이 없는 미션은 카테고리로 센다', () => {
    expect(countsToward(cafe, { categoryId: 'cafe', merchant: '스타벅스' })).toBe(true);
    expect(countsToward(cafe, { categoryId: 'food', merchant: '스타벅스' })).toBe(false);
  });
});
