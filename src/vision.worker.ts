// On-device photo identification: CLIP image embedding vs cached text embeddings of every knowledge-base prompt.
// Runs in a worker so the page stays responsive. Nothing leaves the device; the model is downloaded once and cached.
import { AutoProcessor, AutoTokenizer, CLIPTextModelWithProjection, CLIPVisionModelWithProjection, RawImage, env } from '@huggingface/transformers';
import { ensemble, LABELS, TEXTS } from './rank.ts';

env.allowLocalModels = false;
const MODEL = 'Xenova/clip-vit-base-patch32';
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

function load() {
  ready ??= (async () => {
    const progress_callback = tracker();
    const [tokenizer, textModel, processor, vision] = await Promise.all([
      AutoTokenizer.from_pretrained(MODEL, { progress_callback }),
      CLIPTextModelWithProjection.from_pretrained(MODEL, { dtype: 'q8', progress_callback }),
      AutoProcessor.from_pretrained(MODEL, { progress_callback }),
      CLIPVisionModelWithProjection.from_pretrained(MODEL, { dtype: 'q8', progress_callback }),
    ]);
    post({ type: 'status', text: 'Preparing labels…' });
    const inputs = tokenizer(TEXTS, { padding: true, truncation: true });
    const { text_embeds } = await textModel(inputs);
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
