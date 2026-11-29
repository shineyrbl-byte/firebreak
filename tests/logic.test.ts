import { test } from 'node:test';
import assert from 'node:assert/strict';
import { search } from '../src/search.ts';
import { prepSteps, verdict } from '../src/advice.ts';
import { guess } from '../src/telltale.ts';
import { byId, ITEMS } from '../src/kb.ts';

const top = (q: string) => search(q)[0]?.item.id;

test('search finds exact aliases, brands and typos', () => {
  assert.equal(top('vape'), 'vape-disposable');
  assert.equal(top('elf bar'), 'vape-disposable');
  assert.equal(top('AirPods'), 'earbuds');
  assert.equal(top('singing birthday card'), 'musical-card');
  assert.equal(top('my old toothbrush'), 'electric-toothbrush');
  assert.equal(top('powerbnak'), 'power-bank');
  assert.equal(top('light up shoes'), 'light-up-shoes');
  assert.equal(top('cr2032'), 'coin-cell');
  assert.equal(top('e-scooter'), 'ebike-battery');
  assert.equal(search('zzzz qqq').length, 0);
});

test('every item gets a verdict and at least one step', () => {
  for (const it of ITEMS) {
    assert.ok(verdict(it).headline.length > 5, it.id);
    assert.ok(prepSteps(it).length >= 1, it.id);
  }
});

test('high-risk verdict says never bin; vape step mentions take-back', () => {
  assert.equal(verdict(byId.get('vape-disposable')!).level, 'danger');
  assert.match(verdict(byId.get('vape-disposable')!).headline, /never bin/);
  assert.ok(prepSteps(byId.get('vape-disposable')!).some((s) => /shop that sells vapes/.test(s.text)));
  assert.equal(verdict(byId.get('hair-dryer')!).level, 'none');
});

test('9V and coin cells get tape instructions; sealed items say do not dig the battery out', () => {
  assert.ok(prepSteps(byId.get('loose-9v')!).some((s) => /Tape/.test(s.text)));
  assert.ok(prepSteps(byId.get('coin-cell')!).some((s) => /children/.test(s.text)));
  assert.ok(prepSteps(byId.get('earbuds')!).some((s) => /dig the battery out/.test(s.text)));
  assert.ok(prepSteps(byId.get('swollen-battery')!).some((s) => /sand/.test(s.text)));
});

test('tell-tales: charging → lithium; lights without plug → coin/AA; mains only → none', () => {
  assert.equal(guess({ charges: true }).chem, 'li-ion');
  assert.equal(guess({ wireless: true }).risk, 3);
  assert.equal(guess({ lights: true, sound: true }).chem, 'coin-or-aa');
  assert.equal(guess({ mainsOnly: true, lights: true }).chem, 'none');
  assert.ok(guess({}).likelihood < 0.5);
  assert.equal(guess({ lights: true, sound: true }).reasons[0], 'It lights up and makes sound without being plugged in, so it needs a battery.');
});
