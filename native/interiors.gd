extends RefCounted

# v2 (8fc15a5) src/data/lore.js. Room and model are specific to IV.
const PLACES := [
	{"id":"lore_dun_scratches", "zone":0, "room":"cells", "kind":"scratches",
	 "title":"Насечки на стене",
	 "text":"Ты видишь десятки царапин. Кто-то считал дни. Кто-то — годы.\n\nПоследние насечки свежие и сделаны не ногтями, а чем-то острым. Под ними выцарапано одно слово: «ПОМНИ»."},
	{"id":"lore_dun_kitchen", "zone":0, "room":"guard", "kind":"hearth",
	 "title":"Остывший очаг",
	 "text":"В котле засохла похлёбка. На полке — три миски и четыре ложки.\n\nОдну ложку унесли в спешке: на полу остался след от каблука, ведущий к лестнице наверх."},
	{"id":"lore_dun_cells", "zone":0, "room":"lockup", "kind":"cells",
	 "title":"Отметки карцера",
	 "text":"Здесь держали не за проступки. На каждой двери — одна и та же отметка: круг, перечёркнутый косой чертой.\n\nТак помечали тех, кого не должны были помнить."},
	{"id":"lore_ga_mural", "zone":3, "room":"preddverie", "kind":"mural",
	 "title":"Роспись трапезной",
	 "text":"На стене — четыре зверя вокруг короны: конь, лошадь, медведь и собака. Под ними надпись: «Пока они с нами — Вальдхейм стоит».\n\nСвежая побелка скрывает только нижний угол росписи, будто кто-то пытался её замазать."},
	{"id":"lore_ga_racks", "zone":2, "room":"armory", "kind":"rack",
	 "title":"Стойка с оружием",
	 "text":"Алебарды, старые щиты, две железные маски. На одной из масок — вмятина от молота.\n\nОружейник явно не любил, когда его работу проверяли силой."},
	{"id":"lore_ga_ledger", "zone":5, "room":"west", "kind":"ledger",
	 "title":"Журнал дежурств",
	 "text":"Последняя запись сделана торопливо: «Смена не вернулась из нижних коридоров. Приказано никого не спускать и не поднимать наверх. Если спросят — мы никого не видели»."},
	{"id":"lore_cr_vitrage", "zone":1, "room":"tomb", "kind":"vitrage",
	 "title":"Витраж часовни",
	 "text":"На стёклах — четыре силуэта, держащие корону. Внизу выбито: «Мёртвые не сторожат живых. Но мы просим их остаться»."},
	{"id":"lore_cr_sarcophagi", "zone":1, "room":"hall", "kind":"sarcophagi",
	 "title":"Надписи саркофагов",
	 "text":"Имён почти нет — только титулы. «Король, что ушёл первым», «Король, что был щедр», «Король, что не умер».\n\nПоследняя крышка пуста."},
	{"id":"lore_cr_embalm", "zone":1, "room":"storage", "kind":"embalm",
	 "title":"Стол бальзамировщика",
	 "text":"Склянки с маслами, крючья, медная воронка. В углу — детская игрушка: деревянный конь.\n\nБальзамировщик брал работу домой и обратно."},
	{"id":"lore_ca_lab", "zone":2, "room":"lab", "kind":"lab",
	 "title":"Рабочий стол алхимика",
	 "text":"Медные трубки, каменные ступки, следы ожогов. На полях записей — один и тот же вопрос: «Сколько нужно, чтобы чужое стало своим?»\n\nОтвета нет."},
	{"id":"lore_ca_library", "zone":2, "room":"tomb2", "kind":"library",
	 "title":"Каталог опытов",
	 "text":"Полки от пола до потолка. Корешки подписаны по датам, но даты идут не по порядку: годы скачут назад и вперёд.\n\nВ самом конце — пустая полка с табличкой «Опыт номер девять»."},
	{"id":"lore_ca_cold", "zone":2, "room":"icehall", "kind":"cold",
	 "title":"Ледник",
	 "text":"Каменные желоба, затянутые льдом. Под ним — тёмные силуэты, укрытые рогожами.\n\nТы не хочешь знать, сколько их и чьи они."},
	{"id":"lore_mi_marks", "zone":6, "room":"hall", "kind":"marks",
	 "title":"Зарубки выработки",
	 "text":"На крепи — зарубки: сколько руды выдали за смену. Рядом с последними цифрами кто-то приписал углём: «Копать глубже приказано сверху. Король платит золотом, штейгер — жизнями»."},
	{"id":"lore_mi_ledger", "zone":6, "room":"store", "kind":"debt",
	 "title":"Долговая книга",
	 "text":"Список имён с суммами, большинство перечёркнуты. На последней странице — долг, которого нет в казне: «Королю — за то, что мы не нашли. Нам — за то, что не остановились»."},
	{"id":"lore_mi_flooded", "zone":5, "room":"basin", "kind":"flooded",
	 "title":"Затонувшие инструменты",
	 "text":"Кирки, лопаты, кожаные рукавицы — всё аккуратно сложено на выступе у воды.\n\nШахтёры ушли, но оставили инструменты сухими, словно собирались вернуться."},
	{"id":"lore_ru_portrait", "zone":3, "room":"chambers", "kind":"portrait",
	 "title":"Портрет короля",
	 "text":"Молодой человек с усталыми глазами и тяжёлой короной. Портрет писали, когда он ещё умел спать.\n\nВнизу подпись: «Вальдхейм превыше всего»."},
	{"id":"lore_ru_maps", "zone":7, "room":"west", "kind":"maps",
	 "title":"Карты Вальдхейма",
	 "text":"На картах — всё королевство: поля, города, границы. Нижние этажи замка закрашены чёрной краской.\n\nНа чёрном пятне, поверх краски, чья-то рука нарисовала дверь."},
	{"id":"lore_ru_feast", "zone":3, "room":"barracks", "kind":"feast",
	 "title":"Остывший пир",
	 "text":"Длинный стол уставлен посудой. Свечи догорели, вино в кубках высохло.\n\nСтулья отодвинуты — все, кроме одного, во главе стола. Его никто не сдвигал."},
	{"id":"lore_ru_spirits", "zone":3, "room":"spirits", "kind":"spirits",
	 "title":"Барельеф четырёх духов",
	 "text":"Четыре фигуры сплетаются в кольцо: Конь, Лошадь, Медведь, Собака. В центре — пустое место.\n\nКамень здесь тёплый, хотя вокруг холодно."},
	{"id":"lore_th_heraldry", "zone":4, "room":"throne", "kind":"heraldry",
	 "title":"Гербы над входом",
	 "text":"Двадцать гербов королей Вальдхейма. Последний щит пуст — только контур.\n\nПод ним подпись свежей краской: «Он ещё не закончил»."},
	{"id":"lore_th_cups", "zone":4, "room":"throne", "kind":"cups",
	 "title":"Чаши у трона",
	 "text":"Позолоченные чаши, полные тёмной воды. В каждой — отражение пламени.\n\nВ одной из них пламя дрожит не так, как остальные."},
]

# Bake once per design. Repeated furnishings share one indexed surface and
# still cull independently. The caller owns transforms, physics and use areas.
static var _models := {}

static func furnish(parent: Node3D, kind: String) -> void:
	if not _models.has(kind):
		_models[kind] = Workshop.new().build(kind)
	var model := MeshInstance3D.new()
	model.name = "Furniture_" + kind
	model.mesh = _models[kind]
	parent.add_child(model)

class Workshop:
	const OAK := "764735"
	const WOOD := "4c3029"
	const CUT := "aa7850"
	const DARK := "211924"
	const IRON := "474355"
	const STEEL := "aba9a4"
	const BRASS := "d89647"
	const GOLD := "ffcf75"
	const ROCK := "625e64"
	const MARBLE := "a79786"
	const RED := "912f40"
	const JADE := "368181"
	const INK := "273245"
	const PAGE := "edd29a"
	var verts := PackedVector3Array()
	var normals := PackedVector3Array()
	var shades := PackedColorArray()
	var indices := PackedInt32Array()
	var cube := BoxMesh.new().surface_get_arrays(0)
	var vessel := {}

	func build(kind: String) -> ArrayMesh:
		match kind:
			"bed", "bench": bed(kind == "bed")
			"library", "shelf", "empty_shelf", "rack": shelves(kind)
			"hearth": hearth()
			"crates": crates()
			"cold", "flooded", "cups", "sarcophagi": plinth(kind)
			"scratches", "cells", "marks", "portrait", "heraldry", "mural", "spirits", "vitrage": panel(kind)
			_: desk(kind)
		var data := []
		data.resize(Mesh.ARRAY_MAX)
		data[Mesh.ARRAY_VERTEX] = verts
		data[Mesh.ARRAY_NORMAL] = normals
		data[Mesh.ARRAY_COLOR] = shades
		data[Mesh.ARRAY_INDEX] = indices
		var mesh := ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, data)
		var finish := StandardMaterial3D.new()
		finish.vertex_color_use_as_albedo = true
		finish.roughness = .68
		mesh.surface_set_material(0, finish)
		return mesh

	func part(shape: Array, tint: String, pos: Vector3, size: Vector3, rotation: Basis) -> void:
		var offset := verts.size()
		var color := Color(tint).srgb_to_linear()
		for p in shape[Mesh.ARRAY_VERTEX]:
			verts.append(pos + rotation * (p * size))
			shades.append(color)
		for n in shape[Mesh.ARRAY_NORMAL]:
			normals.append(rotation * (n / size).normalized())
		for i in shape[Mesh.ARRAY_INDEX]:
			indices.append(offset + i)

	func box(tint: String, x: float,y: float,z: float, w: float,h: float,d: float, roll := 0.0, yaw := 0.0) -> void:
		part(cube, tint, Vector3(x,y,z), Vector3(w,h,d), Basis.from_euler(Vector3(0,yaw,roll)))

	# Octagonal footed bowls, bottles, hardware and carved mouldings.
	func pot(tint: String, x: float,y: float,z: float, radius: float,h: float, flare := 1.0) -> void:
		if not vessel.has(flare):
			var form := CylinderMesh.new()
			form.radial_segments = 8
			form.rings = 0
			form.height = 1
			form.bottom_radius = 1
			form.top_radius = flare
			vessel[flare] = form.surface_get_arrays(0)
		part(vessel[flare], tint, Vector3(x,y+h*.5,z), Vector3(radius,h,radius), Basis.IDENTITY)

	func bottle(x: float, y: float, z: float, tint: String) -> void:
		pot(tint,x,y,z,.082,.14,1.12)
		pot(tint,x,y+.14,z,.092,.063,.43)
		pot(tint,x,y+.203,z,.04,.08)
		pot(BRASS,x,y+.275,z,.05,.024)
		pot(CUT,x,y+.299,z,.031,.035)

	func goblet(x: float, y: float, z: float, r: float) -> void:
		pot(BRASS,x,y,z,r*.77,r*.33,.3)
		pot(GOLD,x,y+r*.3,z,r*.2,r*.75)
		pot(BRASS,x,y+r,z,r*.39,r,2.52)
		pot(GOLD,x,y+r*2,z,r,.018)
		pot(DARK,x,y+r*2+.018,z,r*.89,.006)

	func bed(full: bool) -> void:
		var depth := .94 if full else .42
		for i in [-1,1]:
			for j in [-1,1]:
				box(WOOD,.68*i,.25,depth*.43*j,.11,.5,.11)
			box(OAK,.68*i,.46,0,.13,.2,depth+.08)
		for j in 3:
			box([OAK,CUT,OAK][j],0,.44,depth*(j-1)/3,1.53,.1,depth*.32)
		box(WOOD,0,.19,0,1.43,.1,.09)
		if full:
			box(MARBLE,0,.55,0,1.46,.13,.9)
			box(PAGE,-.52,.66,0,.33,.11,.63,0,.09)
			box(INK,.31,.64,0,.78,.08,.94)
			for i in [-1,1]:
				box(INK,.31,.48,.474*i,.78,.33,.052)
				box(JADE,.31,.39,.501*i,.78,.038,.007)

	func crates() -> void:
		for p in [Vector3(-.38,0,.12),Vector3(.38,0,-.08),Vector3(.28,.65,-.04)]:
			box(OAK,p.x,p.y+.32,p.z,.7,.62,.7)
			for i in [-1,1]:
				box(IRON,p.x+.26*i,p.y+.33,p.z,.07,.64,.73)
				box(CUT,p.x,p.y+.32+.26*i,p.z+.366,.68,.085,.047)
				box(BRASS,p.x+.26*i,p.y+.32,p.z+.374,.033,.033,.021)
			box(WOOD,p.x,p.y+.32,p.z+.365,.068,.64,.036,-.74)

	func shelves(kind: String) -> void:
		box(WOOD,0,1,-.28,1.44,2,.07)
		for i in [-1,1]:
			box(OAK,.68*i,1,0,.11,2,.64)
			box(BRASS,.68*i,1.83,.33,.105,.065,.028)
		box(CUT,0,2,0,1.56,.11,.73)
		box(WOOD,0,2.09,0,1.62,.075,.76)
		box(OAK,0,.11,0,1.5,.22,.71)
		if kind == "rack":
			box(CUT,0,1.25,0,1.38,.13,.2)
			box(WOOD,0,.68,.095,1.38,.095,.35)
			for i in [-1,1]:
				box(CUT,.48*i,1.02,.16,.044,1.6,.04)
				box(STEEL,.48*i,1.69,.16,.23,.17,.044,i*.24)
				box(IRON,.48*i,1.82,.16,.081,.19,.08)
				box(STEEL,.18*i,1.28,.165,.26,.29,.12)
				for s in [-1,1]:
					box(DARK,.18*i+.062*s,1.31,.23,.083,.035,.025,-s*.2)
				shield(.25*i,.69,.27,.39,RED if i==1 else INK)
			return
		for row in 4:
			var y := .22 + row*.43
			box(OAK,0,y-.036,0,1.4,.072,.63)
			if kind == "empty_shelf": continue
			if kind == "library" and row == 2:
				box(BRASS,0,y-.036,.32,.3,.06,.02)
				continue
			if kind=="shelf" and row%2==0:
				for j in 4: bottle(-.42+j*.23,y,.12,[JADE,INK,RED,JADE][j])
				continue
			for j in 10-row:
				var x := -.55+j*.119
				var h := .25+.021*((j*3+row)%6)
				box([RED,WOOD,INK,JADE,OAK][(j+row)%5],x,y+h*.5,.04,.113,h,.34)
				box(BRASS,x,y+h-.067,.212,.08,.019,.012)

	func hearth() -> void:
		box(ROCK,0,.1,0,1.58,.2,1.13)
		box(DARK,0,.79,-.415,1.47,1.32,.19)
		for s in [-1,1]:
			for j in 5: box([ROCK,MARBLE][j%2],.631*s,.312+j*.23,0,.23,.22,.99)
			box(IRON,.38*s,.68,0,.22,.046,.09)
		box(MARBLE,0,1.42,0,1.56,.155,1.05)
		box(ROCK,0,1.73,-.315,1.14,.47,.35)
		for j in [-1,0,1]:
			pot(CUT,.29*j,1.5,.21,.076,.1,1.65)
			pot(DARK,.29*j,1.6,.21,.108,.006)
			box(WOOD,.21*j,.278,.12,.15,.13,.61,0,j*.22)
		for j in 4: box(STEEL,-.26+j*.17,1.51,.406,.037,.019,.18,0,.35)
		pot(IRON,0,.34,0,.215,.21,1.55)
		pot(IRON,0,.55,0,.333,.19,.83)
		pot(STEEL,0,.738,0,.305,.039)
		pot(WOOD,0,.778,0,.271,.006)

	func plinth(kind: String) -> void:
		box(ROCK,0,.09,0,1.58,.18,.99)
		box(ROCK,0,.43,0,1.36,.52,.78)
		for s in [-1,1]:
			box(MARBLE,.61*s,.43,0,.12,.52,.86)
		box(MARBLE,0,.734,0,1.52,.113,.92)
		match kind:
			"cups":
				box(RED,0,.806,0,.52,.026,.94)
				box(RED,0,.54,.477,.52,.55,.024)
				box(GOLD,0,.32,.49,.5,.039,.008)
				for s in [-1,0,1]: goblet(.45*s,.82,.04 if s else -.1,.155 if s else .21)
			"sarcophagi":
				box(ROCK,0,.85,0,1.42,.12,.82)
				box(MARBLE,0,.94,0,1.28,.071,.7)
				box(BRASS,0,.44,.402,.87,.23,.034)
				for j in 17:
					box(WOOD,(j-8)*.047,.445,.425,.014,.059+j%3*.02,.015,sin(j)*.41)
			"cold":
				for s in [-1,1]:
					box(ROCK,0,.87,.411*s,1.5,.18,.091)
					box("74a4b9",0,.825,.17*s,1.43,.071,.335)
					box("446379",.085,.866,.17*s,.89,.059,.21)
					box("446379",-.485,.863,.17*s,.17,.036,.16)
					box("98c5ce",.013,.899,.205*s,1.19,.018,.032,0,s*.14)
				for i in 7: pot("7dc5de",.18*i-.53,.51+i%3*.07,.465,.01,.46-i%3*.07,5)
			"flooded":
				for i in [-1,1]:
					box(CUT,0,.827,.16*i,1.24,.058,.059,0,.12*i)
					box(IRON,-.59*i,.846,.23*i,.089,.092,.41,0,-.17)
					box(OAK,.03*i+.19,.896,.034*i,.23,.074,.154,0,-.31)

	func desk(kind: String) -> void:
		for i in [-1,1]:
			for j in [-1,1]:
				box(WOOD,.61*i,.425,.33*j,.104,.85,.102)
				box(CUT,.61*i,.13,.33*j,.129,.072,.126)
			box(OAK,.61*i,.19,0,.082,.11,.73)
			box(WOOD,0,.727,.33*i,1.34,.174,.086)
		box(OAK,0,.212,0,1.25,.076,.083)
		for i in 5: box(OAK if i%2 else WOOD,0,.852,(i-2)*.191,1.565,.094,.189)
		box(CUT,0,.852,.477,1.56,.065,.016)
		match kind:
			"feast":
				box(RED,0,.914,0,1.28,.026,.91)
				for i in [-1,1]:
					for j in [-1,1]:
						pot(MARBLE,i*.427,.928,j*.272,.118,.043,1.29)
						goblet(.179*i,.928,.279*j,.068)
					pot(BRASS,.087*i,.928,0,.069,.032)
					pot(PAGE,.087*i,.96,0,.042,.076)
					pot(DARK,.087*i,1.036,0,.007,.024)
				box(WOOD,-.76,.73,0,.06,1.46,.48)
				box(RED,-.72,1.18,0,.048,.44,.36)
			"maps":
				box(PAGE,0,.912,0,1.14,.02,.72,0,.055)
				for j in 9:
					box(OAK,j*.1-.42,.925,.093*sin(j),.13,.004,.014,0,-cos(j)*.83)
				box(INK,.19,.929,.1,.24,.006,.173,0,-.24)
				box(GOLD,.189,.934,.094,.052,.007,.092)
				for i in [-1,1]: box(CUT,.6*i,.947,0,.069,.089,.79,0,.055)
			"embalm":
				for j in 4: bottle(-.57+j*.212,.9,-.24,[JADE,RED,INK,JADE][j])
				pot(BRASS,-.44,.9,.16,.025,.135)
				pot(BRASS,-.44,1.035,.16,.03,.13,4)
				for i in [-1,1]: box(CUT,.41+.113*i,.969,.16,.047,.142,.08)
				box(CUT,.41,1.073,.16,.346,.13,.12)
				box(CUT,.29,1.177,.16,.086,.211,.12,.27)
				box(CUT,.198,1.254,.16,.189,.095,.1,.23)
			"lab":
				pot(ROCK,-.45,.9,.069,.092,.16,1.66)
				box(MARBLE,-.409,1.117,.067,.042,.224,.042,-.42)
				bottle(.51,.9,-.125,JADE)
				bottle(-.149,.9,-.125,RED)
				for x in [.51,-.149]: pot(BRASS,x,1.21,-.125,.023,.276)
				box(BRASS,.18,1.493,-.125,.708,.051,.05)
				box(PAGE,.16,.91,.232,.435,.017,.278,0,.12)
			_:
				bottle(.541,.9,-.215,INK)
				box(RED if kind=="debt" else INK,-.08,.928,.07,.812,.054,.531)
				for i in [-1,1]:
					box(PAGE,-.08+i*.19,.977,.07,.37,.056,.495,i*.06)
					for j in 6:
						box(WOOD,-.08+i*.19,1.008,j*.06-.094,.28-j%3*.025,.008,.012,i*.06)
				if kind=="debt":
					for i in 3: pot(GOLD,.44+i*.088,.9,.155,.037,.023+i*.026)

	func shield(x: float, y: float, z: float, r: float, tint: String) -> void:
		box(BRASS,x,y,z-.015,r,.89*r,.074)
		box(BRASS,x,y-.38*r,z,.67*r,.67*r,.042,.785)
		box(tint,x,y,z+.031,.86*r,.76*r,.034)
		box(tint,x,y-.34*r,z+.031,.6*r,.6*r,.034,.785)

	func crown(x: float, y: float, z: float, r: float) -> void:
		box(BRASS,x,y,z-.021,r,.23*r,.097)
		for i in [-1,0,1]:
			box(GOLD,x+i*.39*r,y+.21*r,z,.157*r,.49*r,.04,-i*.29)
			box(RED,x+i*.456*r,y+.436*r,z+.024,.115*r,.115*r,.026,.785)

	func panel(kind: String) -> void:
		var timber := kind in ["marks","cells"]
		var art := kind in ["portrait","mural","spirits","vitrage","heraldry"]
		box(WOOD if timber else ROCK,0,.097,0,1.58,.194,.792)
		box(INK if art else (OAK if timber else MARBLE),0,1.122,0,1.39,1.87,.212)
		for s in [-1,1]:
			box(WOOD if timber else ROCK,.68*s,1.13,0,.13,1.91,.37)
			box(BRASS if art else CUT,.619*s,1.13,.124,.038,1.89,.044)
			box(WOOD if timber else ROCK,0,1.132+.902*s,0,1.54,.122,.47)
		if kind=="portrait":
			box(RED,0,.69,.14,.898,.73,.078)
			box(WOOD,0,1.291,.145,.633,.776,.082)
			box(CUT,0,1.295,.183,.464,.551,.04)
			for s in [-1,1]:
				box(DARK,.116*s,1.36,.213,.116,.032,.024,-s*.081)
				box(WOOD,.117*s,1.401,.214,.147,.028,.021,-s*.123)
				box(OAK,.155*s,1.313,.205,.094,.035,.017,s*.177)
				box(BRASS,.307*s,1.117,.181,.036,.347,.039)
				box(BRASS,.367*s,.757,.186,.035,.335,.04,-s*.28)
				box(GOLD,.204*s,.876,.175,.479,.054,.03,s*.64)
			box(BRASS,0,.709,.185,.126,.126,.035,.785)
			box("c99665",0,1.309,.212,.055,.173,.058)
			box(WOOD,0,1.16,.208,.163,.019,.027,.039)
			box(GOLD,0,.52,.176,.025,.253,.03)
			crown(0,1.584,.212,.56)
		elif kind=="heraldry":
			for i in 20:
				var x := -.4275+i%4*.285
				var y := 1.8-floori(i/4.0)*.318
				shield(x,y,.147,.207,[RED,JADE,WOOD,IRON][i%4] if i<19 else INK)
				if i<19: box(GOLD,x,y,.21,.096,.039,.018,i*.726)
		elif kind=="cells":
			for j in 12:
				var a := j*TAU/12
				box(DARK,sin(a)*.35,1.21+cos(a)*.35,.122,.192,.053,.025,-a)
			box(DARK,0,1.21,.142,.06,1.15,.027,-.785)
			for j in [-1,1]: box(IRON,0,1.12+j*.704,.153,1.38,.11,.08)
		elif kind in ["scratches","marks"]:
			for j in 11:
				var x := -.51+(j%4)*.277
				var y := 1.716-floori(j/4.0)*.284
				for i in 4: box(WOOD,x+i*.048,y,.113,.016,.155+.035*sin(i*j),.022,sin(i+j)*.115)
				box(DARK,x+.065,y,.119,.019,.259,.022,-.99)
			if timber:
				for j in 5: pot(IRON,-.48+j*.217,.194,.272,.103,.119+.095*sin(j),.51)
			else:
				# Chiselled П О М Н И
				for i in 5:
					var x := -.426+.213*i
					for s in [-1,1]: box(WOOD,x+s*.071,.672,.118,.022,.19,.018)
					if i<2: box(WOOD,x,.758,.118,.149,.018,.018)
					if i==1: box(WOOD,x,.585,.118,.149,.018,.018)
					if i==2:
						for s in [-1,1]: box(WOOD,x+s*.035,.703,.118,.015,.118,.018,-s*.604)
					if i==3: box(WOOD,x,.667,.118,.139,.018,.018)
					if i==4: box(WOOD,x,.672,.118,.02,.224,.018,-.654)
		else:
			if kind=="vitrage":
				for i in 8:
					box([JADE,"447698",RED,"50478b"][i%4],-.516+i*.147,1.13,.118,.137,1.629,.019)
			if kind!="spirits": crown(0,1.083,.174,.37)
			for i in 4:
				var x := .392*sin(i*PI*.5)
				var y := 1.149+.519*cos(i*PI*.5)
				var tint: String = MARBLE if kind=="spirits" else [PAGE,GOLD,CUT,STEEL][i]
				var side := 1 if i<2 else -1
				if i < 2: # bridled horses
					box(tint,x-.061*side,y-.049,.149,.124,.269,.092,-.356*side)
					box(tint,x+.025*side,y+.019,.151,.277,.136,.092,-.397*side)
					box(tint,x-.05*side,y+.113,.154,.052,.134,.09,.23*side)
					box(OAK,x+.103*side,y-.011,.202,.028,.148,.019,-.397*side)
					box(DARK,x+.01*side,y+.054,.201,.031,.03,.021)
					for k in 3: box(BRASS,x-(.098+k*.022)*side,y+.047-k*.064,.162,.083,.05,.063,.133*side)
				elif i == 2: # bear
					box(tint,x,y,.153,.283,.239,.099)
					for s in [-1,1]:
						box(tint,x+s*.108,y+.116,.151,.087,.081,.099,.785)
						box(DARK,x+s*.068,y+.026,.209,.029,.026,.021)
					box(CUT,x,y-.067,.211,.135,.122,.043)
					box(DARK,x,y-.043,.235,.058,.032,.021)
				else: # hound
					box(tint,x,y,.16,.154,.228,.109)
					box(tint,x-.095,y-.037,.168,.184,.078,.099,.148)
					box(DARK,x-.183,y-.043,.175,.038,.046,.11)
					box(DARK,x-.035,y+.035,.217,.033,.031,.024)
					box(ROCK,x+.077,y+.019,.211,.078,.183,.043,.249)
					box(BRASS,x,y-.107,.212,.168,.035,.026)
				if kind=="spirits":
					var a := PI*.25+i*PI*.5
					box(MARBLE,.337*sin(a),1.145+.421*cos(a),.129,.373,.052,.051,-a)
			if kind=="mural": box(MARBLE,.372,.444,.132,.391,.213,.059,.095)
