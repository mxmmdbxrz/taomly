-- Phase 7: helpers for the admin website (dashboard numbers, ban / unban).

-- Numbers for the admin dashboard. "Today" / "this week" use Tashkent time.
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_today timestamptz := date_trunc('day', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent';
  v_week timestamptz := v_today - interval '6 days';
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'pending_cooks', (select count(*) from public.cooks where status = 'pending'),
    'active_cooks', (select count(*) from public.cooks where status = 'approved'),
    'open_reports', (select count(distinct (target_type, target_id)) from public.reports where status = 'open'),
    'open_disputes', (select count(*) from public.disputes where status = 'open'),
    'orders_today', (select count(*) from public.orders where placed_at >= v_today),
    'orders_week', (select count(*) from public.orders where placed_at >= v_week),
    'delivered_week', (select count(*) from public.orders where status = 'delivered' and placed_at >= v_week),
    'sales_week', (select coalesce(sum(subtotal), 0) from public.orders where status = 'delivered' and placed_at >= v_week),
    'commission_week', (select coalesce(sum(commission_amount), 0) from public.orders where status = 'delivered' and placed_at >= v_week),
    'buyers_total', (select count(*) from public.profiles where deletion_requested_at is null)
  );
end;
$$;

-- Block or unblock an account by hand (blocked people are signed out by the app).
create or replace function public.admin_set_banned(p_user uuid, p_banned boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'BAD_REQUEST' using errcode = 'P0001';   -- don't lock yourself out
  end if;
  update public.profiles
     set is_banned = p_banned,
         banned_reason = case when p_banned then nullif(trim(coalesce(p_reason, '')), '') end
   where id = p_user;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.admin_stats() from public, anon;
revoke execute on function public.admin_set_banned(uuid, boolean, text) from public, anon;
grant execute on function public.admin_stats(), public.admin_set_banned(uuid, boolean, text) to authenticated;
