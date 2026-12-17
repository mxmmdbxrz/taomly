import Ionicons from '@expo/vector-icons/Ionicons';
import { formatSom } from '@qo/shared';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../../features/auth/AuthProvider';
import { useFavorites } from '../../features/favorites/api';
import { currentLocale } from '../../lib/i18n';
import { ListPhoto } from '../../ui/ListPhoto';
import { Rating } from '../../ui/Rating';
import { Section } from '../../ui/Section';
import { EmptyState, ErrorState, LoadingState } from '../../ui/StateViews';
import { colors, font, fonts, radius, space } from '../../ui/theme';

function Row({
  bucket,
  photo,
  title,
  subtitle,
  onPress,
}: {
  bucket: 'dish-photos' | 'cook-photos';
  photo: string | null;
  title: string;
  subtitle: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.row} onPress={onPress} accessibilityRole="button" accessibilityLabel={title}>
      {photo ? (
        <ListPhoto bucket={bucket} path={photo} style={styles.photo} />
      ) : (
        <View style={[styles.photo, styles.noPhoto]}>
          <Ionicons name="restaurant-outline" size={22} color={colors.textMuted} />
        </View>
      )}
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {subtitle}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export default function FavoritesScreen() {
  const { t } = useTranslation();
  const { userId, isSignedIn } = useAuth();
  const favorites = useFavorites(userId);

  if (!isSignedIn) {
    return (
      <EmptyState
        title={t('favorites.login_needed')}
        actionTitle={t('auth.login')}
        onAction={() => router.push('/auth/phone')}
      />
    );
  }
  if (favorites.isPending) return <LoadingState />;
  if (favorites.isError) return <ErrorState error={favorites.error} onRetry={() => void favorites.refetch()} />;

  const { cooks, dishes } = favorites.data;
  if (cooks.length === 0 && dishes.length === 0) {
    return <EmptyState title={t('favorites.empty_title')} body={t('favorites.empty_body')} />;
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {cooks.length ? (
        <Section title={t('favorites.kitchens')}>
          {cooks.map((c) => (
            <Row
              key={c.id}
              bucket="cook-photos"
              photo={c.photo}
              title={c.display_name}
              subtitle={<Rating rating={c.rating_avg} count={c.rating_count} verified={c.is_verified} />}
              onPress={() => router.push({ pathname: '/kitchen/[id]', params: { id: c.id } })}
            />
          ))}
        </Section>
      ) : null}
      {dishes.length ? (
        <Section title={t('favorites.dishes')}>
          {dishes.map((d) => (
            <Row
              key={d.id}
              bucket="dish-photos"
              photo={d.photo}
              title={d.name}
              subtitle={
                <Text style={styles.sub}>
                  {formatSom(d.price, currentLocale())}
                  {d.cook_name ? ` · ${d.cook_name}` : ''}
                </Text>
              }
              onPress={() => router.push({ pathname: '/dish/[id]', params: { id: d.id } })}
            />
          ))}
        </Section>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  photo: { width: 64, height: 64, borderRadius: radius.md },
  noPhoto: { backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  title: { fontSize: font.md, fontFamily: fonts.bold, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
});
