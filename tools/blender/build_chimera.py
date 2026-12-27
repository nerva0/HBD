# Химера HBD 0.4.0 — «Мрачная готика в детализированном low-poly».
# Запуск: Blender -b --python tools/blender/build_chimera.py
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, "..", "..", "native", "assets", "models", "chimera.glb"))

reset()
# ---------- материалы ----------
hide = mat("ChimeraHide", (0.032, 0.021, 0.015), 0.92)
hide2 = mat("ChimeraHideLight", (0.062, 0.039, 0.024), 0.87)
mane = mat("ChimeraMane", (0.012, 0.010, 0.009), 0.96)
bone = mat("ChimeraBone", (0.28, 0.23, 0.16), 0.62)
sinew = mat("ChimeraSinew", (0.26, 0.055, 0.045), 0.58)
ember = mat("ChimeraEmber", (0.35, 0.05, 0.02), 0.5, emit=(1.0, 0.19, 0.03), emit_strength=1.8)
eye = mat("ChimeraEye", (0.9, 0.22, 0.04), 0.3, emit=(1.0, 0.26, 0.04), emit_strength=3.0)
iron = mat("ChimeraIron", (0.06, 0.055, 0.05), 0.42, metal=0.85)
hoof = mat("ChimeraHoof", (0.018, 0.016, 0.014), 0.32)
maw = mat("ChimeraMaw", (0.12, 0.020, 0.022), 0.48)

b = Builder("ChimeraMesh")

def S(x, sx):  # зеркало по X
    return x * sx

# ---------- торс ----------
b.ico("pelvis", (0, 0.55, 1.45), (0.66, 0.62, 0.60), hide, "body", 2)
b.ico("belly", (0, 0.10, 1.40), (0.60, 0.72, 0.55), hide, "body", 2)
b.ico("ribcage", (0, -0.42, 1.62), (0.60, 0.72, 0.60), hide, "chest", 2)
b.ico("hump", (0, -0.40, 2.00), (0.56, 0.56, 0.42), hide, "chest", 2)
b.ico("keel", (0, -0.92, 1.55), (0.42, 0.36, 0.50), hide2, "chest", 2)
b.ico("shL", (0.46, -0.60, 1.62), (0.32, 0.36, 0.36), hide, "chest", 1)
b.ico("shR", (-0.46, -0.60, 1.62), (0.32, 0.36, 0.36), hide, "chest", 1)
b.ico("haunchL", (0.44, 0.66, 1.36), (0.36, 0.44, 0.48), hide, "body", 2)
b.ico("haunchR", (-0.44, 0.66, 1.36), (0.36, 0.44, 0.48), hide, "body", 2)

# ---------- позвоночные шипы ----------
for i, (y, z, s, gy) in enumerate([(-0.86, 2.02, 0.30, "chest"), (-0.58, 2.28, 0.42, "chest"),
                                    (-0.24, 2.30, 0.36, "chest"), (0.10, 2.18, 0.32, "body"),
                                    (0.44, 2.08, 0.28, "body"), (0.78, 1.96, 0.22, "body"),
                                    (1.04, 1.82, 0.16, "body")]):
    b.spike(f"spineSpike{i}", (0, y, z - 0.40), (0, y + 0.08, z - 0.40 + s), 0.075 - i * 0.004, bone, gy, 5)
# мелкие наросты на боках позвоночника (неровный костяной гребень)
for sx in (-1, 1):
    for i, y in enumerate([-0.45, -0.15, 0.2, 0.55]):
        b.spike(f"ridge{sx}_{i}", (sx * 0.26, y, 2.05 - i * 0.06), (sx * 0.40, y + 0.06, 2.36 - i * 0.07), 0.055, bone, "chest" if i < 2 else "body", 5)

# ---------- рёбра и раскалённые трещины ----------
for sx in (-1, 1):
    for i in range(4):
        y = -0.70 + i * 0.17
        z = 1.62 + (0.04 if i in (1, 2) else 0)
        top = (sx * 0.44, y - 0.02, z + 0.28)
        mid = (sx * 0.655, y, z + 0.04)
        low = (sx * 0.47, y + 0.05, z - 0.30)
        b.seg(f"ribA{sx}_{i}", top, mid, 0.048, 0.040, bone, "chest", 5)
        b.seg(f"ribB{sx}_{i}", mid, low, 0.040, 0.020, bone, "chest", 5)
        # светящаяся плоть между рёбрами
        b.ico(f"ember{sx}_{i}", (sx * 0.545, y + 0.03, z - 0.03), (0.035, 0.05, 0.135), ember, "chest", 1)
# рваная шкура на плече и боку: тёмные лоскуты
for sx in (-1, 1):
    b.ico(f"patch{sx}", (sx * 0.50, 0.30, 1.62), (0.20, 0.30, 0.30), hide2, "body", 1, rot=(0, sx * 14, sx * 8))

# ---------- шея ----------
b.ico("neckBase", (0, -0.98, 2.06), (0.35, 0.36, 0.42), hide, "neck", 2)
b.ico("neckMid", (0, -1.16, 2.32), (0.30, 0.32, 0.37), hide, "neck", 2)
# конская грива вдоль шеи
for i in range(6):
    t = i / 5.0
    base = (0, -0.78 - t * 0.55, 2.26 + t * 0.36)
    tip = (0.02 * (1 if i % 2 else -1), -0.62 - t * 0.60, 2.56 + t * 0.26)
    b.spike(f"mane{i}", base, tip, 0.085 - t * 0.025, mane, "neck", 5)
for sx in (-1, 1):
    for i in range(3):
        b.spike(f"maneSide{sx}_{i}", (sx * 0.20, -0.96 - i * 0.1, 2.15 + i * 0.14), (sx * 0.34, -0.88 - i * 0.1, 2.34 + i * 0.12), 0.065, mane, "neck", 5)

# ---------- голова (конский череп + собачья пасть) ----------
b.ico("skull", (0, -1.60, 2.56), (0.275, 0.34, 0.29), hide, "head", 2)
b.ico("cheekL", (0.18, -1.70, 2.52), (0.11, 0.17, 0.14), hide2, "head", 1)
b.ico("cheekR", (-0.18, -1.70, 2.52), (0.11, 0.17, 0.14), hide2, "head", 1)
b.seg("snout", (0, -1.80, 2.50), (0, -2.30, 2.37), 0.175, 0.10, hide2, "head", 7)
b.seg("noseRidge", (0, -1.84, 2.67), (0, -2.28, 2.47), 0.065, 0.032, bone, "head", 5)
b.ico("noseL", (0.055, -2.28, 2.36), (0.045, 0.04, 0.035), maw, "head", 1)
b.ico("noseR", (-0.055, -2.28, 2.36), (0.045, 0.04, 0.035), maw, "head", 1)
# надбровные дуги
b.seg("browL", (0.08, -1.88, 2.74), (0.23, -1.76, 2.65), 0.06, 0.035, hide2, "head", 5)
b.seg("browR", (-0.08, -1.88, 2.74), (-0.23, -1.76, 2.65), 0.06, 0.035, hide2, "head", 5)
# глаза
for sx in (-1, 1):
    b.ico(f"eye{sx}", (sx * 0.195, -1.855, 2.585), (0.052, 0.052, 0.052), eye, "head", 2)
    b.ico(f"eyeSocket{sx}", (sx * 0.20, -1.82, 2.60), (0.085, 0.06, 0.06), mane, "head", 1)
# клыки верхней челюсти
for sx in (-1, 1):
    b.spike(f"canineU{sx}", (sx * 0.10, -1.98, 2.36), (sx * 0.105, -2.01, 2.10), 0.040, bone, "head", 5)
    for j in range(3):
        y = -2.06 - j * 0.055
        b.spike(f"toothU{sx}_{j}", (sx * 0.085, y, 2.36 - j * 0.02), (sx * 0.085, y, 2.25 - j * 0.02), 0.022, bone, "head", 4)
# клыки-бивни из скул (четвёртый зверь — вепрь/медведь)
for sx in (-1, 1):
    b.seg(f"tusk{sx}", (sx * 0.20, -1.66, 2.46), (sx * 0.34, -1.84, 2.24), 0.058, 0.018, bone, "head", 5)
    b.spike(f"tuskTip{sx}", (sx * 0.34, -1.84, 2.24), (sx * 0.40, -1.98, 2.30), 0.030, bone, "head", 5)
# нижняя челюсть
b.ico("jawBase", (0, -1.70, 2.33), (0.18, 0.20, 0.115), hide2, "jaw", 1)
b.seg("jawBone", (0, -1.74, 2.31), (0, -2.21, 2.19), 0.125, 0.062, hide2, "jaw", 6)
b.ico("chin", (0, -2.23, 2.175), (0.07, 0.055, 0.05), hide2, "jaw", 1)
b.ico("mouthIn", (0, -1.94, 2.345), (0.105, 0.24, 0.055), maw, "jaw", 1)
for sx in (-1, 1):
    b.spike(f"canineD{sx}", (sx * 0.072, -2.05, 2.23), (sx * 0.078, -2.05, 2.43), 0.030, bone, "jaw", 5)
    for j in range(3):
        y = -1.86 - j * 0.05
        b.spike(f"toothD{sx}_{j}", (sx * 0.085, y, 2.31 - j * 0.015), (sx * 0.085, y, 2.45 - j * 0.015), 0.020, bone, "jaw", 4)
# уши (собачьи) — кости earL/earR
for sx, bn in ((1, "earL"), (-1, "earR")):
    b.seg(f"earBase{sx}", (sx * 0.18, -1.55, 2.72), (sx * 0.27, -1.40, 3.06), 0.105, 0.018, mane, bn, 5)
    b.seg(f"earIn{sx}", (sx * 0.19, -1.57, 2.76), (sx * 0.25, -1.46, 2.98), 0.052, 0.010, hide2, bn, 4)
# рога (костяные, витые)
for sx in (-1, 1):
    p0 = (sx * 0.12, -1.62, 2.80)
    p1 = (sx * 0.28, -1.48, 3.12)
    p2 = (sx * 0.40, -1.24, 3.38)
    p3 = (sx * 0.30, -1.02, 3.44)
    b.seg(f"hornA{sx}", p0, p1, 0.086, 0.060, bone, "head", 6)
    b.seg(f"hornB{sx}", p1, p2, 0.060, 0.038, bone, "head", 6)
    b.seg(f"hornC{sx}", p2, p3, 0.038, 0.008, bone, "head", 5)
    b.spike(f"hornTine{sx}", p1, (sx * 0.48, -1.42, 3.24), 0.036, bone, "head", 5)
    b.spike(f"hornTine2{sx}", p2, (sx * 0.56, -1.20, 3.30), 0.028, bone, "head", 5)
    # костяные нащечные шипы — силуэт головы становится шире и агрессивнее
    b.spike(f"cheekSpikeA{sx}", (sx * 0.22, -1.70, 2.55), (sx * 0.44, -1.74, 2.68), 0.050, bone, "head", 5)
    b.spike(f"cheekSpikeB{sx}", (sx * 0.20, -1.84, 2.46), (sx * 0.38, -1.96, 2.52), 0.038, bone, "head", 5)
    for j in range(2):
        y = -2.08 - j * 0.07
        b.spike(f"toothU2_{sx}_{j}", (sx * 0.115, y, 2.34 - j * 0.02), (sx * 0.115, y, 2.20 - j * 0.02), 0.020, bone, "head", 4)
# трещины-угольки на морде
b.ico("muzzleEmberL", (0.10, -2.02, 2.52), (0.03, 0.10, 0.035), ember, "head", 1, rot=(0, 0, 18))
b.ico("muzzleEmberR", (-0.10, -2.02, 2.52), (0.03, 0.10, 0.035), ember, "head", 1, rot=(0, 0, -18))

# Обруч последнего короля. Коронка и личина двигаются вместе с головой.
gold = mat("OldGold", (.48,.23,.054), .34, metal=.73)
bronze = mat("Verdigris", (.085,.12,.105), .52, metal=.52)
def point(i,z):
    a=math.pi*i/12
    return (.30*math.sin(a),-1.6-.318*math.cos(a),z)
for i in range(24):
    for j,z in enumerate([2.735,2.77,2.811]):
        b.seg(f"band{i}_{j}",point(i,z),point(i+1,z),.024,.024,bronze if j==1 else gold,"head")
    if i%3==0:
        tip=point(i,2.975 if i else 3.12)
        b.spike(f"crown{i}",point(i,2.79),tip,.073,gold,"head",4)
        b.ico(f"ruby{i}",tip,(.027,.027,.035),ember,"head")
    else:
        b.ico(f"rivet{i}",point(i,2.77),(.031,.031,.034),gold,"head")
b.seg("chanfron",(0,-1.89,2.67),(0,-2.31,2.41),.15,.095,bronze,"head",10)
b.seg("crest",(0,-1.966,2.805),(0,-2.368,2.496),.029,.012,gold,"head",6)
for s in [-1,1]:
    b.seg(f"brow{s}",(0,-1.96,2.735),(s*.31,-1.76,2.68),.048,.029,gold,"head")
    b.seg(f"cheekplate{s}",(s*.27,-1.78,2.53),(s*.105,-2.27,2.43),.055,.019,gold,"head")
    for j in range(7):
        y=-1.96-j*.05
        b.ico(f"stud{s}_{j}",(s*(.113-.006*j),y,2.698-j*.036),(.016,.017,.016),gold,"head")
    for j in range(13):
        for k in range(3):
            y=-1.32+j*.07
            z=2.49-.039*j-.12*k
            x=s*(.21+.027*j+.041*k)
            b.spike(f"ruff{s}_{j}_{k}",(x,y,z),(x*1.35,y+.16,z-.28-.08*math.sin(j)),.092,mane if (j+k)%3 else hide,"neck" if j<5 else "chest",5)
    for i in range(9):
        x=s*(.39+i*.046)
        b.ico(f"pelt{s}_{i}",(x,-.55,1.97-i*.044),(.135,.34,.15),hide,"chest",2)
        b.spike(f"tip{s}_{i}",(x,-.67,1.95-i*.044),(x*1.18,-.63,1.53-i*.044),.109,mane,"chest",6)

# ---------- передние лапы (медвежьи) ----------
for sx, side in ((1, "L"), (-1, "R")):
    up, lo, pw = f"F{side}_upper", f"F{side}_lower", f"F{side}_paw"
    b.seg(f"Fup{side}", (sx * 0.54, -0.55, 1.62), (sx * 0.68, -0.59, 1.04), 0.235, 0.165, hide, up, 7)
    b.ico(f"Felbow{side}", (sx * 0.68, -0.58, 1.04), (0.19, 0.19, 0.19), hide, up, 1)
    b.seg(f"Flow{side}", (sx * 0.68, -0.60, 1.04), (sx * 0.68, -0.86, 0.44), 0.17, 0.13, hide2, lo, 7)
    # лохмы на локте
    for j in range(3):
        b.spike(f"Ffur{side}_{j}", (sx * 0.70, -0.56 - j * 0.03, 1.10 - j * 0.10), (sx * 0.86, -0.40 - j * 0.04, 0.98 - j * 0.10), 0.06, mane, up, 4)
    b.ico(f"Fpaw{side}", (sx * 0.68, -0.93, 0.24), (0.20, 0.27, 0.145), hide2, pw, 2)
    # 4 длинных когтя
    for j, dx in enumerate((-0.125, -0.042, 0.042, 0.125)):
        b.spike(f"Fclaw{side}_{j}", (sx * 0.68 + dx, -1.06, 0.17), (sx * 0.68 + dx * 1.3, -1.34 - (0.03 if j in (0, 3) else 0), 0.055), 0.036, bone, pw, 4)
    # кистевые шипы
    b.spike(f"Fspur{side}", (sx * 0.68, -0.96, 0.34), (sx * 0.86, -0.90, 0.46), 0.045, bone, lo, 4)

# ---------- задние ноги (лошадиные) ----------
for sx, side in ((1, "L"), (-1, "R")):
    up, lo, hf = f"B{side}_upper", f"B{side}_lower", f"B{side}_hoof"
    b.seg(f"Bup{side}", (sx * 0.48, 0.68, 1.30), (sx * 0.52, 0.82, 0.84), 0.22, 0.13, hide, up, 7)
    b.ico(f"Bhock{side}", (sx * 0.52, 0.82, 0.84), (0.15, 0.16, 0.16), hide, up, 1)
    b.seg(f"Blow{side}", (sx * 0.52, 0.82, 0.82), (sx * 0.52, 0.66, 0.34), 0.105, 0.075, hide2, lo, 6)
    b.ico(f"Bfets{side}", (sx * 0.52, 0.66, 0.32), (0.10, 0.115, 0.10), hide2, lo, 1)
    b.cyl(f"Bhoof{side}", (sx * 0.52, 0.63, 0.125), 0.135, 0.25, hoof, hf, rot=(0, 0, 0), verts=7, radius2=0.115)
    b.ico(f"Bfeather{side}", (sx * 0.52, 0.84, 0.66), (0.16, 0.19, 0.24), mane, up, 1)
    # шпоры на скакательном суставе
    b.spike(f"Bspur{side}", (sx * 0.52, 0.92, 0.80), (sx * 0.52, 1.12, 0.92), 0.045, bone, up, 4)

# ---------- хвост (собачий) ----------
b.seg("tailA", (0, 1.10, 1.56), (0, 1.55, 1.74), 0.11, 0.09, hide, "tail1", 6)
b.ico("tail1j", (0, 1.55, 1.74), (0.10, 0.12, 0.10), hide, "tail1", 1)
b.seg("tailB", (0, 1.55, 1.74), (0, 1.98, 1.55), 0.09, 0.062, hide, "tail2", 6)
b.ico("tail2j", (0, 1.98, 1.55), (0.08, 0.09, 0.08), hide, "tail2", 1)
b.seg("tailC", (0, 1.98, 1.55), (0, 2.16, 1.16), 0.062, 0.036, hide2, "tail3", 5)
b.spike("tailTuft", (0, 2.16, 1.16), (0, 2.26, 0.80), 0.075, mane, "tail3", 5)
for j in range(3):
    b.spike(f"tailSpike{j}", (0, 1.48 + j * 0.22, 1.82 - j * 0.10), (0, 1.52 + j * 0.22, 2.02 - j * 0.10), 0.04, bone, "tail1" if j == 0 else "tail2" if j == 1 else "tail3", 4)

# ---------- обрывки цепей на шее ----------
for sx, n, bx in ((1, 5, 0.27), (-1, 3, -0.25)):
    for i in range(n):
        z = 1.96 - i * 0.145
        x = bx + sx * (0.05 * math.sin(i * 1.3) + i * 0.02)
        y = -1.03 - 0.02 * i
        b.torus(f"chain{sx}_{i}", (x, y, z), 0.072, 0.022, iron, "neck" if i < 2 else "chest", rot=(90 if i % 2 else 0, 0, 35 * sx), maj_seg=8, min_seg=5)
# ошейник-обруч на шее (разорванное кольцо)
b.torus("collar", (0, -1.02, 2.02), 0.40, 0.035, iron, "neck", rot=(62, 0, 0), maj_seg=12, min_seg=5)

mesh = b.finalize()

# ---------- скелет ----------
bones = [
    ("root", (0, 0, 0), (0, 0, 0.35), None, False),
    ("body", (0, 0.75, 1.35), (0, 0.0, 1.50), "root", True),
    ("chest", (0, 0.0, 1.50), (0, -0.75, 1.82), "body", True),
    ("neck", (0, -0.96, 1.94), (0, -1.34, 2.40), "chest", True),
    ("head", (0, -1.36, 2.46), (0, -2.15, 2.42), "neck", True),
    ("jaw", (0, -1.62, 2.36), (0, -2.20, 2.22), "head", True),
    ("earL", (0.18, -1.55, 2.72), (0.27, -1.40, 3.06), "head", True),
    ("earR", (-0.18, -1.55, 2.72), (-0.27, -1.40, 3.06), "head", True),
    ("tail1", (0, 1.05, 1.52), (0, 1.55, 1.74), "body", True),
    ("tail2", (0, 1.55, 1.74), (0, 1.98, 1.55), "tail1", True),
    ("tail3", (0, 1.98, 1.55), (0, 2.16, 1.16), "tail2", True),
    ("FL_upper", (0.54, -0.55, 1.62), (0.68, -0.59, 1.04), "chest", True),
    ("FL_lower", (0.68, -0.59, 1.04), (0.68, -0.88, 0.38), "FL_upper", True),
    ("FL_paw", (0.68, -0.88, 0.38), (0.68, -1.15, 0.14), "FL_lower", True),
    ("FR_upper", (-0.54, -0.55, 1.62), (-0.68, -0.59, 1.04), "chest", True),
    ("FR_lower", (-0.68, -0.59, 1.04), (-0.68, -0.88, 0.38), "FR_upper", True),
    ("FR_paw", (-0.68, -0.88, 0.38), (-0.68, -1.15, 0.14), "FR_lower", True),
    ("BL_upper", (0.48, 0.68, 1.30), (0.52, 0.82, 0.82), "body", True),
    ("BL_lower", (0.52, 0.82, 0.82), (0.52, 0.65, 0.25), "BL_upper", True),
    ("BL_hoof", (0.52, 0.65, 0.25), (0.52, 0.60, 0.0), "BL_lower", True),
    ("BR_upper", (-0.48, 0.68, 1.30), (-0.52, 0.82, 0.82), "body", True),
    ("BR_lower", (-0.52, 0.82, 0.82), (-0.52, 0.65, 0.25), "BR_upper", True),
    ("BR_hoof", (-0.52, 0.65, 0.25), (-0.52, 0.60, 0.0), "BR_lower", True),
]
arm = make_armature("ChimeraRig", bones)
bind(mesh, arm)

# ---------- действия ----------
NEUTRAL = {bn: {"rot": (0, 0, 0)} for bn, *_ in bones}
def neutral_frame():
    return [(bn, {"rot": (0, 0, 0)}) for bn, *_ in bones]

def pose(**kw):
    """pose(FL_upper=(-20,0,0), root_loc=(0,0.03,0)) — rot degrees."""
    out = []
    for k, v in kw.items():
        if k.endswith("_loc"):
            out.append((k[:-4], {"loc": v}))
        elif k.endswith("_scale"):
            out.append((k[:-6], {"scale": v}))
        else:
            out.append((k, {"rot": v}))
    return out

def merged(*parts):
    d = {}
    for p in parts:
        for bn, tr in p:
            d.setdefault(bn, {}).update(tr)
    return [(bn, tr) for bn, tr in d.items()]

IDLE_BASE = neutral_frame()

def A_idle():
    return {
        1: merged(IDLE_BASE, pose(root_loc=(0, 0, 0), chest=(0, 0, 0), head=(0, 0, 0))),
        13: merged(IDLE_BASE, pose(root_loc=(0, 0.03, 0), chest=(2.5, 0, 0), neck=(-1, 0, 1.5), head=(-4, 0, 2), jaw=(3, 0, 0), tail1=(0, 0, 7), tail2=(0, 0, 9), tail3=(0, 0, 6), earL=(0, 0, -5), earR=(0, 0, 5))),
        25: merged(IDLE_BASE, pose(root_loc=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(1, 0, 0), jaw=(0, 0, 0), tail1=(0, 0, 0), tail2=(0, 0, 0), tail3=(0, 0, 0), earL=(0, 0, 0), earR=(0, 0, 0))),
        37: merged(IDLE_BASE, pose(root_loc=(0, 0.02, 0), chest=(-1.5, 0, 0), neck=(1, 0, -1.5), head=(3, 0, -2), jaw=(5, 0, 0), tail1=(0, 0, -7), tail2=(0, 0, -9), tail3=(0, 0, -6), earL=(0, 0, 4), earR=(0, 0, -4))),
        49: merged(IDLE_BASE, pose(root_loc=(0, 0, 0), chest=(0, 0, 0), head=(0, 0, 0))),
    }

def gait(period, u_amp, l_amp, fold, bob, lean, tail_amp, head_pitch):
    half = period // 2
    q = period // 4
    def contact(sign):
        return merged(IDLE_BASE, pose(
            root_loc=(0, -bob, 0),
            chest=(lean, 0, sign * 3), neck=(-lean * 0.4, 0, 0), head=(head_pitch, 0, -sign * 2), jaw=(6 if lean > 3 else 3, 0, 0),
            FL_upper=(-u_amp * sign - (8 if lean > 3 else 0), 0, 0), FL_lower=(l_amp * sign + fold * 0.25, 0, 0), FL_paw=(-l_amp * sign * 0.4, 0, 0),
            FR_upper=(u_amp * sign - (8 if lean > 3 else 0), 0, 0), FR_lower=(-l_amp * sign + fold * 0.25, 0, 0), FR_paw=(l_amp * sign * 0.4, 0, 0),
            BL_upper=(u_amp * 0.9 * sign + (10 if lean > 3 else 0), 0, 0), BL_lower=(-l_amp * 0.7 * sign + fold * 0.15, 0, 0), BL_hoof=(l_amp * 0.3 * sign, 0, 0),
            BR_upper=(-u_amp * 0.9 * sign + (10 if lean > 3 else 0), 0, 0), BR_lower=(l_amp * 0.7 * sign + fold * 0.15, 0, 0), BR_hoof=(-l_amp * 0.3 * sign, 0, 0),
            tail1=(0, 0, tail_amp), tail2=(0, 0, tail_amp * 1.2), tail3=(0, 0, tail_amp * 0.8),
            earL=(0, 0, -4 * sign), earR=(0, 0, 4 * sign),
        ))
    def passing(sign):
        return merged(IDLE_BASE, pose(
            root_loc=(0, bob, 0),
            chest=(lean * 0.5, 0, 0), neck=(0, 0, 0), head=(head_pitch * 0.5, 0, 0), jaw=(4, 0, 0),
            FL_upper=(-u_amp * 0.15 * sign, 0, 0), FL_lower=(fold if sign > 0 else fold * 0.25, 0, 0), FL_paw=(-fold * 0.5 if sign > 0 else 0, 0, 0),
            FR_upper=(u_amp * 0.15 * sign, 0, 0), FR_lower=(fold if sign < 0 else fold * 0.25, 0, 0), FR_paw=(-fold * 0.5 if sign < 0 else 0, 0, 0),
            BL_upper=(u_amp * 0.15 * sign, 0, 0), BL_lower=(fold * (0.8 if sign < 0 else 0.15), 0, 0), BL_hoof=(-fold * 0.4 if sign < 0 else 0, 0, 0),
            BR_upper=(-u_amp * 0.15 * sign, 0, 0), BR_lower=(fold * (0.8 if sign > 0 else 0.15), 0, 0), BR_hoof=(-fold * 0.4 if sign > 0 else 0, 0, 0),
            tail1=(0, 0, 0), tail2=(0, 0, 0), tail3=(0, 0, 0),
        ))
    return {1: contact(1), 1 + q: passing(1), 1 + half: contact(-1), 1 + half + q: passing(-1), 1 + period: contact(1)}

def A_roar():
    base = merged(IDLE_BASE, pose(root_loc=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), jaw=(0, 0, 0)))
    rear = merged(IDLE_BASE, pose(
        root_loc=(0, -0.03, 0), body=(-6, 0, 0), chest=(-12, 0, 0), neck=(-16, 0, 0), head=(-22, 0, 0), jaw=(34, 0, 0),
        FL_upper=(-12, 0, 0), FL_lower=(12, 0, 0), FR_upper=(-12, 0, 0), FR_lower=(12, 0, 0),
        BL_upper=(8, 0, 0), BL_lower=(-6, 0, 0), BR_upper=(8, 0, 0), BR_lower=(-6, 0, 0),
        tail1=(-18, 0, 0), tail2=(-14, 0, 6), tail3=(-8, 0, 8), earL=(0, 0, -22), earR=(0, 0, 22),
    ))
    shakeA = merged(rear, pose(jaw=(40, 0, 0), head=(-26, 0, 4), chest=(-14, 0, 2), root_loc=(0.015, -0.03, 0)))
    shakeB = merged(rear, pose(jaw=(33, 0, 0), head=(-20, 0, -4), chest=(-10, 0, -2), root_loc=(-0.015, -0.03, 0)))
    return {1: base, 7: rear, 12: shakeA, 18: shakeB, 24: shakeA, 30: base}

def A_swipe():
    base = merged(IDLE_BASE, pose(chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), jaw=(0, 0, 0)))
    wind = merged(IDLE_BASE, pose(body=(-2, 0, -8), chest=(-4, 0, -14), neck=(0, 0, 8), head=(6, 0, 10), jaw=(14, 0, 0),
                                  FR_upper=(-62, 0, -10), FR_lower=(58, 0, 0), FR_paw=(18, 0, 0),
                                  FL_upper=(-6, 0, 0), tail1=(0, 0, -12), tail2=(0, 0, -16)))
    strike = merged(IDLE_BASE, pose(body=(4, 0, 8), chest=(8, 0, 16), neck=(6, 0, -10), head=(16, 0, -12), jaw=(24, 0, 0),
                                    FR_upper=(18, 0, 20), FR_lower=(-28, 0, 0), FR_paw=(-22, 0, 0),
                                    FL_upper=(-14, 0, 0), FL_lower=(10, 0, 0),
                                    BL_upper=(-6, 0, 0), BR_upper=(10, 0, 0), tail1=(0, 0, 14), tail2=(0, 0, 18)))
    recover = merged(IDLE_BASE, pose(chest=(2, 0, 4), head=(4, 0, -2), jaw=(8, 0, 0), FR_upper=(4, 0, 4), FR_lower=(-6, 0, 0)))
    return {1: base, 5: wind, 9: strike, 13: recover, 17: base}

def A_slam():
    base = merged(IDLE_BASE, pose(root_loc=(0, 0, 0), body=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), jaw=(0, 0, 0)))
    rear = merged(IDLE_BASE, pose(root_loc=(0, 0.10, 0), body=(-10, 0, 0), chest=(-18, 0, 0), neck=(6, 0, 0), head=(-6, 0, 0), jaw=(26, 0, 0),
                                  FL_upper=(-58, 0, 0), FL_lower=(54, 0, 0), FL_paw=(-16, 0, 0),
                                  FR_upper=(-58, 0, 0), FR_lower=(54, 0, 0), FR_paw=(-16, 0, 0),
                                  BL_upper=(16, 0, 0), BL_lower=(-14, 0, 0), BR_upper=(16, 0, 0), BR_lower=(-14, 0, 0), tail1=(-20, 0, 0)))
    smash = merged(IDLE_BASE, pose(root_loc=(0, -0.07, 0), body=(8, 0, 0), chest=(14, 0, 0), neck=(12, 0, 0), head=(14, 0, 0), jaw=(22, 0, 0),
                                   FL_upper=(12, 0, 0), FL_lower=(-6, 0, 0), FL_paw=(10, 0, 0),
                                   FR_upper=(12, 0, 0), FR_lower=(-6, 0, 0), FR_paw=(10, 0, 0),
                                   BL_upper=(-8, 0, 0), BL_lower=(8, 0, 0), BR_upper=(-8, 0, 0), BR_lower=(8, 0, 0), tail1=(10, 0, 0)))
    hold = merged(smash, pose(jaw=(8, 0, 0), chest=(10, 0, 0)))
    return {1: base, 6: rear, 11: smash, 15: hold, 21: base}

def A_leap():
    base = merged(IDLE_BASE, pose(root_loc=(0, 0, 0), chest=(0, 0, 0), FL_upper=(0, 0, 0), FR_upper=(0, 0, 0), BL_upper=(0, 0, 0), BR_upper=(0, 0, 0)))
    crouch = merged(IDLE_BASE, pose(root_loc=(0, -0.10, 0), body=(6, 0, 0), chest=(8, 0, 0), head=(8, 0, 0), jaw=(10, 0, 0),
                                    FL_upper=(-16, 0, 0), FL_lower=(34, 0, 0), FR_upper=(-16, 0, 0), FR_lower=(34, 0, 0),
                                    BL_upper=(14, 0, 0), BL_lower=(-26, 0, 0), BR_upper=(14, 0, 0), BR_lower=(-26, 0, 0), tail1=(14, 0, 0)))
    air = merged(IDLE_BASE, pose(root_loc=(0, 0.14, 0), body=(-8, 0, 0), chest=(-10, 0, 0), head=(-8, 0, 0), jaw=(26, 0, 0),
                                 FL_upper=(-46, 0, 0), FL_lower=(66, 0, 0), FL_paw=(-18, 0, 0),
                                 FR_upper=(-46, 0, 0), FR_lower=(66, 0, 0), FR_paw=(-18, 0, 0),
                                 BL_upper=(38, 0, 0), BL_lower=(-40, 0, 0), BR_upper=(38, 0, 0), BR_lower=(-40, 0, 0),
                                 tail1=(-26, 0, 0), tail2=(-18, 0, 0), tail3=(-12, 0, 0)))
    return {1: base, 4: crouch, 9: air, 14: base}

def A_dash():
    g = gait(12, 40, 26, 40, 0.055, 9, 12, 6)
    return g

def A_dying():
    base = merged(IDLE_BASE, pose(root_loc=(0, 0, 0), root=(0, 0, 0)))
    stagger = merged(IDLE_BASE, pose(root_loc=(0.06, -0.04, 0), root=(-4, 0, 16), body=(6, 12, 0), chest=(8, 10, 0), neck=(10, 0, 0), head=(18, 0, 8), jaw=(28, 0, 0),
                                      FL_upper=(8, 0, 0), FR_upper=(-18, 0, 0), FR_lower=(26, 0, 0), tail1=(0, 0, -18)))
    fall = merged(IDLE_BASE, pose(root_loc=(0.10, -0.42, 0), root=(-6, 0, 64), body=(4, 24, 0), chest=(6, 16, 0), neck=(8, 10, 0), head=(16, 0, 12), jaw=(22, 0, 0),
                                  FL_upper=(-12, 0, 0), FL_lower=(38, 0, 0), FR_upper=(-24, 0, 0), FR_lower=(48, 0, 0),
                                  BL_upper=(20, 0, 0), BL_lower=(-30, 0, 0), BR_upper=(28, 0, 0), BR_lower=(-38, 0, 0),
                                  tail1=(0, 0, 22), tail2=(0, 0, 26), tail3=(0, 0, 18), earL=(0, 0, -18), earR=(0, 0, 18)))
    dead = merged(fall, pose(root_loc=(0.12, -0.50, 0), root=(-6, 0, 74), head=(13, 0, 10), jaw=(12, 0, 0), neck=(6, 8, 0)))
    return {1: base, 10: stagger, 24: fall, 32: dead, 42: dead}

actions = {
    "Idle": A_idle(),
    "Walk": gait(24, 24, 16, 34, 0.035, 2, 8, 4),
    "Run": gait(16, 38, 24, 46, 0.06, 7, 13, 7),
    "Dash": A_dash(),
    "Roar": A_roar(),
    "Swipe": A_swipe(),
    "Slam": A_slam(),
    "Leap": A_leap(),
    "Dying": A_dying(),
}
make_actions(arm, actions)
export_glb([arm, mesh], OUT)

# статистика
tris = sum(len(p.vertices) - 2 for p in mesh.data.polygons)
print("STATS verts:", len(mesh.data.vertices), "polys:", len(mesh.data.polygons), "tris:", tris, "materials:", len(mesh.data.materials))
