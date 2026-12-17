import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAddresses } from '../features/addresses/api';
import { addressLabel } from '../features/addresses/labels';
import { useAuth } from '../features/auth/AuthProvider';
import { CITY_CENTRE, useBuyerLocation } from '../features/location/BuyerLocation';
import { handleError, tKey } from '../lib/errors';
import { getCurrentLocation } from '../lib/location';
import { ListItem } from '../ui/ListItem';
import { colors, font, fonts, space } from '../ui/theme';

/** "Where should we look for food?" GPS, a saved address, or Samarkand centre. */
export default function LocationScreen() {
  const { t } = useTranslation();
  const { userId, isSignedIn } = useAuth();
  const addresses = useAddresses(userId);
  const { location, setLocation } = useBuyerLocation();
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const done = () => router.back();

  const pickGps = async () => {
    setLocating(true);
    setError(null);
    try {
      const found = await getCurrentLocation();
      setLocation({ lat: found.lat, lng: found.lng, kind: 'gps', label: null });
      done();
    } catch (e) {
      setError(handleError(e, 'buyer_locate'));
    } finally {
      setLocating(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.group}>
        <ListItem
          icon="navigate-outline"
          title={locating ? t('addresses.locating') : t('location.current')}
          badge={location.kind === 'gps' ? '✓' : undefined}
          onPress={pickGps}
        />
        <ListItem
          icon="business-outline"
          title={t('location.city_centre')}
          badge={location.kind === 'city' ? '✓' : undefined}
          onPress={() => {
            setLocation(CITY_CENTRE);
            done();
          }}
        />
      </View>
      {error ? <Text style={styles.error}>{tKey(t, error)}</Text> : null}

      {isSignedIn ? (
        <>
          <Text style={styles.heading}>{t('location.saved')}</Text>
          <View style={styles.group}>
            {(addresses.data ?? []).map((a) => (
              <ListItem
                key={a.id}
                icon="home-outline"
                title={addressLabel(t, a.label)}
                subtitle={a.address_line}
                badge={location.kind === 'address' && location.lat === a.lat && location.lng === a.lng ? '✓' : undefined}
                onPress={() => {
                  setLocation({ lat: a.lat, lng: a.lng, kind: 'address', label: a.address_line });
                  done();
                }}
              />
            ))}
            <ListItem icon="add-circle-outline" title={t('location.manage')} onPress={() => router.push('/addresses')} />
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingVertical: space.lg, gap: space.md },
  group: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  heading: { fontSize: font.sm, fontFamily: fonts.bold, color: colors.textMuted, paddingHorizontal: space.lg, marginTop: space.md },
  error: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.danger, paddingHorizontal: space.lg },
});
