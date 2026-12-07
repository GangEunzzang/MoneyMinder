import { router } from 'expo-router';
import { useMemo } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';

import { useAppState } from '@/entities/app/store';
import { expenseCategories, incomeCategories } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { isCard } from '@/entities/payment-method/model';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { monthlyTotal } from '@/entities/recurring/model';
import { useRecurring } from '@/entities/recurring/store';
import { useMissions } from '@/entities/mission/store';
import { useLedger } from '@/entities/transaction/store';
import { useReviewCount } from '@/features/capture';
import { LEGAL_DOCUMENTS } from '@/features/legal';
import { currentStreak } from '@/features/mission';
import { wonUnit } from '@/shared/lib/format';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  FAB,
  IconChevronRight,
  IconPersonFill,
  ListRow,
  ScreenHeader,
  SectionHeader,
  SettingRow,
  Stack,
  Toggle,
} from '@/shared/ui';

const SOLAR_LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/';

export default function SettingsScreen() {
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const budget = useLedger((s) => s.budget);
  const methods = usePaymentMethods((s) => s.methods);
  const recurring = useRecurring((s) => s.items);
  const weeklyGoal = useMissions((s) => s.weeklyGoal);
  const categories = useCategories();
  const nickname = useAppState((s) => s.nickname);
  const remind = useAppState((s) => s.notify.noSpendRemind);
  const setNotify = useAppState((s) => s.setNotify);
  const captureCount = useReviewCount();

  const streak = useMemo(() => currentStreak(transactions, new Date()), [transactions]);
  const cards = methods.filter(isCard).length;

  return (
    <>
      <ScreenHeader variant="display" title="전체" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ListRow
          leading={
            <View style={[styles.avatar, { backgroundColor: c.fillStrong }]}>
              <IconPersonFill size={26} color={c.onColorLow} />
            </View>
          }
          title={nickname}
          subtitle={`연속 무지출 ${streak}일째 · 프로필 관리`}
          trailing={<IconChevronRight size={16} color={c.inkFaint} />}
          onPress={() => router.push('/profile')}
        />

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="가계부" first />
          <SettingRow label="월 예산" value={wonUnit(budget)} onPress={() => router.push('/budget')} />
          <SettingRow
            label="무지출 미션 목표"
            value={`주 ${weeklyGoal}일`}
            onPress={() => router.push('/missions/settings')}
          />
          <SettingRow
            label="카테고리"
            value={`지출 ${expenseCategories(categories).length} · 수입 ${incomeCategories(categories).length}`}
            onPress={() => router.push('/categories')}
          />
          <SettingRow
            label="결제수단"
            value={`카드 ${cards} · 현금 계좌 ${methods.length - cards}`}
            onPress={() => router.push('/payment-methods')}
          />
          <SettingRow
            label="고정 지출"
            value={recurring.length > 0 ? `매월 ${wonUnit(monthlyTotal(recurring))}` : '없음'}
            onPress={() => router.push('/recurring')}
          />
          <SettingRow
            label="결제 알림 자동기록"
            value={captureCount > 0 ? `확인 ${captureCount}건` : undefined}
            onPress={() => router.push('/capture')}
          />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="돌아보기" first />
          <SettingRow label="통계" onPress={() => router.push('/stats')} />
          <SettingRow label="월 결산" onPress={() => router.push('/monthly')} />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="알림 · 화면" first />
          <SettingRow
            label="무지출 리마인더"
            trailing={<Toggle on={remind} onChange={(on) => setNotify('noSpendRemind', on)} />}
          />
          <SettingRow label="알림 설정" onPress={() => router.push('/notifications')} />
          <SettingRow label="다크 모드" value="시스템" dimmed />
          <SettingRow label="홈 위젯 · 빠른 기록" value="준비 중" dimmed />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="계정" first />
          <SettingRow
            label="데이터 관리"
            value="내보내기 · 탈퇴"
            onPress={() => router.push('/data')}
          />
          <SettingRow label="로그아웃" dimmed />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="약관 및 정책" first />
          {LEGAL_DOCUMENTS.map((doc) => (
            <SettingRow
              key={doc.slug}
              label={doc.title}
              onPress={() => router.push({ pathname: '/legal/[slug]', params: { slug: doc.slug } })}
            />
          ))}
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="정보" first />
          <SettingRow
            label="아이콘"
            value="Solar · 480 Design · CC BY 4.0"
            onPress={() => Linking.openURL(SOLAR_LICENSE_URL).catch(() => {})}
          />
        </Stack>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: FAB + space['6xl'] },
  group: { paddingTop: space.md, paddingBottom: space.md },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
