import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const reviewSchema = new mongoose.Schema(
  {
    customer: { type: ObjectId, ref: 'User', required: true },
    technician: { type: ObjectId, ref: 'Technician', required: true, index: true },
    repairRequest: { type: ObjectId, ref: 'RepairRequest', required: true, unique: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    review: { type: String, maxlength: 1000, default: '' },
    tags: [String],
  },
  { timestamps: true }
);

export default mongoose.model('Review', reviewSchema);
