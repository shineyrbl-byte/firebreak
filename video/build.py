"""Assemble the Firebreak demo: live recording (on-device model, real OpenStreetMap) + title/problem/eval/build/outro cards +
voiceover (macOS `say`) + burned-in captions + .srt -> video/firebreak-demo.mp4 (1920x1080).
Run from the repo root after `node video/capture.mjs` and generating vo*.aiff from video/lines.txt."""
import json
import os
import re
import subprocess

from PIL import Image, ImageDraw, ImageFont

W, H = 1920, 1080
VX, VY, VW, VH = 233, 14, 1454, 864
GAP = 0.6
SUP = "/System/Library/Fonts/Supplemental/"
FB, F, SERIF, SERIF_B, SERIF_I = SUP + "Arial Bold.ttf", SUP + "Arial Unicode.ttf", SUP + "Georgia.ttf", SUP + "Georgia Bold.ttf", SUP + "Georgia Italic.ttf"
font = lambda p, s: ImageFont.truetype(p, s)
dur = lambda f: float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]))
run = lambda args: subprocess.run(args, check=True, capture_output=True)

NAVY, NAVY2, PAPER, HL, INK2, GREEN, RED = (27, 20, 16), (52, 32, 22), "#f4ede4", "#ffb02e", "#d8c9bb", "#5fc58c", "#ff7a62"
EMBER = "#ff6a2b"

lines = [l.strip() for l in open("video/lines.txt") if l.strip()]
marks = json.load(open("video/marks.json"))
frames = json.load(open("video/raw/frames.json"))
vo = [dur(f"video/vo{i + 1:02}.aiff") for i in range(len(lines))]
scene = [d + GAP for d in vo]
os.makedirs("video/seg", exist_ok=True)
os.makedirs("video/panels", exist_ok=True)


def bg(d):
    for y in range(H):
        k = y / H
        d.line([(0, y), (W, y)], fill=tuple(int(NAVY[i] + (NAVY2[i] - NAVY[i]) * k) for i in range(3)))


def wrap(d, text, f, maxw):
    out, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if d.textlength(t, font=f) <= maxw:
            cur = t
        else:
            out.append(cur)
            cur = w
    out.append(cur)
    return out


def center(d, txt, f, y, col):
    d.text(((W - d.textlength(txt, font=f)) / 2, y), txt, font=f, fill=col)


def caption_text(line):
    return (line.replace("twelve hundred", "1,200").replace("six million", "6 million").replace("Eighty-nine percent", "89%")
            .replace("ninety-four percent", "94%"))


def chunks(line):
    parts = [p.strip() for p in re.split(r"(?<=[.!?:])\s+", caption_text(line)) if p.strip()]
    merged = []
    for p in parts:
        if merged and len(merged[-1]) + len(p) < 100:
            merged[-1] += " " + p
        else:
            merged.append(p)
    return merged


def caption_band(d, title, text):
    d.text((40, 906), title.upper(), font=font(FB, 26), fill=HL)
    fc = font(F, 42)
    for i, l in enumerate(wrap(d, text, fc, W - 80)[:3]):
        d.text((40, 948 + i * 54), l, font=fc, fill="#ffffff")


def caption_panel(path, title, text):
    c = Image.new("RGB", (W, H)); d = ImageDraw.Draw(c); bg(d)
    d.rounded_rectangle([VX - 6, VY - 6, VX + VW + 6, VY + VH + 6], radius=18, fill="#000000", outline="#5a3a26", width=3)
    caption_band(d, title, text)
    c.save(path)


def logo(d, cx, cy, s):
    """The Firebreak mark: a flame over a charge bar."""
    k = s / 64
    d.rounded_rectangle([cx - 32 * k, cy - 32 * k, cx + 32 * k, cy + 32 * k], radius=14 * k, fill="#120c09")
    flame = [(0, -24), (6, -12), (13, -4), (13, 3), (9, 11), (0, 15), (-9, 11), (-13, 3), (-11, -6), (-6, -1), (-5, -10), (-2, -16)]
    d.polygon([(cx + x * k, cy + y * k) for x, y in flame], fill=EMBER)
    inner = [(0, -2), (4, 4), (5, 8), (0, 12), (-5, 8), (-4, 3)]
    d.polygon([(cx + x * k, cy + y * k) for x, y in inner], fill="#ffd166")
    d.rounded_rectangle([cx - 22 * k, cy + 17 * k, cx + 22 * k, cy + 23 * k], radius=3 * k, fill=PAPER)
    d.rounded_rectangle([cx - 22 * k, cy + 17 * k, cx - 10 * k, cy + 23 * k], radius=3 * k, fill="#2ec27e")


def card_title(path, size=(W, H)):
    c = Image.new("RGB", (W, H)); d = ImageDraw.Draw(c); bg(d)
    logo(d, W / 2, 300, 170)
    center(d, "Firebreak", font(FB, 140), 420, "#ffffff")
    center(d, "find the hidden battery before it reaches the bin lorry", font(SERIF_I, 52), 600, PAPER)
    center(d, "Vapes, singing cards, earbuds, light-up trainers: check it before you bin it.", font(F, 36), 720, INK2)
    center(d, "Arbiter Hacks V1 · Theme Track: Rethinking Waste", font(F, 30), 930, HL)
    if size != (W, H):
        c = c.resize(size, Image.LANCZOS)
    c.save(path)


def card_problem(path, caption):
    c = Image.new("RGB", (W, H)); d = ImageDraw.Draw(c); bg(d)
    d.text((140, 80), "Hidden batteries start fires in the waste system", font=font(FB, 58), fill="#ffffff")
    rows = [("1,200+", "battery fires a year in UK bin lorries and waste sites", "Material Focus / National Fire Chiefs Council"),
            ("6.3 million", "vapes and pods thrown away every week in the UK", "Material Focus"),
            ("245", "fires at 64 US waste facilities (2013–2020), and \u201csubstantially underreported\u201d", "US EPA, 2021")]
    y = 230
    for big, what, src in rows:
        d.rounded_rectangle([140, y, W - 140, y + 180], radius=18, fill="#120c09", outline="#5a3a26", width=3)
        d.text((180, y + 40), big, font=font(FB, 76), fill=EMBER)
        d.text((640, y + 46), what, font=font(F, 36), fill=PAPER)
        d.text((640, y + 104), src, font=font(F, 26), fill=INK2)
        y += 205
    caption_band(d, "The problem", caption)
    c.save(path)


def card_eval(path, caption):
    c = Image.new("RGB", (W, H)); d = ImageDraw.Draw(c); bg(d)
    d.text((140, 70), "Photo ID, measured on photos it never saw", font=font(FB, 56), fill="#ffffff")
    d.text((140, 150), "47 held-out Creative Commons photos · 28 item types · human-reviewed labels", font=font(F, 32), fill=INK2)
    stats = [("89%", "right first time"), ("94%", "right item in the top 3 shown"), ("0 / 21", "high-risk batteries called low-risk"), ("96%", "battery / no-battery correct")]
    for i, (big, lbl) in enumerate(stats):
        x, y = 140 + (i % 2) * 830, 240 + (i // 2) * 290
        d.rounded_rectangle([x, y, x + 790, y + 250], radius=22, fill="#120c09", outline="#5a3a26", width=3)
        d.text((x + 40, y + 40), big, font=font(FB, 110), fill=EMBER if i != 2 else GREEN)
        d.text((x + 44, y + 180), lbl, font=font(F, 34), fill=PAPER)
    caption_band(d, "Evaluation", caption)
    c.save(path)


def card_build(path, caption):
    c = Image.new("RGB", (W, H)); d = ImageDraw.Draw(c); bg(d)
    d.text((140, 70), "Built to ship, and to be measured", font=font(FB, 62), fill="#ffffff")
    rows = [("On-device AI", "CLIP in a Web Worker; your photo never leaves the phone; you confirm the match"),
            ("No backend", "static site, no keys, no accounts; label embeddings precomputed (89 MB, once)"),
            ("Knowledge base", "57 battery-hiding items: chemistry, typical Wh, fire risk, route, the common mistake"),
            ("Drop-offs", "live OpenStreetMap (Overpass) with mirror fallback, filtered by what the item needs"),
            ("Impact log", "items diverted · high-risk lithium caught · stored Wh kept out of the bin"),
            ("Pilot metrics", "drop-off volumes + council bin-lorry fire reports vs a comparison area")]
    y = 190
    for a, b in rows:
        d.text((150, y), a, font=font(FB, 36), fill=HL)
        d.text((560, y + 2), b, font=font(F, 31), fill="#f1e6da")
        y += 104
    caption_band(d, "How it's built", caption)
    c.save(path)


def card_outro(path):
    c = Image.new("RGB", (W, H)); d = ImageDraw.Draw(c); bg(d)
    logo(d, W / 2, 230, 120)
    center(d, "Firebreak", font(FB, 110), 330, "#ffffff")
    center(d, "firebreak-one.vercel.app", font(F, 52), 500, HL)
    center(d, "github.com/shineyrbl-byte/firebreak", font(F, 38), 585, PAPER)
    center(d, "On-device AI · no backend · OpenStreetMap drop-offs", font(F, 32), 740, INK2)
    center(d, "Check it before you bin it.", font(SERIF_I, 44), 820, PAPER)
    c.save(path)


def still_mp4(png, seconds, out):
    run(["ffmpeg", "-y", "-loop", "1", "-t", f"{seconds:.3f}", "-i", png, "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-crf", "18", out])


def rec_mp4(a, b, seconds, out):
    """Frames from recording time a..b, sped up to fit `seconds` if longer, last frame held if shorter."""
    t0 = marks["t0"]
    keep = [f for f in frames if a <= f["t"] - t0 <= b]
    before = [f for f in frames if f["t"] - t0 < a]
    if before:
        keep = [dict(before[-1], t=t0 + a)] + keep
    lst = "video/seg/list.txt"
    with open(lst, "w") as fh:
        for i, f in enumerate(keep):
            nxt = keep[i + 1]["t"] if i + 1 < len(keep) else t0 + b
            fh.write(f"file '../raw/{os.path.basename(f['name'])}'\nduration {max(0.001, nxt - f['t']):.4f}\n")
        fh.write(f"file '../raw/{os.path.basename(keep[-1]['name'])}'\n")
    speed = max(1.0, (b - a) / seconds)
    run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-vf",
         f"setpts=PTS/{speed:.4f},fps=30,scale={VW}:{VH},tpad=stop_mode=clone:stop_duration={seconds:.3f},format=yuv420p",
         "-t", f"{seconds:.3f}", "-c:v", "libx264", "-crf", "18", out])
    return speed


def rec_scene(i, title, a, b):
    seconds = scene[i]
    speed = rec_mp4(a, b, seconds, f"video/seg/rec{i}.mp4")
    if speed > 1.3:
        title += f" · {speed:.1f}× speed"
    parts = chunks(lines[i]); total = sum(len(p) for p in parts)
    lst = f"video/seg/cap{i}.txt"
    with open(lst, "w") as fh:
        t = 0
        for j, p in enumerate(parts):
            span = vo[i] * len(p) / total if j < len(parts) - 1 else seconds - t
            png = f"video/panels/{i:02}_{j}.png"
            caption_panel(png, title, p)
            fh.write(f"file '../panels/{os.path.basename(png)}'\nduration {span:.3f}\n")
            t += span
        fh.write(f"file '../panels/{os.path.basename(png)}'\n")
    run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-i", f"video/seg/rec{i}.mp4", "-filter_complex",
         f"[0:v]fps=30,format=yuv420p[bg];[bg][1:v]overlay={VX}:{VY}:shortest=1,format=yuv420p", "-t", f"{seconds:.3f}",
         "-c:v", "libx264", "-crf", "18", f"video/seg/s{i}.mp4"])


if __name__ == "__main__":
    m = marks
    card_title("video/panels/title.png"); still_mp4("video/panels/title.png", scene[0], "video/seg/s0.mp4")
    card_problem("video/panels/problem.png", "Batteries hidden in everyday things catch fire when crushed in bin lorries.")
    still_mp4("video/panels/problem.png", scene[1], "video/seg/s1.mp4")
    rec_scene(2, "1 · Search: verdict + prep steps", m["search"], m["drop"])
    rec_scene(3, "2 · Where it goes: live OpenStreetMap", m["drop"], m["hazard"])
    rec_scene(4, "Damaged batteries", m["hazard"], m["photo"])
    rec_scene(5, "3 · Photo: on-device AI, you confirm", m["photo"], m["quiz"])
    rec_scene(6, "4 · Tell-tale questions", m["quiz"], m["impact"])
    rec_scene(7, "5 · Impact log", m["impact"], m["end"])
    card_eval("video/panels/eval.png", "Measured on photos the model had never seen."); still_mp4("video/panels/eval.png", scene[8], "video/seg/s8.mp4")
    card_build("video/panels/build.png", "No backend, no keys, nothing leaves your device."); still_mp4("video/panels/build.png", scene[9], "video/seg/s9.mp4")
    card_outro("video/panels/outro.png"); still_mp4("video/panels/outro.png", scene[10] + 1.5, "video/seg/s10.mp4")
    N = 11

    with open("video/seg/all.txt", "w") as fh:
        for i in range(N):
            fh.write(f"file 's{i}.mp4'\n")
    run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", "video/seg/all.txt", "-c", "copy", "video/seg/video.mp4"])

    starts = [sum(scene[:i]) for i in range(N)]
    END = sum(scene) + 1.5
    inputs, filt = [], []
    for i in range(N):
        inputs += ["-i", f"video/vo{i + 1:02}.aiff"]
        delay = int(round((starts[i] + 0.25) * 1000))
        filt.append(f"[{i}:a]aresample=44100,adelay={delay}|{delay}[a{i}]")
    filt.append("".join(f"[a{i}]" for i in range(N)) + f"amix=inputs={N}:normalize=0,apad,atrim=0:{END:.3f}[aout]")
    run(["ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filt), "-map", "[aout]", "-ac", "2", "video/voice.wav"])
    run(["ffmpeg", "-y", "-i", "video/seg/video.mp4", "-i", "video/voice.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy",
         "-c:a", "aac", "-b:a", "160k", "-t", f"{END:.3f}", "-movflags", "+faststart", "video/firebreak-demo.mp4"])

    def ts(x):
        ms = int(round(x * 1000)); return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}"
    with open("video/firebreak-demo.srt", "w") as fh:
        k = 1
        for i in range(N):
            parts = chunks(lines[i]); total = sum(len(p) for p in parts); t = starts[i] + 0.25
            for p in parts:
                span = vo[i] * len(p) / total
                fh.write(f"{k}\n{ts(t)} --> {ts(t + span)}\n{p}\n\n"); k += 1; t += span
    card_title("video/thumbnail.png", (1280, 720))
    print(f"done: {END:.1f}s")
