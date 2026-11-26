import { Link } from 'react-router-dom';
import { CATEGORIES } from '../data/categories.js';
import { rupees } from '../lib/format.js';
import { Avatar, Button, ReliabilityBadge, Stars, TechStatusPill } from './ui.jsx';

export default function TechCard({ tech: t, category, highlighted, onHover, action }) {
  const verified = t.verification.id && t.verification.background;
  return (
    <article
      className={`rounded-2xl bg-white p-4 shadow-sm ring-1 transition ${highlighted ? 'ring-2 ring-brand-500' : 'ring-slate-200 hover:ring-slate-300'}`}
      onMouseEnter={() => onHover?.(t.id)}
      onMouseLeave={() => onHover?.(null)}
    >
      <div className="flex gap-3">
        <Avatar name={t.name} status={t.status} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link to={`/technicians/${t.id}`} className="truncate font-bold text-slate-900 hover:text-brand-700">{t.name}</Link>
            {verified && <span className="text-xs font-semibold text-emerald-700" title="ID and background verified">✔ Verified</span>}
          </div>
          <p className="truncate text-sm text-slate-600">
            {t.services.map((s) => CATEGORIES[s].label).join(' · ')} · {t.experience} yrs exp
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <TechStatusPill status={t.status} />
            <Stars value={t.rating} count={t.ratingCount} />
            <ReliabilityBadge reliability={t.reliability} compact />
          </div>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-slate-500">Distance</dt>
          <dd className="font-semibold text-slate-900">{t.distanceKm != null ? `${t.distanceKm} km` : t.areaName}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Est. arrival</dt>
          <dd className="font-semibold text-slate-900">{t.status === 'available' && t.etaMinutes ? `~${t.etaMinutes} min` : '—'}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Responds in</dt>
          <dd className="font-semibold text-slate-900">{t.avgResponseMinutes ? `~${t.avgResponseMinutes} min` : '—'}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Jobs done</dt>
          <dd className="font-semibold text-slate-900">{t.completedJobs}</dd>
        </div>
      </dl>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <span className="text-sm text-slate-600">
          Visit fee <strong className="text-slate-900">{rupees(t.visitFee)}</strong>
        </span>
        {action ?? (
          <div className="flex gap-2">
            <Button as={Link} to={`/technicians/${t.id}`} variant="secondary" size="sm">Profile</Button>
            <Button
              as={Link}
              to={`/request/new?tech=${t.id}&category=${category && t.services.includes(category) ? category : t.services[0]}`}
              size="sm"
              variant={t.status === 'offline' ? 'secondary' : 'primary'}
            >
              {t.status === 'offline' ? 'Book later' : 'Request'}
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}
