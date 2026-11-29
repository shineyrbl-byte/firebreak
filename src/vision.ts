// Main-thread wrapper around the vision worker.
import { rank, type Ranked } from './rank.ts';

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, (d: any) => void>();
let onProgress: ((loaded: number, total: number) => void) | null = null;
let onStatus: ((t: string) => void) | null = null;

function w(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./vision.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const d = e.data;
    if (d.type === 'progress') return onProgress?.(d.loaded, d.total);
    if (d.type === 'status') return onStatus?.(d.text);
    pending.get(d.id)?.(d); pending.delete(d.id);
  };
  return worker;
}

function call(msg: object): Promise<any> {
  const id = ++seq;
  return new Promise((res, rej) => {
    pending.set(id, (d) => (d.ok ? res(d) : rej(new Error(d.error))));
    w().postMessage({ id, ...msg });
  });
}

export function setVisionListeners(p: typeof onProgress, s: typeof onStatus) { onProgress = p; onStatus = s; }
export const loadVision = () => call({ type: 'load' });
export async function classify(imageUrl: string): Promise<{ top: Ranked[]; ms: number }> {
  const d = await call({ type: 'classify', image: imageUrl });
  return { top: rank(d.sims), ms: d.ms };
}
