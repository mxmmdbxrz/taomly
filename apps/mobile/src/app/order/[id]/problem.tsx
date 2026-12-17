import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, Text } from 'react-native';

import { useOpenDispute } from '../../../features/reviews/api';
import { handleError, tKey } from '../../../lib/errors';
import { Button } from '../../../ui/Button';
import { Screen } from '../../../ui/Screen';
import { TextField } from '../../../ui/TextField';
import { colors, font, fonts } from '../../../ui/theme';

/** "Something went wrong with this order": the buyer or the cook asks an admin to look. */
export default function ProblemScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const openDispute = useOpenDispute();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (reason.trim().length < 5) {
      setError('errors.reason_required');
      return;
    }
    setError(null);
    try {
      await openDispute.mutateAsync({ orderId: id, reason });
      Alert.alert('', t('dispute.sent'));
      router.back();
    } catch (e) {
      setError(handleError(e, 'open_dispute'));
    }
  };

  return (
    <Screen
      scroll
      footer={<Button title={t('dispute.send')} size="lg" onPress={() => void send()} loading={openDispute.isPending} />}
    >
      <Text style={styles.body}>{t('dispute.body')}</Text>
      <TextField
        label={t('dispute.reason')}
        placeholder={t('dispute.placeholder')}
        value={reason}
        onChangeText={(text) => {
          setReason(text);
          if (error) setError(null);
        }}
        maxLength={1000}
        multiline
        autoFocus
        style={styles.input}
        error={error ? tKey(t, error) : undefined}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: font.md, fontFamily: fonts.regular, color: colors.textMuted, lineHeight: 22 },
  input: { minHeight: 120, textAlignVertical: 'top' },
});
