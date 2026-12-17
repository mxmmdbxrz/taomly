'use client';

import { formatUzPhone } from '@qo/shared';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';

import { errorText, supabase } from '@/lib/supabase';
import { useLoad } from '@/lib/useLoad';

const publicUrl = (bucket: string, path: string) => supabase().storage.from(bucket).getPublicUrl(path).data.publicUrl;

/** One cook application: details, private address, phone, ID document, approve / reject / verify / ban. */
export default function CookDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const { data, error, loading, reload } = useLoad(async () => {
    const sb = supabase();
    const { data: c, error: e } = await sb
      .from('cooks')
      .select('*, profiles!cooks_id_fkey(full_name, is_banned, banned_reason), cook_private(*), cook_photos(*), cook_documents(*)')
      .eq('id', id)
      .maybeSingle();
    if (e) throw e;
    if (!c) return null;
    const { data: phone } = await sb.rpc('admin_get_phone', { p_user: id });
    // ID documents live in a private bucket: 5-minute links.
    const docs = await Promise.all(
      c.cook_documents.map(async (d) => {
        const { data: s } = await sb.storage.from('cook-documents').createSignedUrl(d.storage_path, 300);
        return { id: d.id, kind: d.kind, url: s?.signedUrl ?? null };
      }),
    );
    return { c, phone: phone as string | null, docs };
  }, [id]);

  const run = async (fn: () => PromiseLike<{ error: unknown }>, done: string) => {
    setBusy(true);
    setMsg(null);
    const { error: e } = await fn();
    setBusy(false);
    if (e) setMsg(errorText(e));
    else {
      setMsg(done);
      reload();
    }
  };

  if (loading && !data) return <p className="muted">Loading…</p>;
  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Not found.</p>;
  const { c, phone, docs } = data;
  const sb = supabase();

  return (
    <div className="stack">
      <Link href="/admin/cooks">← Cooks</Link>
      <div className="row spread">
        <h1>{c.display_name}</h1>
        <div className="row">
          <span className="pill">{c.status}</span>
          {c.is_verified ? <span className="pill green">verified</span> : null}
          {c.profiles?.is_banned ? <span className="pill red">banned</span> : null}
        </div>
      </div>

      <div className="card stack">
        <div>
          <b>Owner:</b> {c.profiles?.full_name ?? '—'} · <b>Phone:</b>{' '}
          {phone ? <a href={`tel:${phone}`}>{formatUzPhone(phone)}</a> : '—'}
        </div>
        {c.bio ? <div>{c.bio}</div> : null}
        <div>
          <b>Private address:</b>{' '}
          {c.cook_private ? `${c.cook_private.address_line} (${c.cook_private.lat}, ${c.cook_private.lng})` : '—'}
        </div>
        <div className="muted">
          Pickup: {c.offers_pickup ? 'yes' : 'no'} · Delivery: {c.offers_delivery ? `yes, ${c.delivery_fee} so‘m` : 'no'} ·
          Orders done: {c.completed_orders}
        </div>
        {c.rejection_reason ? <div className="error">Last rejection: {c.rejection_reason}</div> : null}
      </div>

      <div className="card stack">
        <h3>ID document (private)</h3>
        {docs.length === 0 ? <p className="muted">No document uploaded.</p> : null}
        <div className="row">
          {docs.map((d) =>
            d.url ? (
              <a key={d.id} href={d.url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.url} alt={d.kind} style={{ width: 220, borderRadius: 12 }} />
              </a>
            ) : null,
          )}
        </div>
        <h3>Kitchen photos</h3>
        <div className="row">
          {c.cook_photos.length === 0 ? <p className="muted">No photos.</p> : null}
          {c.cook_photos.map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p.id} src={publicUrl('cook-photos', p.storage_path)} alt="" style={{ width: 160, borderRadius: 12 }} />
          ))}
        </div>
      </div>

      <div className="card stack">
        <h3>Decision</h3>
        <textarea
          rows={2}
          placeholder="Reason (needed to reject or ban), e.g. the document photo is blurry"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <div className="row">
          <button
            className="btn"
            disabled={busy || c.status === 'approved'}
            onClick={() => void run(() => sb.rpc('admin_review_cook', { p_cook: c.id, p_approve: true }), 'Approved.')}
          >
            Approve
          </button>
          <button
            className="btn secondary"
            disabled={busy || reason.trim().length < 3}
            onClick={() =>
              void run(() => sb.rpc('admin_review_cook', { p_cook: c.id, p_approve: false, p_reason: reason.trim() }), 'Returned to the cook.')
            }
          >
            Reject with reason
          </button>
          <button
            className="btn soft"
            disabled={busy}
            onClick={() =>
              void run(() => sb.rpc('admin_set_cook_verified', { p_cook: c.id, p_verified: !c.is_verified }), 'Badge updated.')
            }
          >
            {c.is_verified ? 'Remove “Verified”' : 'Give “Verified”'}
          </button>
          {c.profiles?.is_banned ? (
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => void run(() => sb.rpc('admin_set_banned', { p_user: c.id, p_banned: false }), 'Unbanned.')}
            >
              Unban
            </button>
          ) : (
            <button
              className="btn danger"
              disabled={busy || reason.trim().length < 3}
              onClick={() =>
                confirm('Ban this account? They will be signed out and cannot use Taomly.') &&
                void run(() => sb.rpc('admin_set_banned', { p_user: c.id, p_banned: true, p_reason: reason.trim() }), 'Banned.')
              }
            >
              Ban account
            </button>
          )}
        </div>
        {msg ? <p className="muted">{msg}</p> : null}
      </div>
    </div>
  );
}
