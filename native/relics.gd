extends Node3D
const GOLD=Color("f7bd61")
const TEAL=Color("62eee5")
const WOOD=Color("542d1c")
const DARK=Color("2b303c")
var spin:Node3D
var phase=0.
var door=false
var obstacle:StaticBody3D
const PROP_LAYER=8

func solid(size:Vector3):
	obstacle=StaticBody3D.new()
	obstacle.collision_layer=PROP_LAYER
	obstacle.collision_mask=0
	add_child(obstacle)
	var shape=CollisionShape3D.new()
	shape.shape=BoxShape3D.new()
	shape.shape.size=size
	shape.position.y=size.y*.5
	obstacle.add_child(shape)

func collect():
	if obstacle:obstacle.collision_layer=0
	hide()


func mesh(parent,type,pos,scale3,c,lit=false):
	var m=MeshInstance3D.new()
	parent.add_child(m)
	var mat=StandardMaterial3D.new()
	mat.albedo_color=c
	mat.roughness=.47
	mat.metallic=.46 if c==GOLD else .18
	if lit:
		mat.emission_enabled=true
		mat.emission=c
		mat.emission_energy_multiplier=1.1 if parent==spin else 2.2
	m.material_override=mat
	m.mesh=type
	m.position=pos
	m.scale=scale3
	return m

func box(pos,s,c,lit=false,parent=self):
	return mesh(parent,BoxMesh.new(),pos,s,c,lit)

func ring(pos,r,c,flat=false,parent=self):
	var t=TorusMesh.new()
	t.inner_radius=.93
	t.outer_radius=1.
	t.rings=36
	t.ring_segments=6
	var m=mesh(parent,t,pos,Vector3.ONE*r,c,true)
	if not flat:m.rotation.x=PI/2
	return m

func make(it,game):
	var c=TEAL if it.what in ["altar","seal","exit","resonator"] else GOLD
	var center=Vector3.UP
	var what=it.what
	if what=="barrier":
		var b=StaticBody3D.new()
		add_child(b)
		var col=CollisionShape3D.new()
		col.shape=BoxShape3D.new()
		col.shape.size=Vector3(2.98,3.8,.22)
		col.position.y=1.9
		b.add_child(col)
		if it.type=="chain" or game.zone.grid[int(it.cy*game.zone.w+it.cx-1)]==1:rotation.y=PI/2
		for i in range(-5,6):
			box(Vector3(i*.28,1.9,0),Vector3(.095,3.8,.14),DARK)
		for y in [.24,1.4,2.85]:box(center*y,Vector3(3,.15,.23),WOOD)
		ring(center*1.4,.42,GOLD)
		return
	if what=="exit":
		door=true
		if it.dir=="back":c=GOLD
		for s in [-1,1]:
			box(Vector3(s*1.14,1.32,0),Vector3(.28,2.7,.42),DARK)
			for y in [.2,2.5]:box(Vector3(s*1.14,y,0),Vector3(.41,.19,.52),GOLD)
			box(Vector3(s*.6,2.97,0),Vector3(1.63,.18,.44),GOLD).rotation.z=-s*.69
		ring(center*1.52,1.07,c)
		ring(center*1.52,.83,c)
		box(center*1.52,Vector3(.48,.48,.12),c,true).rotation.z=PI/4
		return
	if what=="chest":
		solid(Vector3(1.52,.88,.97))
		box(center*.42,Vector3(1.45,.84,.83),WOOD)
		for x in [-.58,0,.58]:box(Vector3(x,.46,0),Vector3(.1,.84,.9),GOLD)
		for y in [.1,.7]:box(center*y,Vector3(1.52,.07,.94),GOLD)
		box(center*.66,Vector3(.22,.19,.97),GOLD,true)
		return
	if what=="throne":
		solid(Vector3(3,1,2.2))
		box(center*.5,Vector3(3,1,2.2),DARK)
		box(Vector3(0,2,-.8),Vector3(2.5,4,.27),WOOD)
		for i in range(-3,4):box(Vector3(i*.38,2,-.76),Vector3(.09,6.-abs(i)*.56,.36),GOLD)
		return
	if what=="seal":
		for radius in [1.8,2.1,2.65]:ring(center*.04,radius,c,true)
		for i in 12:
			var a=i*PI/6
			box(Vector3(sin(a)*2.34,.04,cos(a)*2.34),Vector3(.23,.05,.23),c,true).rotation.y=a+PI/4
		return
	var small=what=="pickup"
	var w=.39 if small else .81
	solid(Vector3(w*1.24,1.02,w*1.24))
	for a in [[.12,.24,1.24,DARK],[.52,.7,.74,WOOD],[.87,.11,1.08,GOLD],[.97,.1,1.15,DARK]]:
		box(center*a[0],Vector3(w*a[2],a[1],w*a[2]),a[3])
	ring(center*.04,w*1.14,c,true)
	spin=Node3D.new()
	add_child(spin)
	if small and it.kind=="weapon":
		var v=game.weapon_model(it.ref)
		spin.add_child(v)
		v.scale=Vector3.ONE*.74
		v.rotation.z=.45
		spin.position.y=1.45
	elif small and it.kind in ["note","secret"]:
		for s in [-1,1]:
			box(Vector3(s*.145,0,0),Vector3(.285,.048,.44),Color("ebcb83"),true,spin).rotation.z=s*.21
		box(Vector3(0,-.055,0),Vector3(.62,.034,.49),WOOD,false,spin)
	elif what=="resonator" and game.id==5:
		for a in [[.2,.11,.44],[.15,.22,.21],[-.08,.46,.28],[-.36,.13,.47]]:
			mesh(spin,CylinderMesh.new(),center*a[0],Vector3(a[2]*2,a[1]/2,a[2]*2),GOLD)
		ring(center*.37,.12,c,false,spin)
	elif what=="statue":
		var label=Label3D.new()
		spin.add_child(label)
		label.text=it.name+"\n"+it.attr
		label.billboard=BaseMaterial3D.BILLBOARD_ENABLED
		label.font_size=62
		label.modulate=GOLD
		label.position.y=1
		mesh(spin,PrismMesh.new(),Vector3.ZERO,Vector3(.74,1.38,.74),GOLD)
	else:
		ring(Vector3.ZERO,w*.79,c,false,spin)
		box(Vector3.ZERO,Vector3.ONE*w*.55,c,true,spin).rotation=Vector3(.45,.2,.79)

func _process(dt):
	if door:
		var cam=get_viewport().get_camera_3d()
		if cam:rotation.y=atan2(cam.global_position.x-position.x,cam.global_position.z-position.z)
	if spin:
		phase+=dt
		spin.position.y=1.55+sin(phase*1.72)*.078
		spin.rotation.y+=dt*.69
