extends RefCounted
var g
var passed=0
var failed=0
func expect(value,label):
	if value:passed+=1
	else:
		print("FAIL ",label)
		failed+=1

func item(key):
	for o in g.objects:
		if o.key==key:return o

func interact(key):
	g.player.position=g.loc(item(key))
	g.use()
	if g.mode=="text":g.resume()

func run(game):
	g=game
	for sample in [[0,"0 душ"],[21,"21 душа"],[22,"22 души"],[104,"104 души"],[111,"111 душ"],[114,"114 душ"]]:
		expect(g.hud.soul_count(sample[0]) == sample[1], sample[1])
	var tree=g.get_tree()
	g.new_game()
	g.resume()
	await tree.physics_frame
	interact("p_file")
	var gate=item("b_cell")
	g.hud.map()
	var click=InputEventMouseButton.new()
	click.position=Vector2(5,6)+Vector2(gate.x,gate.z)*g.hud.map_scale()/3
	click.pressed=true
	click.button_index=MOUSE_BUTTON_LEFT
	g.hud.mark(click)
	expect(not g.trail.is_empty(),"route to locked gate")
	g.trail=PackedVector3Array([g.player.position+Vector3.RIGHT*5])
	click.button_index=MOUSE_BUTTON_WHEEL_UP
	g.hud.mark(click)
	expect(not g.trail.is_empty(),"wheel preserves route")
	g.resume()
	g.holding=true
	g.player.position=g.loc(gate)-Vector3.RIGHT
	for i in 30:await tree.physics_frame
	g.holding=false
	await tree.physics_frame
	await tree.physics_frame
	expect(not g.has("b_cell") and g.chain==0,"interrupted sawing")
	g.unlock(gate)
	g.cam.rotation.x=.44
	g.checkpoint()
	g.restore()
	expect(is_equal_approx(g.cam.rotation.x,.44),"vertical camera after reload")
	await tree.physics_frame
	g.hurt(1000,null,false)
	expect(g.mode=="dead","death")
	g.menu()
	g.restore()
	expect(g.r.deaths==1 and g.r.hp>0,"death count after menu")
	g.r.hp=1
	g.checkpoint()
	g.restore()
	expect(g.r.hp==1,"ordinary load preserves low health")
	for count in range(2, 5):
		await tree.physics_frame
		g.hurt(1000,null,false)
		expect(g.mode=="dead" and tree.paused,"death after reload %d" % count)
		g.restore(true)
		expect(g.r.hp==50,"retry restores half health")
		expect(g.r.deaths==count and g.r.hp>0,"restored death %d" % count)
	g.r.hp=g.r.maxhp
	g.r.souls=200
	g.altar()
	g.buy("hp",60)
	g.buy("hp",60)
	expect(g.r.maxhp==125 and g.r.souls==140,"no repeat upgrade charge")
	g.resume()
	g.r.favor=100
	g.r.spirit="life"
	g.gift()
	expect(g.r.favor==100,"full health preserves gift")
	g.r.ward=2
	g.r.spirit="hound"
	g.r.favor=100
	g.gift()
	expect(g.r.favor==100,"full ward preserves gift")
	g.r.ward=0
	g.r.spirit="bear"
	g.r.favor=100
	g.gift()
	expect(g.r.favor==100,"empty area preserves gift")
	g.r.hp=60
	g.r.spirit="life"
	g.r.favor=100
	g.gift()
	expect(g.r.hp==110 and g.r.favor==0,"life heal")
	var foe=g.foes[0]
	g.guard=.3
	g.hurt(20,foe,true)
	expect(g.r.hp==110 and g.riposte>0 and foe.stun>0,"parry")
	g.guard=0
	g.dodge=.2
	g.hurt(30,foe,false)
	expect(g.r.hp==110,"dodge")
	g.enter(6)
	g.resume()
	await tree.physics_frame
	interact("6:0")
	interact("6:1")
	expect(not g.has("6:0") and not g.done(6),"forge reset")
	for k in ["6:0","6:2","6:1"]:interact(k)
	expect(g.done(6),"forge retry")
	g.enter(3)
	g.resume()
	await tree.physics_frame
	interact("statue_kon")
	interact("statue_loshad")
	g.restore()
	expect(g.r.statues==2,"statues saved")
	g.enter(2)
	g.resume()
	await tree.physics_frame
	interact("p_gun")
	g.r.ammo=0
	g.attack()
	expect(g.pending==0,"empty gun")
	g.r.owned.append(1)
	g.equip(1)
	var wall=item("b_cracked")
	g.player.position=g.loc(wall)-Vector3.RIGHT
	g.player.look_at(g.player.position-Vector3.RIGHT)
	g.nearby()
	g.strike()
	expect(not g.has("b_cracked"),"hammer cannot break wall behind player")
	g.player.look_at(g.loc(wall))
	g.strike()
	expect(g.has("b_cracked"),"hammer breaks facing wall")
	g.enter(7)
	g.resume()
	await tree.physics_frame
	g.flag("5:0")
	g.flag("5:1")
	g.flag("8:0")
	g.flag("8:1")
	for e in g.foes.duplicate():
		if e.kind!="warden":continue
		g.player.position=e.position+Vector3.BACK*2
		e.shock=1
		g.resonate()
		expect(g.answer_time>0,"warden window")
		e.hit(5000,true)
		expect(not g.has("warden_released") and g.answer_time==0,"warden death cancels rescue")
	g.enter(9)
	expect(g.mode=="text","rooftop intro")
	g.resume()
	g.chapter_time=15
	for c in g.zone.floorCells:
		if g.zone.floorY[int(c.y*g.zone.w+c.x)]<1:
			g.player.position=Vector3(c.x*3+1.5,0,c.y*3+1.5)
			break
	var hp=g.r.hp
	for i in 3:await tree.physics_frame
	expect(g.r.hp==hp-8,"tide damage once")
	g.pause()
	var before=g.chapter_time
	for i in 5:await tree.physics_frame
	expect(g.chapter_time==before,"pause freezes tide")
	g.resume()
	g.new_game()
	g.resume()
	g.checkpoint()
	var file=FileAccess.open(g.SAVE,FileAccess.WRITE)
	file.store_string('{"place":[999,0,0,0]}')
	file.close()
	g.restore()
	expect(g.mode=="text" and g.id==0,"reject incomplete save")
	await props()
	await presentation()
	await menus()
	await extras()
	await survey()
	for suffix in ["",".tmp",".bak"]:
		if FileAccess.file_exists(g.SAVE+suffix):DirAccess.remove_absolute(g.SAVE+suffix)
	print("REGRESSION passed=",passed," failed=",failed)
	g.sound.silence()
	OS.delay_msec(180)
	tree.quit(int(failed>0))

func survey():
	var tree=g.get_tree()
	g.new_game()
	g.resume()
	var points=0
	var edges=0
	var collisions=[]
	for n in g.data.route:
		g.enter(int(n))
		g.resume()
		if n==0:
			var file=item("p_file")
			var approach=g.path_to(g.player.position,g.loc(file))
			points+=1
			expect(not approach.is_empty(),"reach file before opening gate")
			g.player.position=approach[-1]
			g.use()
			expect(g.has("p_file"),"take file from approach")
		for o in g.objects:
			if o.what=="barrier":g.unlock(o)
		await tree.physics_frame
		await tree.physics_frame
		for o in g.objects:
			if o.node.spent or o.what=="throne":continue
			points+=1
			expect(not g.path_to(g.player.position,g.loc(o)).is_empty(),"path %d %s %s"%[n,o.what,o.key])
		var q=PhysicsShapeQueryParameters3D.new()
		q.shape=g.player.get_child(0).shape
		q.collision_mask=1 | g.Relic.PROP_LAYER
		var space=g.player.get_world_3d().direct_space_state
		for c in g.zone.floorCells:
			var p=Vector3(c.x*3+1.5,.92,c.y*3+1.5)
			if g.grid.is_point_solid(g.cell(p)):continue
			q.transform=Transform3D(Basis.IDENTITY,p)
			q.motion=Vector3.ZERO
			if not space.intersect_shape(q,1).is_empty():collisions.append([n,p,"center"])
			for step in [Vector3.RIGHT,Vector3.BACK]:
				if g.grid.is_point_solid(g.cell(p+step*3)):continue
				edges+=1
				q.motion=step*3
				if space.cast_motion(q)[0]<.999:collisions.append([n,p,step])
	print("SURVEY objects=",points," edges=",edges," blocked=",collisions.size()," ",collisions.slice(0,5))
	expect(collisions.is_empty(),"walkable map vs static geometry")

func settle_ui():
	for frame in 5:await g.get_tree().process_frame

func fits_page(tag):
	await settle_ui()
	expect(g.hud.panel.size.y<=g.hud.scroll.size.y and not g.hud.scroll.get_v_scroll_bar().visible,tag+" fits without scrolling")

func presentation():
	g.new_game()
	g.resume()
	var gate=item("b_cell")
	var lock=gate.node.find_children("*","MeshInstance3D",false,false).filter(func(part):return part.mesh is TorusMesh)
	expect(lock.size()==1 and lock[0].position.z<-.14,"chain ring clears crossbar")
	for k in ["floor","wall","iron","wood","trim","vault","slate"]:
		var material=g.world.materials[k]
		for texture in [material.albedo_texture,material.normal_texture,material.roughness_texture]:
			if texture and DisplayServer.get_name()!="headless":
				expect(texture.get_image().has_mipmaps(),"mip levels "+k)
	for stage in [1,2,3,4]:
		g.enter(stage)
		g.resume()
		g.boss_timer=.001
		await g.get_tree().physics_frame
		await g.get_tree().physics_frame
		var bosses=g.foes.filter(func(e):return e.kind=="chimera")
		expect(bosses.size()==1 and bosses[0].stage==stage,"boss stage "+str(stage))
		var expected="ПЯТЫЙ ЗВЕРЬ" if stage==4 else "КОНЬ-ЛОШАДЬ-МЕДВЕДЬ-СОБАКА"
		expect(g.hud.bossbar.text.begins_with(expected),"boss title "+str(stage))
		if stage==1:
			expect(g.world.environment.ambient_light_energy<.2 and g.lamp.omni_range<9,"crypt lighting")
		if stage==2:expect(g.lamp.omni_range==12,"restore torch after crypt")
	g.menu()
	await fits_page("main menu")
	expect(g.hud.ink.visible,"menu panel")
	g.credits(true,true)
	g.quick[0].call()
	expect(g.mode=="menu","credits return")
	g.resume()

func menus():
	g.new_game()
	g.enter(5)
	g.resume()
	var h=g.hud
	await settle_ui()
	for line in [h.location,h.stats,h.hp,h.energy,h.info,h.route]:
		expect(h.glass.get_global_rect().encloses(line.get_global_rect()),"belfry HUD bounds "+line.name)
	var natural=h.glass.size.y
	g.pause()
	h.play.show()
	h.location.text="Длинное название локации ".repeat(4)
	h.route.text="Длинный маршрут ".repeat(8)
	h.fit_glass()
	await settle_ui()
	expect(h.glass.size.y>natural and h.glass.get_global_rect().encloses(h.route.get_global_rect()),"HUD expands")
	g.resume()
	await settle_ui()
	expect(h.glass.size.y<=natural+1,"HUD shrinks")
	g.r.souls=120
	g.altar()
	await fits_page("altar")
	var offers=h.panel.find_children("*","Button",true,false)
	expect(offers.size()==12,"all altar actions")
	offers[1].pressed.emit()
	expect(g.r.spirit=="life" and g.r.souls==120,"spirit selection")
	h.panel.find_children("*","Button",true,false)[4].pressed.emit()
	expect(g.has("buyhp") and g.r.souls==60,"buy upgrade from altar")
	await fits_page("purchased upgrade")
	g.controls(false)
	await fits_page("controls")
	g.journal()
	await fits_page("empty journal")
	g.r.notes=g.data.notes.keys()
	for section in 3:
		g.journal(section)
		await fits_page("journal "+str(section))
		var grid=h.panel.find_children("*","GridContainer",true,false)[0]
		expect(grid.get_child_count()==[3,8,24][section],"note count "+str(section))
		grid.get_child(-1).pressed.emit()
		expect(g.mode=="reading","open note")
		h.panel.get_child(-1).pressed.emit()
		expect(g.mode=="journal" and g.journal_section==section,"return to section")
	g.resume()

func extras():
	var tree=g.get_tree()
	g.new_game()
	g.resume()
	var size=g.hud.play.size
	g.hud.layout_hud()
	expect(abs(g.hud.status.position.x+450-size.x+44)<1,"HUD right margin")
	expect(abs(g.hud.prompt.position.x+495-size.x*.5)<1,"centered prompt")
	var original_hp=g.r.hp
	g.r.hp=60
	g.hud.update_view()
	expect(g.hud.stats.text.begins_with("60 / 100"),"unpadded health")
	expect(g.zone.name in g.hud.location.text and g.hud.location.global_position.y<g.hud.hp.global_position.y,"location above health")
	expect(g.hud.mini.rim.size()==96 and g.hud.mini.rim[0].distance_to(g.hud.mini.CENTER)==g.hud.mini.RADIUS,"circular minimap")
	g.r.hp=original_hp
	expect(g.hud.mini.terrain.get_width()==int(g.zone.w),"minimap width")
	g.change(false,"minimap")
	expect(not g.hud.mini.visible,"hide minimap")
	g.change(true,"minimap")
	g.change(true,"performance")
	expect(not g.world.environment.glow_enabled,"performance preset")
	expect(is_equal_approx(g.render_scale_for(Vector2i(2880,1800)),1600./2880.),"Retina performance limit")
	expect(is_equal_approx(g.render_scale_for(Vector2i(1280,720)),g.settings.scale),"respect smaller scale")
	g.change(false,"performance")
	expect(is_equal_approx(g.render_scale_for(Vector2i(2880,1800)),2048./2880.),"balanced limit")
	g.change(false,"auto_scale")
	expect(is_equal_approx(g.render_scale_for(Vector2i(3840,2160)),g.settings.scale),"restore full quality")
	g.change(true,"auto_scale")
	var old=g.r.duplicate(true)
	old.erase("pitch")
	expect(g.Storage.valid(old,g.data),"legacy format")
	for key in ["hp","weapon","owned","place","notes","maxhp","statues","flags","spirit"]:
		var broken=old.duplicate(true)
		broken.erase(key)
		expect(not g.Storage.valid(broken,g.data),"missing "+key)
	for xyz in [[0,-3,50,0],[4,9999,5,0],[20,10,10,0],[0,0],[0,0,0,0]]:
		var bad=old.duplicate(true)
		bad.place=xyz
		expect(not g.Storage.valid(bad,g.data),"bad position")
	g.enter(7)
	g.resume()
	g.flag("bell_warden")
	g.choose(g.zone.content.exit)
	g.quick[0].call()
	expect(g.mode=="text" and g.hud.title.text=="Суд воды","trial story")
	g.quick[0].call()
	expect(g.mode=="text" and g.hud.title.text==g.data.scenes.bells9.title,"rooftop instructions after trial")
	g.resume()
	g.enter(4)
	g.summon()
	var boss=g.foes.back()
	boss.hit(boss.max_hp*.75,true)
	expect(g.exposed() and boss.phase==4,"boss at exactly 25 percent")
	g.enter(0)
	g.resume()
	await tree.physics_frame
	g.r.ward=1
	var hp=g.r.hp
	g.hurt(20,null,false)
	expect(g.r.ward==0 and g.r.hp==hp,"ward absorbs")
	g.vulnerable=0
	g.r.favor=100
	g.r.spirit="horse"
	g.r.st=0
	g.gift()
	expect(g.r.st==100 and g.gallop>0,"gallop")
	g.r.favor=100
	g.r.spirit="hound"
	g.gift()
	expect(g.r.ward==2,"hound")
	g.r.favor=100
	g.r.spirit="bear"
	var foe=g.foes[0]
	foe.position=g.player.position+Vector3.RIGHT*1.7
	g.gift()
	expect(g.foes.is_empty() and g.r.souls==9,"bear kill")
	g.enter(6)
	g.resume()
	g.flag("5:0")
	g.flag("5:1")
	g.resonate()
	expect(g.echo==12,"echo base cooldown")
	g.echo=0
	for k in ["6:0","6:1","6:2","tongue"]:g.flag(k)
	g.resonate()
	expect(g.echo==6,"echo bonuses")

func props():
	var tree=g.get_tree()
	g.new_game()
	g.resume()
	await tree.physics_frame
	var gate=item("b_cell")
	expect("Сначала" in g.item_label(gate),"no sawing prompt before pickup")
	interact("p_file")
	expect("Перепилить" in g.item_label(gate),"sawing prompt with file")
	g.unlock(gate)
	var chest=item("c_dun_1")
	var proxy=chest.node.get_node("DistantAssembly")
	expect(proxy.multimesh.instance_count==5 and proxy.visibility_range_begin_margin>0,"chest HLOD")
	for part in chest.node.lid.get_children():
		expect(part.get_node(part.visibility_parent)==proxy,"hinge linked to HLOD")
	var pos=g.loc(chest)
	g.player.position=pos-Vector3.RIGHT*2
	g.player.rotation.y=-PI/2
	g.input_dir=Vector2.UP
	for f in 45:await tree.physics_frame
	expect(g.player.position.x<pos.x-1 and g.nearest==chest,"chest blocks walking")
	g.dash=Vector3.RIGHT
	g.dodge=.24
	for f in 18:await tree.physics_frame
	expect(g.player.position.x<pos.x-1,"chest blocks dodge")
	g.use()
	expect(g.has("c_dun_1") and not g.occupied.has(g.cell(pos)),"loot removes obstacle")
	var paid=g.r.souls
	g.use()
	expect(chest.node.spent and g.r.souls==paid and g.nearest!=chest,"no duplicate loot")
	expect(gate.node.spent and not gate.node.visible,"gate opens")
	for f in 42:await tree.physics_frame
	g.input_dir=Vector2.ZERO
	expect(chest.node.lid.rotation.x < -1.5,"chest hinge")
	for f in 36:await tree.physics_frame
	expect(not chest.node.visible,"chest retires")
	expect(g.player.position.x>pos.x+.8,"no invisible chest")
	g.enter(5)
	g.resume()
	expect(g.hud.mini.terrain.get_height()==int(g.zone.h),"minimap refresh")
	var bell=item("5:0")
	g.player.position=g.loc(bell)
	g.flag("5:0")
	g.checkpoint()
	g.restore()
	await tree.physics_frame
	expect(item("5:0").node.active,"bell restored")
	expect(g.player.position.distance_to(g.loc(bell))>1.3 and g.has("5:0"),"recover legacy save inside bell")
	g.input_dir=Vector2.UP
	for f in 32:await tree.physics_frame
	g.input_dir=Vector2.ZERO
	expect(g.player.position.distance_to(g.loc(bell))>.85,"bell remains solid after activation")
