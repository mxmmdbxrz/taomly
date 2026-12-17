import type { DishForm, Tables } from '@qo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { SMALL_PHOTO_WIDTH, uploadImage } from '../../lib/images';
import { supabase } from '../../lib/supabase';

export type Batch = Tables<'batches'>;
export type DishWithBatches = Tables<'dishes'> & {
  dish_photos: Tables<'dish_photos'>[];
  batches: Batch[];
};

export interface NewBatch {
  portions: number;
  readyAt: Date;
  orderDeadline: Date;
  offersPickup: boolean;
  offersDelivery: boolean;
}

const dishesKey = (cookId: string | null) => ['my-dishes', cookId] as const;

/** The cook's menu with photos and their batches (newest dishes first). */
export function useMyDishes(cookId: string | null) {
  return useQuery({
    queryKey: dishesKey(cookId),
    enabled: !!cookId,
    queryFn: async (): Promise<DishWithBatches[]> => {
      const { data, error } = await supabase
        .from('dishes')
        .select('*, dish_photos(*), batches(*)')
        .eq('cook_id', cookId!)
        .eq('is_archived', false)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

/** Batches still selling: open and before their deadline, soonest first. */
export function activeBatches(dish: DishWithBatches, now = new Date()): Batch[] {
  return dish.batches
    .filter((b) => b.status === 'open' && new Date(b.order_deadline) > now)
    .sort((a, b) => a.ready_at.localeCompare(b.ready_at));
}

async function insertBatch(cookId: string, dishId: string, price: number, b: NewBatch) {
  const { error } = await supabase.from('batches').insert({
    dish_id: dishId,
    cook_id: cookId,
    price,
    portions_total: b.portions,
    portions_left: b.portions, // the database sets this anyway
    ready_at: b.readyAt.toISOString(),
    order_deadline: b.orderDeadline.toISOString(),
    offers_pickup: b.offersPickup,
    offers_delivery: b.offersDelivery,
  });
  if (error) throw error;
}

/**
 * The "under 60 seconds" save: dish + photo (+ batch if the cook is approved).
 * If the photo upload fails, the half-made dish is removed again so the menu
 * never shows a dish without a photo.
 */
export function useCreateDish(cookId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ form, photoUri, batch }: { form: DishForm; photoUri: string; batch: NewBatch | null }) => {
      if (!cookId) throw new Error('errors.generic');
      const { data: dish, error } = await supabase
        .from('dishes')
        .insert({
          cook_id: cookId,
          category_id: form.category_id,
          name: form.name.trim(),
          description: form.description.trim() || null,
          ingredients: form.ingredients.trim() || null,
          portion_label: form.portion_label.trim() || null,
          price: form.price,
          allergens: form.allergens,
        })
        .select('id')
        .single();
      if (error) throw error;

      try {
        const path = await uploadImage('dish-photos', `${cookId}/${dish.id}/${Date.now()}.jpg`, photoUri, 1600, SMALL_PHOTO_WIDTH);
        const { error: photoError } = await supabase
          .from('dish_photos')
          .insert({ dish_id: dish.id, storage_path: path, sort_order: 0 });
        if (photoError) throw photoError;
      } catch (e) {
        await supabase.from('dishes').delete().eq('id', dish.id);
        throw e;
      }

      if (batch) await insertBatch(cookId, dish.id, form.price, batch);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: dishesKey(cookId) }),
  });
}

/** Put an existing dish on sale again. */
export function useCreateBatch(cookId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ dish, batch }: { dish: Tables<'dishes'>; batch: NewBatch }) => {
      if (!cookId) throw new Error('errors.generic');
      await insertBatch(cookId, dish.id, dish.price, batch);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: dishesKey(cookId) }),
  });
}

export function useUpdateBatch(cookId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, changes }: { id: string; changes: { portions_total?: number; status?: 'closed' } }) => {
      const { error } = await supabase.from('batches').update(changes).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: dishesKey(cookId) }),
  });
}

/** Removes a dish from the menu and stops any open sales of it. */
export function useArchiveDish(cookId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (dishId: string) => {
      const { error: closeError } = await supabase
        .from('batches')
        .update({ status: 'closed' })
        .eq('dish_id', dishId)
        .eq('status', 'open');
      if (closeError) throw closeError;
      const { error } = await supabase.from('dishes').update({ is_archived: true }).eq('id', dishId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: dishesKey(cookId) }),
  });
}
