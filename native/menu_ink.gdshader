shader_type canvas_item;
render_mode unshaded;

float grain(vec2 p) {
	vec3 v = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
	v += dot(v,v.yzx+33.33);
	return fract((v.x+v.y)*v.z);
}

void fragment() {
	vec2 p = UV * vec2(510.,900.);
	float paper = grain(floor(p));
	float edge = 426. + 10.*sin(p.y*.014)
		+ 18.*(grain(vec2(floor(p.y/31.),1.))-.5)
		+ 23.*(grain(vec2(floor(p.y/8.),2.))-.5);
	float chips = grain(floor(p/8.));
	float mask = 1.-smoothstep(edge-22.,edge+30.,p.x+50.*(chips-.5)+paper*8.);
	float alpha = smoothstep(.3,.57,mask);
	float shade = .073 + paper*.018 + grain(floor(p/4.))*.01;
	COLOR = vec4(vec3(shade,shade*.955,shade*.90),alpha*.987);
}
