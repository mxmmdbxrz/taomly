import Ionicons from '@expo/vector-icons/Ionicons';
import { formatDistance, formatSom } from '@qo/shared';
import { router } from 'expo-router';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatWhen } from '../../lib/format';
import { currentLocale } from '../../lib/i18n';
import { ListPhoto } from '../../ui/ListPhoto';
import { Rating } from '../../ui/Rating';
import { cardTints, colors, font, fonts, radius, shadow, space } from '../../ui/theme';
import { FavoriteButton } from '../favorites/FavoriteButton';
import type { FeedItem } from './api';

/** One dish on sale in the home list (soft colored card, photo on top). Tap -> dish page. */
export const FeedCard = memo(function FeedCard({ item, index = 0 }: { item: FeedItem; index?: number }) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const isPreOrder = new Date(item.ready_at).getTime() - Date.now() > 24 * 60 * 60 * 1000;
  const tint = cardTints[index % cardTints.length];

  const deliveryText = item.can_deliver
    ? item.delivery_fee === 0
      ? t('feed.free_delivery')
      : t('feed.delivery_fee', { fee: formatSom(item.delivery_fee, locale) })
    : t('feed.pickup_only');

  return (
    <View style={styles.card}>
      <Pressable
        style={({ pressed }) => [styles.inner, pressed && styles.pressed]}
        onPress={() => router.push({ pathname: '/dish/[id]', params: { id: item.dish_id } })}
        accessibilityRole="button"
        accessibilityLabel={`${item.dish_name}, ${formatSom(item.price, locale)}, ${item.cook_name}`}
      >
        <View style={[styles.photoWrap, { backgroundColor: tint }]}>
          {item.photo_path ? (
            <ListPhoto bucket="dish-photos" path={item.photo_path} style={styles.photo} recyclingKey={item.batch_id} />
          ) : (
            <View style={[styles.photo, styles.photoEmpty]}>
              <Ionicons name="restaurant-outline" size={40} color={colors.primary} />
            </View>
          )}
          {isPreOrder ? <Text style={styles.badge}>{t('feed.pre_order')}</Text> : null}
          <Text style={styles.distance}>
            {formatDistance(item.distance_m, locale)}
          </Text>
        </View>
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={styles.name} numberOfLines={1}>
              {item.dish_name}
            </Text>
            <Text style={styles.price}>{formatSom(item.price, locale)}</Text>
          </View>
          <View style={styles.titleRow}>
            <Text style={styles.cook} numberOfLines={1}>
              {item.cook_name}
            </Text>
            <Rating rating={item.cook_rating} count={item.cook_rating_count} verified={item.cook_verified} />
          </View>
          <View style={styles.metaRow}>
            <View style={styles.pill}>
              <Ionicons name="time-outline" size={14} color={colors.success} />
              <Text style={styles.when}>{formatWhen(t, item.ready_at)}</Text>
            </View>
            <Text style={styles.meta} numberOfLines={1}>
              {t('feed.portions_left', { left: item.portions_left })} · {deliveryText}
            </Text>
          </View>
        </View>
      </Pressable>
      {/* Outside the card's Pressable: a button inside a button confuses screen readers. */}
      <View style={styles.heart}>
        <FavoriteButton kind="dish" id={item.dish_id} floating />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: space.sm,
    ...shadow.card,
  },
  inner: { borderRadius: radius.lg },
  pressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  photoWrap: { borderRadius: radius.lg, overflow: 'hidden' },
  photo: { width: '100%', aspectRatio: 16 / 10 },
  photoEmpty: { alignItems: 'center', justifyContent: 'center' },
  heart: { position: 'absolute', top: space.lg, right: space.lg },
  badge: {
    position: 'absolute',
    top: space.sm,
    left: space.sm,
    backgroundColor: colors.primary,
    color: colors.white,
    fontSize: 12,
    fontFamily: fonts.semibold,
    paddingHorizontal: space.md,
    paddingVertical: 5,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  distance: {
    position: 'absolute',
    bottom: space.sm,
    left: space.sm,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontSize: 12,
    fontFamily: fonts.semibold,
    paddingHorizontal: space.md,
    paddingVertical: 5,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  body: { paddingHorizontal: space.sm, paddingTop: space.md, paddingBottom: space.xs, gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  name: { flex: 1, fontSize: font.lg, fontFamily: fonts.semibold, color: colors.text },
  price: { fontSize: font.lg, fontFamily: fonts.bold, color: colors.primary },
  cook: { flex: 1, fontSize: font.sm, fontFamily: fonts.regular, color: colors.textMuted },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.successSoft,
    paddingHorizontal: space.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  when: { fontSize: 13, fontFamily: fonts.semibold, color: colors.success },
  meta: { flex: 1, fontSize: 13, fontFamily: fonts.regular, color: colors.textMuted },
});
