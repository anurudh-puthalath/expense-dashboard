import test from 'node:test';
import assert from 'node:assert/strict';
import { partway } from '../motion.js';

test('amounts count up without overshooting and land exactly', () => {
  const v = [0, .2, .5, .8, 1].map(t => +partway('₹1,23,456', t).replace(/[₹,]/g, ''));
  assert.equal(v[0], 0); assert.equal(v.at(-1), 123456);
  assert.ok(v.every((x, i) => !i || x > v[i - 1]));
  assert.equal(partway('₹1,23,456', 1), '₹1,23,456');
  assert.equal(partway('of ₹600', .5), 'of ₹600');
});
