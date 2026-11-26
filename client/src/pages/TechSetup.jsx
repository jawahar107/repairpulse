import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LocationPicker from '../components/LocationPicker.jsx';
import { Button, Card, ErrorText, Label, inputClass } from '../components/ui.jsx';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/Toast.jsx';
import { DEFAULT_LOCATION } from '../data/areas.js';
import { CATEGORIES } from '../data/categories.js';
import { formatHour } from '../lib/availability.js';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Technician profile & availability calendar form (setup and edit). */
export function ProfileForm({ initial, onSaved, submitLabel = 'Save profile' }) {
  const { user } = useAuth();
  const [f, setF] = useState(() => ({
    services: initial?.services ?? [],
    experience: initial?.experience ?? 1,
    bio: initial?.bio ?? '',
    languages: (initial?.languages ?? ['Tamil', 'English']).join(', '),
    visitFee: initial?.visitFee ?? 199,
    hourlyRate: initial?.hourlyRate ?? 300,
    location: initial ? { lat: initial.lat, lng: initial.lng, label: initial.areaName } : DEFAULT_LOCATION,
    areaName: initial?.areaName ?? DEFAULT_LOCATION.name,
    serviceRadius: initial?.serviceRadius ?? 10,
    days: initial?.schedule.days ?? [1, 2, 3, 4, 5, 6],
    start: initial?.schedule.start ?? 9,
    end: initial?.schedule.end ?? 19,
    phone: initial?.phone ?? user.phone ?? '',
  }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const toggle = (key, value) => set({ [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value] });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const saved = await api('/technicians/me', {
        method: 'PUT',
        body: {
          services: f.services,
          experience: Number(f.experience),
          bio: f.bio,
          languages: f.languages.split(',').map((s) => s.trim()).filter(Boolean),
          visitFee: Number(f.visitFee),
          hourlyRate: Number(f.hourlyRate),
          lat: f.location.lat,
          lng: f.location.lng,
          areaName: f.areaName,
          serviceRadius: Number(f.serviceRadius),
          schedule: { days: f.days, start: Number(f.start), end: Number(f.end) },
          phone: f.phone,
        },
      });
      onSaved(saved);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <Card className="space-y-4">
        <div>
          <Label>Services you offer</Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Object.entries(CATEGORIES).map(([k, c]) => (
              <button
                type="button"
                key={k}
                onClick={() => toggle('services', k)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold ring-1 ${f.services.includes(k) ? 'bg-brand-50 text-brand-800 ring-2 ring-brand-600' : 'text-slate-700 ring-slate-200'}`}
              >
                {c.emoji} {c.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <label><Label>Experience (years)</Label><input type="number" min={0} max={60} className={inputClass} value={f.experience} onChange={(e) => set({ experience: e.target.value })} /></label>
          <label><Label>Visit fee (₹)</Label><input type="number" min={0} className={inputClass} value={f.visitFee} onChange={(e) => set({ visitFee: e.target.value })} /></label>
          <label><Label>Labour per hour (₹)</Label><input type="number" min={0} className={inputClass} value={f.hourlyRate} onChange={(e) => set({ hourlyRate: e.target.value })} /></label>
          <label><Label>Phone</Label><input className={inputClass} value={f.phone} onChange={(e) => set({ phone: e.target.value })} /></label>
        </div>
        <label className="block"><Label>About your work</Label><textarea rows={3} maxLength={500} className={inputClass} value={f.bio} onChange={(e) => set({ bio: e.target.value })} placeholder="What you specialise in, brands you service, whether you carry spare parts…" /></label>
        <label className="block max-w-sm"><Label hint="(comma separated)">Languages</Label><input className={inputClass} value={f.languages} onChange={(e) => set({ languages: e.target.value })} /></label>
      </Card>

      <Card className="space-y-4">
        <div>
          <Label>Base location</Label>
          <LocationPicker value={f.location} onChange={(loc) => set({ location: loc, areaName: loc.label && !['Current location', 'Pinned on map'].includes(loc.label) ? loc.label : f.areaName })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label><Label>Area name shown to customers</Label><input className={inputClass} value={f.areaName} onChange={(e) => set({ areaName: e.target.value })} /></label>
          <label>
            <Label>I travel up to: {f.serviceRadius} km</Label>
            <input type="range" min={1} max={30} value={f.serviceRadius} onChange={(e) => set({ serviceRadius: e.target.value })} className="w-full accent-brand-600" />
          </label>
        </div>
      </Card>

      <Card className="space-y-4">
        <div>
          <Label>Working days</Label>
          <div className="flex flex-wrap gap-1.5">
            {DAY_NAMES.map((d, i) => (
              <button type="button" key={d} onClick={() => toggle('days', i)} className={`w-14 rounded-lg py-2 text-sm font-semibold ring-1 ${f.days.includes(i) ? 'bg-brand-600 text-white ring-brand-600' : 'text-slate-600 ring-slate-300'}`}>{d}</button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-4">
          <label><Label>From</Label>
            <select className={inputClass} value={f.start} onChange={(e) => set({ start: Number(e.target.value) })}>
              {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{formatHour(h)}</option>)}
            </select>
          </label>
          <label><Label>To</Label>
            <select className={inputClass} value={f.end} onChange={(e) => set({ end: Number(e.target.value) })}>
              {Array.from({ length: 24 }, (_, h) => h + 1).map((h) => <option key={h} value={h}>{formatHour(h % 24)}{h === 24 ? ' (midnight)' : ''}</option>)}
            </select>
          </label>
        </div>
        <p className="text-xs text-slate-500">Customers can book free 1-hour slots inside these hours. You can still switch to Busy or Offline at any time.</p>
      </Card>

      <ErrorText>{error}</ErrorText>
      <Button size="lg" disabled={busy}>{busy ? 'Saving…' : submitLabel}</Button>
    </form>
  );
}

export default function TechSetup() {
  const { refreshUser } = useAuth();
  const flash = useToast();
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Set up your technician profile</h1>
        <p className="text-sm text-slate-500">Customers nearby will find you by service, location and availability.</p>
      </div>
      <ProfileForm
        submitLabel="Start receiving jobs"
        onSaved={async () => {
          await refreshUser();
          flash("Profile saved – you're now visible and available.");
          navigate('/tech', { replace: true });
        }}
      />
    </div>
  );
}
