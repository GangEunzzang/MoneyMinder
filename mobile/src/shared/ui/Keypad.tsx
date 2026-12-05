import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { radius, space, useColors } from '../theme';
import { PressOverlay } from './interaction';
import { IconArrowLeft } from './montage-icons';
import { Text } from './Text';

const BACKSPACE = '⌫';

const KEYS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['00', '0', BACKSPACE],
] as const;

const MAX_DIGITS = 12;

/**
 * 금액 전용 키패드. 시스템 키보드는 화면 절반을 덮어
 * 같은 화면의 카테고리·결제수단을 못 고르게 만든다.
 */
export function Keypad({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const c = useColors();
  // 채워진 금액을 고치러 들어왔을 때 첫 숫자는 이어 붙이지 않고 갈아엎는다. ⌫ 를 누르면 그때부터 이어 쓴다.
  const [typed, setTyped] = useState(false);

  const press = (key: string) => {
    if (key === BACKSPACE) {
      setTyped(true);
      onChange(value.slice(0, -1));

      return;
    }

    const base = typed ? value : '';
    setTyped(true);

    // "000" 은 금액이 아니다.
    const next = base === '' && key.startsWith('0') ? '' : base + key;
    if (next.length <= MAX_DIGITS) onChange(next);
  };

  return (
    <View style={styles.pad}>
      {KEYS.map((row) => (
        <View key={row.join()} style={styles.row}>
          {row.map((key) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={key === BACKSPACE ? '지우기' : key}
              onPress={() => press(key)}
              style={styles.key}
            >
              {({ pressed }) => (
                <>
                  <PressOverlay pressed={pressed} strength="light" radius={radius.lg} />
                  {key === BACKSPACE ? (
                    <IconArrowLeft size={24} color={c.ink} />
                  ) : (
                    <Text variant="title3" weight="medium">
                      {key}
                    </Text>
                  )}
                </>
              )}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.xl, paddingBottom: space.xs },
  row: { flexDirection: 'row' },
  key: { flex: 1, height: 52, alignItems: 'center', justifyContent: 'center' },
});
