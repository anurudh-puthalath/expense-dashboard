import test from 'node:test';
import assert from 'node:assert/strict';
import { level } from '../ocean.js';

test('water rises with spending and never overflows', () => {
  const l = [0, 10, 100, 200, 201, 400, 5000].map(v => level(v, 200));
  assert.equal(l[0], 0);
  assert.ok(l.every((x, i) => i === 0 || x > l[i - 1]) && l.at(-1) <= .8);
  assert.ok(level(50, 0) <= .8);
});
