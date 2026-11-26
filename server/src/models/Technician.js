import mongoose from 'mongoose';
import { CATEGORY_KEYS, TECH_STATUSES } from '../config/index.js';

const technicianSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    services: [{ type: String, enum: CATEGORY_KEYS }],
    experience: { type: Number, min: 0, max: 60, default: 0 },
    bio: { type: String, maxlength: 500, default: '' },
    languages: [String],
    visitFee: { type: Number, min: 0, default: 199 },
    hourlyRate: { type: Number, min: 0, default: 300 },

    status: { type: String, enum: TECH_STATUSES, default: 'offline' },
    statusUpdatedAt: { type: Date, default: Date.now },
    autoBusy: { type: Boolean, default: false }, // set busy automatically while on a job

    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    areaName: { type: String, default: '' },
    serviceRadius: { type: Number, min: 1, max: 50, default: 10 }, // km

    // Weekly availability calendar.
    schedule: {
      days: { type: [Number], default: [1, 2, 3, 4, 5, 6] }, // 0 = Sunday
      start: { type: Number, min: 0, max: 23, default: 9 },
      end: { type: Number, min: 1, max: 24, default: 19 },
    },

    verification: {
      id: { type: Boolean, default: false },
      background: { type: Boolean, default: false },
      certified: { type: Boolean, default: false },
    },

    // History used by the reliability score.
    stats: {
      completedJobs: { type: Number, default: 0 },
      cancelledJobs: { type: Number, default: 0 }, // cancelled by the technician after accepting
      requestsReceived: { type: Number, default: 0 },
      responses: { type: Number, default: 0 }, // accepted + rejected + proposed
      responseSecondsTotal: { type: Number, default: 0 },
      earnings: { type: Number, default: 0 },
    },
    ratingSum: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

technicianSchema.index({ location: '2dsphere' });

export default mongoose.model('Technician', technicianSchema);
