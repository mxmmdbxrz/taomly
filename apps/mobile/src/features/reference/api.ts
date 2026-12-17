import type { Tables } from '@qo/shared';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { supabase } from '../../lib/supabase';

export type District = Tables<'districts'>;
export type Category = Tables<'categories'>;

// Reference data barely changes, so it's cached for the whole app session.
const FOREVER = Number.POSITIVE_INFINITY;

export function useDistricts() {
  return useQuery({
    queryKey: ['districts'],
    staleTime: FOREVER,
    queryFn: async (): Promise<District[]> => {
      const { data, error } = await supabase.from('districts').select('*').order('slug');
      if (error) throw error;
      return data;
    },
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    staleTime: FOREVER,
    queryFn: async (): Promise<Category[]> => {
      const { data, error } = await supabase.from('categories').select('*').order('sort_order');
      if (error) throw error;
      return data;
    },
  });
}

/** Picks name_uz / name_ru / name_en for the current app language. */
export function useLocalizedName() {
  const { i18n } = useTranslation();
  return (row: { name_uz: string; name_ru: string; name_en: string }) =>
    i18n.language === 'ru' ? row.name_ru : i18n.language === 'en' ? row.name_en : row.name_uz;
}
