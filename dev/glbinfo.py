"""Listet Animationen, Knochen und Meshes einer GLB-Datei."""
import json, struct, sys
for path in sys.argv[1:]:
    with open(path, "rb") as f:
        magic, ver, length = struct.unpack("<4sII", f.read(12)); n, kind = struct.unpack("<I4s", f.read(8)); g = json.loads(f.read(n))
    acc, bv = g.get("accessors", []), g.get("bufferViews", [])
    print("==", path.split("/")[-1], "| Meshes:", [m.get("name") for m in g.get("meshes", [])], "| Knochen:", len(g.get("skins", [{}])[0].get("joints", [])), "| Bilder:", len(g.get("images", [])))
    out = []
    for a in g.get("animations", []):
        dur = max(acc[s["input"]].get("max", [0])[0] for s in a["samplers"])
        out.append(f"{a.get('name')} {dur:.2f}s")
    print(len(out), "Animationen:", "; ".join(out))
