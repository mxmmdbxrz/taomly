'use client';

import type { Database } from '@qo/shared';
import { useState } from 'react';

import { errorText, supabase } from '@/lib/supabase';
import { useLoad } from '@/lib/useLoad';

type Report = Database['public']['Functions']['admin_open_reports']['Returns'][number];

/** Reported content. One row per reported thing; 3 reports hide it automatically until you decide. */
export default function ReportsPage() {
  const [msg, setMsg] = useState<string | null>(null);
  const { data, error, loading, reload } = useLoad(async () => {
    const { data: d, error: e } = await supabase().rpc('admin_open_reports');
    if (e) throw e;
    const seen = new Set<string>();
    return d.filter((r) => {
      const k = `${r.target_type}:${r.target_id}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  });

  const act = async (r: Report, action: 'dismiss' | 'hide' | 'ban') => {
    if (action === 'ban' && !confirm('Hide this and ban its author?')) return;
    setMsg(null);
    const { error: e } = await supabase().rpc('admin_resolve_report', { p_report: r.id, p_action: action });
    if (e) setMsg(errorText(e));
    else reload();
  };

  return (
    <div className="stack">
      <div className="row spread">
        <h1>Reports</h1>
        <button className="btn secondary" onClick={reload}>
          Refresh
        </button>
      </div>
      {msg ? <p className="error">{msg}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {loading && !data ? <p className="muted">Loading…</p> : null}
      {data && data.length === 0 ? <p className="muted">No open reports. 🎉</p> : null}
      {data?.map((r) => (
        <div key={r.id} className="card stack">
          <div className="row">
            <span className="pill">{r.target_type}</span>
            <b>{r.reason}</b>
            <span className="pill amber">{r.report_count} report(s)</span>
            {r.is_hidden ? <span className="pill red">hidden / banned</span> : null}
          </div>
          <div>{r.preview ?? '—'}</div>
          {r.details ? <div className="muted">Reporter wrote: “{r.details}”</div> : null}
          <div className="muted">
            Author: {r.owner_name ?? '—'} · {new Date(r.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Tashkent' })}
          </div>
          <div className="row">
            <button className="btn secondary" onClick={() => void act(r, 'dismiss')}>
              It’s fine (show again)
            </button>
            {r.target_type !== 'user' ? (
              <button className="btn soft" onClick={() => void act(r, 'hide')}>
                Hide
              </button>
            ) : null}
            <button className="btn danger" onClick={() => void act(r, 'ban')}>
              Hide + ban author
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
