import { formatSom, nextStatuses } from '@qo/shared';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { router } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';

import { useAuth } from '../../../features/auth/AuthProvider';
import { KitchenStatus } from '../../../features/cook/KitchenStatus';
import { useCookInbox, useTransition } from '../../../features/orders/api';
import { actionLabel, statusColors, statusLabel } from '../../../features/orders/labels';
import { handleError, tKey } from '../../../lib/errors';
import { formatWhen } from '../../../lib/format';
import { currentLocale } from '../../../lib/i18n';
import { Button } from '../../../ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../../ui/StateViews';
import { colors, font, fonts, radius, space } from '../../../ui/theme';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const CHIME = require('../../../../assets/sounds/new_order.wav');

/**
 * The cook's open orders. A new order plays a chime and vibrates while this
 * screen is open (push notifications for a closed app come in phase 5).
 * Each card shows the ONE next step as a big button; rejecting/cancelling with a
 * reason happens on the order page.
 */
export default function CookInboxScreen() {
  const { t } = useTranslation();
  const locale = currentLocale();
  const { userId } = useAuth();
  const player = useAudioPlayer(CHIME);
  const transition = useTransition();

  useEffect(() => {
    // Cooks keep the phone on silent while cooking; the order chime should still sound.
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  const onNewOrder = useCallback(() => {
    Vibration.vibrate([0, 300, 150, 300]);
    void player.seekTo(0).then(() => player.play()).catch(() => {});
  }, [player]);

  const inbox = useCookInbox(userId, onNewOrder);

  if (inbox.isPending) return <LoadingState />;
  if (inbox.isError) return <ErrorState error={inbox.error} onRetry={() => void inbox.refetch()} />;

  const move = (id: string, to: Parameters<typeof transition.mutate>[0]['to']) =>
    transition.mutate({ id, to }, { onError: (e) => Alert.alert('', tKey(t, handleError(e, 'inbox_transition'))) });

  return (
    <FlatList
      style={styles.root}
      contentContainerStyle={styles.content}
      data={inbox.data}
      keyExtractor={(o) => o.id}
      onRefresh={() => void inbox.refetch()}
      refreshing={inbox.isRefetching}
      ListHeaderComponent={<KitchenStatus userId={userId} />}
      ListEmptyComponent={<EmptyState title={t('inbox.empty_title')} body={t('inbox.empty_body')} />}
      renderItem={({ item: o }) => {
        const badge = statusColors(o.status);
        const next = nextStatuses(o.status, 'cook', o.fulfillment).find((s) => s !== 'rejected' && s !== 'cancelled');
        const isNew = o.status === 'placed';
        return (
          <Pressable
            style={[styles.card, isNew && styles.cardNew]}
            onPress={() => router.push({ pathname: '/order/[id]', params: { id: o.id } })}
            accessibilityRole="button"
            accessibilityLabel={`${t('orders.code', { code: o.code })}, ${statusLabel(t, o.status)}`}
          >
            <View style={styles.row}>
              <Text style={styles.code}>#{o.code}</Text>
              <Text style={[styles.badge, { backgroundColor: badge.bg, color: badge.fg }]}>
                {isNew ? t('inbox.new') : statusLabel(t, o.status)}
              </Text>
            </View>
            <Text style={styles.when}>{formatWhen(t, o.slot_start)}</Text>
            <Text style={styles.items}>{o.order_items.map((i) => `${i.quantity} × ${i.dish_name}`).join('\n')}</Text>
            <View style={styles.row}>
              <Text style={styles.meta}>
                {o.fulfillment === 'pickup' ? t('onboarding.pickup') : t('onboarding.delivery')}
                {o.profiles?.full_name ? ` · ${o.profiles.full_name}` : ''}
              </Text>
              <Text style={styles.total}>{formatSom(o.total, locale)}</Text>
            </View>
            {o.buyer_note ? <Text style={styles.note}>“{o.buyer_note}”</Text> : null}
            {next ? (
              <Button
                title={actionLabel(t, next, 'cook')}
                size="lg"
                onPress={() => move(o.id, next)}
                loading={transition.isPending && transition.variables?.id === o.id}
              />
            ) : null}
            {isNew ? (
              <Button
                title={t('inbox.reject')}
                variant="ghost"
                onPress={() => router.push({ pathname: '/order/[id]', params: { id: o.id } })}
              />
            ) : null}
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    gap: space.sm,
  },
  cardNew: { borderColor: colors.primary, borderWidth: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  code: { fontSize: font.lg, fontFamily: fonts.bold, color: colors.text },
  badge: { fontSize: font.sm, fontFamily: fonts.bold, paddingHorizontal: space.md, paddingVertical: 4, borderRadius: radius.pill, overflow: 'hidden' },
  when: { fontSize: font.lg, fontFamily: fonts.bold, color: colors.primary },
  items: { fontFamily: fonts.regular, fontSize: font.lg, color: colors.text, lineHeight: 26 },
  meta: { fontFamily: fonts.regular, flex: 1, fontSize: font.sm, color: colors.textMuted },
  total: { fontSize: font.lg, fontFamily: fonts.bold, color: colors.text },
  note: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text, fontStyle: 'italic' },
});
