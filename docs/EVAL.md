# Photo identification: evaluation log

Same model (`Xenova/clip-vit-base-patch32`, q8), prompts and ranking code as the app, run in Node by `eval/run.mjs`.

**Data:** Creative Commons / public-domain photos from Wikimedia Commons (`eval/fetch.mjs`; sources, authors and licences in `eval/manifest.json`; images are not redistributed in the repo).
A human reviewed every photo on a contact sheet. Off-topic or ambiguous photos were excluded, and wrong labels corrected. Every decision, with its reason, is in `eval/review.json`.

**Metrics**
- **Top-1 / Top-3:** the right item (or one with identical advice, e.g. disposable vs pod vape) ranked first / in the three suggestions the app shows. The user always confirms, so top-3 is what matters most in practice.
- **Battery flag:** top-1 guess agrees on battery vs no battery.
- **Dangerous misses:** a high-risk (rechargeable lithium) item whose top-1 guess is low or no risk.

## v0: baseline (dev set, 66 photos, 28 classes)

| Top-1 | Top-3 | Battery flag | Dangerous misses |
|---|---|---|---|
| 62.1% | 86.4% | 98.5% | 6 / 34 |

Main confusions:
- Loose batteries mixed up with each other (AA ↔ 9V ↔ coin)
- Vape mods read as thermometers or glucose sensors
- Neckband earphones read as hearing aids
- An electric toothbrush read as a vape

## v1: prompt ensembling + descriptive prompts

**Changes:**
1. Each prompt is encoded with three templates ("a photo of…", "a close-up photo of…", "a product photo of…") and the embeddings are averaged (standard CLIP prompt ensembling).
2. More descriptive prompts for the confused groups:
   - shape cues for AA / 9V / coin cells
   - "a vape mod with a tank and a small display"
   - "neckband bluetooth earphones"
   - narrower prompts for thermometers, glucose sensors and hearing aids, so they stop grabbing other items

| Set | Photos | Top-1 | Top-3 | Battery flag | Dangerous misses |
|---|---|---|---|---|---|
| Dev (tuned on) | 66 | 62.1% → **84.8%** | 86.4% → **97.0%** | 98.5% | 6 → **1** / 34 |
| **Held-out** (new photos, different search terms, never used for tuning) | 47 | **89.4%** | **93.6%** | **95.7%** | **0 / 21** |

- **Held-out set:** fetched after tuning with `HELDOUT=1 node eval/fetch.mjs` (different queries; no dev photo reused), then reviewed with the same rules (`eval/review.json`, `h-` files).
- **Errors go the safe way:** both battery-flag errors on the held-out set were corded hair dryers flagged as *possibly* containing a battery. No battery item was called battery-free.
- **Remaining confusions:** among items that give the same advice (power bank ↔ electric lighter, smartwatch ↔ camera), and small no-battery appliances (hair dryer) read as battery gadgets.
- **The app never acts on the model alone:** it shows the top 3 and the user taps the right one, or falls back to search or the tell-tale questions.
- **Speed:** ~36 ms per photo in Node (CPU) once loaded. In the browser it depends on the device.
