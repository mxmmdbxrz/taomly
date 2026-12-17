import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet } from 'react-native';

import { ListItem } from '../../ui/ListItem';
import { EmptyState, ErrorState, LoadingState } from '../../ui/StateViews';
import { colors } from '../../ui/theme';
import { useBuyerLocation } from '../location/BuyerLocation';
import { useNearbyCooks } from './api';

/**
 * The kitchens the Map tab would show as pins, as a plain list. Used on the web preview
 * (react-native-maps has no web version) and on Android builds without a Google Maps key
 * (the Google map crashes the app without one).
 */
export function NearbyKitchenList() {
  const { t } = useTranslation();
  const { location } = useBuyerLocation();
  const cooks = useNearbyCooks(location);

  if (cooks.isPending) return <LoadingState />;
  if (cooks.isError) return <ErrorState error={cooks.error} onRetry={() => void cooks.refetch()} />;

  return (
    <FlatList
      style={styles.list}
      data={cooks.data}
      keyExtractor={(c) => c.cook_id}
      ListEmptyComponent={<EmptyState title={t('feed.empty_title')} />}
      renderItem={({ item }) => (
        <ListItem
          icon="location-outline"
          title={item.display_name}
          subtitle={item.open_batches > 0 ? t('map.dishes_on_sale', { count: item.open_batches }) : t('map.nothing_on_sale')}
          onPress={() => router.push({ pathname: '/kitchen/[id]', params: { id: item.cook_id } })}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: colors.bg },
});
