import type { Enums } from '@qo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, Text } from 'react-native';

import { useAuth } from '../features/auth/AuthProvider';
import { type ReportReason, useReport } from '../features/reviews/api';
import { handleError, tKey } from '../lib/errors';
import { Button } from '../ui/Button';
import { Chip, ChipRow } from '../ui/Chip';
import { Screen } from '../ui/Screen';
import { Section } from '../ui/Section';
import { colors, font, fonts } from '../ui/theme';

const TARGETS = ['dish', 'review', 'user', 'message'] as const;
const REASONS: Record<Enums<'report_target'>, ReportReason[]> = {
  dish: ['unsafe_food', 'fake', 'offensive', 'spam', 'other'],
  review: ['fake', 'offensive', 'spam', 'other'],
  user: ['harassment', 'offensive', 'spam', 'other'],
  message: ['harassment', 'offensive', 'spam', 'other'],
};

/** Report a dish, review, person or message to the moderators. Opened as /report?type=dish&id=… */
export default function ReportScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ type: string; id: string }>();
  const type = (TARGETS as readonly string[]).includes(params.type) ? (params.type as Enums<'report_target'>) : 'dish';
  const { userId } = useAuth();
  const report = useReport(userId);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!reason || !params.id) return;
    setError(null);
    try {
      await report.mutateAsync({ type, id: params.id, reason });
      Alert.alert('', t('report.sent'));
      router.back();
    } catch (e) {
      setError(handleError(e, 'report'));
    }
  };

  return (
    <Screen
      scroll
      footer={
        <>
          {error ? <Text style={styles.error}>{tKey(t, error)}</Text> : null}
          <Button title={t('report.send')} size="lg" onPress={() => void send()} disabled={!reason} loading={report.isPending} />
        </>
      }
    >
      <Section title={t('report.why')}>
        <ChipRow>
          {REASONS[type].map((r) => (
            <Chip key={r} label={tKey(t, `report.reason_${r}`)} selected={reason === r} onPress={() => setReason(r)} />
          ))}
        </ChipRow>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  error: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.danger, textAlign: 'center' },
});
