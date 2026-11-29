// Nearest drop-off points from OpenStreetMap (Overpass API, free, no key) filtered by what the item needs.
import type { Route } from './kb.ts';

export interface Point {
  id: string; name: string; lat: number; lon: number; km: number;
  centre: boolean; batteries: boolean; electricals: boolean; operator?: string; hours?: string;
}

// Public Overpass instances are free community servers that are often busy: try mirrors in turn.
export const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';

export function buildQuery(lat: number, lon: number, radiusM: number): string {
  const a = `(around:${Math.round(radiusM)},${lat.toFixed(5)},${lon.toFixed(5)})`;
  return `[out:json][timeout:20];
(
  nwr["amenity"="recycling"]["recycling:batteries"="yes"]${a};
  nwr["amenity"="recycling"]["recycling:small_appliances"="yes"]${a};
  nwr["amenity"="recycling"]["recycling:electrical_items"="yes"]${a};
  nwr["amenity"="recycling"]["recycling:mobile_phones"="yes"]${a};
  nwr["amenity"="recycling"]["recycling_type"="centre"]${a};
);
out center tags 100;`;
}

export function km(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371, r = Math.PI / 180;
  const dLat = (bLat - aLat) * r, dLon = (bLon - aLon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

type El = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

export function parse(json: { elements?: El[] }, lat: number, lon: number): Point[] {
  const out: Point[] = [];
  const seen = new Set<string>();
  for (const e of json.elements ?? []) {
    const p = e.center ?? (e.lat != null && e.lon != null ? { lat: e.lat, lon: e.lon } : null);
    if (!p) continue;
    const t = e.tags ?? {};
    const key = `${e.type}/${e.id}`;
    if (seen.has(key)) continue; seen.add(key);
    const centre = t.recycling_type === 'centre';
    const yes = (k: string) => t[k] === 'yes';
    out.push({
      id: key, lat: p.lat, lon: p.lon, km: km(lat, lon, p.lat, p.lon), centre,
      name: t.name || (centre ? 'Recycling centre' : t.operator ? `${t.operator} collection point` : 'Recycling point'),
      batteries: yes('recycling:batteries') || yes('recycling:car_batteries'),
      electricals: yes('recycling:small_appliances') || yes('recycling:electrical_items') || yes('recycling:mobile_phones'),
      operator: t.operator, hours: t.opening_hours,
    });
  }
  return out.sort((a, b) => a.km - b.km);
}

/** Which points can take this item. Recycling centres (HWRCs) take everything except where tags say otherwise. */
export function suits(p: Point, route: Route): boolean {
  switch (route) {
    case 'battery': return p.batteries || p.centre;
    case 'weee': return p.electricals || p.centre;
    case 'vape': return p.batteries || p.electricals || p.centre;
    case 'large-li': case 'hazardous': return p.centre;
  }
}

/** POST a query to the first Overpass mirror that answers within 12 s with JSON. */
let lastGood = 0; // remember which mirror answered, and try it first next time

export async function overpass(query: string, fetchFn: typeof fetch = fetch): Promise<{ elements?: unknown[] }> {
  const errors: string[] = [];
  const order = [lastGood, ...OVERPASS.keys()].filter((v, i, a) => a.indexOf(v) === i);
  for (const i of order) {
    const url = OVERPASS[i];
    try {
      const res = await fetchFn(url, { method: 'POST', body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(12_000) });
      if (res.ok) { const j = await res.json(); lastGood = i; return j; }
      errors.push(`${new URL(url).host}: ${res.status}`);
    } catch (e) { errors.push(`${new URL(url).host}: ${e instanceof Error ? e.name : 'error'}`); }
  }
  throw new Error(`OpenStreetMap servers are busy (${errors.join(', ')}). Try again in a minute.`);
}

export async function nearby(lat: number, lon: number, route: Route, fetchFn: typeof fetch = fetch): Promise<{ points: Point[]; radiusKm: number }> {
  for (const r of [10000, 25000]) {
    const pts = parse(await overpass(buildQuery(lat, lon, r), fetchFn) as { elements?: El[] }, lat, lon).filter((p) => suits(p, route));
    if (pts.length >= 3 || r === 25000) return { points: pts.slice(0, 8), radiusKm: r / 1000 };
  }
  return { points: [], radiusKm: 25 };
}

export async function geocode(q: string, signal?: AbortSignal): Promise<{ lat: number; lon: number; label: string } | null> {
  const res = await fetch(`${NOMINATIM}?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`, { headers: { 'accept-language': 'en' }, signal });
  if (!res.ok) return null;
  const d = (await res.json()) as { lat: string; lon: string; display_name: string }[];
  return d[0] ? { lat: Number(d[0].lat), lon: Number(d[0].lon), label: d[0].display_name.split(',').slice(0, 2).join(',') } : null;
}

export const mapLink = (p: Point) => `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=18/${p.lat}/${p.lon}`;
export const directionsLink = (p: Point) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`;
