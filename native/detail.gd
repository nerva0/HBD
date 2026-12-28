extends RefCounted

# A single distance decision switches the entire assembly. Nonzero margin
# prevents flickering when the camera moves near the boundary.
static func link(proxy: GeometryInstance3D, parts: Array, distance: float) -> void:
	proxy.visibility_range_begin = distance
	proxy.visibility_range_begin_margin = distance * .09
	for part in parts:
		part.visibility_parent = part.get_path_to(proxy)

static func instances(parent: Node3D, shape: Mesh, transforms: Array, material: Material, colors := PackedColorArray()) -> MultiMeshInstance3D:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = not colors.is_empty()
	mm.mesh = shape
	mm.instance_count = transforms.size()
	for i in transforms.size():
		mm.set_instance_transform(i,transforms[i])
		if mm.use_colors:mm.set_instance_color(i,colors[i])
	var node := MultiMeshInstance3D.new()
	node.multimesh = mm
	node.material_override = material
	parent.add_child(node)
	return node

static func colored_boxes(parent: Node3D, boxes: Array, parts: Array) -> void:
	var transforms := []
	var colors := PackedColorArray()
	for box in boxes:
		transforms.append(Transform3D(Basis.from_scale(box[1]),box[0]))
		colors.append(box[2].srgb_to_linear())
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.metallic = .25
	mat.roughness = .5
	var proxy := instances(parent,BoxMesh.new(),transforms,mat,colors)
	proxy.name = "DistantAssembly"
	link(proxy,parts,16.0)
