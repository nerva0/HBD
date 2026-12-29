extends CanvasLayer

const DISPLAY=preload("res://assets/fonts/RuslanDisplay-Regular.ttf")
const GOLD=Color("eac994")
var ink:ColorRect
var brush:StyleBoxTexture
const INK=Color("07141cf5")
const ICE=Color("cdb89a")
const WHITE=Color("f7ead5")
var g
var home:Control
var panel:VBoxContainer
var title:Label
var body:Label
var stats:Label
var prompt:Label
var info:Label
var status:Label
var bossbar:Label
var red:ColorRect
var play:Control
var hp:ProgressBar
var energy:ProgressBar
var scroll:ScrollContainer
var backdrop:TextureRect
var dark:ColorRect
var face=SystemFont.new()
var ui=SystemFont.new()
var location:Label
var route:Label
var glass:PanelContainer
var chart:Control
var notice:Label
var impact:Label
var compass:Label
var mini=preload("res://minimap.gd").new()
var hover=null

func full(node,parent):
	parent.add_child(node)
	node.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	node.mouse_filter=Control.MOUSE_FILTER_IGNORE
	return node

func label(parent,text,size=20,color=WHITE):
	var l=Label.new()
	l.text=text
	l.add_theme_font_override("font",ui)
	l.add_theme_font_size_override("font_size",size)
	l.add_theme_color_override("font_color",color)
	l.add_theme_constant_override("outline_size",3)
	l.add_theme_color_override("font_outline_color",Color("03080dc0"))
	parent.add_child(l)
	return l

func box(color):
	var s=StyleBoxFlat.new()
	s.bg_color=color
	s.set_corner_radius_all(4)
	s.content_margin_left=18
	s.content_margin_right=18
	s.content_margin_top=12
	s.content_margin_bottom=12
	return s

func at(o,rect):
	o.position=rect.position
	o.size=rect.size
	return o

func meter(parent,color):
	var b=ProgressBar.new()
	parent.add_child(b)
	b.show_percentage=false
	b.add_theme_stylebox_override("background",box(Color("020708db")))
	b.add_theme_stylebox_override("fill",box(color))
	b.custom_minimum_size.y=9
	for id in ["fill","background"]:
		var st=b.get_theme_stylebox(id)
		st.set_corner_radius_all(4)
		for edge in 4:st.set_content_margin(edge,0)
	b.size.y=9
	return b

func painted_stripe():
	var im=Image.create(320,48,false,Image.FORMAT_RGBA8)
	var rng=RandomNumberGenerator.new()
	rng.seed=451
	for y in 48:
		var margin=rng.randi_range(0,7)
		for x in range(margin,320-margin):
			var rim=minf(y,47-y)
			var color=Color("9e3629")*rng.randf_range(.85,1.12)
			color.a=clampf((rim-rng.randf_range(.2,2.1))*.68,0.,1.)
			im.set_pixel(x,y,color)
	var style=StyleBoxTexture.new()
	style.texture=ImageTexture.create_from_image(im)
	style.content_margin_top=8
	style.content_margin_bottom=8
	return style

func setup(owner_game):
	g=owner_game
	brush=painted_stripe()
	face.font_names=PackedStringArray(["Palatino","Palatino Linotype","Georgia","DejaVu Serif"])
	ui.font_names=PackedStringArray(["Georgia","Palatino Linotype","DejaVu Serif"])
	ui.font_weight=500
	play=full(Control.new(),self)
	play.hide()
	red=full(ColorRect.new(),play)
	red.color=Color(1,0,0,0)
	glass=PanelContainer.new()
	var frame=box(Color("161311df"))
	frame.set_corner_radius_all(5)
	frame.set_border_width_all(1)
	frame.border_color=Color("dfbb764f")
	glass.add_theme_stylebox_override("panel",frame)
	play.add_child(glass)
	glass.position=Vector2(24,24)
	glass.custom_minimum_size.x=354
	glass.mouse_filter=Control.MOUSE_FILTER_IGNORE
	var stack=VBoxContainer.new()
	glass.add_child(stack)
	stack.add_theme_constant_override("separation",8)
	location=label(stack,"",22,GOLD)
	location.add_theme_font_override("font",DISPLAY)
	stats=label(stack,"",17)
	hp=meter(stack,Color("e96152"))
	energy=meter(stack,Color("72dbcd"))
	info=label(stack,"",17)
	route=label(stack,"",15,ICE)
	for line in [location,stats,info,route]:
		line.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	glass.minimum_size_changed.connect(glass.reset_size)
	status=at(label(play,"",18,GOLD),Rect2(946,777,450,98))
	status.add_theme_constant_override("outline_size",6)
	status.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
	prompt=at(label(play,"",22,GOLD),Rect2(225,652,990,78))
	prompt.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	notice=at(label(play,"",21,ICE),Rect2(405,146,630,78))
	notice.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	notice.add_theme_constant_override("outline_size",6)
	notice.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	bossbar=at(label(play,"",20,GOLD),Rect2(345,41,750,92))
	bossbar.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	impact=at(label(play,"",18,GOLD),Rect2(570,478,300,42))
	impact.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	compass=at(label(play,"",17,ICE),Rect2(1020,40,375,80))
	compass.add_theme_constant_override("outline_size",6)
	compass.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
	var crop=Control.new()
	play.add_child(crop)
	crop.mouse_filter=Control.MOUSE_FILTER_IGNORE
	crop.clip_contents=true
	crop.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	crop.size=Vector2.ONE*mini.SIDE
	crop.position=Vector2(play.size.x-mini.SIDE-32,26)
	crop.add_child(mini)
	mini.setup(g)
	var cross=label(play,"◇",18)
	cross.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	home=full(Control.new(),self)
	backdrop=full(TextureRect.new(),home)
	backdrop.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	backdrop.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_COVERED
	dark=full(ColorRect.new(),home)
	ink=ColorRect.new()
	home.add_child(ink)
	ink.mouse_filter=Control.MOUSE_FILTER_IGNORE
	ink.material=ShaderMaterial.new()
	ink.material.shader=preload("res://menu_ink.gdshader")
	scroll=ScrollContainer.new()
	home.add_child(scroll)
	scroll.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
	panel=VBoxContainer.new()
	scroll.add_child(panel)
	panel.add_theme_constant_override("separation",13)

	play.resized.connect(layout_hud)
	home.resized.connect(layout_page)
	layout_hud()

func fit_glass():
	# Grow for a long name or resource count. Wrap before reaching the central HUD.
	var width=354.
	for line in [location,stats]:
		var font=line.get_theme_font("font")
		var points=line.get_theme_font_size("font_size")
		width=maxf(width,ceilf(font.get_string_size(line.text,HORIZONTAL_ALIGNMENT_LEFT,-1,points).x)+46)
	glass.custom_minimum_size.x=minf(width,play.size.x*.29)
	glass.reset_size()

func layout_hud():
	var center=play.size*.5
	fit_glass()
	status.position=play.size-Vector2(494,123)
	compass.position=Vector2(play.size.x-407,228 if mini.visible else 40)
	prompt.position=Vector2(center.x-495,play.size.y-248)
	notice.position.x=center.x-315
	bossbar.position.x=center.x-375
	impact.position=center+Vector2(-150,28)

func layout_page():
	if g.mode=="menu":
		ink.size=Vector2(510,home.size.y)
		scroll.position=Vector2(43,(home.size.y-780)*.5)
		return
	scroll.position.x=105 if backdrop.visible else (home.size.x-panel.custom_minimum_size.x)*.5
	scroll.position.y=(home.size.y-900)*.5+(145 if g.mode=="menu" else 66)

func page(mode,headline,description="",art="",wide=false):
	g.mode=mode
	get_tree().paused=true
	Input.mouse_mode=Input.MOUSE_MODE_VISIBLE
	play.hide()
	home.show()
	for n in panel.get_children():
		panel.remove_child(n)
		n.queue_free()
	ink.visible=mode=="menu"
	backdrop.visible=art!=""
	if art!="":backdrop.texture=load("res://assets/img/"+art)
	dark.color=Color("02090d22") if mode=="menu" else Color("0e0b0ae6")
	var w=1120 if wide else (332 if mode=="menu" else 790)
	var compact=mode in ["controls","altar","journal","reading"]
	if compact:dark.color=Color("0e0b0aed")
	panel.add_theme_constant_override("separation",9 if compact else 13)
	scroll.size=Vector2(w+24,788 if compact or mode=="menu" else 746)
	scroll.scroll_vertical=0
	panel.custom_minimum_size.x=w
	layout_page()
	if mode=="menu":
		label(panel,"✦     В А Л Ь Д Х Е Й М     ✦",16,GOLD).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
		title=label(panel,headline,84,WHITE)
		title.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
		title.add_theme_font_override("font",DISPLAY)
		body=label(panel,description,30,GOLD)
		body.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
		body.add_theme_font_override("font",DISPLAY)
		menu_gap(35)
		return
	label(panel,"В А Л Ь Д Х Е Й М     /     H B D    I V",15,ICE)
	title=label(panel,headline,37 if headline.length()<30 else 31,WHITE)
	title.add_theme_font_override("font",DISPLAY)
	title.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	body=label(panel,description,23,WHITE)
	body.add_theme_font_override("font",face)
	body.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	body.add_theme_constant_override("line_spacing",5)
	body.visible=not compact or not description.is_empty()
	panel.add_child(HSeparator.new())

func menu_gap(height):
	var gap=Control.new()
	gap.custom_minimum_size.y=height
	panel.add_child(gap)

func menu_entry(text,callback):
	var b=Button.new()
	b.text=text
	b.add_theme_font_override("font",ui)
	b.add_theme_font_size_override("font_size",25)
	b.add_theme_color_override("font_color",Color("d6cbb9"))
	for state in ["hover","focus","pressed"]:
		b.add_theme_color_override("font_"+state+"_color",WHITE)
		b.add_theme_stylebox_override(state,brush)
	b.add_theme_stylebox_override("normal",StyleBoxEmpty.new())
	b.custom_minimum_size.y=54
	b.pressed.connect(callback)
	b.mouse_entered.connect(b.grab_focus)
	panel.add_child(b)
	if panel.find_children("*","Button",false,false).size()==1:b.grab_focus()
	return b

func option(text,callback,parent=null):
	var b=Button.new()
	b.text=text
	b.add_theme_font_override("font",ui)
	b.alignment=HORIZONTAL_ALIGNMENT_LEFT
	b.add_theme_font_size_override("font_size",20)
	b.add_theme_color_override("font_color",WHITE)
	b.add_theme_color_override("font_hover_color",GOLD)
	var normal=box(Color("211c18eb"))
	normal.set_border_width_all(1)
	normal.border_color=Color("cba36575")
	b.add_theme_stylebox_override("normal",normal)
	b.add_theme_stylebox_override("hover",box(Color("883224ef")))
	b.add_theme_stylebox_override("pressed",box(Color("735536")))
	var focus=box(Color.TRANSPARENT)
	focus.set_border_width_all(2)
	focus.border_color=GOLD
	b.add_theme_stylebox_override("focus",focus)
	b.pressed.connect(callback)
	b.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	(parent if parent else panel).add_child(b)
	return b

func row(parent,gap=12):
	var line=HBoxContainer.new()
	line.add_theme_constant_override("separation",gap)
	parent.add_child(line)
	return line

func column(parent,heading):
	var stack=VBoxContainer.new()
	stack.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	stack.add_theme_constant_override("separation",8)
	parent.add_child(stack)
	label(stack,heading,18,ICE)
	return stack

func tab(parent,caption,callback,selected=false):
	var b=option(caption,callback,parent)
	b.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	b.alignment=HORIZONTAL_ALIGNMENT_CENTER
	b.add_theme_font_size_override("font_size",18)
	if selected:
		b.add_theme_stylebox_override("normal",box(Color("832f25")))
		b.add_theme_color_override("font_color",GOLD)
	return b

func offer(parent,caption,description,badge,callback,selected=false,locked=false,height=70):
	var b=option("",callback,parent)
	b.accessibility_name=caption+"  "+description+"  "+badge
	b.disabled=locked
	b.add_theme_stylebox_override("disabled",box(Color("271e18d0")))
	if selected:b.add_theme_stylebox_override("normal",box(Color("832f25")))
	var details=VBoxContainer.new()
	b.add_child(details)
	details.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT,Control.PRESET_MODE_MINSIZE,10)
	details.add_theme_constant_override("separation",3)
	var header=row(details)
	var name_label=label(header,caption,19,WHITE)
	name_label.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	label(header,badge,17,ICE if locked or selected else GOLD)
	var desc=label(details,description,16,Color("ddcdbb"))
	desc.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	for child in [details,header,name_label,header.get_child(1),desc]:
		child.mouse_filter=Control.MOUSE_FILTER_IGNORE
	b.custom_minimum_size.y=height
	if locked:b.modulate=Color("c5d0d5")
	return b

func key_group(heading,bindings):
	var group=VBoxContainer.new()
	panel.add_child(group)
	group.add_theme_constant_override("separation",3)
	var head=row(group)
	label(head,heading,18,GOLD)
	var rule=HSeparator.new()
	rule.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	head.add_child(rule)
	for binding in bindings:
		var line=row(group,22)
		var key=label(line,binding[0],18,ICE)
		key.custom_minimum_size.x=136
		key.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
		var keycap=box(Color("493025e6"))
		keycap.set_content_margin_all(0)
		keycap.set_corner_radius_all(6)
		key.add_theme_stylebox_override("normal",keycap)
		label(line,binding[1],18)

func map():
	hover=null
	page("map",g.zone.name,g.goal(), "", true)
	chart=Control.new()
	chart.custom_minimum_size=Vector2(1110,484)
	panel.add_child(chart)
	chart.draw.connect(draw_map)
	chart.gui_input.connect(mark)
	option("Вернуться    [Tab]",g.resume)

func map_scale():
	return min(720./g.zone.w,460./g.zone.h)

func mark(ev):
	if not (ev is InputEventMouseMotion or ev is InputEventMouseButton):return
	var dist=14.
	hover=null
	for it in g.objects+g.exploration.locks:
		if it.node.spent or it.what=="throne" or not g.exploration.mapped(it):continue
		var d=ev.position.distance_to(Vector2(5,6)+Vector2(it.x,it.z)*map_scale()/3)
		if d<dist:
			dist=d
			hover=it
	chart.queue_redraw()
	if not ev is InputEventMouseButton or not ev.pressed:return
	if ev.button_index==MOUSE_BUTTON_RIGHT:
		g.trail.clear()
		return
	if ev.button_index!=MOUSE_BUTTON_LEFT:return
	var t=(ev.position-Vector2(5,6))/map_scale()*3
	if hover:t=Vector2(hover.x,hover.z)
	if t.x<0 or t.y<0 or t.x>=g.zone.w*3 or t.y>=g.zone.h*3:return
	var dest=Vector3(t.x,0,t.y)
	var path=g.path_to(g.player.position,dest)
	if hover and hover.what=="barrier" and path.is_empty():
		for side in [Vector3.LEFT,Vector3.RIGHT,Vector3.FORWARD,Vector3.BACK]:
			var candidate=g.path_to(g.player.position,dest+side*3)
			if candidate.size()>0 and (path.is_empty() or candidate.size()<path.size()):path=candidate
	if path.is_empty():
		body.text="Проход закрыт или точка вне маршрута"
	else:
		g.trail=path
		body.text=g.goal()

func draw_map():
	var z=g.zone
	var s=map_scale()
	var off=Vector2(5,6)
	for c in z.floorCells:
		if g.exploration.hidden.has(Vector2i(c.x,c.y)):continue
		chart.draw_rect(Rect2(off+Vector2(c.x,c.y)*s,Vector2.ONE*(s+.5)),Color("335461"))
	for it in g.objects+g.exploration.locks:
		if not it.node.spent and g.exploration.mapped(it):
			var p=off+Vector2(it.x,it.z)*s/3
			var tint=GOLD
			if it.what=="exit":tint=Color.CYAN if it.dir=="forward" else Color("83a4cb")
			elif it.what=="altar":tint=Color("69efac")
			elif it.what=="resonator":tint=Color("775f47") if g.has(it.key) and not g.is_pledge(it) else Color.WHITE
			elif it.what in ["barrier","partition"]:tint=Color("ff785a")
			chart.draw_circle(p,6 if it==hover else 4,tint)
	for pt in g.trail:chart.draw_circle(off+Vector2(pt.x,pt.z)*s/3,2,GOLD)
	var v=off+Vector2(g.player.position.x,g.player.position.z)*s/3
	chart.draw_circle(v,6,Color.WHITE)
	chart.draw_line(v,v+Vector2.UP.rotated(-g.player.rotation.y)*19,Color.WHITE,3)
	if hover:chart.draw_string(ui,Vector2(5,480),g.item_label(hover),0,720,17,WHITE)
	else:chart.draw_string(ui,Vector2(5,480),"Наведи курсор на метку, чтобы узнать название",0,720,16,ICE)
	var i=0
	for id in g.data.route:
		chart.draw_string(ui,Vector2(749,26+i*30),"%02d   %s"%[i+1,g.data.zones[int(id)].name],0,-1,16,GOLD if int(id)==g.id else ICE)
		i+=1
	for tag in g.exploration.NAMES:
		if g.has("key_"+tag) and not g.has("relic_"+tag):
			chart.draw_string(ui,Vector2(749,26+i*30),"◇ "+g.exploration.NAMES[tag],0,350,16,GOLD)
			i+=1
	chart.draw_string(ui,Vector2(749,422),"ЛКМ   проложить маршрут",0,-1,17,WHITE)
	chart.draw_string(ui,Vector2(749,452),"ПКМ   убрать",0,-1,17,WHITE)

func update_view():
	var r=g.r
	var previous_stats=stats.text
	var previous_location=location.text
	stats.text="%d / %d   ·   %s   ·   %d апт."%[r.hp,r.maxhp,soul_count(r.souls),r.meds]
	hp.max_value=r.maxhp
	hp.value=r.hp
	energy.max_value=120 if g.has("buystamina") else 100
	energy.value=r.st
	impact.text=g.target_hp if g.contact>0 else ""
	impact.modulate.a=minf(g.contact*5,1)
	compass.text="Оберег   × %d"%r.ward if r.ward>0 else ""
	if g.riposte>0:compass.text+="   Контрудар"
	if g.id==9 and not g.done(9):
		var phase=fmod(g.chapter_time,32.)
		compass.text+="\n"+("Прилив  ↑" if phase<16 else "Отлив  ↓")
		if g.zone.floorY[int(g.cell(g.player.position).y*g.zone.w+g.cell(g.player.position).x)]>1:compass.text+="   ·   Сухо"
	red.color.a=g.flash*.36
	prompt.text=g.action_text
	notice.text=g.message if g.ttl>0 else ""
	location.text="%02d   ·   %s"%[g.data.route.find(float(g.id))+1,g.zone.name]
	if previous_location!=location.text or previous_stats!=stats.text:fit_glass()
	info.text="Цель · "+g.goal()
	route.text=g.route_text()
	var spirit=g.data.spirits.get(r.spirit,{}).get("skill","")
	var echo=("Отзвук [R]  "+("готов" if g.echo<=0 else str(ceili(g.echo)))) if g.done(5) else ""
	status.text=("%s   %d%%  [G]"%[spirit,r.favor] if spirit!="" else "")+"\n"+echo+"\n"+g.weapon_name()+"   ·   Tab   Карта   ·   M   Мини-карта"
	var caption=""
	for e in g.foes:
		if not is_instance_valid(e):continue
		if e.kind in ["warden","chimera"]:
			caption=("%s    %d / %d"%[e.boss_title(),max(0,e.hp),e.max_hp])
			if e.shock>0:caption+="\nУдар по кругу   ·   прерви Отзвуком"
			elif e.windup>0:caption+="\nЗамах   ·   рывок [Пробел]"

	bossbar.text=caption

func soul_count(amount: int) -> String:
	var last = amount % 10
	var ending = "душ"
	if amount % 100 not in [11, 12, 13, 14]:
		if last == 1:
			ending = "душа"
		elif last in [2, 3, 4]:
			ending = "души"
	return "%d %s" % [amount, ending]
