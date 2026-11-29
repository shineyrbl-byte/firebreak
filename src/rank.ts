// Turns CLIP similarities into ranked knowledge-base items. Pure, so it is unit-tested without a model.
import { ITEMS } from './kb.ts';

/** Non-battery things people photograph a lot: if one of these wins, we say "probably not on our list". */
export const OTHERS: { id: string; name: string; prompts: string[] }[] = [
  { id: 'other:food', name: 'Food', prompts: ['food leftovers', 'fruit and vegetables'] },
  { id: 'other:packaging', name: 'Packaging', prompts: ['a cardboard box', 'plastic food packaging', 'a paper bag'] },
  { id: 'other:bottle', name: 'Bottle or can', prompts: ['a plastic bottle', 'a glass jar', 'a drinks can'] },
  { id: 'other:clothing', name: 'Clothing', prompts: ['a folded t-shirt', 'a pair of jeans'] },
  { id: 'other:furniture', name: 'Furniture', prompts: ['a wooden chair', 'a sofa'] },
  { id: 'other:paper', name: 'Paper', prompts: ['a stack of paper and magazines'] },
];

export interface Label { prompt: string; id: string }
/** One label per base prompt; its text embedding is the average over TEMPLATES (standard CLIP prompt ensembling). */
export const LABELS: Label[] = [
  ...ITEMS.flatMap((it) => it.prompts.map((p) => ({ prompt: p, id: it.id }))),
  ...OTHERS.flatMap((o) => o.prompts.map((p) => ({ prompt: p, id: o.id }))),
];
export const TEMPLATES = ['a photo of {}.', 'a close-up photo of {}.', 'a product photo of {}.'];
/** Every (template × label) string, label-major: text i*T + t belongs to LABELS[i]. */
export const TEXTS = LABELS.flatMap((l) => TEMPLATES.map((t) => t.replace('{}', l.prompt)));

/** Average the template embeddings for each label and re-normalise. emb: (LABELS×TEMPLATES) × dim. */
export function ensemble(emb: Float32Array, dim: number, nT = TEMPLATES.length): Float32Array {
  const n = emb.length / dim / nT, out = new Float32Array(n * dim);
  for (let i = 0; i < n; i++) {
    for (let t = 0; t < nT; t++) for (let j = 0; j < dim; j++) out[i * dim + j] += emb[(i * nT + t) * dim + j];
    let norm = 0; for (let j = 0; j < dim; j++) norm += out[i * dim + j] ** 2;
    norm = Math.sqrt(norm) || 1; for (let j = 0; j < dim; j++) out[i * dim + j] /= norm;
  }
  return out;
}

export interface Ranked { id: string; p: number }

/** sims[i] = cosine(image, LABELS[i].prompt). Max-pool per id, then softmax with CLIP's logit scale. */
export function rank(sims: ArrayLike<number>, labels: Label[] = LABELS, scale = 100, k = 5): Ranked[] {
  const best = new Map<string, number>();
  labels.forEach((l, i) => best.set(l.id, Math.max(best.get(l.id) ?? -Infinity, sims[i])));
  const ids = [...best.keys()];
  const logits = ids.map((id) => best.get(id)! * scale);
  const m = Math.max(...logits);
  const ex = logits.map((x) => Math.exp(x - m));
  const z = ex.reduce((a, b) => a + b, 0);
  return ids.map((id, i) => ({ id, p: ex[i] / z })).sort((a, b) => b.p - a.p).slice(0, k);
}

/** How sure are we? The UI always asks the user to confirm; this only changes the wording. */
export function confidence(top: Ranked[]): 'high' | 'medium' | 'low' {
  if (!top.length) return 'low';
  if (top[0].p >= 0.6 && top[0].p - (top[1]?.p ?? 0) >= 0.3) return 'high';
  if (top[0].p >= 0.3) return 'medium';
  return 'low';
}

export const MODEL = 'Xenova/clip-vit-base-patch32';
/** FNV-1a hash of model + every prompt text: tells the app whether the shipped embeddings are current. */
export function labelHash(texts: string[] = TEXTS, model = MODEL): string {
  let h = 0x811c9dc5;
  for (const ch of model + '\n' + texts.join('\n')) { h ^= ch.codePointAt(0)!; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
