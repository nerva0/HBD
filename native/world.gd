extends Node3D
## Static HBD scenery. Source coordinates are in metres, with +Z south.
const Detail = preload("res://detail.gd")
const CELL := 3.0
const UP := Vector3.UP
const SIDE := Vector3.RIGHT
const FRONT := Vector3.BACK
const DIRECTIONS := [SIDE, FRONT, -SIDE, -FRONT]
const PALETTE := [
	["8ca5c5","192337","ff933b"], # dungeon
	["9ebea7","162d2d","69ffb7"], # crypts
	["82bdf7","1b3d55","5ddaff"], # permafrost
	["c1a296","462a29","ffbc69"], # ruins
	["c596ae","441825","ff452a"], # throne
	["84cbd0","143341","6eeeff"], # belfry
	["d29378","421b12","ff500c"], # foundry
	["b5a3ea","271d4a","a385ff"], # orrery
	["87c0aa","122e2e","6effc4"], # school
	["aec6fa","596888","ffc26f"], # harbour
]
var layout: Dictionary
var zone: int
var rng := RandomNumberGenerator.new()
var body: StaticBody3D
var materials := {}
var batches := {}
var primitives := {}
var water: MeshInstance3D
var lamps: Array[Vector3] = []
var lights: Array[OmniLight3D] = []
var time := 0.0
var environment: Environment
var sun: DirectionalLight3D
var refresh := 0.0
var skyline := false
var window_group := ""
var windows := {}
var room_id := -1
# Godot culls an entire MultiMesh at once. Keep walls with their source
# room, even where an outer trim extends past the tile boundary.
const SECTOR := CELL * 8.0
var last_sort := Vector3.INF
var hue: Color
var warm := Color("ff913b")

func _stone(key: String, tint: Color, texture := "", scale := 1.0, rough := 0.8, metal := 0.0, glow := 0.0) -> void:
	var m := StandardMaterial3D.new()
	m.albedo_color = tint
	m.roughness = rough
	m.metallic = metal
	if texture:
		var path := "res://assets/textures/%s_" % texture
		m.albedo_texture = load(path + "color.jpg")
		m.uv1_triplanar = true
		m.uv1_world_triplanar = true
		m.uv1_scale = Vector3.ONE / scale
		m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
		if ResourceLoader.exists(path + "normal.jpg"):
			m.normal_enabled = true
			m.normal_texture = load(path + "normal.jpg")
			m.normal_scale = 1.3
			m.roughness_texture = load(path + "rough.jpg")
		# Indoor masonry and regular tiles can use the built-in box UVs.
		if key in ["floor","vault"] or (key=="wall" and zone!=9):
			m.uv1_triplanar = false
			m.uv1_world_triplanar = false
			m.uv1_scale = Vector3.ONE
	if glow > 0.0:
		m.emission_enabled = true
		m.emission = tint
		m.emission_energy_multiplier = glow
	materials[key] = m

func _palette() -> void:
	hue = Color(PALETTE[zone][2])
	_stone("wall", Color("bfdffb") if zone == 2 else Color.WHITE, "ruins" if zone == 3 else "wall", 3.8)
	_stone("floor", Color.WHITE, "wood" if zone == 9 else "floor", 3.3, 0.56 if zone in [2,5,8] else 0.92)
	_stone("vault", Color("aaa597"), "ashlar", 3.0)
	_stone("trim", Color("dad1c3"), "ashlar", 2.0)
	_stone("wood", Color("ddba9a"), "wood", 2.1)
	_stone("black", Color("19191d"))
	_stone("iron", Color("857971"), "metal", 1.7, 0.69, 0.6)
	_stone("gold", Color("c58439"), "", 1, 0.32, 0.66)
	_stone("slate", Color("40465f"), "paving", 2.5)
	_stone("cloth", Color("741d2a"))
	_stone("fire", Color("ff912f"), "", 1, 1, 0, 4)
	_stone("core", Color("ffe6a4"), "", 1, 1, 0, 6)
	_stone("glass", hue, "", 1, 0.14, 0.12, 1.55)
	_stone("gem", hue, "", 1, 0.22, 0.29, 0.16)
	var box := BoxMesh.new()
	primitives.box = box
	var ball := SphereMesh.new()
	ball.radial_segments = 10
	ball.rings = 5
	primitives.ball = ball
	var small := SphereMesh.new()
	small.radial_segments = 5
	small.rings = 2
	primitives.ball_far = small
	for k in ["spire","pillar","bell","roof"]:
		var shape := CylinderMesh.new()
		shape.height = 1.0
		shape.rings = 0
		shape.top_radius = {"spire":0.0,"pillar":0.5,"bell":0.31,"roof":0.0}[k]
		shape.radial_segments = 4 if k == "roof" else 10
		primitives[k] = shape
		if k != "roof":
			var low := shape.duplicate() as CylinderMesh
			low.radial_segments = 6
			primitives[k+"_far"] = low

func _part(key: String, p: Vector3, size: Vector3, basis3 := Basis.IDENTITY, form := "box") -> void:
	var batch: String
	if window_group != "":
		batch = "%s %s window %s" % [key,form,window_group]
	elif skyline:
		# Distant scenery lies outside the playable piers and their shadow range.
		batch = "%s %s city %d %d" % [key,form,floori(p.x/96.0),floori(p.z/96.0)]
	elif zone == 9:
		batch = "%s %s pier %d %d" % [key, form, floori(p.x/30.), floori(p.z/30.)]
	else:
		var sx := floori(p.x/SECTOR)
		var sz := floori(p.z/SECTOR)
		if room_id >= 0:
			var room: Dictionary = layout.rooms[room_id]
			# Avoid extra batches just for mouldings outside a room's bounds.
			sx = floori(clampf(p.x-room.x*CELL,0.,room.w*CELL-.01)/SECTOR)
			sz = floori(clampf(p.z-room.y*CELL,0.,room.h*CELL-.01)/SECTOR)
		batch = "%s %s %d %d %d" % [key, form, room_id, sx, sz]
	if not batches.has(batch):
		batches[batch] = []
	batches[batch].append(Transform3D(basis3.scaled_local(size), p))

func _commit() -> void:
	for batch: String in batches:
		var info := batch.split(" ")
		var key := info[0]
		var form := info[1]
		var node := Detail.instances(self,primitives[form],batches[batch],materials[key])
		if key in ["core", "glass", "fire"] or info[2] in ["city","window"] or (info[2]=="pier" and key in ["iron","gold"]):
			node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if info[2]=="window":
			windows[info[3]].parts.append(node)
		elif primitives.has(form+"_far") and info[2]!="city":
			var proxy := Detail.instances(self,primitives[form+"_far"],batches[batch],materials[key])
			proxy.cast_shadow = node.cast_shadow
			Detail.link(proxy,[node],19.)
	batches.clear()
	if windows.is_empty():return
	# At distance replace the separate frames, dark panes and lamps in
	# each street section with one coloured plane per window in one draw.
	var pane := QuadMesh.new()
	pane.size = Vector2(.72,1.68)
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.emission_enabled = true
	mat.emission_operator = BaseMaterial3D.EMISSION_OP_MULTIPLY
	mat.emission = Color.WHITE
	mat.emission_energy_multiplier = 4.
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	for group in windows.values():
		var proxy := Detail.instances(self,pane,group.transforms,mat,group.colors)
		proxy.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		Detail.link(proxy,group.parts,40.)
	windows.clear()

func _bar(key: String, a: Vector3, b: Vector3, width: float, depth := 0.0) -> void:
	var d := b - a
	var orient := Basis(Quaternion(UP, d.normalized()))
	_part(key,(a+b)*0.5,Vector3(width,d.length()+width*0.15, depth if depth else width),orient)

func _solid(p: Vector3, size: Vector3) -> void:
	var c := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = size
	c.shape = shape
	c.position = p
	body.add_child(c)

func _atmosphere() -> void:
	var outdoors := zone == 9
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(PALETTE[zone][1])
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(PALETTE[zone][0])
	env.ambient_light_energy = 0.60 if outdoors else 0.38
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 1.14
	env.fog_enabled = true
	env.fog_density = 0.011 if outdoors else 0.026
	env.fog_light_color = env.background_color
	env.fog_light_energy = 1.2
	env.fog_sky_affect = 0.12
	if zone == 1:
		env.ambient_light_color = Color("708999")
		env.ambient_light_energy = .135
		env.fog_density = .055
		env.fog_light_color = Color("0d1920")
		env.fog_light_energy = .52
		warm = Color("ffac60")
	if RenderingServer.get_current_rendering_method() == "forward_plus":
		env.ssao_enabled = true
		env.ssao_radius = 1.25
		env.ssao_intensity = 2.1
		env.glow_enabled = true
		env.glow_intensity = 0.60
	if outdoors:
		var sky := Sky.new()
		var sunset := ProceduralSkyMaterial.new()
		sunset.sky_top_color = Color("101438")
		sunset.sky_horizon_color = Color("fa9b75")
		sunset.sky_curve = 0.35
		sunset.ground_horizon_color = sunset.sky_horizon_color
		sunset.ground_bottom_color = Color("263349")
		sunset.sun_angle_max = 12.0
		sky.sky_material = sunset
		env.sky = sky
		env.background_mode = Environment.BG_SKY
		sun = DirectionalLight3D.new()
		sun.rotation_degrees = Vector3(-12,155,0)
		sun.light_energy = 1.85
		sun.light_color = Color("ffbb84")
		sun.shadow_enabled = true
		sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
		sun.directional_shadow_max_distance = 55.0
		add_child(sun)
	var world := WorldEnvironment.new()
	environment = env
	world.environment = env
	add_child(world)

func set_performance(enabled: bool):
	if RenderingServer.get_current_rendering_method() == "forward_plus":
		environment.ssao_enabled = not enabled
		environment.glow_enabled = not enabled
	if sun:
		sun.directional_shadow_max_distance = 30.0 if enabled else 55.0

func build(z: Dictionary) -> void:
	layout=z
	zone = int(z.id)
	rng.seed = 111731 + zone
	_palette()
	_atmosphere()
	body = StaticBody3D.new()
	body.collision_layer = 1
	add_child(body)
	var w := int(z.w)
	var h := int(z.h)
	var grid: Array = z.grid
	var center := Vector3(w*1.5,0,h*1.5)
	_solid(center-UP*0.5, Vector3(w*CELL,1,h*CELL))
	# Horizontal runs share one collision box, even behind the visible walls.
	for y in h:
		var x := 0
		while x < w:
			if grid[y*w+x]:
				x += 1
				continue
			var start := x
			while x < w and not grid[y*w+x]:
				x += 1
			_solid(Vector3((x+start)*1.5,8,(y+0.5)*CELL),Vector3((x-start)*CELL,16,CELL))
	if zone != 9:
		# Occlude only inside the solid wall footprint, never across a doorway.
		get_viewport().use_occlusion_culling = true
		for shape in body.get_children():
			if shape.position.y < 1:continue
			var block := BoxOccluder3D.new()
			block.size = Vector3(shape.shape.size.x-.12,3.2,CELL-.12)
			var occluder := OccluderInstance3D.new()
			occluder.occluder = block
			occluder.position = Vector3(shape.position.x,1.6,shape.position.z)
			add_child(occluder)
	else:
		get_viewport().use_occlusion_culling = false
	var heights := PackedFloat32Array()
	heights.resize(w*h)
	for i in w*h:
		if grid[i]:
			heights[i] = maxf(3.4, z.ceilY[i]-z.floorY[i]) if z.roomAt[i] >= 0 else 3.55
	for i in w*h:
		if not grid[i]:
			continue
		var x := i%w
		var y := floori(float(i)/w)
		var p := Vector3((x+0.5)*CELL,0,(y+0.5)*CELL)
		var top := heights[i]
		room_id = int(z.roomAt[i])
		var passage: bool = room_id < 0
		_part("floor",p-UP*0.25,Vector3(3,0.5,3))
		if zone != 9:
			_part("vault",p+UP*(top+0.16),Vector3(3,0.32,3))
		for d: Vector3 in DIRECTIONS:
			var j := i+int(d.x)+w*int(d.z)
			var q := p+d*1.5
			var basis3 := Basis(UP.cross(d),UP,d)
			if not grid[j]:
				if zone == 9:
					_quay(q,basis3,(x+y)%3)
				else:
					_wall(q,basis3,top,passage,x+y)
			elif zone != 9 and top > heights[j]+0.01:
				_part("trim",q+d*0.06+UP*((top+heights[j])*0.5),Vector3(3,top-heights[j],0.12),basis3)
			if zone != 9 and not passage and grid[j] and z.roomAt[j] < 0:
				_gateway(q,basis3)
	room_id = -1
	for t in z.content.torches:
		_sconce(t)
	for i in z.rooms.size():
		room_id = i
		_chamber(z.rooms[i])
	room_id = -1
	if zone == 9:
		skyline = true
		_city(center,w,h)
		skyline = false
	if zone in [5,9]:
		_river(z,center)
	_commit()
	for i in mini(lamps.size(),10):
		var light := OmniLight3D.new()
		light.omni_range = 6.8 if zone==1 else 9.5
		light.omni_attenuation = 1.35
		light.light_color = warm
		light.visible = false
		add_child(light)
		lights.append(light)

func _wall(p: Vector3, b: Basis, height: float, passage: bool, n: int) -> void:
	var along := b.x
	var inward := -b.z
	_part("wall",p+b.z*0.18+UP*height*0.5,Vector3(3,height,0.36),b)
	_part("trim",p+UP*0.16,Vector3(3,0.32,0.19),b)
	_part("trim",p+UP*(height-0.18),Vector3(3,0.32,0.33),b)
	if n%2 == 0:
		var col := p-along*1.35
		_part("trim",col+UP*(height*0.5),Vector3(0.39,height,0.39),b,"pillar")
		for y: float in [0.26,height-0.42]:
			_part("trim",col+UP*y,Vector3(0.56,0.48,0.56),b)
			_part("gold" if zone in [4,7] else "iron",col+UP*y,Vector3(0.58,0.10,0.58),b)
	if passage:
		if n%3 == 0:
			_part("trim",p+inward*0.75+UP*(height-0.10),Vector3(0.33,0.22,1.5),b)
			_bar("trim",p+UP*(height-0.9),p+inward*0.85+UP*height,0.22)
		return
	if zone == 0 and n%3 == 1:
		_part("black",p+UP*1.78,Vector3(1.70,1.84,0.05),b)
		for k in range(-3,4):
			_part("iron",p+along*0.24*k+UP*1.8+inward*0.06,Vector3(0.057,1.95,0.063),b)
		for y: float in [0.85,2.71]:
			_part("trim",p+UP*y,Vector3(1.93,0.14,0.32),b)
	elif zone == 2:
		for k in 5:
			var length := rng.randf_range(0.38,1.67)
			var icicle := p+along*rng.randf_range(-1.28,1.28)+inward*0.20+UP*(height-length*0.5)
			_part("gem",icicle,Vector3(0.32,length,0.32),Basis(SIDE,PI),"spire")
	elif zone == 6 and n%4 == 2:
		var mouth := p+UP*1.42+inward*0.08
		_part("iron",mouth,Vector3(2.36,2.63,0.38),b)
		_part("glass",mouth+inward*0.21,Vector3(1.96,2.27,0.12),b)
		for k in range(-3,4):
			_part("iron",mouth+inward*0.32+along*k*0.29,Vector3(0.11,2.38,0.13),b)
		lamps.append(mouth+inward*0.9)
	elif zone == 8:
		for y: float in [0.48,0.84]:
			_part("gold",p+inward*0.16+UP*y,Vector3(0.22,3.05,0.22),b*Basis(FRONT,PI/2),"pillar")
			_part("iron",p+inward*0.16+UP*y,Vector3(0.33,0.1,0.33),b*Basis(FRONT,PI/2),"pillar")
	elif height > 4.1 and n%3 == 1:
		_lancet(p+inward*0.05,b,height)
	elif zone in [3,4] and n%3 == 2:
		var hanging := p+UP*(height-1.85)+inward*0.13
		_part("cloth",hanging,Vector3(1.32,3.11,0.05),b)
		_part("gold",hanging+UP*1.53,Vector3(1.70,0.09,0.10),b)
		for side: int in [-1,1]:
			_part("gold",hanging+along*0.58*side+inward*0.03,Vector3(0.055,3.11,0.025),b)
			_part("gold",hanging+inward*(.055+.006*side),Vector3(0.08,1.40,0.045),b*Basis(FRONT,side*0.49))
	elif zone == 1 and n%2 == 1:
		for row in 3:
			var tomb := p+UP*(0.66+0.93*row)
			_part("black",tomb,Vector3(2.28,0.62,0.06),b)
			_part("trim",tomb-UP*0.36,Vector3(2.50,0.12,0.56),b)
			_part("gold",tomb+inward*0.05,Vector3(0.45,0.18,0.06),b)
	if n%3 == 0:
		for i in 4:
			var stone := p+inward*rng.randf_range(0.22,0.65)+along*rng.randf_range(-1.1,1.1)
			_part("trim",stone,Vector3(0.16,0.13,0.24)*rng.randf_range(0.45,1.47),Basis(UP,rng.randf_range(0,PI))*Basis(SIDE,0.31))

func _lancet(p: Vector3,b: Basis,height: float) -> void:
	var h := minf(4.5,height-2.65)
	var lintel := p+UP*(height-1.64)
	_part("black",lintel-UP*h*0.5,Vector3(1.65,h,0.12),b)
	for i in range(-1,2):
		var pane := lintel+b.x*i*0.49-b.z*0.075
		var extension := 0.56 if i == 0 else 0.08
		_part("glass",pane-UP*(h-extension)*0.5,Vector3(0.38,h+extension,0.06),b)
		for k in range(1,4):
			_part("iron",pane-UP*h*0.25*k-b.z*0.057,Vector3(0.405,0.06,0.06),b)
	for s: int in [-1,1]:
		var edge := lintel+b.x*s*0.9
		_part("trim",edge-UP*h*0.5,Vector3(0.20,h,0.41),b)
		_bar("trim",edge,lintel+UP*1.06,0.2)
	_part("trim",lintel-UP*h,Vector3(2.14,0.17,0.54),b)

# Stagger neighbouring voussoirs in depth. Coplanar outer faces at the
# joints caused the stone grain to alternate as the camera moved.
func _arch_stone(a:Vector3,b:Vector3,normal:Vector3,width:float,depth:float,index:int):
	var y := (b-a).normalized()
	var basis3 := Basis(y.cross(normal),y,normal)
	_part("trim",(a+b)*.5,Vector3(width,a.distance_to(b)+width*.15,depth+.024*(index%2)),basis3)

func _gateway(p: Vector3,b: Basis) -> void:
	for s: int in [-1,1]:
		var spring := p+b.x*s*1.39
		_part("trim",spring+UP*1.10,Vector3(0.27,2.25,0.54),b)
		_part("gold",spring+UP*2.15,Vector3(0.38,0.15,0.58),b)
		var prev := spring+UP*2.25
		for i in range(1,6):
			var t := i*0.2
			var next := p+b.x*s*1.39*(1-t*t)+UP*(2.25+1.06*t)
			_arch_stone(prev,next,b.z,.30,.30,i+int(s>0))
			prev = next
	_part("gold",p+UP*3.23,Vector3(0.32,0.32,0.4),b*Basis(FRONT,PI/4))
	_part("core",p+UP*3.23-b.z*0.21,Vector3(0.14,0.14,0.062),b*Basis(FRONT,PI/4))
	lamps.append(p+UP*2.83-b.z*1.1)

func _sconce(t: Dictionary) -> void:
	var d := Vector3(t.wx,0,t.wy)
	var p := Vector3(t.x,2.28,t.z)-d*0.21
	_bar("iron",p-UP*0.15,p+d*0.44-UP*0.68,0.092)
	_part("iron",p-UP*0.14,Vector3(0.23,0.34,0.23),Basis(SIDE,PI),"bell")
	_part("gold",p,Vector3(0.28,0.08,0.28),Basis.IDENTITY,"pillar")
	_part("fire",p+UP*0.18,Vector3(0.22,0.44,0.22),Basis(SIDE,0.14),"spire")
	_part("core",p+UP*0.087,Vector3(0.19,0.20,0.19),Basis.IDENTITY,"ball")
	lamps.append(p-d*0.41+UP*0.09)

func _ring(key: String, p: Vector3, r: float, width: float, tilt := Basis.IDENTITY) -> void:
	# A continuous tube replaces overlapping boxes with coincident top faces.
	var hoop := TorusMesh.new()
	hoop.outer_radius = r+width*.5
	hoop.inner_radius = r-width*.5
	hoop.rings = 64
	hoop.ring_segments = 5
	var node := MeshInstance3D.new()
	node.mesh = hoop
	node.material_override = materials[key]
	node.transform = Transform3D(tilt,p)
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(node)

func _chamber(r: Dictionary) -> void:
	var c := Vector3((r.x+r.w*0.5)*CELL,0,(r.y+r.h*0.5)*CELL)
	var high := maxf(3.4,r.ceil)
	var rx: float = r.w*1.5
	var rz: float = r.h*1.5
	if zone == 9:
		if r.id in ["dock","wharf","east","west","gates"]:
			_crane(c+SIDE*(rx-3.0)+FRONT*(rz-3.0))
		return
	if high > 4.5 and rx >= 7:
		var rise := minf(high*0.36,3.5)
		for k in range(3,int(r.h),3):
			var center := c+FRONT*(k*3.0-rz)
			for s: int in [-1,1]:
				var prev := center+SIDE*s*rx+UP*(high-rise)
				for j in range(1,8):
					var t := j/7.0
					var end := center+SIDE*s*rx*(1.0-t*t)+UP*(high-rise+rise*t)
					_arch_stone(prev,end,FRONT,.37,.42,j+int(s>0))
					prev = end
			_part("gold",center+UP*(high-0.23),Vector3(0.59,0.40,0.59),Basis.IDENTITY,"bell")
	if r.id in ["hall","throne","guard","spirits","lab","icehall"]:
		var hub := c+UP*(high*0.62 if zone in [7,5] else high*0.75)
		if zone == 7:
			_part("gem",hub,Vector3.ONE*5.25,Basis.IDENTITY,"ball")
			for i in 4:
				var tilt := Basis(SIDE,i*0.29)*Basis(FRONT,-0.28*i)
				_ring("gold",hub,3.5+i*0.85,0.088,tilt)
				_part("glass",hub+tilt*Basis(UP,i*1.97).x*(3.5+i*0.85),Vector3.ONE*0.62,Basis.IDENTITY,"ball")
			for k in 225:
				var star := Vector3(rng.randf_range(-rx,rx),high-0.18,rng.randf_range(-rz,rz))
				_part("core",c+star,Vector3.ONE*rng.randf_range(0.02,0.099))
		elif zone == 5:
			_part("gold",hub,Vector3(3.9,3.3,3.9),Basis.IDENTITY,"bell")
			_part("iron",hub-UP*1.80,Vector3(4.66,0.38,4.66),Basis.IDENTITY,"pillar")
			_part("gold",hub-UP*2.11,Vector3.ONE*1.29,Basis.IDENTITY,"ball")
			_bar("iron",hub,c+UP*high,0.4)
			for k in 3:
				_ring("glass",hub-UP*(0.62+k*0.25),1.81+k*0.054,0.053)
			for n in 12:
				var spoke := Basis(UP,n*PI/6).x
				_bar("gold",hub+spoke*1.92-UP*1.45,hub+spoke*1.26+UP*1.55,0.12)

		elif zone == 8:
			_school(c,rx,rz)
		else:
			var radius := clampf(high*0.33,1.4,3.5)
			_ring("iron",hub,radius,0.14)
			for j in 12:
				var q := hub+Basis(UP,j*PI/6).x*radius
				_part("core",q+UP*0.26,Vector3(0.087,0.43,0.087),Basis.IDENTITY,"spire")
				if j%3 == 0:
					_bar("iron",q,c+UP*high,0.06)
		_ring("gold",c+UP*(.046 if zone==4 else .022),rx*0.48,0.027)
		_ring("gold",c+UP*(.046 if zone==4 else .022),rx*0.5,0.027)
		var fill := OmniLight3D.new()
		fill.position = hub-UP*(3.45 if zone in [5,7,8] else 0.55)
		fill.light_color = hue
		fill.light_energy = .38 if zone==1 else 1.95
		fill.omni_attenuation = 0.58
		fill.omni_range = maxf(rx,rz)*1.13
		add_child(fill)
	if zone == 4:
		_part("cloth",c+UP*0.012,Vector3(4.5,0.025,rz*2.0))
		for s: int in [-1,1]:
			_part("gold",c+SIDE*s*2.12+UP*0.026,Vector3(0.075,0.008,rz*2.0))
	if zone == 0 and r.id == "cell":
		var bed := c-SIDE*(rx-0.37)-FRONT*(rz-2.3)
		_part("wood",bed+UP*0.4,Vector3(0.70,0.22,2.24))
		_part("cloth",bed+UP*0.56,Vector3(0.66,0.15,2.13))
		_solid(bed+UP*0.30,Vector3(0.70,0.60,2.24))
	if zone in [1,2,3] and rx > 10:
		for sx: int in [-1,1]:
			for sz: int in [-1,1]:
				var plinth := c+SIDE*sx*(rx-0.36)+FRONT*sz*(rz-2.40)
				# A room corner may also be the mouth of a corridor.
				var outside := int(r.x+r.w if sx>0 else r.x-1)
				var row := int(r.y+r.h-1 if sz>0 else r.y)
				if layout.grid[int(row*layout.w+outside)] or layout.grid[int((row-sz)*layout.w+outside)]:
					continue
				_part("trim",plinth+UP*0.49,Vector3(0.68,0.98,2.42))
				_part("vault",plinth+UP*1.055,Vector3(0.72,0.16,2.56))
				_part("gold",plinth+UP*1.15,Vector3(0.11,0.03,2.13))
				_part("gold",plinth+UP*1.15-FRONT*0.60+UP*.006,Vector3(0.59,0.03,0.12))
				_solid(plinth+UP*0.56,Vector3(0.70,1.12,2.56))

func _school(c: Vector3,rx: float,rz: float) -> void:
	for s: int in [-1,1]:
		var board := c+SIDE*s*6.4-FRONT*(rz-0.21)+UP*2
		_part("wood",board,Vector3(6.6,3.54,0.27))
		_part("black",board+FRONT*0.15,Vector3(6.29,3.26,0.08))
		for k in 31:
			_part("trim",board+FRONT*0.20+SIDE*((k%10)*0.46-2.27)+UP*(0.99-floorf(k*0.1)*0.64),Vector3(0.048,0.36,0.022),Basis(FRONT,0.12))
		for k in 5:
			var desk := c+SIDE*s*(rx-3.0)+FRONT*((k-2)*6.0+1.23)
			_part("wood",desk+UP*0.84,Vector3(1.32,0.12,0.77))
			_part("wood",desk+UP*0.45+FRONT*0.76,Vector3(1.27,0.11,0.33))
			for j: int in [-1,1]:
				_part("wood",desk+SIDE*j*0.56+UP*0.42,Vector3(0.11,0.84,0.65))
				_part("wood",desk+SIDE*j*0.56+UP*0.23+FRONT*0.76,Vector3(0.11,0.46,0.35))
			_part("trim",desk+UP*0.936,Vector3(0.42,0.045,0.31),Basis(UP,0.38))
			_solid(desk+UP*0.45+FRONT*0.27,Vector3(1.32,0.90,1.32))
	# A lifeboat hanging over the class, held by two ropes.
	var boat := c+UP*5.0
	for k in range(-5,6):
		var width := 1.57-0.047*k*k
		var point := boat+FRONT*k*0.74+UP*0.018*k*k
		_part("wood",point,Vector3(width*1.92,0.18,0.79))
		for side: int in [-1,1]:
			_part("wood",point+SIDE*side*width+UP*0.38,Vector3(0.15,0.95,0.86),Basis(UP,side*0.126*k)*Basis(FRONT,-side*0.20))
			if abs(k)==3:
				_bar("gold",point+SIDE*side*width,point+SIDE*side*width+UP*6,0.05)
		if k%3 == 0:
			_part("wood",point+UP*0.58,Vector3(width*2.08,0.10,0.42))

func _quay(p: Vector3,b: Basis, n: int) -> void:
	_part("wall",p-UP*1.52,Vector3(3.0,3.02,0.28),b)
	_part("wood",p+UP*0.71,Vector3(3.0,0.13,0.12),b)
	_part("iron",p+UP*0.39,Vector3(3.0,0.05,0.06),b)
	_part("wood",p-b.x*1.43-UP*0.6,Vector3(0.28,3.25,0.27),b)
	if n == 0:
		_part("gold",p-b.x*1.43+UP*0.94,Vector3(0.31,0.097,0.31),b)

func _crane(p: Vector3) -> void:
	_part("wood",p+UP*4.6,Vector3(0.61,9.2,0.68))
	_solid(p+UP*4.6,Vector3(0.61,9.2,0.68))
	_bar("wood",p+UP*8.6+SIDE*2.8,p+UP*8.6-SIDE*8.7,0.48)
	_bar("wood",p+UP*3.1,p+UP*8.6-SIDE*6.4,0.37)
	_bar("iron",p+UP*8.6-SIDE*8,p+UP*4.6-SIDE*8,0.085)
	_part("wood",p+UP*4.3-SIDE*8,Vector3(1.7,1.6,1.61))
	for dx in [-0.62,0.62]:
		_part("iron",p+UP*4.3-SIDE*(8+dx),Vector3(0.115,1.63,1.65))

func _city(center: Vector3,w: int,h: int) -> void:
	# Two irregular rows of distant buildings beyond the walkable piers.
	for d: Vector3 in DIRECTIONS:
		var b := Basis(UP.cross(d),UP,d)
		for row in 2:
			for i in range(-11,12):
				var r := rng.randf_range(3.15,4.35)
				var high := rng.randf_range(4.0,13.4)+row*8.5
				var p := center+d*(maxi(w,h)*1.5+7.0+row*13.0+rng.randf_range(-2.2,2.2))+b.x*8.74*i
				var tower := i%5 == 0
				if tower:
					high += rng.randf_range(6,16)
				_part("wall",p+UP*(high*0.5-2),Vector3(2*r,high+4,2*r),b,"pillar" if tower else "box")
				var peak := 13.0 if tower else 5.85
				_part("slate",p+UP*(high+peak*0.5),Vector3.ONE*0.01+Vector3(r*2.23 if tower else r*3.12,peak,r*2.23 if tower else r*3.12),b*Basis(UP,PI/4),"spire" if tower else "roof")
				_part("wood",p+UP*high,Vector3(r*2.12,0.47,r*2.12),b,"pillar" if tower else "box")
				if tower:
					_bar("gold",p+UP*(high+peak-1),p+UP*(high+peak+2),0.14)
					_part("core",p+UP*(high+peak),Vector3.ONE*0.45,Basis.IDENTITY,"ball")
				window_group = "%s_%d" % [DIRECTIONS.find(d),floori((i+11)/5.)]
				if not windows.has(window_group):
					windows[window_group] = {"parts":[],"transforms":[],"colors":PackedColorArray()}
				var group: Dictionary = windows[window_group]
				for level in range(1,ceili(high/3.6)):
					for offset: float in [-1.76,0.0,1.76]:
						var sill := p-d*(r+0.07)+UP*(high-level*3.41)+b.x*offset
						var lit := rng.randf()<0.27
						group.transforms.append(Transform3D(b,sill-d*.10))
						group.colors.append(Color("ff913b").srgb_to_linear() if lit else Color("0d0e11").srgb_to_linear())
						_part("fire" if lit else "black",sill,Vector3(0.72,1.68,0.19),b)
						_part("wood",sill-d*0.12,Vector3(0.81,0.12,0.08),b)
				window_group = ""

func _river(z: Dictionary,center: Vector3) -> void:
	var mask := Image.create(int(z.w),int(z.h),false,Image.FORMAT_R8)
	if zone == 9:
		for i in z.grid.size():
			if z.grid[i] and z.floorY[i] > 1:
				mask.set_pixel(i%int(z.w),floori(i/z.w),Color.WHITE)
				var p := Vector3((i%int(z.w)+0.5)*CELL,0,floori(i/z.w)*CELL+1.5)
				_part("trim",p,Vector3(3,0.036,3))
	var wet := ShaderMaterial.new()
	wet.shader = preload("res://world/water.gdshader")
	wet.set_shader_parameter("dry",ImageTexture.create_from_image(mask))
	wet.set_shader_parameter("span",Vector2(z.w*CELL,z.h*CELL))
	wet.set_shader_parameter("exterior",zone==9)
	var plane := PlaneMesh.new()
	plane.size = Vector2(z.w*CELL,z.h*CELL)*(1.8 if zone==9 else 1.0)
	plane.subdivide_depth = 110 if zone==9 else 92
	plane.subdivide_width = plane.subdivide_depth
	water = MeshInstance3D.new()
	water.mesh = plane
	water.position = center+UP*(0.095 if zone == 5 else -1.6)
	water.material_override = wet
	water.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(water)

func set_tide(height: float) -> void:
	if zone == 9 and water:
		water.position.y = height

func _process(delta: float) -> void:
	time += delta
	refresh -= delta
	if refresh <= 0.0 and not lights.is_empty():
		var camera := get_viewport().get_camera_3d()
		if not camera:
			return
		var here := camera.global_position
		if here.distance_squared_to(last_sort) > 1.0:
			last_sort = here
			lamps.sort_custom(func(a: Vector3,b: Vector3): return a.distance_squared_to(here) < b.distance_squared_to(here))
		for i in lights.size():
			lights[i].position = lamps[i]
			lights[i].visible = lamps[i].distance_squared_to(here)<1600.0
		refresh = 0.24
	for lamp in lights:
		var t := time+lamp.position.x*0.6+lamp.position.z
		lamp.light_energy = (2.5 if zone==1 else 4.1) + 0.31*sin(t*7.0) + 0.21*sin(t*13.48)
