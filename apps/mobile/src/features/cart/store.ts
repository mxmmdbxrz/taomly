import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * The cart lives on the phone (it survives app restarts). Prices here are only
 * for showing; the server recalculates everything when the order is placed.
 * Rule: one kitchen per cart, because one order = one cook.
 */
export interface CartItem {
  batchId: string;
  dishId: string;
  name: string;
  /** Display only: the server uses its own price. */
  price: number;
  qty: number;
  readyAt: string;
  photoPath: string | null;
  maxQty: number;
}

interface CartState {
  cookId: string | null;
  cookName: string | null;
  items: CartItem[];
  /** Adds (or increases) an item. Returns false if the cart holds another kitchen's food. */
  add: (cook: { id: string; name: string }, item: CartItem) => boolean;
  /** Empties the cart and adds the item (after the user agreed to switch kitchens). */
  replaceWith: (cook: { id: string; name: string }, item: CartItem) => void;
  setQty: (batchId: string, qty: number) => void;
  remove: (batchId: string) => void;
  clear: () => void;
}

const MAX_QTY = 50;

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      cookId: null,
      cookName: null,
      items: [],
      add: (cook, item) => {
        const state = get();
        if (state.cookId && state.cookId !== cook.id && state.items.length > 0) return false;
        const existing = state.items.find((i) => i.batchId === item.batchId);
        const limit = Math.min(MAX_QTY, item.maxQty);
        const items = existing
          ? state.items.map((i) => (i.batchId === item.batchId ? { ...i, qty: Math.min(limit, i.qty + item.qty) } : i))
          : [...state.items, { ...item, qty: Math.min(limit, item.qty) }];
        set({ cookId: cook.id, cookName: cook.name, items });
        return true;
      },
      replaceWith: (cook, item) =>
        set({ cookId: cook.id, cookName: cook.name, items: [{ ...item, qty: Math.min(MAX_QTY, item.maxQty, item.qty) }] }),
      setQty: (batchId, qty) =>
        set((s) => ({
          items: s.items.map((i) => (i.batchId === batchId ? { ...i, qty: Math.max(1, Math.min(i.maxQty, MAX_QTY, qty)) } : i)),
        })),
      remove: (batchId) =>
        set((s) => {
          const items = s.items.filter((i) => i.batchId !== batchId);
          return items.length ? { items } : { items, cookId: null, cookName: null };
        }),
      clear: () => set({ cookId: null, cookName: null, items: [] }),
    }),
    { name: 'cart', storage: createJSONStorage(() => AsyncStorage), version: 1 },
  ),
);

export function cartTotal(items: CartItem[]): number {
  return items.reduce((sum, i) => sum + i.price * i.qty, 0);
}

/** What place_order / quote_order expect. */
export function cartPayload(items: CartItem[]) {
  return items.map((i) => ({ batch_id: i.batchId, qty: i.qty }));
}
