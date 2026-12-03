import json, struct, sys
def load(p):
    with open(p,"rb") as f:
        f.read(12); n,_=struct.unpack("<I4s",f.read(8)); return json.loads(f.read(n))
gs=[load(p) for p in sys.argv[1:3]]
names=[[g["nodes"][j].get("name") for j in g["skins"][0]["joints"]] for g in gs]
a,b=map(set,names)
print("nur in 1:",sorted(a-b)); print("nur in 2:",sorted(b-a)); print("gemeinsam:",len(a&b))
for g,nm in zip(gs,("1","2")):
    nodes=g["nodes"]; 
    for want in ("Head","head","thigh_l","Hips","pelvis","root","upperarm_l","foot_l"):
        hit=[n for n in nodes if n.get("name","").lower()==want.lower()]
        if hit: print(nm, hit[0]["name"], "T", [round(x,3) for x in hit[0].get("translation",[0,0,0])], "R", [round(x,3) for x in hit[0].get("rotation",[0,0,0,1])])
    print(nm,"Knochen:", ", ".join(names[int(nm)-1][:70]))
    print(nm,"Skalierung Wurzel:", [ (n.get("name"), n.get("scale")) for n in nodes if n.get("scale")][:4], "| Materialien:", [(m.get("name"), m.get("pbrMetallicRoughness",{}).get("baseColorFactor")) for m in g.get("materials",[])])
