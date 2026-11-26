import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, RequestStatusPill, Spinner, TechStatusPill } from '../components/ui.jsx';
import { api } from '../api.js';
import { useToast } from '../context/Toast.jsx';
import { CATEGORIES, REQUEST_STATUS } from '../data/categories.js';
import { useLive } from '../hooks/useLive.js';
import { timeAgo } from '../lib/format.js';

function Bars({ data, labels }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map((e) => e[1]));
  return (
    <ul className="space-y-2">
      {entries.map(([k, n]) => (
        <li key={k} className="grid grid-cols-[150px_1fr_36px] items-center gap-2 text-sm" title={`${labels(k)}: ${n}`}>
          <span className="truncate text-slate-700">{labels(k)}</span>
          <span className="h-3 overflow-hidden rounded bg-slate-100"><span className="block h-full rounded-r bg-brand-600" style={{ width: `${(n / max) * 100}%` }} /></span>
          <span className="text-right font-semibold tabular-nums">{n}</span>
        </li>
      ))}
    </ul>
  );
}

export default function Admin() {
  const flash = useToast();
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [techs, setTechs] = useState(null);
  const [requests, setRequests] = useState(null);
  const [users, setUsers] = useState(null);

  const load = () => {
    api('/admin/overview').then(setOverview).catch((e) => flash(e.message, 'error'));
    api('/admin/technicians').then(setTechs).catch(() => {});
    api('/admin/requests').then(setRequests).catch(() => {});
    api('/admin/users').then(setUsers).catch(() => {});
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps
  useLive('technician:updated', (u) => u?.id && setTechs((list) => list?.map((t) => (t.id === u.id ? { ...t, status: u.status } : t))));

  const verify = async (t, key) => {
    try {
      const updated = await api(`/admin/technicians/${t.id}/verification`, { method: 'PATCH', body: { [key]: !t.verification[key] } });
      setTechs((list) => list.map((x) => (x.id === t.id ? updated : x)));
    } catch (e) {
      flash(e.message, 'error');
    }
  };
  const toggleBan = async (userId, banned) => {
    try {
      await api(`/admin/users/${userId}`, { method: 'PATCH', body: { banned } });
      flash(banned ? 'User suspended.' : 'User restored.');
      load();
    } catch (e) {
      flash(e.message, 'error');
    }
  };

  if (!overview) return <Spinner />;
  const ts = overview.technicianStatus;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">Admin dashboard</h1>
      <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 sm:w-fit">
        {[['overview', 'Overview'], ['technicians', 'Technicians'], ['requests', 'Requests'], ['users', 'Users']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold ${tab === k ? 'bg-white shadow-sm' : 'text-slate-600'}`}>{l}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {[
              ['Customers', overview.users.customer ?? 0],
              ['Technicians', overview.users.technician ?? 0],
              ['Available now', ts.available ?? 0],
              ['Requests (30 days)', overview.requests30d],
              ['Avg. time to accept', overview.avgMinutesToAccept != null ? `${overview.avgMinutesToAccept} min` : '—'],
            ].map(([label, v]) => (
              <Card key={label} className="p-4">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="text-2xl font-extrabold tabular-nums text-slate-900">{v}</p>
              </Card>
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="mb-3 font-bold text-slate-900">Requests by status (30 days)</h2>
              <Bars data={overview.byStatus} labels={(k) => REQUEST_STATUS[k]?.label ?? k} />
            </Card>
            <Card>
              <h2 className="mb-3 font-bold text-slate-900">Requests by service (30 days)</h2>
              <Bars data={overview.byCategory} labels={(k) => CATEGORIES[k].label} />
            </Card>
          </div>
        </>
      )}

      {tab === 'technicians' && (
        <Card className="overflow-x-auto p-0">
          {!techs ? <Spinner /> : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-4 py-3">Technician</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Reliability</th><th className="px-4 py-3">Jobs</th><th className="px-4 py-3">Verification</th><th className="px-4 py-3" /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {techs.map((t) => (
                  <tr key={t.id} className={t.banned ? 'opacity-50' : ''}>
                    <td className="px-4 py-3">
                      <Link to={`/technicians/${t.id}`} className="font-semibold text-slate-900 hover:text-brand-700">{t.name}</Link>
                      <div className="text-xs text-slate-500">{t.email} · {t.areaName}</div>
                    </td>
                    <td className="px-4 py-3"><TechStatusPill status={t.status} /></td>
                    <td className="px-4 py-3 font-semibold tabular-nums">{t.reliability.score} <span className="text-xs font-normal text-slate-500">★ {t.rating}</span></td>
                    <td className="px-4 py-3 tabular-nums">{t.completedJobs} done · {t.cancelledJobs} cancelled</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {[['id', 'ID'], ['background', 'Background'], ['certified', 'Certified']].map(([k, l]) => (
                          <button key={k} onClick={() => verify(t, k)} className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${t.verification[k] ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'text-slate-500 ring-slate-200'}`}>
                            {t.verification[k] ? '✔' : '+'} {l}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button className={`text-xs font-semibold ${t.banned ? 'text-emerald-700' : 'text-rose-600'}`} onClick={() => toggleBan(t.userId, !t.banned)}>{t.banned ? 'Restore' : 'Suspend'}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {tab === 'requests' && (
        <Card className="overflow-x-auto p-0">
          {!requests ? <Spinner /> : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-4 py-3">Request</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Technician</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Created</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3"><Link to={`/requests/${r.id}`} className="font-semibold text-brand-700">#{r.code}</Link><div className="text-xs text-slate-500">{r.categoryLabel} · {r.mode}</div></td>
                    <td className="px-4 py-3">{r.customer.name}</td>
                    <td className="px-4 py-3">{r.technician?.name ?? <span className="text-slate-400">—</span>}</td>
                    <td className="px-4 py-3"><RequestStatusPill status={r.status} /></td>
                    <td className="px-4 py-3 text-slate-600">{timeAgo(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {tab === 'users' && (
        <Card className="overflow-x-auto p-0">
          {!users ? <Spinner /> : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3" /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className={u.banned ? 'opacity-50' : ''}>
                    <td className="px-4 py-3"><span className="font-semibold">{u.name}</span><div className="text-xs text-slate-500">{u.email}</div></td>
                    <td className="px-4 py-3 capitalize">{u.role}</td>
                    <td className="px-4 py-3">{u.phone}</td>
                    <td className="px-4 py-3 text-slate-600">{timeAgo(u.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      {u.role !== 'admin' && (
                        <button className={`text-xs font-semibold ${u.banned ? 'text-emerald-700' : 'text-rose-600'}`} onClick={() => toggleBan(u.id, !u.banned)}>{u.banned ? 'Restore' : 'Suspend'}</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
    </div>
  );
}
