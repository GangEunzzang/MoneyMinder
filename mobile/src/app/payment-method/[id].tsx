import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { aliasHolder, CAPTURE_ALIAS_MAX, describe, KIND_LABEL } from '@/entities/payment-method/model';
import { CardFace } from '@/entities/payment-method/CardFace';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { filterMonth, monthKey } from '@/entities/transaction/model';
import { useLatestId } from '@/entities/unsent/store';
import { linkCard } from '@/features/capture';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { GroupPickerSheet, useRemote, useShareGroups } from '@/features/together';
import { api } from '@/shared/lib/api';
import { signedWon, withParticle, won } from '@/shared/lib/format';
import { toServerId } from '@/shared/lib/serverId';
import { screenPadding, space } from '@/shared/theme';
import {
  Band,
  BottomSheet,
  Button,
  ConfirmDialog,
  EmptyState,
  ListRow,
  ScreenHeader,
  SettingRow,
  SectionHeader,
  Snackbar,
  Stack,
  Summary,
  TextField,
  TextButton,
} from '@/shared/ui';

export default function PaymentMethodDetail() {
  const { id: openedId } = useLocalSearchParams<{ id: string }>();
  const methods = usePaymentMethods((s) => s.methods);
  const id = useLatestId('method', openedId);
  const method = methods.find((m) => m.id === id);
  const remove = usePaymentMethods((s) => s.remove);
  const transactions = useLedger((s) => s.transactions);
  const categories = useCategories();
  const linkAlias = usePaymentMethods((s) => s.linkAlias);
  const [confirming, setConfirming] = useState(false);
  const [aliasOpen, setAliasOpen] = useState(false);
  const [alias, setAlias] = useState('');
  const [moving, setMoving] = useState<{ alias: string; from: string } | null>(null);
  const groups = useShareGroups((s) => s.groups) ?? [];
  const [pickingGroup, setPickingGroup] = useState(false);
  const [backfill, setBackfill] = useState<{ groupId: string; count: number; total: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const serverMethodId = toServerId(id);
  const rule = useRemote(serverMethodId ? `auto-share:${serverMethodId}` : null, () =>
    api.sharing.autoShare(serverMethodId!),
  );

  const view = useMemo(() => {
    const mine = filterMonth(transactions, monthKey(new Date())).filter(
      (t) => t.paymentMethodId === id && t.type === 'expense',
    );

    return { rows: mine, total: mine.reduce((s, t) => s + t.amount, 0) };
  }, [transactions, id]);

  if (!method) {
    return (
      <>
        <ScreenHeader title="결제수단" />
        <EmptyState
          title="삭제된 결제수단이에요"
          body="목록에서 다른 결제수단을 골라 주세요"
          actionLabel="돌아가기"
          onAction={() => router.back()}
        />
      </>
    );
  }

  const onDelete = () => {
    remove(method.id);
    setConfirming(false);
    router.back();
  };

  const detail = describe(method);
  const showsAlias = method.kind !== 'cash' || !!method.captureAlias;
  const ruleGroup =
    rule.data?.enabled && rule.data.groupId != null
      ? { id: String(rule.data.groupId), name: rule.data.groupName ?? '' }
      : null;
  const backfillGroup = groups.find((g) => g.id === backfill?.groupId);
  const groupName = (groupId: string) => groups.find((g) => g.id === groupId)?.name ?? '';

  const turnOn = (groupId: string, includeThisMonth: boolean) => {
    setBackfill(null);
    api.sharing
      .setAutoShare(serverMethodId!, Number(groupId), includeThisMonth)
      .then((saved) => {
        rule.reload();
        setNotice(
          includeThisMonth && saved.sharedThisMonth > 0
            ? `${saved.sharedThisMonth}건을 ${groupName(groupId)}에 공유했어요`
            : `${groupName(groupId)}에 자동 공유를 켰어요`,
        );
      })
      .catch(() => setNotice('자동 공유를 켜지 못했어요 · 연결되면 다시 시도해 주세요'));
  };

  const pickGroup = (groupId: string | null) => {
    setPickingGroup(false);
    if (!serverMethodId) return;
    if (!groupId) {
      if (!ruleGroup) return;
      api.sharing
        .clearAutoShare(serverMethodId)
        .then(() => {
          rule.reload();
          setNotice(`${ruleGroup.name} 자동 공유를 껐어요`);
        })
        .catch(() => setNotice('자동 공유를 끄지 못했어요'));

      return;
    }
    if (groupId === ruleGroup?.id) return;
    api.sharing
      .autoSharePreview(serverMethodId, Number(groupId))
      .then((preview) =>
        preview.count > 0
          ? setBackfill({ groupId, count: preview.count, total: preview.totalAmount })
          : turnOn(groupId, false),
      )
      .catch(() => turnOn(groupId, false));
  };

  const saveAlias = () => {
    const next = alias.trim();
    const holder = aliasHolder(methods, next, method.id);

    setAliasOpen(false);

    if (holder) setMoving({ alias: next, from: holder.name });
    else if (next) linkCard(next, method.id);
    else linkAlias(method.id, null);
  };

  return (
    <>
      <ScreenHeader
        title={method.name}
        right={<TextButton label="편집" size="small" onPress={() => router.push(`/payment-method/new?id=${method.id}`)} />}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack style={styles.face}>
          <CardFace
            name={method.name}
            kind={method.kind}
            color={method.color}
            caption={method.kind === 'card' && detail ? detail : KIND_LABEL[method.kind]}
          />
        </Stack>
        <Summary
          label="이번 달 쓴 돈"
          value={won(view.total)}
          caption={`이번 달 · 이 수단으로 ${view.rows.length}건 결제했어요`}
        />

        <Band />

        <Stack style={styles.group}>
          <SectionHeader title="이 수단 내역" meta={`${view.rows.length}건`} first />
          {view.rows.length === 0 ? (
            <EmptyState
              inline
              title="아직 내역이 없어요"
              body={'이 결제수단으로 기록한 내역이\n여기에 쌓여요'}
            />
          ) : (
            view.rows.map((t) => {
              const cat = findCategory(categories, t.categoryId);

              return (
                <ListRow
                  key={t.id}
                  leading={<MerchantIcon merchant={t.merchant} category={cat} />}
                  title={t.merchant || cat.label}
                  subtitle={`${t.date.slice(5).replace('-', '월 ')}일 · ${cat.label}`}
                  value={signedWon(-t.amount)}
                />
              );
            })
          )}
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          {groups.length > 0 && serverMethodId ? (
            <SettingRow
              label="자동 공유"
              value={ruleGroup ? ruleGroup.name : '끔'}
              onPress={() => setPickingGroup(true)}
            />
          ) : null}
          {showsAlias ? (
            <SettingRow
              label="결제 알림에 적히는 이름"
              value={method.captureAlias ?? '없음'}
              onPress={() => {
                setAlias(method.captureAlias ?? '');
                setAliasOpen(true);
              }}
            />
          ) : null}
          <SettingRow
            label="결제수단 삭제"
            danger
            divider={showsAlias}
            onPress={() => setConfirming(true)}
          />
        </Stack>
      </ScrollView>

      <BottomSheet visible={aliasOpen} title="결제 알림에 적히는 이름" onClose={() => setAliasOpen(false)}>
        <Stack gap="4xl">
          <TextField
            value={alias}
            onChangeText={setAlias}
            placeholder="신한 1234"
            accessibilityLabel="결제 알림에 적히는 이름"
            autoCorrect={false}
            maxLength={CAPTURE_ALIAS_MAX}
            autoFocus
          />
          <Button label={alias.trim() ? '저장' : '연결 끊기'} onPress={saveAlias} />
        </Stack>
      </BottomSheet>

      <GroupPickerSheet
        visible={pickingGroup}
        title={`${method.name} 기록을 자동 공유`}
        groups={groups}
        value={ruleGroup?.id ?? null}
        onPick={pickGroup}
        onClose={() => setPickingGroup(false)}
      />

      <ConfirmDialog
        visible={backfill != null}
        inline
        title={`이번 달 기록 ${backfill?.count ?? 0}건도 공유할까요?`}
        message={`${method.name} 새 기록은 ${backfillGroup?.name ?? ''}에 자동 공유돼요\n이번 달 ${backfill?.count ?? 0}건 · ${won(backfill?.total ?? 0)}원`}
        cancelLabel="새 기록만"
        confirmLabel="함께 공유"
        tone="primary"
        onCancel={() => backfill && turnOn(backfill.groupId, false)}
        onConfirm={() => backfill && turnOn(backfill.groupId, true)}
      />

      <Snackbar visible={notice != null} heading={notice ?? ''} onDismiss={() => setNotice(null)} />

      <ConfirmDialog
        visible={moving != null}
        title={moving ? `'${moving.alias}' 연결을 옮길까요?` : ''}
        message={moving ? `${moving.from}에 연결된 이름이에요.\n${moving.from}의 연결은 끊겨요` : ''}
        confirmLabel="옮기기"
        tone="primary"
        onCancel={() => setMoving(null)}
        onConfirm={() => {
          if (moving) linkCard(moving.alias, method.id);
          setMoving(null);
        }}
      />

      <ConfirmDialog
        visible={confirming}
        title={`${withParticle(method.name, '을', '를')} 삭제할까요?`}
        message={`기록한 ${view.rows.length}건은 그대로 남아요.\n결제수단만 '없음'으로 바뀌어요`}
        confirmLabel="삭제"
        onCancel={() => setConfirming(false)}
        onConfirm={onDelete}
      />
    </>
  );
}

const styles = StyleSheet.create({
  face: { paddingTop: space.xl, paddingBottom: space.md },
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  group: { paddingBottom: space.md },
});
