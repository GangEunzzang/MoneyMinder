import { useEffect, useState } from 'react';

import { api } from '@/shared/lib/api';

import { toLeaveImpact } from '../adapter/server';
import type { LeaveImpact } from './view';

export type LeavePreviewTarget = { userId: number | 'me'; who?: string };

type Preview = { userId: number | 'me'; impact: LeaveImpact | null };

/**
 * 받기 전엔 ready 가 false 라 다이얼로그 문구가 바뀌며 튀지 않는다.
 * 받지 못하면 impact 가 null 이고, 부르는 쪽이 일반 문구로 대신한다.
 */
export function useLeavePreview(
  groupId: number,
  target: LeavePreviewTarget | null,
): { ready: boolean; impact: LeaveImpact | null } {
  const userId = target?.userId ?? null;
  const who = target?.who;
  const [preview, setPreview] = useState<Preview | null>(null);

  useEffect(() => {
    if (userId == null) return;
    let alive = true;
    api.sharing
      .leavePreview(groupId, userId)
      .then((p) => alive && setPreview({ userId, impact: toLeaveImpact(p, who) }))
      .catch(() => alive && setPreview({ userId, impact: null }));

    return () => {
      alive = false;
      setPreview(null);
    };
  }, [groupId, userId, who]);

  const ready = userId != null && preview?.userId === userId;

  return { ready, impact: ready ? (preview?.impact ?? null) : null };
}
