import type { Category } from '@/entities/category/model';
import { ApiError, type ServerGroupRecord } from '@/shared/lib/api';

import { failureStatus } from '../model/remote';
import { inviteToken } from '../model/view';
import {
  personId,
  resolveCategory,
  toAsset,
  toAssetKind,
  toBudgetStatus,
  toEntry,
  toGroupSummary,
  toMember,
} from './server';

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));

const categories = [
  { id: 'food', label: '식비', icon: 'utensils', tint: 'violet', tintSoft: 'violetSoft' },
] as Category[];

const record = (over: Partial<ServerGroupRecord> = {}): ServerGroupRecord => ({
  accountId: 11,
  amount: 12_000,
  transactionDate: '2026-12-10',
  categoryCode: 'UC9',
  categoryName: '식비',
  categoryType: 'EXPENSE',
  merchant: '이마트',
  sharerUserId: 2,
  sharerName: '지민',
  ...over,
});

const noOwnCode = () => null;
const resolve = (code: string, name: string) => resolveCategory(code, name, noOwnCode, categories);

describe('공유 서버 응답 → 화면 모델', () => {
  it('내 서버 사용자 id 는 ME 로 바꾼다', () => {
    expect(personId(5, 5)).toBe('me');
    expect(personId(2, 5)).toBe('2');
    expect(toMember({ userId: 5, nickname: '머니', role: 'ADMIN' }, 5)).toEqual({ id: 'me', name: '머니', role: 'admin' });
  });

  it('카테고리는 내 코드 → 같은 이름 → 그 사람 이름 순으로 찾는다', () => {
    expect(resolveCategory('UC1', '아무거나', () => 'cafe', categories)).toEqual({ categoryId: 'cafe' });
    expect(resolve('UC9', '식비')).toEqual({ categoryId: 'food' });
    expect(resolve('UC9', '반려동물')).toEqual({ categoryId: 'etc', custom: { label: '반려동물' } });
  });

  it('내 기록이면 내 가계부 거래로 이어 주고, 수입은 수입으로 둔다', () => {
    expect(toEntry(record({ sharerUserId: 5 }), 5, resolve)).toMatchObject({ by: 'me', txnId: '11' });
    const theirs = toEntry(record({ categoryType: 'INCOME', merchant: null }), 5, resolve);
    expect(theirs).toMatchObject({ by: '2', byName: '지민', type: 'income', merchant: '' });
    expect(theirs.txnId).toBeUndefined();
  });

  it('예산이 없으면 0 으로, 넘었으면 over', () => {
    expect(toBudgetStatus({ amount: null, spent: 3000, remaining: null, percentUsed: null, daysLeft: 20 })).toMatchObject(
      { budget: 0, spent: 3000, over: false, ratio: 0 },
    );
    expect(toBudgetStatus({ amount: 1000, spent: 1500, remaining: -500, percentUsed: 150, daysLeft: 3 })).toMatchObject({
      left: -500,
      over: true,
      percent: 150,
    });
  });

  it('그룹 목록 · 자산 종류를 옮긴다', () => {
    expect(
      toGroupSummary({ groupId: 3, name: '집', memberCount: 2, myRole: 'MEMBER', remainingBudget: null }),
    ).toEqual({ id: '3', name: '집', memberCount: 2, role: 'member', remainingBudget: null });
    expect(toAsset({ assetId: 1, name: '적금', amount: 10, asOf: '2026-12-01', kind: 'SAVINGS' }).icon).toBe('piggy');
    expect(toAssetKind('coins')).toBe('CASH');
  });
});

describe('공유 화면 읽기', () => {
  it('서버가 답하지 않으면 연결 문제, 404 는 없음, 그 밖은 실패', () => {
    expect(failureStatus(new Error('서버가 응답하지 않아요'))).toBe('offline');
    expect(failureStatus(new ApiError(404, 'x'))).toBe('missing');
    expect(failureStatus(new ApiError(500, 'x'))).toBe('error');
  });

  it('초대 링크를 통째로 붙여도 토큰만 꺼낸다', () => {
    expect(inviteToken(' moneyminder://together/join?token=abc%2B1&x=1 ')).toBe('abc+1');
    expect(inviteToken('abc')).toBe('abc');
  });
});
