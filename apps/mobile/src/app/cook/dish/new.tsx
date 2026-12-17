import Ionicons from '@expo/vector-icons/Ionicons';
import { type Allergen, ALLERGENS, dishSchema, formatSom, parseSomInput, PRICE_PRESETS } from '@qo/shared';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../../../features/auth/AuthProvider';
import { useMyCook } from '../../../features/cook/api';
import { useCreateDish } from '../../../features/dishes/api';
import { type BatchChoice, BatchFields, defaultBatchChoice, toNewBatch } from '../../../features/dishes/BatchFields';
import { useCategories, useLocalizedName } from '../../../features/reference/api';
import { handleError, tKey } from '../../../lib/errors';
import { currentLocale } from '../../../lib/i18n';
import { choosePhoto } from '../../../lib/images';
import { Button } from '../../../ui/Button';
import { Chip, ChipRow } from '../../../ui/Chip';
import { Screen } from '../../../ui/Screen';
import { Section } from '../../../ui/Section';
import { TextField } from '../../../ui/TextField';
import { colors, font, fonts, radius, space } from '../../../ui/theme';

/**
 * Photo-first, tap-first: a cook can publish a dish with one photo and ~8 taps.
 * Typing is only needed for the name (pre-filled from the category) and a
 * custom price.
 */
export default function NewDishScreen() {
  const { t } = useTranslation();
  const { userId } = useAuth();
  const cook = useMyCook(userId).data;
  const categories = useCategories();
  const categoryName = useLocalizedName();
  const createDish = useCreateDish(userId);
  const approved = cook?.status === 'approved';

  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [price, setPrice] = useState<number | null>(null);
  const [customPrice, setCustomPrice] = useState<string | null>(null); // null = using a chip
  const [portionLabel, setPortionLabel] = useState('');
  const [allergens, setAllergens] = useState<Allergen[]>([]);
  const [allergensConfirmed, setAllergensConfirmed] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [description, setDescription] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [batch, setBatch] = useState<BatchChoice>(() =>
    defaultBatchChoice(cook ?? { offers_pickup: true, offers_delivery: false }),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const err = (key: string) => (errors[key] ? tKey(t, errors[key]) : undefined);

  const pickPhoto = async () => {
    try {
      const uri = await choosePhoto(t, [4, 3]);
      if (uri) {
        setPhotoUri(uri);
        setErrors((e) => ({ ...e, photo: '' }));
      }
    } catch (e) {
      setSaveError(handleError(e, 'dish_photo'));
    }
  };

  const chooseCategory = (id: number) => {
    setCategoryId(id);
    // Pre-fill the name with the category ("Manti") unless the cook already typed one.
    const cat = categories.data?.find((c) => c.id === id);
    if (cat && (!nameTouched || !name.trim())) {
      setName(categoryName(cat));
      setNameTouched(false);
    }
  };

  const toggleAllergen = (a: Allergen) => {
    setAllergensConfirmed(true);
    setAllergens((list) => (list.includes(a) ? list.filter((x) => x !== a) : [...list, a]));
  };

  const save = async () => {
    setSaveError(null);
    const finalPrice = customPrice !== null ? parseSomInput(customPrice) : price;
    const parsed = dishSchema.safeParse({
      category_id: categoryId ?? undefined,
      name,
      description,
      ingredients,
      portion_label: portionLabel,
      price: finalPrice ?? undefined,
      allergens,
      allergens_confirmed: allergensConfirmed || undefined,
    });

    const found: Record<string, string> = {};
    if (!photoUri) found.photo = 'errors.photo_required';
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);
        found[key] ??= issue.message;
      }
    }
    const newBatch = approved ? toNewBatch(batch) : null;
    if (approved && !newBatch) found.batch = 'errors.batch_time_past';
    setErrors(found);
    if (Object.keys(found).length > 0 || !parsed.success || !photoUri) return;

    try {
      await createDish.mutateAsync({ form: parsed.data, photoUri, batch: newBatch });
      Alert.alert('', approved ? t('dish.saved_on_sale') : t('dish.saved'));
      router.back();
    } catch (e) {
      setSaveError(handleError(e, 'create_dish'));
    }
  };

  return (
    <Screen
      scroll
      footer={
        <>
          {saveError ? <Text style={styles.error}>{tKey(t, saveError)}</Text> : null}
          {Object.values(errors).some(Boolean) ? <Text style={styles.error}>{t('errors.required')}</Text> : null}
          <Button
            title={approved ? t('dish.save_and_sell') : t('dish.save_only')}
            size="lg"
            onPress={save}
            loading={createDish.isPending}
          />
        </>
      }
    >
      {/* 1. Photo first: it's what sells. */}
      <Section title={t('dish.photo')} hint={t('dish.photo_hint')} error={err('photo')}>
        <Pressable
          onPress={pickPhoto}
          style={styles.photoBox}
          accessibilityRole="button"
          accessibilityLabel={t('onboarding.add_photo')}
        >
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.photo} contentFit="cover" />
          ) : (
            <View style={styles.photoEmpty}>
              <Ionicons name="camera" size={48} color={colors.primary} />
              <Text style={styles.photoText}>{t('onboarding.add_photo')}</Text>
            </View>
          )}
        </Pressable>
      </Section>

      {/* 2. What is it? */}
      <Section title={t('dish.category')} error={err('category_id')}>
        <ChipRow>
          {(categories.data ?? []).map((c) => (
            <Chip key={c.id} label={categoryName(c)} selected={categoryId === c.id} onPress={() => chooseCategory(c.id)} />
          ))}
        </ChipRow>
      </Section>
      <TextField
        label={t('dish.name')}
        value={name}
        onChangeText={(v) => {
          setName(v);
          setNameTouched(true);
        }}
        maxLength={80}
        error={err('name')}
      />

      {/* 3. Price: chips, or type another. */}
      <Section title={t('dish.price')} error={err('price')}>
        <ChipRow>
          {PRICE_PRESETS.map((p) => (
            <Chip
              key={p}
              label={formatSom(p, currentLocale())}
              selected={customPrice === null && price === p}
              onPress={() => {
                setPrice(p);
                setCustomPrice(null);
              }}
            />
          ))}
          <Chip label={t('dish.price_other')} selected={customPrice !== null} onPress={() => setCustomPrice('')} />
        </ChipRow>
        {customPrice !== null ? (
          <TextField
            label={t('dish.price_other')}
            value={customPrice}
            onChangeText={setCustomPrice}
            keyboardType="number-pad"
            autoFocus
            maxLength={9}
          />
        ) : null}
      </Section>
      <TextField
        label={`${t('dish.portion_label')} (${t('common.optional')})`}
        placeholder={t('dish.portion_label_placeholder')}
        value={portionLabel}
        onChangeText={setPortionLabel}
        maxLength={30}
      />

      {/* 4. Allergens: required choice (safety). */}
      <Section title={t('dish.allergens')} hint={t('dish.allergens_hint')} error={err('allergens_confirmed')}>
        <ChipRow>
          <Chip
            kind="checkbox"
            label={t('dish.no_allergens')}
            selected={allergensConfirmed && allergens.length === 0}
            onPress={() => {
              setAllergens([]);
              setAllergensConfirmed(true);
            }}
          />
          {ALLERGENS.map((a) => (
            <Chip
              key={a}
              kind="checkbox"
              label={t(`allergen.${a}`)}
              selected={allergens.includes(a)}
              onPress={() => toggleAllergen(a)}
            />
          ))}
        </ChipRow>
      </Section>

      {/* 5. When and how many (only once approved). */}
      {approved && cook ? (
        <>
          <BatchFields
            value={batch}
            onChange={setBatch}
            cookOffersPickup={cook.offers_pickup}
            cookOffersDelivery={cook.offers_delivery}
          />
          {err('batch') ? <Text style={styles.error}>{err('batch')}</Text> : null}
        </>
      ) : (
        <Text style={styles.note}>{t('menu.pending_note')}</Text>
      )}

      {/* 6. Optional extras, folded away. */}
      <Button
        title={`${showMore ? '−' : '+'} ${t('dish.more_details')}`}
        variant="ghost"
        onPress={() => setShowMore((s) => !s)}
      />
      {showMore ? (
        <>
          <TextField
            label={t('dish.description')}
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={1000}
            error={err('description')}
          />
          <TextField
            label={t('dish.ingredients')}
            value={ingredients}
            onChangeText={setIngredients}
            multiline
            maxLength={500}
            error={err('ingredients')}
          />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  photoBox: { borderRadius: radius.lg, overflow: 'hidden' },
  photo: { width: '100%', aspectRatio: 4 / 3 },
  photoEmpty: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: colors.primarySoft,
    borderWidth: 2,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  photoText: { fontSize: font.lg, color: colors.primary, fontFamily: fonts.bold },
  error: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.danger },
  note: { fontFamily: fonts.regular, fontSize: font.md, color: colors.textMuted },
});
