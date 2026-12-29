extends RefCounted

static func read(path):
	if not FileAccess.file_exists(path):return null
	var parser=JSON.new()
	if parser.parse(FileAccess.get_file_as_string(path))!=OK:return null
	return parser.data

static func write(path,value):
	var f=FileAccess.open(path+".tmp",FileAccess.WRITE)
	if not f:return false
	var body=JSON.stringify(value)
	f.store_string(body)
	f.flush()
	var ok=f.get_error()==OK
	f.close()
	if not ok or FileAccess.get_file_as_string(path+".tmp")!=body:return false
	return DirAccess.rename_absolute(path+".tmp",path)==OK

static func number(v):
	return (v is float or v is int) and is_finite(v)

static func preferences(path,settings):
	var s=read(path)
	if not s is Dictionary:return
	for spec in [["volume",0,1],["fov",60,100],["scale",.5,1.],["sens",.0005,.007]]:
		var v=s.get(spec[0])
		if number(v):settings[spec[0]]=clampf(v,spec[1],spec[2])
	for key in ["minimap","bob","performance","auto_scale"]:
		if s.get(key) is bool:settings[key]=s[key]

static func valid(s,data):
	if not s is Dictionary:return false
	for key in ["notes","flags","owned","place"]:
		if not s.get(key) is Array:return false
	for key in ["hp","maxhp","st","time","meds","ammo","souls","favor","ward","statues","deaths","weapon"]:
		if not number(s.get(key)):return false
		if key!="weapon" and s[key]<0:return false
		if key not in ["hp","st","time"] and s[key]!=floor(s[key]):return false
	if s.hp<=0 or s.hp>s.maxhp or s.statues>4 or s.ward>(3 if "relic_glass" in s.flags else 2) or s.favor>100:return false
	if not s.get("spirit") is String or (s.spirit!="" and not data.spirits.has(s.spirit)):return false
	for key in s.notes:
		if not key is String or not data.notes.has(key):return false
	for key in s.flags:
		if not key is String:return false
	for w in s.owned:
		if not number(w) or w<0 or w>=data.weapons.size() or floor(w)!=w:return false
	if s.weapon!=-1 and not s.weapon in s.owned:return false
	if s.place.size()!=4 or not number(s.get("pitch",0)):return false
	for v in s.place:
		if not number(v):return false
	if s.has("layout"):
		if not s.layout is Dictionary:return false
		for zone in data.zones:
			var pool=[]
			for c in zone.content.chests:pool.append(c.id)
			for c in zone.content.chests:
				var entry=s.layout.get(c.id)
				if not entry is Array or entry.size()!=2:return false
				if not number(entry[0]) or (entry[0]!=0 and entry[0]!=1) or not entry[1] in pool:return false
				pool.erase(entry[1])
	var n=s.place[0]
	if n<0 or n>=data.zones.size() or n!=floor(n):return false
	var z=data.zones[int(n)]
	var x=floor(s.place[1]/3.)
	var y=floor(s.place[2]/3.)
	return x>=0 and y>=0 and x<z.w and y<z.h and z.grid[int(y*z.w+x)]!=0
