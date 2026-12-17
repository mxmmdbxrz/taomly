import Ionicons from '@expo/vector-icons/Ionicons';
import { formatSom } from '@qo/shared';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useAuth } from '../../features/auth/AuthProvider';
import { BatchPicker, useAddToCart } from '../../features/cart/AddToCart';
import { CartBar } from '../../features/cart/CartBar';
import { CartButton } from '../../features/cart/CartButton';
import { type DishDetail, orderableBatches, useDish } from '../../features/catalog/api';
import { FavoriteButton } from '../../features/favorites/FavoriteButton';
import { formatWhen } from '../../lib/format';
import { currentLocale } from '../../lib/i18n';
import { useCookReviews } from '../../features/reviews/api';
import { ReviewCard } from '../../features/reviews/ReviewCard';
import { publicImageUrl } from '../../lib/images';
import { Avatar } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { PriceBar } from '../../ui/PriceBar';
import { Rating } from '../../ui/Rating';
import { Section } from '../../ui/Section';
import { EmptyState, ErrorState, LoadingState } from '../../ui/StateViews';
import { colors, font, fonts, radius, shadow, space } from '../../ui/theme';

export default function DishScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const dish = useDish(id);

  if (dish.isPending) return <LoadingState />;
  if (dish.isError) return <ErrorState error={dish.error} onRetry={() => void dish.refetch()} />;
  if (!dish.data) return <EmptyState title={t('errors.not_found')} />;
  return <DishContent d={dish.data} />;
}

function DishContent({ d }: { d: DishDetail }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const locale = currentLocale();
  const [page, setPage] = useState(0);
  const photos = [...d.dish_photos].sort((a, b) => a.sort_order - b.sort_order);
  const batches = orderableBatches(d.batches);
  const cart = useAddToCart({
    dish: { id: d.id, name: d.name, photoPath: photos[0]?.storage_path ?? null },
    cook: { id: d.cooks?.id ?? '', name: d.cooks?.display_name ?? '' },
    batches,
  });
  const reviews = useCookReviews(d.cooks?.id, 3);
  const { isSignedIn } = useAuth();
  const canOrder = batches.length > 0 && !!d.cooks;
  const next = batches[0];

  return (
    <View style={styles.root}>
      <Stack.Screen
        options={{
          title: '',
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.surfaceAlt },
          headerRight: () => <CartButton size={40} />,
        }}
      />
      <ScrollView contentContainerStyle={canOrder ? styles.contentWithBar : styles.content}>
        {/* Swipeable photo gallery on a soft background */}
        <View style={styles.gallery}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          >
            {photos.length ? (
              photos.map((p) => (
                <Image
                  key={p.id}
                  source={{ uri: publicImageUrl('dish-photos', p.storage_path) ?? undefined }}
                  style={{ width, aspectRatio: 4 / 3 }}
                  contentFit="cover"
                  accessibilityLabel={d.name}
                />
              ))
            ) : (
              <View style={[{ width, aspectRatio: 4 / 3 }, styles.noPhoto]}>
                <Ionicons name="restaurant-outline" size={64} color={colors.primary} />
              </View>
            )}
          </ScrollView>
          {photos.length > 1 ? (
            <View style={styles.dots}>
              {photos.map((p, i) => (
                <View key={p.id} style={[styles.dot, i === page && styles.dotActive]} />
              ))}
            </View>
          ) : null}
        </View>

        {/* White sheet over the photo */}
        <View style={styles.sheet}>
          <View style={styles.titleRow}>
            <Text style={styles.name} accessibilityRole="header">
              {d.name}
            </Text>
            <FavoriteButton kind="dish" id={d.id} floating />
          </View>
          <Text style={styles.price}>
            {formatSom(d.price, locale)}
            {d.portion_label ? <Text style={styles.portion}>{`  ·  ${d.portion_label}`}</Text> : null}
          </Text>

          {d.description ? <Text style={styles.description}>{d.description}</Text> : null}

          {/* Quick facts, like "65 Calories | Gluten-free" in the design */}
          <View style={styles.pills}>
            {next ? (
              <View style={[styles.pill, styles.pillGreen]}>
                <Ionicons name="time-outline" size={15} color={colors.success} />
                <Text style={[styles.pillText, styles.pillTextGreen]}>{formatWhen(t, next.ready_at)}</Text>
              </View>
            ) : null}
            {next ? (
              <View style={styles.pill}>
                <Ionicons name="restaurant-outline" size={15} color={colors.primary} />
                <Text style={styles.pillText}>{t('feed.portions_left', { left: next.portions_left })}</Text>
              </View>
            ) : null}
            {d.allergens.length === 0 ? (
              <View style={styles.pill}>
                <Ionicons name="leaf-outline" size={15} color={colors.primary} />
                <Text style={styles.pillText}>{t('dish_page.no_common_allergens')}</Text>
              </View>
            ) : null}
          </View>

          {d.cooks ? (
            <Pressable
              style={({ pressed }) => [styles.cook, pressed && styles.cookPressed]}
              onPress={() => router.push({ pathname: '/kitchen/[id]', params: { id: d.cooks!.id } })}
              accessibilityRole="button"
              accessibilityLabel={`${t('dish_page.cook_section')}: ${d.cooks.display_name}`}
            >
              <Avatar uri={null} name={d.cooks.display_name} size={48} />
              <View style={styles.cookText}>
                <Text style={styles.cookLabel}>{t('dish_page.cook_section')}</Text>
                <Text style={styles.cookName}>{d.cooks.display_name}</Text>
                <Rating rating={d.cooks.rating_avg} count={d.cooks.rating_count} verified={d.cooks.is_verified} />
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </Pressable>
          ) : null}

          {/* Allergens are always shown, never folded away. */}
          {d.allergens.length ? (
            <Section title={t('dish.allergens')}>
              <View style={styles.tags}>
                {d.allergens.map((a) => (
                  <Text key={a} style={styles.allergen}>
                    {t(`allergen.${a}`)}
                  </Text>
                ))}
              </View>
              <Text style={styles.hint}>{t('dish_page.allergen_warning')}</Text>
            </Section>
          ) : (
            <Text style={styles.hint}>{t('dish_page.allergen_warning')}</Text>
          )}

          {d.ingredients ? (
            <Section title={t('dish.ingredients')}>
              <Text style={styles.text}>{d.ingredients}</Text>
            </Section>
          ) : null}

          <Section title={t('dish_page.batches_title')}>
            {batches.length ? (
              batches.map((b) => (
                <View key={b.id} style={styles.batch}>
                  <Text style={styles.batchWhen}>{t('menu.ready_at', { when: formatWhen(t, b.ready_at) })}</Text>
                  <Text style={styles.batchMeta}>
                    {t('menu.order_until', { when: formatWhen(t, b.order_deadline) })} ·{' '}
                    {t('feed.portions_left', { left: b.portions_left })}
                  </Text>
                  <Text style={styles.batchMeta}>
                    {[b.offers_pickup && t('onboarding.pickup'), b.offers_delivery && t('onboarding.delivery')]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={styles.batchMeta}>{t('dish_page.not_on_sale')}</Text>
            )}
          </Section>

          {canOrder ? <BatchPicker state={cart} batches={batches} /> : null}

          {reviews.data?.length && d.cooks ? (
            <Section title={t('reviews.title')}>
              {reviews.data.map((r) => (
                <ReviewCard key={r.id} review={r} />
              ))}
              <Button
                title={t('reviews.see_all')}
                variant="ghost"
                onPress={() => router.push({ pathname: '/kitchen/[id]', params: { id: d.cooks!.id } })}
              />
            </Section>
          ) : null}

          <Pressable
            style={styles.reportLink}
            onPress={() =>
              isSignedIn ? router.push({ pathname: '/report', params: { type: 'dish', id: d.id } }) : router.push('/auth/phone')
            }
            accessibilityRole="button"
          >
            <Ionicons name="flag-outline" size={15} color={colors.textMuted} />
            <Text style={styles.reportText}>{t('report.dish')}</Text>
          </Pressable>
        </View>
      </ScrollView>

      {canOrder ? (
        <PriceBar label={t('cart.total_price')} total={formatSom(cart.total, locale)} standalone>
          <Button
            title={cart.justAdded ? `${t('cart.added')} ✓` : t('dish_page.add_to_cart')}
            size="lg"
            onPress={cart.onAdd}
          />
        </PriceBar>
      ) : (
        <CartBar />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { paddingBottom: 110 }, // room for the floating cart bar
  contentWithBar: { paddingBottom: space.xl },
  gallery: { backgroundColor: colors.surfaceAlt },
  noPhoto: { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  dots: { position: 'absolute', bottom: 40, alignSelf: 'center', flexDirection: 'row', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.6)' },
  dotActive: { width: 20, backgroundColor: colors.white },
  sheet: {
    marginTop: -28,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.surface,
    padding: space.xl,
    gap: space.lg,
  },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  name: { flex: 1, fontSize: font.xxl, lineHeight: 34, fontFamily: fonts.bold, color: colors.text },
  price: { fontSize: font.xl, fontFamily: fonts.bold, color: colors.primary, marginTop: -space.sm },
  portion: { fontSize: font.md, fontFamily: fonts.regular, color: colors.textMuted },
  description: { fontSize: font.md, fontFamily: fonts.regular, color: colors.textMuted, lineHeight: 23 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
  pillGreen: { backgroundColor: colors.successSoft },
  pillText: { fontSize: 13, fontFamily: fonts.medium, color: colors.primary },
  pillTextGreen: { color: colors.success },
  cook: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  cookPressed: { backgroundColor: colors.accentSoft },
  cookText: { flex: 1, gap: 2 },
  cookLabel: { fontSize: 12, fontFamily: fonts.medium, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
  cookName: { fontSize: font.lg, fontFamily: fonts.semibold, color: colors.text },
  batch: {
    gap: 2,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  batchWhen: { fontSize: font.md, fontFamily: fonts.semibold, color: colors.success },
  batchMeta: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.textMuted },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  allergen: {
    fontSize: font.sm,
    fontFamily: fonts.semibold,
    color: colors.warning,
    backgroundColor: colors.warningSoft,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  hint: { fontSize: 12, fontFamily: fonts.regular, color: colors.textMuted },
  reportLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', minHeight: 44 },
  reportText: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.textMuted, textDecorationLine: 'underline' },
  text: { fontSize: font.md, fontFamily: fonts.regular, color: colors.text, lineHeight: 22 },
});
