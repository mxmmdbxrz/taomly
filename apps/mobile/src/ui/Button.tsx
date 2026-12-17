import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { colors, font, fonts, radius, space, touch } from './theme';

/**
 * primary = plum pill ("Checkout"), dark = ink pill ("Start now"), soft = blush pill ("Done"),
 * secondary = outlined pill ("Sign in"), danger = red, ghost = text-only link.
 */
type Variant = 'primary' | 'secondary' | 'dark' | 'soft' | 'danger' | 'ghost';

interface Props {
  title: string;
  onPress: () => void;
  variant?: Variant;
  /** 'lg' = 56 dp tall, used on cook screens and main actions. */
  size?: 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
  testID?: string;
}

const LIGHT_TEXT: Variant[] = ['primary', 'dark', 'danger'];

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  accessibilityHint,
  testID,
}: Props) {
  const inactive = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        size === 'lg' && styles.lg,
        styles[variant],
        pressed && styles[`${variant}Pressed`],
        inactive && styles.inactive,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={LIGHT_TEXT.includes(variant) ? colors.white : colors.primary} />
      ) : (
        <Text style={[styles.text, size === 'lg' && styles.textLg, styles[`${variant}Text`]]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touch.min,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lg: { minHeight: touch.big },
  inactive: { opacity: 0.45 },
  text: { fontSize: font.md, fontFamily: fonts.semibold },
  textLg: { fontSize: font.lg, fontFamily: fonts.semibold },

  primary: { backgroundColor: colors.primary },
  primaryPressed: { backgroundColor: colors.primaryPressed },
  primaryText: { color: colors.white },

  dark: { backgroundColor: colors.ink },
  darkPressed: { opacity: 0.85 },
  darkText: { color: colors.white },

  soft: { backgroundColor: colors.primarySoft },
  softPressed: { backgroundColor: colors.accent },
  softText: { color: colors.primary },

  secondary: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.ink },
  secondaryPressed: { backgroundColor: colors.surfaceAlt },
  secondaryText: { color: colors.ink },

  danger: { backgroundColor: colors.danger },
  dangerPressed: { opacity: 0.85 },
  dangerText: { color: colors.white },

  ghost: { backgroundColor: 'transparent' },
  ghostPressed: { backgroundColor: colors.primarySoft },
  ghostText: { color: colors.primary },
});
