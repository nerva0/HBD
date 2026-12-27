extends RefCounted
var g
var failures=[]
var checks=0

func check(ok,label):
	checks+=1
	if not ok:
		print("FAIL ",label)
		failures.append(label)

func find_item(key):
	for o in g.objects:
		if o.key==key or o.what==key or o.get("dir","")==key:return o
	return null

func visit(key):
	var o=find_item(key)
	if not o:
		check(false,key)
		return
	g.player.position=g.loc(o)
	g.nearby()
	check(g.nearest==o,"near "+key)
	g.use()
	if g.mode=="text":g.resume()

func run(game):
	g=game
	await g.capture("menu")
	g.new_game()
	g.resume()
	var tree=g.get_tree()
	await tree.physics_frame
	g.input_dir=Vector2.UP
	for f in 18:await tree.physics_frame
	g.input_dir=Vector2.ZERO
	check(g.player.position.x>14.2,"W")
	g.use()
	check(g.r.weapon==0,"file")
	g.player.position=Vector3(18.5,0,34.5)
	g.nearby()
	check(g.nearest.key=="b_cell","gate")
	g.unlock(g.nearest)
	await tree.physics_frame
	g.input_dir=Vector2.UP
	for f in 35:await tree.physics_frame
	g.input_dir=Vector2.ZERO
	check(g.player.position.x>20,"through gate")
	g.checkpoint()
	var saved=g.player.position
	g.restore()
	check(g.player.position.distance_to(saved)<.01 and g.has("b_cell"),"restore")
	for n in g.data.route:
		check(g.id==int(n),"route "+str(n))
		if g.mode=="text":g.resume()
		for f in 3:await tree.physics_frame
		print("ZONE ",g.id," ",g.objects.size()," ",g.foes.size())
		await g.capture(g.id)
		g.hud.map()
		if g.id==2:await g.capture("map")
		await tree.process_frame
		g.resume()
		if g.id==1:visit("p_hammer")
		if g.id==2:
			visit("p_sword")
			visit("p_gun")
			g.equip(2)
		if g.id in [5,6,8,9]:
			for i in ([0,2,1] if g.id==6 else [0,1]):visit("%d:%d"%[g.id,i])
			check(g.done(g.id),"resonators")
		if g.id==7:
			var before=g.r.duplicate(true)
			for e in g.foes.duplicate():
				if e.kind=="warden":e.hit(2000,true)
			check(g.has("bell_warden") and g.done(7),"warden defeat")
			g.r=before
			g.enter(7)
			g.resume()
			await tree.physics_frame
			for e in g.foes.duplicate():
				if e.kind!="warden":continue
				g.player.position=e.position+Vector3.BACK*2
				for f in 480:
					await tree.physics_frame
					if e.shock>0:break
				g.player.look_at(e.position)
				check(e.shock>0,"warden telegraph")
				await g.capture("warden")
				g.resonate()
				g.use()
				check(g.has("warden_released") and g.done(7),"warden rescue")
				g.resume()
		if g.id==3:
			for k in ["kon","loshad","medved","sobaka"]:visit("statue_"+k)
			visit("king_cache")
			check("mem_crown" in g.r.notes,"vault")
			visit("p_katana")
			g.summon()
			g.foes.back().hit(2000,true)
			visit("b_seal")
		if g.id==4:break
		visit("forward")
		if g.mode=="choice":
			g.quick[0].call()
			if g.mode=="text":g.resume()
	check(g.has("trial"),"trial")
	for outcome in ["destroy","free","council"]:
		g.r.flags.erase("beast4")
		g.enter(4)
		g.resume()
		g.summon()
		var boss=g.foes.back()
		g.player.position=boss.position+Vector3.BACK*2
		g.player.rotation.y=0
		await tree.physics_frame
		g.attack()
		for f in 12:await tree.physics_frame
		check(boss.hp<boss.max_hp,"weapon hit")
		await g.capture("beast")
		boss.hit(boss.hp-90,true)
		check(g.exposed(),"seal threshold")
		if outcome=="destroy":boss.hit(200,true)
		elif outcome=="free":
			for key in g.data.notes:
				if key not in g.r.notes:g.r.notes.append(key)
			visit("seal")
		else:
			g.flag("oath5")
			g.player.position=g.loc(find_item("seal"))
			g.nearby()
			g.resonate()
		check(g.mode=="ending" and g.result==outcome,"end "+outcome)
	print("QA ",("PASS" if failures.is_empty() else "FAIL")," checks=",checks)
	g.sound.silence()
	await tree.create_timer(.3,true).timeout
	OS.delay_msec(180)
	for f in 6:await tree.process_frame
	tree.quit(0 if failures.is_empty() else 1)
