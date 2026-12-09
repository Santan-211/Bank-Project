import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';

export function createReference() {
  return `TX${Date.now()}${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export function validateAmount(value, { maximum = 100000000 } = {}) {
  const amount = Number(value);
  const cents = Math.round(amount * 100);
  if (!Number.isFinite(amount) || amount <= 0 || amount > maximum || !Number.isSafeInteger(cents) || Math.abs(amount * 100 - cents) > 1e-8) {
    const error = new Error(`Amount must be greater than zero and no more than ${maximum.toLocaleString()}.`);
    error.status = 400;
    throw error;
  }
  return amount;
}

export function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export async function verifyTransactionPin(userId, value) {
  const pin = String(value || '');
  if (!/^\d{4}$/.test(pin)) throw createHttpError(400, 'Enter your four-digit transaction PIN.');
  const user = await User.findById(userId).select('+transactionPin');
  if (!user?.transactionPin) throw createHttpError(403, 'Set up a transaction PIN in Settings before making payments.');
  if (!(await bcrypt.compare(pin, user.transactionPin))) throw createHttpError(401, 'Transaction PIN is incorrect.');
}
