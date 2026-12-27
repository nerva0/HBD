extends Node
const HUD=preload("res://hud.gd")
const Foe=preload("res://foe.gd")
const Relic=preload("res://relics.gd")
const SAVE="user://campaign-v4.json"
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
var settings={"volume":.52,"sens":.0024,"fov":76,"scale":.88,"bob":true}
var qa=false
var input_dir=Vector2.ZERO
var weapon_asset=preload("res://assets/models/weapons.glb")
var sound

func _ready():
	process_mode=Node.PROCESS_MODE_ALWAYS
	qa="--qa" in OS.get_cmdline_user_args()
	data=JSON.parse_string(FileAccess.get_file_as_string("res://data.json"))
	if FileAccess.file_exists(OPTIONS):
		var s=JSON.parse_string(FileAccess.get_file_as_string(OPTIONS))
		if s is Dictionary:settings.merge(s,true)
	add_child(hud)
	hud.setup(self)
	sound=load("res://sfx.gd").new()
	add_child(sound)
	apply_settings()
	menu()
	if qa:call_deferred("run_test")

func apply_settings():
	get_viewport().scaling_3d_scale=settings.scale
	AudioServer.set_bus_volume_db(0,linear_to_db(settings.volume))
	if is_instance_valid(cam):cam.fov=settings.fov

func menu():
	hud.page("menu","HBD IV","Город под водой","tide.png")
	if FileAccess.file_exists(SAVE):hud.option("Продолжить",restore)
	hud.option("Новая игра",confirm_new)
	hud.option("Настройки",options.bind(true))
	hud.option("Управление",controls.bind(true))
	hud.option("Выход",get_tree().quit)
	hud.label(hud.panel,"0.8.0   /   ALPHA  1       ·       GODOT   4.8",14,HUD.ICE)

func confirm_new():
	if FileAccess.file_exists(SAVE):
		hud.page("confirm","Начать заново?","Текущий контрольный пункт будет заменён.")
		hud.option("Начать",new_game)
		hud.option("Назад",menu)
	else:new_game()

func new_game():
	r={"flags":[],"notes":[],"owned":[],"weapon":-1,"hp":100.,"maxhp":100.,"st":100.,"meds":1,"ammo":0,"souls":0,"favor":100,"spirit":"","ward":0,"statues":0,"time":0.,"deaths":0}
	enter(0)
	story("Пробуждение","\n\n".join(data.scenes.awake.lines),"tide.png")

func checkpoint():
	if qa:return
	r.place=[id,player.position.x,player.position.z,player.rotation.y]
	var f=FileAccess.open(SAVE+".tmp",FileAccess.WRITE)
	if not f:
		hint("Запись недоступна")
		return
	f.store_string(JSON.stringify(r))
	f.close()
	if DirAccess.rename_absolute(SAVE+".tmp",SAVE)!=OK:hint("Не удалось обновить сохранение")

func restore():
	var saved=JSON.parse_string(FileAccess.get_file_as_string(SAVE))
	if not saved is Dictionary or not saved.has("place"):
		story("Сохранение недоступно","Файл не читается.","",menu)
		return
	r=saved
	enter(int(r.place[0]),false,true)

func pause():
	hud.page("pause","Привал",zone.name+"    ·    "+goal())
	hud.option("Продолжить",resume)
	hud.option("Настройки",options.bind(false))
	hud.option("Управление",controls.bind(false))
	hud.option("В меню   ·   последний контрольный пункт",menu)

func controls(start):
	hud.page("controls","Управление","WASD    движение      Shift    бег      Пробел    рывок\nМышь    обзор      ЛКМ    удар      ПКМ    парирование\n1–5    оружие      F    аптечка      Q    приманка\nE    взаимодействие      R    Отзвук      G    дар духа\nTab    карта и маршрут      J    журнал      Esc    пауза\nF11    полный экран\n\nСохранение у алтаря, при переходах и важных находках.\n\nСюжет — Иван Игуменов   ·   Идея — Санечка\nРуководитель проекта — Кирилл   ·   HBD Development")
	hud.option("Назад",menu if start else pause)

func options(start):
	hud.page("options","Настройки","")
	for a in [["volume","Громкость",0.,1.,.05],["sens","Чувствительность мыши",.0005,.007,.0001],["fov","Угол обзора",60,100,1],["scale","Масштаб рендера",.5,1.,.05]]:
		hud.label(hud.panel,a[1])
		var slider=HSlider.new()
		slider.min_value=a[2]
		slider.max_value=a[3]
		slider.step=a[4]
		slider.value=settings[a[0]]
		slider.value_changed.connect(change.bind(a[0]))
		hud.panel.add_child(slider)
	hud.option("Качание камеры   ·   "+("да" if settings.bob else "нет"),toggle_bob.bind(start))
	hud.option("Назад",menu if start else pause)

func toggle_bob(start):
	change(not settings.bob,"bob")
	options(start)

func change(v,key):
	settings[key]=v
	apply_settings()
	var f=FileAccess.open(OPTIONS,FileAccess.WRITE)
	if f:f.store_string(JSON.stringify(settings))

func resume():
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

func journal():
	hud.page("journal","Хроника","Найдено %d    ·    память %d / 3    ·    основные %d / 8"%[r.notes.size(),count_notes("mem"),count_notes("m",true)])
	hud.option("Вернуться    [J]",resume)
	for key in r.notes:
		var n=data.notes[key]
		hud.option(n.title,story.bind(n.title,n.text,"",journal))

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

func path_to(a,b):
	var path=PackedVector3Array()
	if not grid.is_in_boundsv(cell(a)) or not grid.is_in_boundsv(cell(b)):return path
	for pt in grid.get_id_path(cell(a),cell(b)):
		if pt!=cell(a):path.append(Vector3(pt.x*3+1.5,0,pt.y*3+1.5))
	if not grid.is_point_solid(cell(b)):path.append(b)
	return path

func enter(n,back=false,restoring=false):
	if is_instance_valid(world):
		remove_child(world)
		world.queue_free()
	id=int(n)
	zone=data.zones[id]
	foes.clear()
	objects.clear()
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
	boss_timer=3 if id==4 else 16
	world=load("res://world.gd").new()
	world.process_mode=Node.PROCESS_MODE_PAUSABLE
	add_child(world)
	world.build(zone)
	grid.region=Rect2i(0,0,int(zone.w),int(zone.h))
	grid.diagonal_mode=AStarGrid2D.DIAGONAL_MODE_NEVER
	grid.update()
	for y in int(zone.h):
		for x in int(zone.w):grid.set_point_solid(Vector2i(x,y),zone.grid[int(y*zone.w+x)]==0)
	player=CharacterBody3D.new()
	player.collision_layer=4
	player.collision_mask=1
	world.add_child(player)
	var col=CollisionShape3D.new()
	col.shape=CapsuleShape3D.new()
	col.shape.radius=.39
	col.shape.height=1.8
	col.position.y=.9
	player.add_child(col)
	cam=Camera3D.new()
	player.add_child(cam)
	cam.position.y=1.62
	cam.current=true
	cam.fov=settings.fov
	cam.near=.04
	lamp=OmniLight3D.new()
	lamp.light_color=Color("ffdaa4") if id not in [2,8,5] else Color("acd9ff")
	lamp.light_energy=2.1 if has("quiet") else 1.65
	lamp.omni_range=12
	lamp.omni_attenuation=1.4
	cam.add_child(lamp)
	var c=zone.content
	player.position=loc(c.exit if back and c.exit!=null else c.spawn)
	if restoring:
		player.position=Vector3(r.place[1],0,r.place[2])
		player.rotation.y=r.place[3]
	else:
		var target=loc(c.spawn if back else c.exit) if c.exit!=null else loc(c.props[0])
		if id==0 and not back:target=loc(c.pickups[0])
		if target!=player.position:player.look_at(target)
	for k in ["pickups","chests","altars","statues","props","barriers"]:
		for item in c[k]:
			if k=="statues" and id==4:continue
			add_item(item,item.type if k=="props" else k.left(-1))
	for k in ["exit","backExit","cache"]:
		if c[k]!=null:add_item(c[k],"cache" if k=="cache" else "exit")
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
	if has(o.key) and what!="resonator":return
	if what=="barrier":grid.set_point_solid(cell(loc(o)),true)
	o.node=Relic.new()
	world.add_child(o.node)
	o.node.position=loc(o)
	o.node.make(o,self)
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

func goal():
	if id==0:
		if not has("p_file"):return "Возьми напильник в камере"
		if not has("b_cell"):return "У решётки удерживай E"
	if id==3 and not has("b_seal"):return "Открой печать" if has("beast3") else "Прогони Зверя в руинах"
	if id==4:return "Ослабь Зверя до четверти здоровья и подойди к печати"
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
	if o:return "Суд воды   ·   "+o.name
	if has("trial"):return "Суд воды   ·   Отзвук у печати [R]"
	if has("hearing"):
		for e in foes:
			if e.kind=="chimera":return "Зверь   ·   "+("слева" if player.to_local(e.position).x<0 else "справа")
	return "J    Хроника      F    Лечение"

func item_label(o):
	match o.what:
		"exit":return o.label
		"altar":return "Алтарь душ"
		"chest":return "Открыть сундук"
		"barrier":return {"chain":"Перепилить цепь · держи E   %d%%"%int(chain*100/1.2),"cracked":"Разбить молотом [ЛКМ]","seal":"Открыть печать"}[o.type]
		"pickup":
			if o.kind=="weapon":
				for w in data.weapons:
					if w.id==o.ref:return w.name
			return data.notes.get(o.ref,{}).get("title","Забрать души")
		"seal":return "Освобождение [E]   ·   Суд воды [R]" if has("oath5") else "Освобождение у печати"
		"cache":return "Тайник короля"
		"statue":return o.name+" · "+o.attr
		"resonator":
			if is_pledge(o):return "Дать клятву"
			return o.name
	return ""

func is_pledge(o):
	var q=pledge()
	return q and q.zone==id and q.index==o.index and done(id)

func visible_to(pos):
	var from=player.position+Vector3.UP
	var q=PhysicsRayQueryParameters3D.create(from,pos+Vector3.UP,1)
	return player.get_world_3d().direct_space_state.intersect_ray(q).is_empty()

func nearby():
	nearest=null
	action_text=""
	var best=2.78
	for o in objects:
		if not o.node.visible or o.what=="throne":continue
		if o.what=="resonator" and has(o.key) and not is_pledge(o):continue
		var d=player.position.distance_to(loc(o))
		if d<best and (o.what=="barrier" or visible_to(loc(o))):
			best=d
			nearest=o
	if nearest:action_text="[ E ]   "+item_label(nearest)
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
			if o.type!="seal":return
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
			hint("+%d душ"%o.loot.souls)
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
					hint("Горны погасли. Подсказка у меди.")
					checkpoint()
					return
			flag(o.key)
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
				hint("Открыт тайник короля" if r.statues==4 else "Статуя отозвалась   %d/4"%r.statues)
			else:
				r.statues=0
				hint("Сначала сила. Затем жизнь, ярость и верность.")
			return
		"cache":
			if r.statues!=4:
				hint("Вспомни порядок даров четырёх духов")
				return
			r.notes.append_array(["mem_crown","s2"])
			story("Корона",data.notes.mem_crown.text+"\n\n"+data.notes.s2.text)
		"seal":
			if exposed() and count_notes("mem")==3 and count_notes("m",true)==8 and "s1" in r.notes and "s2" in r.notes:finish("free")
			else:hint("Нужны 8 записей, 3 воспоминания, 2 тайны и не более 25% здоровья Зверя")
			return
	flag(o.key)
	o.node.hide()
	checkpoint()

func unlock(o):
	flag(o.key)
	grid.set_point_solid(cell(loc(o)),false)
	o.node.hide()
	o.node.get_child(0).collision_layer=0
	hint("Путь открыт")
	sound.play("key")
	checkpoint()

func choose(o):
	var d=data.city[str(id)]
	var yes=(id==1 and has("cells")) or (id==6 and has("water")) or (id==7 and has("warden_released"))
	hud.page("choice",d.title,d.text[int(yes)])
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
	if key=="brace":r.ward=2
	if key=="wax":r.meds+=1
	enter(dest)
	if key=="trial":
		story("Суд воды","Лина берёт трубку.\n\n— Ты запер нас поодиночке. Дай нам слово вместе.\n\nВернись к западной трубе школы, затем к серебряному горну и восточному колоколу. На каждом узле нажми E. Или иди дальше и реши всё сам.")

func altar():
	hud.page("altar","Алтарь душ","%d душ     /     Дар [G] заряжается за победы и парирование"%r.souls)
	hud.option("Отойти    [Esc]",resume)
	for k in data.spirits:
		var s=data.spirits[k]
		hud.option(("◆ " if r.spirit==k else "◇ ")+s.name+"  ·  "+s.desc,bless.bind(k))
	for a in data.upgrades:
		if not has("buy"+a.id):hud.option("%s   ·   %d душ   /   %s"%[a.name,a.cost,a.desc],buy.bind(a.id,a.cost))
	hud.option("Отдых    ·    15 душ",buy.bind("rest",15))
	hud.option("Оберег    ·    25 душ",buy.bind("ward",25))

func bless(k):
	r.spirit=k
	checkpoint()
	altar()

func buy(k,cost):
	if r.souls<cost or (k=="ward" and r.ward>=2) or (k=="rest" and r.hp==r.maxhp):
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
	var a=data.endings[k]
	var text="\n".join(a.lines)+"\n\n"
	var flags=["cells","brace","warden_released","broadcast"]
	for i in 4:text+=data.epilogues[int(has(flags[i]))][i]+" "
	hud.page("ending",a.title,text,"tide.png" if k=="council" else "ending_"+k+".jpg")
	hud.label(hud.panel,"%d мин    /    %d записей    /    %d смертей"%[r.time/60,r.notes.size(),r.deaths])
	hud.option("В меню",menu)
	if not qa:
		var f=FileAccess.open("user://"+k+".txt",FileAccess.WRITE)
		if f:f.store_string(text)
		DirAccess.remove_absolute(SAVE)
	print("ENDING ",k)
