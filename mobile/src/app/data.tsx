import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Share, StyleSheet } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { useLedger } from '@/entities/transaction/store';
import { useInvest } from '@/features/invest';
import { leaveSocialAccount } from '@/features/auth';
import { leaveAccount } from '@/features/sync';
import { screenPadding, space } from '@/shared/theme';
import {
  Band,
  ConfirmDialog,
  Note,
  ScreenHeader,
  SectionHeader,
  SettingRow,
  Snackbar,
  Stack,
} from '@/shared/ui';

/** 엑셀이 쉼표를 열 구분으로 먹으므로 값 안의 쉼표·따옴표는 감싸서 내보낸다. */
function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export default function DataScreen() {
  const transactions = useLedger((s) => s.transactions);
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);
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
          <SectionHeader size="xsmall" title="내보내기" first />
          <SettingRow
            label="CSV로 내보내기"
            value={`${transactions.length}건`}
            onPress={transactions.length > 0 ? exportCsv : undefined}
            dimmed={transactions.length === 0}
          />
          <SettingRow label="전체 데이터 백업" value="준비 중" dimmed />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="가져오기" first />
          <SettingRow label="백업에서 복원" value="준비 중" dimmed />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="계정" first />
          <SettingRow label="로그아웃" dimmed />
          <SettingRow
            label="회원 탈퇴"
            value={busy ? '처리 중' : undefined}
            danger
            dimmed={busy}
            onPress={busy ? undefined : () => setLeaving(true)}
          />
        </Stack>

        <Note>내보내기는 기기의 공유 시트를 열어요. 메일·메모 등 원하는 곳으로 보내면 돼요.</Note>
      </ScrollView>

      <ConfirmDialog
        visible={leaving}
        title="정말 탈퇴하시겠어요?"
        message={'모든 기록과 무지출 스트릭이\n영구 삭제되며 복구할 수 없어요'}
        confirmLabel="탈퇴하기"
        onCancel={() => setLeaving(false)}
        onConfirm={leave}
      />

      <Snackbar
        visible={failed}
        heading="탈퇴하지 못했어요"
        description="서버에 연결되지 않아 기록을 그대로 뒀어요. 잠시 뒤 다시 시도해 주세요."
        onDismiss={() => setFailed(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['7xl'] },
  group: { paddingTop: space.md, paddingBottom: space.md },
});
