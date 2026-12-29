# Appended to a disposable copy of native/main.gd by benchmark.sh.
func run_test():
	var args=OS.get_cmdline_user_args()
	if "--manual-scale" in args: change(false,"auto_scale")
	if "--fast" in args: change(true,"performance")
	print("Window ",get_window().size," scale ",get_viewport().scaling_3d_scale)
	var begin=Time.get_ticks_usec()
	new_game()
	print("BENCH build ",Time.get_ticks_usec()-begin)
	for n in [-1,0,9,5]:
		if n>0:enter(n)
		resume()
		if n==0:
			player.position=Vector3(32,0,31.5)
			player.rotation.y=-PI/2
		# -1 is the initial cell, 0 looks into the guard hall.
		var start=player.rotation.y
		var calls=0.
		var tris=0.
		var frames=[]
		var warm=[]
		for j in 160:
			player.rotation.y=start+sin(j*TAU/80)*.32
			var before=Time.get_ticks_usec()
			await RenderingServer.frame_post_draw
			if j>=80:
				frames.append(Time.get_ticks_usec()-before)
				calls+=Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)
				tris+=Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)
			else:warm.append(Time.get_ticks_usec()-before)
		frames.sort()
		print("BENCH ",n," median_us=",frames[40]," p95=",frames[76]," max=",frames.max()," warm_max=",warm.max()," draws=",roundi(calls/80)," tris=",roundi(tris/80))
	mode="qa_done"
	sound.silence()
	await get_tree().create_timer(.3,true).timeout
	for frame in 6:await get_tree().process_frame
	if FileAccess.file_exists(SAVE):DirAccess.remove_absolute(SAVE)
	get_tree().quit()
