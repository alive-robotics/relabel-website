import assert from 'node:assert/strict';
import test from 'node:test';
import { externalLinkAttributes } from '../src/lib/links.js';

test('external web links open safely in a new tab', () => {
  for (const href of ['https://huggingface.co/', 'http://example.org/', '//example.org/']) {
    assert.deepEqual(externalLinkAttributes(href), { target: '_blank', rel: 'noopener noreferrer' });
  }
});

test('internal routes and fragments stay in the current tab', () => {
  for (const href of ['/', '/method/', '../model/', '#compare']) {
    assert.deepEqual(externalLinkAttributes(href), {});
  }
});
