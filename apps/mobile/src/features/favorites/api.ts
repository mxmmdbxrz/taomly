import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '../../lib/supabase';

export type FavoriteKind = 'cook' | 'dish';

const idsKey = (userId: string | null) => ['favorite-ids', userId] as const;
const listKey = (userId: string | null) => ['favorites', userId] as const;

/** Which kitchens and dishes the user has hearted (for the ♥ buttons). */
export function useFavoriteIds(userId: string | null) {
  return useQuery({
    queryKey: idsKey(userId),
    enabled: !!userId,
    queryFn: async () => {
      const [cooks, dishes] = await Promise.all([
        supabase.from('favorite_cooks').select('cook_id'),
        supabase.from('favorite_dishes').select('dish_id'),
      ]);
      if (cooks.error) throw cooks.error;
      if (dishes.error) throw dishes.error;
      return {
        cooks: new Set(cooks.data.map((r) => r.cook_id)),
        dishes: new Set(dishes.data.map((r) => r.dish_id)),
      };
    },
  });
}

export function useToggleFavorite(userId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ kind, id, on }: { kind: FavoriteKind; id: string; on: boolean }) => {
      if (!userId) throw new Error('errors.generic');
      const { error } =
        kind === 'cook'
          ? on
            ? await supabase.from('favorite_cooks').insert({ user_id: userId, cook_id: id })
            : await supabase.from('favorite_cooks').delete().eq('cook_id', id)
          : on
            ? await supabase.from('favorite_dishes').insert({ user_id: userId, dish_id: id })
            : await supabase.from('favorite_dishes').delete().eq('dish_id', id);
      // 23505 = already a favourite (double tap): fine.
      if (error && error.code !== '23505') throw error;
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: idsKey(userId) });
      void queryClient.invalidateQueries({ queryKey: listKey(userId) });
    },
  });
}

export interface FavoriteCook {
  id: string;
  display_name: string;
  rating_avg: number;
  rating_count: number;
  is_verified: boolean;
  photo: string | null;
}
export interface FavoriteDish {
  id: string;
  name: string;
  price: number;
  cook_name: string | null;
  photo: string | null;
}

/** The Favourites tab. Kitchens that are no longer public simply drop out (RLS hides them). */
export function useFavorites(userId: string | null) {
  return useQuery({
    queryKey: listKey(userId),
    enabled: !!userId,
    queryFn: async (): Promise<{ cooks: FavoriteCook[]; dishes: FavoriteDish[] }> => {
      const [cooks, dishes] = await Promise.all([
        supabase
          .from('favorite_cooks')
          .select('created_at, cooks(id, display_name, rating_avg, rating_count, is_verified, cook_photos(storage_path, sort_order))')
          .order('created_at', { ascending: false }),
        supabase
          .from('favorite_dishes')
          .select('created_at, dishes(id, name, price, dish_photos(storage_path, sort_order), cooks(display_name))')
          .order('created_at', { ascending: false }),
      ]);
      if (cooks.error) throw cooks.error;
      if (dishes.error) throw dishes.error;
      return {
        cooks: cooks.data.flatMap((r) =>
          r.cooks
            ? [
                {
                  id: r.cooks.id,
                  display_name: r.cooks.display_name,
                  rating_avg: Number(r.cooks.rating_avg),
                  rating_count: r.cooks.rating_count,
                  is_verified: r.cooks.is_verified,
                  photo: [...r.cooks.cook_photos].sort((a, b) => a.sort_order - b.sort_order)[0]?.storage_path ?? null,
                },
              ]
            : [],
        ),
        dishes: dishes.data.flatMap((r) =>
          r.dishes
            ? [
                {
                  id: r.dishes.id,
                  name: r.dishes.name,
                  price: r.dishes.price,
                  cook_name: r.dishes.cooks?.display_name ?? null,
                  photo: [...r.dishes.dish_photos].sort((a, b) => a.sort_order - b.sort_order)[0]?.storage_path ?? null,
                },
              ]
            : [],
        ),
      };
    },
  });
}
