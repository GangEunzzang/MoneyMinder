import { router, useFocusEffect } from 'expo-router';
import { type ReactNode, useCallback, useState } from 'react';
import { Pressable, StyleSheet, useColorScheme, View } from 'react-native';

import { useColors, space as spacing } from '@/shared/theme';
import {
  BottomSheet,
  IconBadge,
  IconPersonFill,
  Row,
  ScreenHeader,
  SheetOption,
  TextButton,
} from '@/shared/ui';

import { ME_SPACE, useSpace } from '../model/space';
import { useShareGroups } from '../model/groups';
import { AvatarStack, GroupGlyph } from './parts';

export function useSpaceGroup() {
  const current = useSpace((s) => s.space);
  const groups = useShareGroups((s) => s.groups);

  return groups?.find((g) => g.id === current);
}

export function SpaceHeader({
  meLabel,
  right,
  groupRight,
}: {
  meLabel: string;
  right?: ReactNode;
  groupRight?: ReactNode;
}) {
  const c = useColors();
  const tint = useColorScheme() === 'dark' ? 'brandFocus' : 'brandSoft';
  const groups = useShareGroups((s) => s.groups) ?? [];
  const setSpace = useSpace((s) => s.setSpace);
  const spaceGroup = useSpaceGroup();
  const members = useShareGroups((s) => (spaceGroup ? s.members[spaceGroup.id] : undefined));

  const spaceId = spaceGroup?.id;

  useFocusEffect(
    useCallback(() => {
      if (!spaceId) return;
      void useShareGroups.getState().load();
      void useShareGroups.getState().loadMembers(spaceId);
    }, [spaceId]),
  );
  const [open, setOpen] = useState(false);

  const pick = (id: string) => {
    setSpace(id);
    setOpen(false);
  };

  return (
    <>
      <View
        style={spaceGroup ? [styles.tint, { backgroundColor: c[tint], borderBottomColor: c.line }] : null}
      >
        <ScreenHeader
          variant="display"
          title={spaceGroup?.name ?? meLabel}
          onPressTitle={() => {
            setOpen(true);
            void useShareGroups.getState().load();
          }}
          right={
            spaceGroup ? (
              <Row gap="md" center>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`멤버 ${spaceGroup.memberCount}명 보기`}
                  hitSlop={spacing.md}
                  onPress={() => router.push(`/together/${spaceGroup.id}/members`)}
                >
                  {members ? <AvatarStack members={members} tint={tint} /> : null}
                </Pressable>
                {groupRight ?? right}
              </Row>
            ) : (
              right
            )
          }
        />
      </View>
      <BottomSheet visible={open} title="볼 곳 고르기" onClose={() => setOpen(false)}>
        <SheetOption
          label={meLabel}
          value="나만 봐요"
          leading={
            <IconBadge tone="fill" size={32} round="pill">
              <IconPersonFill size={18} color={c.inkSoft} />
            </IconBadge>
          }
          selected={!spaceGroup}
          onPress={() => pick(ME_SPACE)}
        />
        {groups.map((g) => (
          <SheetOption
            key={g.id}
            label={g.name}
            value={`${g.memberCount}명`}
            leading={<GroupGlyph size={32} />}
            selected={g.id === spaceGroup?.id}
            onPress={() => pick(g.id)}
          />
        ))}
        <Row gap="4xl" center style={styles.action}>
          <TextButton
            label="공유 그룹 만들기"
            onPress={() => {
              setOpen(false);
              router.push('/together/new');
            }}
          />
          <TextButton
            label="초대 링크로 참여"
            color="inkMuted"
            onPress={() => {
              setOpen(false);
              router.push('/together/join');
            }}
          />
        </Row>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  action: { paddingTop: spacing.xl },
  tint: { borderBottomWidth: StyleSheet.hairlineWidth },
});
