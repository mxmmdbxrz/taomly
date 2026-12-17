import Ionicons from '@expo/vector-icons/Ionicons';
import { formatSom } from '@qo/shared';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../../features/auth/AuthProvider';
import { CartBar } from '../../features/cart/CartBar';
import { useCookReviews } from '../../features/reviews/api';
import { ReviewCard } from '../../features/reviews/ReviewCard';
import { orderableBatches, useKitchen } from '../../features/catalog/api';
import { FavoriteButton } from '../../features/favorites/FavoriteButton';
import { useLocalizedName } from '../../features/reference/api';
import { formatWhen } from '../../lib/format';
import { currentLocale } from '../../lib/i18n';
import { publicImageUrl } from '../../lib/images';
import { ListPhoto } from '../../ui/ListPhoto';
import { Rating } from '../../ui/Rating';
import { Section } from '../../ui/Section';
import { EmptyState, ErrorState, LoadingState } from '../../ui/StateViews';
import { colors, font, fonts, radius, shadow, space } from '../../ui/theme';

export default function KitchenScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const kitchen = useKitchen(id);
  const reviews = useCookReviews(id);
  const { userId, isSignedIn } = useAuth();
  const districtName = useLocalizedName();
  const locale = currentLocale();

  if (kitchen.isPending) return <LoadingState />;
  if (kitchen.isError) return <ErrorState error={kitchen.error} onRetry={() => void kitchen.refetch()} />;
  // Not approved yet, on hold, or removed: the database simply doesn't show it.
  if (!kitchen.data) return <EmptyState title={t('errors.not_found')} />;
  const k = kitchen.data;

  // Dishes on sale first (soonest), then the rest of the menu.
  const menu = k.dishes
    .map((d) => ({ dish: d, next: orderableBatches(d.batches)[0] ?? null }))
    .sort((a, b) => {
      if (a.next && b.next) return a.next.ready_at.localeCompare(b.next.ready_at);
      return a.next ? -1 : b.next ? 1 : 0;
    });
  const onSale = menu.filter((m) => m.next);

  return (
    <>
      <Stack.Screen options={{ title: k.display_name, headerRight: () => <FavoriteButton kind="cook" id={k.id} /> }} />
      <ScrollView style={styles.root} contentContainerStyle={styles.content}>
        {k.cook_photos.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
            {k.cook_photos.map((p) => (
              <Image
                key={p.id}
                source={{ uri: publicImageUrl('cook-photos', p.storage_path) ?? undefined }}
                style={styles.photo}
                contentFit="cover"
              />
            ))}
          </ScrollView>
        ) : null}

        <View style={styles.body}>
          <Text style={styles.name} accessibilityRole="header">
            {k.display_name}
          </Text>
          <Rating rating={k.rating_avg} count={k.rating_count} verified={k.is_verified} />
          <Text style={styles.meta}>
            {[k.districts ? districtName(k.districts) : null, t('kitchen.completed_orders', { count: k.completed_orders })]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <Text style={styles.meta}>
            {[
              k.offers_pickup && t('onboarding.pickup'),
              k.offers_delivery &&
                (k.delivery_fee === 0
                  ? t('feed.free_delivery')
                  : t('feed.delivery_fee', { fee: formatSom(k.delivery_fee, locale) })),
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          {k.bio ? <Text style={styles.bio}>{k.bio}</Text> : null}

          <Section title={t('kitchen.menu_title')}>
            {onSale.length === 0 ? <Text style={styles.meta}>{t('kitchen.menu_empty')}</Text> : null}
            {menu.map(({ dish, next }) => {
              const photo = [...dish.dish_photos].sort((a, b) => a.sort_order - b.sort_order)[0];
              return (
                <Pressable
                  key={dish.id}
                  style={styles.dish}
                  onPress={() => router.push({ pathname: '/dish/[id]', params: { id: dish.id } })}
                  accessibilityRole="button"
                >
                  {photo ? (
                    <ListPhoto bucket="dish-photos" path={photo.storage_path} style={styles.dishPhoto} />
                  ) : (
                    <View style={[styles.dishPhoto, styles.noPhoto]}>
                      <Ionicons name="restaurant-outline" size={24} color={colors.textMuted} />
                    </View>
                  )}
                  <View style={styles.dishText}>
                    <Text style={styles.dishName}>{dish.name}</Text>
                    <Text style={styles.dishPrice}>{formatSom(dish.price, locale)}</Text>
                    <Text style={next ? styles.onSale : styles.meta}>
                      {next
                        ? `${t('menu.ready_at', { when: formatWhen(t, next.ready_at) })} · ${t('feed.portions_left', { left: next.portions_left })}`
                        : t('dish_page.not_on_sale')}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </Section>

          <Section title={t('reviews.title')}>
            {reviews.data?.length ? (
              reviews.data.map((r) => (
                <ReviewCard
                  key={r.id}
                  review={r}
                  onReport={
                    r.buyer_id === userId
                      ? undefined
                      : () =>
                          isSignedIn
                            ? router.push({ pathname: '/report', params: { type: 'review', id: r.id } })
                            : router.push('/auth/phone')
                  }
                />
              ))
            ) : (
              <Text style={styles.meta}>{reviews.isPending ? '' : t('reviews.empty')}</Text>
            )}
          </Section>
        </View>
      </ScrollView>
      <CartBar />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingBottom: 96 }, // room for the cart bar
  photos: { gap: space.sm, padding: space.lg, paddingBottom: 0 },
  photo: { width: 260, aspectRatio: 4 / 3, borderRadius: radius.lg },
  body: { padding: space.lg, gap: space.sm },
  name: { fontSize: font.xxl, fontFamily: fonts.bold, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  bio: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text, lineHeight: 22, marginVertical: space.sm },
  dish: {
    flexDirection: 'row',
    gap: space.md,
    padding: space.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  dishPhoto: { width: 84, height: 84, borderRadius: radius.md },
  noPhoto: { backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  dishText: { flex: 1, gap: 2, justifyContent: 'center' },
  dishName: { fontSize: font.md, fontFamily: fonts.bold, color: colors.text },
  dishPrice: { fontSize: font.md, color: colors.primary, fontFamily: fonts.semibold },
  onSale: { fontSize: font.sm, color: colors.success, fontFamily: fonts.semibold },
});
