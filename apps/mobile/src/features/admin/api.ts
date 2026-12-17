import type { Database, Enums, Tables } from '@qo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { signedImageUrl } from '../../lib/images';
import { supabase } from '../../lib/supabase';

// Everything here only works for admins: the database refuses everyone else.

export type CookApplication = Tables<'cooks'> & {
  profiles: { full_name: string | null } | null;
  cook_private: Tables<'cook_private'> | null;
  cook_photos: Tables<'cook_photos'>[];
  cook_documents: Tables<'cook_documents'>[];
};

const listKey = (status: Enums<'cook_status'>) => ['admin-cooks', status] as const;
const detailKey = (id: string) => ['admin-cook', id] as const;
// "profiles!cooks_id_fkey": cooks reach profiles two ways (the owner, and people who favourited the
// kitchen via favorite_cooks), so the link must be named or the database refuses (HTTP 300, PGRST201).
const SELECT = '*, profiles!cooks_id_fkey(full_name), cook_private(*), cook_photos(*), cook_documents(*)';

export function useCookApplications(status: Enums<'cook_status'>) {
  return useQuery({
    queryKey: listKey(status),
    queryFn: async (): Promise<CookApplication[]> => {
      const { data, error } = await supabase
        .from('cooks')
        .select(SELECT)
        .eq('status', status)
        .order('created_at', { ascending: status === 'pending' }); // oldest waiting first
      if (error) throw error;
      return data as CookApplication[];
    },
  });
}

export function useCookApplication(id: string) {
  return useQuery({
    queryKey: detailKey(id),
    queryFn: async (): Promise<CookApplication | null> => {
      const { data, error } = await supabase.from('cooks').select(SELECT).eq('id', id).maybeSingle();
      if (error) throw error;
      return data as CookApplication | null;
    },
  });
}

export function useCookPhone(id: string) {
  return useQuery({
    queryKey: ['admin-phone', id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_get_phone', { p_user: id });
      if (error) throw error;
      return data;
    },
  });
}

/** Short-lived links to the ID document photos (they're in a private bucket). */
export function useDocumentUrls(docs: Tables<'cook_documents'>[] | undefined) {
  return useQuery({
    queryKey: ['admin-doc-urls', docs?.map((d) => d.id).join(',')],
    enabled: !!docs && docs.length > 0,
    staleTime: 4 * 60_000, // links live 5 minutes
    queryFn: async () =>
      Promise.all(docs!.map(async (d) => ({ id: d.id, kind: d.kind, url: await signedImageUrl('cook-documents', d.storage_path) }))),
  });
}

function useInvalidateCook(id: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-cooks'] });
    void queryClient.invalidateQueries({ queryKey: detailKey(id) });
  };
}

export function useReviewCook(id: string) {
  const invalidate = useInvalidateCook(id);
  return useMutation({
    mutationFn: async ({ approve, reason }: { approve: boolean; reason?: string }) => {
      const { error } = await supabase.rpc('admin_review_cook', { p_cook: id, p_approve: approve, p_reason: reason });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

// ───────── moderation: reports and disputes ─────────

export type OpenReport = Database['public']['Functions']['admin_open_reports']['Returns'][number];
export type OpenDispute = Database['public']['Functions']['admin_open_disputes']['Returns'][number];
export type ReportAction = 'dismiss' | 'hide' | 'ban';

export function useOpenReports() {
  return useQuery({
    queryKey: ['admin-reports'],
    queryFn: async (): Promise<OpenReport[]> => {
      const { data, error } = await supabase.rpc('admin_open_reports');
      if (error) throw error;
      // Several people may report the same thing: show it once.
      const seen = new Set<string>();
      return data.filter((r) => {
        const key = `${r.target_type}:${r.target_id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    },
  });
}

export function useResolveReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, action, note }: { id: string; action: ReportAction; note?: string }) => {
      const { error } = await supabase.rpc('admin_resolve_report', { p_report: id, p_action: action, p_note: note });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-reports'] }),
  });
}

export function useOpenDisputes() {
  return useQuery({
    queryKey: ['admin-disputes'],
    queryFn: async (): Promise<OpenDispute[]> => {
      const { data, error } = await supabase.rpc('admin_open_disputes');
      if (error) throw error;
      return data;
    },
  });
}

export function useResolveDispute() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, resolution }: { id: string; status: Enums<'dispute_status'>; resolution: string }) => {
      const { error } = await supabase.rpc('admin_resolve_dispute', {
        p_dispute: id,
        p_status: status,
        p_resolution: resolution,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-disputes'] }),
  });
}

export function useSetVerified(id: string) {
  const invalidate = useInvalidateCook(id);
  return useMutation({
    mutationFn: async (verified: boolean) => {
      const { error } = await supabase.rpc('admin_set_cook_verified', { p_cook: id, p_verified: verified });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}
