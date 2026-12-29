func run_test():
	new_game()
	resume()
	for i in 12:await RenderingServer.frame_post_draw
	input_dir=Vector2.UP
	var frames=[]
	var previous=Time.get_ticks_usec()
	for i in 3000:
		await RenderingServer.frame_post_draw
		var now=Time.get_ticks_usec()
		frames.append(now-previous)
		previous=now
		if player.position.x>14.45 and not has("p_file"):use()
		holding=has("p_file")
		if player.position.x>25:break
	frames.sort()
	print("BENCH file=",has("p_file")," gate=",has("b_cell")," x=",player.position.x," frames=",frames.size()," median_us=",frames[frames.size()/2]," p95=",frames[int(frames.size()*.95)]," max=",frames.max())
	var crossed=has("p_file") and has("b_cell") and player.position.x>25
	mode="qa_done"
	sound.silence()
	await get_tree().create_timer(.3,true).timeout
	if FileAccess.file_exists(SAVE):DirAccess.remove_absolute(SAVE)
	get_tree().quit(0 if crossed else 1)
