import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';

const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, MONGODB_URI } = process.env;
if (!MONGODB_URI || !ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
  console.error('Set MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL, and an ADMIN_PASSWORD of at least 12 characters in backend/.env.');
  process.exit(1);
}

try {
  await mongoose.connect(MONGODB_URI);
  const email = ADMIN_EMAIL.trim().toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== 'ADMIN') throw new Error('The configured admin email already belongs to a non-admin account.');
    throw new Error('An administrator with this email already exists.');
  }
  await User.create({
    firstName: ADMIN_NAME.trim(),
    lastName: 'Admin',
    email,
    phone: `admin-${Date.now()}`,
    dateOfBirth: new Date('1980-01-01'),
    password: await bcrypt.hash(ADMIN_PASSWORD, 12),
    accountNumber: String(Math.floor(1000000000 + Math.random() * 9000000000)),
    role: 'ADMIN'
  });
  console.log(`Administrator ${email} created.`);
} catch (error) {
  console.error('Administrator creation failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
