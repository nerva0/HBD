# Оружие HBD 0.4.0 — один weapons.glb с объектами File, Hammer, Sword, Katana, Gun.
# Запуск: Blender -b --python tools/blender/build_weapons.py
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, "..", "..", "native", "assets", "models", "weapons.glb"))

reset()
wood = mat("WeaponWood", (0.085, 0.045, 0.024), 0.8)
woodDark = mat("WeaponWoodDark", (0.022, 0.017, 0.013), 0.86)
steel = mat("WeaponSteel", (0.34, 0.37, 0.42), 0.30, metal=0.9)
steelEdge = mat("WeaponEdge", (0.62, 0.66, 0.72), 0.20, metal=0.95)
iron = mat("WeaponIron", (0.055, 0.052, 0.05), 0.48, metal=0.85)
gold = mat("WeaponGold", (0.34, 0.24, 0.065), 0.34, metal=0.92)
brass = mat("WeaponBrass", (0.30, 0.21, 0.06), 0.38, metal=0.88)
leather = mat("WeaponLeather", (0.038, 0.023, 0.015), 0.88)
void = mat("WeaponVoid", (0.002, 0.002, 0.002), 0.95)
rune = mat("WeaponRune", (0.35, 0.08, 0.03), 0.5, emit=(1.0, 0.24, 0.04), emit_strength=2.4)

def wrap(b, name, z, r=0.042, gap=0.05, n=4, mat_=leather):
    for i in range(n):
        b.torus(f"{name}{i}", (0, 0, z - i * gap), r, 0.011, mat_, "w", rot=(90, 0, 0), maj_seg=8, min_seg=4) if False else None

def torus_ring_x(b, name, loc, major, minor, material, rot=(90, 0, 0), maj=8, mn=4):
    # мировой helper: торус без привязки к кости (bone=None)
    return b.torus(name, loc, major, minor, material, None, rot=rot, maj_seg=maj, min_seg=mn)

def finish(b):
    # Декор на обеих сторонах — виден и в руках, и на постаменте.
    if b.mesh_name == 'File':
        for i in range(3):
            b.torus('Ferrule',(0,0,-.073-i*.015),.045,.007,brass,None,maj_seg=14,min_seg=5)
        for i in range(22):
            b.cube('FileCut',(0,-.017,.014+i*.026),(.079,.007,.006),iron,None,rot=(0,-16,0))
    if b.mesh_name in ('Hammer','Sword'):
        z=.53 if b.mesh_name=='Hammer' else .05
        for sign in (-1,1):
            y=sign*(.108 if z>.1 else .043)
            b.torus("Seal",(0,y,z),.045,.007,gold,None,rot=(90,0,0),maj_seg=16,min_seg=5)
            b.ico("Ember",(0,y*1.09,z),(.024,.012,.033),rune,None,2)
            if z<.1:
                b.cube("Channel",(0,sign*.015,.49),(.024,.006,.76),iron,None)
                for i in range(7):
                    b.cube("Inlay",(0,sign*.019,.16+i*.081),(.012,.006,.034),gold,None,rot=(0,22 if i%2 else -22,0))
    if b.mesh_name=='Katana':
        for sign in (-1,1):
            for i in range(6):
                b.cube("Silk",(0,.032*sign,-.155+.048*i),(.023,.009,.023),brass,None,rot=(0,45,0))
    if b.mesh_name=='Gun':
        for y in (.16,.2,.72,.84):
            b.torus("EngravedBand",(0,y,.055),.058,.005,gold,None,rot=(90,0,0),maj_seg=16,min_seg=4)
    return b.finalize()

# ---------------- НАПИЛЬНИК ----------------
def build_file():
    b = Builder("File")
    b.seg("fHandle", (0, 0, -0.33), (0, 0, -0.07), 0.048, 0.036, wood, None, 7)
    b.ico("fPommel", (0, 0, -0.35), (0.055, 0.055, 0.045), iron, None, 1)
    for i in range(4):
        # кольца обмотки (торус вокруг вертикальной оси Z — rot 0)
        b.torus(f"fWrap{i}", (0, 0, -0.27 + i * 0.052), 0.044, 0.011, leather, None, rot=(0, 0, 0), maj_seg=8, min_seg=4)
    b.cube("fCollar", (0, 0, -0.045), (0.14, 0.062, 0.032), iron, None, bevel=0.012)
    # клинок-напильник: гранёный брусок с насечками
    b.cube("fBlade", (0, 0, 0.285), (0.082, 0.030, 0.62), steel, None, bevel=0.012)
    b.cube("fSpine", (0, 0.024, 0.285), (0.064, 0.014, 0.58), iron, None, bevel=0.008)
    for i in range(9):
        z = 0.015 + i * 0.063
        b.cube(f"fToothA{i}", (0, -0.022, z), (0.080, 0.020, 0.020), steelEdge, None, rot=(0, 0, 22), bevel=0.006)
        b.cube(f"fToothB{i}", (0, 0.022, z + 0.028), (0.080, 0.020, 0.020), steelEdge, None, rot=(0, 0, -22), bevel=0.006)
    b.seg("fTip", (0, 0, 0.595), (0, 0, 0.72), 0.044, 0.006, steelEdge, None, 4)
    return finish(b)

# ---------------- МОЛОТ ----------------
def build_hammer():
    b = Builder("Hammer")
    b.seg("hHaft", (0, 0, -0.38), (0, 0, 0.56), 0.036, 0.043, wood, None, 7)
    b.ico("hPommel", (0, 0, -0.40), (0.055, 0.055, 0.05), iron, None, 1)
    b.torus("hPommelRing", (0, 0, -0.36), 0.052, 0.014, gold, None, rot=(0, 0, 0), maj_seg=8, min_seg=4)
    for i in range(5):
        b.torus(f"hWrap{i}", (0, 0, -0.30 + i * 0.055), 0.044, 0.012, leather, None, rot=(0, 0, 0), maj_seg=8, min_seg=4)
    b.torus("hCollar", (0, 0, 0.36), 0.058, 0.016, gold, None, rot=(0, 0, 0), maj_seg=8, min_seg=4)
    # боёк и обух
    b.cube("hHeadCore", (0.0, 0, 0.53), (0.17, 0.19, 0.25), iron, None, bevel=0.022)
    b.cube("hFace", (-0.135, 0, 0.53), (0.115, 0.24, 0.28), steel, None, bevel=0.022)
    b.cube("hFaceBand", (-0.10, 0, 0.53), (0.032, 0.25, 0.29), gold, None, bevel=0.012)
    b.seg("hBeak", (0.07, 0, 0.56), (0.38, 0, 0.47), 0.075, 0.012, steel, None, 5)
    b.cube("hBeakSpine", (0.16, 0, 0.60), (0.20, 0.035, 0.04), iron, None, rot=(0, 22, 0), bevel=0.008)
    b.cube("hGoldBand", (0.055, 0, 0.53), (0.03, 0.215, 0.27), gold, None, bevel=0.01)
    for sy in (-1, 1):
        for sz in (-1, 1):
            b.ico(f"hStud{sy}_{sz}", (0.0, sy * 0.098, 0.53 + sz * 0.085), (0.035, 0.026, 0.035), steelEdge, None, 1)
    b.ico("hRune", (0.0, -0.103, 0.53), (0.038, 0.022, 0.065), rune, None, 1)
    b.seg("hTopSpike", (0, 0, 0.65), (0, 0, 0.78), 0.045, 0.008, steel, None, 5)
    return finish(b)

# ---------------- МЕЧ ----------------
def build_sword():
    b = Builder("Sword")
    b.seg("sGrip", (0, 0, -0.27), (0, 0, 0.02), 0.030, 0.034, leather, None, 7)
    for i in range(4):
        b.torus(f"sWrap{i}", (0, 0, -0.22 + i * 0.055), 0.037, 0.010, woodDark, None, rot=(0, 0, 0), maj_seg=8, min_seg=4)
    b.ico("sPommel", (0, 0, -0.30), (0.058, 0.058, 0.060), gold, None, 2)
    b.ico("sPommelGem", (0, 0.05, -0.30), (0.022, 0.02, 0.03), rune, None, 1)
    b.cube("sGuardBlock", (0, 0, 0.045), (0.13, 0.07, 0.065), gold, None, bevel=0.02)
    b.seg("sQuillonL", (0.04, 0, 0.048), (0.215, 0, 0.085), 0.034, 0.014, gold, None, 5)
    b.seg("sQuillonR", (-0.04, 0, 0.048), (-0.215, 0, 0.085), 0.034, 0.014, gold, None, 5)
    b.ico("sQuillonTipL", (0.215, 0, 0.085), (0.028, 0.028, 0.028), gold, None, 1)
    b.ico("sQuillonTipR", (-0.215, 0, 0.085), (0.028, 0.028, 0.028), gold, None, 1)
    b.cube("sBlade", (0, 0, 0.49), (0.085, 0.024, 0.87), steel, None, bevel=0.014)
    b.cube("sEdgeL", (0.041, 0, 0.49), (0.016, 0.020, 0.87), steelEdge, None, bevel=0.004)
    b.cube("sEdgeR", (-0.041, 0, 0.49), (0.016, 0.020, 0.87), steelEdge, None, bevel=0.004)
    b.cube("sFuller", (0, 0.013, 0.47), (0.030, 0.008, 0.68), iron, None)
    b.seg("sTip", (0, 0, 0.92), (0, 0, 1.11), 0.050, 0.006, steelEdge, None, 4)
    for i in range(3):
        b.ico(f"sRune{i}", (0.0, 0.019, 0.30 + i * 0.16), (0.011, 0.006, 0.035), rune, None, 1)
    b.cube("sBladeChip", (0.044, 0, 0.70), (0.02, 0.022, 0.035), iron, None, rot=(0, 0, 18))
    return finish(b)

# ---------------- КАТАНА ----------------
def build_katana():
    b = Builder("Katana")
    b.seg("kGrip", (0, 0, -0.22), (0, 0, 0.15), 0.030, 0.034, woodDark, None, 7)
    for i in range(7):
        b.torus(f"kWrap{i}", (0, 0, -0.18 + i * 0.048), 0.037, 0.008, leather if i % 2 else gold, None, rot=(0, 0, 0), maj_seg=8, min_seg=4)
    b.ico("kPommel", (0, 0, -0.245), (0.04, 0.04, 0.05), gold, None, 1)
    # цуба
    b.cyl("kTsuba", (0, 0, 0.175), 0.085, 0.022, iron, None, verts=12)
    b.torus("kTsubaRim", (0, 0, 0.175), 0.083, 0.012, gold, None, rot=(0, 0, 0), maj_seg=12, min_seg=4)
    b.cube("kHabaki", (0, 0, 0.215), (0.062, 0.030, 0.075), gold, None, bevel=0.01)
    # изогнутый клинок из сегментов (изгиб в +X)
    x, z = 0.0, 0.24
    ang = 0.0
    seg_len = 0.165
    for i in range(6):
        ang += 2.3 * (math.pi / 180.0)
        dx, dz = math.sin(ang) * seg_len, math.cos(ang) * seg_len
        cx, cz = x + dx * 0.5, z + dz * 0.5
        b.cube(f"kBlade{i}", (cx, 0, cz), (0.050, 0.020, seg_len + 0.012), steelEdge, None, rot=(0, ang * 180 / math.pi, 0), bevel=0.008)
        b.cube(f"kSpine{i}", (cx - math.cos(ang) * 0.022, 0.002, cz + math.sin(ang) * 0.022), (0.014, 0.022, seg_len + 0.008), steel, None, rot=(0, ang * 180 / math.pi, 0), bevel=0.004)
        x += dx; z += dz
    # острие
    ang += 4 * (math.pi / 180.0)
    tx, tz = x + math.sin(ang) * 0.10, z + math.cos(ang) * 0.10
    b.seg("kTip", (x, 0, z), (tx, 0, tz), 0.026, 0.004, steelEdge, None, 4)
    return finish(b)

# ---------------- ОГНЕСТРЕЛ ----------------
def build_gun():
    b = Builder("Gun")
    # ложа (направление ствола +Y = вперёд в Three -Z)
    b.seg("gStock", (0, -0.42, -0.24), (0, 0.02, -0.03), 0.062, 0.05, woodDark, None, 7)
    b.ico("gButt", (0, -0.47, -0.285), (0.075, 0.11, 0.115), wood, None, 2)
    b.cube("gButtPlate", (0, -0.545, -0.30), (0.14, 0.035, 0.20), gold, None, rot=(-24, 0, 0), bevel=0.015)
    b.cube("gForend", (0, 0.27, -0.005), (0.085, 0.46, 0.10), wood, None, bevel=0.022)
    # ствол
    b.seg("gBarrel", (0, 0.10, 0.055), (0, 0.86, 0.055), 0.060, 0.047, steel, None, 8)
    b.seg("gMuzzle", (0, 0.86, 0.055), (0, 0.98, 0.055), 0.050, 0.070, iron, None, 8)
    b.ico("gBore", (0, 0.988, 0.055), (0.048, 0.012, 0.048), void, None, 1)
    for i, y in enumerate((0.24, 0.52, 0.78)):
        b.torus(f"gBand{i}", (0, y, 0.055), 0.060, 0.013, brass, None, rot=(90, 0, 0), maj_seg=10, min_seg=4)
    # затравочная полка / замок
    b.cube("gLockPlate", (0.062, 0.11, 0.015), (0.035, 0.25, 0.10), brass, None, bevel=0.014)
    b.seg("gCock", (0.082, 0.02, 0.055), (0.105, -0.045, 0.185), 0.026, 0.012, steel, None, 5)
    b.ico("gCockHead", (0.105, -0.05, 0.19), (0.035, 0.035, 0.03), iron, None, 1)
    b.cube("gFrizzen", (0.068, 0.075, 0.10), (0.03, 0.07, 0.075), steel, None, rot=(-24, 0, 0), bevel=0.008)
    b.ico("gRune", (0.083, 0.15, 0.02), (0.02, 0.045, 0.045), rune, None, 1)
    # спусковая скоба и крючок
    b.torus("gTriggerGuard", (0, 0.0, -0.16), 0.075, 0.014, brass, None, rot=(0, 90, 0), maj_seg=10, min_seg=4)
    b.cube("gTrigger", (0, -0.01, -0.125), (0.022, 0.022, 0.075), steel, None, rot=(20, 0, 0), bevel=0.006)
    # шомпол
    b.seg("gRamrod", (0, 0.06, -0.07), (0, 0.88, -0.07), 0.013, 0.011, woodDark, None, 5)
    b.ico("gRamTip", (0, 0.89, -0.07), (0.018, 0.024, 0.018), brass, None, 1)
    # готические зубцы на цевье
    for i in range(3):
        b.spike(f"gTooth{i}", (0.06, 0.18 + i * 0.12, 0.06), (0.10, 0.20 + i * 0.12, 0.15), 0.022, steel, None, 4) if False else None
    return finish(b)

objs = [build_file(), build_hammer(), build_sword(), build_katana(), build_gun()]
for o in objs:
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    print(o.name, "tris:", tris)
export_glb(objs, OUT)
