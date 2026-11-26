import jwt from 'jsonwebtoken';
import Technician from '../models/Technician.js';
import User from '../models/User.js';

export const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';
if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET must be set in production');
  console.warn('[auth] JWT_SECRET not set – using an insecure development secret');
}

export const signToken = (user) => jwt.sign({ sub: String(user._id) }, JWT_SECRET, { expiresIn: '7d' });

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET).sub;
  } catch {
    return null;
  }
}

/** Attaches req.user if a valid Bearer token is sent. Never rejects. */
export async function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const id = header.startsWith('Bearer ') ? verifyToken(header.slice(7)) : null;
  if (id) req.user = await User.findById(id).catch(() => null);
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please log in to continue.' });
  if (req.user.banned) return res.status(403).json({ error: 'Your account has been suspended.' });
  next();
}

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: 'You do not have access to this.' });
  next();
};

/** Technician routes: loads req.tech (the technician profile). */
export async function requireTechProfile(req, res, next) {
  if (req.user?.role !== 'technician') return res.status(403).json({ error: 'Technicians only.' });
  req.tech = await Technician.findOne({ user: req.user._id }).populate('user', 'name phone');
  if (!req.tech) return res.status(409).json({ error: 'Please complete your technician profile first.', code: 'NO_PROFILE' });
  next();
}
