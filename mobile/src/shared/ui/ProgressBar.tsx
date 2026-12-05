import { StyleSheet, View } from 'react-native';

import { type ColorName, radius, space, useColors } from '../theme';
import { NumText } from './Text';

type Props = {
  /** 0~1. 범위 밖은 잘라낸다. */
  value: number;
  color?: ColorName;
  height?: number;
  label?: string;
};

export function ProgressBar({ value, color = 'brandFill', height = 2, label }: Props) {
  const c = useColors();
  const ratio = Math.max(0, Math.min(1, value));
  const filled = `${ratio * 100}%` as const;
  const round = height > 2 ? radius.pill : 0;

  return (
    <View style={[styles.track, { height, borderRadius: round, backgroundColor: c.fill }]}>
      <View
        style={[
          { width: filled, height, borderRadius: round, backgroundColor: c[color] },
          label ? styles.labelled : null,
        ]}
      >
        {label ? (
          <NumText variant="caption2" weight="bold" color="onColor">
            {label}
          </NumText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { overflow: 'hidden', width: '100%' },
  labelled: { alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: space.md },
});
