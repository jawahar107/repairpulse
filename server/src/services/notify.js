import Notification from '../models/Notification.js';
import { emitToUser } from '../realtime.js';

export const serializeNotification = (n) => ({
  id: String(n._id),
  type: n.type,
  title: n.title,
  body: n.body,
  requestId: n.request ? String(n.request) : null,
  read: n.read,
  createdAt: n.createdAt,
});

/** Stores a notification and pushes it live to the user. */
export async function notify(userId, { type, title, body, request }) {
  const n = await Notification.create({ user: userId, type, title, body, request });
  emitToUser(userId, 'notification:new', serializeNotification(n));
  return n;
}
