import 'dotenv/config';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import express from 'express';
import { CATEGORIES, DEFAULT_RADIUS_KM, MAX_RADIUS_KM, RESPONSE_TIMEOUT_SEC } from './config/index.js';
import { connectDb, disconnectDb } from './db.js';
import { optionalAuth } from './middleware/auth.js';
import User from './models/User.js';
import { initRealtime } from './realtime.js';
import adminRoutes from './routes/admin.js';
import authRoutes from './routes/auth.js';
import notificationRoutes from './routes/notifications.js';
import requestRoutes from './routes/requests.js';
import reviewRoutes from './routes/reviews.js';
import technicianRoutes from './routes/technicians.js';
import { seedDemo } from './seed.js';
import { UPLOAD_DIR } from './upload.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 5050;
const corsOrigin = process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : true;

const app = express();
app.use(cors({ origin: corsOrigin }));
app.use(express.json({ limit: '100kb' }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));

app.use('/api', optionalAuth);
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.get('/api/config', (_req, res) =>
  res.json({ categories: CATEGORIES, responseTimeoutSec: RESPONSE_TIMEOUT_SEC, defaultRadiusKm: DEFAULT_RADIUS_KM, maxRadiusKm: MAX_RADIUS_KM })
);
app.use('/api/auth', authRoutes);
app.use('/api/technicians', technicianRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// In production, serve the built React app from the same server.
const dist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api|uploads|socket\.io).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Photo must be under 5 MB.' });
  if (err.status) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

const server = http.createServer(app);
initRealtime(server, corsOrigin);

await connectDb();
if (process.env.SEED_DEMO !== 'false' && (await User.estimatedDocumentCount()) === 0) await seedDemo();
server.listen(PORT, () => console.log(`[api] http://localhost:${PORT}`));

const shutdown = async () => {
  server.close();
  await disconnectDb().catch(() => {});
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
