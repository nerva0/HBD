shader_type spatial;
render_mode cull_disabled;
uniform sampler2D dry : filter_nearest, repeat_disable;
uniform vec2 span;
uniform bool exterior;
varying vec3 world_p;

void vertex() {
	vec3 p = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	VERTEX.y += 0.035 * sin(p.x*1.6 + TIME*1.33) + 0.026 * cos(p.z*2.63-TIME*1.8 + sin(p.x*0.73));
	world_p = p;
}
void fragment() {
	vec2 st = world_p.xz/span;
	if (texture(dry,st).r > 0.5) discard;
	vec2 p = world_p.xz;
	float phase = TIME*1.5;
	vec2 slope = vec2(cos(p.x*1.6+phase),sin(p.y*2.63-phase+sin(p.x*0.73)));
	slope += 0.37*vec2(sin(p.y*8.1+phase*1.55+p.x*4.1),cos(p.x*5.9+p.y*7.7+phase));
	NORMAL = normalize(NORMAL + (VIEW_MATRIX*vec4(slope.x*0.095,0.0,slope.y*0.16,0.0)).xyz);
	float fresnel = pow(1.0-max(0.0,dot(NORMAL,VIEW)),3.0);
	ALBEDO = mix(vec3(0.008,0.048,0.052),vec3(0.12,0.26,0.30),fresnel);
	EMISSION = (exterior ? vec3(0.20,0.13,0.14) : vec3(0.034,0.11,0.16))*fresnel;
	ROUGHNESS = 0.16;
	METALLIC = 0.42;
}
