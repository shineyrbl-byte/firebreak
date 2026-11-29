# 🔥 Firebreak

**Find the hidden battery before it reaches the bin lorry.**

Lithium batteries hide inside everyday things: disposable vapes, singing birthday cards, light-up trainers, earbuds,
electric toothbrushes, kids' toys. Thrown in the bin, they get crushed in the lorry or at the recycling plant, and catch fire.

- The US EPA identified **245 fires at 64 waste facilities (2013–2020)** caused or likely caused by lithium batteries, and says the real number is substantially underreported ([EPA 530-R-21-002](https://www.epa.gov/system/files/documents/2021-08/lithium-ion-battery-report-update-7.01_508.pdf)).
- In the UK, battery fires in bin lorries and waste sites run at **over 1,200 a year** (Material Focus / National Fire Chiefs Council).
- The UK still bins about **6.3 million vapes and pods every week** (Material Focus).

Firebreak tells you in seconds whether something you're about to throw away hides a battery, how risky it is, how to prepare it, and where the nearest drop-off point is.

> ✅ **Submitted** to **Arbiter Hacks V1**, Theme Track: **Rethinking Waste**, on 29 Nov 2026 (deadline 21 Dec 2026).
>
> Submission includes: public repo · [demo video (2:09)](https://youtu.be/_kz3jwuPfrY) · written description ([SUBMISSION.md](SUBMISSION.md)) · Theme-track paragraph (below).

**▶ Live:** https://firebreak-one.vercel.app · **🎬 Video:** https://youtu.be/_kz3jwuPfrY

## The waste problem we target, and how we'd measure it (Theme Track)

**Problem.** Batteries hidden inside everyday products end up in household waste and recycling, where compaction crushes them and starts fires in bin lorries, sorting facilities and landfill. These fires destroy equipment, injure workers and shut down recycling capacity. The UK alone sees over 1,200 a year. People don't bin them on purpose: they don't know a singing card, a vape or a pair of light-up trainers holds a lithium cell, or they don't know where else it should go.

Firebreak targets that knowledge gap at the moment of disposal: identify the item, explain the battery and the risk, give the prep steps, and point to the nearest drop-off.

**Measurement:**
1. **In the app** (built in): items diverted per user, high-risk lithium items diverted, and stored energy diverted (Wh), logged when the user commits to a drop-off.
2. **In a pilot:**
   - drop-off point collection volumes before and after promotion in a pilot area;
   - a council's bin-lorry and facility fire incident counts against a comparison area;
   - follow-up "did you drop it off?" prompts to estimate the conversion from intent to action.
3. **Model quality:** held-out photo accuracy and "dangerous misses" (a high-risk lithium item identified as low risk), tracked in [docs/EVAL.md](docs/EVAL.md).

## How it works

| Step | What happens |
|---|---|
| **Identify** | Search by name (typo- and brand-tolerant: "elf bar", "AirPods", "powerbnak"). Or **snap a photo**: an on-device CLIP model suggests the top 3 and **you confirm**. Or answer **tell-tale questions** (charges? wireless? lights up? makes sound? mains-only?). |
| **Verdict** | Hidden-battery likelihood, chemistry (Li-ion, lithium coin, alkaline…), fire risk 0–3, typical stored energy, and the one thing most people get wrong about this item. |
| **Prep steps** | Rule-generated, each with its reason: tape terminals, don't dig out sealed cells, keep coin cells from children, wipe phones, isolate swollen packs in sand. |
| **Where it goes** | Nearest battery / small-electricals / recycling-centre points from **OpenStreetMap** (Overpass), filtered by what the item needs (an e-bike pack only goes to recycling centres). |
| **Impact** | Your log: items diverted, high-risk lithium caught, Wh kept out of the waste stream. Shareable. |

**Coverage:** 57 battery-hiding items, from vapes, cards and toys to earbuds, power banks, e-bikes and loose cells, each with chemistry, typical Wh, risk, route and photo prompts. All in [`src/kb.ts`](src/kb.ts), readable and easy to correct.

## Photo identification: measured, not assumed

Firebreak uses the same model, prompts and code in the app and in the evaluation harness ([`eval/`](eval)). Photos are Creative Commons images from Wikimedia Commons, reviewed by a human.

| Set | Photos | Top-1 | Top-3 | Battery flag | Dangerous misses |
|---|---|---|---|---|---|
| Dev, v0 baseline | 66 | 62.1% | 86.4% | 98.5% | 6 / 34 |
| Dev, v1 (tuned on) | 66 | 84.8% | 97.0% | 98.5% | 1 / 34 |
| **Held-out, v1** (new photos, never used for tuning) | **47** | **89.4%** | **93.6%** | **95.7%** | **0 / 21** |

- **Battery-flag errors went the safe way:** on the held-out set, both were corded hair dryers flagged as *possibly* containing a battery.
- **The model never acts alone:** the user picks from the top 3, or falls back to search or the questions.
- **What changed v0 → v1:** CLIP prompt ensembling plus more descriptive prompts. Details in [docs/EVAL.md](docs/EVAL.md).

## How it's built

- **Vite + TypeScript**, no backend. Deployable as a static site; works offline once loaded (except drop-off lookup).
- **On-device AI:** `@huggingface/transformers` runs CLIP ViT-B/32 (q8) in a **Web Worker**.
  - Text embeddings for all 101 label prompts (× 3 templates) are **precomputed at build time** and shipped as a 206 KB file, hash-checked against the prompts.
  - So the browser downloads only the 89 MB vision model, once, instead of 154 MB.
  - Photos never leave the device.
- **Drop-offs:** OpenStreetMap via Overpass. It tries several free mirrors, remembers the one that answered, and widens 10 → 25 km. Place search uses Nominatim. No keys.
- **Tests:** 21 unit tests: knowledge-base consistency rules, search, advice and tell-tale rules, Overpass parsing and fallbacks, ranking and ensembling, impact maths, and a check that the shipped embeddings match the prompts.

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests
npm run build        # type-check + production build

# photo evaluation (downloads CC images + the model, ~150 MB, into git-ignored folders)
node eval/fetch.mjs && HELDOUT=1 node eval/fetch.mjs
node --experimental-strip-types eval/run.mjs                                            # dev set
MANIFEST=eval/heldout.json OUT=eval/results-heldout.json node --experimental-strip-types eval/run.mjs

# after editing prompts in src/kb.ts
node --experimental-strip-types scripts/embed-labels.mjs
```

## What we'd do next

- **Council mode:** a printable QR poster for bin stores and a local-rules overlay (which council takes which item kerbside).
- **Pilot with a council or a vape retailer** to measure drop-off volumes and fire incidents (see measurement above).
- **More languages and regions:** EU WEEE take-back rules, US Call2Recycle locations.
- **Better photos for the hardest items** (musical cards, light-up trainers) by fine-tuning on a small labelled set; the eval harness is ready for it.

## Limitations

- **Typical values only:** Wh figures are typical, not exact. Some items vary (e.g. older toothbrushes use NiMH).
- **OpenStreetMap coverage varies by area.** If nothing is mapped nearby, the app falls back to "your council's recycling centre / supermarket battery box".
- **General guidance,** not a substitute for local rules. A smoking battery is an emergency: move away and call emergency services.

MIT licence. Photo evaluation images © their authors (CC licences listed in `eval/manifest.json`); not redistributed here.
