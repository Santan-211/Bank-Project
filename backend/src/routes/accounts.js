import { Router } from 'express';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import { protect } from '../middleware/auth.js';

const router = Router();
router.use(protect);

router.get('/summary', async (req, res, next) => {
  try {
    const [totals, recentTransactions] = await Promise.all([
      Transaction.aggregate([
        { $match: { user: req.user._id, status: 'SUCCESS' } },
        { $group: {
          _id: null,
          deposits: { $sum: { $cond: [{ $in: ['$type', ['DEPOSIT', 'TRANSFER_IN', 'LOAN_DISBURSEMENT']] }, '$amount', 0] } },
          withdrawals: { $sum: { $cond: [{ $in: ['$type', ['WITHDRAWAL', 'TRANSFER', 'BILL_PAYMENT', 'LOAN_REPAYMENT', 'SAVINGS', 'FIXED_DEPOSIT']] }, '$amount', 0] } }
        } }
      ]),
      Transaction.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(6).lean()
    ]);
    res.json({
      account: { accountNumber: req.user.accountNumber, balance: req.user.balance, status: req.user.status },
      totals: { deposits: totals[0]?.deposits || 0, withdrawals: totals[0]?.withdrawals || 0 },
      recentTransactions
    });
  } catch (error) {
    next(error);
  }
});

router.get('/recipient/:accountNumber', async (req, res, next) => {
  try {
    const accountNumber = String(req.params.accountNumber);
    if (!/^\d{10}$/.test(accountNumber)) return res.status(400).json({ message: 'Account number must contain 10 digits.' });
    const recipient = await User.findOne({ accountNumber, status: 'ACTIVE', role: 'USER' }).select('firstName lastName accountNumber');
    if (!recipient) return res.status(404).json({ message: 'No active recipient was found for that account number.' });
    res.json({ recipient: { firstName: recipient.firstName, lastName: recipient.lastName, accountNumber: recipient.accountNumber } });
  } catch (error) {
    next(error);
  }
});

export default router;
