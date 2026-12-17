import PostHog from 'posthog-react-native';

import { env } from './env';

/**
 * Product analytics. Rules:
 *   - identify users by their UUID only; never send phone numbers, names or addresses
 *   - every event name is listed here, so the data-safety document stays accurate
 */
export const posthog = env.posthogKey ? new PostHog(env.posthogKey, { host: env.posthogHost }) : null;

export type AnalyticsEvent =
  | 'otp_requested'
  | 'signed_in'
  | 'signed_out'
  | 'profile_updated'
  | 'avatar_updated'
  | 'address_saved'
  | 'address_deleted'
  | 'language_changed'
  | 'account_deleted'
  | 'added_to_cart'
  | 'order_placed'
  | 'order_status_changed'
  | 'reorder'
  | 'review_submitted';

export function track(event: AnalyticsEvent, props?: Record<string, string | number | boolean>): void {
  posthog?.capture(event, props);
}

export function identify(userId: string): void {
  posthog?.identify(userId);
}

export function resetAnalytics(): void {
  posthog?.reset();
}
