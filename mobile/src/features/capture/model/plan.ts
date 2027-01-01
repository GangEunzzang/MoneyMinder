import type { CaptureSource, PendingCapture, ReviewReason } from '@/entities/capture/model';
import type { NewTransaction, Transaction } from '@/entities/transaction/model';

import { alreadyAsked, alreadyCancelled, findCancelTarget, findOverlap } from './dedupe';
import { guessCategory, matchMethod } from './guess';
import type { KeywordGroup } from './keywords';
import type { ParsedPayment } from './parse';

export type CaptureContext = {
  transactions: readonly Transaction[];
  methods: readonly { id: string; name: string; kind: string; captureAlias?: string | null }[];
  categories: readonly { id: string; label?: string; income?: boolean }[];
  seenKeys: readonly string[];
  pending: readonly PendingCapture[];
  keywords?: readonly KeywordGroup[];
};

export type CapturePlan =
  /** 이미 처리했다. 아무것도 하지 않는다. */
  | { action: 'skip'; reason: 'seen' | 'recorded' }
  | {
      action: 'insert';
      transaction: NewTransaction;
      reviewReason: ReviewReason | null;
      /** 결제수단에 못 묶은 카드 표시. */
      unlinkedCard: string | null;
    }
  | { action: 'pending'; item: PendingCapture }
  | { action: 'cancel'; targetId: string };

/** 카테고리를 못 정했을 때 붙이는 자리. 기타가 없으면 지출 카테고리의 첫 번째다. */
function fallbackCategory(categories: CaptureContext['categories']): string {
  const expense = categories.filter((c) => !c.income);

  return (expense.find((c) => c.id === 'etc') ?? expense.find((c) => c.label === '기타') ?? expense[0])?.id ?? 'etc';
}

function reviewReasonOf(
  payment: ParsedPayment,
  source: CaptureSource,
  categoryGuessed: boolean,
): ReviewReason | null {
  if (!payment.merchant) return 'no-merchant';
  if (payment.confidence === 'low') return 'unconfirmed-format';
  // 붙여넣은 글에 시각이 없으면 오늘로 찍힌다. 어제 결제일 수 있다.
  if (payment.timeEstimated && source !== 'notification') return 'time-guessed';
  if (!categoryGuessed) return 'no-category';

  return null;
}

/**
 * 읽어 낸 결제 하나를 어떻게 할지 정한다. 쓰기는 하지 않는다.
 *
 * 확실하면 바로 넣고, 애매하면 넣되 확인을 청하고, 넣으면 틀릴 수 있는 것(겹침·원화 없음·
 * 짝 없는 취소)만 내역 밖에 둔다.
 */
export function planCapture(payment: ParsedPayment, source: CaptureSource, ctx: CaptureContext): CapturePlan {
  if (ctx.seenKeys.includes(payment.captureKey) || ctx.pending.some((p) => p.captureKey === payment.captureKey)) {
    return { action: 'skip', reason: 'seen' };
  }

  if (alreadyAsked({ ...payment, source }, ctx.pending)) return { action: 'skip', reason: 'seen' };

  const guessed = guessCategory(payment.merchant, ctx.transactions, ctx.categories, ctx.keywords);
  const categoryId = guessed ?? fallbackCategory(ctx.categories);
  const method = matchMethod(payment, ctx.methods);

  const pending = (reason: PendingCapture['reason'], duplicateOfId: string | null = null): CapturePlan => ({
    action: 'pending',
    item: {
      captureKey: payment.captureKey,
      reason,
      kind: payment.kind,
      source,
      amount: payment.amount,
      foreign: payment.foreign,
      merchant: payment.merchant,
      cardLabel: payment.cardLabel,
      occurredAt: payment.occurredAt,
      duplicateOfId,
      categoryId,
      paymentMethodId: method.methodId,
    },
  });

  if (payment.amount == null) return pending(payment.kind === 'cancel' ? 'cancel-unmatched' : 'foreign');

  const incoming = { ...payment, amount: payment.amount, source };

  if (payment.kind === 'cancel') {
    const targetId = findCancelTarget({ ...incoming, paymentMethodId: method.methodId }, ctx.transactions);

    if (targetId) return { action: 'cancel', targetId };

    return alreadyCancelled(incoming, ctx.seenKeys) ? { action: 'skip', reason: 'seen' } : pending('cancel-unmatched');
  }

  const overlap = findOverlap(incoming, ctx.transactions);
  if (overlap?.kind === 'same') return { action: 'skip', reason: 'recorded' };
  if (overlap?.kind === 'likely') return pending('duplicate', overlap.id);

  const reviewReason = reviewReasonOf(payment, source, guessed != null);

  return {
    action: 'insert',
    reviewReason,
    unlinkedCard: method.methodId == null ? payment.cardLabel : null,
    transaction: {
      type: 'expense',
      amount: payment.amount,
      categoryId,
      paymentMethodId: method.methodId,
      merchant: payment.merchant,
      memo: payment.installmentMonths > 1 ? `${payment.installmentMonths}개월 할부` : '',
      date: payment.occurredAt.slice(0, 10),
      autoRecorded: false,
      source,
      captureKey: payment.captureKey,
      occurredAt: payment.occurredAt,
      needsReview: reviewReason != null,
    },
  };
}

/** 내역 밖에 둔 것을 사용자가 "넣기"로 정했을 때의 기록. */
export function pendingToTransaction(item: PendingCapture, amount: number): NewTransaction {
  return {
    type: 'expense',
    amount,
    categoryId: item.categoryId,
    paymentMethodId: item.paymentMethodId,
    merchant: item.merchant,
    memo: item.foreign ? `${item.foreign.currency} ${item.foreign.amount}` : '',
    date: item.occurredAt.slice(0, 10),
    autoRecorded: false,
    source: item.source,
    captureKey: item.captureKey,
    occurredAt: item.occurredAt,
    needsReview: false,
  };
}
