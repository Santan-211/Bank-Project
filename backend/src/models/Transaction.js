import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
  reference: { type: String, required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  counterparty: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  type: { type: String, enum: ['DEPOSIT', 'WITHDRAWAL', 'TRANSFER', 'TRANSFER_IN', 'LOAN_DISBURSEMENT', 'LOAN_REPAYMENT', 'BILL_PAYMENT', 'SAVINGS', 'FIXED_DEPOSIT'], required: true },
  amount: { type: Number, required: true, min: 0.01 },
  description: { type: String, required: true },
  status: { type: String, enum: ['SUCCESS', 'PENDING', 'FAILED'], default: 'SUCCESS' },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

export default mongoose.model('Transaction', transactionSchema);
