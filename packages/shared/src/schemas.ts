import { z } from 'zod';
import { normalizeUzPhone } from './phone';

/**
 * Form validation shared by the mobile and admin apps.
 * Error messages are i18n KEYS, not text: the UI translates them.
 * The database has matching CHECK constraints, so these are a convenience,
 * not the security boundary.
 */

export const phoneSchema = z
  .string()
  .transform((v, ctx) => {
    const e164 = normalizeUzPhone(v);
    if (!e164) {
      ctx.addIssue({ code: 'custom', message: 'errors.phone_invalid' });
      return z.NEVER;
    }
    return e164;
  });

export const otpSchema = z.string().regex(/^\d{6}$/, 'errors.otp_invalid');

export const fullNameSchema = z
  .string()
  .trim()
  .min(1, 'errors.name_required')
  .max(80, 'errors.name_too_long');

export const profileSchema = z.object({
  full_name: fullNameSchema,
});
export type ProfileForm = z.infer<typeof profileSchema>;

const optionalShort = (max: number) =>
  z
    .string()
    .trim()
    .max(max, 'errors.too_long')
    .transform((v) => (v === '' ? null : v))
    .nullable();

/** Preset address labels; the app shows them translated. Custom text is also allowed. */
export const ADDRESS_LABELS = ['home', 'work', 'other'] as const;

export const addressSchema = z.object({
  label: z.string().trim().min(1, 'errors.required').max(30, 'errors.too_long'),
  address_line: z.string().trim().min(3, 'errors.address_too_short').max(200, 'errors.too_long'),
  apartment: optionalShort(20),
  entrance: optionalShort(10),
  floor: optionalShort(10),
  landmark: optionalShort(120),
  lat: z.number({ error: 'errors.location_required' }).min(-90).max(90),
  lng: z.number({ error: 'errors.location_required' }).min(-180).max(180),
  is_default: z.boolean(),
});
export type AddressForm = z.input<typeof addressSchema>;
export type AddressInput = z.output<typeof addressSchema>;

// ───────────── cooks (phase 2) ─────────────

export const ALLERGENS = [
  'gluten', 'dairy', 'eggs', 'nuts', 'peanuts', 'sesame',
  'soy', 'fish', 'shellfish', 'mustard', 'celery', 'sulphites',
] as const;
export type Allergen = (typeof ALLERGENS)[number];

/** Quick-pick prices (so'm) shown as chips, so cooks rarely need to type. */
export const PRICE_PRESETS = [5000, 8000, 10000, 15000, 25000, 30000, 35000, 40000, 45000, 50000] as const;
export const DELIVERY_FEE_PRESETS = [0, 5000, 10000, 15000, 20000] as const;
export const DELIVERY_RADIUS_KM = [1, 2, 3, 5, 7, 10] as const;
export const READY_TIME_PRESETS = ['08:00', '10:00', '12:00', '13:00', '15:00', '18:00', '19:00', '20:00'] as const;

export const cookApplicationSchema = z
  .object({
    display_name: z.string().trim().min(2, 'errors.name_required').max(60, 'errors.too_long'),
    bio: z.string().trim().max(500, 'errors.too_long'),
    district_id: z.number({ error: 'errors.district_required' }).int().positive(),
    address_line: z.string().trim().min(3, 'errors.address_too_short').max(200, 'errors.too_long'),
    apartment: z.string().trim().max(20, 'errors.too_long'),
    landmark: z.string().trim().max(120, 'errors.too_long'),
    lat: z.number({ error: 'errors.location_required' }).min(-90).max(90),
    lng: z.number({ error: 'errors.location_required' }).min(-180).max(180),
    offers_pickup: z.boolean(),
    offers_delivery: z.boolean(),
    delivery_fee: z.number().int().min(0).max(200000),
  })
  .refine((v) => v.offers_pickup || v.offers_delivery, {
    message: 'errors.no_fulfillment',
    path: ['offers_pickup'],
  });
export type CookApplicationForm = z.input<typeof cookApplicationSchema>;

export const priceSchema = z
  .number({ error: 'errors.price_invalid' })
  .int('errors.price_invalid')
  .min(1000, 'errors.price_invalid')
  .max(5_000_000, 'errors.price_invalid');

export const portionsSchema = z
  .number({ error: 'errors.portions_invalid' })
  .int('errors.portions_invalid')
  .min(1, 'errors.portions_invalid')
  .max(500, 'errors.portions_invalid');

export const dishSchema = z.object({
  category_id: z.number({ error: 'errors.category_required' }).int().positive(),
  name: z.string().trim().min(2, 'errors.dish_name_required').max(80, 'errors.too_long'),
  description: z.string().trim().max(1000, 'errors.too_long'),
  ingredients: z.string().trim().max(500, 'errors.too_long'),
  portion_label: z.string().trim().max(30, 'errors.too_long'),
  price: priceSchema,
  allergens: z.array(z.enum(ALLERGENS)),
  /** The cook must actively choose: either some allergens, or "no allergens". */
  allergens_confirmed: z.literal(true, { error: 'errors.allergens_required' }),
});
export type DishForm = z.input<typeof dishSchema>;

export const scheduleEntrySchema = z.object({
  dish_id: z.string().uuid('errors.required'),
  weekday: z.number().int().min(1).max(7),
  ready_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'errors.required'),
  cutoff_hours: z.number().int().min(0).max(72),
  portions: portionsSchema,
});
export type ScheduleEntryForm = z.input<typeof scheduleEntrySchema>;

/** "45 000" / "45,000" / "45000" -> 45000; null if not a whole number. */
export function parseSomInput(text: string): number | null {
  const digits = text.replace(/[\s,. ]/g, '');
  if (!/^\d{1,9}$/.test(digits)) return null;
  return Number(digits);
}
