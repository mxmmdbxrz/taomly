import Ionicons from '@expo/vector-icons/Ionicons';
import { formatSom } from '@qo/shared';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../../features/auth/AuthProvider';
import { CartBar } from '../../features/cart/CartBar';
import { CartButton } from '../../features/cart/CartButton';
import { EMPTY_FILTERS, type FeedFilters, useDebounced, useFeed } from '../../features/feed/api';
import { FeedCard } from '../../features/feed/FeedCard';
import { useBuyerLocation } from '../../features/location/BuyerLocation';
import { useCategories, useLocalizedName } from '../../features/reference/api';
import { currentLocale } from '../../lib/i18n';
import { Chip } from '../../ui/Chip';
import { EmptyState, ErrorState } from '../../ui/StateViews';
import { cardTints, colors, font, fonts, radius, space, touch } from '../../ui/theme';

const CHEAP_PRICE = 30000;

/** A picture for each dish category (slugs come from the reference data migration). */
const CATEGORY_EMOJI: Record<string, string> = {
  plov: '🍛',
  manti: '🥟',
  somsa: '🥐',
  lagman: '🍜',
  chuchvara: '🥟',
  shorva: '🍲',
  kabob: '🍢',
  salad: '🥗',
  bakery: '🍞',
  dessert: '🍰',
  other: '🍽️',
};

export default function HomeScreen() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const { location } = useBuyerLocation();
  const categories = useCategories();
  const categoryName = useLocalizedName();
  const [filters, setFilters] = useState<FeedFilters>(EMPTY_FILTERS);
  const search = useDebounced(filters.search);
  const queryFilters = useMemo(() => ({ ...filters, search }), [filters, search]);
  const feed = useFeed(location, queryFilters);
  const items = feed.data?.pages.flat() ?? [];

  const set = (patch: Partial<FeedFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const hasFilters =
    filters.categoryId !== null || filters.maxPrice !== null || filters.topRated || filters.delivery || !!filters.search;

  const locationLabel =
    location.kind === 'gps'
      ? t('location.current')
      : location.kind === 'city'
        ? t('location.city_centre')
        : (location.label ?? t('location.title'));
  const firstName = profile?.full_name?.trim().split(/\s+/)[0];

  // Fixed at the top: greeting, address, cart, search.
  const top = (
    <View style={styles.top}>
      <View style={styles.topRow}>
        <View style={styles.topText}>
          <Text style={styles.hello} numberOfLines={1}>
            {firstName ? t('home.greeting', { name: firstName }) : t('home.greeting_guest')}
          </Text>
          <Pressable
            style={styles.locationRow}
            onPress={() => router.push('/location')}
            accessibilityRole="button"
            accessibilityLabel={`${t('location.title')}: ${locationLabel}`}
            hitSlop={8}
          >
            <Ionicons name="location" size={16} color={colors.primary} />
            <Text style={styles.locationText} numberOfLines={1}>
              {locationLabel}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.text} />
          </Pressable>
        </View>
        <CartButton />
      </View>

      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder={t('feed.search_placeholder')}
          placeholderTextColor={colors.textMuted}
          value={filters.search}
          onChangeText={(text) => set({ search: text })}
          returnKeyType="search"
          accessibilityLabel={t('feed.search_placeholder')}
          maxLength={60}
        />
        {filters.search ? (
          <Pressable onPress={() => set({ search: '' })} accessibilityRole="button" accessibilityLabel={t('filters.clear')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  // Scrolls with the list: hero, categories, filters.
  const listHeader = (
    <View style={styles.listHeader}>
      {!hasFilters ? (
        <View style={styles.hero} accessibilityRole="summary">
          <View style={[styles.ring, styles.ring1]} />
          <View style={[styles.ring, styles.ring2]} />
          <View style={[styles.ring, styles.ring3]} />
          <Text style={styles.heroEmoji} accessibilityElementsHidden importantForAccessibility="no">
            🍛
          </Text>
          <View style={styles.heroText}>
            <Text style={styles.heroKicker}>{t('home.hero_kicker')}</Text>
            <Text style={styles.heroScript}>{t('home.hero_script')}</Text>
            <Text style={styles.heroBody}>{t('home.hero_body')}</Text>
          </View>
        </View>
      ) : null}

      <Text style={styles.sectionTitle} accessibilityRole="header">
        {t('home.categories')}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cats}>
        <CategoryBubble
          emoji="✨"
          label={t('filters.all')}
          tint={colors.primarySoft}
          selected={filters.categoryId === null}
          onPress={() => set({ categoryId: null })}
        />
        {(categories.data ?? []).map((c, i) => (
          <CategoryBubble
            key={c.id}
            emoji={CATEGORY_EMOJI[c.slug] ?? '🍽️'}
            label={categoryName(c)}
            tint={cardTints[(i + 1) % cardTints.length] ?? colors.primarySoft}
            selected={filters.categoryId === c.id}
            onPress={() => set({ categoryId: filters.categoryId === c.id ? null : c.id })}
          />
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip
          kind="checkbox"
          label={t('onboarding.delivery')}
          selected={filters.delivery}
          onPress={() => set({ delivery: !filters.delivery })}
        />
        <Chip
          kind="checkbox"
          label={t('filters.up_to', { price: formatSom(CHEAP_PRICE, currentLocale()) })}
          selected={filters.maxPrice !== null}
          onPress={() => set({ maxPrice: filters.maxPrice === null ? CHEAP_PRICE : null })}
        />
        <Chip
          kind="checkbox"
          label={t('filters.top_rated')}
          selected={filters.topRated}
          onPress={() => set({ topRated: !filters.topRated })}
        />
        {hasFilters ? <Chip label={t('filters.clear')} selected={false} onPress={() => setFilters(EMPTY_FILTERS)} /> : null}
      </ScrollView>

      <Text style={styles.sectionTitle} accessibilityRole="header">
        {t('home.near_you')}
      </Text>
    </View>
  );

  // The list stays mounted while loading, so the search box never loses focus.
  const empty = feed.isPending ? (
    <ActivityIndicator style={styles.loading} size="large" color={colors.primary} />
  ) : feed.isError ? (
    <ErrorState error={feed.error} onRetry={() => void feed.refetch()} />
  ) : (
    <EmptyState title={t('feed.empty_title')} body={t('feed.empty_body')} />
  );

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      {top}
      <FlatList
        data={feed.isError ? [] : items}
        keyExtractor={(item) => item.batch_id}
        renderItem={({ item, index }) => <FeedCard item={item} index={index} />}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={empty}
        contentContainerStyle={styles.list}
        onRefresh={() => void feed.refetch()}
        refreshing={feed.isRefetching && !feed.isFetchingNextPage && !feed.isPlaceholderData}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage) void feed.fetchNextPage();
        }}
        ListFooterComponent={feed.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : undefined}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        // Cards are tall: render a few at first and keep fewer off-screen (cheaper phones).
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={7}
      />
      <CartBar />
    </SafeAreaView>
  );
}

function CategoryBubble({
  emoji,
  label,
  tint,
  selected,
  onPress,
}: {
  emoji: string;
  label: string;
  tint: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.cat}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
    >
      <View style={[styles.catCircle, { backgroundColor: tint }, selected && styles.catSelected]}>
        <Text style={styles.catEmoji}>{emoji}</Text>
      </View>
      <Text style={[styles.catLabel, selected && styles.catLabelSelected]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },

  top: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md, gap: space.md },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  topText: { flex: 1, gap: 2 },
  hello: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.textMuted },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  locationText: { fontSize: font.lg, fontFamily: fonts.semibold, color: colors.text, maxWidth: 240 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: touch.min,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
  },
  searchInput: { flex: 1, fontSize: font.md, fontFamily: fonts.regular, color: colors.text, paddingVertical: space.sm },

  listHeader: { gap: space.md },
  hero: {
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: space.xl,
    minHeight: 168,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  ring: { position: 'absolute', borderWidth: 2, borderColor: colors.accent, opacity: 0.45 },
  ring1: { width: 150, height: 150, borderRadius: 75, right: -20, top: 9 },
  ring2: { width: 200, height: 200, borderRadius: 100, right: -45, top: -16 },
  ring3: { width: 250, height: 250, borderRadius: 125, right: -70, top: -41 },
  heroEmoji: { position: 'absolute', right: 16, top: 42, fontSize: 76 },
  heroText: { maxWidth: '62%', gap: 2 },
  heroKicker: { fontSize: font.xl, fontFamily: fonts.bold, color: colors.white },
  heroScript: { fontSize: 44, lineHeight: 50, fontFamily: fonts.serif, color: colors.accent },
  heroBody: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.primarySoft, lineHeight: 19, marginTop: space.xs },

  sectionTitle: { fontSize: font.xl, fontFamily: fonts.semibold, color: colors.text, marginTop: space.sm },
  cats: { gap: space.md, paddingVertical: 2 },
  cat: { width: 76, alignItems: 'center', gap: 6 },
  catCircle: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  catSelected: { borderWidth: 2.5, borderColor: colors.primary },
  catEmoji: { fontSize: 32 },
  catLabel: { fontSize: 12, fontFamily: fonts.medium, color: colors.text, textAlign: 'center', lineHeight: 15 },
  catLabelSelected: { color: colors.primary, fontFamily: fonts.bold },
  chips: { gap: space.sm, paddingVertical: 2 },

  loading: { marginTop: space.xxl },
  list: { paddingHorizontal: space.lg, paddingBottom: 110, gap: space.lg }, // room for the cart bar
});
