import { asyncRouter } from '../asyncRouter.js';
import bcrypt from 'bcryptjs';
import Technician from '../models/Technician.js';
import User from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = asyncRouter();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function session(user) {
  const hasProfile = user.role === 'technician' ? Boolean(await Technician.exists({ user: user._id })) : undefined;
  return { ...user.toPublic(), hasTechProfile: hasProfile };
}

router.post('/register', async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const phone = String(req.body.phone || '').trim();
  const role = req.body.role === 'technician' ? 'technician' : 'customer';
  if (name.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  if (!/^[0-9+\-\s]{7,20}$/.test(phone)) return res.status(400).json({ error: 'Please enter a valid phone number.' });
  if (await User.exists({ email })) return res.status(409).json({ error: 'An account with this email already exists.' });

  const user = await User.create({ name, email, phone, role, passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json({ token: signToken(user), user: await session(user) });
});

router.post('/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(String(req.body.password || ''), user.passwordHash))) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }
  if (user.banned) return res.status(403).json({ error: 'Your account has been suspended.' });
  res.json({ token: signToken(user), user: await session(user) });
});

router.get('/me', requireAuth, async (req, res) => res.json({ user: await session(req.user) }));

export default router;
