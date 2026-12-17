import type { AddressInput, Tables } from '@qo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { track } from '../../lib/analytics';
import { supabase } from '../../lib/supabase';

export type Address = Tables<'addresses'>;

const addressesKey = (userId: string | null) => ['addresses', userId] as const;

export function useAddresses(userId: string | null) {
  return useQuery({
    queryKey: addressesKey(userId),
    enabled: !!userId,
    queryFn: async (): Promise<Address[]> => {
      // Filter by owner explicitly: admins may READ everyone's addresses (support), and without
      // this an admin's checkout picked someone else's default address.
      const { data, error } = await supabase
        .from('addresses')
        .select('*')
        .eq('user_id', userId!)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

export function useSaveAddress(userId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, values }: { id?: string; values: AddressInput }) => {
      if (!userId) throw new Error('errors.generic');
      const { error } = id
        ? await supabase.from('addresses').update(values).eq('id', id)
        : await supabase.from('addresses').insert({ ...values, user_id: userId });
      if (error) throw error;
      track('address_saved', { is_new: !id });
    },
    // The DB may have changed other rows (default flag), so reload the list.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: addressesKey(userId) }),
  });
}

export function useDeleteAddress(userId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('addresses').delete().eq('id', id);
      if (error) throw error;
      track('address_deleted');
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: addressesKey(userId) }),
  });
}
