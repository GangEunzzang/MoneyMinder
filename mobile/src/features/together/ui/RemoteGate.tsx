import { type ReactNode } from 'react';

import { useColors } from '@/shared/theme';
import { EmptyState, IconGlobe, Loading } from '@/shared/ui';

import type { Remote } from '../model/remote';

/** 서버에서 읽는 공유 화면의 기다림 · 연결 끊김 · 없음 · 실패를 한 모양으로 보인다. */
export function RemoteGate<T>({
  remote,
  missing = { title: '나간 공유 그룹이에요', body: '전체 탭에서 다른 그룹을 골라 주세요' },
  children,
}: {
  remote: Remote<T>;
  missing?: { title: string; body: string };
  children: (data: T) => ReactNode;
}) {
  const c = useColors();

  if (remote.data != null) return <>{children(remote.data)}</>;

  if (remote.status === 'loading') return <Loading label="공유한 기록을 불러오는 중..." />;

  if (remote.status === 'offline') {
    return (
      <EmptyState
        icon={<IconGlobe size={28} color={c.inkMuted} />}
        title="연결되면 볼 수 있어요"
        body={'공유한 기록은 인터넷 연결이 필요해요\n내 기록은 지금도 남길 수 있어요'}
        actionLabel="다시 시도"
        onAction={remote.reload}
      />
    );
  }

  if (remote.status === 'missing') return <EmptyState title={missing.title} body={missing.body} />;

  return (
    <EmptyState
      title="불러오지 못했어요"
      body="잠시 뒤 다시 시도해 주세요"
      actionLabel="다시 시도"
      onAction={remote.reload}
    />
  );
}
