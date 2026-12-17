import { formatTashkentClock, tashkentDayDiff, toTashkent } from '@qo/shared';
import type { TFunction } from 'i18next';

import { tKey } from './errors';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * "Today, 13:00" / "Tomorrow, 12:00" / "Friday, 12:00" / "21.11, 12:00",
 * always in Tashkent time, in the app's language.
 */
export function formatWhen(t: TFunction, date: Date | string, now: Date = new Date()): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const diff = tashkentDayDiff(now, d);
  let day: string;
  if (diff === 0) day = t('day.today');
  else if (diff === 1) day = t('day.tomorrow');
  else if (diff > 1 && diff < 7) day = tKey(t, `weekday.${toTashkent(d).isoWeekday}`);
  else {
    const p = toTashkent(d);
    day = `${pad(p.day)}.${pad(p.month)}`;
  }
  return t('day.at', { day, time: formatTashkentClock(d) });
}
