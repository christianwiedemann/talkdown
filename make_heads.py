"""Schneidet aus Porträts grob einen Kopf aus: absichtlich schlechte Montage mit Scherenkante und weißem Rand.
Die Ausschnitte stehen von Hand in boxes.json (links, oben, rechts, unten im Originalbild)."""
import json, math, random, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

W, H = 120, 144

def main(raw_dir, out_dir):
    raw, out = Path(raw_dir), Path(out_dir)
    boxes = json.loads((out / "boxes.json").read_text())
    for key, box in boxes.items():
        head = Image.open(raw / f"{key}.jpg").convert("RGB").crop(tuple(box)).resize((W, H), Image.LANCZOS)
        rnd = random.Random(key); pts = []
        for i in range(14):  # Scherenkante: unregelmäßiges Vieleck statt sauberer Ellipse
            a = i / 14 * 2 * math.pi; r = 0.86 + rnd.uniform(-0.09, 0.07)
            pts.append((W / 2 + math.cos(a) * W / 2 * r, H / 2 + math.sin(a) * H / 2 * r))
        mask = Image.new("L", (W, H), 0); ImageDraw.Draw(mask).polygon(pts, fill=255)
        rim = mask.filter(ImageFilter.MaxFilter(9))  # weißer Papierrand
        res = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        res.paste(Image.new("RGB", (W, H), (250, 248, 240)), (0, 0), rim)
        res.paste(head, (0, 0), mask)
        res.save(out / f"{key}.png", optimize=True)
        print(key, (out / f"{key}.png").stat().st_size, "Bytes")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
