import type {
  ServerAssetKind,
  ServerBudgetStatus,
  ServerGroupBudgetUsage,
  ServerGroupHome,
  ServerGroupRecord,
  ServerLeavePreview,
  ServerMyShareGroup,
  ServerShareMember,
  ServerShareRole,
} from '@/shared/lib/api';

import {
  type Asset,
  type AssetIcon,
  type BudgetStatus,
  type Entry,
  type GroupBudget,
  type GroupHome,
  type GroupSummary,
  ME,
  type Member,
  type Role,
} from '../model/types';
import { type LeaveImpact, OTHER_ID } from '../model/view';

export function personId(userId: number, myId: number | null): string {
  return userId === myId ? ME : String(userId);
}

export function toRole(role: ServerShareRole | string): Role {
  return role === 'ADMIN' ? 'admin' : 'member';
}

export function toGroupSummary(g: ServerMyShareGroup): GroupSummary {
  return {
    id: String(g.groupId),
    name: g.name,
    memberCount: g.memberCount,
    role: toRole(g.myRole),
    remainingBudget: g.remainingBudget,
  };
}

export function toMember(
  m: Pick<ServerShareMember, 'userId' | 'nickname' | 'role'> & { joinedAt?: string; guest?: boolean },
  myId: number | null,
): Member {
  return {
    id: personId(m.userId, myId),
    name: m.nickname,
    role: toRole(m.role),
    ...(m.joinedAt ? { joinedAt: m.joinedAt } : {}),
    ...(m.guest ? { guest: true } : {}),
  };
}

export function toLeaveImpact(p: ServerLeavePreview, who?: string): LeaveImpact {
  return {
    ...(who ? { who } : {}),
    count: p.sharedExpenseCount,
    amount: p.sharedExpenseTotal,
    cards: p.autoShareCardCount,
    assets: p.sharedAssetCount,
    ...(p.nextAdminName ? { nextAdmin: p.nextAdminName } : {}),
    last: p.groupWillBeDeleted,
  };
}

const ASSET_ICON: Record<ServerAssetKind, AssetIcon> = { BANK: 'bank', SAVINGS: 'piggy', CASH: 'coins' };
const ASSET_KIND: Record<AssetIcon, ServerAssetKind> = { bank: 'BANK', piggy: 'SAVINGS', coins: 'CASH' };

export function toAssetIcon(kind: string): AssetIcon {
  return ASSET_ICON[kind as ServerAssetKind] ?? 'bank';
}

export function toAssetKind(icon: AssetIcon): ServerAssetKind {
  return ASSET_KIND[icon];
}

export function toAsset(a: {
  assetId: number;
  name: string;
  amount: number;
  asOf: string;
  kind: string;
}): Asset {
  return { id: String(a.assetId), name: a.name, amount: a.amount, asOf: a.asOf, icon: toAssetIcon(a.kind) };
}

export function resolveCategory(
  code: string,
  name: string,
  idOfCode: (code: string) => string | null,
): Pick<Entry, 'categoryId' | 'custom'> {
  const id = idOfCode(code);

  return id ? { categoryId: id } : { categoryId: 'etc', custom: { label: name } };
}

export type CategoryResolver = (code: string, name: string) => Pick<Entry, 'categoryId' | 'custom'>;

export function toEntry(r: ServerGroupRecord, myId: number | null, category: CategoryResolver): Entry {
  const by = personId(r.sharerUserId, myId);

  return {
    id: String(r.accountId),
    type: r.categoryType === 'INCOME' ? 'income' : 'expense',
    amount: r.amount,
    date: r.transactionDate,
    ...category(r.categoryCode, r.categoryName),
    merchant: r.merchant ?? '',
    by,
    byName: r.sharerName,
    ...(by === ME ? { txnId: String(r.accountId) } : {}),
  };
}

export function toBudgetStatus(b: ServerBudgetStatus): BudgetStatus {
  const budget = b.amount ?? 0;
  const left = b.remaining ?? 0;

  return {
    budget,
    spent: b.spent,
    left,
    ratio: budget > 0 ? b.spent / budget : 0,
    over: budget > 0 && left < 0,
    percent: b.percentUsed ?? 0,
    daysLeft: b.daysLeft,
  };
}

export function toGroupHome(h: ServerGroupHome, myId: number | null, category: CategoryResolver): GroupHome {
  return {
    id: String(h.groupId),
    name: h.name,
    role: toRole(h.myRole),
    members: h.members.map((m) => toMember(m, myId)),
    budget: toBudgetStatus(h.budget),
    recent: h.recentExpenses.map((r) => toEntry(r, myId, category)),
    cards: h.autoShareCards.map((c) => ({
      id: String(c.paymentMethodId),
      name: c.name,
      kind: c.kind,
      color: c.color,
    })),
    assets: h.sharedAssets.map((a) => ({
      ...toAsset(a),
      by: personId(a.ownerUserId, myId),
      byName: a.ownerName,
    })),
  };
}

const OTHERS_CODE = 'OTHERS';

export function toGroupBudget(
  u: ServerGroupBudgetUsage,
  idOfCode: (code: string) => string | null,
): GroupBudget {
  return {
    role: toRole(u.myRole),
    budget: toBudgetStatus(u.budget),
    income: u.sharedIncome,
    expenseCount: u.expenseCount,
    categories: u.categories.map((c) => ({
      key: c.categoryCode,
      id: c.categoryCode === OTHERS_CODE ? OTHER_ID : (idOfCode(c.categoryCode) ?? 'etc'),
      label: c.categoryName,
      count: c.count,
      amount: c.amount,
      share: c.percent,
    })),
  };
}
