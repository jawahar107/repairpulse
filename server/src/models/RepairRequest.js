import mongoose from 'mongoose';
import { CATEGORY_KEYS, URGENCIES } from '../config/index.js';

const { ObjectId } = mongoose.Schema.Types;

const timelineSchema = new mongoose.Schema(
  {
    status: String, // submitted | accepted | on_the_way | in_progress | completed | cancelled | rejected | rescheduled | expanded | reassigned
    at: { type: Date, default: Date.now },
    note: String,
    by: String, // 'customer' | 'technician' | 'system'
  },
  { _id: false }
);

const repairRequestSchema = new mongoose.Schema(
  {
    code: { type: String, unique: true }, // RP1042
    customer: { type: ObjectId, ref: 'User', required: true },
    technician: { type: ObjectId, ref: 'Technician', default: null }, // assigned technician

    // 'direct' = sent to one chosen technician, 'broadcast' = sent to all eligible nearby technicians.
    mode: { type: String, enum: ['direct', 'broadcast'], required: true },
    candidates: [{ type: ObjectId, ref: 'Technician' }],
    rejectedBy: [{ type: ObjectId, ref: 'Technician' }],
    searchRadius: { type: Number, default: 5 },
    offeredAt: { type: Date, default: Date.now }, // last time the request was (re)sent – used by the response timer

    category: { type: String, enum: CATEGORY_KEYS, required: true },
    description: { type: String, required: true, maxlength: 1000 },
    photo: String,
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
    address: { type: String, maxlength: 200, default: '' },
    contactPhone: { type: String, maxlength: 20, default: '' },
    urgency: { type: String, enum: URGENCIES, default: 'normal' },
    preferredType: { type: String, enum: ['now', 'scheduled'], default: 'now' },
    scheduledAt: Date,

    // Technician asked for a different time.
    proposal: {
      technician: { type: ObjectId, ref: 'Technician' },
      at: Date,
      note: String,
    },

    status: {
      type: String,
      enum: ['pending', 'accepted', 'on_the_way', 'in_progress', 'completed', 'cancelled', 'rejected'],
      default: 'pending',
    },
    timeline: [timelineSchema],
    acceptedAt: Date,
    completedAt: Date,
    cancelledAt: Date,
    cancelledBy: String,
    cancelReason: String,
    amount: Number, // final charge entered by the technician (demo earnings)
    reviewed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

repairRequestSchema.index({ customer: 1, createdAt: -1 });
repairRequestSchema.index({ technician: 1, status: 1 });
repairRequestSchema.index({ candidates: 1, status: 1 });

export default mongoose.model('RepairRequest', repairRequestSchema);
