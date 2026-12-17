import type { Enums, Tables } from '@qo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { track } from '../../lib/analytics';
import { uploadImage } from '../../lib/images';
import { supabase } from '../../lib/supabase';

export type Review = Tables<'reviews'> & { review_photos: Tables<'review_photos'>[] };
export type ReportReason = Enums<'report_reason'>;

/** Reviews can be written for 14 days after delivery (the database checks this too). */
export const REVIEW_DAYS = 14;
export const MAX_REVIEW_PHOTOS = 3;

const SELECT = '*, review_photos(*)';

/** Latest visible reviews of a cook, newest first. */
export function useCookReviews(cookId: string | null | undefined, limit = 20) {
  return useQuery({
    queryKey: ['reviews', cookId, limit],
    enabled: !!cookId,
    queryFn: async (): Promise<Review[]> => {
      const { data, error } = await supabase
        .from('reviews')
        .select(SELECT)
        .eq('cook_id', cookId!)
        .eq('is_hidden', false)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data as Review[];
    },
  });
}

/** The current user's review of one order (null if not reviewed yet). */
export function useOrderReview(orderId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['order-review', orderId],
    enabled,
    queryFn: async (): Promise<Review | null> => {
      const { data, error } = await supabase.from('reviews').select(SELECT).eq('order_id', orderId).maybeSingle();
      if (error) throw error;
      return data as Review | null;
    },
  });
}

/** True while the buyer can still review a delivered order. */
export function canStillReview(order: { status: string; delivered_at: string | null; updated_at: string }, now = Date.now()) {
  if (order.status !== 'delivered') return false;
  const delivered = new Date(order.delivered_at ?? order.updated_at).getTime();
  return now - delivered < REVIEW_DAYS * 24 * 60 * 60 * 1000;
}

export interface ReviewInput {
  orderId: string;
  cookId: string;
  rating: number;
  comment: string;
  /** Local photo URIs (max 3). */
  photos: string[];
}

export function useSubmitReview(userId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: ReviewInput) => {
      if (!userId) throw new Error('errors.generic');
      const { data, error } = await supabase
        .from('reviews')
        .insert({
          order_id: input.orderId,
          buyer_id: userId,
          cook_id: input.cookId,
          rating: input.rating,
          comment: input.comment.trim() || null,
        })
        .select('id')
        .single();
      if (error) throw error.code === '23505' ? new Error('errors.already_reviewed') : error;
      const id = data.id;

      // Photos after the review exists (their folder is named after it). A failed
      // photo doesn't undo the review: the stars and text are what matter most.
      for (const [i, uri] of input.photos.slice(0, MAX_REVIEW_PHOTOS).entries()) {
        try {
          const path = await uploadImage('review-photos', `${userId}/${id}/${i + 1}.jpg`, uri, 1200);
          const { error: photoError } = await supabase.from('review_photos').insert({ review_id: id, storage_path: path });
          if (photoError) throw photoError;
        } catch {
          // keep going with the next photo
        }
      }
      track('review_submitted', { rating: input.rating, photos: input.photos.length });
    },
    onSuccess: (_data, input) => {
      void queryClient.invalidateQueries({ queryKey: ['order-review', input.orderId] });
      void queryClient.invalidateQueries({ queryKey: ['reviews', input.cookId] });
      void queryClient.invalidateQueries({ queryKey: ['kitchen', input.cookId] });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}

/** Report a review, dish or person to the admins. Reporting twice is fine. */
export function useReport(userId: string | null) {
  return useMutation({
    mutationFn: async ({ type, id, reason }: { type: Enums<'report_target'>; id: string; reason: ReportReason }) => {
      if (!userId) throw new Error('errors.generic');
      const { error } = await supabase
        .from('reports')
        .insert({ reporter_id: userId, target_type: type, target_id: id, reason });
      if (error && error.code !== '23505') throw error;
    },
  });
}

/** "Something went wrong with this order" -> admins look at it. */
export function useOpenDispute() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ orderId, reason }: { orderId: string; reason: string }) => {
      const { error } = await supabase.rpc('open_dispute', { p_order: orderId, p_reason: reason.trim() });
      if (error) throw error;
    },
    onSuccess: (_d, { orderId }) => queryClient.invalidateQueries({ queryKey: ['dispute', orderId] }),
  });
}

/** The dispute of an order, if one was opened. */
export function useOrderDispute(orderId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['dispute', orderId],
    enabled,
    queryFn: async (): Promise<Tables<'disputes'> | null> => {
      const { data, error } = await supabase.from('disputes').select('*').eq('order_id', orderId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}
