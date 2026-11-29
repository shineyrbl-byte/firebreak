// Impact log: what the user kept out of the bin. Stored only in this browser.
import { byId, type Item } from './kb.ts';

export interface Entry { id: string; at: string; wh: number; risk: number; chem: string }
export interface Stats { items: number; wh: number; highRisk: number; lithium: number; phoneCharges: number; byCategory: [string, number][] }

const KEY = 'firebreak.log.v1';
export const load = (): Entry[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };
export const save = (e: Entry[]) => { try { localStorage.setItem(KEY, JSON.stringify(e)); } catch { /* private mode */ } };

export function entryFor(it: Item, at = new Date()): Entry {
  return { id: it.id, at: at.toISOString(), wh: it.whTypical, risk: it.risk, chem: it.chem };
}

/** ~15 Wh charges a typical smartphone once: a relatable unit for stored energy. */
export const PHONE_WH = 15;

export function stats(log: Entry[]): Stats {
  const cats = new Map<string, number>();
  for (const e of log) { const c = byId.get(e.id)?.category ?? 'other'; cats.set(c, (cats.get(c) ?? 0) + 1); }
  const wh = log.reduce((s, e) => s + e.wh, 0);
  return {
    items: log.length,
    wh: Math.round(wh * 10) / 10,
    highRisk: log.filter((e) => e.risk >= 3).length,
    lithium: log.filter((e) => e.chem === 'li-ion' || e.chem === 'li-metal').length,
    phoneCharges: Math.round((wh / PHONE_WH) * 10) / 10,
    byCategory: [...cats].sort((a, b) => b[1] - a[1]),
  };
}

export function shareText(s: Stats): string {
  return `🔥 I kept ${s.items} battery-hiding item${s.items === 1 ? '' : 's'} out of the bin with Firebreak: ${s.lithium} lithium, ${s.highRisk} high fire-risk, ~${s.wh} Wh of stored energy. Hidden batteries start fires in bin lorries. Check yours:`;
}
