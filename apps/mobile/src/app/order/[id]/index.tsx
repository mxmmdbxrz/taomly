import { formatSom, nextStatuses } from '@qo/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../../../features/auth/AuthProvider';
import { useUnreadCounts } from '../../../features/chat/api';
import { type OrderStatus, useOrder, useOrderContact, useTransition } from '../../../features/orders/api';
import { actionLabel, reasonLabel, statusColors, statusLabel } from '../../../features/orders/labels';
import { StatusTimeline } from '../../../features/orders/StatusTimeline';
import { canStillReview, useOrderDispute, useOrderReview } from '../../../features/reviews/api';
import { ReviewCard } from '../../../features/reviews/ReviewCard';
import { handleError, tKey } from '../../../lib/errors';
import { formatWhen } from '../../../lib/format';
import { currentLocale } from '../../../lib/i18n';
import { Banner } from '../../../ui/Banner';
import { Button } from '../../../ui/Button';
import { Card } from '../../../ui/Card';
import { Chip, ChipRow } from '../../../ui/Chip';
import { Section } from '../../../ui/Section';
import { ErrorState, LoadingState } from '../../../ui/StateViews';
import { TextField } from '../../../ui/TextField';
import { colors, font, fonts, radius, shadow, space } from '../../../ui/theme';

const REJECT_REASONS = ['sold_out', 'too_busy'] as const;

/** One order, for the buyer or the cook. Updates live (Realtime). */
export default function OrderScreen() {
  const { t } = useTranslation();
  const locale = currentLocale();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const order = useOrder(id);
  const transition = useTransition();
  const [stopping, setStopping] = useState<OrderStatus | null>(null); // 'rejected' / 'cancelled' waiting for a reason
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const o = order.data;
  const role: 'buyer' | 'cook' = o && o.buyer_id === userId ? 'buyer' : 'cook';
  const contact = useOrderContact(id, !!o);
  const unread = useUnreadCounts(userId).data?.get(id) ?? 0;
  const review = useOrderReview(id, !!o && o.status === 'delivered');
  const dispute = useOrderDispute(id, !!o);

  if (order.isPending) return <LoadingState />;
  if (!o) return <ErrorState error={order.error} onRetry={() => void order.refetch()} />;

  const move = async (to: OrderStatus, why?: string) => {
    setError(null);
    try {
      await transition.mutateAsync({ id: o.id, to, reason: why });
      setStopping(null);
      setReason('');
    } catch (e) {
      setError(handleError(e, 'order_transition'));
    }
  };

  const next = nextStatuses(o.status, role, o.fulfillment);
  const forward = next.filter((s) => s !== 'rejected' && s !== 'cancelled');
  const stops = next.filter((s): s is 'rejected' | 'cancelled' => s === 'rejected' || s === 'cancelled');
  const final = ['delivered', 'rejected', 'cancelled', 'expired'].includes(o.status);
  const badge = statusColors(o.status);

  const onStop = (to: 'rejected' | 'cancelled') => {
    // Buyers cancel before acceptance without a reason; cooks always give one.
    if (role === 'buyer') {
      Alert.alert(t('orders.cancel_confirm'), undefined, [
        { text: t('common.no'), style: 'cancel' },
        { text: t('common.yes'), style: 'destructive', onPress: () => void move(to) },
      ]);
    } else {
      setStopping(to);
    }
  };

  const phone = contact.data?.phone;
  const pickupAddress = contact.data?.pickup_address;

  return (
    <>
      <Stack.Screen options={{ title: t('orders.code', { code: o.code }) }} />
      <ScrollView style={styles.root} contentContainerStyle={styles.content}>
        {/* Status at the top, like the design's "Order status" screen. */}
        <View style={styles.statusCard}>
          <View style={[styles.badge, { backgroundColor: badge.bg }]}>
            <Text style={[styles.badgeText, { color: badge.fg }]}>{statusLabel(t, o.status)}</Text>
          </View>
          {o.status === 'rejected' || o.status === 'cancelled' || o.status === 'expired' ? (
            o.cancel_reason ? <Banner tone="danger" title={t('orders.reason', { reason: reasonLabel(t, o.cancel_reason) })} /> : null
          ) : (
            <StatusTimeline status={o.status} fulfillment={o.fulfillment} />
          )}
        </View>

        <Card
          icon={role === 'buyer' ? 'storefront-outline' : 'person-outline'}
          title={role === 'buyer' ? (o.cooks?.display_name ?? '') : t('inbox.buyer', { name: contact.data?.name ?? '' })}
        >
          <Text style={styles.text}>{t('orders.slot', { when: formatWhen(t, o.slot_start) })}</Text>
          <Text style={styles.text}>{o.fulfillment === 'pickup' ? t('onboarding.pickup') : t('onboarding.delivery')}</Text>
          {phone && !final ? (
            <Button
              title={`${role === 'buyer' ? t('orders.call_cook') : t('orders.call_buyer')}: ${phone}`}
              variant="secondary"
              onPress={() => void Linking.openURL(`tel:${phone}`)}
            />
          ) : null}
          <Button
            title={unread > 0 ? `${t('chat.open')} · ${t('chat.unread', { count: unread })}` : t('chat.open')}
            variant={unread > 0 ? 'primary' : 'secondary'}
            onPress={() => router.push({ pathname: '/order/[id]/chat', params: { id: o.id } })}
          />
        </Card>

        {o.fulfillment === 'pickup' && role === 'buyer' && !final ? (
          <Card icon="location-outline" title={t('orders.pickup_address')}>
            <Text style={styles.text}>
              {pickupAddress
                ? [pickupAddress.line, pickupAddress.apartment, pickupAddress.landmark].filter(Boolean).join(' · ')
                : t('orders.pickup_address_later')}
            </Text>
          </Card>
        ) : null}
        {o.fulfillment === 'delivery' && o.delivery_address ? (
          <Card icon="bicycle-outline" title={t('orders.delivery_to')}>
            <Text style={styles.text}>
              {(() => {
                const a = o.delivery_address as Record<string, string | null>;
                return [
                  a.line,
                  a.apartment && `${t('addresses.apartment')} ${a.apartment}`,
                  a.entrance && `${t('addresses.entrance')} ${a.entrance}`,
                  a.floor && `${t('addresses.floor')} ${a.floor}`,
                  a.landmark,
                ]
                  .filter(Boolean)
                  .join(' · ');
              })()}
            </Text>
          </Card>
        ) : null}

        <Card icon="receipt-outline" title={t('orders.items')}>
          {o.order_items.map((i) => (
            <View key={i.id} style={styles.itemRow}>
              <Text style={styles.text}>
                {i.quantity} × {i.dish_name}
              </Text>
              <Text style={styles.text}>{formatSom(i.line_total, locale)}</Text>
            </View>
          ))}
          {o.delivery_fee > 0 ? (
            <View style={styles.itemRow}>
              <Text style={styles.muted}>{t('checkout.delivery_fee')}</Text>
              <Text style={styles.muted}>{formatSom(o.delivery_fee, locale)}</Text>
            </View>
          ) : null}
          <View style={styles.itemRow}>
            <Text style={styles.total}>{t('checkout.total')}</Text>
            <Text style={styles.total}>{formatSom(o.total, locale)}</Text>
          </View>
          <Text style={styles.muted}>{t('orders.pay_cash', { total: formatSom(o.total, locale) })}</Text>
          {o.buyer_note ? <Text style={styles.note}>{t('orders.note', { note: o.buyer_note })}</Text> : null}
        </Card>

        {/* Reviews: the buyer rates a delivered order (for 14 days), then sees their review. */}
        {role === 'buyer' && review.data ? (
          <Section title={t('reviews.your_review')}>
            <ReviewCard review={review.data} />
          </Section>
        ) : role === 'buyer' && canStillReview(o) && !review.isPending ? (
          <View style={styles.rateBox}>
            <Text style={styles.rateTitle}>{t('reviews.rate_title')}</Text>
            <Text style={styles.rateHint}>{t('reviews.rate_hint')}</Text>
            <Button
              title={t('reviews.rate_cta')}
              onPress={() => router.push({ pathname: '/order/[id]/review', params: { id: o.id } })}
            />
          </View>
        ) : null}

        {dispute.data ? (
          <Banner
            tone={dispute.data.status === 'open' ? 'warning' : 'info'}
            title={
              dispute.data.status === 'open'
                ? t('dispute.open')
                : t('dispute.resolved', { resolution: dispute.data.resolution ?? '' })
            }
          />
        ) : null}

        {error ? <Text style={styles.error}>{tKey(t, error)}</Text> : null}

        {forward.map((to) => (
          <Button key={to} title={actionLabel(t, to, role)} size="lg" onPress={() => void move(to)} loading={transition.isPending} />
        ))}

        {stopping ? (
          <View style={styles.stopBox}>
            <Text style={styles.stopTitle}>{t('inbox.reject_title')}</Text>
            <ChipRow>
              {[...REJECT_REASONS, ...(o.status === 'ready' || o.status === 'on_the_way' ? (['buyer_no_show'] as const) : [])].map((r) => (
                <Chip key={r} label={reasonLabel(t, r) ?? r} selected={reason === r} onPress={() => setReason(r)} />
              ))}
            </ChipRow>
            <TextField
              label={t('inbox.reason_other')}
              value={REJECT_REASONS.includes(reason as never) || reason === 'buyer_no_show' ? '' : reason}
              onChangeText={setReason}
              maxLength={300}
            />
            <Button
              title={actionLabel(t, stopping, role)}
              variant="danger"
              onPress={() => void move(stopping, reason)}
              disabled={!reason.trim()}
              loading={transition.isPending}
            />
            <Button title={t('common.cancel')} variant="ghost" onPress={() => setStopping(null)} />
          </View>
        ) : (
          stops.map((to) => (
            <Button key={to} title={actionLabel(t, to, role)} variant="ghost" onPress={() => onStop(to)} />
          ))
        )}

        {o.status !== 'pending_payment' && !dispute.data && !dispute.isPending ? (
          <Button
            title={t('dispute.cta')}
            variant="ghost"
            onPress={() => router.push({ pathname: '/order/[id]/problem', params: { id: o.id } })}
          />
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  statusCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, gap: space.md, ...shadow.card },
  badge: { alignSelf: 'flex-start', paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.pill },
  badgeText: { fontSize: font.lg, fontFamily: fonts.bold },
  text: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text },
  muted: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  note: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text, fontStyle: 'italic' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  total: { fontSize: font.lg, fontFamily: fonts.bold, color: colors.text },
  error: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.danger },
  stopBox: { gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.dangerSoft },
  rateBox: { gap: space.sm, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.accentSoft, alignItems: 'stretch' },
  rateTitle: { fontSize: font.xl, fontFamily: fonts.serif, color: colors.primary, textAlign: 'center' },
  rateHint: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.textMuted, textAlign: 'center' },
  stopTitle: { fontSize: font.lg, fontFamily: fonts.bold, color: colors.text },
});
