import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entryFor, shareText, stats } from '../src/impact.ts';
import { byId } from '../src/kb.ts';

test('stats add up energy, lithium and high-risk counts', () => {
  const log = ['vape-disposable', 'vape-disposable', 'power-bank', 'remote'].map((id) => entryFor(byId.get(id)!, new Date('2026-12-01')));
  const s = stats(log);
  assert.equal(s.items, 4);
  assert.equal(s.wh, 2 + 2 + 37 + 3.6);
  assert.equal(s.highRisk, 3);
  assert.equal(s.lithium, 3);
  assert.equal(s.phoneCharges, 3);
  assert.deepEqual(s.byCategory[0], ['vaping', 2]);
});

test('empty log and share text', () => {
  assert.equal(stats([]).items, 0);
  assert.match(shareText(stats([entryFor(byId.get('earbuds')!)])), /1 battery-hiding item out/);
});
