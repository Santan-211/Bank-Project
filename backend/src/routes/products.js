import { Router } from 'express';
import mongoose from 'mongoose';
import FixedDeposit from '../models/FixedDeposit.js';
import SavingsPlan from '../models/SavingsPlan.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import { protect } from '../middleware/auth.js';
import { createHttpError, createReference, validateAmount, verifyTransactionPin } from '../utils/banking.js';

const router = Router();
router.use(protect);

router.get('/savings', async (req, res, next) => {
  try { res.json({ plans: await SavingsPlan.find({ user: req.user._id }).sort({ createdAt: -1 }).lean() }); }
  catch (error) { next(error); }
});

router.post('/savings', async (req, res, next) => {
  try {
    const targetAmount = validateAmount(req.body.targetAmount);
    const contributionAmount = validateAmount(req.body.contributionAmount);
    const name = String(req.body.name || '').trim();
    const frequency = String(req.body.frequency || '').toUpperCase();
    if (!name || name.length > 80 || !['WEEKLY', 'MONTHLY'].includes(frequency)) {
      return res.status(400).json({ message: 'Provide a plan name and choose weekly or monthly contributions.' });
    }
    const plan = await SavingsPlan.create({ user: req.user._id, name, targetAmount, contributionAmount, frequency });
    res.status(201).json({ message: 'Savings plan created.', plan });
  } catch (error) { next(error); }
});

router.post('/savings/:id/contribute', async (req, res, next) => {
  try {
    await verifyTransactionPin(req.user._id, req.body.pin);
    const requestedAmount = req.body.amount === undefined ? undefined : validateAmount(req.body.amount);
    const session = await mongoose.startSession();
    let planResult;
    try {
      await session.withTransaction(async () => {
        const plan = await SavingsPlan.findOne({ _id: req.params.id, user: req.user._id }).session(session);
        if (!plan || plan.status !== 'ACTIVE') throw createHttpError(404, 'Active savings plan not found.');
        const amount = Math.min(requestedAmount || plan.contributionAmount, plan.targetAmount - plan.savedAmount);
        if (amount <= 0) throw createHttpError(400, 'This savings plan has already reached its target.');
        const user = await User.findById(req.user._id).session(session);
        if (user.balance < amount) throw createHttpError(400, 'Insufficient funds.');
        user.balance -= amount;
        plan.savedAmount += amount;
        if (plan.savedAmount >= plan.targetAmount) plan.status = 'COMPLETED';
        await user.save({ session });
        await plan.save({ session });
        await Transaction.create([{
          user: user._id, type: 'SAVINGS', amount, reference: createReference(),
          description: `Contribution to savings plan: ${plan.name}`, metadata: { productId: plan.id }
        }], { session });
        planResult = plan;
      });
    } finally { await session.endSession(); }
    res.status(201).json({ message: 'Savings contribution completed.', plan: planResult });
  } catch (error) { next(error); }
});

router.get('/fixed-deposits', async (req, res, next) => {
  try { res.json({ fixedDeposits: await FixedDeposit.find({ user: req.user._id }).sort({ createdAt: -1 }).lean() }); }
  catch (error) { next(error); }
});

router.post('/fixed-deposits', async (req, res, next) => {
  try {
    await verifyTransactionPin(req.user._id, req.body.pin);
    const amount = validateAmount(req.body.amount);
    const durationMonths = Number(req.body.durationMonths);
    if (!Number.isInteger(durationMonths) || durationMonths < 1 || durationMonths > 60) {
      return res.status(400).json({ message: 'Choose a fixed-deposit term between 1 and 60 months.' });
    }
    const session = await mongoose.startSession();
    let fixedDeposit;
    try {
      await session.withTransaction(async () => {
        const user = await User.findById(req.user._id).session(session);
        if (user.balance < amount) throw createHttpError(400, 'Insufficient funds.');
        user.balance -= amount;
        await user.save({ session });
        const maturityDate = new Date();
        const dayOfMonth = maturityDate.getDate();
        maturityDate.setDate(1);
        maturityDate.setMonth(maturityDate.getMonth() + durationMonths);
        const lastDayOfMonth = new Date(maturityDate.getFullYear(), maturityDate.getMonth() + 1, 0).getDate();
        maturityDate.setDate(Math.min(dayOfMonth, lastDayOfMonth));
        [fixedDeposit] = await FixedDeposit.create([{ user: user._id, amount, durationMonths, maturityDate }], { session });
        await Transaction.create([{
          user: user._id, type: 'FIXED_DEPOSIT', amount, reference: createReference(),
          description: `Fixed deposit for ${durationMonths} months`, metadata: { productId: fixedDeposit.id }
        }], { session });
      });
    } finally { await session.endSession(); }
    res.status(201).json({ message: 'Fixed deposit created.', fixedDeposit });
  } catch (error) { next(error); }
});

router.post('/fixed-deposits/:id/claim', async (req, res, next) => {
  try {
    const session = await mongoose.startSession();
    let balance;
    try {
      await session.withTransaction(async () => {
        const deposit = await FixedDeposit.findOne({ _id: req.params.id, user: req.user._id }).session(session);
        if (!deposit || deposit.status !== 'ACTIVE' || deposit.maturityDate > new Date()) {
          throw createHttpError(400, 'This fixed deposit has not matured or is unavailable.');
        }
        const user = await User.findById(req.user._id).session(session);
        user.balance += deposit.amount;
        balance = user.balance;
        deposit.status = 'MATURED';
        await user.save({ session });
        await deposit.save({ session });
        await Transaction.create([{
          user: user._id, type: 'DEPOSIT', amount: deposit.amount, reference: createReference(),
          description: `Matured fixed deposit claim`, metadata: { productId: deposit.id }
        }], { session });
      });
    } finally { await session.endSession(); }
    res.json({ message: 'Matured fixed deposit released to your account.', balance });
  } catch (error) { next(error); }
});

const billOptions = {
  AIRTIME: ['MTN', 'Airtel', 'Glo', '9mobile'],
  ELECTRICITY: ['IKEDC', 'EKEDC', 'AEDC', 'PHED', 'BEDC', 'EEDC', 'KEDCO', 'JED'],
  BETTING: ['Bet9ja', 'SportyBet', 'BetKing', '1xBet']
};

router.post('/bills', async (req, res, next) => {
  try {
    await verifyTransactionPin(req.user._id, req.body.pin);
    const category = String(req.body.category || '').toUpperCase();
    const provider = String(req.body.provider || '');
    const accountId = String(req.body.accountId || '').trim();
    const amount = validateAmount(req.body.amount);
    if (!billOptions[category] || !billOptions[category].includes(provider) || !accountId || accountId.length > 40) {
      return res.status(400).json({ message: 'Choose a valid bill type and provider, and enter the required account details.' });
    }
    if (category === 'AIRTIME' && !/^\+?[0-9\s()-]{7,20}$/.test(accountId)) {
      return res.status(400).json({ message: 'Enter a valid phone number.' });
    }
    if (category === 'ELECTRICITY' && !['PREPAID', 'POSTPAID'].includes(String(req.body.meterType || '').toUpperCase())) {
      return res.status(400).json({ message: 'Choose prepaid or postpaid meter type.' });
    }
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
          user: user._id, type: 'BILL_PAYMENT', amount, reference: createReference(),
          description: `${category} bill payment — ${provider}`,
          metadata: { category, provider, accountId, meterType: req.body.meterType || null }
        }], { session });
      });
    } finally { await session.endSession(); }
    res.status(201).json({ message: 'Simulated bill payment completed successfully.', transaction, balance });
  } catch (error) { next(error); }
});

export default router;
