import { useLedger } from '@/entities/transaction/store';
import { unsaved } from '@/features/sync/model/captured';
import { uploadLocalData, uploadPending } from '@/features/sync/model/upload';
import { monthKey } from '@/shared/lib/format';

export type FlushDeps = {
  unsavedCount: () => number;
  pending: () => Promise<boolean>;
  upload: () => Promise<void>;
};

const live: FlushDeps = {
  unsavedCount: () => unsaved(useLedger.getState().transactions, monthKey(new Date())).length,
  pending: uploadPending,
  upload: uploadLocalData,
};

/**
 * 이 폰에만 있는 기록을 계정으로 올린다. 다 올렸으면 0, 남았으면 남은 건수.
 * 로그아웃은 기기 기록을 비우므로, 남은 것이 있으면 로그아웃하지 않는다.
 */
export async function flushLocalRecords(deps: FlushDeps = live): Promise<number> {
  if (deps.unsavedCount() === 0 && !(await deps.pending())) return 0;

  try {
    await deps.upload();
  } catch {
    // 아래에서 남은 것을 센다
  }

  const left = deps.unsavedCount();

  return left > 0 || (await deps.pending()) ? Math.max(left, 1) : 0;
}
