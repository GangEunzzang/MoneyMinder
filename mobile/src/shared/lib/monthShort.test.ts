import { monthShort } from './format';

describe('monthShort', () => {
  const now = new Date(2026, 11, 16);

  it('올해는 달만 적는다', () => {
    expect(monthShort('2026-12', now)).toBe('12월');
    expect(monthShort('2026-01', now)).toBe('1월');
  });

  it('다른 해는 연도를 함께 적는다', () => {
    expect(monthShort('2025-12', now)).toBe('2025년 12월');
  });
});
