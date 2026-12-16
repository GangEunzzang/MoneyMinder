/** 내역에 넣지 않고 사용자에게 물어야 하는 이유. */
export type PendingReason = 'duplicate' | 'foreign' | 'cancel-unmatched';

/** 내역에 넣었지만 한 번 봐 달라고 하는 이유. */
export type ReviewReason = 'unconfirmed-format' | 'no-category' | 'no-merchant' | 'time-guessed';

export type CaptureSource = 'notification' | 'paste' | 'shortcut';

/**
 * 읽었지만 내역에 넣지 않은 결제 알림. 원문은 남기지 않는다 — 읽어 낸 값만 둔다.
 */
export type PendingCapture = {
  captureKey: string;
  reason: PendingReason;
  kind: 'approval' | 'cancel';
  source: CaptureSource;
  amount: number | null;
  foreign: { currency: string; amount: number } | null;
  merchant: string;
  cardLabel: string;
  occurredAt: string;
  /** 겹친다고 본 기존 기록. */
  duplicateOfId: string | null;
  categoryId: string;
  paymentMethodId: string | null;
};

export const REVIEW_REASON_LABEL: Record<ReviewReason, string> = {
  'unconfirmed-format': '처음 보는 알림 형식이에요',
  'no-category': '카테고리를 못 정했어요',
  'no-merchant': '어디서 썼는지 못 읽었어요',
  'time-guessed': '결제 시각이 알림에 없었어요',
};

export const PENDING_REASON_LABEL: Record<PendingReason, string> = {
  duplicate: '이미 적은 기록과 겹쳐 보여요',
  foreign: '원화 금액이 없는 해외 결제예요',
  'cancel-unmatched': '취소할 기록을 못 찾았어요',
};

/** 단축어로 받은 글을 어떻게 했는가. 왜 기록되지 않았는지 사용자가 볼 수 있게 남긴다. */
export type ShortcutOutcome = 'recorded' | 'review' | 'duplicate' | 'cancelled' | 'unread';

export type ShortcutLogEntry = { at: number; text: string; outcome: ShortcutOutcome; reason?: string };
