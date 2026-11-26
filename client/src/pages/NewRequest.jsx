import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import LocationPicker from '../components/LocationPicker.jsx';
import { Avatar, Button, Card, ErrorText, Label, ReliabilityBadge, Stars, TechStatusPill, inputClass } from '../components/ui.jsx';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { CATEGORIES, URGENCY } from '../data/categories.js';
import { atHour, dateKey, formatDay, formatHour, nextDays, slotsForDate } from '../lib/availability.js';
import { compressImage, rupees } from '../lib/format.js';

const ANY_SCHEDULE = { days: [0, 1, 2, 3, 4, 5, 6], start: 8, end: 21 };

export default function NewRequest() {
  const { user, location, setLocation, config } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [techId, setTechId] = useState(params.get('tech'));
  const [tech, setTech] = useState(null);
  const [category, setCategory] = useState(params.get('category') || '');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState(null);
  const [point, setPoint] = useState(location);
  const [address, setAddress] = useState('');
  const [when, setWhen] = useState('now'); // now | day
  const [day, setDay] = useState(dateKey(new Date()));
  const [hour, setHour] = useState(null);
  const [urgency, setUrgency] = useState('normal');
  const [phone, setPhone] = useState(user.phone || '');
  const [radius, setRadius] = useState(Number(params.get('radius')) || config.defaultRadiusKm || 5);
  const [eligible, setEligible] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Direct request: load the chosen technician (with booked slots for the calendar).
  useEffect(() => {
    if (!techId) return setTech(null);
    api(`/technicians/${techId}?lat=${point.lat}&lng=${point.lng}`)
      .then((t) => {
        setTech(t);
        if (!category || !t.services.includes(category)) setCategory(t.services[0]);
        if (t.status === 'offline') setWhen('day');
      })
      .catch(() => setTechId(null));
  }, [techId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Broadcast: preview how many technicians will receive it.
  useEffect(() => {
    if (techId || !category) return setEligible(null);
    const q = new URLSearchParams({ lat: point.lat, lng: point.lng, radius, category, availability: when === 'now' ? 'available' : 'online' });
    api(`/technicians/nearby?${q}`).then((list) => setEligible(list.length)).catch(() => setEligible(null));
  }, [techId, category, point, radius, when]);

  const schedule = tech?.schedule ?? ANY_SCHEDULE;
  const days = useMemo(() => nextDays(7), []);
  const slots = useMemo(() => slotsForDate(schedule, new Date(`${day}T00:00`), tech?.bookedSlots ?? []), [schedule, day, tech]);
  useEffect(() => {
    if (hour != null && !slots.includes(hour)) setHour(null);
  }, [slots, hour]);

  const pickPhoto = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const small = await compressImage(f);
    if (preview) URL.revokeObjectURL(preview);
    setPhoto(small);
    setPreview(URL.createObjectURL(small));
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!category) return setError('Choose the repair category.');
    if (description.trim().length < 5) return setError('Describe the problem in a few words.');
    if (when === 'day' && hour == null) return setError('Choose a preferred time slot.');
    if (tech && when === 'now' && tech.status === 'offline') return setError(`${tech.name} is offline. Choose a later time.`);

    const form = new FormData();
    form.append('category', category);
    form.append('description', description.trim());
    form.append('lat', point.lat);
    form.append('lng', point.lng);
    form.append('address', address.trim());
    form.append('urgency', urgency);
    form.append('contactPhone', phone);
    form.append('radius', radius);
    form.append('preferredType', when === 'now' ? 'now' : 'scheduled');
    if (when === 'day') form.append('scheduledAt', atHour(new Date(`${day}T00:00`), hour).toISOString());
    if (techId) form.append('technicianId', techId);
    if (photo) form.append('photo', photo);

    setBusy(true);
    try {
      const r = await api('/requests', { method: 'POST', form });
      setLocation(point);
      navigate(`/requests/${r.id}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">New repair request</h1>
        <p className="text-sm text-slate-500">
          {techId ? 'Sent directly to the technician you chose.' : 'Sent to every eligible technician nearby — the first to accept gets the job.'}
        </p>
      </div>

      {/* Who receives it */}
      <Card className="p-4">
        {tech ? (
          <div className="flex flex-wrap items-center gap-3">
            <Avatar name={tech.name} status={tech.status} />
            <div className="flex-1">
              <p className="font-bold text-slate-900">{tech.name}</p>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <TechStatusPill status={tech.status} />
                <Stars value={tech.rating} count={tech.ratingCount} />
                <ReliabilityBadge reliability={tech.reliability} compact />
                <span className="text-slate-500">Visit fee {rupees(tech.visitFee)}</span>
              </div>
            </div>
            <button type="button" className="text-sm font-semibold text-brand-700 hover:underline" onClick={() => setTechId(null)}>
              Send to all nearby instead
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold text-slate-900">⚡ Smart request broadcasting</p>
              <p className="text-sm text-slate-600">
                {category
                  ? eligible == null
                    ? 'Checking nearby technicians…'
                    : eligible === 0
                      ? `No ${when === 'now' ? 'available ' : ''}${CATEGORIES[category].label} technicians within ${radius} km right now. You can still send it and widen the search later.`
                      : `Will be sent to ${eligible} ${when === 'now' ? 'available ' : ''}technician${eligible > 1 ? 's' : ''} within ${radius} km.`
                  : 'Choose a category to see how many technicians will receive it.'}
              </p>
            </div>
            <label className="text-sm">
              <span className="mr-2 text-slate-600">Radius</span>
              <select className={`${inputClass} inline-block w-auto py-1`} value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
                {[2, 5, 10, 15, 20].map((r) => <option key={r} value={r}>{r} km</option>)}
              </select>
            </label>
          </div>
        )}
      </Card>

      <Card className="space-y-5">
        <div>
          <Label>Repair category</Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Object.entries(CATEGORIES)
              .filter(([k]) => !tech || tech.services.includes(k))
              .map(([k, c]) => (
                <button
                  type="button"
                  key={k}
                  onClick={() => setCategory(k)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold ring-1 transition ${category === k ? 'bg-brand-50 text-brand-800 ring-2 ring-brand-600' : 'text-slate-700 ring-slate-200 hover:ring-slate-300'}`}
                >
                  <span className="text-lg">{c.emoji}</span> {c.label}
                </button>
              ))}
          </div>
        </div>

        <label className="block">
          <Label>What's the problem?</Label>
          <textarea className={inputClass} rows={3} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. AC is running but not cooling, started yesterday. Brand: LG split AC, 1.5 ton." />
        </label>

        <div>
          <Label hint="(optional)">Photo</Label>
          {preview ? (
            <div className="flex items-end gap-3">
              <img src={preview} alt="Selected" className="h-24 w-32 rounded-lg object-cover ring-1 ring-slate-200" />
              <Button type="button" variant="secondary" size="sm" onClick={() => { URL.revokeObjectURL(preview); setPreview(null); setPhoto(null); }}>Remove</Button>
            </div>
          ) : (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">
              📷 Add a photo
              <input type="file" accept="image/jpeg,image/png,image/webp,image/*" hidden onChange={pickPhoto} />
            </label>
          )}
        </div>
      </Card>

      <Card className="space-y-4">
        <div>
          <Label>Repair location</Label>
          <LocationPicker value={point} onChange={setPoint} />
        </div>
        <label className="block">
          <Label hint="(shared with the technician only after they accept)">Address / landmark</Label>
          <input className={inputClass} value={address} maxLength={200} onChange={(e) => setAddress(e.target.value)} placeholder="Flat 3B, 12 Usman Road, near the bus stop" />
        </label>
      </Card>

      <Card className="space-y-4">
        <div>
          <Label>When do you need it?</Label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={tech?.status === 'offline'}
              onClick={() => setWhen('now')}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ring-1 disabled:opacity-40 ${when === 'now' ? 'bg-brand-600 text-white ring-brand-600' : 'text-slate-700 ring-slate-300'}`}
            >
              ⚡ Available now
            </button>
            {days.map((d) => (
              <button
                type="button"
                key={d.toISOString()}
                onClick={() => { setWhen('day'); setDay(dateKey(d)); }}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ring-1 ${when === 'day' && day === dateKey(d) ? 'bg-brand-600 text-white ring-brand-600' : 'text-slate-700 ring-slate-300'}`}
              >
                {formatDay(d)}
              </button>
            ))}
          </div>
          {when === 'day' && (
            <div className="mt-3">
              <p className="mb-1.5 text-xs text-slate-500">{tech ? `${tech.name}'s free slots` : 'Preferred time'}</p>
              <div className="flex flex-wrap gap-1.5">
                {slots.length === 0 && <span className="text-sm text-slate-500">No free slots on this day. Pick another day.</span>}
                {slots.map((h) => (
                  <button
                    type="button"
                    key={h}
                    onClick={() => setHour(h)}
                    className={`rounded-md px-2.5 py-1 text-sm font-medium ring-1 ${hour === h ? 'bg-emerald-600 text-white ring-emerald-600' : 'bg-emerald-50 text-emerald-800 ring-emerald-200 hover:bg-emerald-100'}`}
                  >
                    {formatHour(h)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div>
          <Label>Urgency</Label>
          <div className="flex gap-2">
            {Object.entries(URGENCY).map(([k, u]) => (
              <button type="button" key={k} onClick={() => setUrgency(k)} className={`rounded-lg px-4 py-2 text-sm font-semibold ring-1 ${urgency === k ? 'bg-slate-900 text-white ring-slate-900' : 'text-slate-700 ring-slate-300'}`}>
                {u.label}
              </button>
            ))}
          </div>
        </div>

        <label className="block max-w-xs">
          <Label>Contact phone</Label>
          <input className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" required />
        </label>
      </Card>

      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" disabled={busy}>{busy ? 'Sending…' : techId ? 'Send request' : 'Send to nearby technicians'}</Button>
        <Link to="/" className="text-sm font-semibold text-slate-600 hover:underline">Cancel</Link>
      </div>
    </form>
  );
}
