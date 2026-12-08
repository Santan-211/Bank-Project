import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { protect } from '../middleware/auth.js';

const router = Router();

async function newAccountNumber() {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = String(Math.floor(1000000000 + Math.random() * 9000000000));
    if (!await User.exists({ accountNumber: candidate })) return candidate;
  }
  throw new Error('Unable to allocate an account number. Please try again.');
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
    if (!/^\+?[0-9\s()-]{7,20}$/.test(phone) || Number.isNaN(Date.parse(dateOfBirth)) || new Date(dateOfBirth) >= new Date()) {
      return res.status(400).json({ message: 'Enter a valid phone number and date of birth.' });
    }
    if (await User.exists({ $or: [{ email: email.toLowerCase().trim() }, { phone: phone.trim() }] })) {
      return res.status(409).json({ message: 'That email address or phone number is already registered.' });
    }
    const user = await User.create({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      dateOfBirth: new Date(dateOfBirth),
      password: await bcrypt.hash(password, 12),
      accountNumber: await newAccountNumber()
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
    if (updates.phone && !/^\+?[0-9\s()-]{7,20}$/.test(updates.phone)) {
      return res.status(400).json({ message: 'Enter a valid phone number.' });
    }
    Object.assign(req.user, updates);
    await req.user.save();
    res.json({ user: publicUser(req.user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'That phone number is already registered.' });
    next(error);
  }
});

export default router;
