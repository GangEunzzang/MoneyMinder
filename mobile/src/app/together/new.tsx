import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { MAX_MEMBERS, useShareGroups } from '@/features/together';
import { api } from '@/shared/lib/api';
import { screenPadding, space } from '@/shared/theme';
import {
  ActionArea,
  Button,
  Chip,
  FormField,
  KeyboardFrame,
  Note,
  Row,
  ScreenHeader,
  Snackbar,
  TextField,
} from '@/shared/ui';

const SUGGESTIONS = ['우리 집', '데이트', '제주 여행', '회사 점심'];

export default function NewGroup() {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const trimmed = name.trim();

  const create = () => {
    if (!trimmed || saving) return;
    setSaving(true);
    api.sharing
      .create(trimmed)
      .then((group) => {
        void useShareGroups.getState().load();
        router.replace(`/together/${group.groupId}/invite?created=1`);
      })
      .catch(() => {
        setSaving(false);
        setFailed(true);
      });
  };

  return (
    <KeyboardFrame>
      <ScreenHeader title="공유 그룹 만들기" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <FormField label="그룹 이름">
          <TextField
            value={name}
            onChangeText={setName}
            placeholder="우리 집"
            accessibilityLabel="그룹 이름"
            maxLength={20}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={create}
          />
        </FormField>
        <Row gap="md" style={styles.chips}>
          {SUGGESTIONS.map((s) => (
            <Chip key={s} label={s} selected={trimmed === s} onPress={() => setName(s)} />
          ))}
        </Row>
        <Note>{`기록은 각자 가계부에 남고 공유한 것만 함께 봐요\n만든 사람이 관리자가 돼요 · 나를 포함해 최대 ${MAX_MEMBERS}명`}</Note>
      </ScrollView>
      <ActionArea>
        <Button label="만들고 초대하기" muted={!trimmed || saving} onPress={create} />
      </ActionArea>
      <Snackbar
        visible={failed}
        heading="그룹을 만들지 못했어요"
        description="연결되면 다시 시도해 주세요"
        onDismiss={() => setFailed(false)}
      />
    </KeyboardFrame>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: screenPadding, paddingTop: space.xl },
  chips: { flexWrap: 'wrap', paddingTop: space.xl },
});
