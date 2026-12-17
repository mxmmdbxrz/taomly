'use client';

import { formatSom } from '@qo/shared';
import Link from 'next/link';

import { supabase } from '@/lib/supabase';
import { useLoad } from '@/lib/useLoad';

interface Stats {
  pending_cooks: number;
  active_cooks: number;
  open_reports: number;
  open_disputes: number;
  orders_today: number;
  orders_week: number;
  delivered_week: number;
  sales_week: number;
  commission_week: number;
  buyers_total: number;
}

export default function Dashboard() {
  const { data, error, loading, reload } = useLoad(async () => {
    const { data: d, error: e } = await supabase().rpc('admin_stats');
    if (e) throw e;
    return d as unknown as Stats;
  });

  if (loading && !data) return <p className="muted">Loading…</p>;
  if (error) return <p className="error">{error}</p>;
  if (!data) return null;

  const todo = [
    { n: data.pending_cooks, label: 'cook applications waiting', href: '/admin/cooks' },
    { n: data.open_reports, label: 'open reports', href: '/admin/reports' },
    { n: data.open_disputes, label: 'order problems', href: '/admin/disputes' },
  ];
  const tiles = [
    { label: 'Orders today', value: String(data.orders_today) },
    { label: 'Orders (7 days)', value: String(data.orders_week) },
    { label: 'Delivered (7 days)', value: String(data.delivered_week) },
    { label: 'Food sales (7 days)', value: formatSom(data.sales_week, 'en') },
    { label: 'Commission (7 days)', value: formatSom(data.commission_week, 'en') },
    { label: 'Active cooks', value: String(data.active_cooks) },
    { label: 'Accounts', value: String(data.buyers_total) },
  ];

  return (
    <div className="stack">
      <div className="row spread">
        <h1>Dashboard</h1>
        <button className="btn secondary" onClick={reload}>
          Refresh
        </button>
      </div>

      <div className="card stack">
        <h3>To do</h3>
        {todo.map((t) => (
          <Link key={t.href} href={t.href} className="row" style={{ textDecoration: 'none', color: 'inherit' }}>
            <span className={`pill ${t.n > 0 ? 'amber' : 'green'}`}>{t.n}</span> {t.label}
          </Link>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
        {tiles.map((t) => (
          <div key={t.label} className="card">
            <div className="muted">{t.label}</div>
            <div style={{ fontSize: 26, fontWeight: 700 }}>{t.value}</div>
          </div>
        ))}
      </div>
      <p className="muted">Days are counted in Uzbekistan time. Sales and commission include delivered orders only.</p>
    </div>
  );
}
