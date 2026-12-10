import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { aliasHolder, describe, KIND_LABEL } from '@/entities/payment-method/model';
import { CardFace } from '@/entities/payment-method/CardFace';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { filterMonth, monthKey } from '@/entities/transaction/model';
import { linkCard } from '@/features/capture';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { signedWon, withParticle, won } from '@/shared/lib/format';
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
  Stack,
  Summary,
  TextField,
  TextButton,
} from '@/shared/ui';

export default function PaymentMethodDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const methods = usePaymentMethods((s) => s.methods);
  const method = methods.find((m) => m.id === id);
  const remove = usePaymentMethods((s) => s.remove);
  const transactions = useLedger((s) => s.transactions);
  const categories = useCategories();
  const linkAlias = usePaymentMethods((s) => s.linkAlias);
  const [confirming, setConfirming] = useState(false);
  const [aliasOpen, setAliasOpen] = useState(false);
  const [alias, setAlias] = useState('');
  const [moving, setMoving] = useState<{ alias: string; from: string } | null>(null);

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
          {method.kind === 'cash' ? null : (
            <SettingRow
              label="결제 알림에 적히는 이름"
              value={method.captureAlias ?? '없음'}
              onPress={() => {
                setAlias(method.captureAlias ?? '');
                setAliasOpen(true);
              }}
            />
          )}
          <SettingRow
            label="결제수단 삭제"
            danger
            divider={method.kind !== 'cash'}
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
            autoFocus
          />
          <Button label={alias.trim() ? '저장' : '연결 끊기'} onPress={saveAlias} />
        </Stack>
      </BottomSheet>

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
