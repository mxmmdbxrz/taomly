import type { CookApplicationForm, Tables, TablesUpdate } from '@qo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { SMALL_PHOTO_WIDTH, uploadImage } from '../../lib/images';
import { supabase } from '../../lib/supabase';

export type CookPhoto = Tables<'cook_photos'>;
export type CookDocument = Pick<Tables<'cook_documents'>, 'id' | 'kind' | 'created_at'>;
export type MyCook = Tables<'cooks'> & {
  cook_private: Tables<'cook_private'> | null;
  cook_photos: CookPhoto[];
  cook_documents: CookDocument[];
};

export const myCookKey = (userId: string | null) => ['my-cook', userId] as const;

/** The signed-in user's cook profile, or null if they never applied. */
export function useMyCook(userId: string | null) {
  return useQuery({
    queryKey: myCookKey(userId),
    enabled: !!userId,
    queryFn: async (): Promise<MyCook | null> => {
      const { data, error } = await supabase
        .from('cooks')
        .select('*, cook_private(*), cook_photos(*), cook_documents(id, kind, created_at)')
        .eq('id', userId!)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return { ...data, cook_photos: [...data.cook_photos].sort((a, b) => a.sort_order - b.sort_order) } as MyCook;
    },
  });
}

/** Onboarding is finished once there's an application, a kitchen photo and an ID document. */
export function isOnboardingComplete(cook: MyCook | null | undefined): boolean {
  return !!cook && cook.cook_photos.length > 0 && cook.cook_documents.length > 0;
}

export function useSubmitApplication(userId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (v: CookApplicationForm) => {
      const { error } = await supabase.rpc('submit_cook_application', {
        p_display_name: v.display_name,
        p_bio: v.bio,
        p_district_id: v.district_id,
        p_address_line: v.address_line,
        p_apartment: v.apartment,
        p_landmark: v.landmark,
        p_lat: v.lat,
        p_lng: v.lng,
        p_offers_pickup: v.offers_pickup,
        p_offers_delivery: v.offers_delivery,
        p_delivery_fee: v.offers_delivery ? v.delivery_fee : 0,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: myCookKey(userId) }),
  });
}

/** Shop settings the cook may change themselves (the database enforces the same list). */
export type CookSettings = Pick<
  TablesUpdate<'cooks'>,
  'display_name' | 'bio' | 'is_on_vacation' | 'offers_pickup' | 'offers_delivery' | 'delivery_fee' | 'delivery_radius_m'
>;

export function useUpdateCook(userId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (changes: CookSettings) => {
      if (!userId) throw new Error('errors.generic');
      const { error } = await supabase.from('cooks').update(changes).eq('id', userId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: myCookKey(userId) }),
  });
}

export function useAddCookPhoto(userId: string | null, nextSortOrder: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (localUri: string) => {
      if (!userId) throw new Error('errors.generic');
      const path = await uploadImage('cook-photos', `${userId}/kitchen-${Date.now()}.jpg`, localUri, 1600, SMALL_PHOTO_WIDTH);
      const { error } = await supabase
        .from('cook_photos')
        .insert({ cook_id: userId, storage_path: path, sort_order: nextSortOrder });
      if (error) {
        await supabase.storage.from('cook-photos').remove([path]);
        throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: myCookKey(userId) }),
  });
}

export function useRemoveCookPhoto(userId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (photo: CookPhoto) => {
      const { error } = await supabase.from('cook_photos').delete().eq('id', photo.id);
      if (error) throw error;
      await supabase.storage.from('cook-photos').remove([photo.storage_path]); // best effort
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: myCookKey(userId) }),
  });
}

/** ID document photo -> PRIVATE bucket. Only the cook and admins can ever read it. */
export function useUploadDocument(userId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ kind, localUri }: { kind: 'passport' | 'id_card'; localUri: string }) => {
      if (!userId) throw new Error('errors.generic');
      const path = await uploadImage('cook-documents', `${userId}/${kind}-${Date.now()}.jpg`, localUri, 2000);
      const { error } = await supabase.from('cook_documents').insert({ cook_id: userId, kind, storage_path: path });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: myCookKey(userId) }),
  });
}

export function useAmIAdmin(userId: string | null) {
  return useQuery({
    queryKey: ['am-i-admin', userId],
    enabled: !!userId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('am_i_admin');
      if (error) throw error;
      return data === true;
    },
  });
}
