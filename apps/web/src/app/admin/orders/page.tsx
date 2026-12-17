'use client';

import { formatSom } from '@qo/shared';
import { useState } from 'react';

import { supabase } from '@/lib/supabase';
import { useLoad } from '@/lib/useLoad';

/** Latest orders (read-only). Search by the 6-letter order code. */
export default function OrdersPage() {
  const [code, setCode] = useState('');
  const search = code.trim().toUpperCase();
  const { data, error, loading } = useLoad(async () => {
    let q = supabase()
      .from('orders')
      .select('id, code, status, fulfillment, payment_method, total, commission_amount, slot_start, created_at, cooks(display_name), cancel_reason')
      .order('created_at', { ascending: false })
      .limit(100);
    if (search.length === 6) q = q.eq('code', search);
    const { data: d, error: e } = await q;
    if (e) throw e;
    return d;
  }, [search.length === 6 ? search : '']);

  return (
    <div className="stack">
      <h1>Orders</h1>
      <input
        placeholder="Order code, e.g. K7M3QD"
        value={code}
        maxLength={6}
        onChange={(e) => setCode(e.target.value)}
        style={{ maxWidth: 260 }}
      />
      {error ? <p className="error">{error}</p> : null}
      {loading && !data ? <p className="muted">Loading…</p> : null}
      {data && data.length === 0 ? <p className="muted">No orders.</p> : null}
      {data && data.length > 0 ? (
        <table>
          <thead>
            <tr>
              <th>Code</th>
              <th>Cook</th>
              <th>Status</th>
              <th>Total</th>
              <th>Commission</th>
              <th>For</th>
            </tr>
          </thead>
          <tbody>
            {data.map((o) => (
              <tr key={o.id}>
                <td>
                  <b>{o.code}</b>
                  <div className="muted">
                    {o.fulfillment} · {o.payment_method}
                  </div>
                </td>
                <td>{o.cooks?.display_name ?? '—'}</td>
                <td>
                  <span className={`pill ${o.status === 'delivered' ? 'green' : ['rejected', 'cancelled', 'expired'].includes(o.status) ? 'red' : ''}`}>
                    {o.status}
                  </span>
                  {o.cancel_reason ? <div className="muted">{o.cancel_reason}</div> : null}
                </td>
                <td>{formatSom(o.total, 'en')}</td>
                <td>{formatSom(o.commission_amount, 'en')}</td>
                <td>{new Date(o.slot_start).toLocaleString('en-GB', { timeZone: 'Asia/Tashkent' })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
  );
}
