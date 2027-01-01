import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated from 'react-native-reanimated';

import { useAppState } from '@/entities/app/store';
import { useCapture } from '@/entities/capture/store';
import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { useMissions } from '@/entities/mission/store';
import { isSettledThisMonth, monthlyTotal } from '@/entities/recurring/model';
import { useRecurring } from '@/entities/recurring/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { useSession } from '@/entities/session/store';
import { useLedger } from '@/entities/transaction/store';
import { accountInUse } from '@/features/auth';
import { notificationCapture, PUSH_TRIGGER } from '@/features/capture';
import { hourLabel, WeekDots } from '@/features/mission';
import {
  BILL_PRESETS,
  type BillPreset,
  BillSheet,
  DrawnCheck,
  enterMark,
  enterRow,
  setupEntry,
  SetupFrame,
  SetupProgress,
  useCount,
} from '@/features/setup';
import { monthKey, won, wonUnit } from '@/shared/lib/format';
import { requestPermission } from '@/shared/lib/notifications';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  AmountText,
  Button,
  Chip,
  ContentBadge,
  IconArrowDown,
  IconBadge,
  IconCheck,
  IconPlus,
  IconRepeat,
  IconTarget,
  IconThunder,
  IconWallet,
  Keypad,
  ListRow,
  Row,
  Segmented,
  Spring,
  Stack,
  Text,
  TextButton,
  ToggleRow,
} from '@/shared/ui';

const NAMES = ['예산', '고정 지출', '무지출 목표', '자동 기록'];
const PRESETS = [500_000, 800_000, 1_000_000, 1_200_000, 1_500_000, 2_000_000, 2_500_000, 3_000_000];
const GOALS = [2, 3, 4, 5, 6];
const HOURS = [19, 20, 21, 22, 23];
const ANDROID = notificationCapture.supported;

type Source = 'push' | 'sms';

const SOURCES: { value: Source; label: string }[] = [
  { value: 'push', label: '카드 앱 알림' },
  { value: 'sms', label: '카드 문자' },
];

const EXAMPLE: Record<Source, { from: string; text: string; card: string }> = {
  push: { from: '토스뱅크', text: '컴포즈커피에서 2,500원 결제했어요', card: '토스' },
  sms: { from: '카드 문자', text: '[신한카드] 승인 2,500원 일시불\n12/31 08:42 컴포즈커피', card: '신한카드' },
};

function autoBody(source: Source): string {
  if (ANDROID) return '결제 알림을 읽어 금액과 가게를 적어 둬요';
  if (source === 'push') return '결제하면 알림이 오는 카드에 맞아요\n단축어 앱에서 한 번만 만들어 두면 돼요';
  if (PUSH_TRIGGER) return '결제하면 문자가 오는 카드에 맞아요\n그림을 보며 한 번만 만들어 두면 돼요';

  return '결제하면 문자가 오는 카드만 돼요\n그림을 보며 한 번만 만들어 두면 돼요';
}

function daysInThisMonth(): number {
  const now = new Date();

  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
}

type StepProps = { onNext: () => void; from: 1 | -1 };

function BudgetStep({ onNext, from }: StepProps) {
  const budget = useLedger((s) => s.budget);
  const setBudget = useLedger((s) => s.setBudget);
  const [amount, setAmount] = useState(String(budget));
  const [typing, setTyping] = useState(false);
  const n = Number(amount);
  const shown = useCount(n, typing);
  const ready = Number.isSafeInteger(n) && n > 0;

  return (
    <SetupFrame
      fixed
      from={from}
      title="한 달 예산을 정해 주세요"
      body="하루에 쓸 수 있는 돈을 매일 계산해 드려요"
      footer={
        <Button
          label="다음"
          muted={!ready}
          onPress={() => {
            if (!ready) return;
            setBudget(n);
            onNext();
          }}
        />
      }
    >
      <Spring />
      <Stack
        gap="xs"
        center
        style={styles.pad}
        accessible
        accessibilityLabel={`한 달 예산 ${wonUnit(n)}${ready ? `, 하루 평균 ${wonUnit(n / daysInThisMonth())}` : ''}`}
      >
        <AmountText value={ready ? won(shown) : '0'} size="title3" color={ready ? 'ink' : 'inkFaint'} />
        <Text variant="label2" color="inkMuted">
          {ready ? `하루 평균 ${wonUnit(shown / daysInThisMonth())}` : '금액을 넣어 주세요'}
        </Text>
      </Stack>
      <Spring />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.presets}
        contentContainerStyle={styles.presetRow}
      >
        {PRESETS.map((v) => (
          <Chip
            key={v}
            label={`${v / 10_000}만원`}
            selected={v === n}
            onPress={() => {
              setTyping(false);
              setAmount(String(v));
            }}
          />
        ))}
      </ScrollView>
      <Keypad
        value={amount}
        onChange={(next) => {
          setTyping(true);
          setAmount(next);
        }}
      />
    </SetupFrame>
  );
}

function BillStep({ onNext, from }: StepProps) {
  const c = useColors();
  const categories = useCategories();
  const items = useRecurring((s) => s.items);
  const add = useRecurring((s) => s.add);
  const update = useRecurring((s) => s.update);
  const remove = useRecurring((s) => s.remove);
  const [open, setOpen] = useState<(BillPreset & { id?: string; amount: number; day: number | null }) | null>(null);
  const total = useCount(monthlyTotal(items));

  return (
    <SetupFrame
      from={from}
      title="매달 나가는 돈을 골라 주세요"
      body={'결제일에 자동으로 기록하고\n3일 전에 미리 알려 드려요'}
      footer={
        <Button
          label={items.length > 0 ? `${items.length}개 · 매달 ${wonUnit(total)} 등록하기` : '하나 이상 골라 주세요'}
          muted={items.length === 0}
          onPress={() => {
            if (items.length > 0) onNext();
          }}
        />
      }
    >
      {[...BILL_PRESETS, ...items.filter((r) => !BILL_PRESETS.some((b) => b.name === r.name))].map((bill) => {
        const added = items.find((r) => r.name === bill.name);

        return (
          <ListRow
            key={bill.name}
            leading={<MerchantIcon merchant={bill.name} category={findCategory(categories, bill.categoryId)} />}
            title={bill.name}
            subtitle={added ? `매월 ${added.cycleDay}일` : undefined}
            value={added ? wonUnit(added.amount) : undefined}
            trailing={
              <View style={[styles.mark, { backgroundColor: c.fillSoft }]}>
                {added ? (
                  <Reanimated.View
                    entering={enterMark(200)}
                    style={[styles.mark, { backgroundColor: c.brandFill }]}
                  >
                    <IconCheck size={16} color={c.onColor} />
                  </Reanimated.View>
                ) : (
                  <IconPlus size={16} color={c.inkMuted} />
                )}
              </View>
            }
            onPress={() =>
              setOpen({
                id: added?.id,
                name: bill.name,
                categoryId: bill.categoryId,
                amount: added?.amount ?? 0,
                day: added?.cycleDay ?? null,
              })
            }
          />
        );
      })}

      <Row style={styles.custom}>
        <TextButton label="직접 추가하기" size="small" onPress={() => router.push('/recurring/new')} />
      </Row>

      {open ? (
        <BillSheet
          name={open.name}
          amount={open.amount}
          day={open.day}
          onClose={() => setOpen(null)}
          onRemove={
            open.id
              ? () => {
                  remove(open.id!);
                  setOpen(null);
                }
              : undefined
          }
          onConfirm={(amount, day) => {
            if (open.id) update(open.id, { amount, cycleDay: day });
            else add({
              id: `r${Date.now()}`,
              name: open.name,
              amount,
              cycleDay: day,
              categoryId: open.categoryId,
              paymentMethodId: null,
              autoRecord: true,
              remindBeforeDays: 3,
              // 이미 지난 결제일을 이번 달 지출로 채우면 오늘 시작한 사람에게 없던 연속 기록이 생긴다.
              lastRecordedMonth: isSettledThisMonth({ cycleDay: day }, new Date()) ? monthKey(new Date()) : null,
            });
            setOpen(null);
          }}
        />
      ) : null}
    </SetupFrame>
  );
}

function GoalStep({ onNext, from }: StepProps) {
  const c = useColors();
  const goal = useMissions((s) => s.weeklyGoal);
  const hour = useMissions((s) => s.remindHour);
  const update = useMissions((s) => s.update);
  const configure = useMissions((s) => s.configure);
  const setSetup = useAppState((s) => s.setSetup);
  const setNotify = useAppState((s) => s.setNotify);
  const [remind, setRemind] = useState(true);

  const save = async () => {
    setSetup({ goal: true });
    const granted = remind && (await requestPermission().catch(() => false));
    setNotify('noSpendRemind', granted);
    onNext();
  };

  return (
    <SetupFrame
      from={from}
      title="일주일에 며칠 안 쓸까요?"
      body={'지출이 0원인 날을 무지출로 세요\n목표를 채우면 배지를 받아요'}
      footer={<Button label={remind ? '알림 받고 계속하기' : '다음'} onPress={save} />}
    >
      <Stack gap="5xl">
        <Stack gap="3xl">
        <View style={[styles.card, { borderColor: c.linePrimary }]}>
          <Row between>
            <Text variant="body2" weight="bold" color="inkStrong">
              {`주 ${goal}일 목표`}
            </Text>
            <Text variant="label2" color="inkMuted">
              예시
            </Text>
          </Row>
          <WeekDots week={Array.from({ length: 7 }, (_, i) => i < goal)} todayIndex={-1} animated />
        </View>
          <Row gap="md" style={styles.wrap}>
            {GOALS.map((v) => (
              <Chip key={v} label={`주 ${v}일`} selected={v === goal} onPress={() => update('no-spend', { target: v })} />
            ))}
          </Row>
        </Stack>
        <Stack>
          <ToggleRow label="저녁에 알림 받기" hint="오늘 지출이 있었는지 하루 한 번 물어봐요" on={remind} onChange={setRemind} />
          {remind ? (
            <Row gap="md" style={styles.wrap}>
              {HOURS.map((h) => (
                <Chip key={h} label={`${h - 12}시`} accessibilityLabel={hourLabel(h)} selected={h === hour} onPress={() => configure({ remindHour: h })} />
              ))}
            </Row>
          ) : null}
          {remind ? (
            <Reanimated.View entering={enterMark()} style={[styles.notice, styles.noticeGap, { backgroundColor: c.fillSoft }]}>
              <Image source={require('../../assets/images/moneyminder-icon.png')} style={styles.appIcon} />
              <Stack gap="xxs" style={styles.fill}>
                <Row between>
                  <Text variant="label1" weight="bold" color="ink">
                    오늘 기록을 남겨 주세요
                  </Text>
                  <Text variant="caption1" color="inkMuted">
                    {hourLabel(hour)}
                  </Text>
                </Row>
                <Text variant="label2" color="inkSoft">
                  무지출이면 인증하고, 쓴 날은 3초 만에 기록해요
                </Text>
              </Stack>
            </Reanimated.View>
          ) : null}
        </Stack>
      </Stack>
    </SetupFrame>
  );
}

function AutoStep({ onNext, from }: StepProps) {
  const c = useColors();
  const cafe = findCategory(useCategories(), 'cafe');
  const [source, setSource] = useState<Source>(ANDROID || PUSH_TRIGGER ? 'push' : 'sms');
  const example = EXAMPLE[source];
  const ready = useCapture((s) => s.autoLastAt != null || s.shortcutReadyAt != null);

  return (
    <SetupFrame
      from={from}
      title="카드 결제를 자동으로 기록해요"
      body={autoBody(source)}
      footer={
        ready ? (
          <Button label="다음" onPress={onNext} />
        ) : (
          <>
            <Button label="지금 설정하기" onPress={() =>
                router.push(ANDROID ? '/capture/android' : { pathname: '/capture/shortcut', params: { trigger: source } })
              }
            />
            <Button label="나중에 할게요" variant="secondary" onPress={onNext} />
          </>
        )
      }
    >
      <Stack gap="xl">
        {PUSH_TRIGGER ? (
          <Segmented items={SOURCES} value={source} onChange={setSource} />
        ) : null}
        <Reanimated.View
          key={source}
          entering={enterRow(200)}
          style={[styles.notice, { backgroundColor: c.fillSoft }]}
        >
          {source === 'push' ? <MerchantIcon merchant={example.from} category={cafe} /> : null}
          <Stack gap="xxs" style={styles.fill}>
            <Row between>
              <Text variant="label1" weight="bold" color="ink">
                {source === 'push' ? '카드 앱 알림' : example.from}
              </Text>
              <Text variant="caption1" color="inkMuted">
                예시
              </Text>
            </Row>
            <Text variant="label1Reading" color="ink">
              {example.text}
            </Text>
          </Stack>
        </Reanimated.View>
        <Reanimated.View key={`${source}-arrow`} entering={enterMark(650)} style={styles.arrow}>
          <IconArrowDown size={24} color={c.brand} />
        </Reanimated.View>
        <Reanimated.View
          key={`${source}-record`}
          entering={enterRow(850)}
          style={[styles.card, styles.result, { borderColor: c.linePrimary }]}
        >
          <ListRow
            leading={<MerchantIcon merchant="컴포즈커피" category={cafe} />}
            title="컴포즈커피"
            subtitle={`카페·간식 · ${example.card}`}
            value="-2,500원"
          />
          <Row>
            <ContentBadge label={ready ? '설정했어요 · 첫 결제를 기다리는 중' : '앱을 열면 이렇게 기록돼요'} tone="brand" />
          </Row>
        </Reanimated.View>
      </Stack>
    </SetupFrame>
  );
}

function DoneStep({ from }: StepProps) {
  const c = useColors();
  const budget = useLedger((s) => s.budget);
  const items = useRecurring((s) => s.items);
  const goal = useMissions((s) => s.weeklyGoal);
  const setup = useAppState((s) => s.setup);
  const complete = useAppState((s) => s.complete);
  const hour = useMissions((s) => s.remindHour);
  const remind = useAppState((s) => s.notify.noSpendRemind);
  const auto = useCapture((s) => s.autoLastAt != null || s.shortcutReadyAt != null);

  const rows = [
    { Icon: IconWallet, title: '한 달 예산', value: wonUnit(budget), hint: `하루 평균 ${wonUnit(Math.round(budget / daysInThisMonth()))}`, on: true },
    { Icon: IconRepeat, title: '고정 지출', value: items.length ? `${items.length}개` : '나중에', hint: items.length ? `매달 ${wonUnit(monthlyTotal(items))}` : undefined, on: items.length > 0 },
    { Icon: IconTarget, title: '무지출 목표', value: `주 ${goal}일`, hint: !setup?.goal ? '기본 목표' : remind ? `매일 ${hourLabel(hour)}에 알림` : '알림 꺼짐', on: true },
    { Icon: IconThunder, title: '카드 자동 기록', value: auto ? '설정함' : '나중에', on: auto },
  ];

  const leave = (record: boolean) => {
    complete();
    router.replace('/');
    if (record) setTimeout(() => router.push('/add'), 0);
  };

  return (
    <SetupFrame
      from={from}
      top={<DrawnCheck />}
      title="준비가 끝났어요"
      body={'오늘 쓴 돈부터 하나 기록해 보세요\n정한 것은 언제든 바꿀 수 있어요'}
      footer={
        <>
          <Button label="첫 지출 기록하기" onPress={() => leave(true)} />
          <Button label="홈 둘러보기" variant="secondary" onPress={() => leave(false)} />
        </>
      }
    >
      {rows.map(({ Icon, title, value, hint, on }, i) => (
        <Reanimated.View key={title} entering={enterRow(450 + i * 90)}>
        <ListRow
          leading={
            <IconBadge tone={on ? 'brandSoft' : 'fill'} round="pill">
              <Icon size={18} color={on ? c.brand : c.inkMuted} />
            </IconBadge>
          }
          title={title}
          subtitle={hint}
          value={value}
          valueColor={on ? 'ink' : 'inkMuted'}
        />
        </Reanimated.View>
      ))}
    </SetupFrame>
  );
}

const STEPS = [BudgetStep, BillStep, GoalStep, AutoStep, DoneStep];

const WAIT_MS = 5000;

/** 쓰던 계정이면 묻지 않고 홈으로 보낸다. 첫 단계를 넘긴 뒤에는 방금 정한 것이라 다시 따지지 않는다. */
function useSetupEntry(answering: boolean): 'wait' | 'ask' {
  const status = useSession((s) => s.status);
  const account = useSession((s) => s.account.kind);
  const complete = useAppState((s) => s.complete);
  const setSetup = useAppState((s) => s.setSetup);
  const [waitedLong, setWaitedLong] = useState(false);
  const [answered, setAnswered] = useState(answering);
  if (answering && !answered) setAnswered(true);

  const entry = answered ? 'ask' : setupEntry({ status, account, used: accountInUse(), waitedLong });

  useEffect(() => {
    const timer = setTimeout(() => setWaitedLong(true), WAIT_MS);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (entry !== 'skip') return;
    const session = useSession.getState();

    if (!session.flash) session.setFlash('쓰던 기록을 불러왔어요');
    if (useLedger.getState().transactions.length > 0) setSetup({ hidden: true });
    complete();
    router.replace('/');
  }, [entry, complete, setSetup]);

  return entry === 'ask' ? 'ask' : 'wait';
}

export default function Setup() {
  const c = useColors();
  const { step } = useLocalSearchParams<{ step?: string }>();
  const at = Math.min(STEPS.length, Math.max(1, Number(step) || 1));
  const Step = STEPS[at - 1];
  const [from, setFrom] = useState<1 | -1>(1);
  const go = (next: number) => {
    setFrom(next > at ? 1 : -1);
    router.setParams({ step: String(next) });
  };
  const entry = useSetupEntry(at > 1);
  const middle = at > 1 && at <= NAMES.length;

  if (entry === 'wait') {
    return (
      <View style={[styles.waiting, { backgroundColor: c.bg }]}>
        <ActivityIndicator color={c.brand} accessibilityLabel="기록을 확인하고 있어요" />
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      <SetupProgress
        names={NAMES}
        step={at}
        onBack={middle ? () => go(at - 1) : undefined}
        onSkip={at === 2 || at === 3 ? () => go(at + 1) : undefined}
      />
      <Step key={at} from={from} onNext={() => go(at + 1)} />
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: screenPadding },
  wrap: { flexWrap: 'wrap', rowGap: space.md },
  custom: { paddingTop: space.xl },
  presets: { flexGrow: 0, marginBottom: space.xl },
  presetRow: { paddingHorizontal: screenPadding, gap: space.md },
  fill: { flex: 1 },
  waiting: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: space.xl, borderRadius: radius.card, padding: space.xl },
  noticeGap: { marginTop: space['3xl'] },
  appIcon: { width: 36, height: 36, borderRadius: radius.sm },
  arrow: { alignItems: 'center' },
  mark: { width: 28, height: 28, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  card: { borderWidth: 1, borderRadius: radius.card, padding: space.xl, gap: space.xl },
  result: { gap: 0, paddingTop: 0 },
});
