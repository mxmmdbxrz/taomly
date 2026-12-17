import { describe, expect, it } from 'vitest';
import {
  buildSlots,
  formatTashkentClock,
  fromTashkent,
  parseClock,
  planBatchTimes,
  tashkentDayDiff,
  toTashkent,
} from './time';

// Helper: a moment given in Tashkent time.
const tk = (y: number, mo: number, d: number, h: number, mi = 0) => fromTashkent(y, mo, d, h, mi);

describe('Tashkent conversions', () => {
  it('is UTC+5', () => {
    expect(tk(2026, 11, 13, 13).toISOString()).toBe('2026-11-13T08:00:00.000Z');
    expect(toTashkent(new Date('2026-11-13T20:30:00Z'))).toMatchObject({ day: 14, hour: 1, minute: 30 });
  });

  it('knows the ISO weekday in Tashkent, not UTC', () => {
    // Friday 2026-11-13 at 02:00 in Tashkent is still Thursday in UTC.
    expect(toTashkent(tk(2026, 11, 13, 2)).isoWeekday).toBe(5);
    expect(toTashkent(tk(2026, 11, 15, 12)).isoWeekday).toBe(7); // Sunday
  });

  it('rolls over month ends', () => {
    expect(toTashkent(tk(2026, 11, 31, 12))).toMatchObject({ month: 12, day: 1 });
  });

  it('formats clock times and counts days', () => {
    expect(formatTashkentClock(tk(2026, 11, 13, 9, 5))).toBe('09:05');
    expect(tashkentDayDiff(tk(2026, 11, 13, 23), tk(2026, 11, 14, 1))).toBe(1);
    expect(tashkentDayDiff(tk(2026, 11, 13, 1), tk(2026, 11, 13, 23))).toBe(0);
  });

  it('parses only valid HH:mm', () => {
    expect(parseClock('13:00')).toEqual({ hour: 13, minute: 0 });
    expect(parseClock('7:00')).toBeNull();
    expect(parseClock('24:00')).toBeNull();
  });
});

describe('buildSlots', () => {
  const clocks = (slots: Date[]) => slots.map(formatTashkentClock);

  it('starts at the half hour containing the ready time and runs 4 hours', () => {
    const slots = buildSlots(tk(2026, 11, 13, 13, 10), tk(2026, 11, 13, 9));
    expect(clocks(slots)[0]).toBe('13:00');
    expect(clocks(slots).at(-1)).toBe('17:00');
    expect(slots).toHaveLength(9);
  });

  it('starts from now when the food is already ready', () => {
    const slots = buildSlots(tk(2026, 11, 13, 12), tk(2026, 11, 13, 14, 40));
    expect(clocks(slots)[0]).toBe('14:30');
  });

  it('only offers :00 and :30 (what the server accepts)', () => {
    for (const s of buildSlots(tk(2026, 11, 13, 13, 47), tk(2026, 11, 13, 9))) {
      expect(s.getUTCMinutes() % 30).toBe(0);
      expect(s.getUTCSeconds()).toBe(0);
    }
  });
});

describe('planBatchTimes', () => {
  it('today: orders close 5 hours after ready', () => {
    const now = tk(2026, 11, 13, 9);
    const r = planBatchTimes(now, 0, '13:00');
    expect(r?.readyAt).toEqual(tk(2026, 11, 13, 13));
    expect(r?.orderDeadline).toEqual(tk(2026, 11, 13, 18));
  });

  it('today: never later than 22:00', () => {
    const r = planBatchTimes(tk(2026, 11, 13, 9), 0, '19:00');
    expect(r?.orderDeadline).toEqual(tk(2026, 11, 13, 22));
  });

  it('today: food ready late in the evening can still be ordered until it is ready', () => {
    const r = planBatchTimes(tk(2026, 11, 13, 20), 0, '22:30');
    expect(r?.orderDeadline).toEqual(tk(2026, 11, 13, 22, 30));
  });

  it('today: food that is already ready is fine while the deadline is ahead', () => {
    const r = planBatchTimes(tk(2026, 11, 13, 14), 0, '12:00');
    expect(r?.orderDeadline).toEqual(tk(2026, 11, 13, 17));
  });

  it('today: refuses when everything is in the past', () => {
    expect(planBatchTimes(tk(2026, 11, 13, 21), 0, '12:00')).toBeNull();
  });

  it('pre-order: orders close the evening before at 20:00', () => {
    const r = planBatchTimes(tk(2026, 11, 11, 10), 2, '12:00'); // Wednesday -> Friday plov
    expect(r?.readyAt).toEqual(tk(2026, 11, 13, 12));
    expect(r?.orderDeadline).toEqual(tk(2026, 11, 12, 20));
  });

  it('pre-order for tomorrow chosen after 20:00: closes 2 hours before ready', () => {
    const r = planBatchTimes(tk(2026, 11, 12, 21), 1, '13:00');
    expect(r?.orderDeadline).toEqual(tk(2026, 11, 13, 11));
  });

  it('rejects bad input', () => {
    expect(planBatchTimes(tk(2026, 11, 12, 9), 0, '25:00')).toBeNull();
    expect(planBatchTimes(tk(2026, 11, 12, 9), -1, '12:00')).toBeNull();
    expect(planBatchTimes(tk(2026, 11, 12, 9), 31, '12:00')).toBeNull();
  });
});
