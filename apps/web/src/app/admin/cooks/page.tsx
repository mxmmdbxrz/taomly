'use client';

import type { Enums } from '@qo/shared';
import Link from 'next/link';
import { useState } from 'react';

import { supabase } from '@/lib/supabase';
import { useLoad } from '@/lib/useLoad';

const STATUSES: Enums<'cook_status'>[] = ['pending', 'approved', 'rejected', 'suspended'];

export default function CooksPage() {
  const [status, setStatus] = useState<Enums<'cook_status'>>('pending');
  const { data, error, loading } = useLoad(async () => {
    const { data: d, error: e } = await supabase()
      .from('cooks')
      .select('id, display_name, status, is_verified, rating_avg, rating_count, completed_orders, created_at, profiles!cooks_id_fkey(full_name)')
      .eq('status', status)
      .order('created_at', { ascending: status === 'pending' });
    if (e) throw e;
    return d;
  }, [status]);

  return (
    <div className="stack">
      <h1>Cooks</h1>
      <div className="row">
        {STATUSES.map((s) => (
          <button key={s} className={`btn ${s === status ? '' : 'secondary'}`} onClick={() => setStatus(s)}>
            {s}
          </button>
        ))}
      </div>
      {error ? <p className="error">{error}</p> : null}
      {loading && !data ? <p className="muted">Loading…</p> : null}
      {data && data.length === 0 ? <p className="muted">Nobody here.</p> : null}
      {data && data.length > 0 ? (
        <table>
          <thead>
            <tr>
              <th>Kitchen</th>
              <th>Owner</th>
              <th>Rating</th>
              <th>Orders</th>
              <th>Applied</th>
            </tr>
          </thead>
          <tbody>
            {data.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link href={`/admin/cooks/${c.id}`}>{c.display_name}</Link>{' '}
                  {c.is_verified ? <span className="pill green">verified</span> : null}
                </td>
                <td>{c.profiles?.full_name ?? '—'}</td>
                <td>{c.rating_count ? `★ ${Number(c.rating_avg).toFixed(1)} (${c.rating_count})` : '—'}</td>
                <td>{c.completed_orders}</td>
                <td>{new Date(c.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Tashkent' })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
  );
}
