import { formatLocalDigitsAsTyped, phoneSchema } from '@qo/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { AuthLayout } from '../../features/auth/AuthHero';
import { sendOtp } from '../../features/auth/api';
import { handleError, tKey } from '../../lib/errors';
import { Button } from '../../ui/Button';
import { Screen } from '../../ui/Screen';
import { TextField } from '../../ui/TextField';
import { colors, font, fonts } from '../../ui/theme';

export default function PhoneScreen() {
  const { t } = useTranslation();
  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const submit = async () => {
    const parsed = phoneSchema.safeParse(digits);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'errors.phone_invalid');
      return;
    }
    setError(null);
    setSending(true);
    try {
      await sendOtp(parsed.data);
      router.push({ pathname: '/auth/code', params: { phone: parsed.data } });
    } catch (e) {
      setError(handleError(e, 'send_otp'));
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen
      scroll
      padded={false}
      footer={
        <>
          <Button title={t('auth.send_code')} onPress={submit} loading={sending} size="lg" testID="send-code" />
          <Text style={styles.terms}>{t('auth.terms_notice')}</Text>
        </>
      }
    >
      <AuthLayout>
        <Text style={styles.title} accessibilityRole="header">
          {t('auth.welcome_title')}
        </Text>
        <Text style={styles.subtitle}>{t('auth.welcome_subtitle')}</Text>
        <TextField
          label={t('auth.phone_label')}
          prefix="+998"
          value={formatLocalDigitsAsTyped(digits)}
          onChangeText={(text) => {
            setDigits(text.replace(/\D/g, '').slice(0, 9));
            if (error) setError(null);
          }}
          placeholder="90 123 45 67"
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          autoFocus
          maxLength={12}
          returnKeyType="done"
          onSubmitEditing={submit}
          error={error ? tKey(t, error) : undefined}
          testID="phone-input"
        />
      </AuthLayout>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: font.xxl, fontFamily: fonts.bold, color: colors.text },
  subtitle: { fontSize: font.md, fontFamily: fonts.regular, color: colors.textMuted, lineHeight: 22, marginTop: -8 },
  terms: { fontSize: 12, fontFamily: fonts.regular, color: colors.textMuted, textAlign: 'center' },
});
