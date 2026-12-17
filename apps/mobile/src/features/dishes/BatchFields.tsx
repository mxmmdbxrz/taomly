import { planBatchTimes, READY_TIME_PRESETS, toTashkent } from '@qo/shared';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { tKey } from '../../lib/errors';
import { formatWhen } from '../../lib/format';
import { Chip, ChipRow } from '../../ui/Chip';
import { Section } from '../../ui/Section';
import { Stepper } from '../../ui/Stepper';
import { colors, font, fonts } from '../../ui/theme';
import type { NewBatch } from './api';

/** What the cook picks with taps; turned into exact times by planBatchTimes(). */
export interface BatchChoice {
  portions: number;
  dayOffset: number; // 0 = today ... 6
  readyClock: string; // "13:00"
  offersPickup: boolean;
  offersDelivery: boolean;
}

/** Sensible starting point: 10 portions, the next preset time at least an hour away. */
export function defaultBatchChoice(cook: { offers_pickup: boolean; offers_delivery: boolean }, now = new Date()): BatchChoice {
  const nowParts = toTashkent(now);
  const minutesNow = nowParts.hour * 60 + nowParts.minute;
  const todayClock = READY_TIME_PRESETS.find((c) => {
    const [h, m] = c.split(':').map(Number);
    return h! * 60 + m! >= minutesNow + 60;
  });
  return {
    portions: 10,
    dayOffset: todayClock ? 0 : 1,
    readyClock: todayClock ?? '12:00',
    offersPickup: cook.offers_pickup,
    offersDelivery: cook.offers_delivery,
  };
}

export function toNewBatch(choice: BatchChoice, now = new Date()): NewBatch | null {
  const times = planBatchTimes(now, choice.dayOffset, choice.readyClock);
  if (!times) return null;
  return {
    portions: choice.portions,
    readyAt: times.readyAt,
    orderDeadline: times.orderDeadline,
    offersPickup: choice.offersPickup,
    offersDelivery: choice.offersDelivery,
  };
}

interface Props {
  value: BatchChoice;
  onChange: (next: BatchChoice) => void;
  cookOffersPickup: boolean;
  cookOffersDelivery: boolean;
}

export function BatchFields({ value, onChange, cookOffersPickup, cookOffersDelivery }: Props) {
  const { t } = useTranslation();
  const now = new Date();
  const set = (patch: Partial<BatchChoice>) => onChange({ ...value, ...patch });
  const planned = planBatchTimes(now, value.dayOffset, value.readyClock);

  const dayLabel = (offset: number) => {
    if (offset === 0) return t('day.today');
    if (offset === 1) return t('day.tomorrow');
    const d = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
    return tKey(t, `weekday.${toTashkent(d).isoWeekday}`);
  };

  return (
    <>
      <Section title={t('dish.portions')}>
        <Stepper
          value={value.portions}
          onChange={(portions) => set({ portions })}
          min={1}
          max={500}
          decreaseLabel={t('menu.remove_portion')}
          increaseLabel={t('menu.add_portion')}
        />
      </Section>

      <Section title={t('dish.when')}>
        <ChipRow>
          {[0, 1, 2, 3, 4, 5, 6].map((offset) => (
            <Chip
              key={offset}
              label={dayLabel(offset)}
              selected={value.dayOffset === offset}
              onPress={() => set({ dayOffset: offset })}
            />
          ))}
        </ChipRow>
        <Text style={styles.label}>{t('dish.ready_time')}</Text>
        <ChipRow>
          {READY_TIME_PRESETS.map((clock) => (
            <Chip key={clock} label={clock} selected={value.readyClock === clock} onPress={() => set({ readyClock: clock })} />
          ))}
        </ChipRow>
        {planned ? (
          <Text style={styles.preview}>{t('dish.deadline_preview', { when: formatWhen(t, planned.orderDeadline, now) })}</Text>
        ) : (
          <Text style={styles.error}>{t('errors.batch_time_past')}</Text>
        )}
      </Section>

      {cookOffersPickup && cookOffersDelivery ? (
        <Section title={t('dish.fulfillment')}>
          <ChipRow>
            {/* Each can be switched off only while the other stays on (at least one is required). */}
            <Chip
              kind="checkbox"
              label={t('onboarding.pickup')}
              selected={value.offersPickup}
              onPress={() => set({ offersPickup: value.offersPickup ? !value.offersDelivery : true })}
            />
            <Chip
              kind="checkbox"
              label={t('onboarding.delivery')}
              selected={value.offersDelivery}
              onPress={() => set({ offersDelivery: value.offersDelivery ? !value.offersPickup : true })}
            />
          </ChipRow>
        </Section>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: font.sm, fontFamily: fonts.semibold, color: colors.text },
  preview: { fontSize: font.md, color: colors.success, fontFamily: fonts.semibold },
  error: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.danger },
});
