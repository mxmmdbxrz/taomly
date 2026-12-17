/**
 * Order status rules, mirrored from the database function `transition_order`.
 *
 * The DATABASE is the authority: it rejects any transition not in its table.
 * This copy only decides which buttons to show, so a mismatch can hide a button
 * but can never allow a forbidden change.
 */

export const ORDER_STATUSES = [
  'pending_payment',
  'placed',
  'accepted',
  'cooking',
  'ready',
  'on_the_way',
  'delivered',
  'rejected',
  'cancelled',
  'expired',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type ActorRole = 'buyer' | 'cook' | 'admin' | 'system';
export type Fulfillment = 'pickup' | 'delivery';

export const FINAL_STATUSES: readonly OrderStatus[] = ['delivered', 'rejected', 'cancelled', 'expired'];

interface Rule {
  from: OrderStatus;
  to: OrderStatus;
  roles: readonly ActorRole[];
  /** Only allowed for this fulfillment type. */
  only?: Fulfillment;
  /** A reason text must be given. */
  needsReason?: boolean;
}

export const TRANSITIONS: readonly Rule[] = [
  { from: 'pending_payment', to: 'placed', roles: ['system'] },
  { from: 'pending_payment', to: 'expired', roles: ['system'] },
  { from: 'pending_payment', to: 'cancelled', roles: ['buyer', 'admin'] },

  { from: 'placed', to: 'accepted', roles: ['cook'] },
  { from: 'placed', to: 'rejected', roles: ['cook'], needsReason: true },
  { from: 'placed', to: 'cancelled', roles: ['buyer', 'system', 'admin'] },

  { from: 'accepted', to: 'cooking', roles: ['cook'] },
  { from: 'accepted', to: 'cancelled', roles: ['cook', 'admin'], needsReason: true },

  { from: 'cooking', to: 'ready', roles: ['cook'] },
  { from: 'cooking', to: 'cancelled', roles: ['cook', 'admin'], needsReason: true },

  { from: 'ready', to: 'on_the_way', roles: ['cook'], only: 'delivery' },
  { from: 'ready', to: 'delivered', roles: ['cook'], only: 'pickup' },
  { from: 'ready', to: 'cancelled', roles: ['cook', 'admin'], needsReason: true },

  { from: 'on_the_way', to: 'delivered', roles: ['cook'] },
  { from: 'on_the_way', to: 'cancelled', roles: ['cook', 'admin'], needsReason: true },
];

export function findTransition(
  from: OrderStatus,
  to: OrderStatus,
  role: ActorRole,
  fulfillment: Fulfillment,
): Rule | undefined {
  return TRANSITIONS.find(
    (r) => r.from === from && r.to === to && r.roles.includes(role) && (!r.only || r.only === fulfillment),
  );
}

export function canTransition(from: OrderStatus, to: OrderStatus, role: ActorRole, fulfillment: Fulfillment): boolean {
  return findTransition(from, to, role, fulfillment) !== undefined;
}

/** Statuses this actor may move the order to next (used to render action buttons). */
export function nextStatuses(from: OrderStatus, role: ActorRole, fulfillment: Fulfillment): OrderStatus[] {
  return TRANSITIONS.filter(
    (r) => r.from === from && r.roles.includes(role) && (!r.only || r.only === fulfillment),
  ).map((r) => r.to);
}

export function isFinal(status: OrderStatus): boolean {
  return FINAL_STATUSES.includes(status);
}
