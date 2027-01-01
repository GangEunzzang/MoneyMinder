import { router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { isCaptured, SHARE_OFF, type Transaction, type TransactionSource } from '@/entities/transaction/model';
import {
  categoryMonth,
  shopHistory,
  shopName,
} from '@/entities/transaction/shopHistory';
import { useLedger } from '@/entities/transaction/store';
import { paidFor } from '@/entities/recurring/model';
import { useRecurring } from '@/entities/recurring/store';
import { useSession } from '@/entities/session/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { useLatestId } from '@/entities/unsent/store';
import { confirmReview } from '@/features/capture';
import { GroupGlyph, GroupPickerSheet, useRemote, useShareGroups } from '@/features/together';
import { api, ApiError } from '@/shared/lib/api';
import { dateFull, signedWon, won } from '@/shared/lib/format';
import { toServerId } from '@/shared/lib/serverId';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  Button,
  DetailRow,
  EmptyState,
  IconButton,
  IconChart,
  IconChevronRight,
  IconPencil,
  IconReceipt,
  IconReceiptLine,
  IconRepeat,
  IconTrash,
  ListRow,
  NumText,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  Snackbar,
  Stack,
  Text,
  TextButton,
} from '@/shared/ui';

const SOURCE_LABEL: Partial<Record<TransactionSource, string>> = {
  notification: '결제 알림에서 자동기록',
  paste: '붙여넣은 결제 문자에서 자동기록',
  shortcut: '단축어로 받은 결제 문자에서 자동기록',
};

/** 구역 제목 한 줄에 들어가는 이름 길이. 넘으면 이름 대신 「이 가게」로 부른다. */
const TITLE_NAME_MAX = 12;

const CONFLICT = 409;

function relatedShopTitle(name: string, income: boolean): string {
  const who = name.length > TITLE_NAME_MAX ? (income ? '여기' : '이 가게') : name;

  return income ? `${who}에서 받은 돈` : `${who}에서 쓴 돈`;
}

function RelatedRow({
  icon,
  title,
  subtitle,
  value,
  onPress,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  value?: string;
  onPress: () => void;
}) {
  const c = useColors();

  return (
    <ListRow
      leading={<View style={[styles.glyph, { backgroundColor: c.brandSoft }]}>{icon}</View>}
      title={title}
      subtitle={subtitle}
      value={value}
      trailing={<IconChevronRight size={16} color={c.inkFaint} />}
      onPress={onPress}
    />
  );
}

type InfoRow = { label: string; value: string; onPressValue?: () => void };

export default function TransactionDetail() {
  const { id: openedId } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const id = useLatestId('transaction', openedId);
  const remove = useLedger((s) => s.remove);
  const add = useLedger((s) => s.add);
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);
  const recurrings = useRecurring((s) => s.items);
  const update = useLedger((s) => s.update);
  const groups = useShareGroups((s) => s.groups) ?? [];
  const [pickingGroup, setPickingGroup] = useState(false);
  const [undo, setUndo] = useState<{ groupId: string; name: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const serverId = toServerId(id);
  const share = useRemote(serverId ? `record-share:${serverId}` : null, () => api.sharing.recordShare(serverId!));
  const [override, setOverride] = useState<{ groupId: string | null } | undefined>(undefined);

  const [leaving, setLeaving] = useState<Transaction | null>(null);
  const found = useMemo(() => transactions.find((t) => t.id === id), [transactions, id]);
  // 내려가는 동안 「삭제된 거래예요」가 비치지 않게 지운 기록을 그대로 그린다.
  const txn = found ?? leaving ?? undefined;
  const shop = useMemo(() => (txn ? shopHistory(transactions, txn) : null), [transactions, txn]);
  const month = useMemo(
    () => (txn && !shop ? categoryMonth(transactions, txn) : null),
    [transactions, txn, shop],
  );

  if (!txn) {
    return (
      <>
        <ScreenHeader title="거래 상세" />
        <EmptyState
          icon={<IconReceipt size={28} color={c.inkMuted} />}
          title="삭제된 거래예요"
          body="내역에서 다른 거래를 골라 주세요"
        />
      </>
    );
  }

  const cat = findCategory(categories, txn.categoryId);
  const method = methods.find((m) => m.id === txn.paymentMethodId);
  const income = txn.type === 'income';
  const signed = (t: Transaction) => signedWon(t.type === 'income' ? t.amount : -t.amount);
  const edit = () => router.push(`/add?id=${txn.id}`);
  const linked = recurrings.find((r) => paidFor(r, txn));
  const registerFixed = () =>
    router.push({
      pathname: '/recurring/new',
      params: {
        amount: String(txn.amount),
        name: txn.merchant ?? '',
        day: txn.date.slice(8, 10),
        categoryId: txn.categoryId,
        paidMonth: txn.date.slice(0, 7),
      },
    });
  const repeatMonths = new Set(
    transactions
      .filter((t) => t.type === 'expense' && t.merchant && t.merchant === txn.merchant && t.amount === txn.amount)
      .map((t) => t.date.slice(0, 7)),
  ).size;
  const catMonth = transactions
    .filter((t) => t.type === txn.type && t.categoryId === txn.categoryId && t.date.startsWith(txn.date.slice(0, 7)))
    .reduce((sum, t) => sum + t.amount, 0);
  const canFix = !income && !txn.autoRecorded && !linked;

  const rows: InfoRow[] = [
    { label: '카테고리', value: cat.label },
    ...(method
      ? [{ label: '결제수단', value: method.name }]
      : income
        ? []
        : [{ label: '결제수단', value: '추가하기', onPressValue: edit }]),
    ...(txn.autoRecorded ? [{ label: '기록', value: '고정 지출에서 자동기록' }] : []),
    ...(isCaptured(txn) ? [{ label: '기록', value: SOURCE_LABEL[txn.source] ?? '자동기록' }] : []),
    txn.memo ? { label: '메모', value: txn.memo } : { label: '메모', value: '추가하기', onPressValue: edit },
  ];

  const history = shop ?? month;
  const pending = txn.pendingShareGroupId;
  const sharedGroupId =
    override !== undefined
      ? override.groupId
      : pending
        ? pending === SHARE_OFF
          ? null
          : pending
        : share.data?.shared && share.data.groupId != null
          ? String(share.data.groupId)
          : null;
  const linkedGroup = sharedGroupId
    ? { id: sharedGroupId, name: groups.find((g) => g.id === sharedGroupId)?.name ?? share.data?.groupName ?? '' }
    : null;

  const shareTo = (groupId: string) => {
    if (!serverId) {
      update(txn.id, { pendingShareGroupId: groupId });

      return;
    }
    const before = override;
    setOverride({ groupId });
    api.sharing
      .shareRecord(serverId, Number(groupId))
      .then(() => share.reload())
      .catch((error: unknown) => {
        setOverride(before);
        setNotice(
          error instanceof ApiError && error.status === CONFLICT
            ? '확인한 뒤에 공유할 수 있어요'
            : '공유하지 못했어요 · 연결되면 다시 시도해 주세요',
        );
      });
  };

  const unregister = () => {
    if (!linkedGroup) return;
    setUndo({ groupId: linkedGroup.id, name: linkedGroup.name });
    if (!serverId) {
      update(txn.id, { pendingShareGroupId: SHARE_OFF });

      return;
    }
    setOverride({ groupId: null });
    api.sharing
      .unshareRecord(serverId)
      .then(() => share.reload())
      .catch(() => {
        setOverride(undefined);
        setUndo(null);
        setNotice('공유를 끄지 못했어요 · 연결되면 다시 시도해 주세요');
      });
  };


  const onDelete = () => {
    const { id: _removed, ...kept } = txn;
    const optedOut = pending === SHARE_OFF || override?.groupId === null || share.data?.state === 'OPTED_OUT';
    const groupId = linkedGroup?.id ?? (optedOut ? SHARE_OFF : null);

    setLeaving(txn);
    remove(txn.id);
    useSession.getState().setFlash({
      message: '기록을 지웠어요',
      action: {
        label: '되돌리기',
        onPress: () => {
          // 결제 알림 키를 남기면 서버가 지운 자동기록으로 보고 다시 받지 않는다.
          add({ ...kept, captureKey: null, needsReview: false, pendingShareGroupId: groupId });
          useSession.getState().setFlash(null);
        },
      },
    });
    router.back();
  };

  return (
    <>
      <ScreenHeader
        title="거래 상세"
        right={
          <>
            <IconButton label="수정" onPress={edit}>
              <IconPencil size={22} color={c.ink} />
            </IconButton>
            <IconButton label="삭제" onPress={onDelete}>
              <IconTrash size={22} color={c.ink} />
            </IconButton>
          </>
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack center gap="md" style={styles.head}>
          <MerchantIcon merchant={txn.merchant} category={cat} />
          <Stack gap="xxs" style={styles.headText}>
            <Text variant="body2" weight="medium" numberOfLines={1} style={styles.centered}>
              {txn.merchant || cat.label}
            </Text>
            <NumText
              variant="heading1"
              weight="bold"
              color={income ? 'positive' : 'inkStrong'}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={styles.centered}
            >
              {signed(txn)}
            </NumText>
          </Stack>
          <Text variant="label2" color="inkMuted">
            {[dateFull(txn.date), txn.occurredAt?.slice(11, 16)].filter(Boolean).join(' · ')}
          </Text>
        </Stack>

        {txn.needsReview ? (
          <Stack gap="md" style={styles.review}>
            <SectionMessage
              title="자동으로 기록했어요"
              description="금액과 카테고리를 확인해 주세요"
            />
            <Button
              label="맞아요"
              variant="secondary"
              onPress={() => confirmReview(txn.id, txn.captureKey)}
            />
          </Stack>
        ) : null}

        <Band />

        <Stack style={styles.rows}>
          {rows.map((row, index) => (
            <DetailRow key={`${row.label}${index}`} {...row} divider={index > 0} />
          ))}
        </Stack>

        {groups.length > 0 ? (
          <>
            <Band thin />
            <Stack style={styles.rows}>
              {linkedGroup ? (
                <ListRow
                  leading={<GroupGlyph />}
                  title={`${linkedGroup.name}에 공유 중`}
                  subtitle="메모 · 결제수단은 나만 봐요"
                  trailing={<TextButton label="공유 끄기" size="small" color="inkMuted" onPress={unregister} />}
                />
              ) : (
                <ListRow
                  leading={<GroupGlyph />}
                  title="공유하기"
                  subtitle="공유하면 금액 · 날짜 · 카테고리 · 가맹점만 보여요"
                  trailing={<IconChevronRight size={16} color={c.inkFaint} />}
                  onPress={() => setPickingGroup(true)}
                />
              )}
            </Stack>
          </>
        ) : null}

        <Band thin />

        <SectionHeader title="관련 기록" />
        {history ? (
          <RelatedRow
            icon={<IconReceiptLine size={20} color={c.brand} />}
            title={shop ? relatedShopTitle(shopName(txn.merchant), income) : `이번 달 ${cat.label}`}
            subtitle={
              shop
                ? [
                    `이번 달 ${shop.monthCount}번`,
                    shop.usual != null ? `평소 ${won(shop.usual)}원` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : `${month?.monthCount ?? 0}번 · ${won(month?.monthTotal ?? 0)}원`
            }
            value={`${history.total}건`}
            onPress={() => router.push(`/transaction/history?of=${txn.id}`)}
          />
        ) : null}
        {txn.type === 'expense' ? (
          <RelatedRow
            icon={<IconChart size={20} color={c.brand} />}
            title={`${cat.label} 리포트`}
            subtitle={`이번 달 ${won(catMonth)}원 · 다른 카테고리와 비교`}
            onPress={() => router.push({ pathname: '/stats', params: { ym: txn.date.slice(0, 7) } })}
          />
        ) : null}
        {canFix ? (
          <RelatedRow
            icon={<IconRepeat size={20} color={c.brand} />}
            title={repeatMonths >= 2 ? `${repeatMonths}달째 같은 금액이에요` : '매달 나가는 지출인가요?'}
            subtitle="고정 지출로 등록하면 결제일에 자동 기록"
            onPress={registerFixed}
          />
        ) : null}
      </ScrollView>

      <GroupPickerSheet
        visible={pickingGroup}
        groups={groups}
        value={sharedGroupId}
        onPick={(next) => {
          setPickingGroup(false);
          if (next) shareTo(next);
        }}
        onClose={() => setPickingGroup(false)}
      />

      <Snackbar
        visible={undo != null}
        heading={undo ? `${undo.name} 공유를 껐어요` : ''}
        description="내 가계부 기록은 그대로 있어요"
        actionLabel="되돌리기"
        onAction={() => {
          if (undo) shareTo(undo.groupId);
          setUndo(null);
        }}
        onDismiss={() => setUndo(null)}
      />

      <Snackbar visible={notice != null} heading={notice ?? ''} onDismiss={() => setNotice(null)} />

    </>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  head: { paddingTop: space.md, paddingBottom: space['4xl'] },
  headText: { alignSelf: 'stretch' },
  centered: { textAlign: 'center' },
  review: { paddingBottom: space['4xl'] },
  rows: { paddingVertical: space.md },
  glyph: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
