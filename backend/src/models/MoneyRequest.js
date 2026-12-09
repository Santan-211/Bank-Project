import mongoose from 'mongoose';

const moneyRequestSchema = new mongoose.Schema({
  requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  amount: { type: Number, required: true, min: 0.01 },
  note: { type: String, trim: true, maxlength: 160, default: '' },
  status: { type: String, enum: ['PENDING', 'PAID', 'DECLINED'], default: 'PENDING' },
  transaction: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction' }
}, { timestamps: true });

export default mongoose.model('MoneyRequest', moneyRequestSchema);
