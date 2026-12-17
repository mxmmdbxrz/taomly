import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, font, fonts, radius, shadow, space } from './theme';

interface Props {
  /** e.g. "Total price" */
  label: string;
  /** Already formatted, e.g. "90 000 so‘m" */
  total: string;
  /** The main button (takes the rest of the row). */
  children: ReactNode;
  /** Draw its own white sticky bar (screens that don't use <Screen footer>). */
  standalone?: boolean;
}

/** "Total price 36 000 so‘m  [ Checkout ]" — the sticky bottom bar of the design. */
export function PriceBar({ label, total, children, standalone = false }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.row, standalone && [styles.standalone, { paddingBottom: space.lg + insets.bottom }]]}>
      <View style={styles.totalBox} accessible accessibilityLabel={`${label}: ${total}`}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.total} numberOfLines={1} adjustsFontSizeToFit>
          {total}
        </Text>
      </View>
      <View style={styles.action}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  standalone: {
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    ...shadow.bar,
  },
  totalBox: { maxWidth: '42%' },
  label: { fontSize: 13, fontFamily: fonts.regular, color: colors.textMuted },
  total: { fontSize: font.lg, fontFamily: fonts.bold, color: colors.text },
  action: { flex: 1 },
});
