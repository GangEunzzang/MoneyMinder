import { ApiError, type ServerGroupRecord } from '@/shared/lib/api';

import { failureStatus } from '../model/remote';
import { inviteToken, leaveLines, OTHER_ID } from '../model/view';
import {
  personId,
  resolveCategory,
  toAsset,
  toAssetKind,
  toBudgetStatus,
  toEntry,
  toGroupBudget,
  toGroupSummary,
  toLeaveImpact,
  toMember,
} from './server';

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));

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

const known: Record<string, string> = { DC006: 'food', UC1: 'mine-1' };
const idOfCode = (code: string) => known[code] ?? null;
const resolve = (code: string, name: string) => resolveCategory(code, name, idOfCode);

describe('공유 서버 응답 → 화면 모델', () => {
  it('내 서버 사용자 id 는 ME 로 바꾼다', () => {
    expect(personId(5, 5)).toBe('me');
    expect(personId(2, 5)).toBe('2');
    expect(toMember({ userId: 5, nickname: '머니', role: 'ADMIN' }, 5)).toEqual({ id: 'me', name: '머니', role: 'admin' });
    expect(toMember({ userId: 6, nickname: '사용자 0006', role: 'MEMBER', guest: true }, 5)).toEqual({
      id: '6',
      name: '사용자 0006',
      role: 'member',
      guest: true,
    });
  });

  it('카테고리는 코드로만 찾는다 — 기본 · 내 카테고리는 내 것으로, 남이 만든 것은 그 사람 이름으로', () => {
    expect(resolve('DC006', '식비')).toEqual({ categoryId: 'food' });
    expect(resolve('UC1', '아무거나')).toEqual({ categoryId: 'mine-1' });
    expect(resolve('UC9', '식비')).toEqual({ categoryId: 'etc', custom: { label: '식비' } });
  });

  it('그룹 예산의 카테고리별 사용은 서버 집계 그대로, 「그 외」는 따로 표시한다', () => {
    const usage = toGroupBudget(
      {
        groupId: 1,
        year: 2026,
        month: 12,
        myRole: 'ADMIN',
        budget: { amount: 100_000, spent: 30_000, remaining: 70_000, percentUsed: 30, daysLeft: 18 },
        expenseCount: 3,
        sharedIncome: 0,
        categories: [
          { categoryCode: 'DC006', categoryName: '식비', amount: 20_000, count: 1, percent: 67 },
          { categoryCode: 'DC015', categoryName: '여가/유흥', amount: 5_000, count: 1, percent: 17 },
          { categoryCode: 'OTHERS', categoryName: '그 외', amount: 5_000, count: 1, percent: 17 },
        ],
      },
      idOfCode,
    );

    expect(usage.categories).toEqual([
      { key: 'DC006', id: 'food', label: '식비', count: 1, amount: 20_000, share: 67 },
      { key: 'DC015', id: 'etc', label: '여가/유흥', count: 1, amount: 5_000, share: 17 },
      { key: 'OTHERS', id: OTHER_ID, label: '그 외', count: 1, amount: 5_000, share: 17 },
    ]);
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
  it('서버가 답하지 않으면 연결 문제, 없거나 끊긴 것은 없음, 그 밖은 실패', () => {
    expect(failureStatus(new Error('서버가 응답하지 않아요'))).toBe('offline');
    for (const status of [400, 404, 410]) expect(failureStatus(new ApiError(status, 'x'))).toBe('missing');
    expect(failureStatus(new ApiError(500, 'x'))).toBe('error');
  });

  it('초대 링크를 통째로 붙여도 토큰만 꺼낸다', () => {
    expect(inviteToken(' moneyminder://together/join?token=abc%2B1&x=1 ')).toBe('abc+1');
    expect(inviteToken('abc')).toBe('abc');
  });

  it('나가기 미리보기를 승인 시안 문구로 옮기고, 0인 줄과 맞지 않는 관리자 줄은 뺀다', () => {
    const preview = {
      sharedExpenseCount: 10,
      sharedExpenseTotal: 782_400,
      sharedAssetCount: 1,
      autoShareCardCount: 1,
      nextAdminName: '지민',
      groupWillBeDeleted: false,
    };
    const kicked = { ...preview, sharedExpenseCount: 7, sharedExpenseTotal: 843_400, autoShareCardCount: 0 };
    const last = { ...preview, sharedAssetCount: 0, autoShareCardCount: 0, nextAdminName: null, groupWillBeDeleted: true };

    expect(leaveLines(toLeaveImpact(preview))).toBe(
      '지금까지 공유한 지출 10건 · 782,400원,\n공유한 자산 1개가 그룹에서 빠져요\n자동 공유 카드 1장도 꺼져요\n관리자는 지민님이 맡아요\n내 가계부 기록은 그대로 남아요',
    );
    expect(leaveLines(toLeaveImpact({ ...kicked, nextAdminName: null }, '지민'))).toBe(
      '지금까지 지민님이 공유한 지출 7건 · 843,400원,\n공유한 자산 1개가 그룹에서 빠져요\n지민님 가계부 기록은 그대로 남아요',
    );
    expect(leaveLines(toLeaveImpact(last))).toBe(
      '지금까지 공유한 지출 10건 · 782,400원이\n그룹에서 빠져요\n남은 멤버가 없어 그룹이 사라져요\n내 가계부 기록은 그대로 남아요',
    );
  });
});
