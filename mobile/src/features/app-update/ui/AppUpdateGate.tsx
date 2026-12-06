import * as Linking from 'expo-linking';
import { type ReactNode } from 'react';

import { ConfirmDialog } from '@/shared/ui';

import { useAppUpdate } from '../model/useAppUpdate';
import { ForceUpdateScreen } from './ForceUpdateScreen';

function open(url: string): void {
  Linking.openURL(url).catch(() => {});
}

export function AppUpdateGate({ children }: { children: ReactNode }) {
  const { prompt, dismiss } = useAppUpdate();

  if (prompt.kind === 'force') {
    const { storeUrl } = prompt;

    return (
      <ForceUpdateScreen
        message={prompt.message}
        onUpdate={storeUrl ? () => open(storeUrl) : undefined}
      />
    );
  }

  return (
    <>
      {children}
      <ConfirmDialog
        visible={prompt.kind === 'recommend'}
        title="새 버전이 나왔어요"
        message={prompt.kind === 'recommend' ? prompt.message : ''}
        cancelLabel="나중에"
        confirmLabel="업데이트"
        tone="primary"
        onCancel={dismiss}
        onConfirm={() => {
          if (prompt.kind !== 'recommend') return;

          dismiss();
          open(prompt.storeUrl);
        }}
      />
    </>
  );
}
