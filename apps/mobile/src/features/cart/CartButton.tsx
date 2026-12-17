import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, fonts, touch } from '../../ui/theme';
import { useCart } from './store';

/** Round shopping-bag button with the number of portions in the cart. Opens the cart. */
export function CartButton({ size = touch.min }: { size?: number }) {
  const { t } = useTranslation();
  const count = useCart((s) => s.items.reduce((n, i) => n + i.qty, 0));
  return (
    <Pressable
      style={({ pressed }) => [styles.bag, { width: size, height: size, borderRadius: size / 2 }, pressed && styles.pressed]}
      onPress={() => router.push('/cart')}
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? `${t('cart.title')}: ${count}` : t('cart.title')}
      hitSlop={4}
    >
      <Ionicons name="bag-handle-outline" size={Math.round(size * 0.46)} color={colors.white} />
      {count > 0 ? <Text style={styles.count}>{count}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bag: { backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.85 },
  count: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    overflow: 'hidden',
    backgroundColor: colors.accent,
    color: colors.ink,
    fontSize: 12,
    fontFamily: fonts.bold,
    textAlign: 'center',
    lineHeight: 20,
  },
});
