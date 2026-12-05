import { useCapture } from '@/entities/capture/store';
import { useLedger } from '@/entities/transaction/store';

/** 사용자가 봐야 할 자동기록 건수. 확인할 기록 + 넣지 않고 둔 것 + 결제수단에 못 묶은 카드. */
export function useReviewCount(): number {
  const review = useLedger((s) => s.transactions.filter((t) => t.needsReview).length);
  const pending = useCapture((s) => s.pending.length);
  const unlinked = useCapture((s) => Object.keys(s.unlinked).length);

  return review + pending + unlinked;
}
