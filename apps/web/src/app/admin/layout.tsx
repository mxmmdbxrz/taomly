'use client';

import { formatLocalDigitsAsTyped, formatUzPhone, phoneSchema } from '@qo/shared';
import type { Session } from '@supabase/supabase-js';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';

import { errorText, supabase } from '@/lib/supabase';

import styles from './admin.module.css';

/** Signs out of THIS browser only (the default would also sign the admin out of the phone app). */
const signOutHere = () => supabase().auth.signOut({ scope: 'local' });

const NAV = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/cooks', label: 'Cooks' },
  { href: '/admin/reports', label: 'Reports' },
  { href: '/admin/disputes', label: 'Problems' },
  { href: '/admin/reviews', label: 'Reviews' },
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/words', label: 'Bad words' },
];

/**
 * Admin area shell: sign in with phone + SMS code, then check the account is an admin.
 * (The database refuses non-admins anyway; this only decides what to show.)
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const sb = supabase();
    void sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setIsAdmin(null);
      return;
    }
    void supabase()
      .rpc('am_i_admin')
      .then(({ data }) => setIsAdmin(data === true));
  }, [session]);

  if (session === undefined || (session && isAdmin === null)) return <p className={styles.center}>Loading…</p>;
  if (!session) return <Login />;
  if (!isAdmin) {
    return (
      <div className={styles.center}>
        <div className="card stack">
          <h2>Not an admin</h2>
          <p className="muted">
            {formatUzPhone(session.user.phone ? `+${session.user.phone.replace(/^\+/, '')}` : '')} is signed in but is not an admin.
          </p>
          <button className="btn secondary" onClick={() => void signOutHere()}>
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <aside className={styles.side}>
        <div className={styles.brand}>
          <span className={styles.mark}>T</span> Taomly <span className="pill">admin</span>
        </div>
        <nav className={styles.nav}>
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={styles.link}
              aria-current={(n.href === '/admin' ? pathname === n.href : pathname.startsWith(n.href)) ? 'page' : undefined}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <button className="btn ghost" onClick={() => void signOutHere()}>
          Sign out
        </button>
      </aside>
      <main className={styles.main}>{children}</main>
    </div>
  );
}

function Login() {
  const [digits, setDigits] = useState('');
  const [phone, setPhone] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendCode = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = phoneSchema.safeParse(digits);
    if (!parsed.success) {
      setError('Enter the 9 digits after +998.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await supabase().auth.signInWithOtp({ phone: parsed.data, options: { channel: 'sms' } });
    setBusy(false);
    if (err) setError(errorText(err));
    else setPhone(parsed.data);
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    if (!phone) return;
    setBusy(true);
    setError(null);
    const { error: err } = await supabase().auth.verifyOtp({ phone, token: code.trim(), type: 'sms' });
    setBusy(false);
    if (err) setError('Wrong or expired code.');
  };

  return (
    <div className={styles.center}>
      <div className={`card stack ${styles.login}`}>
        <div className={styles.brand}>
          <span className={styles.mark}>T</span> Taomly <span className="pill">admin</span>
        </div>
        {!phone ? (
          <form className="stack" onSubmit={(e) => void sendCode(e)}>
            <label htmlFor="phone">Phone number</label>
            <div className="row">
              <span className="muted">+998</span>
              <input
                id="phone"
                inputMode="tel"
                autoComplete="tel"
                placeholder="90 123 45 67"
                value={formatLocalDigitsAsTyped(digits)}
                onChange={(e) => setDigits(e.target.value.replace(/\D/g, '').slice(0, 9))}
                style={{ flex: 1, width: 'auto' }}
                autoFocus
              />
            </div>
            <button className="btn" disabled={busy}>
              Send SMS code
            </button>
          </form>
        ) : (
          <form className="stack" onSubmit={(e) => void verify(e)}>
            <label htmlFor="code">Code sent to {formatUzPhone(phone)}</label>
            <input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              autoFocus
            />
            <button className="btn" disabled={busy || code.length !== 6}>
              Sign in
            </button>
            <button type="button" className="btn ghost" onClick={() => setPhone(null)}>
              Change number
            </button>
          </form>
        )}
        {error ? <p className="error">{error}</p> : null}
      </div>
    </div>
  );
}
