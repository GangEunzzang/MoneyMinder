import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Share, StyleSheet } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { useLedger } from '@/entities/transaction/store';
import { useInvest } from '@/features/invest';
import { useInbox } from '@/features/notification';
import { type LoginOption, leaveSocialAccount, PROVIDER_NAME } from '@/features/auth';
import { useSession } from '@/entities/session/store';
import { leaveAccount } from '@/features/sync';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  ConfirmDialog,
  IconBadge,
  IconChevronRight,
  IconDocument,
  IconPerson,
  ListRow,
  Row,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  Snackbar,
  Stack,
  Text,
  TextButton,
} from '@/shared/ui';

/** 엑셀이 쉼표를 열 구분으로 먹으므로 값 안의 쉼표·따옴표는 감싸서 내보낸다. */
function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export default function DataScreen() {
  const transactions = useLedger((s) => s.transactions);
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);
  const c = useColors();
  const account = useSession((s) => s.account);
  const social = account.kind === 'social';
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const leave = async () => {
    if (busy) return;

    setBusy(true);
    setLeaving(false);

    try {
      await leaveSocialAccount();
      await leaveAccount();
      useInvest.setState(useInvest.getInitialState(), true);
      useInbox.setState(useInbox.getInitialState(), true);
      router.replace('/onboarding');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = async () => {
    const methodName = new Map(methods.map((m) => [m.id, m.name]));
    const head = ['날짜', '유형', '금액', '카테고리', '결제수단', '결제처', '메모'];
    const rows = transactions.map((t) =>
      [
        t.date,
        t.type === 'expense' ? '지출' : '수입',
        String(t.amount),
        findCategory(categories, t.categoryId).label,
        t.paymentMethodId ? (methodName.get(t.paymentMethodId) ?? '') : '',
        t.merchant,
        t.memo,
      ]
        .map(csvCell)
        .join(','),
    );

    await Share.share({ message: [head.join(','), ...rows].join('\n') });
  };

  return (
    <>
      <ScreenHeader title="데이터 관리" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack style={styles.group}>
          <SectionHeader title="기록 보관 상태" first />
          <Stack gap="md">
            {social ? (
              <SectionMessage
                variant="positive"
                title={`${PROVIDER_NAME[account.provider as LoginOption]} 계정에 저장하고 있어요`}
                description="기기를 바꿔도 로그인하면 그대로 이어져요"
              />
            ) : (
              <SectionMessage title="로그인 없이 쓰고 있어요" description="계정을 연결하면 다른 기기에서 기록을 이어 쓸 수 있어요" />
            )}
            {social ? null : (
              <ListRow
                leading={
                  <IconBadge tone="brandSoft" round="pill">
                    <IconPerson size={18} color={c.brand} />
                  </IconBadge>
                }
                title="계정 연결"
                subtitle="로그인 방법과 기록 연결 확인"
                trailing={<IconChevronRight size={16} color={c.inkFaint} />}
                onPress={() => router.push('/login')}
              />
            )}
          </Stack>
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader title="내보내기" first />
          <ListRow
            leading={
              <IconBadge tone="brandSoft" round="pill">
                <IconDocument size={18} color={c.brand} />
              </IconBadge>
            }
            title="CSV로 내보내기"
            subtitle="날짜 · 금액 · 카테고리 · 결제처"
            value={`${transactions.length}건`}
            dimmed={transactions.length === 0}
            trailing={<IconChevronRight size={16} color={c.inkFaint} />}
            onPress={transactions.length > 0 ? exportCsv : undefined}
          />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader title="계정 삭제" first />
          <Stack gap="xl" style={styles.leave}>
            <Text variant="body2" color="inkSoft">
              탈퇴 전에 필요한 기록을 내보내 주세요
            </Text>
            <Row>
              <TextButton
                label={busy ? '처리 중' : '회원 탈퇴'}
                color="negative"
                onPress={busy ? undefined : () => setLeaving(true)}
              />
            </Row>
          </Stack>
        </Stack>
      </ScrollView>

      <ConfirmDialog
        visible={leaving}
        title="정말 탈퇴하시겠어요?"
        message={'모든 기록과 무지출 스트릭을 지워요\n복구할 수 없어요'}
        confirmLabel="탈퇴하기"
        onCancel={() => setLeaving(false)}
        onConfirm={leave}
      />

      <Snackbar
        visible={failed}
        heading="탈퇴하지 못했어요"
        description="서버에 연결하지 못했어요. 기록은 그대로예요. 잠시 뒤 다시 시도해 주세요."
        onDismiss={() => setFailed(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['7xl'] },
  group: { paddingTop: space.md, paddingBottom: space.xl },
  leave: { paddingTop: space.md },
});
