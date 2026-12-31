// Weathering and colour for everything drawn: grime and unevenness worked into every solid surface, and one cold, drained grade over the lot.
import * as THREE from 'three';
const K = THREE.ShaderChunk;
K.common += '\nvarying vec3 grit;\n#ifndef PLAIN_PAINT\n#define PLAIN_PAINT 1.\n#endif\n';
K.begin_vertex += `
#ifdef USE_INSTANCING
  grit = (instanceMatrix * vec4(position, 1.)).xyz;
#else
  grit = position;
#endif
`;
const NOISE = `
float gh1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float gn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(gh1(i),gh1(i+vec3(1,0,0)),f.x),mix(gh1(i+vec3(0,1,0)),gh1(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh1(i+vec3(0,0,1)),gh1(i+vec3(1,0,1)),f.x),mix(gh1(i+vec3(0,1,1)),gh1(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
K.roughnessmap_pars_fragment += NOISE;
// Broad stains, then a coarse grain that fades with distance so it never shimmers.
K.roughnessmap_fragment += `
float gNear=smoothstep(26.,4.,length(vViewPosition)),gRough=smoothstep(.45,.85,roughness)*PLAIN_PAINT,gA=gn(grit*.9+3.),gB=gNear>0.?gn(grit*vec3(11.,7.,11.)):.5;
diffuseColor.rgb*=mix(1.,(.62+gA*.66)*mix(1.,.66+gB*.7,gNear),mix(.1,1.,gRough));
`;
K.normal_fragment_maps += `
#ifndef FLAT_SHADED
{ float gH=gB*.02*gNear*gRough; vec3 gX=dFdx(-vViewPosition),gY=dFdy(-vViewPosition),g1=cross(gY,normal),g2=cross(normal,gX); float gD=dot(gX,g1);
  normal=normalize(abs(gD)*normal-sign(gD)*(dFdx(gH)*g1+dFdy(gH)*g2)*step(1e-12,abs(gD))+normal*1e-9); }
#endif
`;
// The grade: colour drained out, except in dark reds; cold shadows; a hard shoulder.
export const grade = `
{ vec3 c=gl_FragColor.rgb; float l=dot(c,vec3(.2126,.7152,.0722)),r=smoothstep(.45,.85,(c.r-max(c.g,c.b))/(c.r+.001));
  c=mix(vec3(l),c,mix(.42,.8,r)); c*=mix(vec3(.9,1.,1.07),vec3(1.02,1.,.96),smoothstep(0.,.45,l)); c=c*(c*.55+.62)/(c*.3+.72); gl_FragColor.rgb=c; }
`;
K.colorspace_fragment = grade + K.colorspace_fragment;
