import assert from 'node:assert/strict';
import test from 'node:test';
import { benchmark } from '../src/lib/constants.js';

test('base Qwen3.6 held out scores match the harness benchmark table', () => {
  const { precision, recall, f1 } = benchmark.find(({ id }) => id === 'qwen35-base');
  assert.deepEqual({ precision, recall, f1 }, { precision: 62.1, recall: 76.5, f1: 68.5 });
});
