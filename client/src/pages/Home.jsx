import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import LocationPicker from '../components/LocationPicker.jsx';
import TechCard from '../components/TechCard.jsx';
import TechMap from '../components/TechMap.jsx';
import { Button, EmptyState, Modal, Spinner, inputClass } from '../components/ui.jsx';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { CATEGORIES } from '../data/categories.js';
import { useLive } from '../hooks/useLive.js';

const RADII = [2, 5, 10, 20];
const SORTS = [['nearest', 'Nearest'], ['eta', 'Fastest arrival'], ['reliability', 'Most reliable'], ['rating', 'Top rated'], ['price', 'Lowest visit fee']];

export default function Home() {
  const { user, location, setLocation } = useAuth();
  const [category, setCategory] = useState('');
  const [availability, setAvailability] = useState('available');
  const [radius, setRadius] = useState(5);
  const [sort, setSort] = useState('nearest');
  const [techs, setTechs] = useState(null);
  const [error, setError] = useState('');
  const [hovered, setHovered] = useState(null);
  const [pickLocation, setPickLocation] = useState(false);
  const [view, setView] = useState('list');

  const query = useMemo(
    () => new URLSearchParams({ lat: location.lat, lng: location.lng, radius, availability, sort, ...(category && { category }) }).toString(),
    [location, radius, availability, sort, category]
  );

  const load = useCallback(() => {
    api(`/technicians/nearby?${query}`)
      .then((d) => {
        setTechs(d);
        setError('');
      })
      .catch((e) => setError(e.message));
  }, [query]);

  useEffect(load, [load]);

  // Live availability: patch status instantly, then refresh the list shortly after.
  const timer = useRef();
  useLive('technician:updated', (u) => {
    if (u?.id) setTechs((list) => list?.map((t) => (t.id === u.id ? { ...t, status: u.status } : t)));
    clearTimeout(timer.current);
    timer.current = setTimeout(load, 1500);
  });

  const availableCount = techs?.filter((t) => t.status === 'available').length ?? 0;
  const label = category ? CATEGORIES[category].label : 'repair';

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-brand-700 to-brand-500 px-6 py-8 text-white shadow-lg sm:px-10">
        <h1 className="text-2xl font-extrabold sm:text-3xl">Need a repair? See who's available near you — right now.</h1>
        <p className="mt-2 max-w-2xl text-brand-100">
          Live technician availability, estimated arrival times and reliability scores. Send one request to every available technician nearby — the first to accept gets the job.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {Object.entries(CATEGORIES).map(([key, c]) => (
            <button
              key={key}
              onClick={() => setCategory(category === key ? '' : key)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${category === key ? 'bg-white text-brand-700' : 'bg-white/15 text-white hover:bg-white/25'}`}
            >
              {c.emoji} {c.label}
            </button>
          ))}
        </div>
      </section>

      <section className="flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <label className="min-w-[180px] flex-1">
          <span className="mb-1 block text-xs font-semibold text-slate-500">Service required</span>
          <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All services</option>
            {Object.entries(CATEGORIES).map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}
          </select>
        </label>
        <div className="min-w-[180px] flex-1">
          <span className="mb-1 block text-xs font-semibold text-slate-500">Location</span>
          <button className={`${inputClass} truncate text-left`} onClick={() => setPickLocation(true)}>📍 {location.label || 'Selected location'}</button>
        </div>
        <label>
          <span className="mb-1 block text-xs font-semibold text-slate-500">Availability</span>
          <select className={inputClass} value={availability} onChange={(e) => setAvailability(e.target.value)}>
            <option value="available">🟢 Available now</option>
            <option value="online">Available or busy</option>
            <option value="any">Everyone</option>
          </select>
        </label>
        <label>
          <span className="mb-1 block text-xs font-semibold text-slate-500">Search radius</span>
          <select className={inputClass} value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
            {RADII.map((r) => <option key={r} value={r}>{r} km</option>)}
          </select>
        </label>
        <label>
          <span className="mb-1 block text-xs font-semibold text-slate-500">Sort by</span>
          <select className={inputClass} value={sort} onChange={(e) => setSort(e.target.value)}>
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </section>

      {(!user || user.role === 'customer') && (
        <section className="flex flex-col items-start justify-between gap-3 rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200 sm:flex-row sm:items-center">
          <div>
            <p className="font-bold text-emerald-900">⚡ Don't want to call everyone? Send one request.</p>
            <p className="text-sm text-emerald-800">
              It goes to all eligible {label} technicians within {radius} km{techs ? ` (${availableCount} available now)` : ''}. The first one to accept gets the job.
            </p>
          </div>
          <Button as={Link} to={`/request/new?mode=broadcast&radius=${radius}${category ? `&category=${category}` : ''}`} variant="success" className="shrink-0">
            Send repair request
          </Button>
        </section>
      )}

      <div className="flex items-center justify-between">
        <h2 className="font-bold text-slate-900">
          {techs ? `${techs.length} technician${techs.length !== 1 ? 's' : ''}` : 'Technicians'} near {location.label || 'you'}
          <span className="ml-2 text-sm font-normal text-slate-500">· live availability</span>
        </h2>
        <div className="flex rounded-lg bg-slate-100 p-0.5 lg:hidden">
          {['list', 'map'].map((v) => (
            <button key={v} onClick={() => setView(v)} className={`rounded-md px-3 py-1 text-sm font-semibold capitalize ${view === v ? 'bg-white shadow-sm' : 'text-slate-600'}`}>{v}</button>
          ))}
        </div>
      </div>

      {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className={`space-y-3 ${view === 'map' ? 'hidden lg:block' : ''}`}>
          {!techs ? (
            <Spinner label="Finding technicians…" />
          ) : techs.length === 0 ? (
            <EmptyState icon="🧰" title="No technicians match">
              Try a bigger radius, or choose "Available or busy" to include technicians who are on a job.
            </EmptyState>
          ) : (
            techs.map((t) => <TechCard key={t.id} tech={t} category={category} highlighted={hovered === t.id} onHover={setHovered} />)
          )}
        </div>
        <div className={`${view === 'list' ? 'hidden lg:block' : ''}`}>
          <div className="sticky top-24 space-y-2">
            <TechMap center={location} radiusKm={radius} technicians={techs ?? []} highlightId={hovered} className="h-[28rem] lg:h-[calc(100vh-8rem)]" zoom={radius > 10 ? 11 : radius > 5 ? 12 : 13} />
            <div className="flex gap-4 text-xs text-slate-600">
              <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />Available</span>
              <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-amber-500" />Busy</span>
              <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-rose-500" />Offline</span>
              <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-brand-600" />You</span>
            </div>
          </div>
        </div>
      </div>

      {pickLocation && (
        <Modal title="Your location" onClose={() => setPickLocation(false)} wide>
          <LocationPicker value={location} onChange={setLocation} mapClass="h-72" />
          <Button className="mt-4 w-full" onClick={() => setPickLocation(false)}>Done</Button>
        </Modal>
      )}
    </div>
  );
}
