import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, font, fonts, radius, space, touch } from './theme';

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** 'radio' when only one can be chosen, 'checkbox' when several can. */
  kind?: 'radio' | 'checkbox';
  size?: 'md' | 'lg';
}

/** A tappable pill. Cook screens use these so people tap instead of type. */
export function Chip({ label, selected, onPress, kind = 'radio', size = 'md' }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={kind}
      accessibilityState={kind === 'radio' ? { selected } : { checked: selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.chip,
        size === 'lg' && styles.chipLg,
        selected && styles.selected,
        pressed && !selected && styles.pressed,
      ]}
    >
      <Text style={[styles.text, size === 'lg' && styles.textLg, selected && styles.textSelected]}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    minHeight: touch.min,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  chipLg: { minHeight: touch.big, paddingHorizontal: space.xl },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  pressed: { backgroundColor: colors.primarySoft },
  text: { fontSize: font.md, fontFamily: fonts.medium, color: colors.text },
  textLg: { fontSize: font.lg },
  textSelected: { color: colors.white, fontFamily: fonts.semibold },
});
