import type { Database } from '@qo/shared';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { supabase } from '../../lib/supabase';
import type { BuyerLocation } from '../location/BuyerLocation';

export type FeedItem = Database['public']['Functions']['nearby_feed']['Returns'][number];
export type MapCook = Database['public']['Functions']['nearby_cooks']['Returns'][number];

export interface FeedFilters {
  search: string;
  categoryId: number | null;
  maxPrice: number | null;
  topRated: boolean;
  delivery: boolean;
}

export const EMPTY_FILTERS: FeedFilters = { search: '', categoryId: null, maxPrice: null, topRated: false, delivery: false };

const PAGE = 20;
// No distance limit for now (few kitchens yet): everything, nearest first.
// When Samarkand has enough cooks, bring back e.g. 15 km for the feed and 20 km for the map.
const FEED_RADIUS_M = 20_000_000;
const MAP_RADIUS_M = 20_000_000;

/** Dishes on sale near the buyer, nearest first, 20 at a time. */
export function useFeed(loc: BuyerLocation, filters: FeedFilters) {
  return useInfiniteQuery({
    queryKey: ['feed', loc.lat, loc.lng, filters],
    initialPageParam: 0,
    staleTime: 30_000,
    // Keep showing the old list while a new search/filter loads (no flashing spinner).
    placeholderData: keepPreviousData,
    queryFn: async ({ pageParam }): Promise<FeedItem[]> => {
      const { data, error } = await supabase.rpc('nearby_feed', {
        p_lat: loc.lat,
        p_lng: loc.lng,
        p_radius_m: FEED_RADIUS_M,
        p_category_ids: filters.categoryId ? [filters.categoryId] : undefined,
        p_max_price: filters.maxPrice ?? undefined,
        p_min_rating: filters.topRated ? 4.5 : undefined,
        p_fulfillment: filters.delivery ? 'delivery' : undefined,
        p_search: filters.search.trim() || undefined,
        p_limit: PAGE,
        p_offset: pageParam,
      });
      if (error) throw error;
      return data;
    },
    getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
  });
}

/** Kitchens for the map. */
export function useNearbyCooks(loc: BuyerLocation) {
  return useQuery({
    queryKey: ['map-cooks', loc.lat, loc.lng],
    staleTime: 60_000,
    queryFn: async (): Promise<MapCook[]> => {
      const { data, error } = await supabase.rpc('nearby_cooks', {
        p_lat: loc.lat,
        p_lng: loc.lng,
        p_radius_m: MAP_RADIUS_M,
      });
      if (error) throw error;
      return data;
    },
  });
}

/** Waits until the user stops typing for `ms` before searching. */
export function useDebounced<T>(value: T, ms = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}
