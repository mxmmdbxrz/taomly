import Ionicons from '@expo/vector-icons/Ionicons';
import { formatSom } from '@qo/shared';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../features/auth/AuthProvider';
import { cartTotal, useCart } from '../features/cart/store';
import { formatWhen } from '../lib/format';
import { currentLocale } from '../lib/i18n';
import { Button } from '../ui/Button';
import { ListPhoto } from '../ui/ListPhoto';
import { PriceBar } from '../ui/PriceBar';
import { Screen } from '../ui/Screen';
import { EmptyState } from '../ui/StateViews';
import { Stepper } from '../ui/Stepper';
import { cardTints, colors, font, fonts, radius, shadow, space } from '../ui/theme';

export default function CartScreen() {
  const { t } = useTranslation();
  const { isSignedIn } = useAuth();
  const { items, cookName, setQty, remove } = useCart();
  const locale = currentLocale();

  if (items.length === 0) {
    return (
      <EmptyState
        title={t('cart.empty_title')}
        body={t('cart.empty_body')}
        actionTitle={t('tabs.home')}
        onAction={() => router.dismissTo('/')}
      />
    );
  }

  const total = cartTotal(items);
  const goCheckout = () => (isSignedIn ? router.push('/checkout') : router.push('/auth/phone'));

  return (
    <Screen
      scroll
      footer={
        <>
          {!isSignedIn ? <Text style={styles.hint}>{t('checkout.login_needed')}</Text> : null}
          <PriceBar label={t('cart.total_price')} total={formatSom(total, locale)}>
            <Button title={t('cart.checkout')} size="lg" onPress={goCheckout} />
          </PriceBar>
        </>
      }
    >
      {cookName ? (
        <View style={styles.cookRow}>
          <Ionicons name="storefront-outline" size={18} color={colors.primary} />
          <Text style={styles.cook}>{cookName}</Text>
        </View>
      ) : null}

      {items.map((item, i) => (
        <View key={item.batchId} style={styles.item}>
          {item.photoPath ? (
            <ListPhoto bucket="dish-photos" path={item.photoPath} style={styles.photo} />
          ) : (
            <View style={[styles.photo, styles.noPhoto, { backgroundColor: cardTints[i % cardTints.length] }]}>
              <Ionicons name="restaurant-outline" size={24} color={colors.primary} />
            </View>
          )}
          <View style={styles.itemText}>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={2}>
                {item.name}
              </Text>
              <Pressable
                onPress={() => remove(item.batchId)}
                accessibilityRole="button"
                accessibilityLabel={`${t('cart.remove')}: ${item.name}`}
                hitSlop={10}
              >
                <Ionicons name="close" size={20} color={colors.textMuted} />
              </Pressable>
            </View>
            <Text style={styles.meta}>{t('menu.ready_at', { when: formatWhen(t, item.readyAt) })}</Text>
            <View style={styles.row}>
              <Text style={styles.price}>{formatSom(item.price * item.qty, locale)}</Text>
              <Stepper
                size="sm"
                value={item.qty}
                onChange={(q) => setQty(item.batchId, q)}
                min={1}
                max={Math.min(50, item.maxQty)}
                decreaseLabel={t('menu.remove_portion')}
                increaseLabel={t('menu.add_portion')}
              />
            </View>
          </View>
        </View>
      ))}

      <Pressable style={styles.addMore} onPress={() => router.back()} accessibilityRole="button">
        <Ionicons name="add" size={18} color={colors.primary} />
        <Text style={styles.addMoreText}>{t('cart.add_more')}</Text>
      </Pressable>

      <View style={styles.totals}>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>{t('checkout.subtotal')}</Text>
          <Text style={styles.totalValue}>{formatSom(total, locale)}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.totalRow}>
          <Text style={styles.grandLabel}>{t('checkout.total')}</Text>
          <Text style={styles.grandValue}>{formatSom(total, locale)}</Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cookRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  cook: { fontSize: font.lg, fontFamily: fonts.semibold, color: colors.text },
  item: {
    flexDirection: 'row',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  photo: { width: 84, height: 84, borderRadius: radius.md },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  itemText: { flex: 1, gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  name: { flex: 1, fontSize: font.md, fontFamily: fonts.semibold, color: colors.text },
  meta: { fontSize: 13, fontFamily: fonts.regular, color: colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xs },
  price: { fontSize: font.md, fontFamily: fonts.bold, color: colors.text },
  addMore: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 40 },
  addMoreText: { fontSize: font.sm, fontFamily: fonts.semibold, color: colors.primary },
  totals: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, gap: space.md, ...shadow.card },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  totalLabel: { fontSize: font.md, fontFamily: fonts.regular, color: colors.textMuted },
  totalValue: { fontSize: font.md, fontFamily: fonts.regular, color: colors.text },
  grandLabel: { fontSize: font.xl, fontFamily: fonts.regular, color: colors.text },
  grandValue: { fontSize: font.xl, fontFamily: fonts.bold, color: colors.text },
  hint: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.textMuted, textAlign: 'center' },
});
