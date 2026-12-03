"""Baut die Seite out/site: ein Renderer, die Kämpfe liegen als JSON-Dateien daneben.
  index.html            Engine und Aussehen
  fights/index.json     Liste der Kämpfe
  fights/<slug>.json    je ein Kampf, vollständig beschrieben
  heads/<name>.png      Fotoköpfe, heads/credits.json Bildnachweise
"""
import base64, json, shutil, sys
from pathlib import Path

ROOT = Path(__file__).parent
SITE = ROOT / "out" / "site"

def main():
    (SITE / "fights").mkdir(parents=True, exist_ok=True); (SITE / "heads").mkdir(exist_ok=True)
    index, used = [], set()
    for src in sorted((ROOT / "data").glob("*/fight.json")):
        fight = json.loads(src.read_text())
        (SITE / "fights" / f"{fight['slug']}.json").write_text(json.dumps(fight, ensure_ascii=False))
        index.append({"slug": fight["slug"], "label": fight["label"]})
        used |= {f["head"] for f in fight["fighters"].values() if f.get("head")}
    (SITE / "fights" / "index.json").write_text(json.dumps(index, ensure_ascii=False))
    meta_file = ROOT / "assets" / "heads" / "raw" / "meta.json"
    meta = json.loads(meta_file.read_text()) if meta_file.exists() else {}
    for name in sorted(used):
        shutil.copy(ROOT / "assets" / "heads" / f"{name}.png", SITE / "heads" / f"{name}.png")
    (SITE / "heads" / "credits.json").write_text(json.dumps({k: v for k, v in meta.items() if k in used}, ensure_ascii=False))
    html = (ROOT / "render" / "template.html").read_text()
    (SITE / "models").mkdir(exist_ok=True)
    for glb in sorted((ROOT / "assets" / "3d").glob("*.glb")):  # als Text verpackt, weil die Seite keine .glb-Dateien ausliefern darf
        (SITE / "models" / f"{glb.stem}.json").write_text(json.dumps({"glb": base64.b64encode(glb.read_bytes()).decode()}))
    for key, name in (("__STAGE__", "stage3d.js"), ("__APP__", "app.js"), ("__LOADER__", "loader.js")):
        html = html.replace(key, (ROOT / "render" / name).read_text())
    if "--standalone" in sys.argv:  # eigenständige Seite, z. B. für GitHub Pages; ohne den Schalter entsteht der Seitenrumpf für das Artefakt
        html = '<!doctype html>\n<html lang="de">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' + html
    (SITE / "index.html").write_text(html)
    for f in sorted(SITE.rglob("*")):
        if f.is_file(): print(f.relative_to(SITE), f.stat().st_size)

if __name__ == "__main__":
    main()
