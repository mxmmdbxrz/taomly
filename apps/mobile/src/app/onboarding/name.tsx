import { fullNameSchema } from '@qo/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { useAuth } from '../../features/auth/AuthProvider';
import { useUpdateProfile } from '../../features/profile/api';
import { track } from '../../lib/analytics';
import { handleError, tKey } from '../../lib/errors';
import { Button } from '../../ui/Button';
import { Screen } from '../../ui/Screen';
import { TextField } from '../../ui/TextField';
import { colors, font, fonts } from '../../ui/theme';

export default function NameScreen() {
  const { t } = useTranslation();
  const { userId, signOut } = useAuth();
  const update = useUpdateProfile(userId);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const parsed = fullNameSchema.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'errors.name_required');
      return;
    }
    try {
      // Once saved, needsName becomes false and the navigator sends the user home.
      await update.mutateAsync({ full_name: parsed.data });
      track('profile_updated', { field: 'name', onboarding: true });
    } catch (e) {
      setError(handleError(e, 'onboarding_name'));
    }
  };

  return (
    <Screen
      scroll
      edges={['top', 'bottom']}
      footer={
        <>
          <Button title={t('common.continue')} onPress={save} loading={update.isPending} size="lg" />
          <Button title={t('profile.sign_out')} variant="ghost" onPress={() => void signOut()} />
        </>
      }
    >
      <Text style={styles.title} accessibilityRole="header">
        {t('auth.name_title')}
      </Text>
      <Text style={styles.subtitle}>{t('auth.name_subtitle')}</Text>
      <TextField
        label={t('auth.name_label')}
        placeholder={t('auth.name_placeholder')}
        value={name}
        onChangeText={(v) => {
          setName(v);
          if (error) setError(null);
        }}
        autoFocus
        autoCapitalize="words"
        textContentType="givenName"
        autoComplete="name"
        maxLength={80}
        returnKeyType="done"
        onSubmitEditing={save}
        error={error ? tKey(t, error) : undefined}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: font.xxl, fontFamily: fonts.bold, color: colors.text },
  subtitle: { fontFamily: fonts.regular, fontSize: font.md, color: colors.textMuted },
});
