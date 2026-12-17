import type { ScheduleEntryForm, Tables } from '@qo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '../../lib/supabase';

export type ScheduleEntry = Tables<'schedule_entries'> & { dishes: { name: string } | null };

const scheduleKey = (cookId: string | null) => ['schedule', cookId] as const;

export function useSchedule(cookId: string | null) {
  return useQuery({
    queryKey: scheduleKey(cookId),
    enabled: !!cookId,
    queryFn: async (): Promise<ScheduleEntry[]> => {
      const { data, error } = await supabase
        .from('schedule_entries')
        .select('*, dishes(name)')
        .eq('cook_id', cookId!)
        .order('weekday')
        .order('ready_time');
      if (error) throw error;
      return data;
    },
  });
}

export function useAddScheduleEntry(cookId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (v: ScheduleEntryForm) => {
      if (!cookId) throw new Error('errors.generic');
      const { error } = await supabase.from('schedule_entries').insert({ ...v, cook_id: cookId });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: scheduleKey(cookId) }),
  });
}

export function useUpdateScheduleEntry(cookId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from('schedule_entries').update({ is_active }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: scheduleKey(cookId) }),
  });
}

export function useDeleteScheduleEntry(cookId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('schedule_entries').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: scheduleKey(cookId) }),
  });
}

/** Creates batches for the next 7 days right now (the server also does it every night). */
export function usePublishSchedule(cookId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<number> => {
      const { data, error } = await supabase.rpc('publish_my_schedule');
      if (error) throw error;
      return data ?? 0;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-dishes', cookId] }),
  });
}
