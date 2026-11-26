import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, EmptyState, RequestStatusPill, Spinner, UrgencyPill } from '../components/ui.jsx';
import { api } from '../api.js';
import { ACTIVE_STATUSES, CATEGORIES } from '../data/categories.js';
import { useLive } from '../hooks/useLive.js';
import { formatDateTime } from '../lib/availability.js';
import { formatDate, rupees, timeAgo } from '../lib/format.js';

export default function MyRequests() {
  const [list, setList] = useState(null);
  const [tab, setTab] = useState('active');
  const load = useCallback(() => api('/requests/my').then(setList).catch(() => setList([])), []);
  useEffect(() => {
    load();
  }, [load]);
  useLive(['request:statusUpdated', 'request:accepted', 'request:rejected'], load);

  if (!list) return <Spinner />;
  const active = list.filter((r) => ACTIVE_STATUSES.includes(r.status) || r.status === 'rejected');
  const history = list.filter((r) => !active.includes(r));
  const shown = tab === 'active' ? active : history;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">My repair requests</h1>
          <p className="text-sm text-slate-500">Track active repairs and revisit your repair service history.</p>
        </div>
        <Button as={Link} to="/request/new">+ New request</Button>
      </div>

      <div className="flex gap-1 rounded-xl bg-slate-100 p-1 sm:w-fit">
        {[['active', `Active (${active.length})`], ['history', `Service history (${history.length})`]].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold ${tab === k ? 'bg-white shadow-sm' : 'text-slate-600'}`}>{label}</button>
        ))}
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={tab === 'active' ? '🛠️' : '📜'} title={tab === 'active' ? 'No active requests' : 'No past repairs yet'}>
          {tab === 'active' && <Link to="/" className="font-semibold text-brand-700 underline">Find a technician</Link>}
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {shown.map((r) => (
            <li key={r.id}>
              <Link to={`/requests/${r.id}`} className="flex gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition hover:ring-brand-300">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-slate-100 text-2xl">{CATEGORIES[r.category].emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{CATEGORIES[r.category].label}</span>
                    <span className="text-xs text-slate-400">#{r.code}</span>
                    <RequestStatusPill status={r.status} />
                    <UrgencyPill urgency={r.urgency} />
                    {r.proposal && r.status === 'pending' && <span className="text-xs font-semibold text-brand-700">New time proposed – respond</span>}
                    {r.status === 'completed' && !r.reviewed && <span className="text-xs font-semibold text-amber-700">★ Rate your technician</span>}
                  </div>
                  <p className="truncate text-sm text-slate-600">{r.description}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {r.technician ? `Technician: ${r.technician.name} · ` : ''}
                    {r.status === 'completed'
                      ? `Service completed: ${formatDate(r.completedAt)}${r.amount != null ? ` · ${rupees(r.amount)}` : ''}`
                      : r.preferredType === 'scheduled'
                        ? `Scheduled: ${formatDateTime(r.scheduledAt)}`
                        : `Requested ${timeAgo(r.createdAt)}`}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
