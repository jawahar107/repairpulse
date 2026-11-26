import { asyncRouter } from '../asyncRouter.js';
import Notification from '../models/Notification.js';
import { requireAuth } from '../middleware/auth.js';
import { serializeNotification } from '../services/notify.js';

const router = asyncRouter();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const list = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
  res.json(list.map(serializeNotification));
});

router.post('/read-all', async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ ok: true });
});

export default router;
