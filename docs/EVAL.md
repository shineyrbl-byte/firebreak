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
