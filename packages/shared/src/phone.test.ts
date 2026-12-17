import { describe, expect, it } from 'vitest';
import { formatLocalDigitsAsTyped, formatUzPhone, isUzPhone, normalizeUzPhone } from './phone';

describe('normalizeUzPhone', () => {
  it.each([
    ['901234567', '+998901234567'],
    ['90 123 45 67', '+998901234567'],
    ['+998 (90) 123-45-67', '+998901234567'],
    ['998901234567', '+998901234567'],
    ['+998 33 000 00 01', '+998330000001'],
  ])('accepts %s', (input, expected) => {
    expect(normalizeUzPhone(input)).toBe(expected);
  });

  it.each([
    ['', 'empty'],
    ['12345', 'too short'],
    ['9012345678', 'ten digits'],
    ['+7 901 234 56 78', 'Russian number'],
    ['+1 202 555 0101', 'US number'],
    ['012345678', 'local part starts with 0'],
    ['99890123456789', 'too long'],
  ])('rejects %s (%s)', (input) => {
    expect(normalizeUzPhone(input)).toBeNull();
  });
});

describe('isUzPhone', () => {
  it('only accepts strict E.164 Uzbek numbers', () => {
    expect(isUzPhone('+998901234567')).toBe(true);
    expect(isUzPhone('998901234567')).toBe(false);
    expect(isUzPhone('+99890123456')).toBe(false);
    expect(isUzPhone('+998001234567')).toBe(false);
  });
});

describe('formatting', () => {
  it('formats a full number for display', () => {
    expect(formatUzPhone('+998901234567')).toBe('+998 90 123 45 67');
  });
  it('leaves invalid input unchanged', () => {
    expect(formatUzPhone('hello')).toBe('hello');
  });
  it('formats partial input while typing', () => {
    expect(formatLocalDigitsAsTyped('9')).toBe('9');
    expect(formatLocalDigitsAsTyped('90123')).toBe('90 123');
    expect(formatLocalDigitsAsTyped('901234567999')).toBe('90 123 45 67');
  });
});
