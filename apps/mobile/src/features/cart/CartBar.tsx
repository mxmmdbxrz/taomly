import Ionicons from '@expo/vector-icons/Ionicons';
import { formatSom } from '@qo/shared';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';

import { currentLocale } from '../../lib/i18n';
import { colors, font, fonts, radius, space, touch } from '../../ui/theme';
import { cartTotal, useCart } from './store';

/** Floating "Cart · 90 000 so‘m" button, shown while the cart has something in it. */
export function CartBar() {
  const { t } = useTranslation();
  const items = useCart((s) => s.items);
  if (items.length === 0) return null;
  const count = items.reduce((n, i) => n + i.qty, 0);
  const label = t('cart.view', { total: formatSom(cartTotal(items), currentLocale()) });

  return (
    <Pressable
      style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
      onPress={() => router.push('/cart')}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name="basket" size={22} color={colors.white} />
      <Text style={styles.count}>{count}</Text>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    bottom: space.lg,
    minHeight: touch.big,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.xl,
    gap: space.sm,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  pressed: { backgroundColor: colors.primaryPressed },
  count: {
    color: colors.ink,
    backgroundColor: colors.accent,
    fontFamily: fonts.bold,
    fontSize: font.sm,
    minWidth: 24,
    textAlign: 'center',
    borderRadius: 12,
    overflow: 'hidden',
    paddingHorizontal: 6,
  },
  label: { color: colors.white, fontSize: font.lg, fontFamily: fonts.bold, flex: 1, textAlign: 'right' },
});
