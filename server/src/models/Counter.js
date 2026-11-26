import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({ _id: String, seq: Number });
const Counter = mongoose.model('Counter', counterSchema);

/** Human-friendly request numbers: RP1001, RP1002, … */
export async function nextRequestCode() {
  const c = await Counter.findByIdAndUpdate('request', { $inc: { seq: 1 } }, { new: true, upsert: true });
  return `RP${1000 + c.seq}`;
}

export default Counter;
