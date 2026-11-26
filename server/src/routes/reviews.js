import mongoose from 'mongoose';
import { asyncRouter } from '../asyncRouter.js';
import RepairRequest from '../models/RepairRequest.js';
import Review from '../models/Review.js';
import Technician from '../models/Technician.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { emitAll } from '../realtime.js';
import { notify } from '../services/notify.js';

const router = asyncRouter();
const TAGS = ['On time', 'Fair price', 'Quality work', 'Polite', 'Explained the problem', 'Clean work'];

// POST /api/reviews { requestId, rating, review, tags } – only after a completed repair.
router.post('/', requireAuth, requireRole('customer'), async (req, res) => {
  const { requestId } = req.body;
  if (!mongoose.isValidObjectId(requestId)) return res.status(404).json({ error: 'Request not found.' });
  const r = await RepairRequest.findById(requestId);
  if (!r || String(r.customer) !== String(req.user._id)) return res.status(404).json({ error: 'Request not found.' });
  if (r.status !== 'completed') return res.status(409).json({ error: 'You can review a technician after the repair is completed.' });
  if (r.reviewed) return res.status(409).json({ error: 'You have already reviewed this repair.' });

  const rating = Math.round(Number(req.body.rating));
  if (!(rating >= 1 && rating <= 5)) return res.status(400).json({ error: 'Choose a rating from 1 to 5 stars.' });
  const review = await Review.create({
    customer: req.user._id,
    technician: r.technician,
    repairRequest: r._id,
    rating,
    review: String(req.body.review || '').trim().slice(0, 1000),
    tags: (Array.isArray(req.body.tags) ? req.body.tags : []).filter((t) => TAGS.includes(t)),
  });
  r.reviewed = true;
  await r.save();
  const tech = await Technician.findByIdAndUpdate(r.technician, { $inc: { ratingSum: rating, ratingCount: 1 } }, { new: true });
  await notify(tech.user, {
    type: 'review',
    title: `New ${rating}★ review for ${r.code}`,
    body: review.review || 'A customer rated your service.',
    request: r._id,
  });
  emitAll('technician:updated', { id: String(tech._id), status: tech.status, statusUpdatedAt: tech.statusUpdatedAt });
  res.status(201).json({ id: String(review._id), rating });
});

export default router;
