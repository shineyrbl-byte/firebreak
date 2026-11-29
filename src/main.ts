import './style.css';
import { byId, CHEM_LABEL, ITEMS, RISK_LABEL, ROUTE_LABEL, type Item, type Route } from './kb.ts';
import { search } from './search.ts';
import { prepSteps, verdict } from './advice.ts';
import { guess, type Answers, type Guess } from './telltale.ts';
import { directionsLink, geocode, mapLink, nearby, type Point } from './dropoff.ts';
import { classify, loadVision, setVisionListeners } from './vision.ts';
import { confidence, OTHERS, type Ranked } from './rank.ts';
import * as impact from './impact.ts';

type View = 'check' | 'photo' | 'quiz' | 'impact';
const S = {
  view: 'check' as View,
  query: '',
  itemId: '' as string,
  guess: null as Guess | null,
  answers: {} as Answers,
  drop: { loading: false, error: '', points: null as Point[] | null, radiusKm: 0, where: '' },
  photo: { url: '', loading: false, progress: 0, total: 0, status: '', top: null as Ranked[] | null, ms: 0, error: '' },
  log: impact.load(),
  toast: '',
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const flames = (n: number) => `<span class="flames" aria-label="${n} of 3">${'🔥'.repeat(n)}<i>${'🔥'.repeat(3 - n)}</i></span>`;
const QUICK = ['vape', 'singing card', 'earbuds', 'electric toothbrush', 'power bank', 'light-up shoes', 'coin cell', 'e-scooter'];
const nameOf = (id: string) => byId.get(id)?.name ?? OTHERS.find((o) => o.id === id)?.name ?? (id === 'unlisted' ? 'Unlisted item (tell-tale check)' : id);

// ---------- views ----------
function viewCheck(): string {
  const it = S.itemId ? byId.get(S.itemId) : undefined;
  return `
  <section class="hero">
    <h2>Does it hide a <em>battery</em>?</h2>
    <p>Hidden lithium batteries start fires in bin lorries and recycling plants. Check before you throw it away.</p>
  </section>
  <div class="search">
    <span class="ic" aria-hidden="true">🔎</span>
    <label class="sr" for="q">What are you throwing away?</label>
    <input id="q" type="search" autocomplete="off" placeholder="What are you throwing away?" value="${esc(S.query)}" />
  </div>
  <div id="hits">${hitsHtml()}</div>
  <div class="actions">
    <button class="btn" data-act="view" data-v="photo">📷 Snap a photo</button>
    <button class="btn" data-act="view" data-v="quiz">❓ Not sure what it is</button>
  </div>
  ${it ? '' : `<div class="chips">${QUICK.map((q) => `<button class="chip" data-act="quick" data-q="${q}">${q}</button>`).join('')}</div>`}
  ${it ? itemCard(it) : ''}
  ${it ? dropCard(it.route) : ''}`;
}

function hitsHtml(): string {
  if (!S.query.trim() || S.itemId) return '';
  const hits = search(S.query);
  if (!hits.length) return `<p class="muted" style="margin:10px 2px">Not on our list. <button class="chip" data-act="view" data-v="quiz">Answer 3 quick questions</button></p>`;
  return `<ul class="hits" role="listbox">${hits.map((h) => `<li><button data-act="pick" data-id="${h.item.id}"><span class="nm">${esc(h.item.name)}${h.matched !== h.item.name ? ` <small>(${esc(h.matched)})</small>` : ''}</span>${flames(h.item.risk)}</button></li>`).join('')}</ul>`;
}

function itemCard(it: Item): string {
  const v = verdict(it);
  const steps = prepSteps(it);
  const logged = S.log.filter((e) => e.id === it.id).length;
  return `<article class="verdict" aria-live="polite">
    <div class="vhead ${v.level}">
      <div class="item">${esc(it.name)} <span class="muted">· ${esc(it.category)}</span></div>
      <h3>${esc(v.headline)}</h3>
      <p>${esc(v.detail)}</p>
    </div>
    <div class="facts">
      <div><b>${flames(it.risk)}</b><span>${RISK_LABEL[it.risk]}</span></div>
      <div><b>${esc(CHEM_LABEL[it.chem])}</b><span>${it.likelihood >= 0.9 ? 'almost always' : it.likelihood >= 0.5 ? 'usually' : 'sometimes'}${it.hidden ? ', sealed inside' : ''}</span></div>
      <div><b>${it.whTypical ? `~${it.whTypical} Wh` : 'n/a'}</b><span>typical stored energy</span></div>
    </div>
    ${it.tip ? `<p class="tip"><b>Most people get this wrong:</b> ${esc(it.tip)}</p>` : ''}
    <ol class="steps">${steps.map((s) => `<li><span>${esc(s.text)}</span><span class="why">${esc(s.why)}</span></li>`).join('')}</ol>
    <div class="vfoot">
      <button class="btn primary" data-act="divert" data-id="${it.id}">✓ I'll keep it out of the bin</button>
      <button class="btn" data-act="clear">Check something else</button>
      ${logged ? `<span class="muted" style="align-self:center">Logged ${logged}×</span>` : ''}
    </div>
  </article>`;
}

function dropCard(route: Route): string {
  const d = S.drop;
  return `<section class="card drop" style="margin-top:14px">
    <h3>📍 Where it goes: ${esc(ROUTE_LABEL[route])}</h3>
    <form data-act="where">
      <button type="button" class="btn small" data-act="locate">Use my location</button>
      <input name="place" placeholder="or type a town / postcode" value="${esc(d.where)}" aria-label="Town or postcode" />
      <button class="btn small" type="submit">Find</button>
    </form>
    ${d.loading ? `<p class="muted">Searching OpenStreetMap…</p>` : ''}
    ${d.error ? `<p class="note err">${esc(d.error)}</p>` : ''}
    ${d.points ? (d.points.length ? `<ul class="pts">${d.points.map((p) => `<li>
        <div><div class="nm">${esc(p.name)}</div><div class="tags">${p.centre ? '<span class="tag c">recycling centre</span>' : ''}${p.batteries ? '<span class="tag b">batteries</span>' : ''}${p.electricals ? '<span class="tag e">small electricals</span>' : ''}${p.hours ? `<span class="tag">${esc(p.hours)}</span>` : ''}</div></div>
        <div class="km">${p.km < 1 ? `${Math.round(p.km * 1000)} m` : `${p.km.toFixed(1)} km`}</div>
        <div class="links"><a href="${mapLink(p)}" target="_blank" rel="noopener">Map</a><a href="${directionsLink(p)}" target="_blank" rel="noopener">Directions</a></div></li>`).join('')}</ul>
        <p class="muted" style="margin:8px 0 0">From OpenStreetMap within ${d.radiusKm} km. Check opening hours before you go. Missing one? <a href="https://www.openstreetmap.org" target="_blank" rel="noopener">Add it to OSM</a>.</p>`
      : `<p class="note">No suitable points mapped within ${d.radiusKm} km on OpenStreetMap. Your council's recycling centre takes batteries and electricals, and many supermarkets have a battery box at the entrance.</p>`) : ''}
  </section>`;
}

function viewPhoto(): string {
  const p = S.photo;
  const pct = p.total ? Math.min(100, Math.round((p.progress / p.total) * 100)) : 0;
  const conf = p.top ? confidence(p.top) : 'low';
  const otherWins = p.top?.[0]?.id.startsWith('other:');
  return `<section class="card photo">
    <h2 style="font-size:22px">📷 What is it?</h2>
    <p class="muted" style="margin:0">The photo is checked by an AI model running on your device. It never leaves your phone. First use downloads the model once (~90 MB).</p>
    <label class="btn primary" style="cursor:pointer">${p.url ? 'Take another photo' : 'Take or choose a photo'}
      <input type="file" accept="image/*" capture="environment" data-act="file" class="sr" /></label>
    ${p.url ? `<img class="preview" src="${p.url}" alt="Your photo" />` : ''}
    ${p.loading ? `<div><div class="bar"><i style="width:${pct}%"></i></div><p class="muted" style="margin:6px 0 0">${esc(p.status || (p.total ? `Downloading model ${p.progress.toFixed(0)} / ${p.total.toFixed(0)} MB (one time)` : 'Starting…'))}</p></div>` : ''}
    ${p.error ? `<p class="note err">${esc(p.error)} You can still search by name or answer the quick questions.</p>` : ''}
    ${p.top ? `<div>
      <p style="margin:0 0 8px"><b>${otherWins ? 'Looks like it may not be a battery item.' : conf === 'high' ? 'I think it is:' : 'Is it one of these?'}</b> <span class="muted">Tap the right one. You decide, not the model.</span></p>
      <div class="cands">${p.top.slice(0, 4).map((r) => `<button class="cand" data-act="${r.id.startsWith('other:') ? 'view' : 'pick'}" data-id="${r.id}" data-v="quiz">
        <span>${esc(nameOf(r.id))}${r.id.startsWith('other:') ? ' <span class="muted">(not on the battery list)</span>' : ` ${flames(byId.get(r.id)!.risk)}`}</span><span class="muted">${Math.round(r.p * 100)}%</span>
        <span class="pbar"><i style="width:${Math.round(r.p * 100)}%"></i></span></button>`).join('')}</div>
      <div class="actions"><button class="btn" data-act="view" data-v="quiz">None of these: ask me</button><button class="btn" data-act="view" data-v="check">Search by name</button></div>
      <p class="muted" style="margin:8px 0 0">Identified in ${(p.ms / 1000).toFixed(1)} s on this device.</p>
    </div>` : ''}
  </section>`;
}

const QUESTIONS: [keyof Answers, string][] = [
  ['charges', 'It has a charging port or sits on a charging dock'],
  ['wireless', 'It is wireless (Bluetooth, remote-controlled) with no mains cable'],
  ['lights', 'It lights up, glows or flashes'],
  ['sound', 'It plays music, talks or beeps'],
  ['moves', 'It vibrates, spins or moves'],
  ['mainsOnly', 'It only works when plugged into the wall'],
];

function viewQuiz(): string {
  const g = S.guess;
  return `<section class="card">
    <h2 style="font-size:22px">❓ Tell-tale signs</h2>
    <p class="muted" style="margin:4px 0 0">Tick what's true. The answer shows which sign it's based on.</p>
    <div class="q">${QUESTIONS.map(([k, label]) => `<label><input type="checkbox" data-act="ans" data-k="${k}" ${S.answers[k] ? 'checked' : ''}/> ${label}</label>`).join('')}</div>
    <div class="actions"><button class="btn primary" data-act="judge">Check it</button><button class="btn" data-act="view" data-v="check">Back to search</button></div>
  </section>
  ${g ? guessCard(g) : ''}
  ${g && g.risk > 0 ? dropCard(g.route) : ''}`;
}

function guessCard(g: Guess): string {
  const level = g.risk >= 3 ? 'danger' : g.risk === 2 ? 'caution' : 'none';
  const head = g.chem === 'none' ? 'Probably no battery' : g.chem === 'li-ion' ? 'Very likely a lithium-ion battery: never bin it' : 'Likely a coin cell or AA/AAA battery: keep it out of the bin';
  const chemLabel = g.chem === 'coin-or-aa' ? 'Coin cell or AA/AAA' : CHEM_LABEL[g.chem];
  return `<article class="verdict"><div class="vhead ${level}"><div class="item">Unlisted item · ${Math.round(g.likelihood * 100)}% likely to contain a battery</div><h3>${head}</h3></div>
    <div class="facts"><div><b>${flames(g.risk)}</b><span>${RISK_LABEL[g.risk]}</span></div><div><b>${esc(chemLabel)}</b><span>best guess</span></div><div><b>${esc(ROUTE_LABEL[g.route])}</b><span>where it goes</span></div></div>
    <p class="muted" style="margin:12px 18px 0"><b>Why:</b></p><ul class="reasons">${g.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
    ${g.risk > 0 ? `<div class="vfoot"><button class="btn primary" data-act="divert-guess">✓ I'll keep it out of the bin</button></div>` : ''}
  </article>`;
}

function viewImpact(): string {
  const s = impact.stats(S.log);
  return `<section class="hero"><h2>Your <em>firebreaks</em></h2><p>Every item here was kept out of a bin lorry. Stored only on this device.</p></section>
  <div class="stats">
    <div class="stat"><b>${s.items}</b><span>battery-hiding items kept out of the bin</span></div>
    <div class="stat"><b>${s.highRisk}</b><span>high fire-risk (rechargeable lithium)</span></div>
    <div class="stat"><b>${s.wh}</b><span>Wh of stored energy diverted (typical values)</span></div>
    <div class="stat"><b>${s.phoneCharges}</b><span>phone charges' worth of energy (~15 Wh each)</span></div>
  </div>
  <section class="card" style="margin-top:14px">
    <div style="display:flex;gap:8px;align-items:center"><h3 style="flex:1">Log</h3>
      ${s.items ? `<button class="btn small" data-act="share">Share</button><button class="btn small" data-act="reset">Clear</button>` : ''}</div>
    ${s.items ? `<ul class="log">${[...S.log].reverse().map((e) => `<li><span>${esc(nameOf(e.id))}</span><span class="muted">${flames(e.risk)} ${new Date(e.at).toLocaleDateString()}</span></li>`).join('')}</ul>`
      : `<p class="muted">Nothing yet. Check an item and tap "I'll keep it out of the bin".</p>`}
  </section>`;
}

// ---------- shell ----------
function render() {
  const app = document.getElementById('app')!;
  const n = S.log.length;
  const body = S.view === 'check' ? viewCheck() : S.view === 'photo' ? viewPhoto() : S.view === 'quiz' ? viewQuiz() : viewImpact();
  app.innerHTML = `<div class="wrap">
    <header class="top"><img src="/icon.svg" alt="" /><h1>Firebreak</h1><span class="sp"></span>
      <nav class="tabs" aria-label="Sections"><button class="${S.view !== 'impact' ? 'on' : ''}" data-act="view" data-v="check">Check</button><button class="${S.view === 'impact' ? 'on' : ''}" data-act="view" data-v="impact">Impact${n ? `<span class="count">${n}</span>` : ''}</button></nav></header>
    <main>${body}</main>
    <p class="foot">Firebreak · ${ITEMS.length} battery-hiding items · photo AI runs on your device · drop-offs © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · <a href="https://github.com/shineyrbl-byte/firebreak" target="_blank" rel="noopener">Source</a><br>General guidance, not a substitute for your council's rules. If a battery is smoking, move away and call emergency services.</p>
  </div>${S.toast ? `<div class="toast" role="status">${esc(S.toast)}</div>` : ''}`;
}

function toast(t: string) { S.toast = t; render(); setTimeout(() => { S.toast = ''; render(); }, 2200); }
function pick(id: string) { S.itemId = id; S.query = byId.get(id)?.name ?? S.query; S.view = 'check'; S.drop = { ...S.drop, points: null, error: '' }; render(); document.querySelector('.verdict')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

async function findDrops(route: Route, at: { lat: number; lon: number }) {
  S.drop.loading = true; S.drop.error = ''; S.drop.points = null; render();
  try { const r = await nearby(at.lat, at.lon, route); S.drop.points = r.points; S.drop.radiusKm = r.radiusKm; }
  catch (e) { S.drop.error = e instanceof Error ? e.message : String(e); }
  S.drop.loading = false; render();
}
const currentRoute = (): Route | null => (S.view === 'quiz' ? S.guess?.route ?? null : byId.get(S.itemId)?.route ?? null);

async function runPhoto(file: File) {
  if (S.photo.url) URL.revokeObjectURL(S.photo.url);
  S.photo = { ...S.photo, url: URL.createObjectURL(file), loading: true, top: null, error: '', status: '' };
  render();
  try {
    await loadVision();
    S.photo.status = 'Looking…'; render();
    const { top, ms } = await classify(S.photo.url);
    S.photo.top = top; S.photo.ms = ms;
  } catch (e) { S.photo.error = `The on-device model couldn't run here (${e instanceof Error ? e.message : e}).`; }
  S.photo.loading = false; render();
}
setVisionListeners((l, t) => { S.photo.progress = l; S.photo.total = t; if (S.view === 'photo') { const bar = document.querySelector<HTMLElement>('.bar i'); if (bar && t) bar.style.width = `${Math.min(100, (l / t) * 100)}%`; const m = bar?.parentElement?.nextElementSibling; if (m) m.textContent = `Downloading model ${l.toFixed(0)} / ${t.toFixed(0)} MB (one time)`; } },
  (s) => { S.photo.status = s; if (S.view === 'photo') render(); });

document.addEventListener('click', (ev) => {
  const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!el || el.tagName === 'INPUT' || el.tagName === 'FORM') return;
  const act = el.dataset.act;
  if (act === 'view') { S.view = el.dataset.v as View; if (S.view === 'check' && !S.itemId) S.query = ''; render(); window.scrollTo({ top: 0 }); }
  else if (act === 'quick') { S.query = el.dataset.q!; const h = search(S.query)[0]; if (h) pick(h.item.id); }
  else if (act === 'pick') pick(el.dataset.id!);
  else if (act === 'clear') { S.itemId = ''; S.query = ''; S.drop.points = null; render(); document.getElementById('q')?.focus(); }
  else if (act === 'divert') { const it = byId.get(el.dataset.id!)!; S.log.push(impact.entryFor(it)); impact.save(S.log); toast(`Logged: ${it.name}. Thank you, that's one less fire risk.`); }
  else if (act === 'divert-guess' && S.guess) { S.log.push({ id: 'unlisted', at: new Date().toISOString(), wh: S.guess.chem === 'li-ion' ? 5 : 1, risk: S.guess.risk, chem: String(S.guess.chem) }); impact.save(S.log); toast('Logged. Thank you!'); }
  else if (act === 'judge') { S.guess = guess(S.answers); render(); document.querySelector('.verdict')?.scrollIntoView({ behavior: 'smooth' }); }
  else if (act === 'locate') {
    const route = currentRoute(); if (!route) return;
    if (!navigator.geolocation) { S.drop.error = 'Location is not available in this browser. Type a town or postcode instead.'; render(); return; }
    S.drop.loading = true; render();
    navigator.geolocation.getCurrentPosition((p) => findDrops(route, { lat: p.coords.latitude, lon: p.coords.longitude }),
      () => { S.drop.loading = false; S.drop.error = 'Location permission was declined. Type a town or postcode instead.'; render(); }, { timeout: 10000, maximumAge: 600000 });
  }
  else if (act === 'share') {
    const text = `${impact.shareText(impact.stats(S.log))} ${location.origin}`;
    if (navigator.share) navigator.share({ text }).catch(() => {}); else navigator.clipboard?.writeText(text).then(() => toast('Copied to clipboard'));
  }
  else if (act === 'reset') { S.log = []; impact.save(S.log); render(); }
});

document.addEventListener('submit', async (ev) => {
  const f = ev.target as HTMLFormElement;
  if (f.dataset.act !== 'where') return;
  ev.preventDefault();
  const route = currentRoute(); if (!route) return;
  const place = String(new FormData(f).get('place') ?? '').trim(); if (!place) return;
  S.drop.where = place; S.drop.loading = true; S.drop.error = ''; render();
  const g = await geocode(place).catch(() => null);
  if (!g) { S.drop.loading = false; S.drop.error = `Couldn't find "${place}". Try a town name or a full postcode.`; render(); return; }
  findDrops(route, g);
});

document.addEventListener('input', (ev) => {
  const el = ev.target as HTMLInputElement;
  if (el.id === 'q') { S.query = el.value; S.itemId = ''; const h = document.getElementById('hits'); if (h) h.innerHTML = hitsHtml(); document.querySelector('.verdict')?.remove(); document.querySelector('.drop')?.remove(); }
});

document.addEventListener('change', (ev) => {
  const el = ev.target as HTMLInputElement;
  if (el.dataset.act === 'ans') { S.answers[el.dataset.k as keyof Answers] = el.checked; S.guess = null; }
  if (el.dataset.act === 'file' && el.files?.[0]) runPhoto(el.files[0]);
});

document.addEventListener('keydown', (ev) => {
  const el = ev.target as HTMLElement;
  if (el.id === 'q' && ev.key === 'Enter') { const h = search(S.query)[0]; if (h) pick(h.item.id); }
});

render();
