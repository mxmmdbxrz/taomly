import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, StyleSheet, Switch, Text, View } from 'react-native';

import {
  useCookApplication,
  useCookPhone,
  useDocumentUrls,
  useReviewCook,
  useSetVerified,
} from '../../../features/admin/api';
import { handleError, tKey } from '../../../lib/errors';
import { publicImageUrl } from '../../../lib/images';
import { Button } from '../../../ui/Button';
import { PhotoGrid } from '../../../ui/PhotoGrid';
import { Screen } from '../../../ui/Screen';
import { Section } from '../../../ui/Section';
import { ErrorState, LoadingState } from '../../../ui/StateViews';
import { TextField } from '../../../ui/TextField';
import { colors, font, fonts, radius, space } from '../../../ui/theme';

export default function AdminCookScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const cook = useCookApplication(id);
  const phone = useCookPhone(id);
  const docs = useDocumentUrls(cook.data?.cook_documents);
  const review = useReviewCook(id);
  const setVerified = useSetVerified(id);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (cook.isPending) return <LoadingState />;
  if (!cook.data) return <ErrorState error={cook.error} onRetry={() => void cook.refetch()} />;
  const c = cook.data;

  const decide = async (approve: boolean) => {
    setError(null);
    try {
      await review.mutateAsync({ approve, reason: approve ? undefined : reason });
      Alert.alert('', approve ? t('admin.approved_done') : t('admin.rejected_done'));
    } catch (e) {
      setError(handleError(e, 'admin_review'));
    }
  };

  return (
    <Screen scroll>
      <Text style={styles.title}>{c.display_name}</Text>
      <Text style={styles.meta}>
        {c.profiles?.full_name} · {t(`admin.${c.status}` as 'admin.pending')}
      </Text>
      {c.bio ? <Text style={styles.body}>{c.bio}</Text> : null}
      {phone.data ? (
        <Button title={`${t('admin.call')}: ${phone.data}`} variant="secondary" onPress={() => void Linking.openURL(`tel:${phone.data}`)} />
      ) : null}

      <Section title={t('admin.address')}>
        <Text style={styles.body}>
          {[c.cook_private?.address_line, c.cook_private?.apartment, c.cook_private?.landmark].filter(Boolean).join(' · ')}
        </Text>
      </Section>

      <Section title={t('shop.photos')}>
        {c.cook_photos.length ? (
          <PhotoGrid
            photos={c.cook_photos.map((p) => ({ key: p.id, uri: publicImageUrl('cook-photos', p.storage_path) }))}
            addLabel=""
          />
        ) : (
          <Text style={styles.meta}>{t('admin.no_photos')}</Text>
        )}
      </Section>

      <Section title={t('admin.document')}>
        {(docs.data ?? []).map((d) => (
          <Image key={d.id} source={{ uri: d.url }} style={styles.doc} contentFit="contain" />
        ))}
        {c.cook_documents.length === 0 ? <Text style={styles.meta}>{t('admin.no_document')}</Text> : null}
      </Section>

      {c.status === 'approved' ? (
        <View style={styles.row}>
          <Text style={styles.body}>{t('admin.verified')}</Text>
          <Switch
            value={c.is_verified}
            onValueChange={(v) => setVerified.mutate(v, { onError: (e) => setError(handleError(e, 'admin_verify')) })}
            trackColor={{ true: colors.primary, false: colors.border }}
          />
        </View>
      ) : null}

      {error ? <Text style={styles.error}>{tKey(t, error)}</Text> : null}
      {c.status !== 'approved' ? (
        <Button title={t('admin.approve')} size="lg" onPress={() => void decide(true)} loading={review.isPending} />
      ) : null}
      {c.status !== 'rejected' ? (
        <>
          <TextField
            label={t('admin.reject_reason')}
            placeholder={t('admin.reject_reason_placeholder')}
            value={reason}
            onChangeText={setReason}
            maxLength={300}
          />
          <Button title={t('admin.reject')} variant="danger" onPress={() => void decide(false)} disabled={!reason.trim()} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: font.xxl, fontFamily: fonts.bold, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  body: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text },
  doc: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md, backgroundColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  error: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.danger },
});
