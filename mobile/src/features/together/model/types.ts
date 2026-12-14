import type { IconKey } from '@/shared/ui';

export const ME = 'me';
export const MAX_MEMBERS = 10;
export const INVITE_HOURS = 72;

export type Role = 'admin' | 'member';

export type Member = { id: string; name: string; role: Role; joinedAt?: string; guest?: boolean };

export type GroupSummary = {
  id: string;
  name: string;
  memberCount: number;
  role: Role;
  /** 이번 달 예산이 없으면 null. 넘었으면 음수. */
  remainingBudget: number | null;
};

export type CustomCategory = { label: string; icon?: IconKey };

export type Entry = {
  id: string;
  type: 'expense' | 'income';
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  categoryId: string;
  custom?: CustomCategory;
  merchant: string;
  by: string;
  byName: string;
  txnId?: string;
};

export type AssetIcon = 'bank' | 'piggy' | 'coins';

export type Asset = { id: string; name: string; amount: number; asOf: string; icon: AssetIcon };

export type GroupAsset = Asset & { by: string; byName: string };

export type BudgetStatus = {
  /** 0 이면 예산을 정하지 않았다. */
  budget: number;
  spent: number;
  left: number;
  ratio: number;
  over: boolean;
  percent: number;
  daysLeft: number;
};

export type AutoShareCard = { id: string; name: string; kind: string; color: string | null };

export type GroupHome = {
  id: string;
  name: string;
  role: Role;
  members: Member[];
  budget: BudgetStatus;
  recent: Entry[];
  cards: AutoShareCard[];
  assets: GroupAsset[];
};

/** 그룹 예산의 카테고리별 사용 한 줄. id 는 아이콘을 빌려 올 내 카테고리, 직접 만든 카테고리 묶음은 OTHER_ID. */
export type CategoryUse = { key: string; id: string; label: string; count: number; amount: number; share: number };

export type GroupBudget = {
  role: Role;
  budget: BudgetStatus;
  income: number;
  expenseCount: number;
  categories: CategoryUse[];
};
