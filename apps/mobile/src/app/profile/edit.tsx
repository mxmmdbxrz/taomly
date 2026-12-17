import { fullNameSchema } from '@qo/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../../features/auth/AuthProvider';
import { useChangeAvatar, useUpdateProfile } from '../../features/profile/api';
import { track } from '../../lib/analytics';
import { handleError, tKey } from '../../lib/errors';
import { publicImageUrl } from '../../lib/images';
import { Avatar } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { Screen } from '../../ui/Screen';
import { TextField } from '../../ui/TextField';
import { colors, font, fonts, space } from '../../ui/theme';

export default function EditProfileScreen() {
  const { t } = useTranslation();
  const { userId, profile } = useAuth();
  const update = useUpdateProfile(userId);
  const changeAvatar = useChangeAvatar(userId, profile?.avatar_path ?? null);
  const [name, setName] = useState(profile?.full_name ?? '');
  const [error, setError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const save = async () => {
    const parsed = fullNameSchema.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'errors.name_required');
      return;
    }
    try {
      await update.mutateAsync({ full_name: parsed.data });
      track('profile_updated', { field: 'name' });
      router.back();
    } catch (e) {
      setError(handleError(e, 'edit_profile'));
    }
  };

  const onChangePhoto = async () => {
    setPhotoError(null);
    try {
      await changeAvatar.mutateAsync();
    } catch (e) {
      setPhotoError(handleError(e, 'change_avatar'));
    }
  };

  return (
    <Screen scroll footer={<Button title={t('common.save')} onPress={save} loading={update.isPending} size="lg" />}>
      <View style={styles.photo}>
        <Pressable
          onPress={onChangePhoto}
          accessibilityRole="button"
          accessibilityLabel={t('profile.change_photo')}
          disabled={changeAvatar.isPending}
        >
          <Avatar uri={publicImageUrl('avatars', profile?.avatar_path)} name={profile?.full_name ?? null} size={96} />
        </Pressable>
        <Button
          title={t('profile.change_photo')}
          variant="ghost"
          onPress={onChangePhoto}
          loading={changeAvatar.isPending}
        />
        {photoError ? <Text style={styles.error}>{tKey(t, photoError)}</Text> : null}
      </View>
      <TextField
        label={t('auth.name_label')}
        value={name}
        onChangeText={(v) => {
          setName(v);
          if (error) setError(null);
        }}
        autoCapitalize="words"
        maxLength={80}
        error={error ? tKey(t, error) : undefined}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: { alignItems: 'center', gap: space.sm },
  error: { fontFamily: fonts.regular, color: colors.danger, fontSize: font.sm, textAlign: 'center' },
});
