import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sections } from '../build/js/content.js';
import { challengeLink, readChallenge } from '../build/js/share.js';

test('every topic can be opened from its own link', () => {
  for (const { id } of sections.flatMap((section) => section.topics)) {
    const { hash } = new URL(challengeLink('https://example.com', id, 62));
    assert.deepEqual(readChallenge(hash.slice(1)), { topicId: id, points: 62 });
  }
});

test('other links are left alone', () => {
  for (const text of ['', 'code', 'play-python', 'python-', 'python-99999', '-5']) {
    assert.equal(readChallenge(text), null);
  }
});
