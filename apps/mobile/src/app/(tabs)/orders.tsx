import { formatSom } from '@qo/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../../features/auth/AuthProvider';
import { useCart } from '../../features/cart/store';
import { ACTIVE_STATUSES, buildReorder, type OrderWithItems, useMyOrders } from '../../features/orders/api';
import { statusColors, statusLabel } from '../../features/orders/labels';
import { track } from '../../lib/analytics';
import { handleError, tKey } from '../../lib/errors';
import { formatWhen } from '../../lib/format';
import { currentLocale } from '../../lib/i18n';
import { Button } from '../../ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../ui/StateViews';
import { colors, font, fonts, radius, shadow, space } from '../../ui/theme';

export default function MyOrdersScreen() {
  const { t } = useTranslation();
  const locale = currentLocale();
  const { userId, isSignedIn } = useAuth();
  const orders = useMyOrders(userId);
  const replaceCart = useCart((s) => s.replaceWith);
  const addToCart = useCart((s) => s.add);
  const [reordering, setReordering] = useState<string | null>(null);

  if (!isSignedIn) {
    return <EmptyState title={t('checkout.login_needed')} actionTitle={t('auth.login')} onAction={() => router.push('/auth/phone')} />;
  }
  if (orders.isPending) return <LoadingState />;
  if (orders.isError) return <ErrorState error={orders.error} onRetry={() => void orders.refetch()} />;
  if (orders.data.length === 0) return <EmptyState title={t('orders.empty_title')} body={t('orders.empty_body')} />;

  const active = orders.data.filter((o) => ACTIVE_STATUSES.includes(o.status));
  const past = orders.data.filter((o) => !ACTIVE_STATUSES.includes(o.status));

  const reorder = async (o: OrderWithItems) => {
    if (!o.cook_id) return;
    setReordering(o.id);
    try {
      const items = await buildReorder(o);
      if (items.length === 0) {
        Alert.alert('', t('orders.reorder_unavailable'));
        return;
      }
      const cook = { id: o.cook_id, name: o.cooks?.display_name ?? '' };
      replaceCart(cook, items[0]!);
      for (const item of items.slice(1)) addToCart(cook, item);
      track('reorder', { items: items.length });
      router.push('/cart');
    } catch (e) {
      Alert.alert('', tKey(t, handleError(e, 'reorder')));
    } finally {
      setReordering(null);
    }
  };

  return (
    <SectionList
      style={styles.root}
      contentContainerStyle={styles.content}
      sections={[
        ...(active.length ? [{ title: t('orders.active'), data: active }] : []),
        ...(past.length ? [{ title: t('orders.past'), data: past }] : []),
      ]}
      keyExtractor={(o) => o.id}
      onRefresh={() => void orders.refetch()}
      refreshing={orders.isRefetching}
      renderSectionHeader={({ section }) => <Text style={styles.sectionTitle}>{section.title}</Text>}
      renderItem={({ item: o }) => {
        const badge = statusColors(o.status);
        // The "order again" button sits next to (not inside) the tappable card area.
        return (
          <View style={styles.card}>
            <Pressable
              style={({ pressed }) => [styles.cardBody, pressed && styles.pressed]}
              onPress={() => router.push({ pathname: '/order/[id]', params: { id: o.id } })}
              accessibilityRole="button"
              accessibilityLabel={`${t('orders.code', { code: o.code })}, ${statusLabel(t, o.status)}`}
            >
              <View style={styles.row}>
                <Text style={styles.cook}>{o.cooks?.display_name ?? t('orders.code', { code: o.code })}</Text>
                <Text style={[styles.badge, { backgroundColor: badge.bg, color: badge.fg }]}>{statusLabel(t, o.status)}</Text>
              </View>
              <Text style={styles.items} numberOfLines={2}>
                {o.order_items.map((i) => `${i.quantity} × ${i.dish_name}`).join(', ')}
              </Text>
              <View style={styles.row}>
                <Text style={styles.meta}>{formatWhen(t, o.slot_start)}</Text>
                <Text style={styles.total}>{formatSom(o.total, locale)}</Text>
              </View>
            </Pressable>
            {!ACTIVE_STATUSES.includes(o.status) ? (
              <Button
                title={t('orders.reorder')}
                variant="soft"
                onPress={() => void reorder(o)}
                loading={reordering === o.id}
              />
            ) : null}
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.md },
  sectionTitle: { fontSize: font.sm, fontFamily: fonts.bold, color: colors.textMuted, textTransform: 'uppercase', marginTop: space.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
    ...shadow.card,
  },
  cardBody: { gap: space.sm, borderRadius: radius.md },
  pressed: { opacity: 0.7 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  cook: { flex: 1, fontSize: font.lg, fontFamily: fonts.bold, color: colors.text },
  badge: { fontSize: 12, fontFamily: fonts.bold, paddingHorizontal: space.sm, paddingVertical: 3, borderRadius: radius.pill, overflow: 'hidden' },
  items: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  total: { fontSize: font.md, fontFamily: fonts.bold, color: colors.primary },
});
