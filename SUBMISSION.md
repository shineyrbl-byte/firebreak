# Devpost submission: Arbiter Hacks V1, **Theme Track: Rethinking Waste**

> Deadline: **21 Dec 2026, 10:30 AM IST**. Register for the **Theme** track (one track only). Solo is allowed (team of 1 to 4).

**Project name:** Firebreak

**Tagline:** Find the hidden battery before it reaches the bin lorry. Check vapes, singing cards, earbuds and more by name, photo or tell-tale signs; get the fire risk, prep steps and nearest drop-off.

**Links**
- Try it (free, no account): https://firebreak-one.vercel.app
- Code (public): https://github.com/shineyrbl-byte/firebreak
- Video: https://youtu.be/_kz3jwuPfrY (public, 2:09)

**Image gallery (from ~/Downloads, in order):** firebreak-1-cover, 2-problem, 3-verdict, 4-dropoffs, 5-hazard, 6-photo, 7-telltale, 8-impact, 9-eval, 10-how-built
**Thumbnail:** ~/Downloads/firebreak-thumbnail.png

**Built with:** typescript, vite, transformers.js, onnx-runtime, clip, web-workers, openstreetmap, overpass-api, nominatim, vercel

---

## Theme Track paragraph (required)

**The waste problem:** batteries hidden inside everyday products (disposable vapes, singing greeting cards, light-up trainers, earbuds, electric toothbrushes) are thrown into household waste and recycling. Compaction crushes them, and they ignite in bin lorries, sorting plants and landfill. The UK records over 1,200 such fires a year (Material Focus / National Fire Chiefs Council). The US EPA found 245 at 64 facilities in 2013–2020 and calls that substantially underreported. People don't do this on purpose: they don't know the item has a battery, or where else it should go.

**How we'd measure whether Firebreak works:**
1. **In the app:** items diverted, high-risk lithium items diverted, and stored energy diverted (Wh), logged when a user commits to a drop-off.
2. **In a pilot area:**
   - battery and small-electricals drop-off volumes before and after rollout;
   - the council's bin-lorry and facility fire reports, compared with a similar area;
   - a follow-up "did you drop it off?" prompt to turn intent into a measured diversion rate.
3. **Model safety:** held-out photo accuracy and "dangerous misses" (a high-risk lithium item identified as low risk). Currently 0 of 21.

---

## About the project (paste into "Story")

## Inspiration
Most "is this recyclable?" apps miss the item that actually starts fires.
- Lithium batteries hide inside things nobody thinks of as electronics: a birthday card that sings, a pair of kids' trainers that flash, a disposable vape.
- Crushed in a bin lorry, they short-circuit and burn. Recycling plants have had to shut down after fires like this.
- The UK still throws away about 6 million vapes a week.

We wanted something you can use in the ten seconds before you drop something in the bin.

## What it does
**Firebreak tells you whether something you're about to throw away hides a battery, how risky it is, how to prepare it, and where to take it.**

1. **Identify it, three ways:**
   - **Search** by name. It tolerates typos and brands ("elf bar", "AirPods", "powerbnak").
   - **Photo:** an AI model running *on your phone* suggests the top 3 matches and **you confirm**. The photo never leaves the device.
   - **Tell-tale questions** for anything not on the list: does it charge? Is it wireless? Does it light up, make sound, or only work plugged in?
2. **Verdict:**
   - hidden-battery likelihood, chemistry (lithium-ion, lithium coin, alkaline…), fire risk (0–3), typical stored energy;
   - **the one thing most people get wrong** about this item ("Tear out the sound module; the card itself can go in paper recycling").
3. **Prep steps, each with its reason:**
   - tape terminals;
   - don't dig out sealed cells;
   - keep coin cells away from children;
   - wipe phones;
   - a swollen battery goes outside in sand, then call the recycling centre.
4. **Where it goes:** the nearest drop-off points from live **OpenStreetMap**, filtered by what the item needs. A battery box is fine for a coin cell; an e-bike pack only goes to a recycling centre.
5. **Impact log:** items diverted, high-risk lithium caught, Wh of stored energy kept out of the bin. Shareable.

It covers **57 battery-hiding items**, each with chemistry, typical Wh, risk, disposal route and the common mistake, in one readable file.

## How we built it
- **Vite + TypeScript**, no backend, deployed on Vercel. No keys, no accounts, no tracking.
- **On-device AI:** CLIP ViT-B/32 (8-bit) via transformers.js in a **Web Worker**.
  - We precompute the text embeddings for all 101 label prompts at build time (with CLIP prompt ensembling over 3 templates) and ship them as a 206 KB file, hash-checked against the prompts.
  - So the phone downloads only the 89 MB vision model, once, instead of 154 MB.
- **Drop-offs:** the Overpass API over OpenStreetMap, filtered by recycling tags (batteries / small appliances / recycling centres) and the item's route.
  - Free public Overpass servers are often busy, so it tries several mirrors, remembers the one that answered, and widens 10 → 25 km.
  - Place search uses Nominatim.
- **Explainable rules** for verdicts, prep steps and the tell-tale questionnaire, so every answer says *why*.
- **21 unit tests:**
  - knowledge-base consistency rules (e.g. "high risk = rechargeable lithium", "big packs never go kerbside")
  - search, advice and tell-tale rules
  - Overpass parsing and mirror fallback
  - ranking and ensembling, impact maths
  - a check that the shipped embeddings match the prompts

## Measuring the photo model (Technical Execution)
We didn't want to guess at accuracy, so we built an evaluation harness (`eval/`) that runs the same model, prompts and code as the app.
- **Data:** Creative Commons photos from Wikimedia Commons, with every author and licence recorded. Each photo was reviewed by eye on a contact sheet; off-topic ones were excluded and wrong labels corrected, with the reason logged.
- **v0 baseline (66 photos, 28 item types):** top-1 62%, top-3 86%, **6 dangerous misses** (high-risk lithium items taken for low-risk ones, e.g. earphones read as hearing aids).
- **v1:** prompt ensembling plus descriptive prompts for the confused groups (shape cues for AA vs 9V vs coin cells; vape mods vs thermometers).
- **Held-out test:** 47 *new* photos, from different search terms, never used for tuning. **Top-1 89%, top-3 94%, battery / no-battery 96%, dangerous misses 0 of 21.** Both battery-flag errors went the safe way (corded hair dryers flagged as "maybe a battery").

## Challenges we ran into
- **First photo took ~25 s** while the browser encoded 300 prompt variations. Precomputing the label embeddings at build time fixed it and cut the download by 65 MB.
- **Busy OpenStreetMap servers:** the main Overpass instance returned 406/502 or timed out during testing. Mirror fallback with a "remember what worked" rule made Manchester lookups go from ~25 s to a few seconds.
- **Look-alike items:** a 9V battery, an AA and a coin cell look similar to a general vision model. Ensembled, shape-describing prompts fixed most of it, and the app always asks the user to confirm.
- **Keeping it honest:** we report held-out numbers, separately from the photos we tuned on.

## Accomplishments that we're proud of
- **Zero dangerous misses** on held-out photos, and a model that runs entirely on the phone.
- A **feasible** design: a static site, no servers, no keys, free map data. A council could put a QR code on every bin store tomorrow.
- Every verdict and step is explained, so people learn *why*, not just *what*.

## What we learned
- With a general vision model, prompt design and evaluation discipline matter more than model size.
- "Don't bin it" isn't enough. People need the *where* (a drop-off 2.7 km away) and the *how* (tape the terminals) at the same moment.
- Free community services (Overpass) need fallbacks to be dependable.

## What's next for Firebreak
- **Council mode:** printable QR posters for bin stores, plus local rules (which council takes which item kerbside).
- **A pilot with a council or a vape retailer,** to measure drop-off volumes and fire incidents.
- More regions (EU WEEE take-back, US Call2Recycle) and languages.
- Fine-tuning on a small labelled set for the hardest photos (musical cards, light-up trainers); the eval harness is ready.

---

## Demo video (2:08): scenes
| Time | Scene |
|---|---|
| 0:00 | Title |
| 0:07 | The problem: 1,200+ UK battery fires a year, 6.3 M vapes binned weekly, EPA 245 fires |
| 0:25 | Search "singing birthday card" → verdict, the common mistake, prep steps with reasons |
| 0:43 | Drop-offs in Manchester from live OpenStreetMap |
| 0:54 | "Swollen battery" → hazardous instructions |
| 1:06 | Photo → on-device AI suggests "Disposable vape 61%" → user confirms → verdict |
| 1:20 | Tell-tale questions → "very likely lithium-ion", with the reason |
| 1:31 | Impact log |
| 1:39 | Evaluation card: 89% / 94% / 0 of 21 on held-out photos |
| 1:50 | How it's built + pilot metrics |
| 2:03 | Outro: links |

Files: `~/Downloads/firebreak-demo.mp4` (8.9 MB, captions burned in) + `firebreak-demo.srt`.

## YouTube
**Title (≤100):** Firebreak: find the hidden battery before it reaches the bin lorry | Arbiter Hacks V1

**Description:**
```
Firebreak tells you whether something you're about to throw away hides a battery, how risky it is, how to prepare it, and where to drop it off.

- Search by name, snap a photo (on-device AI, you confirm), or answer tell-tale questions
- Fire risk, battery type, the common mistake, and prep steps with reasons
- Nearest drop-off points from live OpenStreetMap
- Impact log: items diverted, high-risk lithium caught, stored energy kept out of the bin
- Photo ID measured on held-out photos: 89% top-1, 94% top-3, 0 of 21 high-risk batteries called low-risk

Hidden lithium batteries cause over 1,200 fires a year in UK bin lorries and waste sites.

Try it: https://firebreak-one.vercel.app
Code: https://github.com/shineyrbl-byte/firebreak

0:00 Intro
0:07 The problem
0:25 Search and verdict
0:43 Drop-off points
0:54 Damaged batteries
1:06 Photo identification
1:20 Tell-tale questions
1:31 Impact log
1:39 Evaluation
1:50 How it's built

Arbiter Hacks V1, Theme Track: Rethinking Waste.
```
