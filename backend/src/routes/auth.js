import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { protect } from '../middleware/auth.js';

const router = Router();

function normalizeNigerianPhone(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('234')) digits = `0${digits.slice(3)}`;
  if (digits.length === 10) digits = `0${digits}`;
  if (!/^0\d{10}$/.test(digits)) return null;
  return digits;
}

function publicUser(user) {
  return {
    id: user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    fullName: `${user.firstName} ${user.lastName}`,
    email: user.email,
    phone: user.phone,
    dateOfBirth: user.dateOfBirth,
    accountNumber: user.accountNumber,
    balance: user.balance,
    role: user.role,
    status: user.status
  };
}

router.post('/register', async (req, res, next) => {
  try {
    const { firstName, lastName, email, phone, dateOfBirth, password } = req.body;
    if (![firstName, lastName, email, phone, dateOfBirth, password].every((value) => typeof value === 'string' && value.trim())) {
      return res.status(400).json({ message: 'Complete all required registration fields.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
      return res.status(400).json({ message: 'Enter a valid email address and a password of at least 8 characters.' });
    }
    const normalizedPhone = normalizeNigerianPhone(phone);
    if (!normalizedPhone || Number.isNaN(Date.parse(dateOfBirth)) || new Date(dateOfBirth) >= new Date()) {
      return res.status(400).json({ message: 'Enter a valid Nigerian phone number and date of birth.' });
    }
    if (await User.exists({ $or: [{ email: email.toLowerCase().trim() }, { phone: normalizedPhone }, { accountNumber: normalizedPhone.slice(1) }] })) {
      return res.status(409).json({ message: 'That email address or phone number is already registered.' });
    }
    const user = await User.create({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim().toLowerCase(),
      phone: normalizedPhone,
      dateOfBirth: new Date(dateOfBirth),
      password: await bcrypt.hash(password, 12),
      accountNumber: normalizedPhone.slice(1)
    });
    const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '12h' });
    res.status(201).json({ token, user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'Email, phone number, or account number is already in use.' });
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Email or password is incorrect.' });
    }
    if (user.status !== 'ACTIVE') return res.status(403).json({ message: 'This account is unavailable. Contact support.' });
    const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '12h' });
    res.json({ token, user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.get('/me', protect, (req, res) => res.json({ user: publicUser(req.user) }));

router.patch('/me', protect, async (req, res, next) => {
  try {
    const allowed = ['firstName', 'lastName', 'phone'];
    const updates = Object.fromEntries(allowed.filter((key) => typeof req.body[key] === 'string').map((key) => [key, req.body[key].trim()]));
    if (!Object.keys(updates).length || Object.values(updates).some((value) => !value)) {
      return res.status(400).json({ message: 'Provide a valid first name, last name, or phone number to update.' });
    }
    if (updates.phone) {
      const normalizedPhone = normalizeNigerianPhone(updates.phone);
      if (!normalizedPhone) return res.status(400).json({ message: 'Enter a valid Nigerian phone number.' });
      updates.phone = normalizedPhone;
      updates.accountNumber = normalizedPhone.slice(1);
    }
    Object.assign(req.user, updates);
    await req.user.save();
    res.json({ user: publicUser(req.user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'That phone number is already registered.' });
    next(error);
  }
});

router.put('/me/pin', protect, async (req, res, next) => {
  try {
    const pin = String(req.body.pin || '');
    const currentPin = String(req.body.currentPin || '');
    if (!/^\d{4}$/.test(pin)) return res.status(400).json({ message: 'Choose a four-digit PIN.' });
    const account = await User.findById(req.user._id).select('+transactionPin');
    if (account.transactionPin && (!/^\d{4}$/.test(currentPin) || !(await bcrypt.compare(currentPin, account.transactionPin)))) {
      return res.status(401).json({ message: 'Current transaction PIN is incorrect.' });
    }
    account.transactionPin = await bcrypt.hash(pin, 12);
    await account.save();
    res.json({ message: 'Transaction PIN saved.' });
  } catch (error) { next(error); }
});

export default router;
