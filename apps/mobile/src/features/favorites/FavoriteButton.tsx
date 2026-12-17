import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet } from 'react-native';

import { handleError, tKey } from '../../lib/errors';
import { colors, shadow, touch } from '../../ui/theme';
import { useAuth } from '../auth/AuthProvider';
import { type FavoriteKind, useFavoriteIds, useToggleFavorite } from './api';

/** ♡ / ♥ toggle. Guests are offered to sign in. */
export function FavoriteButton({ kind, id, floating = false }: { kind: FavoriteKind; id: string; floating?: boolean }) {
  const { t } = useTranslation();
  const { userId, isSignedIn } = useAuth();
  const ids = useFavoriteIds(userId);
  const toggle = useToggleFavorite(userId);
  const on = kind === 'cook' ? !!ids.data?.cooks.has(id) : !!ids.data?.dishes.has(id);

  const onPress = () => {
    if (!isSignedIn) {
      Alert.alert(t('favorites.login_needed'), undefined, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('auth.login'), onPress: () => router.push('/auth/phone') },
      ]);
      return;
    }
    toggle.mutate(
      { kind, id, on: !on },
      { onError: (e) => Alert.alert('', tKey(t, handleError(e, 'toggle_favorite'))) },
    );
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={toggle.isPending}
      accessibilityRole="button"
      accessibilityLabel={on ? t('favorites.remove') : t('favorites.add')}
      accessibilityState={{ selected: on }}
      hitSlop={8}
      style={floating ? styles.floating : styles.button}
    >
      <Ionicons name={on ? 'heart' : 'heart-outline'} size={floating ? 20 : 26} color={on ? colors.primary : colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' },
  /** White circle laid over a photo. */
  floating: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
});
