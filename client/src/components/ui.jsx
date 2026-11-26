import { CATEGORIES, REQUEST_STATUS, TECH_STATUS, URGENCY } from '../data/categories.js';
import { initials } from '../lib/format.js';

const BTN = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 shadow-sm',
  secondary: 'bg-white text-slate-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50',
  danger: 'bg-white text-rose-600 ring-1 ring-inset ring-rose-200 hover:bg-rose-50',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm',
  ghost: 'text-slate-600 hover:bg-slate-100',
};
const SIZE = { sm: 'px-3 py-1.5 text-sm', md: 'px-4 py-2 text-sm', lg: 'px-5 py-3 text-base' };

export function Button({ variant = 'primary', size = 'md', className = '', as: As = 'button', ...props }) {
  return (
    <As
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${BTN[variant]} ${SIZE[size]} ${className}`}
      {...props}
    />
  );
}

export const Card = ({ className = '', ...props }) => <div className={`rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 ${className}`} {...props} />;

export const Pill = ({ className = '', children }) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${className}`}>{children}</span>
);

export function TechStatusPill({ status, live = true }) {
  const s = TECH_STATUS[status] ?? TECH_STATUS.offline;
  return (
    <Pill className={s.pill}>
      <span className={`h-2 w-2 rounded-full ${s.dot} ${live && status === 'available' ? 'animate-pulseDot' : ''}`} />
      {s.label}
    </Pill>
  );
}

export const RequestStatusPill = ({ status }) => <Pill className={REQUEST_STATUS[status].pill}>{REQUEST_STATUS[status].label}</Pill>;

export const UrgencyPill = ({ urgency }) =>
  urgency === 'normal' ? null : <Pill className={`${URGENCY[urgency].pill} ring-transparent`}>{urgency === 'emergency' ? '🚨' : '⚡'} {URGENCY[urgency].label}</Pill>;

export const CategoryPill = ({ category }) => (
  <Pill className="bg-slate-50 text-slate-700 ring-slate-200">
    <span aria-hidden>{CATEGORIES[category]?.emoji}</span> {CATEGORIES[category]?.label}
  </Pill>
);

const AVATAR_COLORS = ['bg-blue-600', 'bg-emerald-600', 'bg-violet-600', 'bg-amber-600', 'bg-rose-600', 'bg-cyan-600', 'bg-indigo-600'];
export function Avatar({ name, size = 'md', status }) {
  const color = AVATAR_COLORS[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_COLORS.length];
  const dims = { sm: 'h-9 w-9 text-sm', md: 'h-12 w-12 text-base', lg: 'h-16 w-16 text-xl' }[size];
  return (
    <div className="relative shrink-0">
      <div className={`grid place-items-center rounded-full font-bold text-white ${color} ${dims}`}>{initials(name)}</div>
      {status && <span className={`absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full ring-2 ring-white ${TECH_STATUS[status].dot}`} />}
    </div>
  );
}

export function Stars({ value, count, size = 'sm' }) {
  return (
    <span className={`inline-flex items-center gap-1 ${size === 'sm' ? 'text-sm' : 'text-base'}`}>
      <span className="text-amber-500" aria-hidden>★</span>
      <strong className="text-slate-900">{value ? value.toFixed(1) : 'New'}</strong>
      {count != null && <span className="text-slate-500">({count})</span>}
    </span>
  );
}

export function StarInput({ value, onChange }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          onClick={() => onChange(n)}
          className={`text-3xl leading-none transition ${n <= value ? 'text-amber-500' : 'text-slate-300 hover:text-amber-300'}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

export function ReliabilityBadge({ reliability, compact }) {
  const color = { high: 'text-emerald-700 bg-emerald-50 ring-emerald-600/20', mid: 'text-blue-700 bg-blue-50 ring-blue-600/20', low: 'text-amber-800 bg-amber-50 ring-amber-600/20', new: 'text-slate-600 bg-slate-50 ring-slate-400/30' }[reliability.level];
  return (
    <Pill className={color}>
      🛡️ {reliability.score}
      {!compact && <span className="font-medium">· {reliability.label}</span>}
    </Pill>
  );
}

export const Spinner = ({ label = 'Loading…' }) => (
  <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
    <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
    {label}
  </div>
);

export const EmptyState = ({ icon = '🔍', title, children }) => (
  <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
    <div className="text-4xl">{icon}</div>
    <h3 className="mt-2 font-semibold text-slate-900">{title}</h3>
    {children && <div className="mt-1 text-sm text-slate-500">{children}</div>}
  </div>
);

export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Label = ({ children, hint }) => (
  <span className="mb-1.5 block text-sm font-semibold text-slate-800">
    {children} {hint && <span className="font-normal text-slate-500">{hint}</span>}
  </span>
);

export const inputClass =
  'block w-full rounded-lg border-0 px-3 py-2 text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-brand-600 text-sm bg-white';

export const ErrorText = ({ children }) => (children ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{children}</p> : null);
