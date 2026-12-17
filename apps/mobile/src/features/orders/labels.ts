import type { TFunction } from 'i18next';

import { tKey } from '../../lib/errors';
import { colors } from '../../ui/theme';
import type { OrderStatus } from './api';

/** Status -> translated label ("Cooking"). */
export function statusLabel(t: TFunction, status: OrderStatus): string {
  return tKey(t, `status.${status}`);
}

/** Colors for status badges. */
export function statusColors(status: OrderStatus): { bg: string; fg: string } {
  switch (status) {
    case 'placed':
    case 'pending_payment':
      return { bg: colors.warningSoft, fg: colors.warning };
    case 'accepted':
    case 'cooking':
    case 'ready':
    case 'on_the_way':
      return { bg: colors.primarySoft, fg: colors.primary };
    case 'delivered':
      return { bg: colors.successSoft, fg: colors.success };
    default:
      return { bg: colors.dangerSoft, fg: colors.danger };
  }
}

/** Short reason codes used by the app and the server -> readable text. Free text is shown as typed. */
const REASON_KEYS: Record<string, string> = {
  not_accepted_in_time: 'orders.reason_not_accepted_in_time',
  sold_out: 'inbox.reason_sold_out',
  too_busy: 'inbox.reason_too_busy',
  buyer_no_show: 'inbox.reason_no_show',
};
export function reasonLabel(t: TFunction, reason: string | null): string | null {
  if (!reason) return null;
  return REASON_KEYS[reason] ? tKey(t, REASON_KEYS[reason]) : reason;
}

/** Button text for moving an order to `to`. */
export function actionLabel(t: TFunction, to: OrderStatus, role: 'buyer' | 'cook'): string {
  switch (to) {
    case 'accepted':
      return t('inbox.accept');
    case 'rejected':
      return t('inbox.reject');
    case 'cooking':
      return t('inbox.start_cooking');
    case 'ready':
      return t('inbox.mark_ready');
    case 'on_the_way':
      return t('inbox.on_the_way');
    case 'delivered':
      return t('inbox.delivered');
    case 'cancelled':
      return role === 'buyer' ? t('orders.cancel') : t('inbox.cancel');
    default:
      return statusLabel(t, to);
  }
}
