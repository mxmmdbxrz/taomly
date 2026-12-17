import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { errorKey, tKey } from '../lib/errors';
import { Button } from './Button';
import { colors, font, fonts, space } from './theme';

export function LoadingState() {
  const { t } = useTranslation();
  return (
    <View style={styles.center} accessibilityLabel={t('common.loading')} accessibilityRole="progressbar">
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.center}>
      <Text style={styles.body} accessibilityRole="alert">
        {tKey(t, errorKey(error))}
      </Text>
      {onRetry ? <Button title={t('common.retry')} onPress={onRetry} variant="secondary" /> : null}
    </View>
  );
}

interface EmptyProps {
  title: string;
  body?: string;
  actionTitle?: string;
  onAction?: () => void;
}

export function EmptyState({ title, body, actionTitle, onAction }: EmptyProps) {
  return (
    <View style={styles.center}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {body ? <Text style={styles.body}>{body}</Text> : null}
      {actionTitle && onAction ? <Button title={actionTitle} onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.lg },
  title: { fontSize: font.xl, fontFamily: fonts.bold, color: colors.text, textAlign: 'center' },
  body: { fontFamily: fonts.regular, fontSize: font.md, color: colors.textMuted, textAlign: 'center', lineHeight: 22 },
});
