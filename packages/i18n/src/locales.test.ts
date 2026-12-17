import { describe, expect, it } from 'vitest';
import { pickLocale, resources } from './index';

type Tree = { [key: string]: string | Tree };

/** {"a": {"b": "x"}} -> {"a.b": "x"} */
function flatten(tree: Tree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(tree)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out[key] = v;
    else Object.assign(out, flatten(v, key));
  }
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();

const uz = flatten(resources.uz.translation as Tree);

describe.each(['ru', 'en'] as const)('%s translations', (locale) => {
  const other = flatten(resources[locale].translation as Tree);

  it('has every key that uz has, and no extra keys', () => {
    expect(Object.keys(other).sort()).toEqual(Object.keys(uz).sort());
  });

  it('uses the same {{placeholders}} as uz', () => {
    for (const [key, text] of Object.entries(uz)) {
      expect(placeholders(other[key] ?? ''), key).toEqual(placeholders(text));
    }
  });

  it('has no empty strings', () => {
    for (const [key, text] of Object.entries(other)) {
      expect(text.trim(), key).not.toBe('');
    }
  });
});

describe('pickLocale', () => {
  it('matches the device language', () => {
    expect(pickLocale(['ru-RU'])).toBe('ru');
    expect(pickLocale(['uz-Latn-UZ'])).toBe('uz');
    expect(pickLocale(['de-DE', 'en-US'])).toBe('en');
  });
  it('falls back to Uzbek', () => {
    expect(pickLocale(['de-DE'])).toBe('uz');
    expect(pickLocale([])).toBe('uz');
    expect(pickLocale([null])).toBe('uz');
  });
});
