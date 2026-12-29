"""Bake placement candidates from the frozen IV map. No randomization at runtime except loot."""
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "native"
zones = json.loads((root / "data.json").read_text())["zones"]
places = re.findall(r'"id":"(lore_\w+)", "zone":(\d+), "room":"(\w+)", "kind":"(\w+)"', (root / "interiors.gd").read_text())
assert len(places) == 21
# Each annex has a single neck. Do not carve through neighbouring rooms.
annexes = {
    0: ("iron", (19,17,4,4), [(18,19)]),
    1: ("glass", (12,6,4,4), [(13,10),(13,11)]),
    5: ("salt", (10,12,3,4), [(13,14)]),
}
keys = {5: ("iron","bridge"), 2: ("glass","lab"), 8: ("salt","attic")}
extra = {
    0:"guard:desk guard:bench cells:bed cells:bed lockup:crates",
    1:"niches:shelf hall:bench storage:crates storage:shelf tomb:bench ossuary:crates",
    2:"lab:desk lab:shelf armory:crates icehall:bench tomb2:shelf alcove:bed",
    3:"chambers:bed chambers:desk barracks:bed barracks:bed spirits:bench stairs:crates",
    4:"throne:bench throne:bench",
    5:"bridge:desk west:bench east:crates basin:crates drain:bed",
    6:"store:crates store:shelf silver:desk hall:bench west:crates east:bench",
    7:"hall:desk west:shelf east:desk loft:bed dial:bench",
    8:"hall:desk hall:desk hall:bench west:shelf east:desk berth:bed attic:crates drain:bench",
    9:"dock:crates wharf:crates lock:bench gates:desk square:bench",
}
out=[]
for n,z in enumerate(zones):
    w=z["w"]
    def index(p):
        return p[1]*w+p[0]
    def around(p):
        x,y=p
        return [(x+1,y),(x-1,y),(x,y+1),(x,y-1)]
    floor={(c["x"],c["y"]) for c in z["floorCells"]}
    occupied=set()
    for name,value in z["content"].items():
        if name=="torches": continue
        for o in value if isinstance(value,list) else [value]:
            if isinstance(o,dict) and "cx" in o: occupied.add((o["cx"],o["cy"]))
    if n==5:occupied.add((18,15))
    if n==8:occupied.add((19,4))
    hidden={p for p in floor if z["secretMask"][index(p)] and (n!=9 or p[0]>=7) and (n!=8 or p[0]>=31)}
    if n==3:hidden.remove((4,17))  # Keep the return portal outside interaction range.
    plan={"doors":[],"props":[],"alternates":{}}
    def door(tag,area,secret):
        edges=sorted((p,q) for p in area for q in around(p) if q in floor-area)
        assert edges and (secret or len(edges)==1), (n,edges)
        for p,q in edges: occupied.add(q)
        plan["doors"].append(dict(tag=tag,secret=secret,cells=sorted(map(index,area)),edges=edges))
    door("veil"+str(n),hidden,True)
    if n in annexes:
        tag,(x,y,a,b),neck=annexes[n]
        tiles={(i,j) for i in range(x,x+a) for j in range(y,y+b)}|set(neck)
        assert not tiles & floor
        door(tag,tiles,False)
        plan["reward"]=[x+a//2,y+b//2]
    if n in [0,1]:
        x,y,neck = (11,2,[(12,6)]) if n==0 else (28,13,[(26,14),(27,14)])
        tiles={(i,j) for i in range(x,x+4) for j in range(y,y+4)}|set(neck)
        assert not tiles & floor
        door("hollow"+str(n),tiles,True)
        plan["doors"][-1]["extra"]=[x+2,y+2]

    def spot(room, chest=False):
        r=next(t for t in z["rooms"] if t["id"]==room)
        opts=[]
        for i in range(1,r["w"]-1):
            for j in range(r["h"]):
                x,y=r["x"]+i,r["y"]+j
                p=x,y
                if p in occupied or p not in floor or p in hidden: continue
                if any(t in occupied for t in around(p)): continue
                if chest:
                    if j in (0,r["h"]-1) or any(t not in floor for t in around(p)):continue
                    if n==0 and room=="guard" and (j==4 or i<2 or i>8): continue
                elif j not in (0,r["h"]-1) or (x,y+(-1 if j==0 else 1)) in floor: continue
                gap=min(abs(x-u)+abs(y-v) for u,v in occupied)
                opts.append((gap,x,y,int(j>0)))
        if not opts:return
        _,x,y,flip=max(opts)
        occupied.add((x,y))
        return [x,y,flip]
    def prop(room,kind,tag,what):
        pos=spot(room)
        if pos: plan["props"].append(dict(id=tag,kind=kind,what=what,pos=pos))
        elif what!="furniture":raise ValueError((n,room,kind))
    for tag,num,room,kind in places:
        if int(num)==n:prop(room,kind,tag,"place")
    if n in keys:
        tag,room=keys[n]
        prop(room,tag,"key_"+tag,"key")
    for c in z["content"]["chests"]:
        pos=spot(c["room"],True)
        if pos:plan["alternates"][c["id"]]=pos[:2]
    for k,item in enumerate(extra[n].split()):
        prop(*item.split(':'),f"furn_{n}_{k}","furniture")
    print(n,len(plan["props"]),len(plan["alternates"]),plan["doors"][0]["edges"])
    out.append(plan)
(root/"rooms.json").write_text("[\n"+",\n".join(json.dumps(p) for p in out)+"\n]\n")
