import { useCallback, useEffect, useState } from 'react';
import { CircleMarker, Tooltip } from 'react-leaflet';
import { Link, useParams } from 'react-router-dom';
import JobActions from '../components/JobActions.jsx';
import RequestTimeline from '../components/RequestTimeline.jsx';
import ResponseTimer from '../components/ResponseTimer.jsx';
import TechCard from '../components/TechCard.jsx';
import TechMap from '../components/TechMap.jsx';
import {
  Avatar, Button, Card, CategoryPill, EmptyState, ErrorText, Label, Modal, ReliabilityBadge, RequestStatusPill,
  Spinner, StarInput, Stars, UrgencyPill, inputClass,
} from '../components/ui.jsx';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/Toast.jsx';
import { REVIEW_TAGS, TECH_STATUS } from '../data/categories.js';
import { useLive } from '../hooks/useLive.js';
import { formatDateTime } from '../lib/availability.js';
import { osmLink, rupees, timeAgo } from '../lib/format.js';

function ReviewForm({ request, onDone }) {
  const flash = useToast();
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!rating) return setError('Choose a star rating.');
    setBusy(true);
    try {
      await api('/reviews', { method: 'POST', body: { requestId: request.id, rating, review: text, tags } });
      flash('Thanks for your review!');
      onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <Card className="space-y-3 ring-2 ring-amber-300">
      <h2 className="font-bold text-slate-900">How was the service by {request.technician.name}?</h2>
      <StarInput value={rating} onChange={setRating} />
      <div className="flex flex-wrap gap-1.5">
        {REVIEW_TAGS.map((t) => (
          <button
            type="button"
            key={t}
            onClick={() => setTags((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))}
            className={`rounded-full px-3 py-1 text-sm ring-1 ${tags.includes(t) ? 'bg-brand-600 text-white ring-brand-600' : 'text-slate-700 ring-slate-300'}`}
          >
            {t}
          </button>
        ))}
      </div>
      <textarea className={inputClass} rows={2} maxLength={1000} placeholder="Share details that will help other customers (optional)" value={text} onChange={(e) => setText(e.target.value)} />
      <ErrorText>{error}</ErrorText>
      <Button onClick={submit} disabled={busy}>Submit review</Button>
    </Card>
  );
}

function ChooseTechnicianModal({ request, onClose, onAssigned }) {
  const flash = useToast();
  const [list, setList] = useState(null);
  useEffect(() => {
    const q = new URLSearchParams({ lat: request.lat, lng: request.lng, radius: 20, category: request.category, availability: 'online', sort: 'eta' });
    api(`/technicians/nearby?${q}`).then(setList).catch(() => setList([]));
  }, [request]);

  const assign = async (t) => {
    try {
      await api(`/requests/${request.id}/assign`, { method: 'PATCH', body: { technicianId: t.id } });
      flash(`Request sent directly to ${t.name}.`);
      onAssigned();
    } catch (e) {
      flash(e.message, 'error');
    }
  };

  return (
    <Modal title="Choose a technician" onClose={onClose} wide>
      {!list ? (
        <Spinner />
      ) : list.length === 0 ? (
        <EmptyState title="No technicians online within 20 km" />
      ) : (
        <div className="space-y-3">
          {list.map((t) => (
            <TechCard key={t.id} tech={t} action={<Button size="sm" onClick={() => assign(t)}>Send to {t.name.split(' ')[0]}</Button>} />
          ))}
        </div>
      )}
    </Modal>
  );
}

export default function RequestTracking() {
  const { id } = useParams();
  const { user, socket, config } = useAuth();
  const flash = useToast();
  const [r, setR] = useState(null);
  const [tech, setTech] = useState(null);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [cancelReason, setCancelReason] = useState('');

  const isCustomer = user.role === 'customer';
  const load = useCallback(() => api(`/requests/${id}`).then(setR).catch((e) => setError(e.message)), [id]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (user.role === 'technician') api('/technicians/me').then(setTech).catch(() => {});
  }, [user.role]);

  // Live: join the request room so status changes arrive without refreshing.
  useEffect(() => {
    if (!socket) return;
    const join = () => socket.emit('request:subscribe', id);
    join();
    socket.on('connect', join);
    return () => {
      socket.off('connect', join);
      socket.emit('request:unsubscribe', id);
    };
  }, [socket, id]);
  useLive(['request:statusUpdated', 'request:accepted', 'request:rejected', 'request:taken'], (e) => {
    if (e?.reconnect || e?.id === id) load();
  });

  const act = async (path, body, message) => {
    try {
      const res = await api(`/requests/${id}/${path}`, { method: 'PATCH', body });
      flash(message ?? (res.newlyNotified != null ? `Search widened – sent to ${res.newlyNotified} more technician${res.newlyNotified === 1 ? '' : 's'}.` : 'Updated.'));
      setModal(null);
      load();
    } catch (e) {
      flash(e.message, 'error');
    }
  };

  if (error) return <EmptyState icon="🔒" title={error}><Link className="text-brand-700 underline" to="/">Go home</Link></EmptyState>;
  if (!r) return <Spinner />;

  const t = r.technician;
  const waiting = ['pending', 'rejected'].includes(r.status) && !t;
  const canCancel = isCustomer && ['pending', 'accepted', 'on_the_way', 'rejected'].includes(r.status);
  const takenByOther = user.role === 'technician' && r.status !== 'pending' && !r.isMine;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to={isCustomer ? '/requests' : user.role === 'technician' ? '/tech' : '/admin'} className="text-sm font-semibold text-brand-700 hover:underline">
            ← Back
          </Link>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">Repair Request #{r.code}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <RequestStatusPill status={r.status} />
            <CategoryPill category={r.category} />
            <UrgencyPill urgency={r.urgency} />
            <span className="text-sm text-slate-500">Created {timeAgo(r.createdAt)}</span>
          </div>
        </div>
        {canCancel && <Button variant="danger" onClick={() => setModal('cancel')}>Cancel request</Button>}
      </div>

      {takenByOther && (
        <p className="rounded-xl bg-slate-100 p-4 text-sm font-medium text-slate-700">This request has been taken by another technician or is no longer open.</p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          {/* Customer: waiting for a technician */}
          {isCustomer && r.status === 'pending' && !r.proposal && (
            <ResponseTimer since={r.offeredAt} timeoutSec={config.responseTimeoutSec}>
              {(overdue) => (
                <>
                  <p className="mt-2 text-sm text-slate-600">
                    {r.mode === 'direct'
                      ? 'Sent directly to your chosen technician.'
                      : `Sent to ${r.candidatesCount} technician${r.candidatesCount === 1 ? '' : 's'} within ${r.searchRadius} km${r.rejectedCount ? ` · ${r.rejectedCount} declined` : ''}.`}
                  </p>
                  {(overdue || r.candidatesCount === 0 || r.rejectedCount >= r.candidatesCount) && (
                    <div className="mt-3 rounded-lg bg-white p-3 ring-1 ring-amber-200">
                      <p className="text-sm font-semibold text-slate-800">
                        {r.candidatesCount === 0 ? 'No technicians were available in this area.' : 'No one has accepted yet.'} What would you like to do?
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => act('expand', { radius: r.searchRadius + 5 })}>Expand search to {r.searchRadius + 5} km</Button>
                        <Button size="sm" variant="secondary" onClick={() => setModal('choose')}>Choose a technician</Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </ResponseTimer>
          )}

          {isCustomer && r.proposal && r.status === 'pending' && (
            <Card className="ring-2 ring-brand-300">
              <p className="text-sm font-semibold text-brand-700">Appointment rescheduled — waiting for your answer</p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {r.proposal.technician?.name} can come on {formatDateTime(r.proposal.at)}
              </p>
              {r.proposal.note && <p className="text-sm text-slate-600">“{r.proposal.note}”</p>}
              <div className="mt-3 flex gap-2">
                <Button variant="success" onClick={() => act('proposal', { accept: true }, 'Appointment confirmed.')}>Accept time</Button>
                <Button variant="secondary" onClick={() => act('proposal', { accept: false }, 'Proposal declined.')}>Decline</Button>
              </div>
            </Card>
          )}

          {isCustomer && r.status === 'rejected' && (
            <Card className="ring-2 ring-rose-200">
              <p className="font-bold text-slate-900">This technician can't take your request.</p>
              <p className="text-sm text-slate-600">{r.timeline.at(-1)?.note}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button onClick={() => act('expand', { radius: r.searchRadius })}>Send to all nearby technicians</Button>
                <Button variant="secondary" onClick={() => setModal('choose')}>Choose another technician</Button>
              </div>
            </Card>
          )}

          {/* Technician actions */}
          {user.role === 'technician' && (r.isMine || (r.status === 'pending' && !r.rejectedByMe)) && (
            <Card>
              <h2 className="mb-3 font-bold text-slate-900">{r.isMine ? 'Update job status' : 'New request for you'}</h2>
              <JobActions request={r} tech={tech} onChanged={load} />
            </Card>
          )}

          <Card>
            <h2 className="mb-4 font-bold text-slate-900">Service tracking</h2>
            {r.status === 'cancelled' && (
              <p className="mb-4 rounded-lg bg-slate-100 p-3 text-sm text-slate-700">
                Cancelled by {r.cancelledBy} {timeAgo(r.cancelledAt)}{r.cancelReason ? ` · “${r.cancelReason}”` : ''}
              </p>
            )}
            <RequestTimeline request={r} />
          </Card>

          {isCustomer && r.status === 'completed' && !r.reviewed && t && <ReviewForm request={r} onDone={load} />}

          <Card>
            <h2 className="font-bold text-slate-900">Request details</h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Problem</dt>
                <dd className="text-slate-900">{r.description}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Preferred time</dt>
                <dd className="font-medium text-slate-900">{r.preferredType === 'now' ? 'As soon as possible' : formatDateTime(r.scheduledAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Location</dt>
                <dd className="font-medium text-slate-900">
                  {r.address ?? `Approximate area${r.distanceKm != null ? ` · ${r.distanceKm} km from you` : ''} (exact address shared after accepting)`}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Customer</dt>
                <dd className="font-medium text-slate-900">
                  {r.customer.name}
                  {r.customer.phone && <> · <a className="text-brand-700 underline" href={`tel:${r.customer.phone}`}>{r.customer.phone}</a></>}
                </dd>
              </div>
              {r.amount != null && (
                <div>
                  <dt className="text-xs text-slate-500">Amount charged</dt>
                  <dd className="font-bold text-slate-900">{rupees(r.amount)}</dd>
                </div>
              )}
            </dl>
            {r.photoUrl && <img src={r.photoUrl} alt="Photo of the problem" className="mt-4 max-h-72 rounded-xl object-cover ring-1 ring-slate-200" />}
          </Card>
        </div>

        <aside className="space-y-6">
          {t ? (
            <Card>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Your technician</p>
              <div className="mt-3 flex gap-3">
                <Avatar name={t.name} status={t.status} />
                <div>
                  <Link to={`/technicians/${t.id}`} className="font-bold text-slate-900 hover:text-brand-700">{t.name}</Link>
                  <div className="mt-1 flex flex-wrap gap-2">
                    <Stars value={t.rating} count={t.ratingCount} />
                    <ReliabilityBadge reliability={t.reliability} compact />
                  </div>
                </div>
              </div>
              {['accepted', 'on_the_way'].includes(r.status) && r.preferredType === 'now' && (
                <p className="mt-3 rounded-lg bg-indigo-50 p-3 text-sm font-semibold text-indigo-800">
                  🚗 {r.status === 'on_the_way' ? 'On the way' : 'Getting ready'} · estimated arrival ~{t.etaMinutes} min ({t.distanceKm} km)
                </p>
              )}
              {r.status === 'accepted' && r.preferredType === 'scheduled' && (
                <p className="mt-3 rounded-lg bg-blue-50 p-3 text-sm font-semibold text-blue-800">📅 Scheduled for {formatDateTime(r.scheduledAt)}</p>
              )}
              {t.phone && (
                <Button as="a" href={`tel:${t.phone}`} variant="secondary" className="mt-3 w-full">📞 Call {t.phone}</Button>
              )}
            </Card>
          ) : (
            isCustomer && (
              <Card className="text-sm text-slate-600">
                <p className="font-semibold text-slate-900">No technician assigned yet</p>
                <p className="mt-1">You'll get a live notification the moment someone accepts.</p>
              </Card>
            )
          )}

          <TechMap
            center={{ lat: r.lat, lng: r.lng, label: 'Repair location' }}
            technicians={[]}
            className="h-64"
            zoom={13}
            extra={
              t && (
                <CircleMarker center={[t.lat, t.lng]} radius={9} pathOptions={{ color: '#fff', weight: 2, fillColor: TECH_STATUS[t.status].hex, fillOpacity: 1 }}>
                  <Tooltip>{t.name}</Tooltip>
                </CircleMarker>
              )
            }
          />
          {r.address && (
            <a className="block text-sm font-semibold text-brand-700 hover:underline" href={osmLink(r.lat, r.lng)} target="_blank" rel="noreferrer">
              Open location in OpenStreetMap ↗
            </a>
          )}

          <Card>
            <h2 className="mb-3 font-bold text-slate-900">Activity</h2>
            <ul className="space-y-3">
              {[...r.timeline].reverse().map((e, i) => (
                <li key={i} className="text-sm">
                  <p className="text-slate-800">{e.note || e.status}</p>
                  <p className="text-xs text-slate-500">{formatDateTime(e.at)}</p>
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>

      {modal === 'choose' && <ChooseTechnicianModal request={r} onClose={() => setModal(null)} onAssigned={() => { setModal(null); load(); }} />}
      {modal === 'cancel' && (
        <Modal title="Cancel this request?" onClose={() => setModal(null)}>
          <label className="block">
            <Label hint="(optional)">Reason</Label>
            <input className={inputClass} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Problem fixed / found someone else" />
          </label>
          <Button variant="danger" className="mt-3 w-full" onClick={() => act('cancel', { reason: cancelReason }, 'Request cancelled.')}>Cancel request</Button>
        </Modal>
      )}
    </div>
  );
}
