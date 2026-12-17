import { describe, expect, it } from 'vitest';
import {
  addressSchema,
  cookApplicationSchema,
  dishSchema,
  otpSchema,
  parseSomInput,
  phoneSchema,
  profileSchema,
} from './schemas';

describe('cookApplicationSchema', () => {
  const base = {
    display_name: 'Malika opa oshxonasi',
    bio: '',
    district_id: 2,
    address_line: 'Chilonzor 7-kvartal, 21-uy',
    apartment: '',
    landmark: '',
    lat: 41.28,
    lng: 69.2,
    offers_pickup: true,
    offers_delivery: false,
    delivery_fee: 0,
  };
  it('accepts a normal application', () => {
    expect(cookApplicationSchema.safeParse(base).success).toBe(true);
  });
  it('needs pickup or delivery', () => {
    const r = cookApplicationSchema.safeParse({ ...base, offers_pickup: false });
    expect(r.error?.issues[0]?.message).toBe('errors.no_fulfillment');
  });
  it('needs a map point and a district', () => {
    expect(cookApplicationSchema.safeParse({ ...base, lat: undefined }).error?.issues[0]?.message).toBe(
      'errors.location_required',
    );
    expect(cookApplicationSchema.safeParse({ ...base, district_id: undefined }).error?.issues[0]?.message).toBe(
      'errors.district_required',
    );
  });
});

describe('dishSchema', () => {
  const base = {
    category_id: 1,
    name: 'Toshkent oshi',
    description: '',
    ingredients: '',
    portion_label: '400 g',
    price: 45000,
    allergens: [],
    allergens_confirmed: true as const,
  };
  it('accepts "no allergens" when the cook confirmed it', () => {
    expect(dishSchema.safeParse(base).success).toBe(true);
  });
  it('refuses until the cook has made an allergen choice', () => {
    const r = dishSchema.safeParse({ ...base, allergens_confirmed: false });
    expect(r.error?.issues[0]?.message).toBe('errors.allergens_required');
  });
  it('rejects unknown allergens and silly prices', () => {
    expect(dishSchema.safeParse({ ...base, allergens: ['plutonium'] }).success).toBe(false);
    expect(dishSchema.safeParse({ ...base, price: 500 }).error?.issues[0]?.message).toBe('errors.price_invalid');
    expect(dishSchema.safeParse({ ...base, price: 45000.5 }).success).toBe(false);
  });
});

describe('parseSomInput', () => {
  it('accepts typed prices with spaces or commas', () => {
    expect(parseSomInput('45 000')).toBe(45000);
    expect(parseSomInput('45,000')).toBe(45000);
    expect(parseSomInput('45000')).toBe(45000);
  });
  it('rejects non-numbers', () => {
    expect(parseSomInput('abc')).toBeNull();
    expect(parseSomInput('')).toBeNull();
    expect(parseSomInput('-5')).toBeNull();
  });
});

describe('phoneSchema', () => {
  it('normalizes valid numbers', () => {
    expect(phoneSchema.parse('90 123 45 67')).toBe('+998901234567');
  });
  it('returns an i18n key on invalid numbers', () => {
    const r = phoneSchema.safeParse('123');
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('errors.phone_invalid');
  });
});

describe('otpSchema', () => {
  it('accepts exactly 6 digits', () => {
    expect(otpSchema.safeParse('123456').success).toBe(true);
    expect(otpSchema.safeParse('12345').success).toBe(false);
    expect(otpSchema.safeParse('12345a').success).toBe(false);
  });
});

describe('profileSchema', () => {
  it('trims and requires a name', () => {
    expect(profileSchema.parse({ full_name: '  Dilnoza  ' }).full_name).toBe('Dilnoza');
    expect(profileSchema.safeParse({ full_name: '   ' }).success).toBe(false);
  });
});

describe('addressSchema', () => {
  const base = {
    label: 'Uy',
    address_line: "Chilonzor 9-kvartal, 12-uy",
    apartment: '',
    entrance: '2',
    floor: '',
    landmark: "Korzinka yonida",
    lat: 41.2856,
    lng: 69.2034,
    is_default: true,
  };

  it('turns empty optional fields into null', () => {
    const r = addressSchema.parse(base);
    expect(r.apartment).toBeNull();
    expect(r.floor).toBeNull();
    expect(r.entrance).toBe('2');
  });

  it('asks for a location when coordinates are missing', () => {
    const r = addressSchema.safeParse({ ...base, lat: undefined, lng: undefined });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('errors.location_required');
  });

  it('rejects too-short addresses and bad coordinates', () => {
    expect(addressSchema.safeParse({ ...base, address_line: 'ab' }).success).toBe(false);
    expect(addressSchema.safeParse({ ...base, lat: 120 }).success).toBe(false);
  });
});
