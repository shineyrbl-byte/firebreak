"""Devpost gallery (3:2, 1800x1200) from the recorded live run + video cards -> ~/Downloads/firebreak-N-*.png"""
import os, importlib.util
from PIL import Image, ImageDraw
spec = importlib.util.spec_from_file_location("b", "video/build.py"); b = importlib.util.module_from_spec(spec); spec.loader.exec_module(b)
GW, GH = 1800, 1200
OUT = os.path.expanduser("~/Downloads")
m = b.marks; fr = b.frames; t0 = m["t0"]
def frame(k, d):
    t = t0 + m[k] + d
    return Image.open(min(fr, key=lambda x: abs(x["t"] - t))["name"])
def panel(name, kicker, title, sub, img):
    c = Image.new("RGB", (GW, GH)); d = ImageDraw.Draw(c)
    for y in range(GH):
        k = y / GH; d.line([(0, y), (GW, y)], fill=tuple(int(b.NAVY[i] + (b.NAVY2[i] - b.NAVY[i]) * k) for i in range(3)))
    d.text((70, 52), kicker.upper(), font=b.font(b.FB, 28), fill=b.HL)
    d.text((70, 92), title, font=b.font(b.FB, 56), fill="#ffffff")
    for i, l in enumerate(b.wrap(d, sub, b.font(b.F, 30), GW - 140)[:2]):
        d.text((70, 172 + i * 40), l, font=b.font(b.F, 30), fill=b.INK2)
    box = (GW - 140, GH - 290); im = img.copy(); im.thumbnail(box, Image.LANCZOS)
    x, y = (GW - im.width) // 2, 265 + (box[1] - im.height) // 2
    d.rounded_rectangle([x - 8, y - 8, x + im.width + 8, y + im.height + 8], radius=16, fill="#000000", outline="#5a3a26", width=3)
    c.paste(im, (x, y)); c.save(f"{OUT}/firebreak-{name}.png")
def card(fn, path, out, *args):
    fn(path, *args) if args else fn(path)
    im = Image.open(path).resize((1800, 1012), Image.LANCZOS)
    c = Image.new("RGB", (GW, GH), b.NAVY); c.paste(im, (0, 94)); c.save(f"{OUT}/firebreak-{out}.png")
card(b.card_title, "video/panels/title.png", "1-cover")
card(b.card_problem, "video/panels/problem.png", "2-problem", "Batteries hidden in everyday things catch fire when crushed in bin lorries.")
panel("3-verdict", "Search", "A singing card hides lithium coin cells", "Fire risk, battery type, the mistake most people make, and every prep step with its reason.", frame("search", 8))
panel("4-dropoffs", "Where it goes", "Nearest drop-offs from live OpenStreetMap", "Filtered by what the item needs: battery boxes, small electricals, or recycling centres for big packs.", frame("hazard", -4))
panel("5-hazard", "Damaged batteries", "A swollen battery is hazardous waste", "Stop charging, isolate it outside in sand, and call the recycling centre first.", frame("photo", -1.5))
panel("6-photo", "On-device AI", "Snap a photo: the model suggests, you confirm", "CLIP runs in your browser, so the photo never leaves your phone. Disposable vape identified in 0.5 s.", frame("photo", 6))
panel("7-telltale", "Not sure what it is?", "Tell-tale questions, explained", "Charges or lights up without a plug? Firebreak says what that means, and why.", frame("impact", -2.5))
panel("8-impact", "Measurable", "Every firebreak is logged", "Items kept out of the bin, high-risk lithium caught, and stored energy diverted.", frame("end", -0.5))
card(b.card_eval, "video/panels/eval.png", "9-eval", "Measured on photos the model had never seen.")
card(b.card_build, "video/panels/build.png", "10-how-built", "No backend, no keys, nothing leaves your device.")
print("ok")
