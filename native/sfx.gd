extends Node

# Root offset, resting eighth-note duration, mode, lead, distant sound, room pitch.
const ROOMS = [
	[-2,.47,[0,1,5,7,10],"pluck","chain",.86], # dungeon
	[-5,.54,[0,3,5,6,10],"bow","stone",.69],
	[3,.43,[0,2,3,7,9],"glass","glass",1.82],
	[-3,.49,[0,2,5,7,8],"bow","air",.77],
	[0,.39,[0,1,4,7,8],"bell","chain",.54],
	[2,.51,[0,3,5,7,9],"glass","bell",.83],
	[-4,.36,[0,1,3,6,7],"pluck","metal",.49],
	[4,.52,[0,2,6,7,10],"bow","glass",.68],
	[1,.46,[0,2,3,7,8],"glass","drop",1.16],
	[-1,.4,[0,3,5,7,10],"bell","air",1.36],
]
const WARNINGS = {"dash":"snarl","leap":"snarl","shot":"hiss","swipe":"edge","slam":"rumble","shock":"surge"}
const RATE = 22050
var bank = {}
var rng = RandomNumberGenerator.new()
var room = -1
var tension = 0.0
var combat = 0.0
var duck = 0.0
var beat = 0
var next_note = 0.0
var degree = 0
var quiet = 0.0
var next_room_sound = 0.0
var next_footfall = 0.0
var stalker:Vector3
var lamp:OmniLight3D
var base_energy = 0.0

func _ready():
	process_mode=Node.PROCESS_MODE_PAUSABLE
	rng.seed=83
	for spec in [
		["step",76,.19,.55],["key",630,.42,.09],["bell",131,2.4,.02],
		["strike",133,.23,.7],["hurt",68,.45,.39],["metal",901,.59,.22],["shot",55,.52,.9],
		["stone",84,.62,.68],["chain",524,.72,.34],["drop",396,.29,.03],
		["air",62,3.8,.99],["bow",131,3.6,.01],["glass",524,2.7,.0],
		["pluck",262,1.56,.04],["drum",103,.39,.2],
		["edge",520,.4,.19],["snarl",204,.5,.28],["hiss",781,.63,.36],
		["rumble",162,.75,.19],["surge",314,1.65,.12],
	]:
		_make_clip(spec[0],spec[1],spec[2],spec[3])

func _make_clip(key:String,freq:float,seconds:float,grain:float):
	var clip=AudioStreamWAV.new()
	clip.mix_rate=RATE
	clip.format=AudioStreamWAV.FORMAT_16_BITS
	var pcm=PackedByteArray()
	var n=int(RATE*seconds)
	pcm.resize(n*2)
	var noise=0.
	var warning=key in WARNINGS.values()
	var smooth=.048 if key=="air" else .29
	for i in n:
		var u=float(i)/n
		var a=TAU*freq*u*seconds
		noise=lerpf(noise,rng.randf_range(-1,1),smooth)
		var env=exp(-5*u)*minf(1,u*190)
		var tone:float
		if warning:
			# Rising partials retain a sharp onset even on the longest charge.
			a*=.79+.29*u
			tone=sin(a)+.46*sin(2.07*a)+.24*sin(3.12*a)
			env=minf(1,u*160)*(.72+.28*cos(u*TAU*3))
		elif key=="bow":
			tone=sin(a)+.42*sin(a*1.004)+.19*sin(a*2)
			env=sin(PI*u)*(.81+.19*sin(4*PI*u))
		elif key=="air":
			tone=0.
			env=sin(PI*u)
		elif key=="drum":
			tone=sin(a*(.98-.43*u))
			env*=exp(-4*u)
		elif key=="drop":
			tone=sin(a*(1.+u))
		elif key=="pluck" or key=="glass":
			tone=sin(a)+.36*sin(2*a)+.21*sin((4.12 if key=="glass" else 3.)*a)
			env*=minf(1,u*51)
		else:
			tone=sin(a)+.46*sin(2.71*a)+.24*sin(4.09*a)
			if key=="chain":env*=.58+.42*cos(37*u)
		var sample=env*minf(1,(1-u)*40)*lerpf(tone,noise*2,grain)
		pcm.encode_s16(i*2,int(9600*sample))
	clip.data=pcm
	bank[key]=clip

func _voice(key:String,db:float,pitch:float,at=null):
	var node
	if at==null:
		node=AudioStreamPlayer.new()
	else:
		node=AudioStreamPlayer3D.new()
		node.unit_size=8.
		node.max_distance=38.
		node.max_db=db
		node.position=at
	node.stream=bank[key]
	node.volume_db=db
	node.pitch_scale=pitch
	add_child(node)
	node.finished.connect(node.queue_free)
	node.play()
	return node

func play(key):
	_voice(key,-9 if key=="step" else -2,rng.randf_range(.94,1.06))

func warn_attack(at:Vector3,action:String,delay:float):
	var cue=WARNINGS[action]
	_voice(cue,0.,bank[cue].get_length()/delay,at+Vector3.UP*1.3)
	duck=maxf(duck,delay+.15)
	_mix()

func _mix():
	for child in get_children():
		if child.has_meta("music"):
			child.volume_db=child.get_meta("music")-clampf(duck*7,0.,1.)*12.-clampf(quiet*3,0.,1.)*18.

func _note(key:String,semitones:int,db:float):
	var voice=_voice(key,db,pow(2.,semitones/12.))
	voice.set_meta("music",db)

func _score(spec:Array):
	# A short random walk across each district's mode. Resolve to the
	# tonic at phrase boundaries, then tighten the pulse during pursuit.
	var root:int=spec[0]
	var mode:Array=spec[2]
	if beat%8==0:
		degree=0 if beat==0 else rng.randi_range(0,2)
		_note("bow",root-12,-15.)
	if beat%4==0 or (combat>.25 and beat%2==0) or (beat%4==3 and rng.randf()<.17):
		_note(spec[3],root+mode[degree],-17.-combat*3)
		degree=clampi(degree+rng.randi_range(-2,2),0,mode.size()-1)
	if combat>.1 and (beat%2==0 or beat%8==5):
		_note("drum",root+(-4 if beat%4 else 0),-22.+combat*14.)
		if beat%4==2:_note("pluck",root-12+mode[degree],-22.+combat*7.)
	beat=(beat+1)%16
	next_note+=spec[1]*lerpf(1.,.61,combat)

func tick(game,dt:float):
	var here:Vector3=game.player.global_position
	if room!=game.id or lamp!=game.lamp:
		silence()
		room=game.id
		lamp=game.lamp
		base_energy=lamp.light_energy
		next_room_sound=rng.randf_range(1.2,3.5)
	var spec:Array=ROOMS[room]
	var nearest=16.
	var engaged=false
	var moving=false
	if not game.safe():
		for foe in game.foes:
			if not is_instance_valid(foe) or foe.hp<=0 or not foe.aggro:continue
			var distance=here.distance_to(foe.global_position)
			if distance<nearest:
				nearest=distance
				stalker=foe.global_position
				moving=foe.velocity.length_squared()>.04
			if distance<13 and foe.sees:engaged=true
	var danger=clampf((16.-nearest)/13.,0.,1.)
	if tension<.08 and danger>.12 and quiet<=0 and combat<.1:
		quiet=1.6
	tension=move_toward(tension,danger,dt*(1.3 if danger>tension else .27))
	combat=move_toward(combat,1. if engaged else 0.,dt*(1.15 if engaged else .24))
	# A slow irregular drop in torch strength, also visible with audio muted.
	var time:float=game.chapter_time
	lamp.light_energy=base_energy*(1.-tension*(.155+.07*sin(time*4.2)+.052*sin(time*7.7)))
	var fading=quiet>0 or duck>0
	duck=maxf(0.,duck-dt)
	quiet=maxf(0.,quiet-dt)
	next_footfall-=dt
	if moving and next_footfall<=0 and duck<=0:
		_voice("step",-6.,.73,stalker)
		next_footfall=rng.randf_range(.49,.81)-.16*tension
	next_room_sound-=dt
	if next_room_sound<=0 and quiet<=0 and duck<=0:
		var source=here+Vector3.UP+Vector3.FORWARD.rotated(Vector3.UP,rng.randf()*TAU)*rng.randf_range(4.,9.)
		_voice(spec[4],-13.-combat*10.,spec[5]*rng.randf_range(.9,1.1),source)
		next_room_sound=rng.randf_range(4.,9.)
	next_note-=dt
	if next_note<=0 and quiet<=0:
		next_note=0.
		_score(spec)
	if fading:_mix()

func silence():
	if is_instance_valid(lamp):lamp.light_energy=base_energy
	lamp=null
	room=-1
	beat=0
	next_note=0.
	next_footfall=0.
	tension=0.
	combat=0.
	quiet=0.
	duck=0.
	for child in get_children():
		child.stop()
		child.stream=null
		child.queue_free()

func _exit_tree():
	silence()
