import { useState } from 'react';
import { api } from '../api.js';
import { useToast } from '../context/Toast.jsx';
import { Button, ErrorText, Label, Modal, inputClass } from './ui.jsx';

const toLocalInput = (d) => {
  const x = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return x.toISOString().slice(0, 16);
};

/**
 * Technician actions for a request:
 * incoming → accept / propose another time / decline; assigned → status updates / cancel.
 */
export default function JobActions({ request: r, tech, onChanged, compact }) {
  const flash = useToast();
  const [modal, setModal] = useState(null); // 'propose' | 'decline' | 'complete' | 'cancel'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({});

  const run = async (path, body, message) => {
    setBusy(true);
    setError('');
    try {
      await api(`/requests/${r.id}/${path}`, { method: 'PATCH', body });
      flash(message);
      setModal(null);
      onChanged?.();
    } catch (e) {
      if (modal) setError(e.message);
      else flash(e.message, 'error');
      if (e.status === 409) onChanged?.();
    } finally {
      setBusy(false);
    }
  };

  const open = (name, defaults = {}) => {
    setForm(defaults);
    setError('');
    setModal(name);
  };

  const size = compact ? 'sm' : 'md';
  let buttons = null;

  if (r.status === 'pending' && !r.isMine && !r.rejectedByMe) {
    const proposedByMe = r.proposal?.mine;
    buttons = (
      <>
        <Button size={size} variant="success" disabled={busy} onClick={() => run('accept', undefined, 'Job accepted! The customer has been notified.')}>✓ Accept</Button>
        <Button
          size={size}
          variant="secondary"
          disabled={busy || (r.proposal && !proposedByMe)}
          onClick={() => open('propose', { at: toLocalInput(new Date(Date.now() + 3 * 3600e3)), note: '' })}
        >
          🕑 {proposedByMe ? 'Change proposed time' : 'Propose other time'}
        </Button>
        <Button size={size} variant="danger" disabled={busy} onClick={() => open('decline', { reason: '' })}>Decline</Button>
      </>
    );
  } else if (r.isMine) {
    const next = {
      accepted: [['on_the_way', '🚗 On the way'], ['in_progress', '🔧 Start repair']],
      on_the_way: [['in_progress', '🔧 Arrived · start repair']],
      in_progress: [['completed', '✅ Mark completed']],
    }[r.status];
    if (next) {
      buttons = (
        <>
          {next.map(([status, label], i) =>
            status === 'completed' ? (
              <Button key={status} size={size} variant="success" onClick={() => open('complete', { amount: (tech?.visitFee ?? 0) + (tech?.hourlyRate ?? 0) })}>{label}</Button>
            ) : (
              <Button key={status} size={size} variant={i === 0 ? 'primary' : 'secondary'} disabled={busy} onClick={() => run('status', { status }, 'Status updated – the customer sees it live.')}>{label}</Button>
            )
          )}
          {['accepted', 'on_the_way'].includes(r.status) && (
            <Button size={size} variant="ghost" onClick={() => open('cancel', { reason: '' })}>Cancel job</Button>
          )}
        </>
      );
    }
  }

  if (!buttons) return null;

  return (
    <>
      <div className="flex flex-wrap gap-2">{buttons}</div>

      {modal === 'propose' && (
        <Modal title="Propose a different time" onClose={() => setModal(null)}>
          <div className="space-y-3">
            <label className="block">
              <Label>Date & time</Label>
              <input type="datetime-local" className={inputClass} value={form.at} min={toLocalInput(new Date())} onChange={(e) => setForm({ ...form, at: e.target.value })} />
            </label>
            <label className="block">
              <Label hint="(optional)">Message to customer</Label>
              <input className={inputClass} value={form.note} maxLength={200} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="On another job until 4 PM" />
            </label>
            <ErrorText>{error}</ErrorText>
            <Button className="w-full" disabled={busy} onClick={() => run('propose', { at: new Date(form.at).toISOString(), note: form.note }, 'Proposed time sent to the customer.')}>Send proposal</Button>
          </div>
        </Modal>
      )}

      {modal === 'decline' && (
        <Modal title="Decline this request?" onClose={() => setModal(null)}>
          <div className="space-y-3">
            <label className="block">
              <Label hint="(optional)">Reason</Label>
              <input className={inputClass} value={form.reason} maxLength={200} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Too far / no spare parts / fully booked" />
            </label>
            <ErrorText>{error}</ErrorText>
            <Button variant="danger" className="w-full" disabled={busy} onClick={() => run('reject', { reason: form.reason }, 'Request declined.')}>Decline request</Button>
          </div>
        </Modal>
      )}

      {modal === 'complete' && (
        <Modal title="Complete the job" onClose={() => setModal(null)}>
          <div className="space-y-3">
            <label className="block">
              <Label>Amount charged (₹)</Label>
              <input type="number" min={0} className={inputClass} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </label>
            <ErrorText>{error}</ErrorText>
            <Button variant="success" className="w-full" disabled={busy} onClick={() => run('status', { status: 'completed', amount: Number(form.amount) }, 'Job completed! 🎉')}>Mark as completed</Button>
          </div>
        </Modal>
      )}

      {modal === 'cancel' && (
        <Modal title="Cancel this job?" onClose={() => setModal(null)}>
          <div className="space-y-3">
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Cancelling an accepted job lowers your reliability score. The customer will be notified and the request sent to other technicians.</p>
            <label className="block">
              <Label>Reason</Label>
              <input className={inputClass} value={form.reason} maxLength={200} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
            </label>
            <ErrorText>{error}</ErrorText>
            <Button variant="danger" className="w-full" disabled={busy} onClick={() => run('cancel', { reason: form.reason }, 'Job cancelled.')}>Cancel job</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
