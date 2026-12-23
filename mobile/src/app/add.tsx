import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { expenseCategories, incomeCategories } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { CardThumb } from '@/entities/payment-method/CardFace';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { useSession } from '@/entities/session/store';
import { SHARE_OFF, toDateKey, type TransactionType } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { useLatestId } from '@/entities/unsent/store';
import { notifyAfterRecord } from '@/features/notification';
import { GroupPickerSheet, useRemote, useShareGroups, useSpaceGroup } from '@/features/together';
import { api } from '@/shared/lib/api';
import { clip, LIMIT } from '@/shared/lib/clip';
import { relativeDay, won } from '@/shared/lib/format';
import { toServerId } from '@/shared/lib/serverId';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  AmountText,
  BottomSheet,
  CategoryIcon,
  Button,
  Chip,
  DateGrid,
  Divider,
  FieldButton,
  FormField,
  IconButton,
  IconCalendar,
  IconCaretDown,
  IconCheck,
  IconChevronRight,
  IconClose,
  IconPencil,
  IconPersons,
  Keypad,
  ListRow,
  Row,
  type SegmentItem,
  Segmented,
  SheetOption,
  Stack,
  Text,
  TextButton,
  TextField,
} from '@/shared/ui';

const TYPES: SegmentItem<TransactionType>[] = [
  { value: 'expense', label: '지출' },
  { value: 'income', label: '수입' },
];

/** 자주 쓰는 날은 한 번에 고르고, 그 밖의 날은 「다른 날」 달력에서 고른다. */
const DAY_OFFSETS = [0, -1, -2];

/** 목록 끝 여백. 이만큼만 가려진 것은 넘친 것으로 치지 않는다. */
const FORM_END = space['3xl'];

/** 이보다 많으면 카테고리를 두 줄로 나눈다. 두세 개를 두 줄로 쪼개면 빈 줄처럼 보인다. */
const TWO_LINES_FROM = 6;

/** 저장 버튼 영역 높이. */
const FOOTER = 68;

function dateAt(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);

  return toDateKey(d);
}

export default function AddScreen() {
  const c = useColors();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = useLatestId('transaction', params.id);
  const editing = useLedger((s) => (id ? s.transactions.find((t) => t.id === id) : undefined));
  const add = useLedger((s) => s.add);
  const update = useLedger((s) => s.update);
  const methods = usePaymentMethods((s) => s.methods);
  const allCategories = useCategories();

  const [type, setType] = useState<TransactionType>(editing?.type ?? 'expense');
  const [amount, setAmount] = useState(editing ? String(editing.amount) : '');
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? 'cafe');
  const transactions = useLedger((s) => s.transactions);
  const recentMethodId = useMemo(() => {
    let best: { key: string; id: string } | null = null;
    for (const t of transactions) {
      if (t.type !== 'expense' || !t.paymentMethodId) continue;
      if (!methods.some((m) => m.id === t.paymentMethodId)) continue;
      const key = t.occurredAt ?? t.date;
      if (!best || key > best.key) best = { key, id: t.paymentMethodId };
    }

    return best?.id ?? null;
  }, [transactions, methods]);
  const [pickedMethodId, setPaymentMethodId] = useState<string | null>(
    editing ? editing.paymentMethodId : (recentMethodId ?? methods[0]?.id ?? null),
  );
  const paymentMethodId = useLatestId('method', pickedMethodId);
  const [pickingMethod, setPickingMethod] = useState(false);
  const selectedMethod = methods.find((m) => m.id === paymentMethodId);
  const groups = useShareGroups((s) => s.groups) ?? [];
  const spaceGroup = useSpaceGroup();
  const [groupChoice, setGroupChoice] = useState<string | null | undefined>(editing ? undefined : spaceGroup?.id);
  const ruleMethodId = !editing && type === 'expense' && paymentMethodId ? toServerId(paymentMethodId) : null;
  const rule = useRemote(ruleMethodId ? `auto-share:${ruleMethodId}` : null, () =>
    api.sharing.autoShare(ruleMethodId!),
  ).data;
  const [pickingGroup, setPickingGroup] = useState(false);
  const [merchant, setMerchant] = useState(editing?.merchant ?? '');
  const [date, setDate] = useState(editing?.date ?? dateAt(0));
  const [memo, setMemo] = useState(editing?.memo ?? '');
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [formHeight, setFormHeight] = useState(0);
  const [formBox, setFormBox] = useState(0);
  const { width: screenWidth } = useWindowDimensions();
  const categoryScroll = useRef<ScrollView>(null);
  const revealedCategory = useRef(false);

  const categories =
    type === 'expense' ? expenseCategories(allCategories) : incomeCategories(allCategories);
  const parsed = Number(amount);
  const canSave = Number.isSafeInteger(parsed) && parsed > 0;

  const split = categories.length > TWO_LINES_FROM ? Math.ceil(categories.length / 2) : categories.length;
  const categoryLines = [categories.slice(0, split), categories.slice(split)].filter((l) => l.length > 0);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const selectType = (next: TransactionType) => {
    setType(next);
    setCategoryId(next === 'expense' ? 'cafe' : 'salary');
  };

  const onSave = () => {
    if (!canSave) {
      setError('금액을 입력해 주세요');

      return;
    }

    const input = {
      type,
      amount: parsed,
      categoryId,
      paymentMethodId: type === 'expense' ? paymentMethodId : null,
      merchant: merchant.trim(),
      memo: memo.trim(),
      date,
      autoRecorded: editing?.autoRecorded ?? false,
    };
    // 카드 자동 공유는 서버가 업로드 때 건다. 그와 다른 선택만 따로 건다.
    const pendingShareGroupId =
      groupId && groupId !== ruleGroupId ? groupId : !groupId && ruleGroupId ? SHARE_OFF : null;

    try {
      if (editing) update(editing.id, input);
      else add({ ...input, pendingShareGroupId });
    } catch {
      // 저장이 실패하면 화면을 닫지 않는다. 닫아버리면 쓴 내용이 통째로 사라진다.
      setError('저장하지 못했어요. 다시 시도해 주세요');

      return;
    }

    setError(null);

    // 큰 지출·예산 초과는 지금 판정된다. 미래에 다시 계산할 이유가 없다.
    notifyAfterRecord(input, editing).catch(() => undefined);

    const kind = type === 'expense' ? '지출' : '수입';
    useSession.getState().setFlash(`${won(parsed)}원 ${kind}을 ${editing ? '수정' : '기록'}했어요`);
    close();
  };

  const ruleGroupId = rule?.enabled && rule.groupId != null ? String(rule.groupId) : undefined;
  const groupId = groupChoice !== undefined ? groupChoice : (ruleGroupId ?? null);
  const viaRule = !!ruleGroupId && groupId === ruleGroupId;
  const chosenGroup = groups.find((g) => g.id === groupId);
  const sharing = !editing && groups.length > 0;
  const shareChip = (
    <Chip
      label={chosenGroup ? `${chosenGroup.name}${viaRule ? ' 자동 공유' : ' 공유'}` : '공유 안 함'}
      accessibilityLabel={chosenGroup ? `${chosenGroup.name}에 공유, 바꾸기` : '공유 안 함, 바꾸기'}
      selected={!!chosenGroup}
      icon={<IconPersons size={16} color={chosenGroup ? c.brand : c.inkSoft} />}
      trailing={<IconCaretDown size={14} color={chosenGroup ? c.brand : c.inkSoft} />}
      onPress={() => setPickingGroup(true)}
    />
  );
  const overflow = formHeight > formBox + 1;

  const detailSummary = [merchant.trim(), memo.trim(), date === dateAt(0) ? null : date.slice(5)]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={[styles.fill, { backgroundColor: c.surface }]}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.fill}>
        <View style={styles.topbar}>
          <Segmented items={TYPES} value={type} onChange={selectType} width={180} />
          <View style={styles.close}>
            <IconButton label="닫기" onPress={close}>
              <IconClose size={24} color={c.ink} />
            </IconButton>
          </View>
        </View>

        <Stack gap="xs" style={styles.amount}>
          <Text variant="label1" weight="medium" color="inkMuted">
            {type === 'expense' ? '지출 금액' : '수입 금액'}
          </Text>
          <View
            accessible
            accessibilityLabel={`${type === 'expense' ? '지출' : '수입'} 금액 ${canSave ? won(parsed) : '0'}원`}
          >
            <AmountText
              value={canSave ? won(parsed) : '0'}
              size="title3"
              color={canSave ? 'ink' : 'inkFaint'}
            />
          </View>
          {error ? (
            <Text
              variant="label1"
              weight="medium"
              color="negative"
              accessibilityLiveRegion="polite"
            >
              {error}
            </Text>
          ) : null}
        </Stack>

        <ScrollView
          style={[styles.fill, styles.edge, scrolled && { borderTopColor: c.line }]}
          contentContainerStyle={styles.form}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > 0)}
          onContentSizeChange={(_, h) => setFormHeight(h)}
          onLayout={(e) => setFormBox(e.nativeEvent.layout.height)}
        >
          <FormField
            label="카테고리"
            trailing={
              <TextButton
                label="관리"
                size="small"
                color="inkMuted"
                onPress={() => router.push('/categories')}
              />
            }
          >
            <ScrollView
              ref={categoryScroll}
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.bleed}
              contentContainerStyle={styles.hscrollTwo}
            >
              {categoryLines.map((line) => (
                <Row key={line[0]?.id ?? 'empty'} gap="md">
                  {line.map((cat) => (
                    <View
                      key={cat.id}
                      onLayout={
                        cat.id === categoryId
                          ? (e) => {
                              if (revealedCategory.current) return;
                              revealedCategory.current = true;
                              const { x, width } = e.nativeEvent.layout;
                              if (screenPadding + x + width <= screenWidth - screenPadding) return;
                              categoryScroll.current?.scrollTo({
                                x: Math.max(0, x - space['3xl']),
                                animated: false,
                              });
                            }
                          : undefined
                      }
                    >
                      <Chip
                        label={cat.label}
                        icon={
                          <CategoryIcon
                            icon={cat.icon}
                            tint={cat.tint}
                            tintSoft={cat.tintSoft}
                            size={20}
                            round="pill"
                          />
                        }
                        trailing={
                          cat.id === categoryId ? <IconCheck size={14} color={c.brand} /> : undefined
                        }
                        selected={cat.id === categoryId}
                        onPress={() => setCategoryId(cat.id)}
                      />
                    </View>
                  ))}
                </Row>
              ))}
            </ScrollView>
          </FormField>

          {type === 'expense' ? (
            <FormField
              label="결제수단"
              trailing={
                <TextButton
                  label="관리"
                  size="small"
                  color="inkMuted"
                  onPress={() => router.push('/payment-methods')}
                />
              }
            >
              <View>
                <ListRow
                  leading={selectedMethod ? <CardThumb kind={selectedMethod.kind} color={selectedMethod.color} /> : undefined}
                  title={selectedMethod?.name ?? '선택 안 함'}
                  value={!sharing && selectedMethod && selectedMethod.id === recentMethodId ? '최근 사용' : undefined}
                  valueColor="inkMuted"
                  trailing={sharing ? shareChip : <IconChevronRight size={16} color={c.inkFaint} />}
                  onPress={() => setPickingMethod(true)}
                />
              </View>
            </FormField>
          ) : sharing ? (
            <FormField label="공유">
              <Row>{shareChip}</Row>
            </FormField>
          ) : null}
        </ScrollView>

        <View style={[styles.memo, styles.edge, overflow && { borderTopColor: c.line }]}>
          <FieldButton
            leading={<IconPencil size={20} color={c.inkMuted} />}
            value={detailSummary}
            placeholder="결제처 · 메모 · 날짜"
            onPress={() => setDetail(true)}
          />
        </View>
        <Divider />
        <Keypad
          value={amount}
          onChange={(next) => {
            setAmount(next);
            if (error) setError(null);
          }}
        />

        <View style={styles.footer}>
          <Button label={editing ? '수정하기' : '저장하기'} muted={!canSave} onPress={onSave} />
        </View>
      </SafeAreaView>


      <BottomSheet visible={pickingMethod} title="결제수단" onClose={() => setPickingMethod(false)}>
        {methods.map((m) => (
          <SheetOption
            key={m.id}
            label={m.name}
            value={m.id === recentMethodId ? '최근 사용' : undefined}
            leading={<CardThumb kind={m.kind} color={m.color} />}
            selected={m.id === paymentMethodId}
            onPress={() => {
              setPaymentMethodId(m.id);
              setPickingMethod(false);
            }}
          />
        ))}
        <View style={styles.addMethod}>
          <TextButton
            label="결제수단 추가"
            onPress={() => {
              setPickingMethod(false);
              router.push('/payment-method/new');
            }}
          />
        </View>
      </BottomSheet>

      <GroupPickerSheet
        visible={pickingGroup}
        groups={groups}
        value={groupId}
        onPick={(next) => {
          setGroupChoice(next != null && next === ruleGroupId ? undefined : next);
          setPickingGroup(false);
        }}
        onClose={() => setPickingGroup(false)}
      />

      <DetailSheet
        visible={detail}
        type={type}
        initial={{ merchant, memo, date }}
        onClose={(next) => {
          setMerchant(next.merchant);
          setMemo(next.memo);
          setDate(next.date);
          setDetail(false);
        }}
      />
    </View>
  );
}

type Detail = { merchant: string; memo: string; date: string };

// 입력 중인 값은 시트 안에만 둔다. 글자마다 화면 전체를 다시 그리면 iOS 입력이 밀린다.
function DetailSheet({
  visible,
  type,
  initial,
  onClose,
}: {
  visible: boolean;
  type: TransactionType;
  initial: Detail;
  onClose: (next: Detail) => void;
}) {
  const c = useColors();
  const [draft, setDraft] = useState(initial);
  const [calendar, setCalendar] = useState(false);

  const { merchant, memo, date } = draft;
  const otherDay = !DAY_OFFSETS.some((o) => dateAt(o) === date);
  const pickDate = (next: string) => {
    setDraft((d) => ({ ...d, date: next }));
    setCalendar(false);
  };
  const close = () => onClose(draft);

  return (
    <BottomSheet visible={visible} title="추가 정보" onClose={close}>
      <Stack gap="3xl" style={styles.sheet}>
        <FormField label={type === 'expense' ? '결제처' : '보낸 곳'}>
          <TextField
            value={merchant}
            onChangeText={(next) => setDraft((d) => ({ ...d, merchant: clip(next, LIMIT.merchant) }))}
            placeholder={type === 'expense' ? '스타벅스' : '급여'}
            accessibilityLabel="결제처"
            maxLength={LIMIT.merchant}
          />
        </FormField>
        <FormField label="메모">
          <TextField
            value={memo}
            onChangeText={(next) => setDraft((d) => ({ ...d, memo: clip(next, LIMIT.memo) }))}
            placeholder="입력"
            accessibilityLabel="메모"
            maxLength={LIMIT.memo}
          />
        </FormField>
        <FormField label="날짜">
          <Stack gap="xl">
            <Row gap="md">
              {DAY_OFFSETS.map((offset) => (
                <Chip
                  key={offset}
                  label={relativeDay(offset)}
                  selected={dateAt(offset) === date && !calendar}
                  onPress={() => pickDate(dateAt(offset))}
                />
              ))}
              <Chip
                label={otherDay ? `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일` : '다른 날'}
                icon={<IconCalendar size={16} color={otherDay || calendar ? c.brand : c.inkSoft} />}
                selected={otherDay || calendar}
                onPress={() => setCalendar((v) => !v)}
              />
            </Row>
            {calendar ? <DateGrid value={date} max={dateAt(0)} onChange={pickDate} /> : null}
          </Stack>
        </FormField>
        <Button label="확인" onPress={close} />
      </Stack>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  topbar: { minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', left: space.lg },
  amount: { paddingTop: space['3xl'], paddingBottom: space['3xl'], paddingHorizontal: screenPadding },
  form: { paddingHorizontal: screenPadding, paddingBottom: FORM_END, gap: space['3xl'] },
  footer: { height: FOOTER, paddingHorizontal: screenPadding, justifyContent: 'center' },
  sheet: { paddingTop: space.md },
  memo: { paddingHorizontal: screenPadding, paddingVertical: space.md },
  edge: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'transparent' },
  addMethod: { alignItems: 'center', paddingTop: space.xl },
  bleed: { marginHorizontal: -screenPadding },
  hscrollTwo: { paddingHorizontal: screenPadding, gap: space.md, flexDirection: 'column' },
});
