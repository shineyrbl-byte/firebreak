// Precomputes the ensembled CLIP text embedding for every label → public/labels.bin (+ labels.json with a hash).
// Run after changing prompts: node --experimental-strip-types scripts/embed-labels.mjs
import { AutoTokenizer, CLIPTextModelWithProjection } from '@huggingface/transformers';
import { writeFileSync } from 'node:fs';
import { ensemble, labelHash, LABELS, MODEL, TEXTS } from '../src/rank.ts';
const tok = await AutoTokenizer.from_pretrained(MODEL);
const model = await CLIPTextModelWithProjection.from_pretrained(MODEL, { dtype: 'q8' });
const { text_embeds } = await model(tok(TEXTS, { padding: true, truncation: true }));
const dim = text_embeds.dims[1];
const raw = Float32Array.from(text_embeds.data);
for (let r = 0; r < raw.length / dim; r++) { let n = 0; for (let j = 0; j < dim; j++) n += raw[r * dim + j] ** 2; n = Math.sqrt(n); for (let j = 0; j < dim; j++) raw[r * dim + j] /= n; }
const out = ensemble(raw, dim);
writeFileSync('public/labels.bin', Buffer.from(out.buffer));
writeFileSync('public/labels.json', JSON.stringify({ model: MODEL, dtype: 'q8', hash: labelHash(), n: LABELS.length, dim, templates: TEXTS.length / LABELS.length }, null, 1));
console.log(`wrote ${LABELS.length} × ${dim} embeddings (${out.byteLength} bytes), hash ${labelHash()}`);
