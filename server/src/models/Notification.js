import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: String, // request_new | accepted | rejected | on_the_way | rescheduled | in_progress | completed | cancelled | taken
  title: String,
  body: String,
  request: { type: mongoose.Schema.Types.ObjectId, ref: 'RepairRequest' },
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now, expires: 30 * 24 * 3600 },
});

export default mongoose.model('Notification', notificationSchema);
