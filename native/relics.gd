extends Node3D
const Detail=preload("res://detail.gd")
const GOLD=Color("f7bd61")
const TEAL=Color("62eee5")
const WOOD=Color("542d1c")
const DARK=Color("2b303c")
var spin:Node3D
var phase=0.
var door=false
var spent=false
var lid:Node3D
var treasure:Node3D
var lit_ring:MeshInstance3D
var bell=false
var active=false
var swing:Tween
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
	if spent:return
	spent=true
	if obstacle:obstacle.collision_layer=0
	var tween=create_tween()
	if lid:
		treasure.show()
		# The lid pivots about the back edge, then the empty chest sinks.
		tween.tween_property(lid,"rotation:x",-1.92,.34).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		tween.tween_property(treasure,"position:y",.47,.28).as_relative().set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		tween.parallel().tween_property(treasure,"scale",Vector3.ONE*.01,.23).set_delay(.08)
		tween.tween_property(self,"position:y",-1.9,.47).as_relative().set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	else:
		if spin:
			tween.tween_property(spin,"position:y",.54,.24).as_relative()
			tween.parallel().tween_property(spin,"scale",Vector3.ONE*.02,.24)
		tween.tween_property(self,"scale",Vector3.ONE*.01,.18)
	tween.tween_callback(retire)

func retire():
	hide()
	set_process(false)

func open_gate(kind):
	if spent:return
	spent=true
	get_child(0).collision_layer=0
	var tween=create_tween()
	if kind=="cracked":
		tween.tween_property(self,"rotation:z",.09,.07)
		tween.tween_property(self,"position:y",-4.,.38).as_relative().set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	else:
		tween.tween_property(self,"position:y",4.,.48).as_relative().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tween.tween_callback(retire)

func pulse():
	var tween=create_tween()
	tween.tween_property(spin,"scale",Vector3.ONE*1.22,.13)
	tween.tween_property(spin,"scale",Vector3.ONE,.32).set_trans(Tween.TRANS_SINE)

func set_active(on,animate):
	active=on
	lit_ring.material_override.emission=TEAL if on else Color("37474c")
	if swing and swing.is_valid():swing.kill()
	spin.rotation.z=0
	spin.scale=Vector3.ONE
	if not on or not animate:return
	swing=create_tween().set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	if bell:
		for angle in [.68,-.52,.38,-.24,.12,0.]:
			swing.tween_property(spin,"rotation:z",angle,.21)
	else:
		swing.tween_property(spin,"scale",Vector3.ONE*1.28,.19)
		swing.tween_property(spin,"scale",Vector3.ONE,.31)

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
	if parent==self and flat:
		var low=t.duplicate()
		low.rings=16
		low.ring_segments=4
		var far=MeshInstance3D.new()
		far.mesh=low
		far.transform=m.transform
		far.material_override=m.material_override
		add_child(far)
		Detail.link(far,[m],13.+r*4.)
	return m

# Keep each hinge and moving assembly independent. Box parts on the
# same parent share a material and a single draw per colour.
func batch_boxes(parent):
	var groups={}
	for child in parent.get_children():
		if not child is MeshInstance3D or not child.mesh is BoxMesh:continue
		var mat=child.material_override
		var key=[mat.albedo_color,mat.emission_enabled]
		if not groups.has(key):groups[key]=[]
		groups[key].append(child)
	for group in groups.values():
		if group.size()<2:continue
		var node=MultiMeshInstance3D.new()
		var mm=MultiMesh.new()
		mm.transform_format=MultiMesh.TRANSFORM_3D
		mm.mesh=group[0].mesh
		mm.instance_count=group.size()
		node.multimesh=mm
		node.material_override=group[0].material_override
		for i in group.size():
			mm.set_instance_transform(i,group[i].transform)
			group[i].free()
		parent.add_child(node)

func make(it,game):
	if it.what in ["place","furniture"]:
		preload("res://interiors.gd").furnish(self,it.kind)
		var bounds=get_child(0).mesh.get_aabb()
		solid(Vector3(bounds.size.x,bounds.end.y,bounds.size.z))
		obstacle.get_child(0).position=Vector3(bounds.get_center().x,bounds.end.y*.5,bounds.get_center().z)
		if it.pos[2]:rotation.y=PI
		set_process(false)
		return
	build_parts(it,game)
	batch_boxes(self)
	if lid:batch_boxes(lid)
	if it.what in ["barrier","chest"]:
		var parts=find_children("*","GeometryInstance3D",true,false)
		var boxes=[]
		if lid:
			boxes.append([Vector3(0,.44,0),Vector3(1.46,.86,.86),WOOD])
			for x in [-.58,0.,.58]:
				boxes.append([Vector3(x,.44,0),Vector3(.1,.88,.90),GOLD])
			boxes.append([Vector3(0,.56,0),Vector3(1.52,.07,.94),GOLD])
		else:
			for i in range(-5,6):
				boxes.append([Vector3(i*.28,1.9,0),Vector3(.095,3.8,.14),DARK])
			for y in [.24,1.4,2.85]:boxes.append([Vector3.UP*y,Vector3(3,.15,.23),WOOD])
		Detail.colored_boxes(self,boxes,parts)

func build_parts(it,game):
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
		# The file is used from the cell (-local Z). Mount the lock outside
		# the crossbar instead of inside the bars.
		var front=Vector3.FORWARD if it.type=="chain" else Vector3.BACK
		var lock=center*1.4+front*.16
		box(lock,Vector3(.32,.33,.075),DARK)
		ring(lock+front*.062,.34,GOLD)
		box(lock+front*.065,Vector3(.12,.12,.04),GOLD,true).rotation.z=PI/4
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
	if what=="key":
		solid(Vector3(.64,1,.64))
		box(center*.5,Vector3(.64,1,.64),DARK)
		box(center,Vector3(.83,.09,.83),GOLD)
		spin=Node3D.new()
		add_child(spin)
		ring(center*.26,.34,GOLD,false,spin)
		box(Vector3.ZERO,Vector3(.055,.48,.055),GOLD,true,spin)
		for y in [-.2,-.12]:box(Vector3(.07,y,0),Vector3(.14,.04,.05),GOLD,true,spin)
		return
	if what=="chest":
		solid(Vector3(1.52,.88,.97))
		box(center*.19,Vector3(1.45,.38,.83),WOOD)
		for side in [-1,1]:
			box(Vector3(0,.48,side*.37),Vector3(1.45,.2,.09),WOOD)
			box(Vector3(side*.675,.48,0),Vector3(.1,.2,.67),WOOD)
		treasure=Node3D.new()
		add_child(treasure)
		treasure.hide()
		treasure.position.y=.43
		for i in 9:
			var coin=CylinderMesh.new()
			coin.radial_segments=10
			coin.rings=0
			var offset=Vector3((i%3-1)*.34,.04*(i%2), (floori(i/3.)-1)*.18)
			mesh(treasure,coin,offset,Vector3(.26,.024,.20),GOLD,i%3==1).rotation.z=sin(i*2.)*.32
		lid=Node3D.new()
		add_child(lid)
		lid.position=Vector3(0,.61,-.43)
		box(Vector3(0,.125,.43),Vector3(1.46,.25,.86),WOOD,false,lid)
		box(Vector3(0,.012,.43),Vector3(1.26,.025,.66),WOOD,false,lid)
		for x in [-.58,0,.58]:
			box(Vector3(x,.2,0),Vector3(.1,.37,.9),GOLD)
			for side in [-1,1]:box(Vector3(x,.46,.43*side),Vector3(.1,.18,.04),GOLD)
			box(Vector3(x,.13,.43),Vector3(.1,.28,.9),GOLD,false,lid)
		box(center*.1,Vector3(1.52,.07,.94),GOLD)
		for side in [-1,1]:
			box(Vector3(0,.56,.42*side),Vector3(1.52,.07,.1),GOLD)
			box(Vector3(.71*side,.56,0),Vector3(.1,.07,.84),GOLD)
		box(Vector3(0,0,.91),Vector3(.22,.19,.055),GOLD,false,lid)
		set_process(false)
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
	lit_ring=ring(center*.04,w*1.14,c,true)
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
		bell=true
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
	if spin and not spent:
		phase+=dt
		spin.position.y=1.55+sin(phase*1.72)*.078
		if not bell:spin.rotation.y+=dt*(1.15 if active else .69)

func partition(secret):
	solid(Vector3(3.01,4.2,.36))
	box(Vector3(0,2.1,0),Vector3(3,4.2,.36),WOOD if secret else DARK)
	for x in [-1.4,1.4]:
		box(Vector3(x,1.88,.21),Vector3(.16,3.76,.14),DARK if secret else GOLD)
	if secret:
		for side in [-1,1]:
			var shelf=Node3D.new()
			add_child(shelf)
			shelf.position=Vector3(side*.66,0,.19)
			shelf.scale=Vector3(.81,1.54,.72)
			preload("res://interiors.gd").furnish(shelf,"shelf" if side<0 else "empty_shelf")
		for x in [-1.24,1.24]:
			box(Vector3(x,.025,.84),Vector3(.033,.015,1.31),GOLD)
		box(Vector3(.93,1.24,.46),Vector3(.029,.28,.035),GOLD)
		ring(Vector3(.93,1.19,.49),.119,GOLD)
	else:
		for x in range(-4,5):box(Vector3(x*.3,1.55,.2),Vector3(.26,3,.08),WOOD)
		for y in [.42,1.42,2.52]:box(Vector3(0,y,.28),Vector3(2.8,.14,.12),DARK)
		box(Vector3(0,1.44,.37),Vector3(.34,.34,.07),GOLD,true).rotation.z=PI/4
	batch_boxes(self)
	var parts=find_children("*","GeometryInstance3D",true,false)
	var distant=[[Vector3(0,2.1,0),Vector3(3,4.2,.36),WOOD if secret else DARK]]
	if secret:
		for y in [.28,1.,1.7,2.42,3.14]:
			distant.append([Vector3(0,y,.27),Vector3(2.64,.12,.33),Color("93563a")])
	else:
		distant.append([Vector3(0,1.44,.28),Vector3(2.84,.14,.12),GOLD])
	Detail.colored_boxes(self,distant,parts)
	set_process(false)
