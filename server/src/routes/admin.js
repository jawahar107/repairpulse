import mongoose from 'mongoose';
import { asyncRouter } from '../asyncRouter.js';
import { CATEGORY_KEYS } from '../config/index.js';
import RepairRequest from '../models/RepairRequest.js';
import Technician from '../models/Technician.js';
import User from '../models/User.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { serializeRequest, serializeTechnician } from '../services/serialize.js';

const router = asyncRouter();
router.use(requireAuth, requireRole('admin'));

router.get('/overview', async (_req, res) => {
  const since = new Date(Date.now() - 30 * 864e5);
  const [users, techs, requests] = await Promise.all([
    User.aggregate([{ $group: { _id: '$role', n: { $sum: 1 } } }]),
    Technician.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    RepairRequest.find({ createdAt: { $gte: since } }).select('status category createdAt acceptedAt').lean(),
  ]);
  const byStatus = {};
  const byCategory = Object.fromEntries(CATEGORY_KEYS.map((c) => [c, 0]));
  let acceptMinutes = 0;
  let accepted = 0;
  for (const r of requests) {
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    byCategory[r.category]++;
    if (r.acceptedAt) {
      acceptMinutes += (new Date(r.acceptedAt) - new Date(r.createdAt)) / 60000;
      accepted++;
    }
  }
  res.json({
    users: Object.fromEntries(users.map((u) => [u._id, u.n])),
    technicianStatus: Object.fromEntries(techs.map((t) => [t._id, t.n])),
    requests30d: requests.length,
    byStatus,
    byCategory,
    avgMinutesToAccept: accepted ? Math.round((acceptMinutes / accepted) * 10) / 10 : null,
  });
});

router.get('/requests', async (_req, res) => {
  const list = await RepairRequest.find()
    .sort({ createdAt: -1 })
    .limit(200)
    .populate([{ path: 'customer', select: 'name phone' }, { path: 'technician', populate: { path: 'user', select: 'name phone' } }]);
  res.json(list.map((r) => serializeRequest(r, { _id: null, role: 'admin' })));
});

router.get('/technicians', async (_req, res) => {
  const list = await Technician.find().populate('user', 'name phone email banned');
  res.json(list.map((t) => ({ ...serializeTechnician(t, { showPhone: true }), email: t.user?.email, banned: t.user?.banned })));
});

// Admin verifies technicians' identity, background check and certification.
router.patch('/technicians/:id/verification', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Not found.' });
  const t = await Technician.findById(req.params.id).populate('user', 'name phone email banned');
  if (!t) return res.status(404).json({ error: 'Not found.' });
  for (const k of ['id', 'background', 'certified']) if (typeof req.body[k] === 'boolean') t.verification[k] = req.body[k];
  await t.save();
  res.json({ ...serializeTechnician(t, { showPhone: true }), email: t.user?.email, banned: t.user?.banned });
});

router.get('/users', async (_req, res) => {
  const users = await User.find().sort({ createdAt: -1 }).limit(500);
  res.json(users.map((u) => u.toPublic()));
});

router.patch('/users/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id) || req.params.id === String(req.user._id)) return res.status(400).json({ error: 'Not allowed.' });
  const u = await User.findById(req.params.id);
  if (!u) return res.status(404).json({ error: 'Not found.' });
  if (typeof req.body.banned === 'boolean') u.banned = req.body.banned;
  await u.save();
  res.json(u.toPublic());
});

export default router;
