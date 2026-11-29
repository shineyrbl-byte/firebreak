// Photo-ID evaluation: the same CLIP model, prompts and ranking as the app, run in Node on eval/images.
// Metrics: top-1 / top-3 accuracy (with same-advice equivalents), battery-flag agreement, and dangerous misses
// (a high-risk lithium item whose top-1 guess is low/no risk).
import { AutoProcessor, AutoTokenizer, CLIPTextModelWithProjection, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';
import { readFileSync, writeFileSync } from 'node:fs';
import { ensemble, LABELS, rank, TEXTS } from '../src/rank.ts';
import { byId } from '../src/kb.ts';

const MODEL = 'Xenova/clip-vit-base-patch32';
const manifest = JSON.parse(readFileSync(process.env.MANIFEST || 'eval/manifest.json', 'utf8'));
const review = JSON.parse(readFileSync('eval/review.json', 'utf8'));
const cases = manifest.filter((m) => !review.exclude[m.file]).map((m) => ({ ...m, truth: review.label[m.file] ?? m.id }));

const norm = (v, dim) => { for (let r = 0; r < v.length / dim; r++) { let n = 0; for (let j = 0; j < dim; j++) n += v[r * dim + j] ** 2; n = Math.sqrt(n) || 1; for (let j = 0; j < dim; j++) v[r * dim + j] /= n; } return v; };
const t0 = Date.now();
const [tok, textModel, proc, vision] = await Promise.all([
  AutoTokenizer.from_pretrained(MODEL), CLIPTextModelWithProjection.from_pretrained(MODEL, { dtype: 'q8' }),
  AutoProcessor.from_pretrained(MODEL), CLIPVisionModelWithProjection.from_pretrained(MODEL, { dtype: 'q8' }),
]);
const { text_embeds } = await textModel(tok(TEXTS, { padding: true, truncation: true }));
const dim = text_embeds.dims[1];
const T = ensemble(norm(Float32Array.from(text_embeds.data), dim), dim);
console.log(`model ready in ${((Date.now() - t0) / 1000).toFixed(1)} s, ${LABELS.length} prompts, ${cases.length} photos`);

const risk = (id) => (id.startsWith('other:') ? 0 : byId.get(id)?.risk ?? 0);
let top1 = 0, top3 = 0, flag = 0, danger = 0, nDanger = 0, ms = 0;
const rows = [];
for (const c of cases) {
  const s = performance.now();
  const { image_embeds } = await vision(await proc(await RawImage.read(`eval/images/${c.file}`)));
  const v = norm(Float32Array.from(image_embeds.data), dim);
  const sims = LABELS.map((_, i) => { let x = 0; for (let j = 0; j < dim; j++) x += v[j] * T[i * dim + j]; return x; });
  const r = rank(sims);
  ms += performance.now() - s;
  const ok = new Set([c.truth, ...(review.accept[c.truth] ?? [])]);
  const h1 = ok.has(r[0].id), h3 = r.slice(0, 3).some((x) => ok.has(x.id));
  top1 += +h1; top3 += +h3;
  flag += +((risk(r[0].id) > 0) === (risk(c.truth) > 0));
  if (risk(c.truth) === 3) { nDanger++; if (risk(r[0].id) <= 1) danger++; }
  rows.push({ file: c.file, truth: c.truth, top: r.slice(0, 3).map((x) => `${x.id} ${(x.p * 100).toFixed(0)}%`), top1: h1, top3: h3 });
}
const n = cases.length;
const res = { model: MODEL, dtype: 'q8', photos: n, classes: new Set(cases.map((c) => c.truth)).size,
  top1: +(top1 / n).toFixed(3), top3: +(top3 / n).toFixed(3), batteryFlag: +(flag / n).toFixed(3),
  dangerousMisses: `${danger}/${nDanger}`, msPerPhotoNode: Math.round(ms / n), date: new Date().toISOString().slice(0, 10) };
console.log(res);
rows.filter((r) => !r.top1).forEach((r) => console.log('MISS', r.file, '→', r.top.join(', ')));
const OUT = process.env.OUT || 'eval/results.json';
writeFileSync(OUT, JSON.stringify({ summary: res, rows }, null, 1));
