import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('falling stars use blue vector strokes instead of emoji characters', () => {
  const html = readFileSync(new URL('../Simis_Running_Diary.html', import.meta.url), 'utf8');
  const drift = html.match(/<div class="drift"[^>]*>(.*?)<\/div>/s)?.[1];
  assert.ok(drift);
  assert.doesNotMatch(drift, /✳/u);
  const stars = [...drift.matchAll(/<svg\b[^>]*>/g)];
  assert.equal(stars.length, 3);
  for (const [star] of stars) assert.match(star, /stroke="currentColor"/);
  assert.match(html, /\.drift span\{[^}]*color:var\(--ink-soft\)/);
});
