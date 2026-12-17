import type { Tables, TablesUpdate } from '@qo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { track } from '../../lib/analytics';
import { pickImage, uploadImage } from '../../lib/images';
import { supabase } from '../../lib/supabase';

export type Profile = Tables<'profiles'>;

export const profileKey = (userId: string | null) => ['profile', userId] as const;

export function useProfileQuery(userId: string | null) {
  return useQuery({
    queryKey: profileKey(userId),
    enabled: !!userId,
    queryFn: async (): Promise<Profile | null> => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useUpdateProfile(userId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (changes: TablesUpdate<'profiles'>): Promise<Profile> => {
      if (!userId) throw new Error('errors.generic');
      const { data, error } = await supabase.from('profiles').update(changes).eq('id', userId).select('*').single();
      if (error) throw error;
      return data;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(profileKey(userId), profile);
    },
  });
}

/**
 * Pick → shrink → upload → save path → delete the old file.
 * Returns false if the user cancelled the picker.
 */
export function useChangeAvatar(userId: string | null, currentPath: string | null) {
  const update = useUpdateProfile(userId);
  return useMutation({
    mutationFn: async (): Promise<boolean> => {
      if (!userId) throw new Error('errors.generic');
      const uri = await pickImage({ aspect: [1, 1] });
      if (!uri) return false;

      // A new file name each time, so phones don't show a cached old photo.
      const path = await uploadImage('avatars', `${userId}/avatar-${Date.now()}.jpg`, uri, 512);
      await update.mutateAsync({ avatar_path: path });
      if (currentPath) {
        // Best effort: an orphaned old photo is not worth an error message.
        await supabase.storage.from('avatars').remove([currentPath]);
      }
      track('avatar_updated');
      return true;
    },
  });
}
