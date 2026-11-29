import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS } from '../src/kb.ts';

test('ids are unique and kebab-case', () => {
  const ids = ITEMS.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length);
  ids.forEach((id) => assert.match(id, /^[a-z0-9-]+$/));
});

test('no alias points at two items', () => {
  const seen = new Map<string, string>();
  for (const it of ITEMS) for (const a of it.aliases) {
    const k = a.toLowerCase();
    assert.ok(!seen.has(k), `alias "${a}" used by ${seen.get(k)} and ${it.id}`);
    seen.set(k, it.id);
  }
});

test('fields are in range and consistent', () => {
  for (const it of ITEMS) {
    assert.ok(it.likelihood >= 0 && it.likelihood <= 1, it.id);
    assert.ok(it.prompts.length > 0, `${it.id} needs a photo prompt`);
    if (it.chem === 'none') assert.equal(it.risk, 0, `${it.id}: no battery must mean risk 0`);
    if (it.risk === 3) assert.ok(it.chem === 'li-ion', `${it.id}: high risk is reserved for rechargeable lithium`);
    if (it.chem === 'li-ion') assert.ok(it.risk >= 2, `${it.id}: li-ion is at least moderate risk`);
    if (it.chem !== 'none') assert.ok(it.whTypical > 0, `${it.id}: battery items need a typical Wh`);
    if (it.whTypical >= 100 && it.chem === 'li-ion') assert.ok(it.route === 'large-li' || it.route === 'hazardous', `${it.id}: big packs need the large-li route`);
  }
});

test('covers the notorious hidden-battery items', () => {
  for (const id of ['vape-disposable', 'musical-card', 'light-up-shoes', 'earbuds', 'electric-toothbrush', 'power-bank', 'ebike-battery', 'coin-cell'])
    assert.ok(ITEMS.some((i) => i.id === id), id);
  assert.ok(ITEMS.length >= 55);
});
