"""Общие помощники Blender 4.5 для процедурных low-poly GLB HBD 0.4.0.
Все модели строятся из примитивов, с жёсткой привязкой частей к костям (rigid skin),
действия экспортируются как отдельные glTF-анимации.
"""
import bpy, math, os
from mathutils import Vector

DEG = math.pi / 180.0


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, rgb, rough=0.8, metal=0.0, emit=None, emit_strength=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit is not None:
        b.inputs["Emission Color"].default_value = (emit[0], emit[1], emit[2], 1.0)
        b.inputs["Emission Strength"].default_value = emit_strength
    return m


class Builder:
    def __init__(self, mesh_name):
        self.mesh_name = mesh_name
        self.parts = []  # (obj, bone)

    def _finish(self, o, name, material, bone):
        o.name = name
        o.data.materials.append(material)
        for p in o.data.polygons:
            p.use_smooth = False
        if bone:
            vg = o.vertex_groups.new(name=bone)
            vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
        self.parts.append(o)
        return o

    def ico(self, name, loc, scale, material, bone, subdiv=1, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=1.0, location=loc, rotation=[a * DEG for a in rot])
        o = bpy.context.object
        o.scale = scale
        return self._finish(o, name, material, bone)

    def cube(self, name, loc, size, material, bone, rot=(0, 0, 0), bevel=0.0):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=[a * DEG for a in rot])
        o = bpy.context.object
        o.scale = size
        if bevel > 0:
            m = o.modifiers.new("Bevel", "BEVEL")
            m.width = bevel
            m.segments = 1
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.modifier_apply(modifier=m.name)
        return self._finish(o, name, material, bone)

    def cyl(self, name, loc, radius, depth, material, bone, rot=(0, 0, 0), verts=8, radius2=None):
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=radius, radius2=(radius if radius2 is None else radius2),
                                        depth=depth, location=loc, rotation=[a * DEG for a in rot])
        return self._finish(bpy.context.object, name, material, bone)

    def seg(self, name, p1, p2, r1, r2, material, bone, verts=6):
        v1, v2 = Vector(p1), Vector(p2)
        d = v2 - v1
        L = d.length
        if L < 1e-5:
            return None
        mid = (v1 + v2) / 2
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=L, location=mid)
        o = bpy.context.object
        o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
        return self._finish(o, name, material, bone)

    def spike(self, name, base, tip, radius, material, bone, verts=5):
        """Шип/коготь: широкое основание в base, острие в tip."""
        return self.seg(name, base, tip, radius, 0.005, material, bone, verts)

    def torus(self, name, loc, major, minor, material, bone, rot=(0, 0, 0), maj_seg=10, min_seg=6):
        bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=maj_seg, minor_segments=min_seg,
                                         location=loc, rotation=[a * DEG for a in rot])
        return self._finish(bpy.context.object, name, material, bone)

    def finalize(self):
        bpy.ops.object.select_all(action="DESELECT")
        for o in self.parts:
            o.select_set(True)
        bpy.context.view_layer.objects.active = self.parts[0]
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bpy.ops.object.join()
        obj = bpy.context.view_layer.objects.active
        obj.name = self.mesh_name
        obj.data.name = self.mesh_name
        return obj


def make_armature(name, bones, root_name="root"):
    """bones: list of (name, head, tail, parent, deform)."""
    data = bpy.data.armatures.new(name)
    arm = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for bn, head, tail, parent, deform in bones:
        eb = data.edit_bones.new(bn)
        eb.head = Vector(head)
        eb.tail = Vector(tail)
        eb.use_deform = deform
        if parent:
            eb.parent = data.edit_bones[parent]
        eb.use_connect = False
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm


def bind(mesh_obj, arm_obj):
    mod = mesh_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    mesh_obj.parent = arm_obj


def make_actions(arm_obj, actions):
    """actions: dict name -> {frame: [(bone, {rot:(x,y,z) deg, loc:(x,y,z), scale:(x,y,z)})...]}.
    Каждое действие кладётся на отдельную NLA-дорожку; экспортируется как отдельная анимация."""
    arm_obj.animation_data_create()
    order = []
    for name, frames in actions.items():
        act = bpy.data.actions.new(name)
        arm_obj.animation_data.action = act
        for f in sorted(frames.keys()):
            for bn, tr in frames[f]:
                pb = arm_obj.pose.bones[bn]
                pb.rotation_mode = "XYZ"
                if "rot" in tr:
                    pb.rotation_euler = tuple(a * DEG for a in tr["rot"])
                    pb.keyframe_insert("rotation_euler", frame=f)
                if "loc" in tr:
                    pb.location = tr["loc"]
                    pb.keyframe_insert("location", frame=f)
                if "scale" in tr:
                    pb.scale = tr["scale"]
                    pb.keyframe_insert("scale", frame=f)
        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, int(act.frame_range[0]), act)
        strip.name = name
        strip.action_frame_start = act.frame_range[0]
        strip.action_frame_end = act.frame_range[1]
        arm_obj.animation_data.action = None
        order.append((name, act))
    if order:
        arm_obj.animation_data.action = order[0][1]
    return order


def export_glb(objects, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True,
        export_apply=False, export_animations=True, export_animation_mode="ACTIONS",
        export_yup=True, export_skins=True, export_morph=False,
        export_materials="EXPORT", export_image_format="AUTO",
        export_optimize_animation_size=False, export_anim_slide_to_zero=True,
    )
    print("EXPORTED", path, os.path.getsize(path), "bytes")


def apply_all_transforms(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
