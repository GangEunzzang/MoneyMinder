import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { won } from '../lib/format';
import { type ColorName, radius, space, useColors } from '../theme';
import { TextButton } from './Button';
import { Row, Stack } from './layout';
import { MAX_FONT_SCALE, Text, textStyle } from './Text';

const DIGITS = /\D/g;

type AmountProps = {
  eyebrow: string;
  eyebrowColor?: ColorName;
  value: string;
  onChange: (next: string) => void;
  sign?: string;
  color?: ColorName;
};

export function AmountField({
  eyebrow,
  eyebrowColor = 'inkMuted',
  value,
  onChange,
  sign,
  color = 'ink',
}: AmountProps) {
  const c = useColors();
  // 이미 콤마가 찍힌 문자열이 들어와도 NaN 이 되지 않게 한다.
  const digits = value.replace(DIGITS, '');

  return (
    <Stack gap="xs" style={styles.amountWrap}>
      <Text variant="label1" weight="medium" color={eyebrowColor}>
        {eyebrow}
      </Text>
      <Row>
        <TextInput
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          value={digits ? (sign ?? '') + won(Number(digits)) : ''}
          onChangeText={(next) => onChange(next.replace(DIGITS, ''))}
          keyboardType="number-pad"
          maxLength={12}
          selectTextOnFocus
          placeholder="0"
          placeholderTextColor={c.inkFaint}
          selectionColor={c.brand}
          accessibilityLabel="금액"
          style={[styles.amountInput, textStyle('title3', 'bold'), styles.input, { color: c[color] }]}
        />
        <Text variant="title3" weight="bold" color={digits ? color : 'inkFaint'}>
          원
        </Text>
      </Row>
    </Stack>
  );
}

type FieldProps = {
  label: string;
  value?: string;
  input?: ReactNode;
  divider?: boolean;
  onPress?: () => void;
};

export function FieldRow({ label, value, input, divider }: FieldProps) {
  return (
    <Row between gap="3xl" py="xl" divider={divider} style={styles.fieldRow}>
      <Text variant="body2" weight="medium">
        {label}
      </Text>
      {input ?? (
        <Text variant="body2" color={value ? 'ink' : 'inkMuted'}>
          {value || '입력'}
        </Text>
      )}
    </Row>
  );
}

export function DetailRow({
  label,
  value,
  divider,
  onPressValue,
}: {
  label: string;
  value: string;
  divider?: boolean;
  /** 값이 비어 채우러 가는 줄. 값 자리가 누르는 글자가 된다. */
  onPressValue?: () => void;
}) {
  return (
    <Row between gap="3xl" py="xl" divider={divider} style={styles.fieldRow}>
      <Text variant="body2" color="inkMuted">
        {label}
      </Text>
      {onPressValue ? (
        <TextButton label={value} onPress={onPressValue} />
      ) : (
        <Text variant="body2" weight="medium" numberOfLines={1} style={styles.detailValue}>
          {value}
        </Text>
      )}
    </Row>
  );
}

export function FieldInput(props: TextInputProps) {
  const c = useColors();

  return (
    <TextInput
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      placeholderTextColor={c.inkMuted}
      selectionColor={c.brand}
      {...props}
      style={[styles.fieldInput, textStyle('body2'), styles.input, { color: c.ink }, props.style]}
    />
  );
}

export function TextField({
  leading,
  invalid,
  onFocus,
  onBlur,
  style,
  ...rest
}: TextInputProps & { leading?: ReactNode; invalid?: boolean }) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  const border = invalid ? c.negativeLine : focused ? c.brandLine : c.lineStrong;

  return (
    <View style={[styles.ring, focused && { borderColor: invalid ? c.negativeSoft : c.brandFocus }]}>
      <Row
        gap="xs"
        style={[styles.textField, rest.multiline && styles.textArea, { borderColor: border }]}
      >
        {leading}
        <TextInput
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          placeholderTextColor={c.inkMuted}
          selectionColor={c.brand}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.textInput,
            !rest.multiline && styles.fillHeight,
            textStyle('body2'),
            styles.input,
            { color: c.ink },
            style,
          ]}
        />
      </Row>
    </View>
  );
}

/** TextField 모양의 누르는 칸. 입력은 눌러서 여는 시트에서 받는다. */
export function FieldButton({
  leading,
  value,
  placeholder,
  onPress,
}: {
  leading?: ReactNode;
  value?: string;
  placeholder: string;
  onPress?: () => void;
}) {
  const c = useColors();

  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <Row gap="xs" style={[styles.textField, { borderColor: c.lineStrong }]}>
        {leading}
        <Text
          variant="body2"
          color={value ? 'ink' : 'inkMuted'}
          numberOfLines={1}
          style={styles.textInput}
        >
          {value || placeholder}
        </Text>
      </Row>
    </Pressable>
  );
}

/** 라벨 + 입력 묶음. */
export function FormField({
  label,
  trailing,
  children,
}: {
  label: string;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Stack gap="md">
      <Row between style={styles.formLabel}>
        <Text variant="label1" weight="bold" color="inkSoft">
          {label}
        </Text>
        {trailing}
      </Row>
      {children}
    </Stack>
  );
}

const RING = 4;

const styles = StyleSheet.create({
  amountWrap: { paddingVertical: space['3xl'] },
  // lineHeight 를 주면 iOS TextInput 글자가 아래로 밀린다.
  input: { lineHeight: undefined, padding: 0 },
  amountInput: { maxWidth: 240, fontVariant: ['tabular-nums'] },
  fieldRow: { minHeight: 48 },
  fieldInput: { flex: 1, minWidth: 140, textAlign: 'right' },
  detailValue: { flexShrink: 1 },
  ring: { margin: -RING, borderWidth: RING, borderColor: 'transparent', borderRadius: radius.xl + RING },
  textField: {
    height: 48,
    paddingHorizontal: space.xl,
    borderWidth: 1,
    borderRadius: radius.xl,
  },
  textArea: { height: undefined, minHeight: 120, paddingVertical: space.xl, alignItems: 'flex-start' },
  textInput: { flex: 1, paddingHorizontal: space.xs },
  // 입력 칸이 상자 높이를 다 채워야 키보드가 올라올 때 iOS 가 상자 전체를 보이게 끌어올린다.
  fillHeight: { alignSelf: 'stretch' },
  formLabel: { paddingHorizontal: space.xxs },
});
