import assert from 'node:assert/strict';
import test from 'node:test';
import { reasonFrame } from '../src/lib/reason-sequence.js';

test('the scroll sequence shows one settled card at the center of each third', () => {
  assert.deepEqual([1 / 6, 1 / 2, 5 / 6].map((progress) => reasonFrame(progress, 3).index), [0, 1, 2]);
  for (const progress of [-1, 1 / 6, 1 / 2, 5 / 6, 2]) {
    assert.equal(reasonFrame(progress, 3).opacity, 1);
  }
  assert.equal(reasonFrame(-1, 3).index, 0);
  assert.equal(reasonFrame(2, 3).index, 2);
});

test('the outgoing card slides up before the incoming card rises into view', () => {
  const outgoing = reasonFrame(0.32, 3);
  const incoming = reasonFrame(0.35, 3);
  assert.equal(outgoing.index, 0);
  assert.equal(incoming.index, 1);
  assert.ok(outgoing.opacity > 0 && outgoing.opacity < 1 && outgoing.offset < 0);
  assert.ok(incoming.opacity > 0 && incoming.opacity < 1 && incoming.offset > 0);
  assert.equal(reasonFrame(1 / 3, 3).opacity, 0);
});
