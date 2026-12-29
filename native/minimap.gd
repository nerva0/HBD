extends Control

# North stays up, with the same X/Z projection as the full map.
const SIDE = 192
const CENTER = Vector2.ONE * (SIDE / 2)
const TILE = 12
const RADIUS = SIDE * .5 - 4.
const EDGE = RADIUS - 9.
var rim := PackedVector2Array()
const INK = Color("061018")
const GOLD = Color("efc179")
var game
var terrain: ImageTexture
var previous_pos := Vector2.INF
var previous_yaw := INF
var refresh := 0.0

func setup(owner_game):
	game = owner_game
	for i in 96:
		rim.append(CENTER + Vector2.from_angle(TAU*i/96.)*RADIUS)
	size = Vector2.ONE * SIDE
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST

func rebuild():
	var zone = game.zone
	var image = Image.create(int(zone.w), int(zone.h), false, Image.FORMAT_RGBA8)
	image.fill(Color.TRANSPARENT)
	for tile in zone.floorCells:
		if game.exploration.hidden.has(Vector2i(tile.x,tile.y)):continue
		image.set_pixel(int(tile.x), int(tile.y), Color("49707bef") if zone.roomAt[int(tile.y*zone.w+tile.x)] >= 0 else Color("63848c"))
	terrain = ImageTexture.create_from_image(image)
	previous_pos = Vector2.INF
	refresh = 0
	queue_redraw()

func _process(dt):
	if not is_visible_in_tree() or not terrain or game.mode != "play":return
	refresh -= dt
	var pos = project(game.player.position)
	var yaw = game.player.rotation.y
	if refresh <= 0 or pos.distance_squared_to(previous_pos) > 0.35 or abs(yaw-previous_yaw) > .018:
		previous_pos = pos
		previous_yaw = yaw
		refresh = .12
		queue_redraw()

func project(point: Vector3) -> Vector2:
	return Vector2(point.x,point.z) * (TILE / 3.0)

func _draw():
	if not terrain or not is_instance_valid(game.player):return
	var origin = CENTER - project(game.player.position)
	draw_circle(CENTER,RADIUS+3,INK,true,-1,true)
	# Clip terrain by mapping the circular polygon directly to the zone texture.
	var uv := PackedVector2Array()
	var extent := terrain.get_size()*TILE
	for vertex in rim:
		uv.append((vertex-origin)/extent)
	draw_colored_polygon(rim,Color.WHITE,uv,terrain)
	for point in game.trail:
		var dot = origin+project(point)
		if dot.distance_to(CENTER)<RADIUS-4:draw_circle(dot,2.5,GOLD)
	for o in game.objects+game.exploration.locks:
		if o.node.spent or o.what=="throne" or not game.exploration.mapped(o):continue
		if o.what=="resonator" and game.has(o.key) and not game.is_pledge(o):continue
		var point = origin + project(o.node.position)
		if point.distance_to(CENTER)>EDGE:
			var exit_ready = o.what=="exit" and o.dir=="forward" and (game.done(game.id) or game.id==8)
			if not game.trail.is_empty() or not (exit_ready or o.what=="resonator"):continue
			var delta = point-CENTER
			var edge = CENTER + delta.normalized()*EDGE
			if edge.y<22 and abs(edge.x-CENTER.x)<21:edge.y=27
			draw_set_transform(edge,delta.angle())
			draw_colored_polygon(PackedVector2Array([Vector2(6,0),Vector2(-4,5),Vector2(-4,-5)]),Color.CYAN if exit_ready else Color.WHITE)
			draw_set_transform(Vector2.ZERO)
			continue
		var color = GOLD
		match o.what:
			"exit": color = Color.CYAN if o.dir=="forward" else Color("83a4cb")
			"altar": color = Color("69efac")
			"barrier","partition": color = Color("ff785a")
			"resonator","seal": color = Color.WHITE
		draw_circle(point,5,INK)
		if o.what=="chest":
			draw_rect(Rect2(point-Vector2(4,3),Vector2(8,6)),color)
		elif o.what in ["exit","resonator","seal"]:
			draw_colored_polygon(PackedVector2Array([point+Vector2.UP*5,point+Vector2.RIGHT*5,point+Vector2.DOWN*5,point+Vector2.LEFT*5]),color)
		else:draw_circle(point,3,color)
	draw_circle(CENTER,10,INK)
	var heading = -game.player.rotation.y
	draw_set_transform(CENTER,heading)
	draw_colored_polygon(PackedVector2Array([Vector2(0,-11),Vector2(7,7),Vector2(0,4),Vector2(-7,7)]),Color.WHITE)
	draw_set_transform(Vector2.ZERO)
	draw_arc(CENTER,RADIUS,0,TAU,96,GOLD,1.8,true)
	for i in range(1,32):
		var direction = Vector2.UP.rotated(TAU*i/32)
		draw_line(CENTER+direction*RADIUS,CENTER+direction*(RADIUS-(6 if i%8==0 else 2)),GOLD,1.5,true)
	draw_circle(Vector2(96,12),11,INK,true,-1,true)
	draw_string(ThemeDB.fallback_font,Vector2(80,16),"С",HORIZONTAL_ALIGNMENT_CENTER,32,15,GOLD)
