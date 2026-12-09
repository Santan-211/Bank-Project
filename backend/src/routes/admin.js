import { Router } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import Loan from '../models/Loan.js';
import SavingsPlan from '../models/SavingsPlan.js';
import FixedDeposit from '../models/FixedDeposit.js';
import { protect, adminOnly } from '../middleware/auth.js';
import { createHttpError, createReference } from '../utils/banking.js';

const router = Router();
router.use(protect, adminOnly);

router.get('/overview', async (_req, res, next) => {
  try {
    const [users, transactions, pendingLoans, savingsPlans, fixedDeposits, volume] = await Promise.all([
      User.countDocuments({ role: 'USER' }),
      Transaction.countDocuments(),
      Loan.countDocuments({ status: 'PENDING' }),
      SavingsPlan.countDocuments(),
      FixedDeposit.countDocuments(),
      Transaction.aggregate([
        { $match: { status: 'SUCCESS' } },
        { $group: { _id: '$type', totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } }
      ])
    ]);
    res.json({ stats: { users, transactions, pendingLoans, savingsPlans, fixedDeposits, volume } });
  } catch (error) { next(error); }
});

router.get('/users', async (req, res, next) => {
  try {
    const filter = { role: 'USER' };
    if (req.query.status && ['ACTIVE', 'SUSPENDED', 'DEACTIVATED'].includes(req.query.status)) filter.status = req.query.status;
    const users = await User.find(filter).select('-password').sort({ createdAt: -1 }).limit(200).lean();
    res.json({ users });
  } catch (error) { next(error); }
});

router.get('/users/:id', async (req, res, next) => {
  try {
    const user = await User.findOne({ _id: req.params.id, role: 'USER' }).select('-password').lean();
    if (!user) return res.status(404).json({ message: 'User not found.' });
    const [transactions, loans, savingsPlans, fixedDeposits] = await Promise.all([
      Transaction.find({ user: user._id }).sort({ createdAt: -1 }).limit(30).lean(),
      Loan.find({ user: user._id }).lean(),
      SavingsPlan.find({ user: user._id }).lean(),
      FixedDeposit.find({ user: user._id }).lean()
    ]);
    res.json({ user, transactions, loans, savingsPlans, fixedDeposits });
  } catch (error) { next(error); }
});

router.patch('/users/:id/status', async (req, res, next) => {
  try {
    const status = String(req.body.status || '').toUpperCase();
    if (!['ACTIVE', 'SUSPENDED', 'DEACTIVATED'].includes(status)) return res.status(400).json({ message: 'Choose a valid account status.' });
    const user = await User.findOneAndUpdate({ _id: req.params.id, role: 'USER' }, { status }, { new: true }).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json({ message: `Account ${status.toLowerCase()}.`, user });
  } catch (error) { next(error); }
});

router.get('/transactions', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const transactions = await Transaction.find().populate('user', 'firstName lastName accountNumber').sort({ createdAt: -1 }).skip((page - 1) * 50).limit(50).lean();
    res.json({ transactions, page });
  } catch (error) { next(error); }
});

router.get('/deposits', async (_req, res, next) => {
  try {
    const deposits = await Transaction.find({ type: 'DEPOSIT', status: 'PENDING' })
      .populate('user', 'firstName lastName email phone accountNumber')
      .sort({ createdAt: 1 }).limit(200).lean();
    res.json({ deposits });
  } catch (error) { next(error); }
});

router.patch('/deposits/:id', async (req, res, next) => {
  try {
    const status = String(req.body.status || '').toUpperCase();
    if (!['SUCCESS', 'FAILED'].includes(status)) return res.status(400).json({ message: 'Choose approve or reject for this deposit.' });
    const session = await mongoose.startSession();
    let reviewed;
    try {
      await session.withTransaction(async () => {
        const deposit = await Transaction.findOne({ _id: req.params.id, type: 'DEPOSIT', status: 'PENDING' }).session(session);
        if (!deposit) throw createHttpError(409, 'This deposit is no longer pending review.');
        if (status === 'SUCCESS') {
          const user = await User.findById(deposit.user).session(session);
          if (!user || user.status !== 'ACTIVE') throw createHttpError(409, 'The customer account is not active.');
          user.balance += deposit.amount;
          await user.save({ session });
        }
        deposit.status = status;
        deposit.description = status === 'SUCCESS' ? 'Deposit approved by admin' : 'Deposit request rejected by admin';
        deposit.metadata = { ...deposit.metadata, reviewedAt: new Date(), reviewedBy: String(req.user._id) };
        await deposit.save({ session });
        reviewed = deposit;
      });
    } finally { await session.endSession(); }
    res.json({ message: status === 'SUCCESS' ? 'Deposit approved and added to the account.' : 'Deposit rejected.', deposit: reviewed });
  } catch (error) { next(error); }
});

router.get('/loans', async (_req, res, next) => {
  try { res.json({ loans: await Loan.find().populate('user', 'firstName lastName email accountNumber').sort({ createdAt: -1 }).lean() }); }
  catch (error) { next(error); }
});

router.patch('/loans/:id', async (req, res, next) => {
  try {
    const status = String(req.body.status || '').toUpperCase();
    if (!['APPROVED', 'REJECTED'].includes(status)) return res.status(400).json({ message: 'A pending loan can only be approved or rejected.' });
    const session = await mongoose.startSession();
    let loanResult;
    try {
      await session.withTransaction(async () => {
        const loan = await Loan.findById(req.params.id).session(session);
        if (!loan || loan.status !== 'PENDING') throw createHttpError(409, 'This loan is not pending review.');
        loan.status = status;
        loan.reviewedAt = new Date();
        if (status === 'APPROVED') {
          const user = await User.findById(loan.user).session(session);
          if (!user || user.status !== 'ACTIVE') throw createHttpError(409, 'The applicant account is not active.');
          loan.outstandingBalance = loan.amount;
          user.balance += loan.amount;
          await user.save({ session });
          await Transaction.create([{
            user: user._id, type: 'LOAN_DISBURSEMENT', amount: loan.amount, reference: createReference(),
            description: `Approved loan disbursement (${loan.durationMonths} months)`, metadata: { loanId: loan.id }
          }], { session });
        }
        await loan.save({ session });
        loanResult = loan;
      });
    } finally { await session.endSession(); }
    res.json({ message: `Loan ${status.toLowerCase()}.`, loan: loanResult });
  } catch (error) { next(error); }
});

router.get('/products', async (_req, res, next) => {
  try {
    const [savingsPlans, fixedDeposits] = await Promise.all([
      SavingsPlan.find().populate('user', 'firstName lastName accountNumber').sort({ createdAt: -1 }).limit(300).lean(),
      FixedDeposit.find().populate('user', 'firstName lastName accountNumber').sort({ createdAt: -1 }).limit(300).lean()
    ]);
    res.json({ savingsPlans, fixedDeposits });
  } catch (error) { next(error); }
});

export default router;
