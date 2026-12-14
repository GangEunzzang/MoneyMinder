import type { Entry, Member } from './types';
import {
  byMember,
  dayGroups,
  groupSubtitle,
  hoursLeft,
  inviteLine,
  isLive,
  leftLine,
  handover,
  leaveLines,
  manWon,
  memberLine,
  memberName,
  memberTint,
  latestFirst,
  nextAdmin,
} from './view';

const entry = (over: Partial<Entry>): Entry => ({
  id: 'e',
  type: 'expense',
  amount: 1000,
  date: '2026-12-05',
  categoryId: 'food',
  merchant: '',
  by: 'me',
  byName: '머니',
  ...over,
});

const members: Member[] = [
  { id: 'me', name: '머니', role: 'admin', joinedAt: '2026-09-02' },
  { id: 'a', name: '지민', role: 'member', joinedAt: '2026-09-04' },
  { id: 'b', name: '하늘', role: 'member', joinedAt: '2026-09-01' },
];

describe('together view', () => {
  it('formats short won amounts with a spaced unit', () => {
    expect(manWon(750_000)).toBe('75만 원');
    expect(manWon(9_800)).toBe('9,800원');
    expect(manWon(10_140_000)).toBe('1,014만 원');
  });

  it('puts the newest day first, then the newest record', () => {
    const rows = latestFirst([
      entry({ id: '1', date: '2026-12-01' }),
      entry({ id: '2', date: '2026-12-09' }),
      entry({ id: '3', date: '2026-12-09' }),
    ]);
    expect(rows.map((r) => r.id)).toEqual(['3', '2', '1']);
  });

  it('describes a group row by members and money left or over', () => {
    const group = { id: 'g', name: 'n', memberCount: 2, role: 'admin' as const };
    expect(groupSubtitle({ ...group, remainingBudget: 750_000 })).toBe('2명 · 남은 예산 750,000원');
    expect(groupSubtitle({ ...group, remainingBudget: -100_000 })).toBe('2명 · 예산 100,000원 넘음');
    expect(groupSubtitle({ ...group, remainingBudget: null })).toBe('2명 · 예산 안 정함');
  });

  it('counts what leaves with a member', () => {
    const rows = [entry({ amount: 10 }), entry({ amount: 5, by: 'a' }), entry({ type: 'income', amount: 7 })];
    expect(byMember(rows, 'me')).toEqual({ count: 1, amount: 10 });
    expect(leaveLines({ count: 2, amount: 41_000, cards: 1, nextAdmin: '지민' })).toBe(
      '지금까지 공유한 지출 2건 · 41,000원이\n그룹에서 빠져요\n자동 공유 카드 1장도 꺼져요\n관리자는 지민님이 맡아요\n내 가계부 기록은 그대로 남아요',
    );
    expect(leaveLines({ who: '지민', count: 0, amount: 0, assets: 1 })).toBe(
      '공유한 자산 1개가 그룹에서 빠져요\n지민님 가계부 기록은 그대로 남아요',
    );
    expect(leaveLines({ count: 0, amount: 0, last: true })).toContain('그룹이 사라져요');
    expect(leaveLines({ cards: 1 })).toBe(
      '지금까지 공유한 지출이 모두 그룹에서 빠져요\n자동 공유 카드 1장도 꺼져요\n내 가계부 기록은 그대로 남아요',
    );
    expect(leaveLines({ who: '지민', assets: 2 })).toBe(
      '지금까지 지민님이 공유한 지출과 공유한 자산 2개가\n그룹에서 빠져요\n지민님 가계부 기록은 그대로 남아요',
    );
  });

  it('says who takes over when the only admin leaves', () => {
    expect(handover(members, 'me')).toEqual({ last: false, nextAdmin: '하늘' });
    expect(handover(members, 'a')).toEqual({ last: false });
    expect(handover(members.slice(0, 1), 'me')).toEqual({ last: true });
  });

  it('hands admin to the oldest member when the last admin leaves', () => {
    const rest = nextAdmin(members, 'me');
    expect(rest.find((m) => m.id === 'b')?.role).toBe('admin');
    expect(nextAdmin(members, 'a').find((m) => m.id === 'me')?.role).toBe('admin');
    expect(nextAdmin([members[0]], 'me')).toEqual([]);
  });

  it('names members and remaining invite hours', () => {
    expect(memberName(members, 'a')).toBe('지민');
    expect(memberName(members, 'zz')).toBe('나간 멤버');
    const now = new Date('2026-12-11T00:00:00Z');
    expect(hoursLeft('2026-12-12T00:30:00Z', now)).toBe(24);
    expect(hoursLeft('2026-12-10T00:00:00Z', now)).toBe(0);
    expect(isLive('2026-12-11T00:10:00Z', now)).toBe(true);
    expect(isLive('2026-12-10T00:00:00Z', now)).toBe(false);
    expect(leftLine('2026-12-12T00:30:00Z', now)).toBe('24시간 남음');
    expect(leftLine('2026-12-11T00:10:00Z', now)).toBe('10분 남음');
  });

  it('groups consecutive rows by day', () => {
    const days = dayGroups([entry({ id: '1' }), entry({ id: '2' }), entry({ id: '3', date: '2026-12-04' })]);
    expect(days.map((d) => d.rows.length)).toEqual([2, 1]);
  });

  it('keeps my color fixed across groups', () => {
    expect(memberTint(members, 'me').tint).toBe(memberTint([members[0]], 'me').tint);
    expect(memberTint(members, 'a').tint).not.toBe(memberTint(members, 'me').tint);
  });

  it('초대 미리보기 줄은 초대한 사람이 있으면 앞에 붙이고, 떠났으면 뺀다', () => {
    const now = new Date('2026-12-11T00:00:00Z');
    const preview = { memberCount: 4, expiresAt: '2026-12-12T21:00:00Z' };

    expect(inviteLine({ ...preview, inviterName: '박서준' }, now)).toBe('박서준님이 초대 · 멤버 4 / 10명 · 45시간 남음');
    expect(inviteLine({ ...preview, inviterName: null }, now)).toBe('멤버 4 / 10명 · 45시간 남음');
  });

  it('멤버 줄은 역할 · 참여일, 게스트면 끝에 게스트를 붙인다', () => {
    expect(memberLine({ id: 'a', name: '지민', role: 'member', joinedAt: '2026-09-04T10:00:00' })).toBe(
      '멤버 · 9월 4일 참여',
    );
    expect(memberLine({ id: 'a', name: '지민', role: 'admin', joinedAt: '2026-09-04', guest: true })).toBe(
      '관리자 · 9월 4일 참여 · 게스트',
    );
    expect(memberLine({ id: 'a', name: '지민', role: 'member', guest: true })).toBe('멤버 · 게스트');
  });
});
