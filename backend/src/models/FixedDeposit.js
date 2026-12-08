import mongoose from 'mongoose';

const fixedDepositSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  amount: { type: Number, required: true, min: 1 },
  durationMonths: { type: Number, required: true, min: 1, max: 60 },
  maturityDate: { type: Date, required: true },
  status: { type: String, enum: ['ACTIVE', 'MATURED', 'CLOSED'], default: 'ACTIVE' }
}, { timestamps: true });

export default mongoose.model('FixedDeposit', fixedDepositSchema);
