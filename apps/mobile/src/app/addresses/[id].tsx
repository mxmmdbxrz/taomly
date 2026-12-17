import { zodResolver } from '@hookform/resolvers/zod';
import { ADDRESS_LABELS, type AddressForm, type AddressInput, addressSchema } from '@qo/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { type Address, useAddresses, useDeleteAddress, useSaveAddress } from '../../features/addresses/api';
import { addressLabel } from '../../features/addresses/labels';
import { useAuth } from '../../features/auth/AuthProvider';
import { handleError, tKey } from '../../lib/errors';
import { getCurrentLocation } from '../../lib/location';
import { Button } from '../../ui/Button';
import { Screen } from '../../ui/Screen';
import { ErrorState, LoadingState } from '../../ui/StateViews';
import { TextField } from '../../ui/TextField';
import { colors, font, fonts, radius, space, touch } from '../../ui/theme';

export default function AddressRoute() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const addresses = useAddresses(userId);
  const isNew = id === 'new';

  const title = isNew ? t('addresses.new_title') : t('addresses.edit_title');
  const header = <Stack.Screen options={{ title }} />;

  if (isNew) {
    return (
      <>
        {header}
        <AddressFormScreen />
      </>
    );
  }
  if (addresses.isPending) return <LoadingState />;
  const existing = addresses.data?.find((a) => a.id === id);
  if (!existing) return <ErrorState error={addresses.error} onRetry={() => void addresses.refetch()} />;
  return (
    <>
      {header}
      <AddressFormScreen existing={existing} />
    </>
  );
}

function AddressFormScreen({ existing }: { existing?: Address }) {
  const { t } = useTranslation();
  const { userId } = useAuth();
  const save = useSaveAddress(userId);
  const remove = useDeleteAddress(userId);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const { control, handleSubmit, setValue, watch, getValues, formState } = useForm<AddressForm, unknown, AddressInput>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      label: existing?.label ?? 'home',
      address_line: existing?.address_line ?? '',
      apartment: existing?.apartment ?? '',
      entrance: existing?.entrance ?? '',
      floor: existing?.floor ?? '',
      landmark: existing?.landmark ?? '',
      lat: existing?.lat,
      lng: existing?.lng,
      is_default: existing?.is_default ?? false,
    },
  });
  const hasLocation = watch('lat') !== undefined;
  const fieldError = (msg?: string) => (msg ? tKey(t, msg) : undefined);

  const locate = async () => {
    setLocating(true);
    setLocationError(null);
    try {
      const found = await getCurrentLocation();
      setValue('lat', found.lat, { shouldValidate: true });
      setValue('lng', found.lng, { shouldValidate: true });
      if (found.addressGuess && !getValues('address_line')) {
        setValue('address_line', found.addressGuess);
      }
    } catch (e) {
      setLocationError(handleError(e, 'locate'));
    } finally {
      setLocating(false);
    }
  };

  const onSave = handleSubmit(async (values) => {
    setSaveError(null);
    try {
      await save.mutateAsync({ id: existing?.id, values });
      router.back();
    } catch (e) {
      setSaveError(handleError(e, 'save_address'));
    }
  });

  const onDelete = () => {
    if (!existing) return;
    Alert.alert(t('addresses.delete_confirm'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await remove.mutateAsync(existing.id);
            router.back();
          } catch (e) {
            setSaveError(handleError(e, 'delete_address'));
          }
        },
      },
    ]);
  };

  const latError = formState.errors.lat?.message;

  return (
    <Screen
      scroll
      footer={
        <>
          {saveError ? <Text style={styles.error}>{tKey(t, saveError)}</Text> : null}
          <Button title={t('common.save')} onPress={onSave} loading={save.isPending} size="lg" />
          {existing ? (
            <Button title={t('common.delete')} variant="ghost" onPress={onDelete} loading={remove.isPending} />
          ) : null}
        </>
      }
    >
      {/* Where is it? The map pin matters more than the text for finding a home in Uzbek cities. */}
      <View style={styles.locationBox}>
        <Button
          title={locating ? t('addresses.locating') : t('addresses.use_my_location')}
          variant="secondary"
          onPress={locate}
          loading={locating}
        />
        {hasLocation ? <Text style={styles.ok}>✓ {t('addresses.location_set')}</Text> : null}
        {locationError || latError ? (
          <Text style={styles.error}>{tKey(t, locationError ?? latError ?? 'errors.generic')}</Text>
        ) : null}
      </View>

      <Controller
        control={control}
        name="label"
        render={({ field }) => (
          <View style={styles.field}>
            <Text style={styles.label}>{t('addresses.label')}</Text>
            <View style={styles.chips}>
              {ADDRESS_LABELS.map((key) => {
                const selected = field.value === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => field.onChange(key)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={[styles.chip, selected && styles.chipSelected]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{addressLabel(t, key)}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      />

      <Controller
        control={control}
        name="address_line"
        render={({ field, fieldState }) => (
          <TextField
            label={t('addresses.address_line')}
            placeholder={t('addresses.address_line_placeholder')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            maxLength={200}
            error={fieldError(fieldState.error?.message)}
          />
        )}
      />

      <View style={styles.row}>
        {(['apartment', 'entrance', 'floor'] as const).map((name) => (
          <View key={name} style={styles.rowItem}>
            <Controller
              control={control}
              name={name}
              render={({ field, fieldState }) => (
                <TextField
                  label={t(`addresses.${name}`)}
                  value={field.value ?? ''}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  maxLength={name === 'apartment' ? 20 : 10}
                  error={fieldError(fieldState.error?.message)}
                />
              )}
            />
          </View>
        ))}
      </View>

      <Controller
        control={control}
        name="landmark"
        render={({ field, fieldState }) => (
          <TextField
            label={t('addresses.landmark')}
            placeholder={t('addresses.landmark_placeholder')}
            value={field.value ?? ''}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            maxLength={120}
            error={fieldError(fieldState.error?.message)}
          />
        )}
      />

      <Controller
        control={control}
        name="is_default"
        render={({ field }) => (
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>{t('addresses.make_default')}</Text>
            <Switch
              value={field.value}
              onValueChange={field.onChange}
              accessibilityLabel={t('addresses.make_default')}
              trackColor={{ true: colors.primary, false: colors.border }}
            />
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  locationBox: { gap: space.sm },
  ok: { color: colors.success, fontSize: font.sm, fontFamily: fonts.semibold },
  error: { fontFamily: fonts.regular, color: colors.danger, fontSize: font.sm },
  field: { gap: space.xs },
  label: { fontSize: font.sm, fontFamily: fonts.semibold, color: colors.text },
  chips: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  chip: {
    minHeight: touch.min,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  chipText: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text },
  chipTextSelected: { color: colors.primary, fontFamily: fonts.semibold },
  row: { flexDirection: 'row', gap: space.sm },
  rowItem: { flex: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: touch.min },
  switchLabel: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text },
});
