extends RefCounted

const Interiors = preload("res://interiors.gd")
const NAMES = {"iron":"Камера лекаря", "glass":"Архив склепов", "salt":"Отсек Звонницы"}
const DEST = {"iron":"Темница", "glass":"Старые склепы", "salt":"Затопленная звонница"}
const REWARDS = {"iron":"Сердце лекаря · +20 к здоровью", "glass":"Печать хранителя · третий заряд оберега", "salt":"Соляная лилия · аптечки лечат на 60 вместо 45"}
var plans = JSON.parse_string(FileAccess.get_file_as_string("res://rooms.json"))
var places = {}
var hidden = {}
var panels = []
var locks = []
var g

func setup(game):
	g=game
	for p in Interiors.PLACES:places[p.id]=p
	for z in g.data.zones:
		for door in plans[int(z.id)].doors:
			if door.secret and not door.has("extra"):continue
			for i in door.cells:
				z.grid[int(i)]=1
				z.floorCells.append({"x":int(i)%int(z.w),"y":floori(i/z.w)})

# Persist slot and source loot id, never trust save data for currency amounts.
func roll(seed_value):
	var rng=RandomNumberGenerator.new()
	rng.seed=seed_value
	var layout={}
	for z in g.data.zones:
		var pool=z.content.chests.duplicate()
		for c in z.content.chests:
			var source=pool.pop_at(rng.randi_range(0,pool.size()-1))
			layout[c.id]=[rng.randi_range(0,1),source.id]
	return layout

func chest(c):
	if not g.r.has("layout"):return c
	var pick=g.r.layout[c.id]
	var item=c.duplicate()
	if pick[0]==1:
		var p=plans[g.id].alternates[c.id]
		item.cx=p[0]
		item.cy=p[1]
		item.x=p[0]*3+1.5
		item.z=p[1]*3+1.5
	for src in g.zone.content.chests:
		if src.id==pick[1]:item.loot=src.loot
	return item

func tile(index):
	return Vector2i(int(index)%int(g.zone.w),floori(index/g.zone.w))

func prepare(restoring):
	panels.clear()
	locks.clear()
	hidden.clear()
	for door in plans[g.id].doors:
		var tag=door.tag
		# A legacy player can already be in the old, previously open passage.
		if door.secret and not door.has("extra") and not g.r.has("layout"):
			var saved_tile=-1.
			if restoring:saved_tile=floor(g.r.place[2]/3)*g.zone.w+floor(g.r.place[1]/3)
			if g.has("p_secret_"+str(g.id)) or saved_tile in door.cells:g.flag(tag)
		if g.has(tag):continue
		for i in door.cells:
			g.grid.set_point_solid(tile(i),true)
			if door.secret:hidden[tile(i)]=true
		for edge in door.edges:
			var inside=g.cell_center(Vector2i(edge[0][0],edge[0][1]))
			var outside=g.cell_center(Vector2i(edge[1][0],edge[1][1]))
			var panel=g.Relic.new()
			g.world.add_child(panel)
			var normal=(outside-inside).normalized()
			panel.position=(inside+outside)*.5-normal*(.82 if door.secret else .41)
			panel.rotation.y=atan2(normal.x,normal.z)
			panel.partition(door.secret)
			var point=panel.position+normal*(.65 if door.secret else .57)
			panels.append({"key":tag,"what":"partition","node":panel,"x":point.x,"z":point.z,"door":door,"normal":normal})
			if not door.secret:locks.append(panels.back())
	g.hud.mini.rebuild()

func populate():
	var plan=plans[g.id]
	for p in plan.props:
		var item=p.duplicate()
		item.x=p.pos[0]*3+1.5
		item.z=p.pos[1]*3+1.5
		g.add_item(item,item.what)
	for door in plan.doors:
		if not g.has(door.tag):continue
		if not door.secret:reward(door.tag)
		elif door.has("extra"):extra_reward(door)

func dress(tag):
	# Room contents appear only once the player moves the divider.
	var sets={
		"iron":[["bed",19,17],["embalm",22,17]],
		"salt":[["crates",10,12],["shelf",12,12]],
		"glass":[["library",13,6],["desk",15,6]],
		"hollow0":[["bed",11,2],["bed",14,2],["lab",12,2]],
		"hollow1":[["bench",28,13],["bench",31,13],["cups",30,13]]
	}
	for spec in sets[tag]:
		g.add_item({"id":tag+str(spec[1]),"kind":spec[0],"x":spec[1]*3+1.5,"z":spec[2]*3+1.5,"pos":[spec[1],spec[2],0]},"furniture")

func extra_reward(d):
	dress(d.tag)
	g.add_item({"id":"prize_"+d.tag,"x":d.extra[0]*3+1.5,"z":d.extra[1]*3+1.5,"kind":"souls","amount":35,"ref":"souls"},"pickup")

func reward(tag):
	dress(tag)
	var pos=plans[g.id].reward
	g.add_item({"id":"relic_"+tag,"kind":tag,"x":pos[0]*3+1.5,"z":pos[1]*3+1.5},"relic")

func look(best):
	for o in panels:
		var delta=g.loc(o)-g.player.position
		if delta.length()>=best or delta.dot(o.normal)>0:continue
		if o.door.secret and (-g.player.basis.z).dot(-o.normal)<.82:continue
		if not g.visible_to(g.loc(o)):continue
		g.nearest=o
		best=delta.length()

func open(o):
	var d=o.door
	if not d.secret and not g.has("key_"+d.tag):
		g.hint(NAMES[d.tag]+" · заперто")
		return
	g.flag(d.tag)
	for p in panels.duplicate():
		if p.key!=d.tag:continue
		panels.erase(p)
		locks.erase(p)
		p.node.spent=true
		p.node.obstacle.collision_layer=0
		p.node.create_tween().tween_property(p.node,"position:y",-4.6,.65).set_trans(Tween.TRANS_SINE)
	for i in d.cells:
		hidden.erase(tile(i))
		g.grid.set_point_solid(tile(i),false)
	if d.has("extra"):
		extra_reward(d)
		g.hint("Забытый лазарет" if g.id==0 else "Костница певчих")
	elif d.secret:
		for item in g.zone.content.pickups:
			if item.has("secretRoom"):g.add_item(item,"pickup")
		g.hint(g.zone.secretRooms[0].name)
	else:reward(d.tag)
	g.hud.mini.rebuild()
	g.sound.play("metal")
	g.checkpoint()

func take(o):
	if o.what=="key":
		g.hint("Ключ · "+DEST[o.kind]+" — "+NAMES[o.kind])
		return
	match o.kind:
		"iron":
			g.r.maxhp+=20
			g.r.hp+=20
		"glass":g.r.ward+=1
	g.hint(REWARDS[o.kind])

func optional():
	for tag in NAMES:
		if g.has("key_"+tag) and not g.has("relic_"+tag):
			return DEST[tag]+" · "+NAMES[tag]
	return ""

func mapped(o):
	return o.what!="furniture" and (o.what!="place" or g.has(o.key))
