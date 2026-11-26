import mongoose from 'mongoose';
import { asyncRouter } from '../asyncRouter.js';
import {
  CATEGORIES,
  CATEGORY_KEYS,
  DEFAULT_RADIUS_KM,
  MAX_RADIUS_KM,
  URGENCIES,
} from '../config/index.js';
import { nextRequestCode } from '../models/Counter.js';
import RepairRequest from '../models/RepairRequest.js';
import Technician from '../models/Technician.js';
import { requireAuth, requireRole, requireTechProfile } from '../middleware/auth.js';
import { emitAll, emitToRequest, emitToUser } from '../realtime.js';
import { distanceKm, etaMinutes, pointOf } from '../services/geo.js';
import { notify } from '../services/notify.js';
import { serializeRequest } from '../services/serialize.js';
import { deleteUpload, upload } from '../upload.js';

const router = asyncRouter();
const sid = (x) => String(x?._id ?? x);
const fail = (status, message) => Object.assign(new Error(message), { status });
const fmtTime = (d) =>
  new Date(d).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const POPULATE = [
  { path: 'customer', select: 'name phone' },
  { path: 'technician', populate: { path: 'user', select: 'name phone' } },
  { path: 'proposal.technician', populate: { path: 'user', select: 'name phone' } },
];
const load = (id) => RepairRequest.findById(id).populate(POPULATE);

async function loadOr404(id) {
  if (!mongoose.isValidObjectId(id)) throw fail(404, 'Request not found.');
  const r = await RepairRequest.findById(id);
  if (!r) throw fail(404, 'Request not found.');
  return r;
}

// ---------- Helpers ----------

/** Technicians who offer the service, are within reach, and are accepting jobs. */
async function findEligible(r, radiusKm, excludeIds = []) {
  const [lng, lat] = r.location.coordinates;
  const docs = await Technician.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [lng, lat] },
        distanceField: 'dist',
        maxDistance: radiusKm * 1000,
        spherical: true,
        query: {
          services: r.category,
          // "Now" requests go only to technicians available right now; scheduled ones to anyone online.
          status: r.preferredType === 'now' ? 'available' : { $ne: 'offline' },
          _id: { $nin: excludeIds.map((x) => new mongoose.Types.ObjectId(sid(x))) },
        },
      },
    },
    { $limit: 25 },
  ]);
  await Technician.populate(docs, { path: 'user', select: 'name banned' });
  return docs.filter((t) => t.dist <= t.serviceRadius * 1000 && t.user && !t.user.banned && sid(t.user) !== sid(r.customer));
}

/** Sends the request to technicians: stores who received it, notifies them live. */
async function offerTo(r, techs) {
  if (!techs.length) return;
  await Technician.updateMany({ _id: { $in: techs.map((t) => t._id) } }, { $inc: { 'stats.requestsReceived': 1 } });
  const point = pointOf(r);
  await Promise.all(
    techs.map((t) => {
      const km = distanceKm(point, pointOf(t)).toFixed(1);
      const urgent = r.urgency !== 'normal' ? ` · ${r.urgency.toUpperCase()}` : '';
      emitToUser(sid(t.user), 'request:new', { id: sid(r) });
      return notify(t.user._id ?? t.user, {
        type: 'request_new',
        title: `New ${CATEGORIES[r.category]} request${r.mode === 'direct' ? ' for you' : ' nearby'}`,
        body: `${r.code} · ${km} km away${urgent} · ${r.preferredType === 'now' ? 'needed now' : fmtTime(r.scheduledAt)}`,
        request: r._id,
      });
    })
  );
}

/** Tells everyone involved that the request changed; clients refetch it. */
async function broadcastUpdate(r, event = 'request:statusUpdated') {
  const payload = { id: sid(r), status: r.status };
  emitToRequest(sid(r), event, payload);
  emitToUser(sid(r.customer), event, payload);
  const techIds = new Set([...(r.candidates || []).map(sid)]);
  if (r.technician) techIds.add(sid(r.technician));
  if (!techIds.size) return;
  const techs = await Technician.find({ _id: { $in: [...techIds] } }).select('user').lean();
  techs.forEach((t) => emitToUser(sid(t.user), event, payload));
}

async function recordResponse(techId, r) {
  const secs = Math.min(3600, Math.max(1, (Date.now() - new Date(r.offeredAt).getTime()) / 1000));
  await Technician.updateOne({ _id: techId }, { $inc: { 'stats.responses': 1, 'stats.responseSecondsTotal': Math.round(secs) } });
}

async function setTechStatus(tech, status, auto) {
  tech.status = status;
  tech.autoBusy = auto;
  tech.statusUpdatedAt = new Date();
  await tech.save();
  emitAll('technician:updated', { id: sid(tech), status, statusUpdatedAt: tech.statusUpdatedAt });
}

/** Technician automatically shown as busy while travelling / repairing, and available again after. */
async function syncAutoBusy(techId) {
  const tech = await Technician.findById(techId);
  if (!tech) return;
  const onJob = await RepairRequest.exists({ technician: tech._id, status: { $in: ['on_the_way', 'in_progress'] } });
  if (onJob && tech.status === 'available') await setTechStatus(tech, 'busy', true);
  else if (!onJob && tech.status === 'busy' && tech.autoBusy) await setTechStatus(tech, 'available', false);
}

const techName = (t) => t?.user?.name ?? 'Your technician';

// ---------- Create ----------

router.post('/', requireAuth, requireRole('customer'), upload.single('photo'), async (req, res) => {
  const photo = req.file ? `/uploads/${req.file.filename}` : undefined;
  try {
    const b = req.body;
    const lat = Number(b.lat);
    const lng = Number(b.lng);
    const description = String(b.description || '').trim();
    if (!CATEGORY_KEYS.includes(b.category)) throw fail(400, 'Choose the repair category.');
    if (description.length < 5) throw fail(400, 'Describe the problem in a few words.');
    if (description.length > 1000) throw fail(400, 'Description is too long.');
    if (!(Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) throw fail(400, 'Set the repair location.');
    const urgency = URGENCIES.includes(b.urgency) ? b.urgency : 'normal';
    const preferredType = b.preferredType === 'scheduled' ? 'scheduled' : 'now';
    let scheduledAt;
    if (preferredType === 'scheduled') {
      scheduledAt = new Date(b.scheduledAt);
      if (Number.isNaN(scheduledAt.getTime()) || scheduledAt < Date.now() - 5 * 60e3) throw fail(400, 'Choose a future date and time.');
      if (scheduledAt > Date.now() + 30 * 864e5) throw fail(400, 'You can book up to 30 days ahead.');
    }
    const contactPhone = String(b.contactPhone || req.user.phone || '').trim().slice(0, 20);
    if (!contactPhone) throw fail(400, 'Add a contact phone number.');
    const radius = Math.min(MAX_RADIUS_KM, Math.max(1, Number(b.radius) || DEFAULT_RADIUS_KM));

    const draft = new RepairRequest({
      customer: req.user._id,
      category: b.category,
      description,
      photo,
      location: { type: 'Point', coordinates: [lng, lat] },
      address: String(b.address || '').trim().slice(0, 200),
      contactPhone,
      urgency,
      preferredType,
      scheduledAt,
      searchRadius: radius,
      mode: b.technicianId ? 'direct' : 'broadcast',
    });

    let targets;
    if (b.technicianId) {
      if (!mongoose.isValidObjectId(b.technicianId)) throw fail(404, 'Technician not found.');
      const tech = await Technician.findById(b.technicianId).populate('user', 'name banned');
      if (!tech || tech.user?.banned) throw fail(404, 'Technician not found.');
      if (!tech.services.includes(b.category)) throw fail(400, `${tech.user.name} doesn't offer ${CATEGORIES[b.category]}.`);
      if (preferredType === 'now' && tech.status === 'offline') {
        throw fail(400, `${tech.user.name} is offline right now. Pick a later time or another technician.`);
      }
      targets = [tech];
    } else {
      targets = await findEligible(draft, radius);
    }

    draft.code = await nextRequestCode();
    draft.candidates = targets.map((t) => t._id);
    draft.offeredAt = new Date();
    draft.timeline = [
      {
        status: 'submitted',
        by: 'customer',
        note:
          draft.mode === 'direct'
            ? `Sent to ${targets[0].user.name}`
            : targets.length
              ? `Sent to ${targets.length} nearby technician${targets.length > 1 ? 's' : ''}`
              : 'No available technicians nearby yet',
      },
    ];
    await draft.save();
    await offerTo(draft, targets);

    res.status(201).json(serializeRequest(await load(draft._id), req.user));
  } catch (e) {
    deleteUpload(photo);
    throw e;
  }
});

// ---------- Lists ----------

router.get('/my', requireAuth, requireRole('customer'), async (req, res) => {
  const list = await RepairRequest.find({ customer: req.user._id }).sort({ createdAt: -1 }).limit(200).populate(POPULATE);
  res.json(list.map((r) => serializeRequest(r, req.user)));
});

// Open requests sent to this technician.
router.get('/incoming', requireAuth, requireTechProfile, async (req, res) => {
  const list = await RepairRequest.find({
    status: 'pending',
    technician: null,
    candidates: req.tech._id,
    rejectedBy: { $ne: req.tech._id },
  })
    .sort({ createdAt: -1 })
    .populate(POPULATE);
  const rank = { emergency: 0, urgent: 1, normal: 2 };
  res.json(
    list
      .map((r) => serializeRequest(r, req.user, { techProfile: req.tech }))
      .sort((a, b) => rank[a.urgency] - rank[b.urgency] || new Date(b.createdAt) - new Date(a.createdAt))
  );
});

// Jobs assigned to this technician (active + history).
router.get('/assigned', requireAuth, requireTechProfile, async (req, res) => {
  const list = await RepairRequest.find({ technician: req.tech._id }).sort({ updatedAt: -1 }).limit(300).populate(POPULATE);
  res.json(list.map((r) => serializeRequest(r, req.user, { techProfile: req.tech })));
});

router.get('/:id', requireAuth, async (req, res) => {
  await loadOr404(req.params.id);
  const r = await load(req.params.id);
  const tech = req.user.role === 'technician' ? await Technician.findOne({ user: req.user._id }) : null;
  const isCustomer = sid(r.customer) === sid(req.user);
  const isAssigned = tech && r.technician && sid(r.technician) === sid(tech);
  const isCandidate = tech && r.candidates.some((c) => sid(c) === sid(tech));
  if (!isCustomer && !isAssigned && !isCandidate && req.user.role !== 'admin') throw fail(403, 'You do not have access to this request.');
  res.json(serializeRequest(r, req.user, { techProfile: tech }));
});

// ---------- Technician actions ----------

router.patch('/:id/accept', requireAuth, requireTechProfile, async (req, res) => {
  const before = await loadOr404(req.params.id);
  const now = new Date();
  const r = await RepairRequest.findOneAndUpdate(
    // Atomic: the first technician to accept gets the job.
    { _id: before._id, status: 'pending', technician: null, candidates: req.tech._id, rejectedBy: { $ne: req.tech._id } },
    {
      $set: { technician: req.tech._id, status: 'accepted', acceptedAt: now, scheduledAt: before.scheduledAt || now },
      $unset: { proposal: 1 },
      $push: { timeline: { status: 'accepted', by: 'technician', at: now, note: `${req.tech.user.name} confirmed the service` } },
    },
    { new: true }
  );
  if (!r) {
    if (before.technician) throw fail(409, 'Another technician has already accepted this request.');
    throw fail(409, 'This request is no longer open.');
  }
  await recordResponse(req.tech._id, before);

  const km = distanceKm(pointOf(r), pointOf(req.tech));
  await notify(r.customer, {
    type: 'accepted',
    title: `${req.tech.user.name} accepted your request ${r.code}`,
    body: r.preferredType === 'now' ? `Estimated arrival in about ${etaMinutes(km)} minutes.` : `Scheduled for ${fmtTime(r.scheduledAt)}.`,
    request: r._id,
  });
  // Remove it from other technicians' incoming lists.
  const others = await Technician.find({ _id: { $in: r.candidates.filter((c) => sid(c) !== sid(req.tech)) } }).select('user').lean();
  others.forEach((t) => emitToUser(sid(t.user), 'request:taken', { id: sid(r) }));
  await broadcastUpdate(r, 'request:accepted');
  res.json(serializeRequest(await load(r._id), req.user, { techProfile: req.tech }));
});

router.patch('/:id/reject', requireAuth, requireTechProfile, async (req, res) => {
  const r = await loadOr404(req.params.id);
  const isCandidate = r.candidates.some((c) => sid(c) === sid(req.tech));
  if (!isCandidate || r.status !== 'pending' || r.technician) throw fail(409, 'This request is no longer open.');
  if (r.rejectedBy.some((x) => sid(x) === sid(req.tech))) return res.json({ ok: true });

  const reason = String(req.body.reason || '').slice(0, 200);
  r.rejectedBy.push(req.tech._id);
  if (r.proposal?.technician && sid(r.proposal.technician) === sid(req.tech)) r.proposal = undefined;
  await recordResponse(req.tech._id, r);

  const allDeclined = r.candidates.every((c) => r.rejectedBy.some((x) => sid(x) === sid(c)));
  if (r.mode === 'direct') {
    r.status = 'rejected';
    r.timeline.push({ status: 'rejected', by: 'technician', note: `${req.tech.user.name} can't take this job${reason ? `: ${reason}` : ''}` });
    await notify(r.customer, {
      type: 'rejected',
      title: `${req.tech.user.name} can't take request ${r.code}`,
      body: reason || 'Choose another technician or send it to everyone nearby.',
      request: r._id,
    });
  } else if (allDeclined) {
    r.timeline.push({ status: 'rejected', by: 'system', note: 'All notified technicians declined' });
    await notify(r.customer, {
      type: 'rejected',
      title: `No technician has taken ${r.code} yet`,
      body: 'All notified technicians declined. Try expanding the search radius.',
      request: r._id,
    });
  }
  await r.save();
  await broadcastUpdate(r, 'request:rejected');
  res.json({ ok: true });
});

// Technician suggests a different appointment time.
router.patch('/:id/propose', requireAuth, requireTechProfile, async (req, res) => {
  const r = await loadOr404(req.params.id);
  const isCandidate = r.candidates.some((c) => sid(c) === sid(req.tech));
  if (!isCandidate || r.status !== 'pending' || r.technician) throw fail(409, 'This request is no longer open.');
  if (r.proposal?.technician && sid(r.proposal.technician) !== sid(req.tech)) {
    throw fail(409, 'Another technician has already proposed a time. Accept the request or wait.');
  }
  const at = new Date(req.body.at);
  if (Number.isNaN(at.getTime()) || at < Date.now()) throw fail(400, 'Choose a future time.');
  const note = String(req.body.note || '').slice(0, 200);
  const firstResponse = !r.proposal?.at;
  r.proposal = { technician: req.tech._id, at, note };
  r.timeline.push({ status: 'rescheduled', by: 'technician', note: `${req.tech.user.name} proposed ${fmtTime(at)}${note ? ` – ${note}` : ''}` });
  await r.save();
  if (firstResponse) await recordResponse(req.tech._id, r);
  await notify(r.customer, {
    type: 'rescheduled',
    title: `${req.tech.user.name} suggested a different time for ${r.code}`,
    body: `${fmtTime(at)}${note ? ` · “${note}”` : ''}. Accept or decline on the request page.`,
    request: r._id,
  });
  await broadcastUpdate(r);
  res.json(serializeRequest(await load(r._id), req.user, { techProfile: req.tech }));
});

const NEXT = { accepted: ['on_the_way', 'in_progress'], on_the_way: ['in_progress'], in_progress: ['completed'] };
const STATUS_TEXT = {
  on_the_way: (name, eta) => [`${name} is on the way`, `Estimated arrival in about ${eta} minutes.`],
  in_progress: (name) => [`Repair in progress`, `${name} has started working on it.`],
  completed: (name, _eta, amount) => [`Repair completed`, `Amount: ₹${amount}. Please rate ${name}.`],
};

router.patch('/:id/status', requireAuth, requireTechProfile, async (req, res) => {
  const r = await loadOr404(req.params.id);
  if (!r.technician || sid(r.technician) !== sid(req.tech)) throw fail(403, 'This job is not assigned to you.');
  const { status } = req.body;
  if (!NEXT[r.status]?.includes(status)) throw fail(409, `Can't change status from ${r.status} to ${status}.`);

  const now = new Date();
  r.status = status;
  let amount;
  if (status === 'completed') {
    amount = Math.round(Number(req.body.amount));
    if (!Number.isFinite(amount) || amount < 0) amount = req.tech.visitFee + req.tech.hourlyRate;
    r.amount = amount;
    r.completedAt = now;
    await Technician.updateOne({ _id: req.tech._id }, { $inc: { 'stats.completedJobs': 1, 'stats.earnings': amount } });
  }
  const eta = etaMinutes(distanceKm(pointOf(r), pointOf(req.tech)));
  const [title, body] = STATUS_TEXT[status](req.tech.user.name, eta, amount);
  r.timeline.push({ status, by: 'technician', at: now, note: body });
  await r.save();
  await syncAutoBusy(req.tech._id);

  await notify(r.customer, { type: status, title: `${r.code}: ${title}`, body, request: r._id });
  await broadcastUpdate(r);
  res.json(serializeRequest(await load(r._id), req.user, { techProfile: req.tech }));
});

// ---------- Customer actions ----------

const customerOwned = async (req) => {
  const r = await loadOr404(req.params.id);
  if (sid(r.customer) !== sid(req.user)) throw fail(403, 'This is not your request.');
  return r;
};

// Accept or decline a technician's proposed time.
router.patch('/:id/proposal', requireAuth, requireRole('customer'), async (req, res) => {
  const r = await customerOwned(req);
  if (r.status !== 'pending' || !r.proposal?.at) throw fail(409, 'There is no pending time proposal.');
  const tech = await Technician.findById(r.proposal.technician).populate('user', 'name');
  if (!tech) throw fail(404, 'Technician not found.');

  if (req.body.accept) {
    const now = new Date();
    r.technician = tech._id;
    r.status = 'accepted';
    r.acceptedAt = now;
    r.scheduledAt = r.proposal.at;
    r.preferredType = 'scheduled';
    r.timeline.push({ status: 'accepted', by: 'customer', at: now, note: `You accepted ${tech.user.name}'s time: ${fmtTime(r.proposal.at)}` });
    r.proposal = undefined;
    await r.save();
    await notify(tech.user._id, {
      type: 'accepted',
      title: `Customer accepted your time for ${r.code}`,
      body: `Job confirmed for ${fmtTime(r.scheduledAt)}.`,
      request: r._id,
    });
    const others = await Technician.find({ _id: { $in: r.candidates.filter((c) => sid(c) !== sid(tech)) } }).select('user').lean();
    others.forEach((t) => emitToUser(sid(t.user), 'request:taken', { id: sid(r) }));
    await broadcastUpdate(r, 'request:accepted');
  } else {
    r.rejectedBy.addToSet(tech._id);
    r.timeline.push({ status: 'rejected', by: 'customer', note: `You declined ${tech.user.name}'s proposed time` });
    r.proposal = undefined;
    if (r.mode === 'direct') r.status = 'rejected';
    await r.save();
    await notify(tech.user._id, {
      type: 'rejected',
      title: `Customer declined your proposed time for ${r.code}`,
      body: 'The request has been closed for you.',
      request: r._id,
    });
    await broadcastUpdate(r, 'request:rejected');
  }
  res.json(serializeRequest(await load(r._id), req.user));
});

// Send to more technicians by widening the search radius.
router.patch('/:id/expand', requireAuth, requireRole('customer'), async (req, res) => {
  const r = await customerOwned(req);
  if (!['pending', 'rejected'].includes(r.status) || r.technician) throw fail(409, 'This request is no longer waiting for a technician.');
  const radius = Math.min(MAX_RADIUS_KM, Math.max(r.searchRadius + 1, Number(req.body.radius) || r.searchRadius + 5));
  const fresh = await findEligible(r, radius, [...r.candidates, ...r.rejectedBy]);
  r.searchRadius = radius;
  r.mode = 'broadcast';
  r.status = 'pending';
  r.offeredAt = new Date();
  r.candidates.push(...fresh.map((t) => t._id));
  r.timeline.push({
    status: 'expanded',
    by: 'customer',
    note: `Search widened to ${radius} km · sent to ${fresh.length} more technician${fresh.length === 1 ? '' : 's'}`,
  });
  await r.save();
  await offerTo(r, fresh);
  await broadcastUpdate(r);
  res.json({ ...serializeRequest(await load(r._id), req.user), newlyNotified: fresh.length });
});

// Send the request directly to a chosen technician instead.
router.patch('/:id/assign', requireAuth, requireRole('customer'), async (req, res) => {
  const r = await customerOwned(req);
  if (!['pending', 'rejected'].includes(r.status) || r.technician) throw fail(409, 'This request is no longer waiting for a technician.');
  if (!mongoose.isValidObjectId(req.body.technicianId)) throw fail(404, 'Technician not found.');
  const tech = await Technician.findById(req.body.technicianId).populate('user', 'name banned');
  if (!tech || tech.user?.banned) throw fail(404, 'Technician not found.');
  if (!tech.services.includes(r.category)) throw fail(400, `${tech.user.name} doesn't offer this service.`);
  if (r.rejectedBy.some((x) => sid(x) === sid(tech))) throw fail(409, `${tech.user.name} already declined this request.`);

  const previous = r.candidates.filter((c) => sid(c) !== sid(tech));
  r.mode = 'direct';
  r.candidates = [tech._id];
  r.status = 'pending';
  r.proposal = undefined;
  r.offeredAt = new Date();
  r.timeline.push({ status: 'reassigned', by: 'customer', note: `Sent directly to ${tech.user.name}` });
  await r.save();
  const prevTechs = await Technician.find({ _id: { $in: previous } }).select('user').lean();
  prevTechs.forEach((t) => emitToUser(sid(t.user), 'request:taken', { id: sid(r) }));
  await offerTo(r, [tech]);
  await broadcastUpdate(r);
  res.json(serializeRequest(await load(r._id), req.user));
});

// ---------- Cancel (customer or assigned technician) ----------

router.patch('/:id/cancel', requireAuth, async (req, res) => {
  const r = await loadOr404(req.params.id);
  const reason = String(req.body.reason || '').slice(0, 200);
  const tech = req.user.role === 'technician' ? await Technician.findOne({ user: req.user._id }).populate('user', 'name') : null;

  if (sid(r.customer) === sid(req.user)) {
    if (!['pending', 'accepted', 'on_the_way', 'rejected'].includes(r.status)) throw fail(409, 'This request can no longer be cancelled.');
    const assigned = r.technician;
    r.status = 'cancelled';
    r.cancelledAt = new Date();
    r.cancelledBy = 'customer';
    r.cancelReason = reason;
    r.timeline.push({ status: 'cancelled', by: 'customer', note: reason ? `Cancelled: ${reason}` : 'Cancelled by customer' });
    await r.save();
    if (assigned) {
      const t = await Technician.findById(assigned).select('user');
      await notify(t.user, { type: 'cancelled', title: `Customer cancelled ${r.code}`, body: reason || 'The job has been cancelled.', request: r._id });
      await syncAutoBusy(assigned);
    }
    await broadcastUpdate(r);
    return res.json(serializeRequest(await load(r._id), req.user));
  }

  if (tech && r.technician && sid(r.technician) === sid(tech)) {
    if (!['accepted', 'on_the_way'].includes(r.status)) throw fail(409, 'This job can no longer be cancelled.');
    // Counts against the technician's reliability.
    await Technician.updateOne({ _id: tech._id }, { $inc: { 'stats.cancelledJobs': 1 } });
    r.rejectedBy.addToSet(tech._id);
    r.technician = null;
    r.acceptedAt = undefined;
    r.offeredAt = new Date();
    r.status = r.mode === 'direct' ? 'rejected' : 'pending';
    r.timeline.push({ status: 'cancelled', by: 'technician', note: `${tech.user.name} cancelled${reason ? `: ${reason}` : ''}` });
    await r.save();
    await notify(r.customer, {
      type: 'cancelled',
      title: `${tech.user.name} cancelled ${r.code}`,
      body: r.mode === 'direct' ? 'Please choose another technician.' : 'We are looking for another nearby technician.',
      request: r._id,
    });
    if (r.mode === 'broadcast') {
      // Re-offer to technicians who haven't declined.
      const remaining = await Technician.find({ _id: { $in: r.candidates.filter((c) => !r.rejectedBy.some((x) => sid(x) === sid(c))) } }).populate('user', 'name');
      await offerTo(r, remaining);
    }
    await syncAutoBusy(tech._id);
    await broadcastUpdate(r);
    return res.json({ ok: true });
  }

  throw fail(403, 'You cannot cancel this request.');
});

export default router;
