extends RefCounted
# Test driver uses the same movement, stamina, damage and interaction paths as the player.
var g
var path=[]
var last=Vector3.ZERO
var stuck=0
var tasks=["p_file","b_cell","forward","5:0","5:1","forward","p_hammer","forward","6:0","6:2","6:1","forward","p_sword","forward","8:0","8:1","forward","forward","9:0","9:1","forward","p_katana","altar_ruins","b_seal","forward","seal"]

func key(code):
	var ev=InputEventKey.new()
	ev.pressed=true
	ev.physical_keycode=code
	g._input(ev)

func run(game):
	g=game
	var ending="destroy"
	if "--council" in OS.get_cmdline_user_args():
		ending="council"
		var trip=["back","back","8:0","back","back","6:2","back","back","5:1","forward","forward","forward","forward","forward","forward"]
		var index=tasks.find("9:0")
		for t in trip:
			tasks.insert(index,t)
			index+=1
	elif "--free" in OS.get_cmdline_user_args():
		ending="free"
		# Heal before the extra tour of the four statues.
		tasks.insert(tasks.find("p_katana")+1,"altar_ruins")
		for pair in [["b_cell",["p_mem_ring"]],["p_hammer",["p_m1","p_m2","p_m3"]],["p_sword",["p_m4","p_s1","p_mem_decree","p_m5","p_m6"]],["altar_ruins",["p_m7","statue_kon","statue_loshad","statue_medved","statue_sobaka","king_cache","p_m8"]]]:
			var index=tasks.find(pair[0])+1
			for t in pair[1]:
				tasks.insert(index,t)
				index+=1
	g.new_game()
	var tree=g.get_tree()
	for tick in 72000:
		await tree.physics_frame
		if g.mode in ["dead","ending"]:break
		if g.mode=="text":
			key(KEY_ENTER)
			continue
		if g.mode=="choice":
			key(KEY_2 if g.id in [0,1,2] or (g.id==7 and ending!="council") else KEY_1)
			continue
		if g.mode=="altar":
			g.bless("life")
			for offer in g.data.upgrades:
				if offer.id in ["hp","damage","stamina"]:g.buy(offer.id,offer.cost)
			g.buy("rest",15)
			for i in 2:g.buy("ward",25)
			print("ALTAR ",g.r.hp," ",g.r.souls," ",g.r.ward)
			key(KEY_ESCAPE)
			continue
		if g.mode!="play":break
		var goal=tasks.front()
		var p=g.player.position
		g.input_dir=Vector2.ZERO
		g.holding=false
		if g.r.hp<g.r.maxhp-50 and g.r.favor==100 and g.r.spirit=="life":key(KEY_G)
		elif g.r.hp<58 and g.r.meds:key(KEY_F)
		var enemy=null
		var dist=6.9
		for e in g.foes:
			var d=p.distance_to(e.position)
			if d<dist and g.visible_to(e.position):
				enemy=e
				dist=d
		if enemy and not (g.exposed() and ending!="destroy"):
			path.clear()
			g.player.look_at(Vector3(enemy.position.x,p.y,enemy.position.z))
			if enemy.kind=="warden":
				if enemy.shock>0:key(KEY_R)
				if g.answer_time>0 and dist<3.2:
					key(KEY_E)
					continue
				if dist>2.2:g.input_dir=Vector2.UP
				continue
			if g.done(5) and (g.id!=4 or ending!="council") and g.echo<=0 and dist<3.7:key(KEY_R)
			if dist>g.data.weapons[int(g.r.weapon)].range+.15:g.input_dir=Vector2.UP
			elif enemy.windup>0 and enemy.windup<.2 and enemy.stage and g.delay<=0:
				g.input_dir=Vector2.RIGHT
				key(KEY_SPACE)
			else:g.attack()
			continue
		if g.nearest and goal in [g.nearest.key,g.nearest.what,g.nearest.get("dir","")]:
			if goal=="b_cell":
				g.holding=true
				continue
			if goal=="seal" and ending!="destroy" and g.exposed():
				key(KEY_E if ending=="free" else KEY_R)
				continue
			if goal=="seal" or (goal=="b_seal" and not g.has("beast3")) or (goal=="forward" and g.id!=8 and not g.done(g.id)):continue
			key(KEY_E)
			print("STEP ",tick," ",goal," hp=",g.r.hp," zone=",g.id)
			tasks.pop_front()
			path.clear()
			continue
		if goal=="b_cell" and g.has(goal):
			tasks.pop_front()
			path.clear()
			continue
		if path.is_empty():
			for o in g.objects:
				if goal in [o.key,o.what,o.get("dir","")]:
					var dest=g.loc(o)
					if o.what=="barrier":g.grid.set_point_solid(g.cell(dest),false)
					path=Array(g.path_to(p,dest))
					if o.what=="barrier":g.grid.set_point_solid(g.cell(dest),true)
					break
		if path.is_empty():break
		if p.distance_to(last)<.01:stuck+=1
		else:stuck=0
		last=p
		if stuck>300:break
		if p.distance_to(path.front())<.29:
			path.pop_front()
			continue
		var v=path.front()
		g.player.look_at(Vector3(v.x,p.y,v.z))
		g.input_dir=Vector2.UP if stuck<10 else Vector2(1,-.2).normalized()
	print("WALK ",g.result," mode=",g.mode," zone=",g.id," at ",g.player.position," task=",tasks.front()," time=",g.r.time," hp=",g.r.hp)
	if FileAccess.file_exists(g.SAVE):DirAccess.remove_absolute(g.SAVE)
	g.sound.silence()
	g.mode="qa_done"
	OS.delay_msec(120)
	for frame in 6:await tree.process_frame
	tree.quit(0 if g.result==ending else 1)
