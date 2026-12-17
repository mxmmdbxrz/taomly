'use client';

import { useState } from 'react';

import { errorText, supabase } from '@/lib/supabase';
import { useLoad } from '@/lib/useLoad';

/** Latest reviews (including hidden ones). Hide or show any of them. */
export default function ReviewsPage() {
  const [msg, setMsg] = useState<string | null>(null);
  const { data, error, loading, reload } = useLoad(async () => {
    const { data: d, error: e } = await supabase()
      .from('reviews')
      .select('id, rating, comment, reviewer_name, is_hidden, created_at, cooks(display_name), review_photos(id)')
      .order('created_at', { ascending: false })
      .limit(100);
    if (e) throw e;
    return d;
  });

  const toggle = async (id: string, hidden: boolean) => {
    setMsg(null);
    const { error: e } = await supabase().rpc('admin_set_review_hidden', { p_review: id, p_hidden: hidden });
    if (e) setMsg(errorText(e));
    else reload();
  };

  return (
    <div className="stack">
      <h1>Reviews</h1>
      {msg ? <p className="error">{msg}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {loading && !data ? <p className="muted">Loading…</p> : null}
      {data && data.length === 0 ? <p className="muted">No reviews yet.</p> : null}
      {data && data.length > 0 ? (
        <table>
          <thead>
            <tr>
              <th>Stars</th>
              <th>Review</th>
              <th>Cook</th>
              <th>When</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.id} style={r.is_hidden ? { opacity: 0.55 } : undefined}>
                <td>{'★'.repeat(r.rating)}</td>
                <td>
                  {r.comment ?? <span className="muted">(no text)</span>}
                  <div className="muted">
                    {r.reviewer_name || 'Customer'}
                    {r.review_photos.length ? ` · ${r.review_photos.length} photo(s)` : ''}
                  </div>
                </td>
                <td>{r.cooks?.display_name ?? '—'}</td>
                <td>{new Date(r.created_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Tashkent' })}</td>
                <td>
                  <button className={`btn ${r.is_hidden ? 'secondary' : 'soft'}`} onClick={() => void toggle(r.id, !r.is_hidden)}>
                    {r.is_hidden ? 'Show' : 'Hide'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
  );
}
