/**
 * Time in Tashkent. Uzbekistan is UTC+5 all year (no daylight saving), so a
 * fixed offset is exact and we avoid timezone libraries.
 * Everything is stored as UTC `Date`s; these helpers only convert for people.
 */

const OFFSET_MS = 5 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export interface TashkentParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  /** ISO weekday: 1 = Monday ... 7 = Sunday (same as the database). */
  isoWeekday: number;
}

export function toTashkent(date: Date): TashkentParts {
  const t = new Date(date.getTime() + OFFSET_MS);
  return {
    year: t.getUTCFullYear(),
    month: t.getUTCMonth() + 1,
    day: t.getUTCDate(),
    hour: t.getUTCHours(),
    minute: t.getUTCMinutes(),
    isoWeekday: ((t.getUTCDay() + 6) % 7) + 1,
  };
}

/** The moment that is `hour:minute` on the given Tashkent calendar day. Overflowing days roll over. */
export function fromTashkent(year: number, month: number, day: number, hour = 0, minute = 0): Date {
  return new Date(Date.UTC(year, month - 1, day, hour, minute) - OFFSET_MS);
}

/** "HH:mm" -> {hour, minute}, or null if invalid. */
export function parseClock(value: string): { hour: number; minute: number } | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return m ? { hour: Number(m[1]), minute: Number(m[2]) } : null;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 13:05 in Tashkent. */
export function formatTashkentClock(date: Date): string {
  const p = toTashkent(date);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** Whole calendar days between two moments, counted in Tashkent (0 = same day, 1 = next day...). */
export function tashkentDayDiff(from: Date, to: Date): number {
  const a = toTashkent(from);
  const b = toTashkent(to);
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / (24 * HOUR_MS));
}

const SLOT_MS = 30 * 60 * 1000;

/**
 * 30-minute pickup/delivery slots for an order: from when the food is ready (or
 * now, if it's already ready) up to 4 hours later. Mirrors the BAD_SLOT check in
 * place_order(), so every slot offered here is accepted by the server.
 * Tashkent is UTC+5 (whole hours), so UTC half-hours are Tashkent half-hours.
 */
export function buildSlots(readyAt: Date, now: Date = new Date()): Date[] {
  const earliest = Math.max(readyAt.getTime(), now.getTime());
  const first = Math.floor(earliest / SLOT_MS) * SLOT_MS; // the slot that contains "earliest"
  const last = earliest + 4 * 60 * 60 * 1000;
  const slots: Date[] = [];
  for (let t = first; t <= last; t += SLOT_MS) slots.push(new Date(t));
  return slots;
}

export interface BatchTimes {
  readyAt: Date;
  orderDeadline: Date;
}

/**
 * Turns the cook's simple choices ("Tomorrow at 13:00") into ready time and
 * order deadline. Rules:
 *  - Today: orders are taken until 5 hours after the food is ready, but not past
 *    22:00. Food that's already ready (earlier today) is fine as long as the
 *    deadline is still ahead.
 *  - A later day (pre-order): orders close the evening before at 20:00, so the
 *    cook knows how much to buy. If that moment has already passed (e.g. it's
 *    21:00 and they pick tomorrow), orders close 2 hours before ready time.
 * Returns null when the chosen time can't work (it's all in the past).
 */
export function planBatchTimes(now: Date, dayOffset: number, readyClock: string): BatchTimes | null {
  const clock = parseClock(readyClock);
  if (!clock || dayOffset < 0 || dayOffset > 30) return null;

  const today = toTashkent(now);
  const readyAt = fromTashkent(today.year, today.month, today.day + dayOffset, clock.hour, clock.minute);

  let orderDeadline: Date;
  if (dayOffset === 0) {
    const endOfDay = fromTashkent(today.year, today.month, today.day, 22, 0);
    orderDeadline = new Date(Math.min(readyAt.getTime() + 5 * HOUR_MS, endOfDay.getTime()));
    // Ready late in the evening: still allow ordering until it's ready.
    if (orderDeadline < readyAt) orderDeadline = readyAt;
  } else {
    orderDeadline = fromTashkent(today.year, today.month, today.day + dayOffset - 1, 20, 0);
    if (orderDeadline.getTime() <= now.getTime() + 15 * 60 * 1000) {
      orderDeadline = new Date(readyAt.getTime() - 2 * HOUR_MS);
    }
  }

  if (orderDeadline.getTime() <= now.getTime()) return null;
  return { readyAt, orderDeadline };
}
