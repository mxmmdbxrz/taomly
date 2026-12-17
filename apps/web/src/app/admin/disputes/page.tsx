'use client';

import { formatSom } from '@qo/shared';
import type { Database } from '@qo/shared';
import { useState } from 'react';

import { errorText, supabase } from '@/lib/supabase';
import { useLoad } from '@/lib/useLoad';

type Dispute = Database['public']['Functions']['admin_open_disputes']['Returns'][number];

/** Order problems. Call both sides, then write down what was decided. */
export default function DisputesPage() {
  const { data, error, loading, reload } = useLoad(async () => {
    const { data: d, error: e } = await supabase().rpc('admin_open_disputes');
    if (e) throw e;
    return d;
  });

  return (
    <div className="stack">
      <div className="row spread">
        <h1>Order problems</h1>
        <button className="btn secondary" onClick={reload}>
          Refresh
        </button>
      </div>
      <p className="muted">
        Cash orders: a refund means the cook gives the money back to the buyer; write how and when in the decision.
      </p>
      {error ? <p className="error">{error}</p> : null}
      {loading && !data ? <p className="muted">Loading…</p> : null}
      {data && data.length === 0 ? <p className="muted">No open problems. 🎉</p> : null}
      {data?.map((d) => <DisputeCard key={d.id} d={d} onDone={reload} />)}
    </div>
  );
}

function DisputeCard({ d, onDone }: { d: Dispute; onDone: () => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const close = async (status: 'resolved_refund' | 'resolved_no_refund' | 'closed') => {
    setBusy(true);
    setMsg(null);
    const { error } = await supabase().rpc('admin_resolve_dispute', { p_dispute: d.id, p_status: status, p_resolution: text });
    setBusy(false);
    if (error) setMsg(errorText(error));
    else onDone();
  };

  return (
    <div className="card stack">
      <div className="row spread">
        <b>
          Order #{d.order_code} · {formatSom(d.order_total, 'en')} · {d.payment_method}
        </b>
        <span className="pill">{d.order_status}</span>
      </div>
      <div className="muted">
        Cook: {d.cook_name ?? '—'} · Buyer: {d.buyer_name ?? '—'} · Opened by {d.opened_by_name ?? '—'} (
        {d.opened_by_cook ? 'cook' : 'buyer'}) · {new Date(d.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Tashkent' })}
      </div>
      <div>“{d.reason}”</div>
      <textarea rows={2} placeholder="Decision, e.g. cook refunded 40 000 so‘m in cash" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="row">
        <button className="btn" disabled={busy || text.trim().length < 3} onClick={() => void close('resolved_refund')}>
          Resolved: refund
        </button>
        <button className="btn secondary" disabled={busy || text.trim().length < 3} onClick={() => void close('resolved_no_refund')}>
          Resolved: no refund
        </button>
        <button className="btn ghost" disabled={busy || text.trim().length < 3} onClick={() => void close('closed')}>
          Close (no action)
        </button>
      </div>
      {msg ? <p className="error">{msg}</p> : null}
    </div>
  );
}
