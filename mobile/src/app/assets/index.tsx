import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { type Asset, AssetMark, RemoteGate, toAsset, useRemote } from '@/features/together';
import { api } from '@/shared/lib/api';
import { dateHeading, won, wonUnit } from '@/shared/lib/format';
import { screenPadding, space } from '@/shared/theme';
import {
  Band,
  EmptyState,
  ListRow,
  Note,
  ScreenHeader,
  SectionHeader,
  Stack,
  Summary,
  TextButton,
} from '@/shared/ui';

type Mine = { total: number; assets: Asset[]; shared: Set<string> };

export default function Assets() {
  const remote = useRemote('assets', async (): Promise<Mine> => {
    const [mine, shares] = await Promise.all([api.assets.list(), api.assets.sharedIds()]);

    return {
      total: mine.total,
      assets: mine.assets.map(toAsset),
      shared: new Set(shares.filter((s) => s.groupIds.length > 0).map((s) => String(s.assetId))),
    };
  });

  return (
    <>
      <ScreenHeader
        title="자산"
        right={<TextButton label="추가" size="small" onPress={() => router.push('/assets/new')} />}
      />
      <RemoteGate remote={remote}>{(mine) => <AssetList mine={mine} />}</RemoteGate>
    </>
  );
}

function AssetList({ mine: { total, assets, shared } }: { mine: Mine }) {
  if (assets.length === 0) {
    return (
      <EmptyState
        title="적어 둔 자산이 없어요"
        body={'통장 · 적금 금액을 적어 두면\n합계와 공유를 한곳에서 봐요'}
        actionLabel="자산 추가"
        onAction={() => router.push('/assets/new')}
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Summary
        label="자산 합계"
        value={won(total)}
        caption="직접 적은 금액 기준이에요 · 계좌와 연결하지 않아요"
      />

      <Band />

      <Stack style={styles.group}>
        <SectionHeader title="내 자산" meta={`${assets.length}개`} first />
        {assets.map((a) => (
          <ListRow
            key={a.id}
            leading={<AssetMark icon={a.icon} />}
            title={a.name}
            subtitle={[`${dateHeading(a.asOf)} 기준`, shared.has(a.id) ? '공유 중' : null]
              .filter(Boolean)
              .join(' · ')}
            value={wonUnit(a.amount)}
            onPress={() => router.push(`/assets/${a.id}`)}
          />
        ))}
      </Stack>
      <Note>금액은 바뀔 때 직접 고쳐요 · 공유한 자산은 멤버에게 금액이 보여요</Note>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  group: { paddingTop: space.md, paddingBottom: space.md },
});
