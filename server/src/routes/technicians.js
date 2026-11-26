import { asyncRouter } from '../asyncRouter.js';
import mongoose from 'mongoose';
import { CATEGORY_KEYS, DEFAULT_RADIUS_KM, MAX_RADIUS_KM, TECH_STATUSES } from '../config/index.js';
import RepairRequest from '../models/RepairRequest.js';
import Review from '../models/Review.js';
import Technician from '../models/Technician.js';
import User from '../models/User.js';
import { requireAuth, requireRole, requireTechProfile } from '../middleware/auth.js';
import { emitAll } from '../realtime.js';
import { serializeTechnician } from '../services/serialize.js';

const router = asyncRouter();
const USER_FIELDS = 'name phone banned';

function parseLocation(q) {
  const lat = Number(q.lat);
  const lng = Number(q.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

const SORTS = {
  nearest: (a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9),
  rating: (a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount,
  reliability: (a, b) => b.reliability.score - a.reliability.score,
  eta: (a, b) => (a.etaMinutes ?? 1e9) - (b.etaMinutes ?? 1e9),
  price: (a, b) => a.visitFee - b.visitFee,
};
const STATUS_ORDER = { available: 0, busy: 1, offline: 2 };

/**
 * Search technicians.
 * ?category=&lat=&lng=&radius=5&availability=available|online|any&sort=nearest|rating|reliability|eta|price&q=
 */
export async function searchTechnicians(query, { requireLocation = false } = {}) {
  const from = parseLocation(query);
  if (requireLocation && !from) throw Object.assign(new Error('lat and lng are required.'), { status: 400 });

  const filter = {};
  if (CATEGORY_KEYS.includes(query.category)) filter.services = query.category;
  if (query.availability === 'available') filter.status = 'available';
  else if (query.availability === 'online') filter.status = { $ne: 'offline' };

  let docs;
  if (from) {
    const radiusKm = Math.min(MAX_RADIUS_KM, Math.max(1, Number(query.radius) || DEFAULT_RADIUS_KM));
    docs = await Technician.aggregate([
      {
        $geoNear: {
          near: { type: 'Point', coordinates: [from.lng, from.lat] },
          distanceField: 'dist',
          maxDistance: radiusKm * 1000,
          spherical: true,
          query: filter,
        },
      },
      { $limit: 200 },
    ]);
    // Only technicians who travel this far.
    docs = docs.filter((t) => t.dist <= t.serviceRadius * 1000);
    await Technician.populate(docs, { path: 'user', select: USER_FIELDS });
  } else {
    docs = await Technician.find(filter).limit(200).populate('user', USER_FIELDS).lean();
  }

  const q = String(query.q || '').trim().toLowerCase();
  let list = docs
    .filter((t) => t.user && !t.user.banned)
    .filter((t) => !q || t.user.name.toLowerCase().includes(q) || t.bio?.toLowerCase().includes(q))
    .map((t) => serializeTechnician(t, { from }));

  const sort = SORTS[query.sort] || (from ? SORTS.nearest : SORTS.reliability);
  // Available technicians first, then the chosen order.
  list = list.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || sort(a, b));
  return list;
}

router.get('/', async (req, res) => res.json(await searchTechnicians(req.query)));
router.get('/nearby', async (req, res) => res.json(await searchTechnicians(req.query, { requireLocation: true })));

// ---- Technician's own profile ----
router.get('/me', requireAuth, requireRole('technician'), async (req, res) => {
  const t = await Technician.findOne({ user: req.user._id }).populate('user', USER_FIELDS);
  if (!t) return res.status(404).json({ error: 'No profile yet.', code: 'NO_PROFILE' });
  res.json(serializeTechnician(t, { showPhone: true }));
});

// Create or update the profile.
router.put('/me', requireAuth, requireRole('technician'), async (req, res) => {
  const b = req.body;
  const services = (Array.isArray(b.services) ? b.services : []).filter((s) => CATEGORY_KEYS.includes(s));
  if (!services.length) return res.status(400).json({ error: 'Choose at least one service.' });
  const loc = parseLocation(b);
  if (!loc) return res.status(400).json({ error: 'Set your base location.' });
  const days = (Array.isArray(b.schedule?.days) ? b.schedule.days : []).map(Number).filter((d) => d >= 0 && d <= 6);
  const start = Number(b.schedule?.start);
  const end = Number(b.schedule?.end);
  if (!days.length) return res.status(400).json({ error: 'Choose your working days.' });
  if (!(start >= 0 && end <= 24 && end > start)) return res.status(400).json({ error: 'Working hours are not valid.' });

  const data = {
    services,
    experience: Math.min(60, Math.max(0, Number(b.experience) || 0)),
    bio: String(b.bio || '').slice(0, 500),
    languages: (Array.isArray(b.languages) ? b.languages : []).map(String).slice(0, 6),
    visitFee: Math.max(0, Number(b.visitFee) || 0),
    hourlyRate: Math.max(0, Number(b.hourlyRate) || 0),
    location: { type: 'Point', coordinates: [loc.lng, loc.lat] },
    areaName: String(b.areaName || '').slice(0, 60),
    serviceRadius: Math.min(50, Math.max(1, Number(b.serviceRadius) || 10)),
    schedule: { days: [...new Set(days)].sort(), start, end },
  };

  let t = await Technician.findOne({ user: req.user._id });
  if (t) t.set(data);
  else t = new Technician({ ...data, user: req.user._id, status: 'available' });
  await t.save();

  if (b.phone) await User.updateOne({ _id: req.user._id }, { phone: String(b.phone).slice(0, 20) });
  await t.populate('user', USER_FIELDS);
  const out = serializeTechnician(t, { showPhone: true });
  emitAll('technician:updated', { id: out.id, status: out.status, statusUpdatedAt: out.statusUpdatedAt });
  res.json(out);
});

// Live availability toggle.
router.patch('/availability', requireAuth, requireTechProfile, async (req, res) => {
  const { status } = req.body;
  if (!TECH_STATUSES.includes(status)) return res.status(400).json({ error: 'Unknown status.' });
  req.tech.status = status;
  req.tech.statusUpdatedAt = new Date();
  req.tech.autoBusy = false;
  await req.tech.save();
  emitAll('technician:updated', { id: String(req.tech._id), status, statusUpdatedAt: req.tech.statusUpdatedAt });
  res.json({ status, statusUpdatedAt: req.tech.statusUpdatedAt });
});

// ---- Public profile ----
router.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Technician not found.' });
  const t = await Technician.findById(req.params.id).populate('user', USER_FIELDS);
  if (!t || t.user?.banned) return res.status(404).json({ error: 'Technician not found.' });

  const from = parseLocation(req.query);
  const [reviews, upcoming] = await Promise.all([
    Review.find({ technician: t._id }).sort({ createdAt: -1 }).limit(20).populate('customer', 'name').populate('repairRequest', 'category'),
    // Booked time slots for the availability calendar.
    RepairRequest.find({
      scheduledAt: { $gte: new Date(Date.now() - 3600e3) },
      $or: [
        { technician: t._id, status: { $in: ['accepted', 'on_the_way', 'in_progress'] } },
        { mode: 'direct', candidates: t._id, status: 'pending' },
      ],
    }).select('scheduledAt'),
  ]);

  res.json({
    ...serializeTechnician(t, { from }),
    reviews: reviews.map(serializeReview),
    bookedSlots: upcoming.map((r) => r.scheduledAt),
  });
});

router.get('/:id/reviews', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Technician not found.' });
  const reviews = await Review.find({ technician: req.params.id }).sort({ createdAt: -1 }).limit(100).populate('customer', 'name').populate('repairRequest', 'category');
  res.json(reviews.map(serializeReview));
});

export const serializeReview = (r) => ({
  id: String(r._id),
  rating: r.rating,
  review: r.review,
  tags: r.tags,
  customer: r.customer?.name?.split(' ')[0] ?? 'Customer',
  category: r.repairRequest?.category ?? null,
  createdAt: r.createdAt,
});

export default router;
