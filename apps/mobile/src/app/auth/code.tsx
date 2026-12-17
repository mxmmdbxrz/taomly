import { formatUzPhone, isUzPhone, otpSchema } from '@qo/shared';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AuthLayout } from '../../features/auth/AuthHero';
import { sendOtp, verifyOtp } from '../../features/auth/api';
import { handleError, tKey } from '../../lib/errors';
import { Button } from '../../ui/Button';
import { Screen } from '../../ui/Screen';
import { colors, font, fonts, space } from '../../ui/theme';

const RESEND_SECONDS = 60; // matches auth.sms.max_frequency on the server
const CODE_LENGTH = 6;

export default function CodeScreen() {
  const { t } = useTranslation();
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [focused, setFocused] = useState(true);
  const submittedFor = useRef<string | null>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const verify = async (value: string) => {
    if (!phone) return;
    if (!otpSchema.safeParse(value).success) {
      setError('errors.otp_invalid');
      return;
    }
    submittedFor.current = value;
    setError(null);
    setVerifying(true);
    try {
      // On success the session changes and the navigator's guards move us on
      // (to "what's your name?" for new users, home for returning ones).
      await verifyOtp(phone, value);
    } catch (e) {
      setError(handleError(e, 'verify_otp'));
      setVerifying(false);
    }
  };

  // Submit automatically once 6 digits are in (also works with SMS autofill).
  useEffect(() => {
    if (code.length === CODE_LENGTH && submittedFor.current !== code && !verifying) void verify(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const resend = async () => {
    if (!phone) return;
    setResending(true);
    setError(null);
    try {
      await sendOtp(phone);
      setSecondsLeft(RESEND_SECONDS);
      setCode('');
      submittedFor.current = null;
    } catch (e) {
      setError(handleError(e, 'resend_otp'));
    } finally {
      setResending(false);
    }
  };

  if (!phone || !isUzPhone(phone)) return <Redirect href="/auth/phone" />;

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <Screen
      scroll
      padded={false}
      footer={
        <Button
          title={t('auth.verify')}
          onPress={() => void verify(code)}
          loading={verifying}
          size="lg"
          testID="verify-code"
        />
      }
    >
      <AuthLayout>
        <Text style={styles.title} accessibilityRole="header">
          {t('auth.code_title')}
        </Text>
        <Text style={styles.subtitle}>{t('auth.code_sent_to', { phone: formatUzPhone(phone) })}</Text>

        {/* Six round cells; one invisible input on top does the typing (and SMS autofill). */}
        <Pressable style={styles.cells} onPress={() => input.current?.focus()} accessible={false}>
          {Array.from({ length: CODE_LENGTH }, (_, i) => {
            const active = focused && i === Math.min(code.length, CODE_LENGTH - 1);
            return (
              <View key={i} style={[styles.cell, !!code[i] && styles.cellFilled, active && styles.cellActive, !!error && styles.cellError]}>
                <Text style={styles.cellText}>{code[i] ?? ''}</Text>
              </View>
            );
          })}
          <TextInput
            ref={input}
            value={code}
            onChangeText={(text) => {
              setCode(text.replace(/\D/g, '').slice(0, CODE_LENGTH));
              if (error) setError(null);
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            autoFocus
            maxLength={CODE_LENGTH}
            caretHidden
            style={styles.hiddenInput}
            accessibilityLabel={t('auth.code_label')}
            accessibilityHint={error ? tKey(t, error) : undefined}
            testID="code-input"
          />
        </Pressable>
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {tKey(t, error)}
          </Text>
        ) : null}

        {secondsLeft > 0 ? (
          <Text style={styles.timer} accessibilityLabel={t('auth.resend_in', { seconds: secondsLeft })}>
            {mm}:{ss}
          </Text>
        ) : (
          <Button title={t('auth.resend')} variant="ghost" onPress={resend} loading={resending} />
        )}
        <Button title={t('auth.change_number')} variant="ghost" onPress={() => router.back()} />
      </AuthLayout>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: font.xxl, fontFamily: fonts.bold, color: colors.text },
  subtitle: { fontSize: font.md, fontFamily: fonts.regular, color: colors.textMuted, marginTop: -8 },
  cells: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm, marginTop: space.sm },
  cell: {
    flex: 1,
    maxWidth: 52,
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellFilled: { borderColor: colors.primary },
  cellActive: { borderColor: colors.primary, borderWidth: 2.5 },
  cellError: { borderColor: colors.danger },
  cellText: { fontSize: font.xl, fontFamily: fonts.semibold, color: colors.primary },
  hiddenInput: { ...StyleSheet.absoluteFill, opacity: 0.015, color: 'transparent' },
  error: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.danger, textAlign: 'center' },
  timer: { fontSize: font.md, fontFamily: fonts.semibold, color: colors.primary, textAlign: 'center' },
});
