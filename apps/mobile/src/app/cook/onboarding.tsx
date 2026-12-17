import { type CookApplicationForm, cookApplicationSchema, DELIVERY_FEE_PRESETS, formatSom } from '@qo/shared';
import { type Href, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { useAuth } from '../../features/auth/AuthProvider';
import {
  type MyCook,
  useAddCookPhoto,
  useMyCook,
  useRemoveCookPhoto,
  useSubmitApplication,
  useUploadDocument,
} from '../../features/cook/api';
import { useDistricts, useLocalizedName } from '../../features/reference/api';
import { handleError, tKey } from '../../lib/errors';
import { currentLocale } from '../../lib/i18n';
import { choosePhoto, publicImageUrl } from '../../lib/images';
import { getCurrentLocation } from '../../lib/location';
import { Banner } from '../../ui/Banner';
import { Button } from '../../ui/Button';
import { Chip, ChipRow } from '../../ui/Chip';
import { PhotoGrid } from '../../ui/PhotoGrid';
import { Screen } from '../../ui/Screen';
import { Section } from '../../ui/Section';
import { TextField } from '../../ui/TextField';
import { colors, font, fonts } from '../../ui/theme';

type Step = 'intro' | 'info' | 'address' | 'options' | 'photos' | 'document';
const NUMBERED: Step[] = ['info', 'address', 'options', 'photos', 'document'];

/** Where to (re)start: new cooks at the intro, half-finished ones where they stopped. */
function firstStep(cook: MyCook | null | undefined, resubmit: boolean): Step {
  if (!cook || resubmit) return cook ? 'info' : 'intro';
  if (cook.cook_photos.length === 0) return 'photos';
  if (cook.cook_documents.length === 0) return 'document';
  return 'info';
}

function initialForm(cook: MyCook | null | undefined): CookApplicationForm {
  return {
    display_name: cook?.display_name ?? '',
    bio: cook?.bio ?? '',
    district_id: cook?.district_id ?? (undefined as unknown as number),
    address_line: cook?.cook_private?.address_line ?? '',
    apartment: cook?.cook_private?.apartment ?? '',
    landmark: cook?.cook_private?.landmark ?? '',
    lat: cook?.cook_private?.lat ?? (undefined as unknown as number),
    lng: cook?.cook_private?.lng ?? (undefined as unknown as number),
    offers_pickup: cook?.offers_pickup ?? true,
    offers_delivery: cook?.offers_delivery ?? false,
    delivery_fee: cook?.delivery_fee ?? 0,
  };
}

/** Which fields each step is responsible for (to validate one screen at a time). */
const STEP_FIELDS: Partial<Record<Step, (keyof CookApplicationForm)[]>> = {
  info: ['display_name', 'bio', 'district_id'],
  address: ['address_line', 'apartment', 'landmark', 'lat', 'lng'],
  options: ['offers_pickup', 'offers_delivery', 'delivery_fee'],
};

export default function CookOnboarding() {
  const { t } = useTranslation();
  const { resubmit } = useLocalSearchParams<{ resubmit?: string }>();
  const { userId } = useAuth();
  const cookQuery = useMyCook(userId);
  const cook = cookQuery.data;
  const districts = useDistricts();
  const districtName = useLocalizedName();

  const [step, setStep] = useState<Step>(() => firstStep(cook, resubmit === '1'));
  const [form, setForm] = useState<CookApplicationForm>(() => initialForm(cook));
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [docKind, setDocKind] = useState<'passport' | 'id_card'>('id_card');

  const submit = useSubmitApplication(userId);
  const addPhoto = useAddCookPhoto(userId, cook?.cook_photos.length ?? 0);
  const removePhoto = useRemoveCookPhoto(userId);
  const uploadDoc = useUploadDocument(userId);

  const set = <K extends keyof CookApplicationForm>(key: K, value: CookApplicationForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const err = (key: string) => (errors[key] ? tKey(t, errors[key]!) : undefined);

  /** Validates only this step's fields; returns true if it can move on. */
  const validateStep = (s: Step): boolean => {
    const fields = STEP_FIELDS[s];
    if (!fields) return true;
    const result = cookApplicationSchema.safeParse(form);
    if (result.success) return true;
    const found: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = String(issue.path[0]);
      if (fields.includes(key as keyof CookApplicationForm) && !found[key]) found[key] = issue.message;
    }
    setErrors(found);
    return Object.keys(found).length === 0;
  };

  const next = (to: Step) => {
    if (validateStep(step)) setStep(to);
  };

  const locate = async () => {
    setLocating(true);
    setActionError(null);
    try {
      const found = await getCurrentLocation();
      setForm((f) => ({
        ...f,
        lat: found.lat,
        lng: found.lng,
        address_line: f.address_line || found.addressGuess || '',
      }));
      setErrors((e) => ({ ...e, lat: undefined, lng: undefined }));
    } catch (e) {
      setActionError(handleError(e, 'cook_locate'));
    } finally {
      setLocating(false);
    }
  };

  const sendApplication = async () => {
    if (!validateStep('options')) return;
    const parsed = cookApplicationSchema.parse(form);
    setActionError(null);
    try {
      await submit.mutateAsync(parsed);
      setStep('photos');
    } catch (e) {
      setActionError(handleError(e, 'cook_submit'));
    }
  };

  const onAddPhoto = async () => {
    setActionError(null);
    try {
      const uri = await choosePhoto(t, [4, 3]);
      if (uri) await addPhoto.mutateAsync(uri);
    } catch (e) {
      setActionError(handleError(e, 'cook_add_photo'));
    }
  };

  const onUploadDoc = async () => {
    setActionError(null);
    try {
      const uri = await choosePhoto(t);
      if (uri) await uploadDoc.mutateAsync({ kind: docKind, localUri: uri });
    } catch (e) {
      setActionError(handleError(e, 'cook_upload_doc'));
    }
  };

  const stepNumber = NUMBERED.indexOf(step) + 1;
  const header =
    stepNumber > 0 ? (
      <Text style={styles.stepOf}>{t('onboarding.step_of', { step: stepNumber, total: NUMBERED.length })}</Text>
    ) : null;
  const errorText = actionError ? <Text style={styles.error}>{tKey(t, actionError)}</Text> : null;

  // ── step screens ──

  if (step === 'intro') {
    return (
      <Screen scroll footer={<Button title={t('onboarding.start')} size="lg" onPress={() => setStep('info')} />}>
        <Text style={styles.title} accessibilityRole="header">
          {t('onboarding.intro_title')}
        </Text>
        <Text style={styles.body}>{t('onboarding.intro_body')}</Text>
      </Screen>
    );
  }

  if (step === 'info') {
    return (
      <Screen scroll footer={<Button title={t('onboarding.next')} size="lg" onPress={() => next('address')} />}>
        {header}
        <TextField
          label={t('onboarding.kitchen_name')}
          placeholder={t('onboarding.kitchen_name_placeholder')}
          hint={t('onboarding.kitchen_name_hint')}
          value={form.display_name}
          onChangeText={(v) => set('display_name', v)}
          maxLength={60}
          error={err('display_name')}
        />
        <Section title={t('onboarding.district')} error={err('district_id')}>
          <ChipRow>
            {(districts.data ?? []).map((d) => (
              <Chip
                key={d.id}
                label={districtName(d)}
                selected={form.district_id === d.id}
                onPress={() => set('district_id', d.id)}
              />
            ))}
          </ChipRow>
        </Section>
        <TextField
          label={`${t('onboarding.bio')} (${t('common.optional')})`}
          placeholder={t('onboarding.bio_placeholder')}
          value={form.bio}
          onChangeText={(v) => set('bio', v)}
          multiline
          maxLength={500}
          error={err('bio')}
        />
      </Screen>
    );
  }

  if (step === 'address') {
    const hasPoint = typeof form.lat === 'number';
    return (
      <Screen
        scroll
        footer={
          <>
            {errorText}
            <Button title={t('onboarding.next')} size="lg" onPress={() => next('options')} />
          </>
        }
      >
        {header}
        <Text style={styles.title} accessibilityRole="header">
          {t('onboarding.address_title')}
        </Text>
        <Banner tone="info" title={t('onboarding.address_privacy')} />
        <Button
          title={locating ? t('addresses.locating') : t('addresses.use_my_location')}
          variant="secondary"
          size="lg"
          onPress={locate}
          loading={locating}
        />
        {hasPoint ? <Text style={styles.ok}>✓ {t('addresses.location_set')}</Text> : null}
        {err('lat') ? <Text style={styles.error}>{err('lat')}</Text> : null}
        <TextField
          label={t('addresses.address_line')}
          placeholder={t('addresses.address_line_placeholder')}
          value={form.address_line}
          onChangeText={(v) => set('address_line', v)}
          maxLength={200}
          error={err('address_line')}
        />
        <TextField
          label={`${t('addresses.apartment')} (${t('common.optional')})`}
          value={form.apartment}
          onChangeText={(v) => set('apartment', v)}
          maxLength={20}
        />
        <TextField
          label={`${t('addresses.landmark')} (${t('common.optional')})`}
          placeholder={t('addresses.landmark_placeholder')}
          value={form.landmark}
          onChangeText={(v) => set('landmark', v)}
          maxLength={120}
        />
      </Screen>
    );
  }

  if (step === 'options') {
    return (
      <Screen
        scroll
        footer={
          <>
            {errorText}
            <Button title={t('onboarding.submit')} size="lg" onPress={sendApplication} loading={submit.isPending} />
          </>
        }
      >
        {header}
        <Text style={styles.title} accessibilityRole="header">
          {t('onboarding.options_title')}
        </Text>
        <Section title={t('onboarding.pickup')} hint={t('onboarding.pickup_hint')} error={err('offers_pickup')}>
          <ChipRow>
            <Chip size="lg" label={t('common.yes')} selected={form.offers_pickup} onPress={() => set('offers_pickup', true)} />
            <Chip size="lg" label={t('common.no')} selected={!form.offers_pickup} onPress={() => set('offers_pickup', false)} />
          </ChipRow>
        </Section>
        <Section title={t('onboarding.delivery')} hint={t('onboarding.delivery_hint')}>
          <ChipRow>
            <Chip size="lg" label={t('common.yes')} selected={form.offers_delivery} onPress={() => set('offers_delivery', true)} />
            <Chip size="lg" label={t('common.no')} selected={!form.offers_delivery} onPress={() => set('offers_delivery', false)} />
          </ChipRow>
        </Section>
        {form.offers_delivery ? (
          <Section title={t('onboarding.delivery_fee')}>
            <ChipRow>
              {DELIVERY_FEE_PRESETS.map((fee) => (
                <Chip
                  key={fee}
                  label={fee === 0 ? t('onboarding.free') : formatSom(fee, currentLocale())}
                  selected={form.delivery_fee === fee}
                  onPress={() => set('delivery_fee', fee)}
                />
              ))}
            </ChipRow>
          </Section>
        ) : null}
      </Screen>
    );
  }

  if (step === 'photos') {
    const photos = cook?.cook_photos ?? [];
    return (
      <Screen
        scroll
        footer={
          <>
            {errorText}
            <Button
              title={t('onboarding.next')}
              size="lg"
              disabled={photos.length === 0}
              onPress={() => setStep('document')}
            />
          </>
        }
      >
        {header}
        <Text style={styles.title} accessibilityRole="header">
          {t('onboarding.photos_title')}
        </Text>
        <Text style={styles.body}>{t('onboarding.photos_body')}</Text>
        <PhotoGrid
          photos={photos.map((p) => ({ key: p.id, uri: publicImageUrl('cook-photos', p.storage_path) }))}
          onAdd={onAddPhoto}
          adding={addPhoto.isPending}
          onRemove={(id) => {
            const photo = photos.find((p) => p.id === id);
            if (photo) removePhoto.mutate(photo);
          }}
          addLabel={t('onboarding.add_photo')}
          removeLabel={t('common.delete')}
        />
      </Screen>
    );
  }

  // step === 'document'
  const hasDoc = (cook?.cook_documents.length ?? 0) > 0;
  return (
    <Screen
      scroll
      footer={
        <>
          {errorText}
          <Button
            title={t('onboarding.finish')}
            size="lg"
            disabled={!hasDoc}
            onPress={() => router.replace('/cook' as Href)}
          />
        </>
      }
    >
      {header}
      <Text style={styles.title} accessibilityRole="header">
        {t('onboarding.id_title')}
      </Text>
      <Text style={styles.body}>{t('onboarding.id_body')}</Text>
      <ChipRow>
        <Chip size="lg" label={t('onboarding.id_card')} selected={docKind === 'id_card'} onPress={() => setDocKind('id_card')} />
        <Chip size="lg" label={t('onboarding.id_passport')} selected={docKind === 'passport'} onPress={() => setDocKind('passport')} />
      </ChipRow>
      <Button
        title={t('onboarding.take_photo')}
        variant="secondary"
        size="lg"
        onPress={onUploadDoc}
        loading={uploadDoc.isPending}
      />
      {hasDoc ? <Text style={styles.ok}>{t('onboarding.id_uploaded')}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stepOf: { fontSize: font.sm, fontFamily: fonts.semibold, color: colors.primary },
  title: { fontSize: font.xxl, fontFamily: fonts.bold, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: font.md, color: colors.textMuted, lineHeight: 22 },
  ok: { fontSize: font.md, color: colors.success, fontFamily: fonts.semibold },
  error: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.danger },
});
