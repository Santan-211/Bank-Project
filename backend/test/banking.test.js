import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAmount } from '../src/utils/banking.js';

test('accepts valid currency amounts despite floating-point representation', () => {
  assert.equal(validateAmount('0.29'), 0.29);
  assert.equal(validateAmount('1250.50'), 1250.5);
});

test('rejects invalid amounts and values with more than two decimal places', () => {
  for (const amount of [0, -1, 'not a number', '1.001', 100000001]) {
    assert.throws(() => validateAmount(amount), { status: 400 });
  }
});
