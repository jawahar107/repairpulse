import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import JobActions from '../components/JobActions.jsx';
import {
  Button, Card, CategoryPill, EmptyState, ReliabilityBadge, RequestStatusPill, Spinner, Stars, UrgencyPill,
} from '../components/ui.jsx';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/Toast.jsx';
import { TECH_STATUS } from '../data/categories.js';
import { useLive, useNow } from '../hooks/useLive.js';
import { dateKey, formatDateTime, formatHour, isWorkingNow, scheduleText } from '../lib/availability.js';
import { clock, osmLink, rupees, timeAgo } from '../lib/format.js';
import { ProfileForm } from './TechSetup.jsx';

const ACTIVE = ['accepted', 'on_the_way', 'in_progress'];

function AvailabilityToggle({ status, onChange, busy }) {
  const copy = {
    available: 'Accepting new jobs. Customers nearby see you as available.',
    busy: "On a job. You'll still get scheduled requests.",
    offline: "Not accepting jobs. You won't receive new requests.",
  };
  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        {Object.entries(TECH_STATUS).map(([k, s]) => (
          <button
            key={k}
            disabled={busy}
            onClick={() => onChange(k)}
            className={`flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-bold ring-1 transition ${
              status === k ? `${s.pill} ring-2` : 'bg-white text-slate-600 ring-slate-200 hover:ring-slate-300'
            }`}
            aria-pressed={status === k}
          >
            <span className={`h-3 w-3 rounded-full ${s.dot} ${status === k && k === 'available' ? 'animate-pulseDot' : ''}`} />
            {s.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-slate-600">{copy[status]}</p>
    </div>
  );
}

function JobCard({ r, tech, onChanged, now }) {
  const waiting = r.status === 'pending' ? (now - new Date(r.offeredAt).getTime()) / 1000 : null;
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryPill category={r.category} />
          <UrgencyPill urgency={r.urgency} />
          {r.status !== 'pending' && <RequestStatusPill status={r.status} />}
          {r.mode === 'direct' && r.status === 'pending' && <span className="text-xs font-semibold text-brand-700">Sent to you directly</span>}
        </div>
        <div className="text-right text-xs text-slate-500">
          <Link to={`/requests/${r.id}`} className="font-semibold text-brand-700 hover:underline">#{r.code}</Link>
          {waiting != null && <div className="font-mono text-sm font-bold text-slate-800">⏱ {clock(waiting)}</div>}
        </div>
      </div>
      <p className="mt-2 text-slate-900">{r.description}</p>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
        <span>📍 {r.distanceKm} km away</span>
        <span>🕑 {r.preferredType === 'now' ? 'Needed now' : formatDateTime(r.scheduledAt)}</span>
        <span>👤 {r.customer.name}</span>
        {r.customer.phone && <a className="font-semibold text-brand-700" href={`tel:${r.customer.phone}`}>📞 {r.customer.phone}</a>}
      </div>
      {r.address && (
        <p className="mt-1 text-sm text-slate-700">
          🏠 {r.address} · <a className="text-brand-700 underline" href={osmLink(r.lat, r.lng)} target="_blank" rel="noreferrer">Map ↗</a>
        </p>
      )}
      {r.proposal?.mine && <p className="mt-2 text-sm font-medium text-brand-700">You proposed {formatDateTime(r.proposal.at)} – waiting for the customer.</p>}
      {r.photoUrl && <img src={r.photoUrl} alt="Problem" className="mt-3 h-28 rounded-lg object-cover ring-1 ring-slate-200" />}
      <div className="mt-3">
        <JobActions request={r} tech={tech} onChanged={onChanged} compact />
      </div>
    </Card>
  );
}

function Earnings({ me, jobs }) {
  const now = new Date();
  const completed = jobs.filter((j) => j.status === 'completed' && j.amount != null);
  const sumSince = (days) => completed.filter((j) => now - new Date(j.completedAt) < days * 864e5).reduce((s, j) => s + j.amount, 0);
  const today = completed.filter((j) => dateKey(j.completedAt) === dateKey(now)).reduce((s, j) => s + j.amount, 0);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i);
    const total = completed.filter((j) => dateKey(j.completedAt) === dateKey(d)).reduce((s, j) => s + j.amount, 0);
    return { d, total };
  });
  const max = Math.max(1, ...days.map((x) => x.total));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['Today', today], ['Last 7 days', sumSince(7)], ['Last 30 days', sumSince(30)], ['All time', me.earnings]].map(([label, v]) => (
          <Card key={label} className="p-4">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="text-2xl font-extrabold tabular-nums text-slate-900">{rupees(v)}</p>
          </Card>
        ))}
      </div>
      <Card>
        <h3 className="font-bold text-slate-900">Earnings, last 7 days</h3>
        <p className="text-xs text-slate-500">Demo figures from completed jobs</p>
        <div className="mt-4 flex h-40 items-end gap-2 border-b border-slate-200">
          {days.map(({ d, total }) => (
            <div key={d.toISOString()} className="group relative flex h-full flex-1 flex-col items-center justify-end">
              <span className="pointer-events-none absolute -top-1 hidden -translate-y-full whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-xs text-white group-hover:block">
                {d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })}: {rupees(total)}
              </span>
              <div className="w-full max-w-10 rounded-t bg-brand-600 group-hover:bg-brand-700" style={{ height: `${(total / max) * 100}%`, minHeight: total ? 4 : 2 }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-2">
          {days.map(({ d }) => <span key={d.toISOString()} className="flex-1 text-center text-xs text-slate-500">{d.toLocaleDateString('en-IN', { weekday: 'short' })}</span>)}
        </div>
      </Card>
    </div>
  );
}

export default function TechDashboard() {
  const flash = useToast();
  const { refreshUser } = useAuth();
  const [me, setMe] = useState(null);
  const [incoming, setIncoming] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [tab, setTab] = useState('incoming');
  const [saving, setSaving] = useState(false);
  const now = useNow(1000);

  const loadRequests = useCallback(async () => {
    const [inc, assigned] = await Promise.all([api('/requests/incoming'), api('/requests/assigned')]);
    setIncoming(inc);
    setJobs(assigned);
  }, []);
  const load = useCallback(async () => {
    try {
      setMe(await api('/technicians/me'));
      await loadRequests();
    } catch (e) {
      flash(e.message, 'error');
    }
  }, [loadRequests, flash]);

  useEffect(() => {
    load();
  }, [load]);

  useLive('request:new', () => {
    loadRequests();
    setTab('incoming');
  });
  useLive('request:taken', (e) => setIncoming((list) => list.filter((r) => r.id !== e?.id)));
  useLive(['request:statusUpdated', 'request:accepted', 'request:rejected'], () => {
    loadRequests();
    api('/technicians/me').then(setMe).catch(() => {});
  });
  useLive('technician:updated', (u) => me && u?.id === me.id && setMe((m) => ({ ...m, status: u.status, statusUpdatedAt: u.statusUpdatedAt })));

  const changeStatus = async (status) => {
    setSaving(true);
    try {
      const r = await api('/technicians/availability', { method: 'PATCH', body: { status } });
      setMe((m) => ({ ...m, ...r }));
      flash(`You're now ${TECH_STATUS[status].label.toLowerCase()}.`);
    } catch (e) {
      flash(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!me) return <Spinner />;

  const active = jobs.filter((j) => ACTIVE.includes(j.status));
  const todayKey = dateKey(new Date());
  const today = jobs
    .filter((j) => j.scheduledAt && dateKey(j.scheduledAt) === todayKey && j.status !== 'cancelled')
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
  const history = jobs.filter((j) => !ACTIVE.includes(j.status));
  const completedCount = jobs.filter((j) => j.status === 'completed').length;

  const TABS = [
    ['incoming', `New requests`, incoming.length],
    ['active', 'Accepted jobs', active.length],
    ['today', "Today's schedule", today.length],
    ['history', 'Job history', null],
    ['earnings', 'Earnings', null],
    ['profile', 'Profile & schedule', null],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Hi, {me.name.split(' ')[0]} 👋</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <Stars value={me.rating} count={me.ratingCount} />
            <ReliabilityBadge reliability={me.reliability} />
            <span>{scheduleText(me.schedule)}{isWorkingNow(me.schedule) ? '' : ' · outside working hours now'}</span>
          </div>
        </div>
        <Button as={Link} to={`/technicians/${me.id}`} variant="secondary" size="sm">View public profile</Button>
      </div>

      <Card>
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-slate-900">Your availability</h2>
          <span className="text-xs text-slate-500">Updated {timeAgo(me.statusUpdatedAt)} · customers see changes instantly</span>
        </div>
        <div className="mt-3"><AvailabilityToggle status={me.status} onChange={changeStatus} busy={saving} /></div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['New requests', incoming.length, incoming.length ? 'text-rose-600' : ''],
          ['Active jobs', active.length, ''],
          ['Completed jobs', me.completedJobs, ''],
          ['Earnings (all time)', rupees(me.earnings), ''],
        ].map(([label, v, cls]) => (
          <Card key={label} className="p-4">
            <p className="text-xs text-slate-500">{label}</p>
            <p className={`text-2xl font-extrabold tabular-nums text-slate-900 ${cls}`}>{v}</p>
          </Card>
        ))}
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
        {TABS.map(([k, label, count]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold ${tab === k ? 'bg-white shadow-sm' : 'text-slate-600'}`}>
            {label}
            {count ? <span className={`rounded-full px-1.5 text-xs ${k === 'incoming' ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-700'}`}>{count}</span> : null}
          </button>
        ))}
      </div>

      {tab === 'incoming' &&
        (incoming.length === 0 ? (
          <EmptyState icon="📭" title="No new requests right now">
            {me.status === 'available' ? 'New nearby requests will pop up here instantly.' : "Switch to Available to receive requests that are needed right now."}
          </EmptyState>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">{incoming.map((r) => <JobCard key={r.id} r={r} tech={me} onChanged={load} now={now} />)}</div>
        ))}

      {tab === 'active' &&
        (active.length === 0 ? (
          <EmptyState icon="🧰" title="No accepted jobs" />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">{active.map((r) => <JobCard key={r.id} r={r} tech={me} onChanged={load} now={now} />)}</div>
        ))}

      {tab === 'today' && (
        <Card>
          <h2 className="font-bold text-slate-900">Today · {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          <p className="text-sm text-slate-500">
            {me.schedule.days.includes(new Date().getDay()) ? `Working hours ${formatHour(me.schedule.start)} – ${formatHour(me.schedule.end % 24)}` : 'Not a working day'}
          </p>
          {today.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No jobs scheduled for today.</p>
          ) : (
            <ol className="mt-4 divide-y divide-slate-100">
              {today.map((j) => (
                <li key={j.id} className="flex items-center gap-4 py-3">
                  <span className="w-20 shrink-0 font-mono text-sm font-bold text-slate-900">{new Date(j.scheduledAt).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}</span>
                  <div className="min-w-0 flex-1">
                    <Link to={`/requests/${j.id}`} className="font-semibold text-slate-900 hover:text-brand-700">{j.customer.name} · {j.description}</Link>
                    <p className="truncate text-xs text-slate-500">{j.address}</p>
                  </div>
                  <RequestStatusPill status={j.status} />
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}

      {tab === 'history' &&
        (history.length === 0 ? (
          <EmptyState icon="📜" title="No past jobs yet" />
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-4 py-3">Request</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Amount</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((j) => (
                  <tr key={j.id}>
                    <td className="px-4 py-3"><Link to={`/requests/${j.id}`} className="font-semibold text-brand-700">#{j.code}</Link><div className="text-xs text-slate-500">{j.categoryLabel}</div></td>
                    <td className="px-4 py-3">{j.customer.name}</td>
                    <td className="px-4 py-3 text-slate-600">{new Date(j.completedAt || j.cancelledAt || j.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</td>
                    <td className="px-4 py-3"><RequestStatusPill status={j.status} /></td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">{j.amount != null ? rupees(j.amount) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        ))}

      {tab === 'earnings' && <Earnings me={me} jobs={jobs} />}

      {tab === 'profile' && (
        <ProfileForm
          initial={me}
          onSaved={(saved) => {
            setMe(saved);
            refreshUser();
            flash('Profile updated.');
          }}
        />
      )}

      <p className="text-center text-xs text-slate-400">{completedCount} jobs completed through RepairPulse</p>
    </div>
  );
}
