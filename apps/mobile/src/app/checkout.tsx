import Ionicons from '@expo/vector-icons/Ionicons';
import { buildSlots, formatSom } from '@qo/shared';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useAddresses } from '../features/addresses/api';
import { addressLabel } from '../features/addresses/labels';
import { useAuth } from '../features/auth/AuthProvider';
import { useCart } from '../features/cart/store';
import { usePlaceOrder, useQuote } from '../features/orders/api';
import { errorKey, handleError, tKey } from '../lib/errors';
import { formatWhen } from '../lib/format';
import { currentLocale } from '../lib/i18n';
import { Banner } from '../ui/Banner';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip, ChipRow } from '../ui/Chip';
import { PriceBar } from '../ui/PriceBar';
import { Screen } from '../ui/Screen';
import { EmptyState, ErrorState, LoadingState } from '../ui/StateViews';
import { TextField } from '../ui/TextField';
import { colors, font, fonts, radius, shadow, space } from '../ui/theme';

type Fulfillment = 'pickup' | 'delivery';

/** Quote errors that mean "change the cart" rather than "try again". */
const CART_PROBLEMS = ['errors.batch_not_available', 'errors.dish_not_available', 'errors.sold_out', 'errors.multiple_cooks'];

export default function CheckoutScreen() {
  const { t } = useTranslation();
  const locale = currentLocale();
  const { userId } = useAuth();
  const items = useCart((s) => s.items);
  const clearCart = useCart((s) => s.clear);
  const addresses = useAddresses(userId);
  const placeOrder = usePlaceOrder();

  const [fulfillment, setFulfillment] = useState<Fulfillment>('pickup');
  const [addressId, setAddressId] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  // One key per checkout visit: retries / double taps can never create two orders.
  const [idempotencyKey] = useState(() => Crypto.randomUUID());

  // Default to the buyer's default address.
  useEffect(() => {
    if (!addressId && addresses.data?.length) {
      setAddressId((addresses.data.find((a) => a.is_default) ?? addresses.data[0])!.id);
    }
  }, [addresses.data, addressId]);

  const quote = useQuote(items, fulfillment, addressId);
  const q = quote.data;

  // If pickup isn't possible but delivery is, switch.
  useEffect(() => {
    if (q && !q.can_pickup && q.offers_delivery && fulfillment === 'pickup') setFulfillment('delivery');
  }, [q, fulfillment]);

  const slots = useMemo(() => (q ? buildSlots(new Date(q.ready_at)) : []), [q]);
  useEffect(() => {
    if (slots.length && (!slot || !slots.some((s) => s.toISOString() === slot))) setSlot(slots[0]!.toISOString());
  }, [slots, slot]);

  if (items.length === 0) return <EmptyState title={t('cart.empty_title')} />;
  if (quote.isPending) return <LoadingState />;
  if (quote.isError && CART_PROBLEMS.includes(errorKey(quote.error))) {
    // Something in the cart can't be bought any more: retrying won't help, fixing the cart will.
    return <EmptyState title={tKey(t, errorKey(quote.error))} actionTitle={t('cart.title')} onAction={() => router.back()} />;
  }
  if (quote.isError || !q) return <ErrorState error={quote.error} onRetry={() => void quote.refetch()} />;

  const deliveryBlocked = fulfillment === 'delivery' && (!addressId || q.can_deliver === false);
  const portions = items.reduce((n, i) => n + i.qty, 0);

  const submit = async () => {
    if (!slot) return;
    setError(null);
    try {
      const order = await placeOrder.mutateAsync({
        items,
        fulfillment,
        addressId: fulfillment === 'delivery' ? addressId : null,
        slotStart: new Date(slot),
        note,
        idempotencyKey,
      });
      clearCart();
      router.replace({ pathname: '/order/[id]', params: { id: order.id } });
    } catch (e) {
      setError(handleError(e, 'place_order'));
      void quote.refetch();
    }
  };

  return (
    <Screen
      scroll
      footer={
        <>
          {error ? <Text style={styles.error}>{tKey(t, error)}</Text> : null}
          <PriceBar label={t('cart.total_price')} total={formatSom(q.total, locale)}>
            <Button
              title={t('checkout.place_short')}
              size="lg"
              onPress={submit}
              loading={placeOrder.isPending}
              disabled={deliveryBlocked || !slot}
            />
          </PriceBar>
        </>
      }
    >
      <View style={styles.cookRow}>
        <Ionicons name="storefront-outline" size={18} color={colors.primary} />
        <Text style={styles.cook}>{q.cook_name}</Text>
        <Text style={styles.portions}>· {t('checkout.items_count', { n: portions })}</Text>
      </View>

      <Card icon="bicycle-outline" title={t('checkout.how')}>
        <ChipRow>
          {q.can_pickup ? (
            <Chip label={t('checkout.pickup')} selected={fulfillment === 'pickup'} onPress={() => setFulfillment('pickup')} />
          ) : null}
          {q.offers_delivery ? (
            <Chip label={t('checkout.delivery')} selected={fulfillment === 'delivery'} onPress={() => setFulfillment('delivery')} />
          ) : null}
        </ChipRow>
      </Card>

      {fulfillment === 'delivery' ? (
        <Card icon="location-outline" title={t('checkout.address')}>
          <ChipRow>
            {(addresses.data ?? []).map((a) => (
              <Chip
                key={a.id}
                label={`${addressLabel(t, a.label)}: ${a.address_line}`}
                selected={addressId === a.id}
                onPress={() => setAddressId(a.id)}
              />
            ))}
          </ChipRow>
          <Button title={`+ ${t('checkout.add_address')}`} variant="ghost" onPress={() => router.push('/addresses/new')} />
          {q.can_deliver === false ? <Banner tone="warning" title={t('checkout.no_delivery_here')} /> : null}
        </Card>
      ) : null}

      <Card icon="time-outline" title={t('checkout.slot')}>
        <ChipRow>
          {slots.map((s) => (
            <Chip
              key={s.toISOString()}
              label={formatWhen(t, s)}
              selected={slot === s.toISOString()}
              onPress={() => setSlot(s.toISOString())}
            />
          ))}
        </ChipRow>
      </Card>

      <Card icon="wallet-outline" title={t('checkout.payment')}>
        <View style={styles.payRow} accessibilityRole="radio" accessibilityState={{ selected: true }}>
          <Ionicons name="cash-outline" size={20} color={colors.text} />
          <Text style={styles.payText}>{t('checkout.cash')}</Text>
          <View style={styles.radioOuter}>
            <View style={styles.radioInner} />
          </View>
        </View>
        <Text style={styles.hint}>{t('checkout.online_soon')}</Text>
      </Card>

      <TextField
        label={t('checkout.note')}
        placeholder={t('checkout.note_placeholder')}
        value={note}
        onChangeText={setNote}
        maxLength={300}
        multiline
      />

      <View style={styles.totals}>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>{t('checkout.subtotal')}</Text>
          <Text style={styles.totalValue}>{formatSom(q.subtotal, locale)}</Text>
        </View>
        {fulfillment === 'delivery' ? (
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>{t('checkout.delivery_fee')}</Text>
            <Text style={[styles.totalValue, q.delivery_fee === 0 && styles.free]}>
              {q.delivery_fee === 0 ? t('feed.free_delivery') : formatSom(q.delivery_fee, locale)}
            </Text>
          </View>
        ) : null}
        <View style={styles.divider} />
        <View style={styles.totalRow}>
          <Text style={styles.grandLabel}>{t('checkout.total')}</Text>
          <Text style={styles.grandValue}>{formatSom(q.total, locale)}</Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cookRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  cook: { fontSize: font.lg, fontFamily: fonts.semibold, color: colors.text },
  portions: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.textMuted },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 40 },
  payText: { flex: 1, fontSize: font.md, fontFamily: fonts.regular, color: colors.text },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.accent },
  hint: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.textMuted },
  error: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.danger },
  totals: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, gap: space.md, ...shadow.card },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  totalLabel: { fontSize: font.md, fontFamily: fonts.regular, color: colors.textMuted },
  totalValue: { fontSize: font.md, fontFamily: fonts.regular, color: colors.text },
  free: { color: colors.success, fontFamily: fonts.semibold },
  grandLabel: { fontSize: font.xl, fontFamily: fonts.regular, color: colors.text },
  grandValue: { fontSize: font.xl, fontFamily: fonts.bold, color: colors.text },
});
