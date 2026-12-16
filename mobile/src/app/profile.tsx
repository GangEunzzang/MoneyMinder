import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useAppState } from '@/entities/app/store';
import { useLedger } from '@/entities/transaction/store';
import { currentStreak, usePendingDay } from '@/features/mission';
import { screenPadding, space } from '@/shared/theme';
import {
  ActionArea,
  Button,
  FormField,
  IconBadge,
  KeyboardFrame,
  Note,
  ScreenHeader,
  Stack,
  Text,
  TextField,
} from '@/shared/ui';

export default function ProfileEdit() {
  const nickname = useAppState((s) => s.nickname);
  const email = useAppState((s) => s.email);
  const bio = useAppState((s) => s.bio);
  const editProfile = useAppState((s) => s.editProfile);
  const transactions = useLedger((s) => s.transactions);
  const pending = usePendingDay();

  const [draftName, setDraftName] = useState(nickname);
  const [draftEmail, setDraftEmail] = useState(email);
  const [draftBio, setDraftBio] = useState(bio);

  const streak = currentStreak(transactions, new Date(), pending);
  const canSave = draftName.trim().length > 0;

  const save = () => {
    if (!canSave) return;
    editProfile({ nickname: draftName.trim(), email: draftEmail.trim(), bio: draftBio.trim() });
    router.back();
  };

  return (
    <>
      <ScreenHeader title="프로필 편집" />
      <KeyboardFrame>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Stack gap="xl" center style={styles.head}>
            <IconBadge tone="brandFill" size={64} round="pill">
              <Text variant="heading1" weight="bold" color="onColor">
                {(draftName.trim() || '?').slice(0, 1)}
              </Text>
            </IconBadge>
            {streak > 0 ? (
              <Text variant="label2" color="inkMuted">
                연속 무지출 {streak}일째
              </Text>
            ) : null}
          </Stack>

          <Stack gap="3xl">
            <FormField label="닉네임">
              <TextField
                value={draftName}
                onChangeText={setDraftName}
                placeholder="닉네임"
                invalid={!canSave}
                accessibilityLabel="닉네임"
              />
            </FormField>
            <FormField label="이메일" trailing={<Text variant="caption1" color="inkMuted">선택</Text>}>
              <TextField
                value={draftEmail}
                onChangeText={setDraftEmail}
                placeholder="name@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                accessibilityLabel="이메일"
              />
            </FormField>
            <FormField label="한 줄 소개" trailing={<Text variant="caption1" color="inkMuted">선택</Text>}>
              <TextField
                value={draftBio}
                onChangeText={setDraftBio}
                placeholder="무지출 챌린저"
                accessibilityLabel="한 줄 소개"
              />
            </FormField>
          </Stack>

          <Note>닉네임은 공유 그룹 멤버에게 보여요. 이메일 · 소개는 이 기기에만 저장돼요.</Note>
        </ScrollView>

        <ActionArea>
          <Button label="저장하기" muted={!canSave} onPress={save} />
        </ActionArea>
      </KeyboardFrame>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  head: { paddingTop: space['3xl'], paddingBottom: space['5xl'] },
});
