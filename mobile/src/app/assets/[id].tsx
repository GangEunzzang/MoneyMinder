import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { type Asset, failureStatus, RemoteGate, toAsset, toAssetKind, useRemote } from '@/features/together';
import { api, type ServerAssetShareState } from '@/shared/lib/api';
import { dateFull, toDateKey, won, withParticle } from '@/shared/lib/format';
import { screenPadding, space } from '@/shared/theme';
import {
  AmountSheet,
  Band,
  ConfirmDialog,
  DetailRow,
  Note,
  ScreenHeader,
  SectionHeader,
  SettingRow,
  Snackbar,
  Stack,
  Summary,
  ToggleRow,
} from '@/shared/ui';

type Loaded = { asset: Asset; shares: ServerAssetShareState[] };

export default function AssetDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const remote = useRemote(id ? `asset:${id}` : null, async (): Promise<Loaded> => {
    const [asset, shares] = await Promise.all([api.assets.get(Number(id)), api.assets.shares(Number(id))]);

    return { asset: toAsset(asset), shares };
  });

  return (
    <>
      <ScreenHeader title={remote.data?.asset.name ?? '자산'} />
      <RemoteGate
        remote={remote}
        missing={{ title: '삭제한 자산이에요', body: '자산 목록에서 다른 자산을 골라 주세요' }}
      >
        {(loaded) => <Detail loaded={loaded} onChanged={remote.reload} />}
      </RemoteGate>
    </>
  );
}

function Detail({ loaded, onChanged }: { loaded: Loaded; onChanged: () => void }) {
  const { asset } = loaded;
  const [shares, setShares] = useState(loaded.shares);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const shared = shares.filter((s) => s.shared);

  const toggle = (share: ServerAssetShareState, next: boolean) => {
    const flip = (on: boolean) =>
      setShares((all) => all.map((s) => (s.groupId === share.groupId ? { ...s, shared: on } : s)));
    flip(next);
    const request = next
      ? api.assets.share(Number(asset.id), share.groupId)
      : api.assets.unshare(Number(asset.id), share.groupId);
    request
      .then(() => setNotice(next ? `${share.groupName}에 공유했어요` : `${share.groupName} 공유를 껐어요`))
      .catch(() => {
        flip(!next);
        setNotice('바꾸지 못했어요 · 연결되면 다시 시도해 주세요');
      });
  };

  const saveAmount = (next: number) => {
    setEditing(false);
    api.assets
      .update(Number(asset.id), {
        name: asset.name,
        amount: next,
        asOf: toDateKey(new Date()),
        kind: toAssetKind(asset.icon),
      })
      .then(() => {
        setNotice('금액을 고쳤어요');
        onChanged();
      })
      .catch(() => setNotice('금액을 고치지 못했어요'));
  };

  const remove = () => {
    setConfirming(false);
    api.assets
      .remove(Number(asset.id))
      .then(() => router.back())
      .catch((error: unknown) =>
        failureStatus(error) === 'missing' ? router.back() : setNotice('삭제하지 못했어요'),
      );
  };

  return (
    <>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Summary label="금액" value={won(asset.amount)} caption={`${dateFull(asset.asOf)} 기준`} />

        <Band />

        <Stack style={styles.rows}>
          <DetailRow label="이름" value={asset.name} />
          <DetailRow label="기준일" value={dateFull(asset.asOf)} divider />
        </Stack>

        {shares.length > 0 ? (
          <>
            <Band thin />

            <Stack style={styles.group}>
              <SectionHeader title="공유" first />
              {shares.map((s, i) => (
                <ToggleRow
                  key={s.groupId}
                  label={s.groupName}
                  hint={s.shared ? `${s.groupName}에 금액이 보여요` : '공유 안 함'}
                  on={s.shared}
                  divider={i > 0}
                  onChange={(next) => toggle(s, next)}
                />
              ))}
              <Note>이름 · 금액 · 기준일만 보여요 · 다른 자산은 보이지 않아요</Note>
            </Stack>
          </>
        ) : null}

        <Band thin />

        <Stack style={styles.rows}>
          <SettingRow label="금액 고치기" onPress={() => setEditing(true)} />
          <SettingRow label="자산 삭제" danger onPress={() => setConfirming(true)} />
        </Stack>
      </ScrollView>

      <AmountSheet
        visible={editing}
        title="자산 금액"
        value={asset.amount}
        hint="저장하면 기준일이 오늘로 바뀌어요"
        onClose={() => setEditing(false)}
        onConfirm={saveAmount}
      />

      <ConfirmDialog
        visible={confirming}
        title={`${withParticle(asset.name, '을', '를')} 삭제할까요?`}
        message={shared.length > 0 ? '공유한 그룹에서도 함께 빠져요' : '되돌릴 수 없어요'}
        confirmLabel="삭제"
        onCancel={() => setConfirming(false)}
        onConfirm={remove}
      />

      <Snackbar visible={notice != null} heading={notice ?? ''} onDismiss={() => setNotice(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  rows: { paddingVertical: space.md },
  group: { paddingTop: space.md, paddingBottom: space.md },
});
