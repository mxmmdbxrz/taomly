import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, Text } from 'react-native';

import { deleteMyAccount } from '../../features/account/api';
import { useAuth } from '../../features/auth/AuthProvider';
import { handleError, tKey } from '../../lib/errors';
import { Button } from '../../ui/Button';
import { Screen } from '../../ui/Screen';
import { TextField } from '../../ui/TextField';
import { colors, font, fonts } from '../../ui/theme';

/** Required by Apple and Google: users must be able to delete their account in the app. */
export default function DeleteAccountScreen() {
  const { t } = useTranslation();
  const { signOut } = useAuth();
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const word = t('delete_account.confirm_word');
  const confirmed = confirmText.trim().toUpperCase() === word.toUpperCase();

  const onDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      const result = await deleteMyAccount();
      Alert.alert(
        t('delete_account.title'),
        result === 'deleted' ? t('delete_account.done') : t('delete_account.pending_payout'),
      );
      // Signing out sends the user back to the guest home screen.
      await signOut();
    } catch (e) {
      setError(handleError(e, 'delete_account'));
      setDeleting(false);
    }
  };

  return (
    <Screen
      scroll
      footer={
        <Button
          title={t('delete_account.button')}
          variant="danger"
          size="lg"
          onPress={onDelete}
          disabled={!confirmed}
          loading={deleting}
        />
      }
    >
      <Text style={styles.body}>{t('delete_account.body')}</Text>
      <TextField
        label={t('delete_account.confirm_hint', { word })}
        value={confirmText}
        onChangeText={setConfirmText}
        autoCapitalize="characters"
        autoCorrect={false}
        error={error ? tKey(t, error) : undefined}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text, lineHeight: 24 },
});
