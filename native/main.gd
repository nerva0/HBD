extends Node
const Storage=preload("res://storage.gd")
const HUD=preload("res://hud.gd")
const Foe=preload("res://foe.gd")
const Relic=preload("res://relics.gd")
var exploration=preload("res://exploration.gd").new()
var SAVE="user://campaign-v4.json"
const OPTIONS="user://preferences.cfg"
const POSES=[[.33,-.27,-.58,.24,.74],[.4,-.4,-.86,.42,.44],[.4,-.44,-.86,.6,.5],[.4,-.4,-.84,.64,.48],[.27,-.23,-.5,.04,.6]]
var data:Dictionary
var r:Dictionary
var mode="menu"
var zone:Dictionary
var id=0
var world
var player:CharacterBody3D
var cam:Camera3D
var hud=HUD.new()
var held:Node3D
var lamp:OmniLight3D
var grid=AStarGrid2D.new()
var occupied={}
# Scale the model and its camera-relative offset together to preserve projection.
const VIEW_SCALE=.14
var trail=PackedVector3Array()
var foes=[]
var objects=[]
var shots=[]
var nearest
var message=""
var action_text=""
var flash=0.
var ttl=0.
var echo=0.
var cooldown=0.
var swing=0.
var guard=0.
var riposte=0.
var vulnerable=0.
var dodge=0.
var dash=Vector3.ZERO
var answer_time=0.
var step_phase=0.
var delay=0.
var pending=0.
var chain=0.
var boss_timer=0.
var chapter_time=0.
var quick=[]
var settings={"volume":.52,"sens":.0024,"fov":76,"scale":.88,"bob":true,"minimap":true,"performance":false,"auto_scale":true}
var qa=false
var input_dir=Vector2.ZERO
var weapon_asset=preload("res://assets/models/weapons.glb")
var sound

func _ready():
	process_mode=Node.PROCESS_MODE_ALWAYS
	qa="--qa" in OS.get_cmdline_user_args()
	if qa:
		SAVE="user://test-%d.json"%OS.get_process_id()
		set_process_input(false)
		get_viewport().gui_disable_input=true
	data=JSON.parse_string(FileAccess.get_file_as_string("res://data.json"))
	exploration.setup(self)
	if not qa:Storage.preferences(OPTIONS,settings)
	add_child(hud)
	hud.setup(self)
	get_window().size_changed.connect(update_render_scale)
	sound=load("res://sfx.gd").new()
	add_child(sound)
	apply_settings()
	menu()
	if qa:call_deferred("run_test")

# Bound fragment work on Retina / 4K. The canvas keeps native resolution.
const BALANCED_PIXELS = 2048.0 * 1280.0
const PERFORMANCE_PIXELS = 1600.0 * 1000.0

func render_scale_for(size:Vector2i) -> float:
	if size.x<=0 or size.y<=0:return settings.scale
	if not settings.performance and not settings.auto_scale:return settings.scale
	var budget=PERFORMANCE_PIXELS if settings.performance else BALANCED_PIXELS
	return minf(settings.scale, maxf(.25, sqrt(budget/size.x/size.y)))

func update_render_scale():
	get_viewport().scaling_3d_scale=render_scale_for(get_window().size)

func apply_settings():
	if is_instance_valid(world):world.set_performance(settings.performance)
	hud.mini.visible=settings.minimap
	hud.layout_hud()
	update_render_scale()
	AudioServer.set_bus_volume_db(0,linear_to_db(settings.volume))
	if is_instance_valid(cam):cam.fov=settings.fov

func menu():
	sound.silence()
	deaths=0
	hud.page("menu","HBD IV","Город под водой","tide.png")
	if FileAccess.file_exists(SAVE):hud.menu_entry("Продолжить",restore)
	hud.menu_entry("Новая игра",confirm_new)
	hud.menu_gap(16)
	hud.menu_entry("Настройки",options.bind(true))
	hud.menu_entry("Управление",controls.bind(true))
	hud.menu_entry("Создатели",credits.bind(true,true))
	hud.menu_gap(16)
	hud.menu_entry("Выход",get_tree().quit)
	hud.menu_gap(16)
	hud.label(hud.panel,"0.9.0   /   ALPHA  1",14,HUD.ICE).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER

func confirm_new():
	if FileAccess.file_exists(SAVE):
		hud.page("confirm","Начать заново?","Текущий контрольный пункт будет заменён.")
		hud.option("Начать",new_game)
		hud.option("Назад",menu)
	else:new_game()

func new_game():
	journal_section=0
	result=""
	deaths=0
	r={"flags":[],"notes":[],"owned":[],"weapon":-1,"hp":100.,"maxhp":100.,"st":100.,"meds":1,"ammo":0,"souls":0,"favor":100,"spirit":"","ward":0,"statues":0,"time":0.,"deaths":0}
	r.layout=exploration.roll(173 if qa else randi())
	enter(0)
	story("Пробуждение","\n\n".join(data.scenes.awake.lines),"tide.png")

func checkpoint():
	r.place=[id,player.position.x,player.position.z,player.rotation.y]
	r.pitch=cam.rotation.x
	if not Storage.write(SAVE,r):hint("Не удалось обновить сохранение")

func restore(after_defeat=false):
	var saved=Storage.read(SAVE)
	if not Storage.valid(saved,data):
		story("Сохранение недоступно","Файл повреждён или несовместим. Исходная запись оставлена без изменений.","",menu)
		return
	r=saved
	journal_section=0
	if after_defeat:
		r.hp=maxf(r.hp,ceilf(r.maxhp*0.5))
	deaths=maxi(deaths,int(r.deaths))
	r.deaths=deaths
	enter(int(r.place[0]),false,true)

func pause():
	hud.page("pause","Привал",zone.name+"    ·    "+goal())
	hud.option("Продолжить",resume)
	hud.option("Настройки",options.bind(false))
	hud.option("Управление",controls.bind(false))
	hud.option("В меню   ·   последний контрольный пункт",menu)

func controls(start):
	quick=[menu if start else pause]
	hud.page("controls","Управление")
	hud.key_group("Движение",[
		["W A S D","Идти"],["Мышь","Осмотреться"],["Shift","Бежать"],["Пробел","Рывок"]])
	hud.key_group("Бой и предметы",[
		["ЛКМ","Удар"],["ПКМ","Парирование"],["1–5","Сменить оружие"],
		["E","Взаимодействовать  ·  у цепи удерживать с напильником"],
		["F","Аптечка"],["Q","Приманка"],["R","Отзвук"],["G","Дар духа"]])
	hud.key_group("Интерфейс",[
		["M","Мини-карта"],["Tab","Карта и маршрут"],["J","Хроника"],["Esc","Пауза или назад"],["F11","Полный экран"]])
	hud.label(hud.panel,"Автосохранение у алтаря, при переходах и важных находках.",16,HUD.ICE)
	var footer=hud.row(hud.panel)
	hud.tab(footer,"Назад    [Esc]",quick[0])
	hud.tab(footer,"Авторы",credits.bind(start))

func credits(start,direct=false):
	quick=[menu if direct else controls.bind(start)]
	hud.page("credits","Авторы","Сюжет — Иван Игуменов\nИдея — Санечка\nРуководитель проекта — Кирилл\n\nHBD Development")
	hud.option("Назад    [Esc]",quick[0])

func options(start):
	quick=[menu if start else pause]
	hud.page("options","Настройки","")
	for a in [["volume","Громкость",0.,1.,.05],["sens","Чувствительность мыши",.0005,.007,.0001],["fov","Угол обзора",60,100,1],["scale","Максимальный масштаб 3D",.5,1.,.05]]:
		hud.label(hud.panel,a[1])
		var slider=HSlider.new()
		slider.min_value=a[2]
		slider.max_value=a[3]
		slider.step=a[4]
		slider.value=settings[a[0]]
		slider.value_changed.connect(change.bind(a[0]))
		hud.panel.add_child(slider)
	for opt in [["performance","Режим производительности   ·   до 1,6 Мп"],["auto_scale","Автомасштаб в обычном режиме   ·   до 2,6 Мп"],["minimap","Мини-карта   [M]"],["bob","Качание камеры"]]:
		hud.option(opt[1]+"   ·   "+("да" if settings[opt[0]] else "нет"),toggle_option.bind(opt[0],start))
	hud.option("Назад",menu if start else pause)

func toggle_option(key,start):
	change(not settings[key],key)
	options(start)

func change(v,key):
	settings[key]=v
	apply_settings()
	if not qa and not Storage.write(OPTIONS,settings):hud.body.text="Не удалось сохранить настройки"

func resume():
	camera_step=Vector3.ZERO
	bob_step=0.
	mode="play"
	hud.home.hide()
	hud.play.show()
	get_tree().paused=false
	if not qa:Input.mouse_mode=Input.MOUSE_MODE_CAPTURED
	hud.update_view()

func story(title,text,art="",callback=Callable()):
	hud.page("text",title,text,art)
	quick=[callback if callback.is_valid() else resume]
	hud.option("Дальше    [Enter]",quick[0])

func hint(text):
	message=text
	ttl=3.3

const SECTIONS=["Память","Основные записки","Дополнительные","Места"]
var journal_section=0

func note_section(key):
	if key.begins_with("mem"):return 0
	return 1 if data.notes[key].get("cat","")=="main" else 2

func journal(section=-1):
	if section>=0:journal_section=section
	var totals=[0,0,0,exploration.places.size()]
	var entries=[[],[],[],[]]
	for k in exploration.places:
		if has(k):entries[3].append(k)
	for key in data.notes:totals[note_section(key)]+=1
	for key in r.notes:entries[note_section(key)].append(key)
	var notes=entries[journal_section]
	hud.page("journal","Хроника","","",true)
	var tabs=hud.row(hud.panel)
	for i in SECTIONS.size():
		var caption="%s    %d / %d"%[SECTIONS[i],entries[i].size(),totals[i]]
		hud.tab(tabs,caption,journal.bind(i),i==journal_section)
	if notes.is_empty():
		hud.label(hud.panel,"В этом разделе пока нет записей.",21,HUD.ICE)
	else:
		var grid=GridContainer.new()
		grid.columns=ceili(notes.size()/8.)
		grid.add_theme_constant_override("h_separation",12)
		grid.add_theme_constant_override("v_separation",9)
		hud.panel.add_child(grid)
		for index in notes.size():
			var key=notes[index]
			var b=hud.option("%02d    %s"%[index+1,(exploration.places[key] if journal_section==3 else data.notes[key]).title],read_note.bind(key),grid)
			b.size_flags_horizontal=Control.SIZE_EXPAND_FILL
			b.add_theme_font_size_override("font_size",18)
			b.custom_minimum_size.y=54
	hud.tab(hud.panel,"Вернуться в игру    [J]",resume)

func read_note(key):
	var note=exploration.places[key] if journal_section==3 else data.notes[key]
	hud.page("reading",note.title,note.text)
	hud.option("←   "+SECTIONS[journal_section]+"    [Esc]",journal)

func count_notes(prefix,main=false):
	var k=0
	for key in r.notes:
		if (key.begins_with(prefix) and not main) or (main and data.notes[key].get("cat","")=="main"):k+=1
	return k

func flag(k):
	if not k in r.flags:r.flags.append(k)

func has(k):
	return k in r.flags

func done(n):
	if n==7:return has("warden_released") or has("bell_warden")
	if not data.chapters.has(str(n)):return true
	for i in data.chapters[str(n)].names.size():
		if not has("%d:%d"%[n,i]):return false
	return true

func pledge():
	if has("trial"):
		for o in data.pledges:
			if not has("oath"+str(int(o.zone))):return o
	return {}

func cell(pos):
	return Vector2i(floori(pos.x/3),floori(pos.z/3))

func loc(o):
	return Vector3(o.x,0,o.z)

func cell_center(c):
	return Vector3(c.x*3+1.5,0,c.y*3+1.5)

func inside_prop(pos):
	var key=cell(pos)
	if not occupied.has(key):return false
	var shape=occupied[key]
	var delta=(pos-shape.global_position).abs()-shape.shape.size*.5
	return Vector2(maxf(0,delta.x),maxf(0,delta.z)).length()<.39

func free_side(pos):
	var best=Vector3.INF
	var p=cell_center(cell(pos))
	for dir in [Vector3.BACK,Vector3.LEFT,Vector3.RIGHT,Vector3.FORWARD]:
		var next=p+dir*3
		if not grid.is_in_boundsv(cell(next)) or grid.is_point_solid(cell(next)):continue
		if next.distance_squared_to(pos)<best.distance_squared_to(pos):best=next
	return best

func path_to(a,b):
	var path=PackedVector3Array()
	if not grid.is_in_boundsv(cell(a)) or not grid.is_in_boundsv(cell(b)):return path
	var start=free_side(a) if occupied.has(cell(a)) else a
	if start==Vector3.INF:return path
	if occupied.has(cell(b)):
		var center=cell_center(cell(b))
		for dir in [Vector3.BACK,Vector3.LEFT,Vector3.RIGHT,Vector3.FORWARD]:
			var near=center+dir*3
			if not grid.is_in_boundsv(cell(near)) or grid.is_point_solid(cell(near)):continue
			var approach=path_to(a,near)
			if not approach.is_empty() and (path.is_empty() or approach.size()+1<path.size()):
				approach.append(center+dir*1.7)
				path=approach
		return path
	if grid.is_point_solid(cell(b)):return path
	var ids=grid.get_id_path(cell(start),cell(b))
	if ids.is_empty():return path
	for pt in ids:
		if pt!=cell(a):path.append(cell_center(pt))
	if path.is_empty() or not path[-1].is_equal_approx(b):path.append(b)
	return path

func enter(n,back=false,restoring=false):
	sound.silence()
	if is_instance_valid(world):
		remove_child(world)
		world.queue_free()
	id=int(n)
	zone=data.zones[id]
	foes.clear()
	objects.clear()
	occupied.clear()
	shots.clear()
	trail.clear()
	nearest=null
	held=null
	action_text=""
	message=""
	echo=0
	guard=0
	riposte=0
	vulnerable=0
	dodge=0
	cooldown=0
	pending=0
	flash=0
	swing=0
	answer_time=0
	chain=0
	chapter_time=0
	contact=0
	gallop=0
	delay=0
	drown=0
	breath=0
	lure=0
	input_dir=Vector2.ZERO
	boss_timer=3 if id==4 else 16
	world=load("res://world.gd").new()
	world.process_mode=Node.PROCESS_MODE_PAUSABLE
	add_child(world)
	world.build(zone)
	world.set_performance(settings.performance)
	grid.region=Rect2i(0,0,int(zone.w),int(zone.h))
	grid.diagonal_mode=AStarGrid2D.DIAGONAL_MODE_NEVER
	grid.update()
	for y in int(zone.h):
		for x in int(zone.w):grid.set_point_solid(Vector2i(x,y),zone.grid[int(y*zone.w+x)]==0)
	exploration.prepare(restoring)
	player=CharacterBody3D.new()
	player.collision_layer=4
	player.collision_mask=3|Relic.PROP_LAYER
	world.add_child(player)
	var col=CollisionShape3D.new()
	col.shape=CapsuleShape3D.new()
	col.shape.radius=.39
	col.shape.height=1.8
	col.position.y=.9
	player.add_child(col)
	cam=Camera3D.new()
	player.add_child(cam)
	camera_step=Vector3.ZERO
	bob_step=0.
	eye_height=1.62
	cam.position.y=eye_height
	cam.current=true
	cam.fov=settings.fov
	cam.near=.018
	lamp=OmniLight3D.new()
	lamp.light_color=Color("ffdaa4") if id not in [2,8,5] else Color("acd9ff")
	lamp.light_energy=2.1 if has("quiet") else 1.65
	lamp.omni_range=12
	if id==1:
		lamp.omni_range=7.8
		lamp.light_energy*=.78
		lamp.light_color=Color("f7c58c")
	lamp.omni_attenuation=1.4
	cam.add_child(lamp)
	lamp.position=Vector3(-.14,.12,.66)
	var c=zone.content
	player.position=loc(c.exit if back and c.exit!=null else c.spawn)
	if restoring:
		player.position=Vector3(r.place[1],0,r.place[2])
		player.rotation.y=r.place[3]
		cam.rotation.x=clampf(r.get("pitch",0.),-1.38,1.38)
	else:
		var target=loc(c.spawn if back else c.exit) if c.exit!=null else loc(c.props[0])
		if id==0 and not back:target=loc(c.pickups[0])
		if target!=player.position:player.look_at(target)
	for k in ["pickups","chests","altars","statues","props","barriers"]:
		for item in c[k]:
			if k=="statues" and id==4:continue
			if item.has("secretRoom") and not has("veil"+str(id)):continue
			add_item(exploration.chest(item) if k=="chests" else item,item.type if k=="props" else k.left(-1))
	for k in ["exit","backExit","cache"]:
		if c[k]!=null:add_item(c[k],"cache" if k=="cache" else "exit")
	exploration.populate()
	# Old checkpoints could be inside an interaction pedestal.
	if restoring and inside_prop(player.position):
		var center=cell_center(cell(player.position))
		var safe_point=Vector3.INF
		# Prefer a free point in the original tile, never jump a doorway.
		for dx in range(-5,6):
			for dz in range(-5,6):
				var point=center+Vector3(dx,0,dz)*.21
				if inside_prop(point) or point.distance_to(center)<1.32:continue
				if point.distance_squared_to(player.position)<safe_point.distance_squared_to(player.position):
					safe_point=point
		if safe_point==Vector3.INF:safe_point=free_side(player.position)
		if safe_point!=Vector3.INF:player.position=safe_point
	for e in c.enemies:
		if has(e.id) or (e.id=="bell_warden" and has("warden_released")):continue
		if (has("cells") and e.id=="e_cr_1") or (has("water") and e.id=="bell6_e2") or (id==3 and has("crown") and e.type=="guard"):continue
		spawn("warden" if e.id=="bell_warden" else e.type,e.id,loc(e))
	if id==5 and has("cells") and not has("watch5"):spawn("hound","watch5",Vector3(55.5,0,46.5))
	if id==8 and has("broadcast") and not has("watch8"):spawn("guard","watch8",Vector3(58.5,0,13.5))
	equip(int(r.weapon))
	resume()
	var sc="bells"+str(id)
	if not restoring and data.scenes.has(sc) and not has(sc):
		flag(sc)
		var a=data.scenes[sc]
		story(a.title,"\n\n".join(a.lines))
	if not restoring:checkpoint()

func add_item(item,what):
	var o=item.duplicate()
	o.what=what
	o.key=o.get("id","")
	if what=="resonator":o.key="%d:%d"%[id,o.index]
	if has(o.key) and what not in ["resonator","place"]:return
	if what=="barrier":grid.set_point_solid(cell(loc(o)),true)
	o.node=Relic.new()
	world.add_child(o.node)
	o.node.position=loc(o)
	o.node.make(o,self)
	if what=="resonator":o.node.set_active(has(o.key),false)
	if o.node.obstacle:
		occupied[cell(loc(o))]=o.node.obstacle.get_child(0)
		grid.set_point_solid(cell(loc(o)),true)
	objects.append(o)

func spawn(kind,uid,pos,stage=0):
	var e=Foe.new()
	world.add_child(e)
	e.position=pos
	e.setup(kind,uid,self,stage)
	foes.append(e)
	return e

func safe():
	if not is_instance_valid(player):return false
	for a in zone.content.altars:
		if player.position.distance_to(loc(a))<3.5:return true
	return false

func ward_limit():return 3 if has("relic_glass") else 2

func goal():
	if id==0:
		if not has("p_file"):return "Возьми напильник в камере"
		if not has("b_cell"):return "У решётки удерживай E"
	if id==3 and not has("b_seal"):return "Открой печать" if has("beast3") else "Прогони химеру в руинах"
	if id==4:
		if exposed():return "У печати реши судьбу города или добей Зверя"
		return "Ослабь Зверя до четверти здоровья и подойди к печати"
	if id==8 and not done(8):return "Поднимись в башню или открой обе трубы для спасения Смотрителя"
	if id==7 and not done(7):return "Прерви круг Отзвуком и подойди [E]" if done(8) else "Победи Смотрителя или ищи сигнал в школе"
	if not done(id):
		var a=data.chapters[str(id)]
		var k=0
		for i in a.names.size():
			if has("%d:%d"%[id,i]):k+=1
		return a.task+"   %d/%d"%[k,a.names.size()]
	return zone.content.exit.label if zone.content.exit!=null else ""

func route_text():
	while trail.size()>0 and player.position.distance_to(trail[0])<1.6:trail.remove_at(0)
	if trail.size()>0:
		var v=player.to_local(trail[0])
		var a=fposmod(atan2(v.x,-v.z)+TAU,TAU)
		return "Маршрут   "+"↑↗→↘↓↙←↖"[roundi(a*8/TAU)%8]+"   "+str(trail.size())+" точек"
	var o=pledge()
	if o:return "Доп. · "+o.name
	if has("trial"):return "Доп. · Отзвук у печати [R]"
	var errand=exploration.optional()
	if errand:return "Доп. · "+errand
	if has("hearing"):
		for e in foes:
			if e.kind=="chimera":return ("Пятый зверь" if e.stage==4 else "Химера")+"   ·   "+("слева" if player.to_local(e.position).x<0 else "справа")
	return "J    Хроника      F    Лечение"

func item_label(o):
	match o.what:
		"partition":return "Потянуть за кольцо" if o.door.secret else exploration.NAMES[o.key]
		"place":return "Осмотреть · "+exploration.places[o.key].title
		"key":return "Взять ключ · "+exploration.NAMES[o.kind]
		"relic":return exploration.REWARDS[o.kind]
		"exit":return o.label
		"altar":return "Алтарь душ"
		"chest":return "Открыть сундук"
		"barrier":
			if o.type=="chain" and r.weapon!=0:return "Выбери напильник [1]" if has("p_file") else "Сначала возьми напильник в камере"
			return {"chain":"Перепилить цепь · держи E   %d%%"%int(chain*100/1.2),"cracked":"Разбить молотом [ЛКМ]","seal":"Открыть печать"}[o.type]
		"pickup":
			if o.kind=="weapon":
				for w in data.weapons:
					if w.id==o.ref:return w.name
			return data.notes.get(o.ref,{}).get("title","Забрать души")
		"seal":return "Коснуться печати [E]   ·   Отзвук [R]" if has("oath5") else "Коснуться печати"
		"cache":return "Тайник короля"
		"statue":return o.name+" · "+o.attr
		"resonator":
			if is_pledge(o):return "Дать клятву"
			return o.name
	return ""

func is_pledge(o):
	var q=pledge()
	return q and q.zone==id and q.index==o.index and done(id)

func visible_to(pos,ignore=null):
	var from=player.position+Vector3.UP
	var q=PhysicsRayQueryParameters3D.create(from,pos+Vector3.UP,1|Relic.PROP_LAYER)
	if ignore:q.exclude=[ignore.get_rid()]
	return player.get_world_3d().direct_space_state.intersect_ray(q).is_empty()

func nearby():
	nearest=null
	action_text=""
	var best=2.78
	for o in objects:
		if o.node.spent or o.what in ["throne","furniture"]:continue
		if o.what=="resonator" and has(o.key) and not is_pledge(o):continue
		var d=player.position.distance_to(loc(o))
		if d<best and (o.what=="barrier" or visible_to(loc(o),o.node.obstacle)):
			best=d
			nearest=o
	exploration.look(best)
	if nearest:
		var prefix="" if nearest.what=="barrier" and (nearest.type=="cracked" or (nearest.type=="chain" and r.weapon!=0)) else "[ E ]   "
		action_text=prefix+item_label(nearest)
	if answer_time>0:action_text="Подойди к Смотрителю и ответь   [ E ]"

func use():
	nearby()
	if answer_time>0:
		for e in foes:
			if e.kind=="warden" and player.position.distance_to(e.position)<3.3 and visible_to(e.position):
				flag("warden_released")
				foes.erase(e)
				e.queue_free()
				answer_time=0
				checkpoint()
				story("Отбой","Ты стучишь по нагруднику дважды. Пауза. Ещё два раза. Он снимает шлем, подносит к нему ухо и впервые слышит взрослый голос дочери.\n\n— Тридцать один, папа. Все вышли.")
				return
	if nearest==null:return
	var o=nearest
	sound.play("key")
	match o.what:
		"partition":
			exploration.open(o)
			return
		"place":
			flag(o.key)
			checkpoint()
			var place=exploration.places[o.key]
			story(place.title,place.text)
			return
		"key","relic":exploration.take(o)
		"exit":
			if o.dir=="back":
				enter(o.toZone,true)
				return
			if (id!=8 and not done(id)) or (id==3 and not has("b_seal")) or (id==0 and not has("b_cell")):
				hint(goal())
				return
			if data.city.has(str(id)) and not has("choice"+str(id)):
				choose(o)
			else:enter(o.toZone)
			return
		"barrier":
			if o.type!="seal":
				if o.type=="chain" and r.weapon!=0:hint(item_label(o))
				if o.type=="cracked":hint("Нужен молот из склепов [2]")
				return
			if not has("beast3"):
				hint(goal())
				return
			unlock(o)
			return
		"altar":
			checkpoint()
			altar()
			return
		"pickup":
			if o.kind=="weapon":
				for i in data.weapons.size():
					if data.weapons[i].id==o.ref:
						r.owned.append(i)
						equip(i)
						if i==4:r.ammo+=6
						hint(weapon_name())
			elif o.kind=="souls":r.souls+=int(o.amount)
			else:
				r.notes.append(o.ref)
				var a=data.notes[o.ref]
				story(a.title,a.text)
		"chest":
			r.souls+=o.loot.souls
			if o.loot.get("item")=="medkit":r.meds+=1
			if o.loot.get("item")=="ammo":r.ammo+=o.loot.amount
			hint("+"+hud.soul_count(o.loot.souls))
		"resonator":
			if is_pledge(o):
				var q=pledge()
				flag("oath"+str(id))
				story(q.name,q.line)
				checkpoint()
				return
			if id==6:
				var count=int(has("6:0"))+int(has("6:2"))
				if o.index!=[0,2,1][count]:
					for i in 3:r.flags.erase("6:"+str(i))
					for furnace in objects:
						if furnace.what=="resonator":furnace.node.set_active(false,false)
					hint("Горны погасли. Подсказка у меди.")
					checkpoint()
					return
			flag(o.key)
			o.node.set_active(true,true)
			if done(id):
				var ch=data.chapters[str(id)]
				story(ch.title,ch.reward)
			else:hint(o.name+"   ·   включено")
			checkpoint()
			return
		"statue":
			if r.statues>=4:return
			if o.spirit==["kon","loshad","medved","sobaka"][int(r.statues)]:
				r.statues+=1
				o.node.pulse()
				hint("Открыт тайник короля" if r.statues==4 else "Статуя отозвалась   %d/4"%r.statues)
			else:
				r.statues=0
				hint("Сначала сила. Затем жизнь, ярость и верность.")
			checkpoint()
			return
		"cache":
			if r.statues!=4:
				hint("Вспомни порядок даров четырёх духов")
				return
			r.notes.append_array(["mem_crown","s2"])
			story("Корона",data.notes.mem_crown.text+"\n\n"+data.notes.s2.text)
		"seal":
			if exposed() and count_notes("mem")==3 and count_notes("m",true)==8 and "s1" in r.notes and "s2" in r.notes:finish("free")
			else:hint("Печать молчит. Воспоминания ещё разрозненны.")
			return
	flag(o.key)
	if o.node.obstacle:
		occupied.erase(cell(loc(o)))
		grid.set_point_solid(cell(loc(o)),false)
	o.node.collect()
	hud.mini.queue_redraw()
	checkpoint()

func unlock(o):
	flag(o.key)
	grid.set_point_solid(cell(loc(o)),false)
	o.node.open_gate(o.type)
	hint("Путь открыт")
	sound.play("key")
	checkpoint()

func choose(o):
	var d=data.city[str(id)]
	var yes=(id==1 and has("cells")) or (id==6 and has("water")) or (id==7 and has("warden_released"))
	hud.page("choice",d.title,d.text[int(yes)],"king.png" if id==7 else "")
	quick=[]
	for i in 2:
		var a=d.options[i]
		quick.append(decide.bind(a[0],o.toZone))
		hud.option("%d    %s\n       %s"%[i+1,a[1],a[2]],quick[i])
	hud.option("Вернуться",resume)

func decide(key,dest):
	if mode!="choice":return
	flag(key)
	flag("choice"+str(id))
	if key=="brace":r.ward=ward_limit()
	if key=="wax":r.meds+=1
	enter(dest)
	if key=="trial":
		var intro=data.scenes.bells9
		story("Суд воды","Лина берёт трубку.\n\n— Ты запер нас поодиночке. Дай нам слово вместе.\n\nВернись к западной трубе школы, затем к серебряному горну и восточному колоколу. На каждом узле нажми E. Или иди дальше и реши всё сам.","",story.bind(intro.title,"\n\n".join(intro.lines)))

func altar():
	hud.page("altar","Алтарь душ","%s     ·     Здоровье %d / %d     ·     Обереги %d / %d"%[hud.soul_count(r.souls),r.hp,r.maxhp,r.ward,ward_limit()],"",true)
	var columns=hud.row(hud.panel,26)
	var spirits=hud.column(columns,"Духи    ·    выбрать бесплатно")
	for k in data.spirits:
		var s=data.spirits[k]
		var active=r.spirit==k
		hud.offer(spirits,s.name+"   ·   "+s.skill,s.desc,"Выбран" if active else "Выбрать",bless.bind(k),active,false,112)
	hud.label(spirits,"Дар [G] заряжается за победы и парирование.",17,HUD.ICE)
	var shop=hud.column(columns,"Улучшения и помощь")
	for a in data.upgrades:
		var owned=has("buy"+a.id)
		hud.offer(shop,a.name,a.desc,"Куплено" if owned else hud.soul_count(a.cost),buy.bind(a.id,a.cost),false,owned or r.souls<a.cost)
	var full=r.hp>=r.maxhp
	hud.offer(shop,"Отдых","Восстановить здоровье","Здоровье полное" if full else "15 душ",buy.bind("rest",15),false,full or r.souls<15)
	full=r.ward>=ward_limit()
	hud.offer(shop,"Оберег","Поглотить один удар","Запас полон" if full else "25 душ",buy.bind("ward",25),false,full or r.souls<25)
	hud.tab(hud.panel,"Отойти от алтаря    [Esc]",resume)

func bless(k):
	r.spirit=k
	checkpoint()
	altar()

func buy(k,cost):
	if k not in ["rest","ward"] and has("buy"+k):return
	if r.souls<cost or (k=="ward" and r.ward>=ward_limit()) or (k=="rest" and r.hp==r.maxhp):
		hud.body.text="Не хватает душ или запас уже полон"
		return
	r.souls-=cost
	flag("buy"+k)
	match k:
		"hp":
			r.maxhp+=25
			r.hp+=25
		"medkit":r.meds+=1
		"rest":r.hp=r.maxhp
		"ward":r.ward+=1
	checkpoint()
	altar()

func finish(k):
	result=k
	var a=data.endings[k]
	var text="\n".join(a.lines)+"\n\n"
	var flags=["cells","brace","warden_released","broadcast"]
	for i in 4:text+=data.epilogues[int(has(flags[i]))][i]+" "
	hud.page("ending",a.title,text,"tide.png" if k=="council" else "ending_"+k+".jpg")
	hud.label(hud.panel,"%d мин    /    Записи  %d    /    Смерти  %d"%[r.time/60,r.notes.size(),r.deaths])
	hud.option("В меню",menu)
	if not qa:
		var f=FileAccess.open("user://"+k+".txt",FileAccess.WRITE)
		if f:f.store_string(text)
		DirAccess.remove_absolute(SAVE)
	elif FileAccess.file_exists(SAVE):DirAccess.remove_absolute(SAVE)
	print("ENDING ",k)

var gallop=0.
var breath=0.
var drown=0.
var lure=0.
var deaths: int = 0
var result=""
var holding=false
var contact=0.
var target_hp=""

func weapon_model(ref):
	var m=weapon_asset.instantiate()
	for part in m.get_children():
		if part is Node3D:part.visible=part.name.to_lower()==ref
	return m

func equip(i):
	if is_instance_valid(held):held.queue_free()
	r.weapon=i
	pending=0
	swing=0
	if i<0:return
	held=weapon_model(data.weapons[i].id)
	cam.add_child(held)
	held.scale=Vector3.ONE*POSES[i][4]*VIEW_SCALE
	pose(0)

func pose(bob):
	if r.weapon<0:return
	var p=POSES[int(r.weapon)]
	var arc=sin(PI*swing)
	var block=minf(1,guard*7)
	if r.weapon==4:
		held.position=VIEW_SCALE*Vector3(p[0],p[1]+bob,p[2]+arc*.11)
		held.rotation=Vector3(p[3]+arc*.18,0,0)
	else:
		held.position=VIEW_SCALE*Vector3(p[0]-.48*arc-.18*block,p[1]+bob+.14*block,p[2]-.1*arc)
		held.rotation=Vector3(p[3]-1.25*arc,.5*arc,arc+block*1.12)

func weapon_name():
	if r.weapon<0:return "Без оружия"
	return data.weapons[int(r.weapon)].name+("   × %d"%r.ammo if r.weapon==4 else "")

func exposed():
	for e in foes:
		if e.stage==4 and e.hp<=e.max_hp*.25:return true
	return false

func defeated(e):
	foes.erase(e)
	flag(e.uid)
	e.queue_free()
	r.favor=min(100,r.favor+25)
	r.souls+=100 if e.stage else 9
	if e.stage==4:finish("destroy")
	elif e.stage or e.kind=="warden":
		answer_time=0
		hint("Печать ослабла" if e.stage else data.chapters["7"].reward)
		checkpoint()

func hurt(amount,source,parryable):
	if mode!="play" or vulnerable>0 or dodge>0 or safe():return
	if guard>0 and parryable and source:
		source.interrupt(1.35)
		riposte=1.25
		r.favor=min(100,r.favor+20)
		sound.play("metal")
		hint("Контрудар   ·   ЛКМ")
		return
	vulnerable=.55
	if r.ward>0:
		r.ward-=1
		hint("Оберег поглотил удар")
		sound.play("key")
		return
	flash=1
	sound.play("hurt")
	r.hp=maxf(0,r.hp-amount)
	if r.hp<=0:
		deaths+=1
		var point=Storage.read(SAVE)
		if Storage.valid(point,data):
			point.deaths=deaths
			if not Storage.write(SAVE,point):push_warning("Не удалось записать счётчик смертей")
		hud.page("dead","Под водой",["На дне видны ступени. Ты помнишь, кто приказал убрать перила.","Лина продолжает стучать. Два раза. Пауза. Два раза.","На этот раз в отражении у тебя на голове корона."][(deaths-1)%3])
		hud.option("Вернуться к последней записи   ·   минимум 50% здоровья",restore.bind(true))
		hud.option("В меню",menu)

func projectile(source,damage):
	var orb=MeshInstance3D.new()
	orb.mesh=SphereMesh.new()
	orb.scale=Vector3.ONE*.32
	var mat=StandardMaterial3D.new()
	mat.emission_enabled=true
	mat.emission=Color("60ffbb")
	mat.emission_energy_multiplier=4
	orb.material_override=mat
	world.add_child(orb)
	orb.position=source.position+Vector3.UP
	shots.append({"node":orb,"dir":orb.position.direction_to(player.position+Vector3.UP),"life":3.,"damage":damage})

func advance_shots(dt):
	for shot in shots.duplicate():
		var a=shot.node.position
		var b=a+shot.dir*dt*9
		shot.life-=dt
		var q=PhysicsRayQueryParameters3D.create(a,b,1|Relic.PROP_LAYER)
		var hit=Geometry3D.get_closest_point_to_segment(player.position+Vector3.UP,a,b).distance_to(player.position+Vector3.UP)<.57
		var wall=not player.get_world_3d().direct_space_state.intersect_ray(q).is_empty()
		if wall or hit or shot.life<=0:
			shot.node.queue_free()
			shots.erase(shot)
			if hit and not wall:hurt(shot.damage,null,false)
		else:shot.node.position=b

func attack():
	if cooldown>0 or guard>0 or r.weapon<0:return
	var w=data.weapons[int(r.weapon)]
	if r.st<w.stamina:return
	if r.weapon==4:
		if r.ammo<1:
			hint("Нет патронов")
			return
		r.ammo-=1
	r.st-=w.stamina
	breath=.65
	cooldown=w.cooldown
	swing=1
	pending=.015 if r.weapon==4 else w.cooldown*.29
	sound.play("shot" if r.weapon==4 else "strike")
	for e in foes:
		if e.position.distance_to(player.position)<w.noise:e.hear(player.position)

func strike():
	var w=data.weapons[int(r.weapon)]
	if nearest and nearest.what=="barrier" and nearest.type=="cracked" and r.weapon==1 and player.to_local(loc(nearest)).z<0:
		unlock(nearest)
		return
	var targets=[]
	for e in foes:
		var v=e.position-player.position
		if v.length()>w.range+.47 or not visible_to(e.position):continue
		if r.weapon==4:
			var aim=cam.to_local(e.position+Vector3.UP*1.24)
			if aim.z>=0 or Vector2(aim.x,aim.y).length()>.77:continue
		elif -player.basis.z.dot(v.normalized())<cos(deg_to_rad(w.arc*.5)):continue
		targets.append(e)
	targets.sort_custom(func(a,b):return a.position.distance_squared_to(player.position)<b.position.distance_squared_to(player.position))
	for e in targets:
		var dmg=w.damage*(1.2 if has("buydamage") else 1.)*(1.15 if has("heat") else 1.)
		var dealt=e.hit(dmg*(2 if riposte>0 else 1),r.weapon==1 or riposte>0)
		contact=.54
		target_hp=("Блок" if dealt<dmg*.5 and e.hp>0 else "−%d"%roundi(dealt))
		if r.weapon==3 and e.hp>0:e.bleeding=3.
		riposte=0
		sound.play("metal")
		if r.weapon!=2 or mode!="play":break

func resonate():
	if not done(5) or echo>0:return
	if id==4 and nearest and nearest.what=="seal" and has("oath5") and exposed():
		finish("council")
		return
	echo=(8 if done(6) else 12)-(2 if has("tongue") else 0)
	sound.play("bell")
	var wave=Relic.new()
	world.add_child(wave)
	wave.position=player.position
	for i in 3:
		var ring=wave.ring(Vector3.UP*(.1+i*.11),.1,Relic.TEAL,true)
		var pulse=wave.create_tween()
		pulse.tween_interval(i*.08)
		pulse.tween_property(ring,"scale",Vector3(7,.15,7),.49).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		pulse.tween_callback(ring.hide)
	wave.create_tween().tween_interval(.7).finished.connect(wave.queue_free)
	for e in foes:
		if e.position.distance_to(player.position)>7 or not visible_to(e.position):continue
		if e.kind=="warden" and e.shock>0 and done(8):
			answer_time=4
			e.interrupt(4)
		else:e.interrupt(2)

func gift():
	if r.favor<100 or r.spirit=="":return
	if r.spirit=="life" and r.hp>=r.maxhp:
		hint("Здоровье уже полное")
		return
	if r.spirit=="hound" and r.ward>=ward_limit():
		hint("Оберег уже заряжен")
		return
	if r.spirit=="bear" and not foes.any(func(e):return player.position.distance_to(e.position)<6 and visible_to(e.position)):
		hint("Нет видимых врагов в радиусе дара")
		return
	r.favor=0
	sound.play("bell")
	match r.spirit:
		"horse":
			gallop=8
			delay=0
			r.st=120 if has("buystamina") else 100
		"life":r.hp=min(r.maxhp,r.hp+50)
		"hound":r.ward=ward_limit()
		"bear":
			for e in foes.duplicate():
				if player.position.distance_to(e.position)<6 and visible_to(e.position):e.hit(65,true)

func _notification(what):
	if what==NOTIFICATION_APPLICATION_FOCUS_OUT and mode=="play" and not qa:pause()

func _input(ev):
	if mode=="play":
		if ev is InputEventMouseMotion:
			player.rotate_y(-ev.relative.x*settings.sens)
			cam.rotation.x=clampf(cam.rotation.x-ev.relative.y*settings.sens,-1.38,1.38)
		if ev is InputEventMouseButton and ev.pressed:
			if ev.button_index==MOUSE_BUTTON_LEFT:attack()
			if ev.button_index==MOUSE_BUTTON_RIGHT and cooldown<=0 and r.st>=8:
				guard=.33
				cooldown=.57
				r.st-=8
				breath=.55
	if not ev is InputEventKey or not ev.pressed or ev.echo:return
	var k=ev.physical_keycode
	if k==KEY_F11:
		get_window().mode=Window.MODE_WINDOWED if get_window().mode==Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN
		return
	if mode!="play":
		if k==KEY_ESCAPE and mode in ["options","controls","credits"]:quick[0].call()
		elif k==KEY_ESCAPE and mode=="confirm":menu()
		elif mode=="reading" and k in [KEY_ESCAPE,KEY_ENTER,KEY_SPACE]:journal()
		elif mode=="reading" and k==KEY_J:resume()
		elif mode=="journal" and k==KEY_RIGHT:journal((journal_section+1)%SECTIONS.size())
		elif mode=="journal" and k==KEY_LEFT:journal(posmod(journal_section-1,SECTIONS.size()))
		elif mode=="text" and k in [KEY_ENTER,KEY_SPACE,KEY_ESCAPE]:quick[0].call()
		elif mode=="choice" and k in [KEY_1,KEY_2]:quick[k-KEY_1].call()
		elif (mode=="map" and k==KEY_TAB) or (mode=="journal" and k==KEY_J) or (k==KEY_ESCAPE and mode in ["pause","journal","choice","map","altar"]):resume()
		else:return
		get_viewport().set_input_as_handled()
		return
	match k:
		KEY_ESCAPE:pause()
		KEY_M:change(not settings.minimap,"minimap")
		KEY_TAB:hud.map()
		KEY_J:journal()
		KEY_E:use()
		KEY_R:resonate()
		KEY_G:gift()
		KEY_F:
			if r.meds>0 and r.hp<r.maxhp:
				r.meds-=1
				r.hp=min(r.maxhp,r.hp+(60 if has("relic_salt") else 45))
				sound.play("key")
		KEY_SPACE:
			if delay<=0 and r.st>=20:
				dodge=.24
				delay=.7
				breath=.55
				dash=player.basis*Vector3(input_dir.x,0,input_dir.y) if input_dir.length()>0 else -player.basis.z
				r.st-=20
		KEY_Q:
			if lure<=0:
				lure=4
				var target=player.position
				for i in range(1,13):
					var pt=player.position-player.basis.z*i
					if not visible_to(pt):break
					target=pt
				for e in foes:
					if target.distance_to(e.position)<11:e.hear(target)
				sound.play("key")
		KEY_1,KEY_2,KEY_3,KEY_4,KEY_5:
			if (k-KEY_1 in r.owned or float(k-KEY_1) in r.owned) and pending<=0:equip(k-KEY_1)
	get_viewport().set_input_as_handled()

func summon():
	var pos=loc(zone.bossStart) if id==4 else loc(zone.content.spawn)
	if id!=4:
		for c in zone.floorCells:
			var p=Vector3(c.x*3+1.5,0,c.y*3+1.5)
			if grid.is_point_solid(cell(p)):continue
			if p.distance_to(player.position)<10 or p.distance_to(player.position)>14:continue
			var path=path_to(player.position,p)
			if path.size()>=4 and path.size()<9:
				pos=p
				break
	spawn("chimera","beast"+str(id),pos,id)
	sound.play("bell")
	boss_timer=-1

# Only smooth the translation between physics ticks. Mouse look remains
# immediate, and combat always uses the current physics position.
var camera_step := Vector3.ZERO
var eye_height := 1.62
var bob_step := 0.0

func _process(_dt):
	if mode!="play" or get_tree().paused:return
	var remaining=1.0-Engine.get_physics_interpolation_fraction()
	cam.position=Vector3.UP*eye_height-player.basis.inverse()*camera_step*remaining
	cam.position.y-=bob_step*remaining

func _physics_process(dt):
	if mode!="play" or get_tree().paused:return
	r.time+=dt
	chapter_time+=dt
	sound.tick(self,dt)
	for key in ["echo","cooldown","guard","riposte","vulnerable","dodge","answer_time","delay","gallop","breath","drown","ttl","lure","contact"]:
		if get(key)>0:set(key,maxf(0,get(key)-dt))
	flash=maxf(0,flash-dt*3)
	if not qa:
		input_dir=Vector2(int(Input.is_physical_key_pressed(KEY_D))-int(Input.is_physical_key_pressed(KEY_A)),int(Input.is_physical_key_pressed(KEY_S))-int(Input.is_physical_key_pressed(KEY_W))).normalized()
	var sprint=((not qa and Input.is_physical_key_pressed(KEY_SHIFT)) or gallop>0) and input_dir.length()>0 and r.st>0
	if sprint and gallop<=0:
		r.st=maxf(0,r.st-14*dt)
		breath=.6
	elif breath<=0:r.st=minf(120 if has("buystamina") else 100,r.st+22*dt)
	var speed=8.05 if gallop>0 else (6.1 if sprint else 3.95)
	var move=player.basis*Vector3(input_dir.x,0,input_dir.y)*speed
	if dodge>0:move=dash*13
	player.collision_mask=Relic.PROP_LAYER | (1 if dodge>0 else 3)
	move.y=-2
	player.velocity=move
	player.move_and_slide()
	var dist=player.get_position_delta().length()
	var last=step_phase
	step_phase+=dist*2.15
	if int(step_phase/PI)>int(last/PI):
		sound.play("step")
		if sprint:
			for e in foes:
				if player.position.distance_to(e.position)<8:e.hear(player.position)
	var bob=sin(step_phase)*minf(.022,dist*.32) if settings.bob else 0
	camera_step=player.get_position_delta()
	bob_step=1.62+bob-eye_height
	eye_height=1.62+bob
	cam.position=Vector3.UP*eye_height
	nearby()
	if nearest and nearest.what=="barrier" and nearest.type=="chain" and r.weapon==0 and (holding if qa else Input.is_physical_key_pressed(KEY_E)):
		chain+=dt
		if chain>=1.2:
			unlock(nearest)
			chain=0
	else:chain=0
	if swing>0:swing=maxf(0,swing-dt/data.weapons[int(r.weapon)].cooldown)
	pose(bob)
	if pending>0:
		pending-=dt
		if pending<=0:strike()
	if mode!="play":return
	advance_shots(dt)
	if id in [1,2,3,4] and boss_timer>0 and not has("beast"+str(id)):
		boss_timer-=dt
		if boss_timer<=0:summon()
	if id==9:
		var level=-1.64+(1-cos(chapter_time*TAU/32))*1.34-(.45 if has("brace") else 0.)
		world.set_tide(level if not done(9) else -1.64)
		var c=cell(player.position)
		if not done(9) and level>.48 and zone.floorY[int(c.y*zone.w+c.x)]<=1 and drown<=0:
			hurt(8,null,false)
			drown=2
			hint("Прилив! Ищи башню.")
	hud.update_view()

func capture(tag):
	if not "--shots" in OS.get_cmdline_user_args():return
	var was_paused=get_tree().paused
	get_tree().paused=true
	if mode=="play":hud.update_view()
	for i in 5:await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_jpg("/tmp/hbd-"+str(tag)+".jpg")
	get_tree().paused=was_paused

func run_test():
	if "--regression" in OS.get_cmdline_user_args():
		await preload("res://regression.gd").new().run(self)
		return
	if "--walk" in OS.get_cmdline_user_args():
		await preload("res://walk.gd").new().run(self)
	else:
		await preload("res://checks.gd").new().run(self)
