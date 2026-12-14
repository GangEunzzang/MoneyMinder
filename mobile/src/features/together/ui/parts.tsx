import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { dateHeading, signedWon, wonUnit } from '@/shared/lib/format';
import { type ColorName, radius, space, useColors } from '@/shared/theme';
import {
  BottomSheet,
  CategoryIcon,
  ConfirmDialog,
  IconBadge,
  IconBank,
  IconClose,
  IconCoinsFill,
  IconPersons,
  IconPiggy,
  ListRow,
  ProgressBar,
  Row,
  SheetOption,
  Text,
} from '@/shared/ui';

import { type AssetIcon, type CategoryUse, type Entry, type GroupSummary, ME, type Member } from '../model/types';
import { type LeaveImpact, leaveLines, memberTint, OTHER_ID } from '../model/view';

function shortDate(key: string): string {
  return `${Number(key.slice(5, 7))}월 ${Number(key.slice(8, 10))}일`;
}

export function GroupGlyph({ size = 36 }: { size?: number }) {
  const c = useColors();

  return (
    <IconBadge tone="brandSoft" size={size} round="pill">
      <IconPersons size={Math.round(size * 0.56)} color={c.brand} />
    </IconBadge>
  );
}

function NoGroupGlyph() {
  const c = useColors();

  return (
    <IconBadge tone="fill" size={32} round="pill">
      <IconClose size={16} color={c.inkMuted} />
    </IconBadge>
  );
}

const ASSET_ICON = { bank: IconBank, piggy: IconPiggy, coins: IconCoinsFill } as const;

export function AssetMark({ icon }: { icon: AssetIcon }) {
  const c = useColors();
  const Icon = ASSET_ICON[icon];

  return (
    <IconBadge tone="mintSoft">
      <Icon size={20} color={c.mint} />
    </IconBadge>
  );
}

export function MemberMark({
  member,
  members,
  size = 36,
}: {
  member: Member;
  members: readonly Member[];
  size?: number;
}) {
  const t = memberTint(members, member.id);

  return (
    <IconBadge tone={t.soft} size={size} round="pill">
      <Text variant={size < 36 ? 'caption1' : 'label1'} weight="bold" color={t.tint} accessible={false}>
        {member.id === ME ? '나' : member.name.slice(0, 1)}
      </Text>
    </IconBadge>
  );
}

const STACK_MAX = 4;

export function AvatarStack({ members, tint }: { members: readonly Member[]; tint?: ColorName }) {
  const c = useColors();
  const ordered = [...members.filter((m) => m.id === ME), ...members.filter((m) => m.id !== ME)];
  const shown = ordered.slice(0, STACK_MAX);
  const rest = members.length - shown.length;
  const ring = (i: number, child: ReactNode, key?: string) => (
    <View key={key} style={[styles.ring, i > 0 && styles.overlap, { backgroundColor: c.bg }]}>
      {tint ? <View style={[StyleSheet.absoluteFill, { backgroundColor: c[tint] }]} /> : null}
      {child}
    </View>
  );

  return (
    <Row accessible accessibilityLabel={`멤버 ${members.length}명`}>
      {shown.map((m, i) => ring(i, <MemberMark member={m} members={members} size={28} />, m.id))}
      {rest > 0
        ? ring(
            shown.length,
            <IconBadge tone="fill" size={28} round="pill">
              <Text variant="caption2" weight="bold" color="inkSoft" accessible={false}>
                {`+${rest}`}
              </Text>
            </IconBadge>,
          )
        : null}
    </Row>
  );
}

export function EntryRow({
  entry,
  members,
  withDate,
  byAvatar,
  onPress,
}: {
  entry: Entry;
  members: readonly Member[];
  withDate?: boolean;
  byAvatar?: boolean;
  onPress?: () => void;
}) {
  const categories = useCategories();
  const cat = findCategory(categories, entry.categoryId);
  const label = entry.custom?.label ?? cat.label;
  const who = entry.by === ME ? '내가 공유' : `${entry.byName} 공유`;
  const income = entry.type === 'income';
  const author = members.find((m) => m.id === entry.by) ?? {
    id: entry.by,
    name: entry.byName,
    role: 'member' as const,
  };

  if (byAvatar) {
    return (
      <ListRow
        leading={<MemberMark member={author} members={members} />}
        title={entry.merchant || label}
        subtitle={[author.id === ME ? '나' : author.name, label, withDate ? shortDate(entry.date) : null]
          .filter(Boolean)
          .join(' · ')}
        value={signedWon(income ? entry.amount : -entry.amount)}
        valueColor={income ? 'positive' : 'ink'}
        onPress={onPress}
      />
    );
  }

  return (
    <ListRow
      leading={
        <CategoryIcon
          icon={entry.custom?.icon ?? cat.icon}
          tint={entry.custom ? 'smoke' : cat.tint}
          tintSoft={entry.custom ? 'surface2' : cat.tintSoft}
        />
      }
      title={entry.merchant || label}
      subtitle={[withDate ? dateHeading(entry.date) : null, label, who].filter(Boolean).join(' · ')}
      value={signedWon(income ? entry.amount : -entry.amount)}
      valueColor={income ? 'positive' : 'ink'}
      onPress={onPress}
    />
  );
}

export function GroupPickerSheet({
  visible,
  title = '공유하기',
  groups,
  value,
  onPick,
  onClose,
}: {
  visible: boolean;
  title?: string;
  groups: readonly GroupSummary[];
  value: string | null;
  onPick: (groupId: string | null) => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet visible={visible} title={title} onClose={onClose}>
      <SheetOption
        label="공유 안 함"
        leading={<NoGroupGlyph />}
        selected={value == null}
        onPress={() => onPick(null)}
      />
      {groups.map((g) => (
        <SheetOption
          key={g.id}
          label={g.name}
          value={`${g.memberCount}명`}
          leading={<GroupGlyph size={32} />}
          selected={g.id === value}
          onPress={() => onPick(g.id)}
        />
      ))}
    </BottomSheet>
  );
}

export function LeaveDialog({
  visible,
  groupName,
  impact,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  groupName: string;
  impact: LeaveImpact;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmDialog
      visible={visible}
      title={`${groupName}에서 나갈까요?`}
      message={leaveLines(impact)}
      confirmLabel="나가기"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

const styles = StyleSheet.create({
  ring: { padding: space.xxs, borderRadius: radius.pill, overflow: 'hidden' },
  overlap: { marginLeft: -space.md },
});

export function CategoryUseRows({ rows }: { rows: readonly CategoryUse[] }) {
  const categories = useCategories();

  return (
    <>
      {rows.map((row) => {
        const other = row.id === OTHER_ID;
        const cat = findCategory(categories, other ? 'etc' : row.id);

        return (
          <ListRow
            key={row.key}
            leading={
              <CategoryIcon
                icon={cat.icon}
                tint={other ? 'smoke' : cat.tint}
                tintSoft={other ? 'surface2' : cat.tintSoft}
              />
            }
            title={other ? '그 외' : row.label}
            subtitle={`${row.count}건 · ${row.share}%`}
            value={wonUnit(row.amount)}
            valueOnTitle
            below={
              <ProgressBar value={row.share / 100} height={space.xs} color={other ? 'smoke' : cat.tint} />
            }
          />
        );
      })}
    </>
  );
}
