import * as Sentry from '@sentry/react-native';
import type { TFunction } from 'i18next';

/** Error names raised by our database functions (see supabase/migrations) -> i18n keys. */
const DB_ERRORS: Record<string, string> = {
  OUTSIDE_SERVICE_AREA: 'errors.outside_service_area',
  ALREADY_APPLIED: 'errors.already_applied',
  ACCOUNT_BLOCKED: 'errors.banned',
  DEADLINE_IN_PAST: 'errors.deadline_in_past',
  READY_TIME_IN_PAST: 'errors.batch_time_past',
  TOO_FAR_AHEAD: 'errors.batch_time_past',
  PORTIONS_ALREADY_SOLD: 'errors.portions_already_sold',
  DISH_NOT_AVAILABLE: 'errors.dish_not_available',
  BATCH_CANCELLED: 'errors.dish_not_available',
  NO_FULFILLMENT_OPTION: 'errors.no_fulfillment',
  NOT_APPROVED: 'errors.not_approved',
  NOT_A_COOK: 'errors.forbidden',
  REASON_REQUIRED: 'errors.reason_required',
  FORBIDDEN: 'errors.forbidden',
  ADDRESS_LIMIT: 'errors.too_long',
  SOLD_OUT: 'errors.sold_out',
  BATCH_NOT_AVAILABLE: 'errors.batch_not_available',
  MULTIPLE_COOKS: 'errors.multiple_cooks',
  BAD_SLOT: 'errors.bad_slot',
  OUTSIDE_DELIVERY_RADIUS: 'errors.outside_delivery_radius',
  PICKUP_NOT_OFFERED: 'errors.pickup_not_offered',
  DELIVERY_NOT_OFFERED: 'errors.delivery_not_offered',
  TOO_MANY_OPEN_ORDERS: 'errors.too_many_open_orders',
  CANNOT_ORDER_OWN: 'errors.cannot_order_own',
  BLOCKED: 'errors.blocked',
  ADDRESS_NOT_FOUND: 'errors.address_not_found',
  PAYMENT_METHOD_UNAVAILABLE: 'errors.payment_unavailable',
  TRANSITION_NOT_ALLOWED: 'errors.transition_not_allowed',
  ORDER_NOT_FOUND: 'errors.order_not_found',
  EMPTY_CART: 'errors.empty_cart',
  BAD_QUANTITY: 'errors.sold_out',
  DUPLICATE_ITEM: 'errors.generic',
  TOO_MANY_ITEMS: 'errors.generic',
  PROFANITY: 'errors.profanity',
  REVIEW_WINDOW_CLOSED: 'errors.review_window_closed',
  TOO_MANY_PHOTOS: 'errors.too_long',
  DISPUTE_EXISTS: 'errors.dispute_exists',
  DISPUTE_NOT_ALLOWED: 'errors.dispute_not_allowed',
  NOT_FOUND: 'errors.not_found',
};

/**
 * Turns any error into an i18n key the UI can show.
 * Our own code throws `new Error('errors.some_key')`, so those pass through.
 */
export function errorKey(err: unknown): string {
  if (!err) return 'errors.generic';
  const e = err as { name?: string; code?: string; status?: number; message?: string };
  const message = e.message ?? '';

  if (message.startsWith('errors.')) return message;
  if (DB_ERRORS[message]) return DB_ERRORS[message];
  if (e.code === '42501') return 'errors.forbidden';
  if (
    e.name === 'AuthRetryableFetchError' ||
    e.name === 'FunctionsFetchError' ||
    /network request failed|failed to fetch|network error/i.test(message)
  ) {
    return 'errors.network';
  }
  if (e.status === 429 || (e.code ?? '').includes('rate_limit')) return 'errors.too_many_requests';
  if (e.code === 'otp_expired' || /token has expired or is invalid/i.test(message)) {
    return 'errors.otp_wrong';
  }
  if (e.code === 'sms_send_failed' || e.code?.startsWith('hook_')) return 'errors.sms_failed';
  return 'errors.generic';
}

/** Errors the user caused or can't avoid (bad code, no internet) are not bugs. */
const EXPECTED = new Set([
  ...Object.values(DB_ERRORS),
  'errors.camera_denied',
  'errors.batch_time_past',
  'errors.network',
  'errors.too_many_requests',
  'errors.otp_wrong',
  'errors.otp_invalid',
  'errors.phone_invalid',
  'errors.location_denied',
  'errors.location_off',
  'errors.location_unavailable',
  'errors.photo_denied',
  'errors.delete_active_orders',
  'errors.already_reviewed',
  'errors.rating_required',
]);

/** Sends unexpected errors to Sentry and returns the key to show. */
export function handleError(err: unknown, context: string): string {
  const key = errorKey(err);
  if (!EXPECTED.has(key)) {
    Sentry.captureException(err, { tags: { context } });
  }
  return key;
}

/** t() for keys that come from data (zod messages, errorKey) rather than code. */
export function tKey(t: TFunction, key: string): string {
  return (t as unknown as (k: string) => string)(key);
}
