import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { compareBoxes, reviewSplit } from '../src/lib/comparison.js';
import { benchmark, models } from '../src/lib/constants.js';

const examples = JSON.parse(readFileSync(new URL('../src/lib/examples.json', import.meta.url)));

test('comparison counts preserve both sides when a box becomes newly visible after NMS', () => {
  const make = (id, right) => ({ id, box: [0, 0, right, 1] });
  const counts = compareBoxes([make('a', 1), make('b', 1), make('c', 1)], [make('a', .5), make('b', 1), make('d', 1)]);
  assert.deepEqual(counts, { removed: 1, kept: 1, fixed: 1, added: 1 });
});

test('replaying a review sweeps from all baseline to all reviewed boxes without overshooting', () => {
  assert.equal(reviewSplit(-1), 100);
  assert.equal(reviewSplit(0), 100);
  assert.equal(reviewSplit(600), 25);
  assert.equal(reviewSplit(1200), 0);
  assert.equal(reviewSplit(1500), 0);
});

test('every held out fixture contains a usable arm for each comparison model', () => {
  for (const example of examples) {
    assert.match(example.camera, /^G(?:301|326|330|331|424|506)$/);
    for (const { id } of models) {
      assert.ok(benchmark.some((row) => row.id === id));
      const boxes = example.arms[id];
      assert.equal(new Set(boxes.map((box) => box.id)).size, boxes.length);
      assert.ok(boxes.every(({ box, score }) => score >= .45 && box.length === 4 && box.every((v) => v >= 0 && v <= 1)));
      const { removed, kept, fixed, added } = compareBoxes(example.arms.detector, boxes);
      assert.equal(removed + kept + fixed, example.arms.detector.length);
      assert.equal(kept + fixed + added, boxes.length);
    }
  }
});

test('the worked harness frame preserves the expected trace and scoring relationships', () => {
  const frame = examples[0];
  const { raw, reviewed, confidence, traces, labels, before, after } = frame.harness;
  assert.ok(raw.length > reviewed.length && reviewed.length > confidence.length && confidence.length > frame.arms.qwen35.length);
  assert.ok(traces.some(({ reply }) => JSON.parse(reply).decision === 'remove'));
  assert.ok(traces.every(({ id, prompt }) => raw.some((box) => box.id === id) && prompt.startsWith(`Review ${id},`)));
  assert.equal(before.tp + before.fp, frame.arms.detector.length);
  assert.equal(after.tp + after.fp, frame.arms.qwen35.length);
  assert.equal(after.tp + after.fn, labels.length);
});

test('selected frames show genuine improvements by every reviewer and disclose per-arm scores', () => {
  assert.equal(examples.length, 3);
  assert.equal(new Set(examples.map(({ camera }) => camera)).size, examples.length);
  for (const { camera, arms, scores } of examples) {
    assert.ok(camera !== 'G330' && camera !== 'G506');
    const baseline = scores.detector;
    for (const { id } of models) {
      const { tp, fp, fn, f1 } = scores[id];
      assert.equal(tp + fp, arms[id].length);
      assert.equal(tp + fn, baseline.tp + baseline.fn);
      assert.equal(f1, Number((100 * 2 * tp / (2 * tp + fp + fn)).toFixed(2)));
      if (id !== 'detector') {
        assert.ok(f1 > baseline.f1);
        assert.ok(fp < baseline.fp);
      }
    }
  }
  assert.equal(examples[0].harness.after.fn, 0);
});
