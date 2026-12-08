import mongoose from 'mongoose';

const loanSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  amount: { type: Number, required: true, min: 1 },
  durationMonths: { type: Number, required: true, min: 1, max: 120 },
  reason: { type: String, required: true, trim: true, maxlength: 500 },
  status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED', 'REPAID'], default: 'PENDING' },
  outstandingBalance: { type: Number, default: 0, min: 0 },
  reviewedAt: Date
}, { timestamps: true });

export default mongoose.model('Loan', loanSchema);
