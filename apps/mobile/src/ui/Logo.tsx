import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from './theme';

/** Taomly mark: round "T" monogram + wordmark. `light` = for plum backgrounds. */
export function Logo({ size = 40, light = false, wordmark = true }: { size?: number; light?: boolean; wordmark?: boolean }) {
  const fg = light ? colors.primary : colors.white;
  const bg = light ? colors.white : colors.primary;
  return (
    <View style={styles.row} accessible accessibilityRole="image" accessibilityLabel="Taomly">
      <View style={[styles.mark, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
        <Text style={[styles.monogram, { color: fg, fontSize: size * 0.62, lineHeight: size * 0.8 }]}>T</Text>
      </View>
      {wordmark ? (
        <Text style={[styles.word, { fontSize: size * 0.72, color: light ? colors.white : colors.ink }]}>Taomly</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { alignItems: 'center', justifyContent: 'center' },
  monogram: { fontFamily: fonts.serif, textAlign: 'center', includeFontPadding: false },
  word: { fontFamily: fonts.bold, letterSpacing: -0.5 },
});
