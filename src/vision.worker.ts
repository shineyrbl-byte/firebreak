// On-device photo identification: CLIP image embedding vs cached text embeddings of every knowledge-base prompt.
// Runs in a worker so the page stays responsive. Nothing leaves the device; the model is downloaded once and cached.
import { AutoProcessor, AutoTokenizer, CLIPTextModelWithProjection, CLIPVisionModelWithProjection, RawImage, env } from '@huggingface/transformers';
import { ensemble, labelHash, LABELS, MODEL, TEXTS } from './rank.ts';

env.allowLocalModels = false;
// Optional self-hosted model files (used for offline demos / recording); production loads from Hugging Face.
const MODEL_HOST = import.meta.env.VITE_MODEL_HOST as string | undefined;
if (MODEL_HOST) { env.remoteHost = MODEL_HOST; env.remotePathTemplate = '{model}/'; }
const post = (m: unknown) => (self as unknown as Worker).postMessage(m);

let ready: Promise<{ vision: any; processor: any; text: Float32Array; dim: number }> | null = null;

function tracker() {
  const files = new Map<string, { loaded: number; total: number }>();
  return (p: { status: string; file?: string; loaded?: number; total?: number }) => {
    if (p.status !== 'progress' || !p.file) return;
    files.set(p.file, { loaded: p.loaded ?? 0, total: p.total ?? 0 });
    let l = 0, t = 0; for (const f of files.values()) { l += f.loaded; t += f.total; }
    post({ type: 'progress', loaded: l / 1e6, total: t / 1e6 });
  };
}

const normalise = (v: Float32Array, dim: number) => {
  for (let r = 0; r < v.length / dim; r++) {
    let n = 0; for (let j = 0; j < dim; j++) n += v[r * dim + j] ** 2;
    n = Math.sqrt(n) || 1; for (let j = 0; j < dim; j++) v[r * dim + j] /= n;
  }
  return v;
};

/** Label embeddings precomputed at build time (scripts/embed-labels.mjs): ~200 KB instead of a 60 MB text model. */
async function loadShipped(): Promise<{ text: Float32Array; dim: number } | null> {
  try {
    const meta = await (await fetch('/labels.json')).json();
    if (meta.hash !== labelHash() || meta.n !== LABELS.length) return null;
    const buf = await (await fetch('/labels.bin')).arrayBuffer();
    return { text: new Float32Array(buf), dim: meta.dim };
  } catch { return null; }
}

function load() {
  ready ??= (async () => {
    const progress_callback = tracker();
    const shipped = loadShipped();
    const [processor, vision] = await Promise.all([
      AutoProcessor.from_pretrained(MODEL, { progress_callback }),
      CLIPVisionModelWithProjection.from_pretrained(MODEL, { dtype: 'q8', progress_callback }),
    ]);
    const pre = await shipped;
    if (pre) return { vision, processor, ...pre };
    // Shipped label embeddings missing or stale: compute them here (slower, downloads the text model too).
    post({ type: 'status', text: 'Preparing labels…' });
    const [tokenizer, textModel] = await Promise.all([
      AutoTokenizer.from_pretrained(MODEL, { progress_callback }),
      CLIPTextModelWithProjection.from_pretrained(MODEL, { dtype: 'q8', progress_callback }),
    ]);
    const { text_embeds } = await textModel(tokenizer(TEXTS, { padding: true, truncation: true }));
    const dim = text_embeds.dims[1];
    return { vision, processor, text: ensemble(normalise(Float32Array.from(text_embeds.data), dim), dim), dim };
  })();
  ready.catch(() => { ready = null; });
  return ready;
}

self.onmessage = async (e: MessageEvent<{ id: number; type: 'load' | 'classify'; image?: string }>) => {
  const m = e.data;
  try {
    const r = await load();
    if (m.type === 'load') { post({ id: m.id, ok: true }); return; }
    const t0 = performance.now();
    const img = await RawImage.read(m.image!);
    const { image_embeds } = await r.vision(await r.processor(img));
    const v = normalise(Float32Array.from(image_embeds.data), r.dim);
    const sims = new Float32Array(LABELS.length);
    for (let i = 0; i < LABELS.length; i++) { let s = 0; for (let j = 0; j < r.dim; j++) s += v[j] * r.text[i * r.dim + j]; sims[i] = s; }
    post({ id: m.id, ok: true, sims, ms: performance.now() - t0 });
  } catch (err) {
    post({ id: m.id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
