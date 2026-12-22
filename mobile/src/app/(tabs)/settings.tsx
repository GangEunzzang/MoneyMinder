import { router } from 'expo-router';
import { type ReactNode, useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useAppState } from '@/entities/app/store';
import { expenseCategories, incomeCategories } from '@/entities/category/model';
import { useCapture } from '@/entities/capture/store';
import { useCategories } from '@/entities/category/store';
import { isCard } from '@/entities/payment-method/model';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { monthlyTotal } from '@/entities/recurring/model';
import { useRecurring } from '@/entities/recurring/store';
import { useSession } from '@/entities/session/store';
import { useLedger } from '@/entities/transaction/store';
import { AccountRow } from '@/features/auth';
import { captureCopy, notificationCapture, shortcutInbox, useReviewCount } from '@/features/capture';
import { currentStreak, usePendingDay } from '@/features/mission';
import { useRemote, useShareGroups } from '@/features/together';
import { api } from '@/shared/lib/api';
import { wonUnit } from '@/shared/lib/format';
import { type ColorName, radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  IconBank,
  IconButton,
  IconCard,
  IconChartLine,
  IconChevronRight,
  IconDocument,
  IconPersonFill,
  IconPersons,
  IconPiggy,
  IconReceipt,
  IconRepeat,
  IconSettings,
  IconTag,
  ListRow,
  ScreenHeader,
  SectionHeader,
  Stack,
} from '@/shared/ui';

function MenuRow({
  icon,
  tone,
  title,
  subtitle,
  onPress,
}: {
  icon: ReactNode;
  tone: ColorName;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  const c = useColors();

  return (
    <ListRow
      leading={<View style={[styles.glyph, { backgroundColor: c[tone] }]}>{icon}</View>}
      title={title}
      subtitle={subtitle}
      trailing={<IconChevronRight size={16} color={c.inkFaint} />}
      onPress={onPress}
    />
  );
}

export default function AllScreen() {
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const pending = usePendingDay();
  const budget = useLedger((s) => s.budget);
  const recurring = useRecurring((s) => s.items);
  const methods = usePaymentMethods((s) => s.methods);
  const categories = useCategories();
  const nickname = useAppState((s) => s.nickname);
  const captureCount = useReviewCount();
  const account = useSession((s) => s.account);
  const autoLinked = useCapture((s) => s.autoLastAt != null);
  const groups = useShareGroups((s) => s.groups) ?? [];
  const assets = useRemote('assets-summary', () => api.assets.list()).data;

  const streak = useMemo(() => currentStreak(transactions, new Date(), pending), [transactions, pending]);
  const cards = methods.filter(isCard).length;

  return (
    <>
      <ScreenHeader
        variant="display"
        title="전체"
        right={
          <IconButton label="설정" onPress={() => router.push('/preferences')}>
            <IconSettings size={22} color={c.ink} />
          </IconButton>
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AccountRow account={account} onLogin={() => router.push('/login')} />

        <ListRow
          leading={
            <View style={[styles.glyph, { backgroundColor: c.fillStrong }]}>
              <IconPersonFill size={26} color={c.onColorLow} />
            </View>
          }
          title={nickname}
          subtitle={streak > 0 ? `연속 무지출 ${streak}일째 · 프로필 관리` : '프로필 관리'}
          trailing={<IconChevronRight size={16} color={c.inkFaint} />}
          onPress={() => router.push('/profile')}
        />

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="가계부" first />
          <MenuRow
            icon={<IconPiggy size={22} color={c.brand} />}
            tone="brandSoft"
            title="예산"
            subtitle={budget > 0 ? `이번 달 ${wonUnit(budget)}` : '정하지 않음'}
            onPress={() => router.push('/budget')}
          />
          <MenuRow
            icon={<IconRepeat size={22} color={c.violet} />}
            tone="violetSoft"
            title="고정 지출"
            subtitle={recurring.length > 0 ? `매월 ${wonUnit(monthlyTotal(recurring))}` : '없음'}
            onPress={() => router.push('/recurring')}
          />
          <MenuRow
            icon={<IconTag size={22} color={c.mint} />}
            tone="mintSoft"
            title="카테고리"
            subtitle={`지출 ${expenseCategories(categories).length} · 수입 ${incomeCategories(categories).length}`}
            onPress={() => router.push('/categories')}
          />
          <MenuRow
            icon={<IconCard size={22} color={c.peach} />}
            tone="peachSoft"
            title="결제수단"
            subtitle={`카드 ${cards} · 현금 계좌 ${methods.length - cards}`}
            onPress={() => router.push('/payment-methods')}
          />
          <MenuRow
            icon={<IconBank size={22} color={c.mint} />}
            tone="mintSoft"
            title="자산"
            subtitle={
              assets && assets.assets.length > 0
                ? `${assets.assets.length}개 · ${wonUnit(assets.total)}`
                : '직접 적은 금액으로 관리해요'
            }
            onPress={() => router.push('/assets')}
          />
          <MenuRow
            icon={<IconDocument size={22} color={c.red} />}
            tone="redSoft"
            title={captureCopy(notificationCapture.supported).title}
            subtitle={
              captureCount > 0
                ? `확인 ${captureCount}건`
                : autoLinked
                  ? '자동 기록 연결됨'
                  : notificationCapture.supported || shortcutInbox.supported
                    ? '자동 기록 설정 · 문자 붙여넣기'
                    : captureCopy(false).tagline
            }
            onPress={() => router.push('/capture')}
          />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="공유" first />
          <MenuRow
            icon={<IconPersons size={22} color={c.brand} />}
            tone="brandSoft"
            title="공유 그룹"
            subtitle={groups.length > 0 ? `${groups.length}개 · ${groups.map((g) => g.name).join(' · ')}` : '만들고 초대해요'}
            onPress={() => router.push('/together')}
          />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="돌아보기" first />
          <MenuRow
            icon={<IconChartLine size={22} color={c.brand} />}
            tone="brandSoft"
            title="리포트"
            subtitle="카테고리 · 가게별 지출"
            onPress={() => router.push('/stats')}
          />
          <MenuRow
            icon={<IconReceipt size={22} color={c.brand} />}
            tone="brandSoft"
            title="월 결산"
            subtitle="지난달과 비교"
            onPress={() => router.push('/monthly')}
          />
        </Stack>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  group: { paddingTop: space.md, paddingBottom: space.md },
  glyph: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
