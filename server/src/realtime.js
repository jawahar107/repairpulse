import { Server } from 'socket.io';
import { verifyToken } from './middleware/auth.js';
import RepairRequest from './models/RepairRequest.js';
import User from './models/User.js';

let io = null;

export function initRealtime(httpServer, corsOrigin) {
  io = new Server(httpServer, { cors: { origin: corsOrigin } });

  io.use(async (socket, next) => {
    const id = verifyToken(socket.handshake.auth?.token);
    if (id) {
      const user = await User.findById(id).select('role banned').lean().catch(() => null);
      if (user && !user.banned) socket.data.user = { id, role: user.role };
    }
    next();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    if (user) socket.join(`user:${user.id}`);

    // Live tracking page: join the request's room (only participants).
    socket.on('request:subscribe', async (requestId, ack) => {
      if (!user) return ack?.({ ok: false });
      const r = await RepairRequest.findById(requestId).populate('technician', 'user').lean().catch(() => null);
      const allowed =
        r && (String(r.customer) === user.id || String(r.technician?.user) === user.id || user.role === 'admin');
      if (allowed) socket.join(`request:${requestId}`);
      ack?.({ ok: Boolean(allowed) });
    });
    socket.on('request:unsubscribe', (requestId) => socket.leave(`request:${requestId}`));
  });
}

export const emitToUser = (userId, event, data) => io?.to(`user:${userId}`).emit(event, data);
export const emitToRequest = (requestId, event, data) => io?.to(`request:${requestId}`).emit(event, data);
export const emitAll = (event, data) => io?.emit(event, data);
