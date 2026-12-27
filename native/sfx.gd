extends Node
var bank={}
func _ready():
	var rng=RandomNumberGenerator.new()
	rng.seed=83
	for spec in [["step",76,.19,.55],["key",630,.42,.09],["bell",131,2.4,.02],["strike",133,.23,.7],["hurt",68,.45,.39],["metal",901,.59,.22],["shot",55,.52,.9]]:
		var clip=AudioStreamWAV.new()
		clip.mix_rate=22050
		clip.format=AudioStreamWAV.FORMAT_16_BITS
		var pcm=PackedByteArray()
		var n=int(clip.mix_rate*spec[2])
		pcm.resize(n*2)
		var noise=0.
		for i in n:
			var u=float(i)/n
			var a=TAU*spec[1]*u*spec[2]
			noise=lerpf(noise,rng.randf_range(-1,1),.29)
			var tone=sin(a)+.46*sin(2.71*a)+.24*sin(4.09*a)
			pcm.encode_s16(i*2,int(9600*exp(-5*u)*minf(1,u*190)*lerpf(tone,noise*2,spec[3])))
		clip.data=pcm
		bank[spec[0]]=clip

func play(key):
	var node=AudioStreamPlayer.new()
	node.stream=bank[key]
	node.volume_db=-9 if key=="step" else -2
	node.pitch_scale=randf_range(.94,1.06)
	add_child(node)
	node.finished.connect(node.queue_free)
	node.play()

func silence():
	for child in get_children():
		child.stop()
		child.stream=null
		child.queue_free()

func _exit_tree():
	silence()
