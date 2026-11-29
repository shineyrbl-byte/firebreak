// Fuzzy item search: exact names/aliases first, then prefixes and word overlap, then trigram similarity for typos.
import { ITEMS, type Item } from './kb.ts';

export const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const trigrams = (s: string) => { const p = `  ${s} `; const out = new Set<string>(); for (let i = 0; i < p.length - 2; i++) out.add(p.slice(i, i + 3)); return out; };
export function dice(a: string, b: string): number {
  const A = trigrams(a), B = trigrams(b);
  let n = 0; for (const t of A) if (B.has(t)) n++;
  return (2 * n) / (A.size + B.size);
}
const STOP = new Set(['a', 'an', 'the', 'my', 'old', 'broken', 'of', 'with', 'and', 'for', 'kids', 'new', 'dead', 'empty', 'used']);

export interface Hit { item: Item; score: number; matched: string }

export function search(query: string, limit = 6): Hit[] {
  const q = norm(query);
  if (!q) return [];
  const qWords = q.split(' ').filter((w) => !STOP.has(w));
  const qCore = qWords.join(' ') || q;
  const hits: Hit[] = [];
  for (const item of ITEMS) {
    let best = 0, matched = '';
    for (const term of [item.name, ...item.aliases]) {
      const t = norm(term);
      let s = 0;
      if (t === q || t === qCore) s = 100;
      else if (t.startsWith(qCore) && qCore.length >= 2) s = 85;
      else if (qCore.length >= 3 && (` ${t} `).includes(` ${qCore} `)) s = 80;
      else {
        const tw = t.split(' ');
        const overlap = qWords.filter((w) => w.length > 2 && tw.some((x) => x === w || (w.length > 3 && x.startsWith(w)))).length;
        if (overlap) s = 50 + 20 * (overlap / Math.max(qWords.length, 1));
        s = Math.max(s, Math.round(dice(qCore, t) * 70));
      }
      if (s > best) { best = s; matched = term; }
    }
    if (best >= 35) hits.push({ item, score: best, matched });
  }
  return hits.sort((a, b) => b.score - a.score || b.item.risk - a.item.risk).slice(0, limit);
}
