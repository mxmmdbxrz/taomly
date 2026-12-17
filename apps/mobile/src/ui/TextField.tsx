import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, font, fonts, radius, space, touch } from './theme';

type Props = ComponentProps<typeof TextInput> & {
  label: string;
  /** Already-translated error text. */
  error?: string;
  hint?: string;
  /** Fixed text shown before the input, e.g. "+998". */
  prefix?: ReactNode;
};

export function TextField({ label, error, hint, prefix, style, ...inputProps }: Props) {
  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, !!error && styles.boxError]}>
        {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          placeholderTextColor={colors.textMuted}
          style={[styles.input, style]}
          {...inputProps}
        />
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: space.xs },
  label: { fontSize: font.sm, fontFamily: fonts.medium, color: colors.text },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touch.min,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
  },
  boxError: { borderColor: colors.danger },
  prefix: { fontSize: font.lg, fontFamily: fonts.medium, color: colors.textMuted, marginRight: space.sm },
  input: { flex: 1, fontSize: font.lg, fontFamily: fonts.regular, color: colors.text, paddingVertical: space.md },
  error: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.danger },
  hint: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.textMuted },
});
