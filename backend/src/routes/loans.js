import { Router } from 'express';
import mongoose from 'mongoose';
import Loan from '../models/Loan.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import { protect } from '../middleware/auth.js';
import { createHttpError, createReference, validateAmount, verifyTransactionPin } from '../utils/banking.js';

const router = Router();
router.use(protect);

router.get('/', async (req, res, next) => {
  try {
    const loans = await Loan.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
    res.json({ loans });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const amount = validateAmount(req.body.amount, { maximum: 100000000 });
    const durationMonths = Number(req.body.durationMonths);
    const reason = String(req.body.reason || '').trim();
    if (!Number.isInteger(durationMonths) || durationMonths < 1 || durationMonths > 120 || reason.length < 5 || reason.length > 500) {
      return res.status(400).json({ message: 'Provide a valid duration (1–120 months) and a reason of 5–500 characters.' });
    }
    const loan = await Loan.create({ user: req.user._id, amount, durationMonths, reason });
    res.status(201).json({ message: 'Loan application submitted for review.', loan });
  } catch (error) { next(error); }
});

router.post('/:id/repay', async (req, res, next) => {
  try {
    await verifyTransactionPin(req.user._id, req.body.pin);
    const requestedAmount = validateAmount(req.body.amount);
    const session = await mongoose.startSession();
    let remaining;
    let transaction;
    try {
      await session.withTransaction(async () => {
        const loan = await Loan.findOne({ _id: req.params.id, user: req.user._id }).session(session);
        if (!loan || loan.status !== 'APPROVED' || loan.outstandingBalance <= 0) throw createHttpError(400, 'This loan is not available for repayment.');
        const user = await User.findById(req.user._id).session(session);
        const amount = Math.min(requestedAmount, loan.outstandingBalance);
        if (user.balance < amount) throw createHttpError(400, 'Insufficient funds to repay this amount.');
        user.balance -= amount;
        loan.outstandingBalance -= amount;
        remaining = loan.outstandingBalance;
        if (remaining === 0) loan.status = 'REPAID';
        await user.save({ session });
        await loan.save({ session });
        [transaction] = await Transaction.create([{
          user: user._id, type: 'LOAN_REPAYMENT', amount, reference: createReference(),
          description: `Repayment for loan ${loan.id}`
        }], { session });
      });
    } finally { await session.endSession(); }
    res.status(201).json({ message: 'Loan repayment completed.', remainingBalance: remaining, transaction });
  } catch (error) { next(error); }
});

export default router;
