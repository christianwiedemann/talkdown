"""Holt das Artikelbild einer Person von Wikipedia samt Urheber und Lizenz (Wikimedia Commons)."""
import json, re, sys, urllib.parse, urllib.request
from pathlib import Path

UA = {"User-Agent": "portrait-fetch/0.1 (generic script)"}
def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read()

def main(out_dir, people):
    out = Path(out_dir); meta = {}
    for key, title in people:
        q = "https://de.wikipedia.org/w/api.php?action=query&format=json&prop=pageimages&piprop=name&titles=" + urllib.parse.quote(title)
        page = next(iter(json.loads(get(q))["query"]["pages"].values()))
        name = page.get("pageimage")
        if not name: print(key, "kein Bild"); continue
        q = ("https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=600&titles=File:"
             + urllib.parse.quote(name))
        info = next(iter(json.loads(get(q))["query"]["pages"].values()))["imageinfo"][0]
        em = info["extmetadata"]
        strip = lambda s: re.sub(r"<[^>]+>", "", s or "").strip()
        meta[key] = {"file": name, "artist": strip(em.get("Artist", {}).get("value")), "license": strip(em.get("LicenseShortName", {}).get("value")),
                     "page": info["descriptionurl"]}
        (out / f"{key}.jpg").write_bytes(get(info["thumburl"]))
        print(key, meta[key])
    (out / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))

if __name__ == "__main__":
    main(sys.argv[1], [a.split("=", 1) for a in sys.argv[2:]])
