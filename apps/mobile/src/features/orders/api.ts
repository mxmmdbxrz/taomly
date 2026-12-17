import type { Enums, Tables } from '@qo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { track } from '../../lib/analytics';
import { uniqueChannelName } from '../../lib/realtime';
import { supabase } from '../../lib/supabase';
import { cartPayload, type CartItem } from '../cart/store';

export type Order = Tables<'orders'>;
export type OrderItem = Tables<'order_items'>;
export type OrderWithItems = Order & { order_items: OrderItem[]; cooks: { display_name: string } | null };
export type OrderStatus = Enums<'order_status'>;

export interface Quote {
  cook_id: string;
  cook_name: string;
  subtotal: number;
  delivery_fee: number;
  total: number;
  ready_at: string;
  can_pickup: boolean;
  offers_delivery: boolean;
  /** null = unknown until an address is chosen */
  can_deliver: boolean | null;
}

export const ACTIVE_STATUSES: OrderStatus[] = ['pending_payment', 'placed', 'accepted', 'cooking', 'ready', 'on_the_way'];

/** Server-side prices for the cart (never computed on the phone). */
export function useQuote(items: CartItem[], fulfillment: 'pickup' | 'delivery', addressId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['quote', cartPayload(items), fulfillment, addressId],
    enabled: enabled && items.length > 0,
    queryFn: async (): Promise<Quote> => {
      const { data, error } = await supabase.rpc('quote_order', {
        p_items: cartPayload(items),
        p_fulfillment: fulfillment,
        p_address_id: addressId ?? undefined,
      });
      if (error) throw error;
      return data as unknown as Quote;
    },
  });
}

export interface PlaceOrderInput {
  items: CartItem[];
  fulfillment: 'pickup' | 'delivery';
  addressId: string | null;
  slotStart: Date;
  note: string;
  idempotencyKey: string;
}

export function usePlaceOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: PlaceOrderInput): Promise<Order> => {
      const { data, error } = await supabase.rpc('place_order', {
        p_items: cartPayload(input.items),
        p_fulfillment: input.fulfillment,
        // Must be sent as null for pickup (the parameter has no default, so leaving it
        // out would not match the database function). The generated type only says "string".
        p_address_id: input.addressId as string,
        p_slot_start: input.slotStart.toISOString(),
        p_note: input.note,
        p_payment_method: 'cash',
        p_idempotency_key: input.idempotencyKey,
      });
      if (error) throw error;
      track('order_placed', { fulfillment: input.fulfillment, items: input.items.length });
      return data as Order;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}

const ORDER_SELECT = '*, order_items(*), cooks(display_name)';

/** The buyer's orders, newest first. */
export function useMyOrders(userId: string | null) {
  return useQuery({
    queryKey: ['my-orders', userId],
    enabled: !!userId,
    queryFn: async (): Promise<OrderWithItems[]> => {
      const { data, error } = await supabase
        .from('orders')
        .select(ORDER_SELECT)
        .eq('buyer_id', userId!)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as OrderWithItems[];
    },
  });
}

/**
 * Re-fetches `queryKey` whenever an order row matching `filter` changes
 * (Supabase Realtime; RLS decides which rows this user may hear about).
 */
export function useOrdersRealtime(channel: string, filter: string | null, queryKeys: unknown[][], onInsert?: () => void) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!filter) return;
    const sub = supabase
      .channel(uniqueChannelName(channel))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter }, (payload) => {
        for (const key of queryKeys) void queryClient.invalidateQueries({ queryKey: key });
        if (payload.eventType === 'INSERT' || (payload.eventType === 'UPDATE' && (payload.new as Order).status === 'placed' && (payload.old as Partial<Order>).status !== 'placed')) {
          onInsert?.();
        }
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(sub);
    };
    // queryKeys/onInsert are stable enough for our screens; re-subscribe only when the filter changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel, filter]);
}

export function useOrder(id: string) {
  const query = useQuery({
    queryKey: ['order', id],
    queryFn: async (): Promise<OrderWithItems | null> => {
      const { data, error } = await supabase.from('orders').select(ORDER_SELECT).eq('id', id).maybeSingle();
      if (error) throw error;
      return data as OrderWithItems | null;
    },
  });
  useOrdersRealtime(`order-${id}`, `id=eq.${id}`, [['order', id], ['order-contact', id]]);
  return query;
}

export interface OrderContact {
  phone: string | null;
  name: string | null;
  pickup_address: { line: string; apartment: string | null; landmark: string | null; lat: number; lng: number } | null;
}

export function useOrderContact(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ['order-contact', id],
    enabled,
    queryFn: async (): Promise<OrderContact> => {
      const { data, error } = await supabase.rpc('get_order_contact', { p_order: id });
      if (error) throw error;
      return data as unknown as OrderContact;
    },
  });
}

export function useTransition() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, to, reason }: { id: string; to: OrderStatus; reason?: string }) => {
      const { data, error } = await supabase.rpc('transition_order', { p_order: id, p_to: to, p_reason: reason });
      if (error) throw error;
      track('order_status_changed', { to });
      return data as Order;
    },
    onSuccess: (order) => {
      void queryClient.invalidateQueries({ queryKey: ['order', order.id] });
      void queryClient.invalidateQueries({ queryKey: ['order-contact', order.id] });
      void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['cook-inbox'] });
      void queryClient.invalidateQueries({ queryKey: ['earnings'] });
    },
  });
}

/** A cook's open orders (oldest first: first come, first served). */
export function useCookInbox(cookId: string | null, onNewOrder: () => void) {
  const query = useQuery({
    queryKey: ['cook-inbox', cookId],
    enabled: !!cookId,
    queryFn: async (): Promise<(Order & { order_items: OrderItem[]; profiles: { full_name: string | null } | null })[]> => {
      const { data, error } = await supabase
        .from('orders')
        .select('*, order_items(*), profiles!orders_buyer_id_fkey(full_name)')
        .eq('cook_id', cookId!)
        .in('status', ['placed', 'accepted', 'cooking', 'ready', 'on_the_way'])
        .order('slot_start', { ascending: true });
      if (error) throw error;
      return data as never;
    },
    refetchInterval: 60_000, // safety net if a realtime message is missed
  });
  useOrdersRealtime(`inbox-${cookId}`, cookId ? `cook_id=eq.${cookId}` : null, [['cook-inbox', cookId]], onNewOrder);
  return query;
}

/**
 * "Order again": finds what's on sale now for each dish of an old order and puts
 * it in the cart (same quantities, capped by portions left). Returns how many
 * dishes could be added.
 */
export async function buildReorder(order: OrderWithItems): Promise<CartItem[]> {
  const dishIds = order.order_items.map((i) => i.dish_id).filter((x): x is string => !!x);
  if (dishIds.length === 0) return [];
  const { data, error } = await supabase
    .from('batches')
    .select('id, dish_id, price, ready_at, portions_left, dishes(name, dish_photos(storage_path, sort_order))')
    .in('dish_id', dishIds)
    .eq('status', 'open')
    .gt('order_deadline', new Date().toISOString())
    .gt('portions_left', 0)
    .order('ready_at');
  if (error) throw error;

  const items: CartItem[] = [];
  for (const oi of order.order_items) {
    const b = data.find((x) => x.dish_id === oi.dish_id);
    if (!b || items.some((i) => i.batchId === b.id)) continue;
    items.push({
      batchId: b.id,
      dishId: b.dish_id,
      name: b.dishes?.name ?? oi.dish_name,
      price: b.price,
      qty: Math.min(oi.quantity, b.portions_left),
      readyAt: b.ready_at,
      photoPath: [...(b.dishes?.dish_photos ?? [])].sort((a, c) => a.sort_order - c.sort_order)[0]?.storage_path ?? null,
      maxQty: b.portions_left,
    });
  }
  return items;
}

export interface EarningsPeriod {
  orders: number;
  sales: number;
  commission: number;
  earnings: number;
  cash: number;
}
export interface Earnings {
  today: EarningsPeriod;
  week: EarningsPeriod;
  month: EarningsPeriod;
  balance: number;
  commission_bps: number;
}

export function useEarnings(cookId: string | null) {
  return useQuery({
    queryKey: ['earnings', cookId],
    enabled: !!cookId,
    queryFn: async (): Promise<Earnings> => {
      const { data, error } = await supabase.rpc('my_earnings');
      if (error) throw error;
      return data as unknown as Earnings;
    },
  });
}
