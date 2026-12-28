# Appended by benchmark.sh --survey in a temporary project with QA saves.
func snap(tag):
	for j in 3:await RenderingServer.frame_post_draw
	var im=get_viewport().get_texture().get_image()
	var path=OS.get_environment("HBD_SURVEY_DIR").path_join(tag+".jpg")
	if im.save_jpg(path,.94)!=OK:
		push_error("Cannot save "+path)
		get_tree().quit(1)

func run_test():
	if FileAccess.file_exists(SAVE):DirAccess.remove_absolute(SAVE)
	menu()
	await snap("menu")
	new_game()
	menu()
	await snap("saved")
	controls(true)
	await snap("controls")
	altar()
	await snap("altar")
	options(true)
	await snap("options")
	story("Пробуждение","\n\n".join(data.scenes.awake.lines),"tide.png")
	await snap("story")
	for n in data.route:
		enter(int(n))
		resume()
		await get_tree().physics_frame
		get_tree().paused=true
		var zone_id=str(id)
		for room in zone.rooms:
			var center=Vector3((room.x+room.w*.5)*3,0,(room.y+room.h*.5)*3)
			var best=INF
			for c in zone.floorCells:
				if c.x<room.x or c.x>=room.x+room.w or c.y<room.y or c.y>=room.y+room.h:continue
				var candidate=Vector3(c.x*3+1.5,0,c.y*3+1.5)
				var distance=candidate.distance_to(center)
				if distance>=best:continue
				if objects.any(func(o):return loc(o).distance_to(candidate)<2.7):continue
				if foes.any(func(e):return e.position.distance_to(candidate)<2.7):continue
				player.position=candidate
				best=distance
			if best==INF:
				push_error("No clear view in "+room.id)
				get_tree().quit(1)
				return
			hud.update_view()
			world.last_sort=Vector3.INF
			world.refresh=0
			world._process(.01)
			for k in 4:
				player.rotation.y=PI/2*k+.24
				cam.rotation.x=-.19 if k%2 else .21
				await snap(zone_id+"-"+room.id+"-"+str(k))
		player.position=loc(zone.content.spawn)
		player.rotation.y=-PI/2
		cam.rotation.x=0.
		world.last_sort=Vector3.INF
		world.refresh=0
		world._process(.01)
		await snap("start"+zone_id)
		if id==0:
			for k in 16:
				player.position=Vector3(14+.29*k,0,34.2+sin(.62*k)*.4)
				cam.rotation.x=.15
				await snap("gate%02d"%k)
		if id in [1,2,3,4]:
			summon()
			player.look_at(Vector3(foes[-1].position.x,0,foes[-1].position.z))
			cam.rotation.x=0.
			hud.update_view()
			await snap("boss"+zone_id)
		print("SURVEY ",id," ",zone.rooms.size()," ",zone.name)
	sound.silence()
	await get_tree().create_timer(.3,true).timeout
	for i in 6:await get_tree().process_frame
	if FileAccess.file_exists(SAVE):DirAccess.remove_absolute(SAVE)
	get_tree().quit()
