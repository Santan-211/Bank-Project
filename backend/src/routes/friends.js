import { Router } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import FriendRequest from '../models/FriendRequest.js';
import MoneyRequest from '../models/MoneyRequest.js';
import Transaction from '../models/Transaction.js';
import { protect } from '../middleware/auth.js';
import { createHttpError, createReference, validateAmount, verifyTransactionPin } from '../utils/banking.js';

const router = Router();
router.use(protect);

router.get('/', async (req, res, next) => {
  try {
    const [friends, incoming, outgoing] = await Promise.all([
      User.find({ _id: { $in: req.user.friends || [] }, status: 'ACTIVE' }).select('firstName lastName email accountNumber').lean(),
      FriendRequest.find({ to: req.user._id, status: 'PENDING' }).populate('from', 'firstName lastName email accountNumber').sort({ createdAt: -1 }).lean(),
      FriendRequest.find({ from: req.user._id, status: 'PENDING' }).populate('to', 'firstName lastName email accountNumber').sort({ createdAt: -1 }).lean()
    ]);
    res.json({ friends, incoming, outgoing, currentUserId: req.user.id });
  } catch (error) { next(error); }
});

router.post('/requests', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const target = await User.findOne({ email, status: 'ACTIVE', role: 'USER' });
    if (!target) throw createHttpError(404, 'No active customer found with that email.');
    if (target.id === req.user.id) throw createHttpError(400, 'You cannot add yourself as a friend.');
    if ((req.user.friends || []).some((id) => id.equals(target._id))) throw createHttpError(409, 'You are already friends.');
    const duplicate = await FriendRequest.findOne({ status: 'PENDING', $or: [{ from: req.user._id, to: target._id }, { from: target._id, to: req.user._id }] });
    if (duplicate) throw createHttpError(409, 'A friend request is already pending between you.');
    const request = await FriendRequest.create({ from: req.user._id, to: target._id });
    res.status(201).json({ message: `Friend request sent to ${target.firstName}.`, request });
  } catch (error) { next(error); }
});

router.patch('/requests/:id', async (req, res, next) => {
  try {
    if (!['ACCEPTED', 'DECLINED'].includes(req.body.status)) throw createHttpError(400, 'Choose accept or decline.');
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const request = await FriendRequest.findOne({ _id: req.params.id, to: req.user._id, status: 'PENDING' }).session(session);
        if (!request) throw createHttpError(404, 'Pending friend request not found.');
        request.status = req.body.status;
        await request.save({ session });
        if (req.body.status === 'ACCEPTED') {
          await User.updateOne({ _id: request.from }, { $addToSet: { friends: request.to } }, { session });
          await User.updateOne({ _id: request.to }, { $addToSet: { friends: request.from } }, { session });
        }
      });
    } finally { await session.endSession(); }
    res.json({ message: req.body.status === 'ACCEPTED' ? 'Friend request accepted.' : 'Friend request declined.' });
  } catch (error) { next(error); }
});

router.delete('/:friendId', async (req, res, next) => {
  try {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const result = await User.updateOne({ _id: req.user._id, friends: req.params.friendId }, { $pull: { friends: req.params.friendId } }, { session });
        if (!result.modifiedCount) throw createHttpError(404, 'Friend not found.');
        await User.updateOne({ _id: req.params.friendId }, { $pull: { friends: req.user._id } }, { session });
      });
    } finally { await session.endSession(); }
    res.json({ message: 'Friend removed.' });
  } catch (error) { next(error); }
});

router.get('/money-requests', async (req, res, next) => {
  try {
    const requests = await MoneyRequest.find({ $or: [{ requester: req.user._id }, { recipient: req.user._id }] })
      .populate('requester', 'firstName lastName email accountNumber').populate('recipient', 'firstName lastName email accountNumber')
      .sort({ createdAt: -1 }).limit(100).lean();
    res.json({ requests });
  } catch (error) { next(error); }
});

router.post('/money-requests', async (req, res, next) => {
  try {
    await verifyTransactionPin(req.user._id, req.body.pin);
    const amount = validateAmount(req.body.amount);
    const recipient = await User.findOne({ _id: req.body.friendId, friends: req.user._id, status: 'ACTIVE', role: 'USER' });
    if (!recipient) throw createHttpError(404, 'Choose one of your active friends.');
    const request = await MoneyRequest.create({ requester: req.user._id, recipient: recipient._id, amount, note: String(req.body.note || '').trim().slice(0, 160) });
    res.status(201).json({ message: 'Money request sent.', request });
  } catch (error) { next(error); }
});

router.patch('/money-requests/:id', async (req, res, next) => {
  try {
    if (req.body.status === 'PAID') await verifyTransactionPin(req.user._id, req.body.pin);
    if (!['PAID', 'DECLINED'].includes(req.body.status)) throw createHttpError(400, 'Choose pay or decline.');
    const session = await mongoose.startSession();
    let transaction;
    try {
      await session.withTransaction(async () => {
        const request = await MoneyRequest.findOne({ _id: req.params.id, recipient: req.user._id, status: 'PENDING' }).session(session);
        if (!request) throw createHttpError(404, 'Pending money request not found.');
        request.status = req.body.status;
        if (req.body.status === 'PAID') {
          const payer = await User.findById(req.user._id).session(session);
          const requester = await User.findById(request.requester).session(session);
          if (!requester || requester.status !== 'ACTIVE') throw createHttpError(400, 'The requester account is unavailable.');
          if (payer.balance < request.amount) throw createHttpError(400, 'Insufficient funds.');
          payer.balance -= request.amount;
          requester.balance += request.amount;
          await payer.save({ session }); await requester.save({ session });
          const reference = createReference();
          const note = request.note ? `: ${request.note}` : '';
          const [debit] = await Transaction.create([{ user: payer._id, counterparty: requester._id, type: 'TRANSFER', amount: request.amount, reference, description: `Payment to ${requester.firstName} ${requester.lastName}${note}` }], { session });
          await Transaction.create([{ user: requester._id, counterparty: payer._id, type: 'TRANSFER_IN', amount: request.amount, reference, description: `Payment from ${payer.firstName} ${payer.lastName}${note}` }], { session });
          request.transaction = debit._id;
          transaction = debit;
        }
        await request.save({ session });
      });
    } finally { await session.endSession(); }
    res.json({ message: req.body.status === 'PAID' ? 'Request paid and transfer completed.' : 'Money request declined.', transaction });
  } catch (error) { next(error); }
});

export default router;
