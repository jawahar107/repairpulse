import { formatDateTime } from '../lib/availability.js';

const STEPS = [
  { key: 'submitted', label: 'Request submitted', detail: 'You submitted the repair request' },
  { key: 'accepted', label: 'Technician accepted', detail: 'Technician confirmed the service' },
  { key: 'on_the_way', label: 'Technician on the way', detail: 'Travelling to your location' },
  { key: 'in_progress', label: 'Repair in progress', detail: 'Work has started' },
  { key: 'completed', label: 'Service completed', detail: 'Repair finished' },
];
const ORDER = { pending: 0, rejected: 0, accepted: 1, on_the_way: 2, in_progress: 3, completed: 4, cancelled: -1 };

/** Status stepper: Submitted → Accepted → On the way → In progress → Completed. */
export default function RequestTimeline({ request: r }) {
  const current = ORDER[r.status];
  // Latest timestamp for each step (a job can be re-accepted after a cancellation).
  const at = {};
  for (const e of r.timeline) at[e.status] = e.at;

  let reached = current;
  if (r.status === 'cancelled') {
    reached = Math.max(...r.timeline.map((e) => STEPS.findIndex((s) => s.key === e.status)));
  }

  return (
    <ol className="relative space-y-0">
      {STEPS.map((s, i) => {
        const done = i <= reached && (i === 0 || at[s.key]);
        const active = i === current && r.status !== 'completed' && r.status !== 'cancelled';
        const skipped = s.key === 'on_the_way' && !at.on_the_way && current > 2;
        return (
          <li key={s.key} className="relative flex gap-3 pb-5 last:pb-0">
            {i < STEPS.length - 1 && (
              <span className={`absolute left-[13px] top-7 h-[calc(100%-1.5rem)] w-0.5 ${i < reached ? 'bg-emerald-500' : 'bg-slate-200'}`} aria-hidden />
            )}
            <span
              className={`z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                done ? 'bg-emerald-500 text-white' : active ? 'bg-brand-600 text-white ring-4 ring-brand-100' : 'bg-slate-200 text-slate-500'
              }`}
            >
              {done ? '✓' : i + 1}
            </span>
            <div className="pt-0.5">
              <p className={`text-sm font-semibold ${done || active ? 'text-slate-900' : 'text-slate-400'}`}>
                {s.label}
                {skipped && <span className="font-normal text-slate-400"> (skipped)</span>}
              </p>
              <p className="text-xs text-slate-500">
                {at[s.key] ? formatDateTime(at[s.key]) : active ? (i === 1 ? 'Waiting for a technician to accept…' : 'In progress…') : s.detail}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
