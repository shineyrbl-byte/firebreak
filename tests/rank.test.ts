import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confidence, LABELS, rank } from '../src/rank.ts';

test('labels cover every item and the non-battery classes', () => {
  assert.ok(LABELS.some((l) => l.id === 'vape-disposable'));
  assert.ok(LABELS.some((l) => l.id.startsWith('other:')));
  assert.ok(LABELS.every((l) => !l.prompt.startsWith('a photo of')));
});

test('rank max-pools prompts per item and softmaxes', () => {
  const labels = [{ prompt: 'a', id: 'x' }, { prompt: 'b', id: 'x' }, { prompt: 'c', id: 'y' }];
  const r = rank([0.20, 0.30, 0.25], labels);
  assert.equal(r[0].id, 'x');
  assert.ok(Math.abs(r[0].p + r[1].p - 1) < 1e-9);
  assert.ok(r[0].p > 0.99); // 0.05 cosine gap × 100 scale = e^5
});

test('confidence wording thresholds', () => {
  assert.equal(confidence([{ id: 'a', p: 0.8 }, { id: 'b', p: 0.1 }]), 'high');
  assert.equal(confidence([{ id: 'a', p: 0.45 }, { id: 'b', p: 0.4 }]), 'medium');
  assert.equal(confidence([{ id: 'a', p: 0.2 }]), 'low');
});

test('ensemble averages template embeddings per label and re-normalises', async () => {
  const { ensemble } = await import('../src/rank.ts');
  const e = ensemble(Float32Array.from([1, 0, 0, 1, /* label 2 */ 1, 0, 1, 0]), 2, 2);
  assert.ok(Math.abs(e[0] - Math.SQRT1_2) < 1e-6 && Math.abs(e[1] - Math.SQRT1_2) < 1e-6);
  assert.deepEqual([...e.slice(2)], [1, 0]);
});

test('shipped label embeddings match the current prompts (rerun scripts/embed-labels.mjs if this fails)', async () => {
  const { readFileSync, statSync } = await import('node:fs');
  const { labelHash, LABELS } = await import('../src/rank.ts');
  const meta = JSON.parse(readFileSync('public/labels.json', 'utf8'));
  assert.equal(meta.hash, labelHash());
  assert.equal(meta.n, LABELS.length);
  assert.equal(statSync('public/labels.bin').size, LABELS.length * meta.dim * 4);
});
