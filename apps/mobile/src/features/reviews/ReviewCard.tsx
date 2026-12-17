import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { formatWhen } from '../../lib/format';
import { publicImageUrl } from '../../lib/images';
import { Avatar } from '../../ui/Avatar';
import { colors, font, fonts, radius, shadow, space } from '../../ui/theme';
import type { Review } from './api';

/** One review: name, stars, date, text and photos. "⋯" reports it. */
export function ReviewCard({ review, onReport }: { review: Review; onReport?: (review: Review) => void }) {
  const { t } = useTranslation();
  const name = review.reviewer_name || t('reviews.anonymous');
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Avatar uri={null} name={name} size={36} />
        <View style={styles.headText}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.date}>{formatWhen(t, review.created_at)}</Text>
        </View>
        <View style={styles.stars} accessible accessibilityLabel={t('reviews.stars', { n: review.rating })}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Ionicons key={n} name={n <= review.rating ? 'star' : 'star-outline'} size={14} color={colors.star} />
          ))}
        </View>
        {onReport ? (
          <Pressable
            onPress={() => onReport(review)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t('reviews.report')}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {review.comment ? <Text style={styles.comment}>{review.comment}</Text> : null}
      {review.review_photos.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
          {review.review_photos.map((p) => (
            <Image
              key={p.id}
              source={{ uri: publicImageUrl('review-photos', p.storage_path) ?? undefined }}
              style={styles.photo}
              contentFit="cover"
              accessibilityLabel={t('reviews.photo')}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.md, gap: space.sm, ...shadow.card },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  headText: { flex: 1 },
  name: { fontSize: font.md, fontFamily: fonts.semibold, color: colors.text },
  date: { fontSize: 12, fontFamily: fonts.regular, color: colors.textMuted },
  stars: { flexDirection: 'row', gap: 1 },
  comment: { fontSize: font.md, fontFamily: fonts.regular, color: colors.text, lineHeight: 22 },
  photos: { gap: space.sm },
  photo: { width: 88, height: 88, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
});
