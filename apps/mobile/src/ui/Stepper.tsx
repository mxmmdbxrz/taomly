import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, font, fonts, space, touch } from './theme';

interface Props {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Spoken names for the − and + buttons. */
  decreaseLabel: string;
  increaseLabel: string;
  disabled?: boolean;
  /** 'sm' = compact round buttons (cart rows); 'lg' = big buttons (cook screens). */
  size?: 'sm' | 'lg';
}

/** Round − 10 + control: no keyboard needed. */
export function Stepper({ value, onChange, min = 1, max = 500, step = 1, decreaseLabel, increaseLabel, disabled, size = 'lg' }: Props) {
  const canDecrease = !disabled && value - step >= min;
  const canIncrease = !disabled && value + step <= max;
  const sm = size === 'sm';
  return (
    <View style={[styles.row, sm && styles.rowSm]} accessibilityRole="adjustable" accessibilityValue={{ now: value, min, max }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={decreaseLabel}
        disabled={!canDecrease}
        onPress={() => onChange(value - step)}
        hitSlop={sm ? 6 : 0}
        style={({ pressed }) => [styles.button, sm && styles.buttonSm, pressed && styles.pressed, !canDecrease && styles.disabled]}
      >
        <Ionicons name="remove" size={sm ? 20 : 26} color={colors.ink} />
      </Pressable>
      <Text style={[styles.value, sm && styles.valueSm]}>{value}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={increaseLabel}
        disabled={!canIncrease}
        onPress={() => onChange(value + step)}
        hitSlop={sm ? 6 : 0}
        style={({ pressed }) => [styles.button, styles.plus, sm && styles.buttonSm, pressed && styles.plusPressed, !canIncrease && styles.disabled]}
      >
        <Ionicons name="add" size={sm ? 20 : 26} color={colors.white} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  rowSm: { gap: space.md },
  button: {
    width: touch.big,
    height: touch.big,
    borderRadius: touch.big / 2,
    borderWidth: 1.5,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonSm: { width: 36, height: 36, borderRadius: 18 },
  plus: { backgroundColor: colors.ink, borderColor: colors.ink },
  pressed: { backgroundColor: colors.surfaceAlt },
  plusPressed: { opacity: 0.8 },
  disabled: { opacity: 0.3 },
  value: { minWidth: 48, textAlign: 'center', fontSize: font.xxl, fontFamily: fonts.semibold, color: colors.text },
  valueSm: { minWidth: 24, fontSize: font.lg },
});
