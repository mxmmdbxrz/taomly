import Constants, { ExecutionEnvironment } from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, Text, View } from 'react-native';
import MapView, { Callout, Marker } from 'react-native-maps';

import { useNearbyCooks } from '../../features/feed/api';
import { NearbyKitchenList } from '../../features/feed/NearbyKitchenList';
import { useBuyerLocation } from '../../features/location/BuyerLocation';
import { ErrorState } from '../../ui/StateViews';
import { colors, font, fonts, space } from '../../ui/theme';

/**
 * Kitchens near the buyer. Pins use each kitchen's PUBLIC point (shifted
 * 150–350 m), never the real address. Orange = food on sale now.
 */
export default function MapScreen() {
  // Android's Google map crashes the whole app when the build has no Maps key: show a list instead.
  if (!MAPS_AVAILABLE) return <NearbyKitchenList />;
  return <KitchenMap />;
}

/**
 * iOS uses Apple Maps (no key). Expo Go brings its own Google key. Our own Android builds
 * need GOOGLE_MAPS_API_KEY at build time (app.config.ts puts `androidMapsKeySet` in extra).
 */
const MAPS_AVAILABLE =
  Platform.OS !== 'android' ||
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  (Constants.expoConfig?.extra as { androidMapsKeySet?: boolean } | undefined)?.androidMapsKeySet === true;

function KitchenMap() {
  const { t } = useTranslation();
  const { location } = useBuyerLocation();
  const cooks = useNearbyCooks(location);
  const map = useRef<MapView>(null);

  // Move the map when the buyer picks another location.
  useEffect(() => {
    map.current?.animateToRegion(
      { latitude: location.lat, longitude: location.lng, latitudeDelta: 0.12, longitudeDelta: 0.12 },
      400,
    );
  }, [location.lat, location.lng]);

  if (cooks.isError) return <ErrorState error={cooks.error} onRetry={() => void cooks.refetch()} />;

  return (
    <View style={styles.root}>
      <MapView
        ref={map}
        style={styles.map}
        initialRegion={{ latitude: location.lat, longitude: location.lng, latitudeDelta: 0.12, longitudeDelta: 0.12 }}
        showsUserLocation={location.kind === 'gps'}
      >
        {(cooks.data ?? []).map((c) => (
          <Marker
            key={c.cook_id}
            coordinate={{ latitude: c.lat, longitude: c.lng }}
            pinColor={c.open_batches > 0 ? colors.primary : colors.accent}
            title={c.display_name}
          >
            <Callout onPress={() => router.push({ pathname: '/kitchen/[id]', params: { id: c.cook_id } })}>
              <View style={styles.callout}>
                <Text style={styles.calloutTitle}>{c.display_name}</Text>
                <Text style={styles.calloutText}>
                  {c.open_batches > 0 ? t('map.dishes_on_sale', { count: c.open_batches }) : t('map.nothing_on_sale')}
                  {c.rating_count > 0 ? `  ★ ${Number(c.rating).toFixed(1)}` : ''}
                </Text>
                <Text style={styles.calloutLink}>{t('map.open_kitchen')} ›</Text>
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  map: { flex: 1 },
  callout: { minWidth: 180, maxWidth: 240, padding: space.xs, gap: 2 },
  calloutTitle: { fontSize: font.md, fontFamily: fonts.bold, color: colors.text },
  calloutText: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  calloutLink: { fontSize: font.sm, color: colors.primary, fontFamily: fonts.bold },
});
