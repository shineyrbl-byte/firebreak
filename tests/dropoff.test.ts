import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildQuery, km, parse, suits } from '../src/dropoff.ts';

const here = { lat: 51.5, lon: -0.12 };
const fixture = { elements: [
  { type: 'node', id: 1, lat: 51.501, lon: -0.12, tags: { amenity: 'recycling', 'recycling:batteries': 'yes', operator: 'Tesco' } },
  { type: 'way', id: 2, center: { lat: 51.52, lon: -0.12 }, tags: { amenity: 'recycling', recycling_type: 'centre', name: 'Camden Reuse & Recycling Centre' } },
  { type: 'node', id: 3, lat: 51.505, lon: -0.12, tags: { amenity: 'recycling', 'recycling:small_appliances': 'yes' } },
  { type: 'node', id: 3, lat: 51.505, lon: -0.12, tags: {} },
  { type: 'node', id: 4, tags: {} },
] };

test('haversine distance is sane', () => {
  assert.ok(Math.abs(km(51.5, -0.12, 51.6, -0.12) - 11.12) < 0.05);
});

test('query covers batteries, electricals and recycling centres', () => {
  const q = buildQuery(here.lat, here.lon, 3000);
  for (const k of ['recycling:batteries', 'recycling:small_appliances', 'recycling_type"="centre', 'around:3000,51.50000,-0.12000']) assert.ok(q.includes(k), k);
});

test('parse dedupes, sorts by distance, names unnamed points, skips points without coordinates', () => {
  const pts = parse(fixture, here.lat, here.lon);
  assert.equal(pts.length, 3);
  assert.deepEqual(pts.map((p) => p.id), ['node/1', 'node/3', 'way/2']);
  assert.equal(pts[0].name, 'Tesco collection point');
  assert.ok(pts[2].centre);
});

test('route filtering: big packs only go to recycling centres', () => {
  const [battery, small, centre] = parse(fixture, here.lat, here.lon);
  assert.ok(suits(battery, 'battery') && !suits(battery, 'weee'));
  assert.ok(suits(small, 'weee') && !suits(small, 'battery'));
  assert.ok(suits(centre, 'large-li') && !suits(battery, 'large-li') && !suits(small, 'hazardous'));
  assert.ok(suits(battery, 'vape') && suits(small, 'vape'));
});

test('falls through busy Overpass mirrors to one that answers', async () => {
  const { overpass, OVERPASS } = await import('../src/dropoff.ts');
  const calls: string[] = [];
  const fake = (async (url: string) => {
    calls.push(url);
    if (url === OVERPASS[0]) return new Response('busy', { status: 406 });
    if (url === OVERPASS[1]) throw Object.assign(new Error('t'), { name: 'TimeoutError' });
    return new Response(JSON.stringify({ elements: [1] }), { status: 200 });
  }) as unknown as typeof fetch;
  const d = await overpass('q', fake);
  assert.deepEqual(d.elements, [1]);
  assert.equal(calls.length, 3);
  calls.length = 0;
  await overpass('q', fake);
  assert.deepEqual(calls, [OVERPASS[2]], 'the mirror that answered is tried first next time');
  const dead = (async () => new Response('x', { status: 504 })) as unknown as typeof fetch;
  await assert.rejects(overpass('q', dead), /busy/);
});
