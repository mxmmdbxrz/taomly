import { DELIVERY_FEE_PRESETS, DELIVERY_RADIUS_KM, formatSom } from '@qo/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { useAuth } from '../../../features/auth/AuthProvider';
import {
  type CookSettings,
  useAddCookPhoto,
  useMyCook,
  useRemoveCookPhoto,
  useUpdateCook,
} from '../../../features/cook/api';
import { handleError, tKey } from '../../../lib/errors';
import { currentLocale } from '../../../lib/i18n';
import { choosePhoto, publicImageUrl } from '../../../lib/images';
import { Button } from '../../../ui/Button';
import { Chip, ChipRow } from '../../../ui/Chip';
import { PhotoGrid } from '../../../ui/PhotoGrid';
import { Section } from '../../../ui/Section';
import { LoadingState } from '../../../ui/StateViews';
import { TextField } from '../../../ui/TextField';
import { colors, font, fonts, radius, space, touch } from '../../../ui/theme';

function SwitchRow({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.switchRow}>
      <View style={styles.switchText}>
        <Text style={styles.switchLabel}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: colors.primary, false: colors.border }}
      />
    </View>
  );
}

export default function CookShopScreen() {
  const { t } = useTranslation();
  const { userId } = useAuth();
  const cook = useMyCook(userId).data;
  const update = useUpdateCook(userId);
  const addPhoto = useAddCookPhoto(userId, cook?.cook_photos.length ?? 0);
  const removePhoto = useRemoveCookPhoto(userId);
  const [displayName, setDisplayName] = useState(cook?.display_name ?? '');
  const [bio, setBio] = useState(cook?.bio ?? '');

  if (!cook) return <LoadingState />;

  const showError = (e: unknown, context: string) => Alert.alert('', tKey(t, handleError(e, context)));
  const save = (changes: CookSettings) => update.mutate(changes, { onError: (e) => showError(e, 'update_shop') });

  const statusText =
    cook.status === 'approved'
      ? `${t('onboarding.verified')}${cook.is_verified ? ' ✓' : ''}`
      : cook.status === 'rejected'
        ? t('onboarding.rejected_title')
        : t('onboarding.pending_title');

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{cook.display_name}</Text>
        <Text style={styles.hint}>
          {t('shop.status')}: {statusText}
        </Text>
      </View>

      <View style={styles.card}>
        <SwitchRow
          label={t('shop.vacation')}
          hint={t('shop.vacation_hint')}
          value={cook.is_on_vacation}
          onChange={(v) => save({ is_on_vacation: v })}
        />
      </View>

      <View style={styles.card}>
        <SwitchRow
          label={t('onboarding.pickup')}
          hint={t('onboarding.pickup_hint')}
          value={cook.offers_pickup}
          onChange={(v) => (v || cook.offers_delivery ? save({ offers_pickup: v }) : showError(new Error('errors.no_fulfillment'), 'shop'))}
        />
        <SwitchRow
          label={t('onboarding.delivery')}
          hint={t('onboarding.delivery_hint')}
          value={cook.offers_delivery}
          onChange={(v) => (v || cook.offers_pickup ? save({ offers_delivery: v }) : showError(new Error('errors.no_fulfillment'), 'shop'))}
        />
        {cook.offers_delivery ? (
          <>
            <Section title={t('onboarding.delivery_fee')}>
              <ChipRow>
                {DELIVERY_FEE_PRESETS.map((fee) => (
                  <Chip
                    key={fee}
                    label={fee === 0 ? t('onboarding.free') : formatSom(fee, currentLocale())}
                    selected={cook.delivery_fee === fee}
                    onPress={() => save({ delivery_fee: fee })}
                  />
                ))}
              </ChipRow>
            </Section>
            <Section title={t('shop.delivery_radius')}>
              <ChipRow>
                {DELIVERY_RADIUS_KM.map((km) => (
                  <Chip
                    key={km}
                    label={t('shop.km', { km })}
                    selected={cook.delivery_radius_m === km * 1000}
                    onPress={() => save({ delivery_radius_m: km * 1000 })}
                  />
                ))}
              </ChipRow>
            </Section>
          </>
        ) : null}
      </View>

      <View style={styles.card}>
        <Section title={t('shop.edit_info')}>
          <TextField label={t('onboarding.kitchen_name')} value={displayName} onChangeText={setDisplayName} maxLength={60} />
          <TextField label={t('onboarding.bio')} value={bio} onChangeText={setBio} multiline maxLength={500} />
          <Button
            title={t('common.save')}
            variant="secondary"
            onPress={() =>
              update.mutate(
                { display_name: displayName.trim(), bio: bio.trim() || null },
                {
                  onSuccess: () => Alert.alert('', t('shop.saved')),
                  onError: (e) => showError(e, 'update_shop_info'),
                },
              )
            }
            loading={update.isPending}
            disabled={displayName.trim().length < 2}
          />
        </Section>
      </View>

      <View style={styles.card}>
        <Section title={t('shop.photos')}>
          <PhotoGrid
            photos={cook.cook_photos.map((p) => ({ key: p.id, uri: publicImageUrl('cook-photos', p.storage_path) }))}
            onAdd={async () => {
              try {
                const uri = await choosePhoto(t, [4, 3]);
                if (uri) await addPhoto.mutateAsync(uri);
              } catch (e) {
                showError(e, 'shop_add_photo');
              }
            }}
            adding={addPhoto.isPending}
            onRemove={
              cook.cook_photos.length > 1
                ? (id) => {
                    const photo = cook.cook_photos.find((p) => p.id === id);
                    if (photo) removePhoto.mutate(photo, { onError: (e) => showError(e, 'shop_remove_photo') });
                  }
                : undefined
            }
            addLabel={t('onboarding.add_photo')}
            removeLabel={t('common.delete')}
          />
        </Section>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: space.lg,
    gap: space.md,
  },
  cardTitle: { fontSize: font.xl, fontFamily: fonts.bold, color: colors.text },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: touch.big },
  switchText: { flex: 1, gap: 2 },
  switchLabel: { fontSize: font.lg, fontFamily: fonts.semibold, color: colors.text },
  hint: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
});
