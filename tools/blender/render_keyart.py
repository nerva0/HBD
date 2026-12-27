# Ключевые иллюстрации HBD 0.4.0: рендер химеры из chimera.glb в разных настроениях (Blender Cycles CPU).
# Запуск: Blender -b --python tools/blender/render_keyart.py -- <menu|destroy|free> out.png
import bpy, sys, math, os
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
mood, out = argv[0], argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
GLB = os.path.abspath(os.path.join(HERE, "..", "..", "native", "assets", "models", "chimera.glb"))

CONF = {
    "menu": dict(action="Roar", frame=8, rx=1600, ry=900, yaw=40, dist=11.2, camz=2.2, tz=2.05,
                 bg=(0.0035, 0.005, 0.010), key=(1.0, 0.55, 0.26, 820), keypos=(5.0, -5.5, 5.2),
                 rim=(0.22, 0.52, 0.95, 760), rimpos=(-5.5, 4.0, 4.8), fill=(0.75, 0.45, 0.3, 70),
                 ground=(0.009, 0.008, 0.007), lens=40, exposure=0.86),
    "destroy": dict(action="Dying", frame=34, rx=1280, ry=720, yaw=44, dist=7.6, camz=3.2, tz=0.6,
                    bg=(0.012, 0.013, 0.017), key=(0.50, 0.58, 0.72, 620), keypos=(4.5, -4.5, 6.0),
                    rim=(0.75, 0.28, 0.12, 560), rimpos=(-5.5, 3.5, 3.0), fill=(0.4, 0.4, 0.45, 55),
                    ground=(0.018, 0.019, 0.022), lens=40, exposure=0.85),
    "free": dict(action="Idle", frame=13, rx=1280, ry=720, yaw=27, dist=7.2, camz=2.0, tz=1.3,
                 bg=(0.016, 0.014, 0.012), key=(1.0, 0.66, 0.34, 760), keypos=(5.5, -4.0, 4.0),
                 rim=(0.40, 0.68, 0.80, 760), rimpos=(-5.0, 4.0, 4.5), fill=(0.8, 0.6, 0.45, 90),
                 ground=(0.015, 0.013, 0.011), lens=42, exposure=0.86),
}[mood]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
if arm:
    act = bpy.data.actions.get(CONF["action"]) or next((a for a in bpy.data.actions if a.name.endswith(CONF["action"])), None)
    if act:
        arm.animation_data_create(); arm.animation_data.action = act
        for tr in list(arm.animation_data.nla_tracks):
            arm.animation_data.nla_tracks.remove(tr)
        if hasattr(arm.animation_data, "action_slot") and act.slots:
            arm.animation_data.action_slot = act.slots[0]
bpy.context.scene.frame_set(CONF["frame"])

sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = 48
sc.cycles.use_denoising = True
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.03
sc.render.resolution_x = CONF["rx"]; sc.render.resolution_y = CONF["ry"]
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = "PNG"
sc.render.filepath = out
sc.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in sc.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
sc.view_settings.exposure = CONF["exposure"]
sc.render.film_transparent = False

# пол
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -0.01))
gm = bpy.data.materials.new("Ground"); gm.use_nodes = True
bs = gm.node_tree.nodes["Principled BSDF"]
bs.inputs["Base Color"].default_value = (*CONF["ground"], 1)
bs.inputs["Roughness"].default_value = 0.82
tex = gm.node_tree.nodes.new("ShaderNodeTexNoise"); tex.inputs["Scale"].default_value = 16
bump = gm.node_tree.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.25
gm.node_tree.links.new(tex.outputs["Fac"], bump.inputs["Height"])
gm.node_tree.links.new(bump.outputs["Normal"], bs.inputs["Normal"])
bpy.context.object.data.materials.append(gm)

# мир
wd = bpy.data.worlds.new("W"); sc.world = wd; wd.use_nodes = True
wd.node_tree.nodes["Background"].inputs["Color"].default_value = (*CONF["bg"], 1)
wd.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.5

def add_area(name, loc, energy, color, size=3.4):
    ld = bpy.data.lights.new(name, "AREA"); ld.energy = energy; ld.color = color; ld.size = size
    ob = bpy.data.objects.new(name, ld); sc.collection.objects.link(ob); ob.location = loc
    d = Vector((0, -0.3, 1.3)) - ob.location
    ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()

add_area("Key", CONF["keypos"], CONF["key"][3], CONF["key"][:3], size=3.6)
add_area("Rim", CONF["rimpos"], CONF["rim"][3], CONF["rim"][:3], size=3.2)
add_area("Fill", (-4.5, -4.5, 2.2), CONF["fill"][3], CONF["fill"][:3], size=4.0)

# камера
cd = bpy.data.cameras.new("Cam"); cam = bpy.data.objects.new("Cam", cd); sc.collection.objects.link(cam); sc.camera = cam
cd.lens = CONF["lens"]
a = math.radians(CONF["yaw"])
cam.location = (math.sin(a) * CONF["dist"], -math.cos(a) * CONF["dist"], CONF["camz"])
d = Vector((0, -0.35, CONF["tz"])) - cam.location
cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()

bpy.ops.render.render(write_still=True)
print("KEYART_RENDERED", mood, out)
