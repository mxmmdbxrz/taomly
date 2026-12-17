import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, font, fonts, space } from './theme';

/** A titled block in a form: "Price", "When will it be ready?"... */
export function Section({ title, hint, error, children }: { title: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {children}
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  title: { fontSize: font.lg, fontFamily: fonts.semibold, color: colors.text },
  hint: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.textMuted },
  error: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.danger },
});
