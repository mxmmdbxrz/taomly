import { READY_TIME_PRESETS, scheduleEntrySchema } from '@qo/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { useAuth } from '../../../features/auth/AuthProvider';
import { useMyDishes } from '../../../features/dishes/api';
import { useAddScheduleEntry } from '../../../features/schedule/api';
import { handleError, tKey } from '../../../lib/errors';
import { Button } from '../../../ui/Button';
import { Chip, ChipRow } from '../../../ui/Chip';
import { Screen } from '../../../ui/Screen';
import { Section } from '../../../ui/Section';
import { EmptyState, LoadingState } from '../../../ui/StateViews';
import { Stepper } from '../../../ui/Stepper';
import { colors, font, fonts } from '../../../ui/theme';

const CUTOFF_CHOICES = [2, 6, 12, 24] as const;

/** "Every Friday: plov, 30 portions, ready 12:00, orders close 12 h before." */
export default function NewScheduleEntryScreen() {
  const { t } = useTranslation();
  const { userId } = useAuth();
  const dishes = useMyDishes(userId);
  const add = useAddScheduleEntry(userId);

  const [dishId, setDishId] = useState<string | null>(null);
  const [weekday, setWeekday] = useState(5); // Friday: the classic plov day
  const [readyTime, setReadyTime] = useState('12:00');
  const [cutoff, setCutoff] = useState(12);
  const [portions, setPortions] = useState(20);
  const [error, setError] = useState<string | null>(null);

  if (dishes.isPending) return <LoadingState />;
  if ((dishes.data ?? []).length === 0) return <EmptyState title={t('schedule.no_dishes')} />;

  const save = async () => {
    const parsed = scheduleEntrySchema.safeParse({
      dish_id: dishId ?? '',
      weekday,
      ready_time: readyTime,
      cutoff_hours: cutoff,
      portions,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'errors.required');
      return;
    }
    setError(null);
    try {
      await add.mutateAsync(parsed.data);
      router.back();
    } catch (e) {
      setError(handleError(e, 'add_schedule'));
    }
  };

  return (
    <Screen
      scroll
      footer={
        <>
          {error ? <Text style={styles.error}>{tKey(t, error)}</Text> : null}
          <Button title={t('common.save')} size="lg" onPress={save} loading={add.isPending} />
        </>
      }
    >
      <Section title={t('schedule.dish')}>
        <ChipRow>
          {(dishes.data ?? []).map((d) => (
            <Chip key={d.id} label={d.name} selected={dishId === d.id} onPress={() => setDishId(d.id)} />
          ))}
        </ChipRow>
      </Section>
      <Section title={t('schedule.weekday')}>
        <ChipRow>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <Chip key={d} label={tKey(t, `weekday.${d}`)} selected={weekday === d} onPress={() => setWeekday(d)} />
          ))}
        </ChipRow>
      </Section>
      <Section title={t('schedule.ready_time')}>
        <ChipRow>
          {READY_TIME_PRESETS.map((c) => (
            <Chip key={c} label={c} selected={readyTime === c} onPress={() => setReadyTime(c)} />
          ))}
        </ChipRow>
      </Section>
      <Section title={t('schedule.cutoff')}>
        <ChipRow>
          {CUTOFF_CHOICES.map((h) => (
            <Chip key={h} label={t('schedule.cutoff_value', { hours: h })} selected={cutoff === h} onPress={() => setCutoff(h)} />
          ))}
        </ChipRow>
      </Section>
      <Section title={t('schedule.portions')}>
        <Stepper
          value={portions}
          onChange={setPortions}
          min={1}
          max={500}
          decreaseLabel={t('menu.remove_portion')}
          increaseLabel={t('menu.add_portion')}
        />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  error: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.danger },
});
