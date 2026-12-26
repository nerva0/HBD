# Быстрый превью-рендер GLB (Cycles CPU): Blender -b --python render_preview.py -- model.glb out.png action frame [yaw_deg] [dist]
import bpy, sys, math, os
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
glb, out, action_name, frame = argv[0], argv[1], argv[2], int(argv[3])
yaw = float(argv[4]) if len(argv) > 4 else 32.0
dist = float(argv[5]) if len(argv) > 5 else 7.2
height = float(argv[6]) if len(argv) > 6 else 2.2
target_z = float(argv[7]) if len(argv) > 7 else 1.35

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
print("ACTIONS:", [a.name for a in bpy.data.actions])
if arm and action_name:
    act = bpy.data.actions.get(action_name) or next((a for a in bpy.data.actions if a.name.endswith(action_name)), None)
    if act:
        arm.animation_data_create()
        arm.animation_data.action = act
        for tr in list(arm.animation_data.nla_tracks):
            arm.animation_data.nla_tracks.remove(tr)
        if hasattr(arm.animation_data, "action_slot") and act.slots:
            arm.animation_data.action_slot = act.slots[0]
bpy.context.scene.frame_set(frame)

# сцена
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = 24
sc.cycles.use_denoising = True
sc.render.resolution_x = 760
sc.render.resolution_y = 640
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = "PNG"
sc.render.filepath = out
sc.view_settings.view_transform = "Filmic" if "Filmic" in [i.identifier for i in sc.view_settings.bl_rna.properties["view_transform"].enum_items] else "AgX"
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -0.01))
gm = bpy.data.materials.new("Ground"); gm.use_nodes = True
gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.025, 0.022, 0.02, 1)
gm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.9
bpy.context.object.data.materials.append(gm)

wd = bpy.data.worlds.new("W"); sc.world = wd; wd.use_nodes = True
wd.node_tree.nodes["Background"].inputs["Color"].default_value = (0.012, 0.014, 0.02, 1)
wd.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.6

def add_area(name, loc, energy, color, size=3.0):
    ld = bpy.data.lights.new(name, "AREA"); ld.energy = energy; ld.color = color; ld.size = size
    ob = bpy.data.objects.new(name, ld); sc.collection.objects.link(ob); ob.location = loc
    d = Vector((0, -0.3, 1.3)) - ob.location
    ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return ob
add_area("Key", (4.5, -4.5, 5.0), 900, (1.0, 0.72, 0.48), 3.5)
add_area("Rim", (-4.5, 3.5, 4.0), 750, (0.45, 0.62, 0.85), 3.0)
add_area("Fill", (-4.5, -4.0, 2.0), 180, (0.7, 0.55, 0.45), 3.0)

cam_d = bpy.data.cameras.new("Cam"); cam = bpy.data.objects.new("Cam", cam_d); sc.collection.objects.link(cam); sc.camera = cam
cam_d.lens = 46
a = math.radians(yaw)
cam.location = (math.sin(a) * dist, -math.cos(a) * dist, height)
d = Vector((0, -0.35, target_z)) - cam.location
cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
bpy.ops.render.render(write_still=True)
print("RENDERED", out)
