# Враги HBD 0.4.0: Тень (shadow.glb), Гончая (hound.glb), Страж (guard.glb).
# Запуск: Blender -b --python tools/blender/build_enemies.py
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

HERE = os.path.dirname(os.path.abspath(__file__))
OUTDIR = os.path.abspath(os.path.join(HERE, "..", "..", "native", "assets", "models"))
DEG = math.pi / 180.0

def neutral(arm):
    return [(bn, {"rot": (0, 0, 0)}) for bn in arm.pose.bones.keys()]

def merged(base, **kw):
    d = {bn: dict(tr) for bn, tr in base}
    for k, v in kw.items():
        if k.endswith("_loc"):
            d.setdefault(k[:-4], {}).update({"loc": v})
        else:
            d.setdefault(k, {}).update({"rot": v})
    return [(bn, tr) for bn, tr in d.items()]

# =====================================================================
# ГОНЧАЯ
# =====================================================================
def build_hound():
    reset()
    fur = mat("HoundFur", (0.030, 0.021, 0.016), 0.9)
    fur2 = mat("HoundFurLight", (0.070, 0.045, 0.030), 0.85)
    bone = mat("HoundBone", (0.25, 0.20, 0.14), 0.62)
    maw = mat("HoundMaw", (0.20, 0.022, 0.024), 0.42)
    eye = mat("HoundEye", (0.85, 0.20, 0.04), 0.3, emit=(1.0, 0.28, 0.04), emit_strength=3.2)
    iron = mat("HoundIron", (0.055, 0.05, 0.046), 0.42, metal=0.85)

    b = Builder("HoundMesh")
    # корпус
    b.ico("ribsBody", (0, 0.02, 0.84), (0.235, 0.47, 0.25), fur, "body", 2)
    b.ico("belly", (0, 0.05, 0.72), (0.19, 0.36, 0.17), fur2, "body", 1)
    b.ico("shoulder", (0, -0.34, 0.94), (0.245, 0.23, 0.27), fur, "body", 2)
    b.ico("haunch", (0, 0.40, 0.84), (0.215, 0.25, 0.25), fur, "body", 1)
    # позвоночник + рёбра
    for i in range(6):
        y = -0.32 + i * 0.145
        z = 1.06 - abs(i - 2) * 0.026
        b.spike(f"spine{i}", (0, y, z - 0.10), (0, y + 0.04, z + 0.13 - i * 0.008), 0.045, bone if i % 2 else fur, "body", 4)
    for sx in (-1, 1):
        for i in range(4):
            y = -0.25 + i * 0.14
            b.seg(f"ribA{sx}_{i}", (sx * 0.16, y, 0.98 - abs(i - 1) * 0.02), (sx * 0.265, y + 0.01, 0.82), 0.026, 0.020, bone, "body", 4)
            b.seg(f"ribB{sx}_{i}", (sx * 0.265, y + 0.01, 0.82), (sx * 0.18, y + 0.04, 0.66), 0.020, 0.012, bone, "body", 4)
    # шея
    b.seg("neck", (0, -0.36, 0.95), (0, -0.66, 1.08), 0.185, 0.135, fur, "neck", 7)
    for i in range(4):
        b.spike(f"ruff{i}", (0, -0.38 - i * 0.07, 1.08 - i * 0.005), (0, -0.32 - i * 0.07, 1.25), 0.055, fur, "neck", 4)
    # голова
    b.ico("skull", (0, -0.76, 1.085), (0.155, 0.21, 0.165), fur, "head", 2)
    b.seg("snout", (0, -0.86, 1.04), (0, -1.22, 0.92), 0.11, 0.058, fur2, "head", 6)
    b.ico("nose", (0, -1.225, 0.915), (0.045, 0.035, 0.035), maw, "head", 1)
    for sx in (-1, 1):
        b.ico(f"brow{sx}", (sx * 0.09, -0.88, 1.14), (0.065, 0.10, 0.05), fur, "head", 1, rot=(0, 0, sx * 14))
        b.ico(f"eye{sx}", (sx * 0.088, -0.93, 1.115), (0.030, 0.030, 0.030), eye, "head", 2)
        b.spike(f"fangU{sx}", (sx * 0.055, -1.04, 0.97), (sx * 0.058, -1.05, 0.80), 0.026, bone, "head", 4)
        b.spike(f"toothU{sx}a", (sx * 0.050, -1.12, 0.94), (sx * 0.050, -1.125, 0.86), 0.017, bone, "head", 4)
        b.spike(f"toothU{sx}b", (sx * 0.043, -1.18, 0.925), (sx * 0.043, -1.185, 0.865), 0.014, bone, "head", 4)
        # уши
        b.seg(f"ear{sx}", (sx * 0.095, -0.68, 1.20), (sx * 0.17, -0.55, 1.43), 0.068, 0.012, fur, "head", 4)
    # нижняя челюсть
    b.ico("jawBase", (0, -0.84, 0.955), (0.10, 0.13, 0.07), fur, "jaw", 1)
    b.seg("jaw", (0, -0.86, 0.95), (0, -1.19, 0.845), 0.065, 0.038, fur2, "jaw", 5)
    b.ico("mawIn", (0, -1.0, 0.975), (0.055, 0.14, 0.035), maw, "jaw", 1)
    for sx in (-1, 1):
        b.spike(f"fangD{sx}", (sx * 0.048, -1.09, 0.90), (sx * 0.05, -1.09, 1.035), 0.021, bone, "jaw", 4)
    # ошейник с шипами
    b.torus("collar", (0, -0.48, 1.01), 0.19, 0.028, iron, "neck", rot=(70, 0, 0), maj_seg=10, min_seg=5)
    for sx in (-0.13, 0.0, 0.13):
        b.spike(f"cSpike{sx}", (sx, -0.47, 1.17 - abs(sx) * 0.35), (sx * 1.25, -0.47, 1.32 - abs(sx) * 0.35), 0.032, iron, "neck", 4)
    # хвост
    b.seg("tailA", (0, 0.58, 0.92), (0, 0.82, 1.06), 0.072, 0.058, fur, "tail1", 5)
    b.seg("tailB", (0, 0.82, 1.06), (0, 1.00, 0.98), 0.058, 0.034, fur, "tail2", 5)
    b.spike("tailTip", (0, 1.00, 0.98), (0, 1.13, 0.84), 0.045, fur2, "tail2", 4)
    # лапы
    for sx, side in ((1, "L"), (-1, "R")):
        # передние
        b.seg(f"Fup{side}", (sx * 0.155, -0.32, 0.80), (sx * 0.17, -0.36, 0.46), 0.075, 0.05, fur, f"F{side}_upper", 6)
        b.ico(f"Fel{side}", (sx * 0.17, -0.36, 0.46), (0.058, 0.062, 0.06), fur2, f"F{side}_upper", 1)
        b.seg(f"Flo{side}", (sx * 0.17, -0.36, 0.46), (sx * 0.17, -0.42, 0.14), 0.048, 0.034, fur2, f"F{side}_lower", 5)
        b.ico(f"Fpaw{side}", (sx * 0.17, -0.48, 0.07), (0.075, 0.115, 0.055), fur, f"F{side}_lower", 1)
        for j, dx in enumerate((-0.045, 0, 0.045)):
            b.spike(f"Fclaw{side}_{j}", (sx * 0.17 + dx, -0.56, 0.06), (sx * 0.17 + dx * 1.4, -0.70, 0.015), 0.018, bone, f"F{side}_lower", 4)
        # задние
        b.seg(f"Bup{side}", (sx * 0.15, 0.42, 0.82), (sx * 0.17, 0.50, 0.48), 0.088, 0.052, fur, f"B{side}_upper", 6)
        b.ico(f"Bkn{side}", (sx * 0.17, 0.50, 0.48), (0.058, 0.065, 0.06), fur2, f"B{side}_upper", 1)
        b.seg(f"Blo{side}", (sx * 0.17, 0.50, 0.48), (sx * 0.17, 0.40, 0.14), 0.048, 0.034, fur2, f"B{side}_lower", 5)
        b.ico(f"Bpaw{side}", (sx * 0.17, 0.35, 0.07), (0.075, 0.115, 0.055), fur, f"B{side}_lower", 1)
    mesh = b.finalize()
    bones = [
        ("root", (0, 0, 0), (0, 0, 0.3), None, False),
        ("body", (0, 0.35, 0.85), (0, -0.3, 0.88), "root", True),
        ("neck", (0, -0.36, 0.95), (0, -0.64, 1.08), "body", True),
        ("head", (0, -0.66, 1.08), (0, -1.1, 0.96), "neck", True),
        ("jaw", (0, -0.85, 0.94), (0, -1.18, 0.84), "head", True),
        ("tail1", (0, 0.55, 0.9), (0, 0.82, 1.06), "body", True),
        ("tail2", (0, 0.82, 1.06), (0, 1.06, 0.9), "tail1", True),
        ("FL_upper", (0.155, -0.32, 0.80), (0.17, -0.36, 0.46), "body", True),
        ("FL_lower", (0.17, -0.36, 0.46), (0.17, -0.46, 0.07), "FL_upper", True),
        ("FR_upper", (-0.155, -0.32, 0.80), (-0.17, -0.36, 0.46), "body", True),
        ("FR_lower", (-0.17, -0.36, 0.46), (-0.17, -0.46, 0.07), "FR_upper", True),
        ("BL_upper", (0.15, 0.42, 0.82), (0.17, 0.50, 0.48), "body", True),
        ("BL_lower", (0.17, 0.50, 0.48), (0.17, 0.37, 0.07), "BL_upper", True),
        ("BR_upper", (-0.15, 0.42, 0.82), (-0.17, 0.50, 0.48), "body", True),
        ("BR_lower", (-0.17, 0.50, 0.48), (-0.17, 0.37, 0.07), "BR_upper", True),
    ]
    arm = make_armature("HoundRig", bones)
    bind(mesh, arm)
    base = neutral(arm)
    def gait(period, u, l, fold, bob, tail):
        q = period // 4
        def c(sign):
            return merged(base, root_loc=(0, -bob, 0), body=(0, 0, sign * 2), head=(2, 0, -sign * 2), jaw=(6, 0, 0),
                          FL_upper=(-u * sign, 0, 0), FL_lower=(l * sign + fold * 0.3, 0, 0),
                          FR_upper=(u * sign, 0, 0), FR_lower=(-l * sign + fold * 0.3, 0, 0),
                          BL_upper=(u * 0.9 * sign, 0, 0), BL_lower=(-l * 0.8 * sign + fold * 0.2, 0, 0),
                          BR_upper=(-u * 0.9 * sign, 0, 0), BR_lower=(l * 0.8 * sign + fold * 0.2, 0, 0),
                          tail1=(0, 0, tail * sign), tail2=(0, 0, tail * 1.3 * sign))
        def p(sign):
            return merged(base, root_loc=(0, bob, 0), head=(1, 0, 0), jaw=(4, 0, 0),
                          FL_upper=(-u * 0.1 * sign, 0, 0), FL_lower=(fold if sign > 0 else fold * 0.25, 0, 0),
                          FR_upper=(u * 0.1 * sign, 0, 0), FR_lower=(fold if sign < 0 else fold * 0.25, 0, 0),
                          BL_upper=(u * 0.1 * sign, 0, 0), BL_lower=(fold * (0.8 if sign < 0 else 0.2), 0, 0),
                          BR_upper=(-u * 0.1 * sign, 0, 0), BR_lower=(fold * (0.8 if sign > 0 else 0.2), 0, 0))
        return {1: c(1), 1 + q: p(1), 1 + period // 2: c(-1), 1 + period // 2 + q: p(-1), 1 + period: c(1)}
    actions = {
        "Idle": {
            1: merged(base, root_loc=(0, 0, 0), head=(0, 0, 0), tail1=(0, 0, 0), tail2=(0, 0, 0)),
            15: merged(base, root_loc=(0, 0.015, 0), body=(1.5, 0, 0), head=(-3, 0, 4), jaw=(5, 0, 0), tail1=(0, 0, 9), tail2=(0, 0, 12)),
            30: merged(base, root_loc=(0, 0, 0), body=(0, 0, 0), head=(2, 0, -3), jaw=(2, 0, 0), tail1=(0, 0, -6), tail2=(0, 0, -9)),
            45: merged(base, root_loc=(0, 0.012, 0), head=(-2, 0, -4), jaw=(6, 0, 0), tail1=(0, 0, 6), tail2=(0, 0, 8)),
            61: merged(base, root_loc=(0, 0, 0), head=(0, 0, 0), tail1=(0, 0, 0), tail2=(0, 0, 0)),
        },
        "Move": gait(24, 26, 16, 32, 0.03, 9),
        "Run": gait(14, 42, 26, 48, 0.06, 14),
        "Crouch": {
            1: merged(base, root_loc=(0, 0, 0), body=(0, 0, 0), head=(0, 0, 0), jaw=(0, 0, 0)),
            7: merged(base, root_loc=(0, -0.14, 0), body=(9, 0, 0), neck=(8, 0, 0), head=(16, 0, 0), jaw=(26, 0, 0),
                      FL_upper=(-22, 0, 0), FL_lower=(44, 0, 0), FR_upper=(-22, 0, 0), FR_lower=(44, 0, 0),
                      BL_upper=(20, 0, 0), BL_lower=(-34, 0, 0), BR_upper=(20, 0, 0), BR_lower=(-34, 0, 0), tail1=(-16, 0, 0)),
            12: merged(base, root_loc=(0, -0.16, 0), body=(11, 0, 0), neck=(10, 0, 0), head=(20, 0, 0), jaw=(32, 0, 0),
                       FL_upper=(-26, 0, 0), FL_lower=(50, 0, 0), FR_upper=(-26, 0, 0), FR_lower=(50, 0, 0),
                       BL_upper=(24, 0, 0), BL_lower=(-40, 0, 0), BR_upper=(24, 0, 0), BR_lower=(-40, 0, 0), tail1=(-20, 0, 0)),
        },
        "Lunge": {
            1: merged(base, root_loc=(0, -0.1, 0), body=(6, 0, 0), head=(10, 0, 0), jaw=(22, 0, 0)),
            5: merged(base, root_loc=(0, 0.16, 0), body=(-8, 0, 0), neck=(-6, 0, 0), head=(-8, 0, 0), jaw=(40, 0, 0),
                      FL_upper=(-48, 0, 0), FL_lower=(20, 0, 0), FR_upper=(-48, 0, 0), FR_lower=(20, 0, 0),
                      BL_upper=(42, 0, 0), BL_lower=(-16, 0, 0), BR_upper=(42, 0, 0), BR_lower=(-16, 0, 0), tail1=(-24, 0, 0)),
            9: merged(base, root_loc=(0, 0.10, 0), body=(-4, 0, 0), head=(4, 0, 0), jaw=(28, 0, 0),
                      FL_upper=(-28, 0, 0), FR_upper=(-28, 0, 0), BL_upper=(24, 0, 0), BR_upper=(24, 0, 0), tail1=(-12, 0, 0)),
            14: merged(base, root_loc=(0, 0, 0), body=(0, 0, 0), head=(0, 0, 0), jaw=(8, 0, 0)),
            22: merged(base, root_loc=(0, 0, 0), body=(0, 0, 0), head=(0, 0, 0), jaw=(0, 0, 0)),
        },
        "Recover": {
            1: merged(base, root_loc=(0, 0.02, 0), head=(-10, 10, 0), jaw=(14, 0, 0)),
            6: merged(base, root_loc=(0, 0, 0), head=(10, -12, 3), jaw=(8, 0, 0)),
            12: merged(base, root_loc=(0, 0, 0), head=(-4, 6, 0), jaw=(4, 0, 0)),
            18: merged(base, root_loc=(0, 0, 0), head=(0, 0, 0), jaw=(0, 0, 0)),
        },
    }
    make_actions(arm, actions)
    export_glb([arm, mesh], os.path.join(OUTDIR, "hound.glb"))
    print("HOUND tris:", sum(len(p.vertices) - 2 for p in mesh.data.polygons))

# =====================================================================
# ТЕНЬ (призрачный дух в капюшоне)
# =====================================================================
def build_shadow(frost=False):
    reset()
    cloak = mat("ShadowCloak", (0.020, 0.017, 0.036), 0.92)
    cloak2 = mat("ShadowCloakLight", (0.050, 0.042, 0.086), 0.88)
    void = mat("ShadowVoid", (0.004, 0.003, 0.008), 0.95)
    bone = mat("ShadowBone", (0.24, 0.21, 0.16), 0.62)
    eye = mat("ShadowEye", (0.48, 0.30, 0.9), 0.3, emit=(0.52, 0.30, 1.0), emit_strength=3.0)
    wisp = mat("ShadowWisp", (0.10, 0.05, 0.22), 0.6, emit=(0.35, 0.16, 0.85), emit_strength=2.2)

    if frost:
        cloak = mat("PolarNight", (.018,.054,.12),.51,.18)
        cloak2 = mat("Rime", (.08,.28,.42),.34,.32)
        bone = mat("Ice", (.39,.71,.83),.2,.43)
        eye = mat("ColdFire", (.1,.86,1),.23,emit=(.12,.8,1),emit_strength=2.2)
    b = Builder("Wraith" if frost else "ShadowMesh")
    if frost:
        for i in range(-5,6):
            a=i*.275
            x,z=math.sin(a),math.cos(a)
            b.spike("Corona",(.178*x,.045,1.73+.19*z),(.43*x,.11,1.73+(.57-.04*(i%2))*z),.056, bone if i%2 else cloak2,"head",5)
        for side in (-1,1):
            for i in range(5):
                x=side*(.18+i*.052)
                b.spike("IceWing",(x,.14,1.43),(x*1.7,.35,1.96-i*.084),.085,cloak2 if i%2 else bone,"chest",5)
                b.seg("Mask",(side*(.015+.028*i),-.185,1.71-i*.008),(side*.012,-.203,1.51+i*.024),.017,.006,bone,"head",5)
            b.seg("Brow",(0,-.209,1.74),(side*.172,-.152,1.84),.02,.04,bone,"head",5)
            for i in range(4):
                b.seg("Ribs",(0,-.165,1.16+i*.061),(side*.255,-.114,1.25+i*.06),.011,.023,bone,"chest",5)
        b.ico("Heart",(0,-.165,1.28),(.062,.066,.117),eye,"chest",1)
        b.torus("Cage",(0,-.155,1.28),.129,.016,cloak2,"chest",rot=(90,0,0),maj_seg=12,min_seg=4)
    # балахон: торс
    b.ico("chest", (0, 0.08, 1.22), (0.30, 0.22, 0.36), cloak, "chest", 2)
    b.ico("shoulders", (0, 0.07, 1.45), (0.37, 0.25, 0.20), cloak, "chest", 2)
    b.ico("hoodBase", (0, 0.06, 1.64), (0.245, 0.24, 0.30), cloak, "head", 2)
    b.ico("hoodPeak", (0, 0.22, 1.86), (0.16, 0.24, 0.20), cloak, "head", 1, rot=(-18, 0, 0))
    b.seg("hoodTail", (0, 0.28, 1.92), (0, 0.48, 2.04), 0.12, 0.012, cloak, "head", 5)
    # лицо-бездна
    b.ico("faceVoid", (0, -0.085, 1.70), (0.155, 0.11, 0.185), void, "head", 2)
    b.ico("mawShadow", (0, -0.14, 1.60), (0.075, 0.05, 0.06), void, "head", 1)
    for sx in (-1, 1):
        b.ico(f"eye{sx}", (sx * 0.068, -0.185, 1.725), (0.030, 0.030, 0.034), eye, "head", 2)
        b.spike(f"tooth{sx}", (sx * 0.04, -0.18, 1.60), (sx * 0.04, -0.195, 1.54), 0.014, bone, "head", 4)
        b.spike(f"tooth2{sx}", (sx * 0.065, -0.17, 1.61), (sx * 0.07, -0.185, 1.56), 0.011, bone, "head", 4)
    # рваный плащ-подол (ярусы лоскутов)
    b.ico("robeMid", (0, 0.10, 0.96), (0.26, 0.20, 0.24), cloak, "body", 1)
    for i in range(7):
        a = (i / 7.0) * math.pi * 2 + 0.35
        rx, ry = math.cos(a) * 0.24, math.sin(a) * 0.19
        ex, ey = math.cos(a) * (0.32 if i % 2 else 0.24), math.sin(a) * (0.26 if i % 2 else 0.20)
        b.seg(f"tatter{i}", (rx, 0.10 + ry, 0.86), (ex, 0.12 + ey, 0.18 + (i % 3) * 0.07), 0.105, 0.018, cloak if i % 2 else cloak2, "skirt", 5)
    # длинные рукава и когтистые кисти
    for sx, side in ((1, "L"), (-1, "R")):
        b.seg(f"ArmU{side}", (sx * 0.24, 0.05, 1.44), (sx * 0.44, -0.04, 1.12), 0.105, 0.075, cloak, f"arm{side}_upper", 6)
        b.ico(f"ArmEl{side}", (sx * 0.44, -0.04, 1.12), (0.08, 0.08, 0.08), cloak2, f"arm{side}_upper", 1)
        b.seg(f"ArmL{side}", (sx * 0.44, -0.04, 1.12), (sx * 0.46, -0.26, 0.84), 0.068, 0.045, cloak2, f"arm{side}_lower", 6)
        b.ico(f"hand{side}", (sx * 0.46, -0.29, 0.80), (0.055, 0.06, 0.07), bone, f"arm{side}_lower", 1)
        for j, dx in enumerate((-0.045, 0.0, 0.045)):
            b.spike(f"claw{side}_{j}", (sx * 0.46 + dx, -0.33, 0.77), (sx * 0.46 + dx * 1.6, -0.47, 0.64 - abs(dx) * 0.5), 0.017, bone, f"arm{side}_lower", 4)
    mesh = b.finalize()
    bones = [
        ("root", (0, 0, 0), (0, 0, 0.3), None, False),
        ("body", (0, 0.1, 0.85), (0, 0.09, 1.15), "root", True),
        ("chest", (0, 0.09, 1.15), (0, 0.07, 1.48), "body", True),
        ("head", (0, 0.07, 1.5), (0, -0.05, 1.86), "chest", True),
        ("skirt", (0, 0.10, 0.9), (0, 0.10, 0.3), "body", True),
        ("armL_upper", (0.24, 0.05, 1.44), (0.44, -0.04, 1.12), "chest", True),
        ("armL_lower", (0.44, -0.04, 1.12), (0.46, -0.33, 0.78), "armL_upper", True),
        ("armR_upper", (-0.24, 0.05, 1.44), (-0.44, -0.04, 1.12), "chest", True),
        ("armR_lower", (-0.44, -0.04, 1.12), (-0.46, -0.33, 0.78), "armR_upper", True),
    ]
    arm = make_armature("ShadowRig", bones)
    bind(mesh, arm)
    base = neutral(arm)
    actions = {
        "Idle": {
            1: merged(base, root_loc=(0, 0, 0), chest=(0, 0, 0), head=(0, 0, 0), armL_upper=(0, 0, 0), armR_upper=(0, 0, 0), skirt=(0, 0, 0)),
            20: merged(base, root_loc=(0, 0.055, 0), body=(3, 0, 0), chest=(4, 0, 2), head=(-5, 0, 4), skirt=(-4, 0, 0), armL_upper=(-8, 0, -5), armR_upper=(-8, 0, 5), armL_lower=(-10, 0, 0), armR_lower=(-10, 0, 0)),
            40: merged(base, root_loc=(0, 0.01, 0), body=(0, 0, 0), chest=(0, 0, 0), head=(3, 0, -2), skirt=(2, 0, 0), armL_upper=(4, 0, 3), armR_upper=(4, 0, -3), armL_lower=(4, 0, 0), armR_lower=(4, 0, 0)),
            60: merged(base, root_loc=(0, 0.045, 0), body=(2, 0, 0), chest=(2, 0, -2), head=(-3, 0, -4), skirt=(-3, 0, 0), armL_upper=(-5, 0, 4), armR_upper=(-5, 0, -4), armL_lower=(-7, 0, 0), armR_lower=(-7, 0, 0)),
            81: merged(base, root_loc=(0, 0, 0), chest=(0, 0, 0), head=(0, 0, 0), armL_upper=(0, 0, 0), armR_upper=(0, 0, 0), skirt=(0, 0, 0)),
        },
        "Move": {
            1: merged(base, root_loc=(0, 0, 0), body=(10, 0, 0), chest=(4, 0, 0), head=(-8, 0, 0), skirt=(10, 0, 0),
                      armL_upper=(-34, 0, -10), armR_upper=(-34, 0, 10), armL_lower=(-26, 0, 0), armR_lower=(-26, 0, 0)),
            15: merged(base, root_loc=(0, 0.05, 0), body=(12, 0, 2), chest=(6, 0, -2), head=(-10, 0, 2), skirt=(14, 0, 0),
                       armL_upper=(-38, 0, -14), armR_upper=(-36, 0, 8), armL_lower=(-32, 0, 0), armR_lower=(-22, 0, 0)),
            30: merged(base, root_loc=(0, 0, 0), body=(10, 0, 0), chest=(4, 0, 0), head=(-8, 0, 0), skirt=(10, 0, 0),
                       armL_upper=(-34, 0, -10), armR_upper=(-34, 0, 10), armL_lower=(-26, 0, 0), armR_lower=(-26, 0, 0)),
        },
        "Reach": {
            1: merged(base, root_loc=(0, 0, 0), body=(0, 0, 0), chest=(0, 0, 0), head=(0, 0, 0), armL_upper=(0, 0, 0), armR_upper=(0, 0, 0), armL_lower=(0, 0, 0), armR_lower=(0, 0, 0)),
            6: merged(base, root_loc=(0, 0.06, 0), body=(-8, 0, 0), chest=(-8, 0, 4), head=(-12, 0, 0),
                      armL_upper=(-92, 0, -22), armR_upper=(-92, 0, 22), armL_lower=(-52, 0, 0), armR_lower=(-52, 0, 0)),
            10: merged(base, root_loc=(0, -0.04, 0), body=(14, 0, 0), chest=(12, 0, -4), head=(14, 0, 0),
                       armL_upper=(22, 0, -26), armR_upper=(22, 0, 26), armL_lower=(28, 0, 0), armR_lower=(28, 0, 0)),
            15: merged(base, root_loc=(0, 0, 0), body=(6, 0, 0), chest=(4, 0, 0), head=(4, 0, 0),
                       armL_upper=(8, 0, -10), armR_upper=(8, 0, 10), armL_lower=(14, 0, 0), armR_lower=(14, 0, 0)),
            24: merged(base, root_loc=(0, 0, 0), body=(0, 0, 0), chest=(0, 0, 0), head=(0, 0, 0), armL_upper=(0, 0, 0), armR_upper=(0, 0, 0), armL_lower=(0, 0, 0), armR_lower=(0, 0, 0)),
        },
    }
    make_actions(arm, actions)
    export_glb([arm, mesh], os.path.join(OUTDIR, "wraith.glb" if frost else "shadow.glb"))
    print("SHADOW tris:", sum(len(p.vertices) - 2 for p in mesh.data.polygons))

# =====================================================================
# СТРАЖ (мёртвая королевская гвардия)
# =====================================================================
def build_guard(warden=False, alchemist=False):
    reset()
    armor = mat("GuardArmor", (0.075, 0.082, 0.092), 0.46, metal=0.65)
    trim = mat("GuardTrim", (0.16, 0.11, 0.04), 0.46, metal=0.72)
    cloth = mat("GuardCloth", (0.13, 0.022, 0.026), 0.9)
    cloth2 = mat("GuardClothDark", (0.055, 0.016, 0.02), 0.92)
    rust = mat("GuardRust", (0.13, 0.06, 0.035), 0.78, metal=0.3)
    bone = mat("GuardBone", (0.26, 0.22, 0.15), 0.62)
    eye = mat("GuardEye", (0.85, 0.20, 0.04), 0.3, emit=(1.0, 0.24, 0.04), emit_strength=3.2)
    steel = mat("GuardSteel", (0.28, 0.31, 0.36), 0.42, metal=0.85)
    leather = mat("GuardLeather", (0.045, 0.03, 0.022), 0.85)
    wood = mat("GuardWood", (0.075, 0.042, 0.026), 0.8)

    if warden:
        trim = mat("OldGold", (.56,.26,.054), .32, metal=.62)
        cloth = mat("Midnight", (.046,.009,.083), .79)
        armor = mat("Obsidian", (.046,.038,.071), .38, metal=.46)
        eye = mat("Star", (.6,.35,.08), .35, emit=(1,.45,.06), emit_strength=4)
    b = Builder("Alchemist" if alchemist else "GuardMesh")
    if alchemist:
        armor=mat("Verdigris",(.024,.088,.063),.54,.42)
        cloth=mat("Malachite",(.018,.13,.09),.87)
        cloth2=mat("Oilskin",(.013,.034,.027),.76)
        trim=mat("Copper",(.52,.24,.065),.35,.56)
        eye=mat("Elixir",(.19,.81,.24),.32,emit=(.18,1,.29),emit_strength=1.65)
        b.seg("Coat",(0,.06,.33),(0,.03,1.16),.38,.21,cloth,"body",12)
        b.torus("Hem",(0,.06,.36),.37,.024,trim,"body",maj_seg=16,min_seg=4)
        b.seg("Brim",(0,0,1.92),(0,0,1.967),.395,.356,cloth2,"head",16)
        b.seg("Hat",(0,0,1.95),(0,.04,2.18),.237,.18,cloth2,"head",12)
        b.torus("Braid",(0,0,1.99),.226,.022,trim,"head",maj_seg=14,min_seg=4)
        b.seg("Beak",(0,-.14,1.75),(0,-.48,1.59),.106,.013,leather,"head",8)
        for side in (-1,1):
            b.torus("Goggle",(side*.094,-.217,1.81),.072,.018,trim,"head",rot=(90,0,0),maj_seg=14,min_seg=5)
            b.ico("Lens",(side*.094,-.222,1.81),(.065,.037,.065),eye,"head",2)
            x=side*.205
            b.seg("Tank",(x,.245,1.09),(x,.245,1.84),.108,.108,trim,"torso",10)
            for z in [1.12,1.45,1.78]:
                b.torus("Valve",(x,.245,z),.114,.024,armor,"torso",maj_seg=10,min_seg=4)
        for x,y,z,r,bn in [(.46,-.34,.8,.133,"armR_lower"),(-.4,-.31,.72,.156,"armL_lower"),(-.16,-.19,.88,.068,"body"),(-.045,-.216,.86,.059,"body")]:
            b.ico("Bottle",(x,y,z-r*.6),(r,r,1.21*r),eye,bn,2)
            b.seg("Neck",(x,y,z),(x,y,z+r*1.38),r*.47,r*.37,trim,bn,8)
            b.torus("Strap",(x,y,z-r*.6),r,r*.102,leather,bn,maj_seg=10,min_seg=4)
    # ноги (левая/правая — кости legL/legR)
    for sx, side in ((1, "L"), (-1, "R")):
        bn = f"leg{side}"
        b.seg(f"thigh{side}", (sx * 0.14, 0.01, 0.92), (sx * 0.155, 0.0, 0.54), 0.125, 0.10, armor, bn, 7)
        b.ico(f"knee{side}", (sx * 0.155, -0.015, 0.53), (0.105, 0.115, 0.095), armor, bn, 1)
        b.seg(f"greave{side}", (sx * 0.155, 0.0, 0.52), (sx * 0.155, 0.015, 0.14), 0.095, 0.075, armor, bn, 7)
        b.seg(f"greaveTrim{side}", (sx * 0.155, 0.0, 0.49), (sx * 0.155, 0.01, 0.44), 0.10, 0.098, trim, bn, 7)
        b.cube(f"sabaton{side}", (sx * 0.155, -0.06, 0.075), (0.16, 0.31, 0.13), armor, bn, bevel=0.03)
        b.cube(f"toeCap{side}", (sx * 0.155, -0.195, 0.07), (0.13, 0.09, 0.11), rust, bn, bevel=0.02)
    # бёдра/таз
    b.ico("pelvis", (0, 0.02, 0.97), (0.26, 0.19, 0.16), armor, "body", 2)
    b.seg("fauld", (0, 0.02, 0.93), (0, 0.02, 0.76), 0.275, 0.305, armor, "body", 8)
    # набедренная ткань
    b.cube("tabardF", (0, -0.19, 0.74), (0.24, 0.035, 0.56), cloth, "body", rot=(-5, 0, 0), bevel=0.01)
    b.spike("tabardTipF", (0, -0.205, 0.48), (0, -0.225, 0.31), 0.11, cloth, "body", 4)
    b.cube("tabardB", (0, 0.21, 0.72), (0.26, 0.035, 0.60), cloth2, "body", rot=(5, 0, 0), bevel=0.01)
    b.spike("tabardTipB", (0, 0.23, 0.44), (0, 0.25, 0.25), 0.12, cloth2, "body", 4)
    # кираса
    b.ico("cuirass", (0, 0.02, 1.29), (0.265, 0.195, 0.30), armor, "torso", 2)
    b.ico("plackart", (0, 0.01, 1.10), (0.24, 0.185, 0.16), armor, "torso", 1)
    b.cube("belt", (0, 0.02, 1.005), (0.56, 0.40, 0.07), leather, "body", bevel=0.025)
    b.cube("buckle", (0, -0.185, 1.005), (0.10, 0.035, 0.10), trim, "body", rot=(0, 45, 0), bevel=0.015)
    # нагрудный крест-герб
    b.cube("crestV", (0, -0.172, 1.32), (0.045, 0.028, 0.27), trim, "torso", bevel=0.01)
    b.cube("crestH", (0, -0.176, 1.37), (0.18, 0.028, 0.045), trim, "torso", bevel=0.01)
    b.ico("crestGem", (0, -0.19, 1.37), (0.035, 0.025, 0.035), eye, "torso", 1)
    # наплечники
    for sx in (-1, 1):
        b.ico(f"pauldron{sx}", (sx * 0.33, 0.02, 1.46), (0.175, 0.185, 0.14), armor, "torso", 2)
        b.seg(f"pauldronRidge{sx}", (sx * 0.24, 0.02, 1.57), (sx * 0.42, 0.02, 1.47), 0.045, 0.06, trim, "torso", 5)
        b.spike(f"pauldronSpike{sx}", (sx * 0.36, 0.02, 1.56), (sx * 0.42, 0.03, 1.74), 0.05, trim, "torso", 4)
    # горжет и голова (шлем)
    b.seg("gorget", (0, 0.02, 1.5), (0, 0.01, 1.64), 0.18, 0.14, armor, "torso", 7)
    b.seg("helmNeck", (0, 0.01, 1.62), (0, 0.005, 1.70), 0.125, 0.14, rust, "head", 7)
    b.ico("helm", (0, 0.005, 1.80), (0.17, 0.19, 0.20), armor, "head", 2)
    b.cube("visor", (0, -0.155, 1.80), (0.22, 0.075, 0.075), rust, "head", bevel=0.02)
    b.ico("visorDark", (0, -0.175, 1.80), (0.11, 0.028, 0.025), mat("GuardVoid", (0.002, 0.002, 0.003), 0.95), "head", 1)
    for sx in (-1, 1):
        b.ico(f"eye{sx}", (sx * 0.055, -0.195, 1.80), (0.023, 0.022, 0.020), eye, "head", 2)
        b.cube(f"cheek{sx}", (sx * 0.12, -0.09, 1.73), (0.07, 0.10, 0.12), armor, "head", bevel=0.015)
    b.seg("helmCrest", (0, -0.14, 1.98), (0, 0.19, 1.94), 0.032, 0.026, trim, "head", 5)
    b.ico("helmTop", (0, 0.02, 1.985), (0.05, 0.15, 0.04), trim, "head", 1)
    # рваный плащ
    b.cube("capeA", (0, 0.22, 1.28), (0.52, 0.045, 0.72), cloth2, "cape", rot=(8, 0, 0), bevel=0.01)
    b.spike("capeTatterA", (-0.15, 0.26, 0.92), (-0.19, 0.34, 0.55), 0.13, cloth2, "cape", 4)
    b.spike("capeTatterB", (0.0, 0.27, 0.92), (0.02, 0.36, 0.48), 0.14, cloth, "cape", 4)
    b.spike("capeTatterC", (0.16, 0.26, 0.92), (0.21, 0.34, 0.58), 0.12, cloth2, "cape", 4)
    b.ico("capeShoulderL", (0.24, 0.16, 1.50), (0.16, 0.12, 0.10), cloth2, "torso", 1)
    b.ico("capeShoulderR", (-0.24, 0.16, 1.50), (0.16, 0.12, 0.10), cloth2, "torso", 1)
    # левая рука со щитом
    b.seg("ArmLU", (-0.34, 0.02, 1.42), (-0.44, -0.06, 1.13), 0.10, 0.08, armor, "armL_upper", 6)
    b.ico("ArmLEl", (-0.44, -0.06, 1.13), (0.09, 0.09, 0.09), armor, "armL_upper", 1)
    b.seg("ArmLL", (-0.44, -0.06, 1.13), (-0.40, -0.25, 0.88), 0.085, 0.075, armor, "armL_lower", 6)
    b.ico("GauntletL", (-0.40, -0.29, 0.83), (0.075, 0.08, 0.085), armor, "armL_lower", 1)
    if not alchemist:
        # щит (каплевидный/кайтовый): доска + окантовка + умбон + герб
        b.cube("shieldBoard", (-0.44, -0.375, 1.14), (0.58, 0.055, 0.74), wood, "armL_lower", rot=(-4, 0, 0), bevel=0.02)
        for sy in (-1, 1):
            b.cube(f"shieldRimV{sy}", (-0.44 + sy * 0.275, -0.39, 1.14), (0.045, 0.065, 0.76), trim, "armL_lower", rot=(-4, 0, 0), bevel=0.012)
        b.cube("shieldRimT", (-0.44, -0.40, 1.505), (0.58, 0.065, 0.055), trim, "armL_lower", rot=(-4, 0, 0), bevel=0.012)
        b.seg("shieldPoint", (-0.44, -0.39, 0.78), (-0.44, -0.36, 0.55), 0.285, 0.035, armor, "armL_lower", 6)
        b.ico("shieldBoss", (-0.44, -0.42, 1.16), (0.10, 0.06, 0.10), trim, "armL_lower", 2)
        b.cube("shieldCrossV", (-0.44, -0.415, 1.16), (0.055, 0.035, 0.56), trim, "armL_lower", rot=(-4, 0, 0))
        b.cube("shieldCrossH", (-0.44, -0.417, 1.28), (0.36, 0.035, 0.055), trim, "armL_lower", rot=(-4, 0, 0))
        for sx in (-1, 1):
            for i in range(3):
                b.ico(f"shieldRiv{sx}_{i}", (-0.44 + sx * 0.255, -0.425, 0.86 + i * 0.25), (0.022, 0.02, 0.022), steel, "armL_lower", 1)
    # правая рука с мечом
    b.seg("ArmRU", (0.34, 0.02, 1.42), (0.44, -0.06, 1.13), 0.10, 0.08, armor, "armR_upper", 6)
    b.ico("ArmREl", (0.44, -0.06, 1.13), (0.09, 0.09, 0.09), armor, "armR_upper", 1)
    b.seg("ArmRL", (0.44, -0.06, 1.13), (0.45, -0.27, 0.92), 0.085, 0.07, armor, "armR_lower", 6)
    b.ico("GauntletR", (0.46, -0.31, 0.88), (0.075, 0.08, 0.085), armor, "armR_lower", 1)
    if not alchemist:
        # меч: рукоять, гарда, клинок
        b.cyl("swGrip", (0.46, -0.34, 0.96), 0.028, 0.24, leather, "armR_lower", rot=(12, 0, 0), verts=6)
        b.ico("swPommel", (0.46, -0.315, 0.82), (0.055, 0.05, 0.05), trim, "armR_lower", 1)
        b.cube("swGuard", (0.46, -0.36, 1.09), (0.34, 0.055, 0.06), trim, "armR_lower", rot=(12, 0, 10), bevel=0.015)
        b.cube("swBlade", (0.46, -0.43, 1.56), (0.085, 0.022, 0.92), steel, "armR_lower", rot=(12, 0, 0), bevel=0.012)
        b.cube("swFuller", (0.46, -0.447, 1.50), (0.028, 0.012, 0.68), armor, "armR_lower", rot=(12, 0, 0))
        b.seg("swTip", (0.46, -0.525, 1.98), (0.46, -0.575, 2.20), 0.060, 0.006, steel, "armR_lower", 4)
    # пара мелких деталей: цепь на поясе
    for i in range(3):
        b.torus(f"beltChain{i}", (0.18 + i * 0.075, -0.19 - i * 0.012, 0.93 - i * 0.055), 0.042, 0.013, rust, "body", rot=(0, 90 if i % 2 else 0, 20), maj_seg=6, min_seg=4)
    if not alchemist:
        # Сегментированные наплечники, забрало и чеканный щит.
        for sign in (-1, 1):
            for j in range(3):
                b.ico("Lame", (sign*(.39+j*.015),-.025,1.43-j*.065), (.146,.184,.078), armor, "torso", 2)
                b.seg("Flute", (sign*(.29+j*.01),-.165,1.45-j*.063), (sign*.49,-.13,1.41-j*.063), .012,.008,trim,"torso",6)
                b.seg("Jaw", (sign*(.022+j*.037),-.195,1.76), (sign*(.022+j*.031),-.168,1.63+j*.015), .013,.01,steel,"head",5)
            b.seg("Brow", (0,-.214,1.826), (sign*.153,-.132,1.868),.017,.009,trim,"head",6)
            for j in range(4):
                b.seg("CuirassFlute", (sign*.032,-.191,1.14+j*.055), (sign*.224,-.113,1.27+j*.055),.012,.006,trim,"torso",5)
        b.torus("Dial",(-.44,-.451,1.16),.205,.014,trim,"armL_lower",rot=(90,0,0),maj_seg=24,min_seg=5)
        for i in range(12):
            a=i*math.pi/6
            b.spike("Hour",(-.44+math.sin(a)*.201,-.454,1.16+math.cos(a)*.201),(-.44+math.sin(a)*.113,-.454,1.16+math.cos(a)*.113),.024,steel,"armL_lower")
    if warden:
        for i in range(9):
            a=i*math.tau/9
            x,y=.144*math.sin(a),.144*math.cos(a)
            b.spike("Crown",(x,y,1.905),(x*1.52,y*1.52,2.19+.078*math.cos(a*3)),.052,trim,"head",6)
        b.torus("Diadem",(0,0,1.918),.15,.023,trim,"head",maj_seg=18,min_seg=6)
        for sign in (-1,1):
            for i in range(5):
                x=sign*(.30+i*.046)
                b.spike("Wing",(x,.028,1.49),(x+sign*.22,.12,2.01-i*.086),.073,trim if i%2 else armor,"torso",6)
        b.ico("ClockGem",(-.44,-.478,1.16),(.055,.041,.055),eye,"armL_lower",2)
        for i in range(5):
            b.ico("BladeSigil",(.46,-.399-i*.027,1.23+i*.124),(.016,.017,.041),eye,"armR_lower",1)
    mesh = b.finalize()
    bones = [
        ("root", (0, 0, 0), (0, 0, 0.3), None, False),
        ("body", (0, 0.02, 0.95), (0, 0.02, 1.1), "root", True),
        ("torso", (0, 0.02, 1.1), (0, 0.02, 1.52), "body", True),
        ("head", (0, 0.01, 1.6), (0, 0.0, 2.0), "torso", True),
        ("cape", (0, 0.18, 1.5), (0, 0.30, 0.7), "torso", True),
        ("legL", (0.14, 0.01, 0.92), (0.155, 0.0, 0.05), "body", True),
        ("legR", (-0.14, 0.01, 0.92), (-0.155, 0.0, 0.05), "body", True),
        ("armL_upper", (-0.34, 0.02, 1.42), (-0.44, -0.06, 1.13), "torso", True),
        ("armL_lower", (-0.44, -0.06, 1.13), (-0.42, -0.31, 0.85), "armL_upper", True),
        ("armR_upper", (0.34, 0.02, 1.42), (0.44, -0.06, 1.13), "torso", True),
        ("armR_lower", (0.44, -0.06, 1.13), (0.46, -0.33, 0.88), "armR_upper", True),
    ]
    arm = make_armature("GuardRig", bones)
    bind(mesh, arm)
    base = neutral(arm)
    actions = {
        "Idle": {
            1: merged(base, root_loc=(0, 0, 0), torso=(0, 0, 0), head=(0, 0, 0), cape=(0, 0, 0), armL_upper=(0, 0, 0), armR_upper=(0, 0, 0)),
            24: merged(base, root_loc=(0, 0.018, 0), torso=(1.5, 0, 1.5), head=(2, 0, -4), cape=(4, 0, 2), armL_upper=(-3, 0, 0), armR_upper=(-3, 0, 2), armR_lower=(-4, 0, 0)),
            48: merged(base, root_loc=(0, 0, 0), torso=(0, 0, 0), head=(-2, 0, 4), cape=(0, 0, -2), armL_upper=(2, 0, 0), armR_upper=(1, 0, -2), armR_lower=(2, 0, 0)),
            72: merged(base, root_loc=(0, 0.014, 0), torso=(1, 0, -1.5), head=(1, 0, 2), cape=(3, 0, 0), armL_upper=(-2, 0, 0), armR_upper=(-2, 0, 0), armR_lower=(-3, 0, 0)),
            97: merged(base, root_loc=(0, 0, 0), torso=(0, 0, 0), head=(0, 0, 0), cape=(0, 0, 0), armL_upper=(0, 0, 0), armR_upper=(0, 0, 0)),
        },
        "Walk": {
            1: merged(base, root_loc=(0, -0.015, 0), body=(2, 0, 0), torso=(2, 0, 3), legL=(22, 0, 0), legR=(-22, 0, 0), armR_upper=(-6, 0, 0), cape=(5, 0, 0)),
            9: merged(base, root_loc=(0, 0.02, 0), body=(1, 0, 0), torso=(1, 0, 0), legL=(0, 0, 0), legR=(0, 0, 0), armR_upper=(0, 0, 0), cape=(2, 0, 0)),
            17: merged(base, root_loc=(0, -0.015, 0), body=(2, 0, 0), torso=(2, 0, -3), legL=(-22, 0, 0), legR=(22, 0, 0), armR_upper=(-6, 0, 0), cape=(5, 0, 0)),
            25: merged(base, root_loc=(0, 0.02, 0), body=(1, 0, 0), torso=(1, 0, 0), legL=(0, 0, 0), legR=(0, 0, 0), armR_upper=(0, 0, 0), cape=(2, 0, 0)),
            33: merged(base, root_loc=(0, -0.015, 0), body=(2, 0, 0), torso=(2, 0, 3), legL=(22, 0, 0), legR=(-22, 0, 0), armR_upper=(-6, 0, 0), cape=(5, 0, 0)),
        },
        "Slash": {
            1: merged(base, root_loc=(0, 0, 0), torso=(0, 0, 0), armR_upper=(0, 0, 0), armR_lower=(0, 0, 0), head=(0, 0, 0), armL_upper=(0, 0, 0)),
            6: merged(base, root_loc=(0, 0.01, 0), torso=(-6, 0, -16), head=(4, 0, 10), armR_upper=(-112, 0, -18), armR_lower=(-34, 0, 0), armL_upper=(-16, 0, 12), armL_lower=(-18, 0, 0), cape=(2, 0, -6)),
            11: merged(base, root_loc=(0, -0.03, 0), torso=(12, 0, 20), head=(10, 0, -14), armR_upper=(38, 0, 22), armR_lower=(18, 0, 0), armL_upper=(6, 0, -10), armL_lower=(-8, 0, 0), cape=(14, 0, 8)),
            16: merged(base, root_loc=(0, -0.01, 0), torso=(6, 0, 8), head=(4, 0, -4), armR_upper=(14, 0, 8), armR_lower=(6, 0, 0), cape=(8, 0, 2)),
            24: merged(base, root_loc=(0, 0, 0), torso=(0, 0, 0), head=(0, 0, 0), armR_upper=(0, 0, 0), armR_lower=(0, 0, 0), armL_upper=(0, 0, 0), armL_lower=(0, 0, 0)),
        },
        "Block": {
            1: merged(base, root_loc=(0, 0, 0), armL_upper=(0, 0, 0), armL_lower=(0, 0, 0), torso=(0, 0, 0)),
            5: merged(base, root_loc=(0, -0.02, 0), armL_upper=(-38, 0, 16), armL_lower=(-26, 0, 0), torso=(-4, 0, 8), head=(4, 0, 4)),
            15: merged(base, root_loc=(0, -0.02, 0), armL_upper=(-40, 0, 16), armL_lower=(-28, 0, 0), torso=(-4, 0, 8), head=(4, 0, 4)),
            22: merged(base, root_loc=(0, 0, 0), armL_upper=(0, 0, 0), armL_lower=(0, 0, 0), torso=(0, 0, 0)),
        },
    }
    make_actions(arm, actions)
    export_glb([arm, mesh], os.path.join(OUTDIR, "alchemist.glb" if alchemist else "warden.glb" if warden else "guard.glb"))
    print("GUARD tris:", sum(len(p.vertices) - 2 for p in mesh.data.polygons))

if "--specialists" not in sys.argv:
    if "--knights" not in sys.argv:
        build_hound()
        build_shadow()
    build_guard()
    build_guard(True)
if "--knights" not in sys.argv:
    build_shadow(True)
    build_guard(alchemist=True)
