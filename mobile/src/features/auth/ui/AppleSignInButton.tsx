import * as AppleAuthentication from 'expo-apple-authentication';
import { type StyleProp, StyleSheet, useColorScheme, View, type ViewStyle } from 'react-native';

/**
 * Apple 이 승인한 문구 · 로고 · 색을 그대로 쓰도록 시스템 버튼을 그린다. 배경색과 모서리는 style 로 바꾸면 심사 규칙에 어긋난다.
 * 문구는 기기 언어를 따른다(app.json 의 CFBundleAllowMixedLocalizations).
 */
export function AppleSignInButton({
  cornerRadius,
  disabled,
  style,
  onPress,
}: {
  cornerRadius: number;
  disabled: boolean;
  style: StyleProp<ViewStyle>;
  onPress: () => void;
}) {
  const dark = useColorScheme() === 'dark';

  return (
    <View
      style={[style, disabled ? styles.disabled : null]}
      pointerEvents={disabled ? 'none' : 'auto'}
      accessibilityState={{ disabled }}
    >
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
        buttonStyle={
          dark
            ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
            : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
        }
        cornerRadius={cornerRadius}
        style={styles.fill}
        onPress={onPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  disabled: { opacity: 0.4 },
});
