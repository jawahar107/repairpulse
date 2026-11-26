import { useNow } from '../hooks/useLive.js';
import { clock } from '../lib/format.js';

/** "Waiting for technician response · 02:35" */
export default function ResponseTimer({ since, timeoutSec, children }) {
  const now = useNow(1000);
  const elapsed = (now - new Date(since).getTime()) / 1000;
  const overdue = elapsed >= timeoutSec;
  return (
    <div className={`rounded-xl p-4 ${overdue ? 'bg-amber-50 ring-1 ring-amber-200' : 'bg-brand-50 ring-1 ring-brand-100'}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-500 opacity-60" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-brand-600" />
          </span>
          <span className="text-sm font-semibold text-slate-800">Waiting for technician response</span>
        </div>
        <span className="font-mono text-lg font-bold tabular-nums text-slate-900" aria-label="Time waiting">{clock(elapsed)}</span>
      </div>
      {children?.(overdue)}
    </div>
  );
}
