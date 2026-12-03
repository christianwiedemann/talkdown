"""Verkleinert eine GLB-Datei auf ausgewählte Animationen: glbprune.py ein.glb aus.glb Name1,Name2,..."""
import json, struct, sys

def main(src, dst, keep):
    keep = set(keep.split(","))
    with open(src, "rb") as f:
        f.read(12); n, _ = struct.unpack("<I4s", f.read(8)); g = json.loads(f.read(n)); m, _ = struct.unpack("<I4s", f.read(8)); bin_ = f.read(m)
    g["animations"] = [a for a in g["animations"] if a["name"] in keep]
    missing = keep - {a["name"] for a in g["animations"]}
    if missing: print("nicht gefunden:", sorted(missing))
    used = set()
    for mesh in g.get("meshes", []):
        for p in mesh["primitives"]:
            used |= set(p["attributes"].values()); 
            if "indices" in p: used.add(p["indices"])
            for t in p.get("targets", []): used |= set(t.values())
    for s in g.get("skins", []):
        if "inverseBindMatrices" in s: used.add(s["inverseBindMatrices"])
    for a in g["animations"]:
        for s in a["samplers"]: used |= {s["input"], s["output"]}
    amap, vmap, new_acc, new_views, out = {}, {}, [], [], bytearray()
    for i in sorted(used):
        acc = dict(g["accessors"][i]); v = acc["bufferView"]
        if v not in vmap:
            view = dict(g["bufferViews"][v]); o = view.get("byteOffset", 0)
            while len(out) % 4: out.append(0)
            chunk = bin_[o:o + view["byteLength"]]; view["byteOffset"] = len(out); view["buffer"] = 0; out += chunk
            vmap[v] = len(new_views); new_views.append(view)
        acc["bufferView"] = vmap[v]; amap[i] = len(new_acc); new_acc.append(acc)
    for mesh in g.get("meshes", []):
        for p in mesh["primitives"]:
            p["attributes"] = {k: amap[v] for k, v in p["attributes"].items()}
            if "indices" in p: p["indices"] = amap[p["indices"]]
    for s in g.get("skins", []):
        if "inverseBindMatrices" in s: s["inverseBindMatrices"] = amap[s["inverseBindMatrices"]]
    for a in g["animations"]:
        for s in a["samplers"]: s["input"], s["output"] = amap[s["input"]], amap[s["output"]]
    g["accessors"], g["bufferViews"] = new_acc, new_views
    while len(out) % 4: out.append(0)
    g["buffers"] = [{"byteLength": len(out)}]
    js = json.dumps(g, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4)
    with open(dst, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(js) + 8 + len(out)))
        f.write(struct.pack("<I4s", len(js), b"JSON")); f.write(js); f.write(struct.pack("<I4s", len(out), b"BIN\0")); f.write(out)
    print(dst, len(g["animations"]), "Animationen,", 12 + 16 + len(js) + len(out), "Bytes")

if __name__ == "__main__":
    main(*sys.argv[1:4])
