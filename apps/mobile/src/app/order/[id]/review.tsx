import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../../../features/auth/AuthProvider';
import { useOrder } from '../../../features/orders/api';
import { canStillReview, MAX_REVIEW_PHOTOS, useOrderReview, useSubmitReview } from '../../../features/reviews/api';
import { handleError, tKey } from '../../../lib/errors';
import { choosePhoto } from '../../../lib/images';
import { Button } from '../../../ui/Button';
import { PhotoGrid } from '../../../ui/PhotoGrid';
import { Screen } from '../../../ui/Screen';
import { Section } from '../../../ui/Section';
import { StarInput } from '../../../ui/StarInput';
import { EmptyState, ErrorState, LoadingState } from '../../../ui/StateViews';
import { TextField } from '../../../ui/TextField';
import { colors, font, fonts, space } from '../../../ui/theme';

/** "How was the food?": stars, an optional comment and up to 3 photos. */
export default function ReviewScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const order = useOrder(id);
  const existing = useOrderReview(id, true);
  const submit = useSubmitReview(userId);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  if (order.isPending || existing.isPending) return <LoadingState />;
  const o = order.data;
  if (!o) return <ErrorState error={order.error} onRetry={() => void order.refetch()} />;
  if (existing.data) return <EmptyState title={t('errors.already_reviewed')} />;
  if (o.buyer_id !== userId || !o.cook_id || !canStillReview(o)) return <EmptyState title={t('errors.review_window_closed')} />;

  const addPhoto = async () => {
    try {
      const uri = await choosePhoto(t, [1, 1]);
      if (uri) setPhotos((p) => [...p, uri].slice(0, MAX_REVIEW_PHOTOS));
    } catch (e) {
      setError(handleError(e, 'review_photo'));
    }
  };

  const send = async () => {
    if (rating < 1) {
      setError('errors.rating_required');
      return;
    }
    setError(null);
    try {
      await submit.mutateAsync({ orderId: o.id, cookId: o.cook_id!, rating, comment, photos });
      Alert.alert('', t('reviews.thanks'));
      router.back();
    } catch (e) {
      setError(handleError(e, 'submit_review'));
    }
  };

  return (
    <Screen
      scroll
      footer={
        <>
          {error ? <Text style={styles.error}>{tKey(t, error)}</Text> : null}
          <Button title={t('reviews.submit')} size="lg" onPress={() => void send()} loading={submit.isPending} />
        </>
      }
    >
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          {t('reviews.rate_title')}
        </Text>
        <Text style={styles.cook}>{o.cooks?.display_name}</Text>
        <Text style={styles.hint}>{t('reviews.rate_hint')}</Text>
      </View>

      <StarInput
        value={rating}
        onChange={(n) => {
          setRating(n);
          if (error === 'errors.rating_required') setError(null);
        }}
        starLabel={(n) => t('reviews.stars', { n })}
      />

      <TextField
        label={t('reviews.comment')}
        placeholder={t('reviews.comment_placeholder')}
        value={comment}
        onChangeText={setComment}
        maxLength={1000}
        multiline
        style={styles.comment}
      />

      <Section title={t('reviews.add_photo')} hint={t('reviews.photos_hint')}>
        <PhotoGrid
          photos={photos.map((uri) => ({ key: uri, uri }))}
          onAdd={() => void addPhoto()}
          onRemove={(key) => setPhotos((p) => p.filter((u) => u !== key))}
          max={MAX_REVIEW_PHOTOS}
          addLabel={t('reviews.add_photo')}
          removeLabel={t('reviews.remove_photo')}
        />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: space.xs, marginTop: space.md },
  title: { fontSize: font.xxl, fontFamily: fonts.bold, color: colors.text, textAlign: 'center' },
  cook: { fontSize: font.lg, fontFamily: fonts.semibold, color: colors.primary, textAlign: 'center' },
  hint: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.textMuted, textAlign: 'center' },
  comment: { minHeight: 96, textAlignVertical: 'top' },
  error: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.danger, textAlign: 'center' },
});
