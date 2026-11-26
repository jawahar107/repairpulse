import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Avatar, Button, Card, EmptyState, ReliabilityBadge, Spinner, Stars, TechStatusPill } from '../components/ui.jsx';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { CATEGORIES } from '../data/categories.js';
import { useLive } from '../hooks/useLive.js';
import { formatDay, formatHour, isWorkingNow, nextDays, scheduleText, slotsForDate } from '../lib/availability.js';
import { formatDate, rupees, timeAgo } from '../lib/format.js';

export function ReliabilityBreakdown({ reliability }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <h3 className="font-bold text-slate-900">Reliability score</h3>
        <span className="text-2xl font-extrabold text-slate-900">{reliability.score}<span className="text-sm font-medium text-slate-500">/100</span></span>
      </div>
      <p className="text-sm text-slate-500">{reliability.label}</p>
      <ul className="mt-3 space-y-2">
        {reliability.parts.map((p) => (
          <li key={p.key}>
            <div className="flex justify-between text-xs text-slate-600">
              <span>{p.label}</span>
              <span className="tabular-nums">{p.value}/{p.max}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-brand-600" style={{ width: `${(p.value / p.max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-slate-500">Based on completed vs. cancelled jobs, customer feedback, response history and verification — not just star ratings.</p>
    </div>
  );
}

export default function TechnicianProfile() {
  const { id } = useParams();
  const { user, location } = useAuth();
  const [t, setT] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(
    () => api(`/technicians/${id}?lat=${location.lat}&lng=${location.lng}`).then(setT).catch((e) => setError(e.message)),
    [id, location]
  );
  useEffect(() => {
    load();
  }, [load]);
  useLive('technician:updated', (u) => u?.id === id && setT((x) => x && { ...x, status: u.status, statusUpdatedAt: u.statusUpdatedAt }));

  if (error) return <EmptyState icon="🤷" title={error} />;
  if (!t) return <Spinner />;

  const canRequest = !user || user.role === 'customer';
  const v = t.verification;
  const days = nextDays(7);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        <Card>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <Avatar name={t.name} size="lg" status={t.status} />
            <div className="flex-1">
              <h1 className="text-2xl font-extrabold text-slate-900">{t.name}</h1>
              <p className="text-slate-600">{t.services.map((s) => CATEGORIES[s].label).join(' · ')}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <TechStatusPill status={t.status} />
                <span className="text-xs text-slate-500">updated {timeAgo(t.statusUpdatedAt)}</span>
                <Stars value={t.rating} count={t.ratingCount} />
                <ReliabilityBadge reliability={t.reliability} />
              </div>
            </div>
            {canRequest && (
              <Button as={Link} to={`/request/new?tech=${t.id}&category=${t.services[0]}`} size="lg">
                {t.status === 'offline' ? 'Book for later' : 'Request this technician'}
              </Button>
            )}
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-4">
            {[
              ['Experience', `${t.experience} years`],
              ['Distance', t.distanceKm != null ? `${t.distanceKm} km · ${t.areaName}` : t.areaName],
              ['Est. arrival', t.status === 'available' ? `~${t.etaMinutes} min` : '—'],
              ['Usually responds', t.avgResponseMinutes ? `in ~${t.avgResponseMinutes} min` : '—'],
              ['Completed jobs', t.completedJobs],
              ['Cancelled by technician', t.cancelledJobs],
              ['Visit fee', rupees(t.visitFee)],
              ['Labour', `${rupees(t.hourlyRate)}/hr`],
            ].map(([k, val]) => (
              <div key={k}>
                <dt className="text-xs text-slate-500">{k}</dt>
                <dd className="font-semibold text-slate-900">{val}</dd>
              </div>
            ))}
          </dl>
          {t.bio && <p className="mt-4 text-slate-700">{t.bio}</p>}
          <div className="mt-4 flex flex-wrap gap-3 text-sm">
            {[['id', 'ID verified'], ['background', 'Background checked'], ['certified', 'Certified']].map(([k, label]) => (
              <span key={k} className={v[k] ? 'font-semibold text-emerald-700' : 'text-slate-400 line-through'}>{v[k] ? '✔' : '✕'} {label}</span>
            ))}
            {t.languages.length > 0 && <span className="text-slate-600">🗣 {t.languages.join(', ')}</span>}
          </div>
        </Card>

        <Card>
          <h2 className="font-bold text-slate-900">Availability calendar</h2>
          <p className="text-sm text-slate-500">
            {scheduleText(t.schedule)} · {isWorkingNow(t.schedule) ? 'Working hours now' : 'Outside working hours now'} · serves within {t.serviceRadius} km
          </p>
          <div className="mt-4 grid gap-2">
            {days.map((d) => {
              const slots = slotsForDate(t.schedule, d, t.bookedSlots);
              return (
                <div key={d.toISOString()} className="flex flex-col gap-1 sm:flex-row sm:items-center">
                  <span className="w-28 shrink-0 text-sm font-semibold text-slate-700">{formatDay(d)}</span>
                  <div className="flex flex-wrap gap-1">
                    {slots.length === 0 ? (
                      <span className="text-sm text-slate-400">{t.schedule.days.includes(d.getDay()) ? 'Fully booked' : 'Not working'}</span>
                    ) : (
                      slots.map((h) => (
                        <span key={h} className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200">{formatHour(h)}</span>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <h2 className="font-bold text-slate-900">Customer reviews</h2>
          <p className="text-sm text-slate-500">Only customers with a completed repair can leave a review.</p>
          {t.reviews.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No reviews yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {t.reviews.map((r) => (
                <li key={r.id} className="py-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{r.customer}</span>
                    <span className="text-xs text-slate-500">{formatDate(r.createdAt)}</span>
                  </div>
                  <div className="text-sm text-amber-500" aria-label={`${r.rating} stars`}>{'★'.repeat(r.rating)}<span className="text-slate-300">{'★'.repeat(5 - r.rating)}</span>
                    {r.category && <span className="ml-2 text-xs text-slate-500">{CATEGORIES[r.category]?.label}</span>}
                  </div>
                  {r.review && <p className="mt-1 text-sm text-slate-700">{r.review}</p>}
                  {r.tags.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {r.tags.map((tag) => <span key={tag} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{tag}</span>)}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <aside className="space-y-6">
        <Card><ReliabilityBreakdown reliability={t.reliability} /></Card>
        <Card className="text-sm text-slate-600">Member since {formatDate(t.joined)}</Card>
      </aside>
    </div>
  );
}
