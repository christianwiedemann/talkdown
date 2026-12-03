"""Holt Metadaten + Transkript eines YouTube-Videos und schreibt sie nach data/<id>/."""
import json, re, sys, warnings
from pathlib import Path
warnings.filterwarnings("ignore")
from youtube_transcript_api import YouTubeTranscriptApi

def video_id(url: str) -> str:
    m = re.search(r"(?:v=|youtu\.be/|shorts/)([\w-]{11})", url)
    return m.group(1) if m else url

def main(url: str):
    vid = video_id(url)
    out = Path(__file__).parent / "data" / vid
    out.mkdir(parents=True, exist_ok=True)
    api = YouTubeTranscriptApi()
    listing = list(api.list(vid))
    print("verfügbar:", [(t.language_code, "auto" if t.is_generated else "manuell") for t in listing])
    # manuell vor auto, deutsch vor englisch
    listing.sort(key=lambda t: (t.is_generated, t.language_code not in ("de", "en"), t.language_code != "de"))
    t = listing[0]
    snippets = t.fetch()
    rows = [{"t": round(s.start, 1), "text": s.text.replace("\n", " ")} for s in snippets]
    (out / "transcript.json").write_text(json.dumps(rows, ensure_ascii=False))
    # lesbare Fassung: ein Block pro ~60s mit Zeitstempel
    lines, buf, start = [], [], 0.0
    for r in rows:
        if not buf: start = r["t"]
        buf.append(r["text"])
        if r["t"] - start >= 60:
            lines.append(f"[{int(start//60):02d}:{int(start%60):02d}] " + " ".join(buf)); buf = []
    if buf: lines.append(f"[{int(start//60):02d}:{int(start%60):02d}] " + " ".join(buf))
    (out / "transcript.txt").write_text("\n".join(lines))
    print(f"{t.language_code} ({'auto' if t.is_generated else 'manuell'}), {len(rows)} Snippets, "
          f"{rows[-1]['t']/60:.0f} min, {sum(len(r['text']) for r in rows)} Zeichen -> {out}")

if __name__ == "__main__":
    main(sys.argv[1])
