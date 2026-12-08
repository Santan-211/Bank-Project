import { Router } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import { protect } from '../middleware/auth.js';
import { createHttpError, createReference, validateAmount } from '../utils/banking.js';

const router = Router();
router.use(protect);

router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const [transactions, total] = await Promise.all([
      Transaction.find({ user: req.user._id }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Transaction.countDocuments({ user: req.user._id })
    ]);
    res.json({ transactions, page, pages: Math.ceil(total / limit), total });
  } catch (error) {
    next(error);
  }
});

router.post('/deposit', async (req, res, next) => {
  try {
    const amount = validateAmount(req.body.amount);
    const session = await mongoose.startSession();
    let transaction;
    let balance;
    try {
      await session.withTransaction(async () => {
        const user = await User.findById(req.user._id).session(session);
        user.balance += amount;
        balance = user.balance;
        await user.save({ session });
        [transaction] = await Transaction.create([{
          user: user._id, type: 'DEPOSIT', amount, reference: createReference(), description: 'Simulated deposit'
        }], { session });
      });
    } finally { await session.endSession(); }
    res.status(201).json({ message: 'Deposit completed successfully.', transaction, balance });
  } catch (error) { next(error); }
});

router.post('/withdraw', async (req, res, next) => {
  try {
    const amount = validateAmount(req.body.amount);
    const session = await mongoose.startSession();
    let transaction;
    let balance;
    try {
      await session.withTransaction(async () => {
        const user = await User.findById(req.user._id).session(session);
        if (user.balance < amount) throw createHttpError(400, 'Insufficient funds.');
        user.balance -= amount;
        balance = user.balance;
        await user.save({ session });
        [transaction] = await Transaction.create([{
          user: user._id, type: 'WITHDRAWAL', amount, reference: createReference(), description: 'Cash withdrawal'
        }], { session });
      });
    } finally { await session.endSession(); }
    res.status(201).json({ message: 'Withdrawal completed successfully.', transaction, balance });
  } catch (error) { next(error); }
});

router.post('/transfer', async (req, res, next) => {
  try {
    const amount = validateAmount(req.body.amount);
    const accountNumber = String(req.body.accountNumber || '');
    if (!/^\d{10}$/.test(accountNumber)) throw createHttpError(400, 'Recipient account number must contain 10 digits.');
    const session = await mongoose.startSession();
    let debit;
    let balance;
    try {
      await session.withTransaction(async () => {
        const recipient = await User.findOne({ accountNumber, status: 'ACTIVE', role: 'USER' }).session(session);
        if (!recipient) throw createHttpError(404, 'Recipient account was not found.');
        if (recipient.id === req.user.id) throw createHttpError(400, 'You cannot transfer money to your own account.');
        const sender = await User.findById(req.user._id).session(session);
        if (sender.balance < amount) throw createHttpError(400, 'Insufficient funds.');
        sender.balance -= amount;
        balance = sender.balance;
        recipient.balance += amount;
        await sender.save({ session });
        await recipient.save({ session });
        const reference = createReference();
        [debit] = await Transaction.create([{
          user: sender._id, counterparty: recipient._id, type: 'TRANSFER', amount, reference,
          description: `Transfer to ${recipient.firstName} ${recipient.lastName}`
        }], { session });
        await Transaction.create([{
          user: recipient._id, counterparty: sender._id, type: 'TRANSFER_IN', amount, reference,
          description: `Transfer from ${sender.firstName} ${sender.lastName}`
        }], { session });
      });
    } finally { await session.endSession(); }
    res.status(201).json({ message: 'Transfer completed successfully.', transaction: debit, balance });
  } catch (error) { next(error); }
});

export default router;
