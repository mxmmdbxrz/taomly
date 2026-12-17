import { describe, expect, it } from 'vitest';
import { formatDistance, formatSom } from './money';

describe('formatDistance', () => {
  it('shows metres below 1 km, rounded to 10 m', () => {
    expect(formatDistance(647, 'uz')).toBe('650 m');
    expect(formatDistance(3, 'uz')).toBe('10 m');
    expect(formatDistance(500, 'ru')).toBe('500 м');
  });
  it('shows one decimal below 10 km, with a comma in uz/ru', () => {
    expect(formatDistance(1234, 'uz')).toBe('1,2 km');
    expect(formatDistance(1234, 'ru')).toBe('1,2 км');
    expect(formatDistance(1234, 'en')).toBe('1.2 km');
  });
  it('shows whole km from 10 km', () => {
    expect(formatDistance(12_345, 'en')).toBe('12 km');
  });
});

const NBSP = '\u00A0';

describe('formatSom', () => {
  it('groups thousands with non-breaking spaces in uz and ru', () => {
    expect(formatSom(45000, 'uz')).toBe(`45${NBSP}000${NBSP}so‘m`);
    expect(formatSom(1250000, 'ru')).toBe(`1${NBSP}250${NBSP}000${NBSP}сум`);
  });

  it('uses commas in English', () => {
    expect(formatSom(45000, 'en')).toBe(`45,000${NBSP}UZS`);
  });

  it('handles small, zero and negative amounts', () => {
    expect(formatSom(0)).toBe(`0${NBSP}so‘m`);
    expect(formatSom(500)).toBe(`500${NBSP}so‘m`);
    expect(formatSom(-4500)).toBe(`-4${NBSP}500${NBSP}so‘m`);
  });

  it('refuses fractional amounts (money is integer so\'m)', () => {
    expect(() => formatSom(10.5)).toThrow();
  });
});
