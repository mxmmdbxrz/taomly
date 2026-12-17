import { describe, expect, it } from 'vitest';
import { ORDER_STATUSES, TRANSITIONS, canTransition, isFinal, nextStatuses } from './orderStatus';

describe('order status rules', () => {
  it('follows the happy path for delivery', () => {
    expect(canTransition('placed', 'accepted', 'cook', 'delivery')).toBe(true);
    expect(canTransition('accepted', 'cooking', 'cook', 'delivery')).toBe(true);
    expect(canTransition('cooking', 'ready', 'cook', 'delivery')).toBe(true);
    expect(canTransition('ready', 'on_the_way', 'cook', 'delivery')).toBe(true);
    expect(canTransition('on_the_way', 'delivered', 'cook', 'delivery')).toBe(true);
  });

  it('skips on_the_way for pickup', () => {
    expect(canTransition('ready', 'delivered', 'cook', 'pickup')).toBe(true);
    expect(canTransition('ready', 'on_the_way', 'cook', 'pickup')).toBe(false);
    expect(canTransition('ready', 'delivered', 'cook', 'delivery')).toBe(false);
  });

  it('lets buyers cancel only before the cook accepts', () => {
    expect(canTransition('placed', 'cancelled', 'buyer', 'pickup')).toBe(true);
    expect(canTransition('pending_payment', 'cancelled', 'buyer', 'pickup')).toBe(true);
    expect(canTransition('accepted', 'cancelled', 'buyer', 'pickup')).toBe(false);
    expect(canTransition('cooking', 'cancelled', 'buyer', 'pickup')).toBe(false);
  });

  it('never lets a buyer move an order forward', () => {
    for (const from of ORDER_STATUSES) {
      const next = nextStatuses(from, 'buyer', 'delivery');
      expect(next.every((s) => s === 'cancelled')).toBe(true);
    }
  });

  it('only the system confirms payment or expires orders', () => {
    expect(canTransition('pending_payment', 'placed', 'buyer', 'delivery')).toBe(false);
    expect(canTransition('pending_payment', 'placed', 'cook', 'delivery')).toBe(false);
    expect(canTransition('pending_payment', 'placed', 'system', 'delivery')).toBe(true);
    expect(canTransition('pending_payment', 'expired', 'system', 'delivery')).toBe(true);
  });

  it('has no way out of final statuses', () => {
    for (const s of ORDER_STATUSES.filter(isFinal)) {
      expect(TRANSITIONS.some((r) => r.from === s)).toBe(false);
    }
  });

  it('requires a reason whenever a cook rejects or cancels', () => {
    const cookStops = TRANSITIONS.filter(
      (r) => r.roles.includes('cook') && (r.to === 'cancelled' || r.to === 'rejected'),
    );
    expect(cookStops.length).toBeGreaterThan(0);
    expect(cookStops.every((r) => r.needsReason)).toBe(true);
  });
});
