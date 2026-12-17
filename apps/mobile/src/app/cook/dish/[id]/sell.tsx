import { formatSom } from '@qo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, Text } from 'react-native';

import { useAuth } from '../../../../features/auth/AuthProvider';
import { useMyCook } from '../../../../features/cook/api';
import { useCreateBatch, useMyDishes } from '../../../../features/dishes/api';
import { type BatchChoice, BatchFields, defaultBatchChoice, toNewBatch } from '../../../../features/dishes/BatchFields';
import { handleError, tKey } from '../../../../lib/errors';
import { currentLocale } from '../../../../lib/i18n';
import { Button } from '../../../../ui/Button';
import { Screen } from '../../../../ui/Screen';
import { ErrorState, LoadingState } from '../../../../ui/StateViews';
import { colors, font, fonts } from '../../../../ui/theme';

/** "Sell it again": same dish, new portions and time. Three or four taps. */
export default function SellAgainScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const cook = useMyCook(userId).data;
  const dishes = useMyDishes(userId);
  const createBatch = useCreateBatch(userId);
  const [batch, setBatch] = useState<BatchChoice>(() =>
    defaultBatchChoice(cook ?? { offers_pickup: true, offers_delivery: false }),
  );
  const [error, setError] = useState<string | null>(null);

  if (dishes.isPending) return <LoadingState />;
  const dish = dishes.data?.find((d) => d.id === id);
  if (!dish || !cook) return <ErrorState error={dishes.error} onRetry={() => void dishes.refetch()} />;

  const save = async () => {
    setError(null);
    const newBatch = toNewBatch(batch);
    if (!newBatch) {
      setError('errors.batch_time_past');
      return;
    }
    try {
      await createBatch.mutateAsync({ dish, batch: newBatch });
      Alert.alert('', t('dish.saved_on_sale'));
      router.back();
    } catch (e) {
      setError(handleError(e, 'sell_again'));
    }
  };

  return (
    <Screen
      scroll
      footer={
        <>
          {error ? <Text style={styles.error}>{tKey(t, error)}</Text> : null}
          <Button title={t('menu.sell_again')} size="lg" onPress={save} loading={createBatch.isPending} />
        </>
      }
    >
      <Text style={styles.title}>{dish.name}</Text>
      <Text style={styles.price}>{formatSom(dish.price, currentLocale())}</Text>
      <BatchFields
        value={batch}
        onChange={setBatch}
        cookOffersPickup={cook.offers_pickup}
        cookOffersDelivery={cook.offers_delivery}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: font.xxl, fontFamily: fonts.bold, color: colors.text },
  price: { fontFamily: fonts.regular, fontSize: font.lg, color: colors.textMuted },
  error: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.danger },
});
