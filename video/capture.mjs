// Records a complete live run of Firebreak (real on-device model, real OpenStreetMap) with scene marks.
// The model is warmed once before recording so the one-time 89 MB download is not in the video.
import { chromium } from "/Users/avishasrivastava/moss-and-moon/node_modules/playwright/index.mjs";
import { writeFileSync, mkdirSync, rmSync } from "node:fs";
const U = process.env.URL || "https://firebreak-one.vercel.app/";
const PROFILE = process.env.PROFILE || "/private/tmp/claude-501/-Users-avishasrivastava/c0de524c-ff45-46ca-8a46-fbf3453a07c4/scratchpad/fb-profile";
const IMG = (f) => `/Users/avishasrivastava/firebreak/eval/images/${f}`;
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1180, height: 700 }, deviceScaleFactor: 1.6, colorScheme: "light" });
const p = await ctx.newPage();
for (const old of ctx.pages()) if (old !== p) await old.close().catch(() => {});
const W = (ms) => p.waitForTimeout(ms);
// Recording runs against a local dev server started with VITE_MODEL_HOST, so the 89 MB model loads from disk.
// Overpass mirrors time out from the recording browser on this network: pass the page's live OSM queries through Node
// to the mirror that answers from here. Real, live data; only the network path differs.
await ctx.route(/overpass|maps\.mail\.ru\/osm/, async (route) => {
  try {
    const r = await fetch("https://maps.mail.ru/osm/tools/overpass/api/interpreter", { method: "POST", body: route.request().postData(), headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(60000) });
    return route.fulfill({ status: r.status, body: await r.text(), headers: { "content-type": "application/json", "access-control-allow-origin": "*" } });
  } catch { return route.abort(); }
});

// warm-up (not recorded): load the model once
await p.goto(U, { waitUntil: "domcontentloaded", timeout: 60000 }); await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: "domcontentloaded", timeout: 60000 }); await W(500);
await p.click('[data-act="view"][data-v="photo"]');
await p.setInputFiles('input[type=file]', IMG('earbuds-1.jpg'));
await p.waitForSelector('.cand', { timeout: 900000 });
await p.goto(U, { waitUntil: "domcontentloaded", timeout: 60000 }); await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: "domcontentloaded", timeout: 60000 }); await W(1200);

rmSync("video/raw", { recursive: true, force: true }); mkdirSync("video/raw", { recursive: true });
const cdp = await ctx.newCDPSession(p);
const frames = [];
cdp.on("Page.screencastFrame", async (f) => {
  const name = `video/raw/f${String(frames.length).padStart(5, "0")}.jpg`;
  writeFileSync(name, Buffer.from(f.data, "base64")); frames.push({ name, t: f.metadata.timestamp });
  await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: 1920, maxHeight: 1140, everyNthFrame: 1 });
const t0 = Date.now(), marks = {};
const mark = (k) => { marks[k] = (Date.now() - t0) / 1000; console.log(k, marks[k]); };
const scroll = async (sel, block = "start") => { await p.evaluate(([s, b]) => document.querySelector(s)?.scrollIntoView({ behavior: "smooth", block: b }), [sel, block]); await W(1000); };
const top = async () => { await p.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" })); await W(800); };

await W(1500); mark("home"); await W(2500);
// Scene: search a singing card
mark("search");
await p.click("#q"); await p.keyboard.type("singing birthday card", { delay: 55 }); await W(1500);
await p.keyboard.press("Enter"); await W(1500);
await scroll(".verdict", "start"); await W(3500);
await scroll(".steps", "center"); await W(3500);
// Scene: drop-offs
mark("drop");
await scroll(".drop", "center");
await p.click('.drop input[name=place]'); await p.keyboard.type("Manchester", { delay: 60 }); await p.keyboard.press("Enter");
await p.waitForSelector(".pts, .drop .note", { timeout: 60000 }); await W(800);
await scroll(".drop", "start"); await W(4000);
await p.click('[data-act="divert"]').catch(() => {}); await W(500);
// Scene: big / damaged batteries
mark("hazard");
await top();
await p.click('[data-act="clear"]'); await W(600);
await p.click("#q"); await p.keyboard.type("swollen battery", { delay: 55 }); await W(1200);
await p.keyboard.press("Enter"); await W(1200);
await scroll(".verdict", "start"); await W(5000);
// Scene: photo
mark("photo");
await top();
await p.click('[data-act="view"][data-v="photo"]'); await W(1500);
await p.setInputFiles('input[type=file]', IMG('h-vape-disposable-2.jpg'));
await p.waitForSelector(".cand", { timeout: 60000 }); await W(800);
await scroll(".cands", "center"); await W(3500);
await p.click(".cand"); await W(1200);
await scroll(".verdict", "start"); await W(4500);
await p.click('[data-act="divert"]'); await W(1500);
// Scene: unknown item -> tell-tales
mark("quiz");
await top();
await p.click('[data-act="clear"]'); await W(600);
await W(800);
await p.click('.actions [data-act="view"][data-v="quiz"]'); await W(1500);
await p.click('[data-k="charges"]'); await W(700);
await p.click('[data-k="lights"]'); await W(900);
await p.click('[data-act="judge"]'); await W(1200);
await scroll(".verdict", "start"); await W(4500);
await p.click('[data-act="divert-guess"]'); await W(1500);
// Scene: impact
mark("impact");
await top();
await p.click('[data-act="view"][data-v="impact"]'); await W(4500);
await scroll(".log", "center"); await W(2500);
mark("end");
await cdp.send("Page.stopScreencast");
marks.t0 = t0 / 1000;
const state = {
  photoTop: await p.evaluate(() => 0),
};
writeFileSync("video/raw/frames.json", JSON.stringify(frames));
writeFileSync("video/marks.json", JSON.stringify(marks, null, 1));
await ctx.close(); await browser.close();
