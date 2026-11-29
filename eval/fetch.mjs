// Builds the photo evaluation set: Creative Commons / public-domain photos from Wikimedia Commons.
// Images are saved to eval/images (git-ignored); eval/manifest.json records source, author and licence.
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
const UA = 'FirebreakEval/0.1 (hackathon evaluation script)';
const TARGETS = {
  'vape-disposable': ['disposable vape', 'elf bar vape'], 'earbuds': ['airpods', 'wireless earbuds'], 'electric-toothbrush': ['electric toothbrush'],
  'power-bank': ['power bank charger'], 'phone': ['smartphone'], 'laptop': ['laptop computer'], 'game-controller': ['game controller'],
  'bluetooth-speaker': ['bluetooth speaker'], 'smartwatch': ['smartwatch'], 'remote': ['tv remote control'], 'loose-aa': ['AA batteries'],
  'coin-cell': ['CR2032'], 'loose-9v': ['9 volt battery'], 'ebike-battery': ['electric scooter', 'e-bike battery'], 'drone': ['quadcopter drone'],
  'shaver': ['electric shaver'], 'headphones': ['wireless headphones'], 'car-key': ['car key fob'], 'smoke-alarm': ['smoke detector'],
  'handheld-fan': ['handheld fan'], 'camera': ['digital camera'], 'tablet': ['tablet computer'], 'hair-dryer': ['hair dryer'],
  'power-tool-battery': ['cordless drill'], 'led-candle': ['LED tea light'], 'solar-garden-light': ['solar garden light'],
  'light-up-shoes': ['light-up shoes'], 'musical-card': ['musical greeting card'],
  'other:bottle': ['plastic bottle'], 'other:packaging': ['cardboard box'],
};
// HELDOUT=1: a second, independent set from different search terms, never used for tuning.
const HELD = process.env.HELDOUT === '1';
const HELD_Q = {
  'vape-disposable': ['vape pen', 'e-cigarette'], 'earbuds': ['true wireless earphones', 'earbuds charging case'], 'electric-toothbrush': ['sonic toothbrush', 'oral-b electric'],
  'power-bank': ['portable battery charger', 'powerbank'], 'phone': ['mobile phone', 'android phone'], 'laptop': ['notebook computer', 'macbook'],
  'game-controller': ['gamepad', 'playstation controller'], 'bluetooth-speaker': ['portable speaker', 'wireless speaker'], 'smartwatch': ['apple watch', 'fitness tracker'],
  'remote': ['remote control', 'infrared remote'], 'loose-aa': ['alkaline battery AA', 'AA cell'], 'coin-cell': ['button cell', 'lithium coin battery'],
  'loose-9v': ['PP3 battery', '9V battery'], 'ebike-battery': ['electric bicycle', 'kick scooter electric'], 'drone': ['DJI drone', 'drone flying'],
  'shaver': ['electric razor', 'hair clipper'], 'headphones': ['headphones', 'headset'], 'car-key': ['remote key', 'keyless entry fob'],
  'smoke-alarm': ['smoke alarm', 'fire alarm ceiling'], 'handheld-fan': ['portable fan', 'usb fan'], 'camera': ['compact camera', 'action camera'],
  'tablet': ['ipad', 'android tablet'], 'hair-dryer': ['hairdryer', 'blow dryer'], 'power-tool-battery': ['power drill', 'drill driver'],
  'led-candle': ['flameless candle', 'electric candle'], 'solar-garden-light': ['solar lamp garden', 'solar powered light'],
  'light-up-shoes': ['LED shoes', 'light up sneakers'], 'musical-card': ['sound greeting card', 'greeting card music chip'],
  'other:bottle': ['glass bottle', 'water bottle'], 'other:packaging': ['corrugated box', 'shipping box'],
};
const PER = HELD ? 2 : 3;
const MANIFEST = HELD ? 'eval/heldout.json' : 'eval/manifest.json';
mkdirSync('eval/images', { recursive: true });
const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : [];
const have = new Set(manifest.map((m) => m.page));
if (HELD) for (const m of JSON.parse(readFileSync('eval/manifest.json', 'utf8'))) have.add(m.page); // never reuse a dev photo
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [id, queries] of Object.entries(HELD ? HELD_Q : TARGETS)) {
  let got = manifest.filter((m) => m.id === id).length;
  for (const q of queries) {
    if (got >= PER) break;
    const u = new URL('https://commons.wikimedia.org/w/api.php');
    Object.entries({ action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', gsrsearch: `${q} filetype:bitmap`, gsrlimit: '12',
      prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: '512' }).forEach(([k, v]) => u.searchParams.set(k, v));
    let d;
    for (let tries = 0; ; tries++) {
      const r = await fetch(u, { headers: { 'user-agent': UA } });
      const t = await r.text();
      try { d = JSON.parse(t); break; } catch { if (tries >= 4) throw new Error(t.slice(0, 80)); console.log('rate-limited, waiting…'); await sleep(20_000 * (tries + 1)); }
    }
    await sleep(1500);
    const pages = Object.values(d.query?.pages ?? {}).sort((a, b) => a.index - b.index);
    for (const p of pages) {
      if (got >= PER) break;
      const ii = p.imageinfo?.[0]; const md = ii?.extmetadata ?? {};
      const lic = md.LicenseShortName?.value ?? '';
      if (!ii?.thumburl || !/jpeg|png/.test(ii.mime) || !/CC|Public domain|PD/i.test(lic) || have.has(p.title)) continue;
      const file = `${HELD ? 'h-' : ''}${id.replace(':', '_')}-${got + 1}.jpg`;
      const img = await fetch(ii.thumburl, { headers: { 'user-agent': UA } });
      if (!img.ok) continue;
      writeFileSync(`eval/images/${file}`, Buffer.from(await img.arrayBuffer()));
      manifest.push({ file, id, query: q, page: p.title, url: ii.descriptionurl, license: lic, author: (md.Artist?.value ?? '').replace(/<[^>]+>/g, '').trim().slice(0, 80) });
      have.add(p.title); got++;
      await sleep(300);
    }
  }
  console.log(id, got);
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1));
}
writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1));
