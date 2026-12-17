import type { Tables } from '@qo/shared';
import { useQuery } from '@tanstack/react-query';

import { supabase } from '../../lib/supabase';

type Batch = Tables<'batches'>;

/** Batches a buyer could order now: open, before the deadline, portions left. Soonest first. */
export function orderableBatches(batches: Batch[], now = new Date()): Batch[] {
  return batches
    .filter((b) => b.status === 'open' && new Date(b.order_deadline) > now && b.portions_left > 0)
    .sort((a, b) => a.ready_at.localeCompare(b.ready_at));
}

const COOK_FIELDS =
  'id, display_name, photo_path, rating_avg, rating_count, is_verified, completed_orders, offers_pickup, offers_delivery, delivery_fee';

export type DishDetail = Tables<'dishes'> & {
  dish_photos: Tables<'dish_photos'>[];
  batches: Batch[];
  cooks: Pick<
    Tables<'cooks'>,
    | 'id'
    | 'display_name'
    | 'photo_path'
    | 'rating_avg'
    | 'rating_count'
    | 'is_verified'
    | 'completed_orders'
    | 'offers_pickup'
    | 'offers_delivery'
    | 'delivery_fee'
  > | null;
};

export function useDish(id: string) {
  return useQuery({
    queryKey: ['dish', id],
    queryFn: async (): Promise<DishDetail | null> => {
      const { data, error } = await supabase
        .from('dishes')
        .select(`*, dish_photos(*), batches(*), cooks(${COOK_FIELDS})`)
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      return data as DishDetail | null;
    },
  });
}

export type KitchenDetail = Tables<'cooks'> & {
  cook_photos: Tables<'cook_photos'>[];
  districts: Tables<'districts'> | null;
  dishes: (Tables<'dishes'> & { dish_photos: Tables<'dish_photos'>[]; batches: Batch[] })[];
};

export function useKitchen(id: string) {
  return useQuery({
    queryKey: ['kitchen', id],
    queryFn: async (): Promise<KitchenDetail | null> => {
      const { data, error } = await supabase
        .from('cooks')
        .select('*, cook_photos(*), districts(*), dishes(*, dish_photos(*), batches(*))')
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const kitchen = data as KitchenDetail;
      return {
        ...kitchen,
        cook_photos: [...kitchen.cook_photos].sort((a, b) => a.sort_order - b.sort_order),
        dishes: kitchen.dishes.filter((d) => !d.is_archived),
      };
    },
  });
}
