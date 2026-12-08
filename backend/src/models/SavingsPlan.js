import mongoose from 'mongoose';

const savingsPlanSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  targetAmount: { type: Number, required: true, min: 1 },
  contributionAmount: { type: Number, required: true, min: 1 },
  frequency: { type: String, enum: ['WEEKLY', 'MONTHLY'], required: true },
  savedAmount: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ['ACTIVE', 'COMPLETED'], default: 'ACTIVE' }
}, { timestamps: true });

export default mongoose.model('SavingsPlan', savingsPlanSchema);
