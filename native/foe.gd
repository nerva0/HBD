extends CharacterBody3D

# hp, speed, sight, damage, reach, windup, recovery, collision radius, model scale
const STATS = {
	"shadow": [42, 1.5, 7.5, 8, 1.7, 0.45, 1.5, 0.45, 0.95],
	"guard": [95, 1.6, 9.5, 16, 2.0, 0.7, 1.7, 0.52, 0.90],
	"hound": [32, 4.2, 11, 10, 3.8, 0.50, 1.5, 0.45, 0.82],
	"alchemist": [46, 1.35, 11.5, 12, 11, 0.85, 2.3, 0.48, 0.84],
	"wraith": [34, 2.45, 10.5, 11, 2.6, 0.55, 1.9, 0.42, 1.0],
	"warden": [260, 2.45, 20, 22, 2.5, 0.76, 1.7, 0.65, 1.22],
	"chimera1": [60, 1.6, 20, 18, 2.4, 0.5, 1.9, 0.7, 0.82],
	"chimera2": [140, 2.3, 20, 16, 2.8, 0.55, 1.6, 0.7, 0.82],
	"chimera3": [300, 2.6, 20, 16, 2.8, 0.5, 1.5, 0.75, 0.82],
	"chimera4": [420, 2.8, 70, 18, 2.9, 0.45, 1.35, 0.8, 0.82],
}
const SHOCK_RADIUS = 5.5
const SLAM_RADIUS = 3.8
const SHOCK_TIME = 1.65
const MEMORY = 7.0
const SIGHT_TICK = 0.13
const SHIELD_ANGLE = 0.5 # cos(60°)
const LEAP_TIME = 0.55
const LEAP_RADIUS = 2.4
const LEAP_RANGE = 5.2
const DASH_SPEED = 12.0
const DASH_RANGE = 6.0
const HIT_FLASH = 0.16

func boss_title() -> String:
	if kind=="warden":return "СМОТРИТЕЛЬ"
	if kind!="chimera":return ""
	return "ПЯТЫЙ ЗВЕРЬ" if stage==4 else "КОНЬ-ЛОШАДЬ-МЕДВЕДЬ-СОБАКА"

var uid: String
var kind: String
var stage: int
var game
var hp: float
var max_hp: float
var stun := 0.0
var windup := 0.0
var shock := 0.0
var aggro := false
var stats: Array
var model: Node3D
var anim: AnimationPlayer
var pieces: Array[Node]
var flash_mat := StandardMaterial3D.new()
var ring: MeshInstance3D
var marker: MeshInstance3D
var mark := Vector3.ZERO
var last_known := Vector3.ZERO
var memory := 0.0
var see_timer := 0.0
var sees := false
var cooldown := 0.0
var special_cd := 0.0
var attack := ""
var leap := 0.0
var rush := 0.0
var dash_dir: Vector3
var path := PackedVector3Array()
var plan_timer := 0.0
var route_goal := Vector3.ZERO
var flash := 0.0
var phase := 1
var hand := 1.0
var blocked := 0.0

func setup(enemy_kind: String, enemy_id: String, owner_game, boss_stage: int = 0):
	kind = enemy_kind
	uid = enemy_id
	game = owner_game
	stage = clampi(boss_stage,1,4) if kind=="chimera" else 0
	stats = STATS["chimera"+str(stage) if stage else kind]
	hp = stats[0]
	max_hp = hp
	motion_mode = MOTION_MODE_FLOATING
	collision_layer = 2
	collision_mask = 1 | preload("res://relics.gd").PROP_LAYER
	var shape := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = stats[7]
	capsule.height = 2.3 if stage or kind=="warden" else (1.1 if kind=="hound" else 1.86)
	shape.shape = capsule
	shape.position.y = capsule.height * 0.5 + 0.04
	add_child(shape)
	model = load("res://assets/models/"+kind+".glb").instantiate()
	add_child(model)
	model.scale *= float(stats[8])
	pieces = model.find_children("*","MeshInstance3D",true,false)
	for mesh in pieces:
		mesh.extra_cull_margin = 1.8
		# Fade only the fragments that would cover the camera during a lunge.
		if stage or kind=="warden":
			for i in mesh.mesh.get_surface_count():
				var source = mesh.get_active_material(i)
				if source is BaseMaterial3D:
					var mat = source.duplicate()
					if stage in [1,2,3] and mat.emission_enabled:
						mat.emission=Color("77dee0") if stage==1 else Color("8baaff") if stage==2 else Color("ffab42")
					mat.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_PIXEL_DITHER
					mat.distance_fade_min_distance = 0.26
					mat.distance_fade_max_distance = 0.72
					mesh.set_surface_override_material(i,mat)
	anim = model.find_child("*AnimationPlayer*",true,false)
	if anim:
		for clip in ["Idle","Walk","Move","Run"]:
			if anim.has_animation(clip):
				anim.get_animation(clip).loop_mode = Animation.LOOP_LINEAR
		_play("Idle")
		anim.seek(float(uid.hash()%100)/100.0,true)
	flash_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	flash_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ring = _circle(1.0, Color(1.0,0.28,0.06))
	marker = _circle(0.55, Color(1.0,0.66,0.15))
	marker.position.y = 0.075
	special_cd = 6.8 if kind=="warden" else 2.5
	hand = -1.0 if uid.hash()%2 else 1.0
	see_timer = float(uid.hash()%10)*0.01
	if stage or kind=="warden":
		hear(game.player.global_position)

func _circle(radius: float, color: Color) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.outer_radius = radius
	torus.inner_radius = radius - 0.065
	torus.rings = 56
	torus.ring_segments = 6
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.emission_enabled = true
	mat.emission = color
	mat.emission_energy_multiplier = 2.5
	mat.albedo_color = color
	torus.material = mat
	m.mesh = torus
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(m)
	m.visible = false
	return m

func _play(clip: String, duration: float = 0.0):
	if not anim or not anim.has_animation(clip) or anim.current_animation==clip:
		return
	var rate := anim.get_animation(clip).length/duration if duration>0 else 1.0
	anim.play(clip,0.09,rate)

func _flat(v:Vector3) -> Vector3:
	return Vector3(v.x,0,v.z)

func _clear(to:Vector3) -> bool:
	var start := global_position + Vector3.UP*0.91
	var query := PhysicsRayQueryParameters3D.create(start,start+_flat(to-global_position),1|preload("res://relics.gd").PROP_LAYER)
	return get_world_3d().direct_space_state.intersect_ray(query).is_empty()

func hear(at:Vector3):
	if hp <= 0: return
	if not sees:
		last_known = at
		plan_timer = 0
	memory = MEMORY
	aggro = true

func interrupt(seconds:float):
	stun = maxf(stun, seconds)
	windup = 0
	shock = 0
	rush = 0
	leap = 0
	attack = ""
	ring.visible = false
	marker.visible = false
	cooldown = maxf(cooldown,seconds+0.28)
	velocity = Vector3.ZERO
	_play("Idle")

func hit(amount:float, breaker:bool = false) -> float:
	if hp<=0 or amount<=0: return 0
	var player_pos: Vector3 = game.player.global_position
	hear(player_pos)
	var front := global_basis.z.dot(_flat(player_pos-global_position).normalized()) >= SHIELD_ANGLE
	var guarding := kind in ["guard","warden"] and front and stun<=0 and windup<=0 and shock<=0 and cooldown<=0
	if guarding and not breaker:
		amount *= 0.15
		_play("Block",0.48)
		blocked = 0.4
		cooldown = 0.5
	elif not stage and breaker:
		interrupt(1.5)
	elif kind in ["shadow","hound","wraith","alchemist"] and windup>0:
		interrupt(0.28)
	hp = maxf(0.0, hp - amount)
	flash = HIT_FLASH
	flash_mat.albedo_color = Color(0.27,0.76,1,0.6) if guarding and not breaker else Color(1.0,0.3,0.1,0.52)
	for m in pieces: m.material_overlay = flash_mat
	if hp<=0:
		set_physics_process(false)
		collision_layer = 0
		game.defeated(self)
	elif stage>=3:
		var ratio := hp/max_hp
		var next := 4 if stage==4 and ratio<=0.25 else (3 if ratio<0.33 else (2 if ratio<0.66 else 1))
		if next!=phase:
			phase = next
			interrupt(0.62)
			special_cd = 0.2
			_play("Roar",0.65)
			game.hint(["","","Просыпается ярость Медведя","Гончая берёт след","Печать открыта!"][phase])
	return amount

func _warn(center: Vector3, radius: float):
	mark = center
	ring.global_position = center + Vector3.UP * 0.09
	ring.scale = Vector3(radius,0.9,radius)
	ring.visible = true

func _start(action:String, delay:float, clip:String):
	attack = action
	windup = delay
	game.sound.warn_attack(global_position,action,delay)
	marker.visible = true
	_play(clip,delay*1.35)

func _release(target:Vector3,dist:float):
	marker.visible = false
	ring.visible = false
	cooldown = float(stats[6]) * (0.65 if phase==4 else 1.0)
	var clear := _clear(target)
	if attack=="leap":
		leap = LEAP_TIME
		dash_dir = _flat(mark-global_position)/LEAP_TIME
		_warn(mark,LEAP_RADIUS)
		_play("Leap",LEAP_TIME)
	elif attack=="dash":
		dash_dir = global_basis.z
		rush = 0.26 if kind=="hound" else 0.5
		_play("Lunge" if kind=="hound" else "Dash",rush)
	elif attack=="shot":
		if clear: game.projectile(self,stats[3])
	elif attack=="slam":
		if clear and dist<=SLAM_RADIUS: game.hurt(26 if stage==4 else 24,self,false)
	elif clear and dist<=float(stats[4])+0.32 and global_basis.z.dot(_flat(target-global_position).normalized())>=0.15:
		game.hurt(stats[3],self,stage==0)
	attack = ""

func _move(dir:Vector3,speed:float,dt:float):
	if dir.length_squared()<0.0001: return
	var aim := atan2(dir.x,dir.z)
	rotation.y = lerp_angle(rotation.y,aim,minf(1,dt*9))
	if speed<=0: return
	var before := global_position
	velocity = dir.normalized()*speed
	move_and_slide()
	if before.distance_to(global_position)<speed*dt*0.3:
		path.clear()
		plan_timer = 0
		hand *= -1

func _seek(where:Vector3,dt:float,speed:float):
	var destination := where
	var delta := _flat(where-global_position)
	# A ray can cut a corner that a capsule cannot clear. Keep the route
	# until the target moves away, so re-planning never reverses a step.
	if not sees or test_move(global_transform,delta):
		if plan_timer<=0 and (path.is_empty() or route_goal.distance_squared_to(where)>2.25):
			path = game.path_to(global_position,where)
			route_goal = where
			plan_timer = 0.58
		while not path.is_empty() and _flat(path[0]-global_position).length()<0.65:
			path.remove_at(0)
		if not path.is_empty(): destination=path[0]
	else:
		path.clear()
	_move(_flat(destination-global_position),speed,dt)
	_play("Move" if kind in ["shadow","wraith"] else ("Run" if kind=="hound" or phase>=3 else "Walk"))

var bleeding=0.
func _physics_process(dt:float):
	if hp<=0 or not is_instance_valid(game) or not is_instance_valid(game.player): return
	if bleeding>0:
		bleeding-=dt
		if bleeding<=0:
			hit(6)
			if hp<=0:return
	velocity = Vector3.ZERO
	cooldown = maxf(0,cooldown-dt)
	plan_timer -= dt
	see_timer -= dt
	memory -= dt
	special_cd -= dt
	blocked -= dt
	if flash>0:
		flash = maxf(0,flash-dt)
		if flash==0:
			for m in pieces: m.material_overlay = null
	model.rotation.x = -flash * 0.9
	model.rotation.z = 0.14 if stun>0 else 0.0
	if stun>0:
		stun -= dt
		return
	var target: Vector3 = game.player.global_position
	var diff := _flat(target-global_position)
	var dist := diff.length()
	if dist>float(stats[2])+2.0 and not aggro and not stage:
		if anim: anim.active = dist < 27
		return
	if anim: anim.active = true
	if see_timer<=0:
		sees = dist<=float(stats[2]) and _clear(target)
		see_timer = SIGHT_TICK
	if sees or stage or kind=="warden":
		last_known = target
		memory = MEMORY
		aggro = true
	if game.safe():
		if windup>0 or shock>0 or rush>0 or leap>0: interrupt(0.35)
		_play("Idle")
		return
	if shock>0:
		shock = maxf(0,shock-dt)
		ring.scale.y = 1.0 + 1.4 * (1.0-shock/SHOCK_TIME)
		if shock==0:
			ring.visible = false
			cooldown = 1.25
			if _flat(mark-target).length()<=SHOCK_RADIUS and _clear(target): game.hurt(24,self,false)
		return
	if windup>0:
		windup = maxf(0,windup-dt)
		if windup>0.22: _move(diff,0,dt)
		marker.scale = Vector3.ONE*(0.8+windup)
		if windup==0: _release(target,dist)
		return
	if leap>0:
		velocity = dash_dir * minf(leap/dt,1.0)
		var collided := move_and_slide()
		leap = maxf(0,leap-dt)
		if leap<=0 or collided:
			leap = 0
			ring.visible = false
			if _flat(global_position-target).length()<=LEAP_RADIUS and _clear(target):
				game.hurt(18 if stage==4 else 16,self,false)
		return
	if rush>0:
		rush = maxf(0,rush-dt)
		velocity = dash_dir * (13 if kind=="hound" else DASH_SPEED)
		var collision := move_and_slide()
		if _flat(target-global_position).length()< (1.3 if kind=="hound" else 1.8) and _clear(target):
			rush = 0
			game.hurt(10 if kind=="hound" else 20,self,kind=="hound")
		elif collision: rush=0
		if rush<=0:
			cooldown = maxf(cooldown,0.88)
			_play("Recover" if kind=="hound" else "Idle")
		return
	if blocked>0: return
	if not aggro or memory<=0 or (not sees and _flat(last_known-global_position).length()<0.45):
		aggro = false
		_play("Idle")
		return
	var speed := float(stats[1])*(1.25 if phase==4 else 1.0)
	if not sees:
		_seek(last_known,dt,speed)
		return
	if kind=="warden" and special_cd<=0 and dist<12:
		shock = SHOCK_TIME
		game.sound.warn_attack(global_position,"shock",SHOCK_TIME)
		special_cd = (4.0 if hp<max_hp*0.5 else 7.0)+SHOCK_TIME
		_warn(target,SHOCK_RADIUS)
		_play("Block",SHOCK_TIME)
		game.hint("Выйди из круга или прерви удар Отзвуком [R]")
		return
	if cooldown<=0:
		if stage>=3 and phase>=2 and special_cd<=0 and dist<SLAM_RADIUS:
			_start("slam",0.85,"Slam")
			_warn(global_position,SLAM_RADIUS)
			special_cd=4.8
			return
		if stage>=2 and special_cd<=0 and dist>3.1 and dist<DASH_RANGE:
			if phase>=3:
				_start("leap",0.65,"Roar")
				_warn(global_position+diff.limit_length(LEAP_RANGE),LEAP_RADIUS)
			else:
				_start("dash",0.66,"Roar")
			special_cd=4.6
			return
		if dist<=float(stats[4]):
			_move(diff,0,dt)
			if kind=="hound": _start("dash",stats[5],"Crouch")
			elif kind=="alchemist": _start("shot",stats[5],"Slash")
			else: _start("swipe",stats[5],"Swipe" if stage else ("Reach" if kind in ["shadow","wraith"] else "Slash"))
			return
	if kind=="alchemist" and dist<8.5:
		if dist<4.2:
			var away := -diff.normalized()
			if test_move(global_transform,away):
				away = Vector3(away.z,0,-away.x)*hand
			_move(away,1.9,dt)
			_play("Walk")
		else:
			_move(diff,0,dt)
			_play("Idle")
		return
	if kind=="wraith" and special_cd<=0 and dist>3 and dist<7:
		var side := Vector3(diff.z,0,-diff.x).normalized()*hand
		var blink := (diff + side*1.7).limit_length(5.2)
		if not test_move(global_transform,blink):
			global_position += blink
			special_cd=4.0
			hand *= -1
			_play("Move")
			return
		special_cd=1.0
	if dist < (1.95 if stage else 1.28):
		_move(diff,0,dt)
		_play("Idle")
		return
	if kind=="hound" and cooldown>0:
		if cooldown>0.65:
			_play("Recover")
			return
		var flank := Vector3(diff.z,0,-diff.x)*hand
		_move(flank,speed*0.6,dt)
		_play("Move")
		return
	_seek(target,dt,speed)

func _exit_tree() -> void:
	# Detach per-surface copies while the meshes still own valid materials.
	# Otherwise the headless renderer queries freed overrides during teardown.
	if stage or kind=="warden":
		for mesh in pieces:
			for i in mesh.get_surface_override_material_count():
				mesh.set_surface_override_material(i,null)
