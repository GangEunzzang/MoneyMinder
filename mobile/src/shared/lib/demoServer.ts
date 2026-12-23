import type {
  ServerAsset,
  ServerGroupBudgetUsage,
  ServerGroupHome,
  ServerGroupRecord,
  ServerMyShareGroup,
  ServerShareGroupSummary,
} from './api';

/** 웹 데모에서 보여 주는 예시 공유 그룹과 자산. 읽기만 된다. */

export const DEMO_USER_ID = 1;

const PARTNER_ID = 2;
const GROUP_ID = 1;
const GROUP_NAME = '우리 집';
const BUDGET = 1_500_000;
const NAMES: Record<number, string> = { [DEMO_USER_ID]: '머니', [PARTNER_ID]: '지민' };

type Row = [day: number, amount: number, code: string, category: string, merchant: string, by: number];

const ROWS: Row[] = [
  [1, 32_400, 'DC006', '식비', '마켓컬리', DEMO_USER_ID],
  [3, 248_300, 'DC010', '생활', '아파트 관리비', PARTNER_ID],
  [5, 87_600, 'DC006', '식비', '이마트', DEMO_USER_ID],
  [7, 46_000, 'DC006', '식비', '본죽', DEMO_USER_ID],
  [9, 82_000, 'DC006', '식비', '홈플러스', PARTNER_ID],
  [11, 65_000, 'DC007', '교통', '주유소', DEMO_USER_ID],
  [13, 11_500, 'DC018', '카페·간식', '투썸플레이스', PARTNER_ID],
  [16, 54_200, 'DC006', '식비', '이마트', PARTNER_ID],
  [19, 23_000, 'DC019', '쇼핑', '다이소', PARTNER_ID],
  [22, 38_500, 'DC006', '식비', '배달의민족', DEMO_USER_ID],
  [25, 71_300, 'DC006', '식비', '홈플러스', PARTNER_ID],
  [28, 14_000, 'DC014', '의료·건강', '온누리약국', DEMO_USER_ID],
];

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (year: number, month: number, day: number) => `${year}-${pad(month)}-${pad(day)}`;
const sum = (records: ServerGroupRecord[]) => records.reduce((total, r) => total + r.amount, 0);
const lastDay = (year: number, month: number) => new Date(year, month, 0).getDate();

function records(year: number, month: number, now: Date): ServerGroupRecord[] {
  const today = ymd(now.getFullYear(), now.getMonth() + 1, now.getDate());

  return ROWS.map(([day, amount, categoryCode, categoryName, merchant, by], i) => ({
    accountId: year * 10_000 + month * 100 + i,
    amount,
    transactionDate: ymd(year, month, day),
    categoryCode,
    categoryName,
    categoryType: 'EXPENSE' as const,
    defaultCategory: true,
    merchant,
    sharerUserId: by,
    sharerName: NAMES[by],
  }))
    .filter((r) => r.transactionDate <= today)
    .reverse();
}

function budgetStatus(year: number, month: number, now: Date) {
  const spent = sum(records(year, month, now));
  const current = year === now.getFullYear() && month === now.getMonth() + 1;

  return {
    amount: BUDGET,
    spent,
    remaining: BUDGET - spent,
    percentUsed: Math.floor((spent / BUDGET) * 100),
    daysLeft: current ? lastDay(year, month) - now.getDate() + 1 : 0,
  };
}

function members(now: Date): ServerShareGroupSummary['members'] {
  const joinedAt = `${ymd(now.getFullYear(), now.getMonth() + 1, 1)}T00:00:00`;

  return [
    { userId: DEMO_USER_ID, nickname: NAMES[DEMO_USER_ID], role: 'ADMIN', joinedAt, guest: false },
    { userId: PARTNER_ID, nickname: NAMES[PARTNER_ID], role: 'MEMBER', joinedAt, guest: false },
  ];
}

function myAsset(now: Date): ServerAsset {
  return {
    assetId: 1,
    name: '생활비 통장',
    amount: 1_840_000,
    asOf: ymd(now.getFullYear(), now.getMonth() + 1, 1),
    kind: 'BANK',
  };
}

function home(year: number, month: number, now: Date): ServerGroupHome {
  const mine = myAsset(now);

  return {
    groupId: GROUP_ID,
    name: GROUP_NAME,
    myRole: 'ADMIN',
    memberCount: 2,
    members: members(now),
    year,
    month,
    budget: budgetStatus(year, month, now),
    recentExpenses: records(year, month, now).slice(0, 5),
    autoShareCards: [],
    sharedAssets: [
      { ...mine, ownerUserId: DEMO_USER_ID, ownerName: NAMES[DEMO_USER_ID] },
      { ...mine, assetId: 2, name: '여행 적금', amount: 2_400_000, kind: 'SAVINGS', ownerUserId: PARTNER_ID, ownerName: NAMES[PARTNER_ID] },
    ],
  };
}

function usage(year: number, month: number, now: Date): ServerGroupBudgetUsage {
  const all = records(year, month, now);
  const total = sum(all);
  const codes = [...new Set(all.map((r) => r.categoryCode))];

  return {
    groupId: GROUP_ID,
    year,
    month,
    myRole: 'ADMIN',
    budget: budgetStatus(year, month, now),
    expenseCount: all.length,
    sharedIncome: 0,
    categories: codes
      .map((categoryCode) => {
        const rows = all.filter((r) => r.categoryCode === categoryCode);
        const amount = sum(rows);

        return {
          categoryCode,
          categoryName: rows[0].categoryName,
          amount,
          count: rows.length,
          percent: Math.round((amount / total) * 100),
        };
      })
      .sort((a, b) => b.amount - a.amount),
  };
}

/** 예시가 없는 주소는 undefined. 그때는 연결이 끊긴 것처럼 다룬다. */
export function demoAnswer(method: string, path: string, now = new Date()): unknown {
  if (method !== 'GET') return undefined;

  const [route, query = ''] = path.replace('/api/v1/', '').split('?');
  const param = (name: string) => Number(new RegExp(`(?:^|&)${name}=(\\d+)`).exec(query)?.[1]);
  const group = `share-groups/${GROUP_ID}`;
  const budgetMonth = /^share-groups\/1\/budgets\/(\d{4})-(\d{2})$/.exec(route);

  if (budgetMonth) return usage(Number(budgetMonth[1]), Number(budgetMonth[2]), now);

  switch (route) {
    case 'share-groups':
      return [
        {
          groupId: GROUP_ID,
          name: GROUP_NAME,
          memberCount: 2,
          myRole: 'ADMIN',
          remainingBudget: budgetStatus(now.getFullYear(), now.getMonth() + 1, now).remaining,
        },
      ] satisfies ServerMyShareGroup[];
    case group:
      return { groupId: GROUP_ID, name: GROUP_NAME, memberCount: 2, myRole: 'ADMIN', members: members(now) } satisfies ServerShareGroupSummary;
    case `${group}/home`:
      return home(param('year'), param('month'), now);
    case `${group}/records`:
      return records(param('year'), param('month'), now);
    case 'assets':
      return { total: myAsset(now).amount, assets: [myAsset(now)] };
    case 'assets/1':
      return myAsset(now);
    case 'assets/1/shares':
      return [{ groupId: GROUP_ID, groupName: GROUP_NAME, shared: true }];
    case 'asset-shares':
      return [{ assetId: 1, groupIds: [GROUP_ID] }];
    default:
      return undefined;
  }
}
