import type { Tables } from '@qo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { uniqueChannelName } from '../../lib/realtime';
import { supabase } from '../../lib/supabase';

export type Message = Tables<'messages'>;

const messagesKey = (orderId: string) => ['messages', orderId] as const;
const unreadKey = (userId: string | null) => ['unread', userId] as const;

/** Messages of one order, oldest first, plus live updates while the screen is open. */
export function useMessages(orderId: string, userId: string | null) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: messagesKey(orderId),
    queryFn: async (): Promise<Message[]> => {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('order_id', orderId)
        .order('created_at', { ascending: true })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    const channel = supabase
      .channel(uniqueChannelName(`chat-${orderId}`))
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages', filter: `order_id=eq.${orderId}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: messagesKey(orderId) });
          void queryClient.invalidateQueries({ queryKey: unreadKey(userId) });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [orderId, userId, queryClient]);

  return query;
}

export function useSendMessage(orderId: string, userId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: string) => {
      if (!userId) throw new Error('errors.generic');
      const { error } = await supabase.from('messages').insert({ order_id: orderId, sender_id: userId, body: body.trim() });
      // RLS refuses messages once the chat is closed or someone blocked the other.
      if (error) throw error.code === '42501' ? new Error('chat.closed') : error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: messagesKey(orderId) }),
  });
}

/** Marks the other person's messages read (call when the chat is visible). */
export async function markRead(orderId: string): Promise<void> {
  await supabase.rpc('mark_messages_read', { p_order: orderId });
}

/** orderId -> unread count, for badges. */
export function useUnreadCounts(userId: string | null) {
  return useQuery({
    queryKey: unreadKey(userId),
    enabled: !!userId,
    refetchInterval: 60_000,
    queryFn: async (): Promise<Map<string, number>> => {
      const { data, error } = await supabase.rpc('my_unread_counts');
      if (error) throw error;
      return new Map(data.map((r) => [r.order_id, r.unread]));
    },
  });
}

export function useBlockUser(userId: string | null) {
  return useMutation({
    mutationFn: async (otherId: string) => {
      if (!userId) throw new Error('errors.generic');
      const { error } = await supabase.from('blocks').insert({ blocker_id: userId, blocked_id: otherId });
      if (error && error.code !== '23505') throw error; // already blocked is fine
    },
  });
}

export function useReportMessage(userId: string | null) {
  return useMutation({
    mutationFn: async (messageId: string) => {
      if (!userId) throw new Error('errors.generic');
      const { error } = await supabase
        .from('reports')
        .insert({ reporter_id: userId, target_type: 'message', target_id: messageId, reason: 'offensive' });
      if (error && error.code !== '23505') throw error; // reporting twice is fine
    },
  });
}
