// The room's optical pass. Centimetres, y up. model carries the glass's local xy plane to the same
// origin as eye and sun. lens.vp includes the room's near and far cuts. A second view is clipped
// at the silver or the end of the tube and only draws solids, so a mirror cannot see through its back.
(function (root) {
'use strict';
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const add = (a,b,k=1) => a.map((x,i) => x+b[i]*k);
const axis = (m,i) => Array.from(m.slice(i*4,i*4+3));
const local = (m,p) => [0,1,2].map(i => dot(axis(m,i),add(p,axis(m,3),-1)));

// Off-axis frustum through an actual rectangular window. A reflected eye may be far to one side.
// Project onto u,v at distance near. The plane w=near is also the near clip, including at grazing angles.
function windowView(eye, centre, u, v, forward, w, h) {
  const offset = add(centre,eye,-1), near = Math.max(.01,dot(offset,forward)), far = near+6000;
  const row = (a,d) => add(a.map(x => x*near/d),forward,-dot(offset,a)/d);
  const x = row(u,w), y = row(v,h), z = forward.map(q => q*(far+near)/(far-near));
  const vp = new Float32Array([0,1,2].flatMap(i => [x[i],y[i],z[i],forward[i]]).concat(
    -dot(eye,x),-dot(eye,y),-dot(eye,z)-2*near*far/(far-near),-dot(eye,forward)));
  return { eye, to:centre, lens:{vp} };
}
function view(o,eye) {
  const m = o.model, c = axis(m,3), u = axis(m,0), v = axis(m,1), n = axis(m,2);
  if (o.kind === 'kaleidoscope') {
    const front = dot(add(eye,c,-1),n)>0;
    const end = add(c,n,front ? -o.depth-.6 : .2), out = n.map(x => front ? -x : x);
    return windowView(add(end,out,-7),end,u,v,out,8,8);
  }
  const d = dot(add(eye,c,-1),n), side = Math.sign(d) || 1;
  const face = add(c,n,side*o.depth/2);
  return windowView(add(eye,n,side*o.depth-2*d),face,u,v,n.map(x => x*side),o.w,o.h);
}

// The chips in the end cell, for the shader: across, up, turned, and how large, in radii of the tube. The engine says where they are (Glass.h).
// Where it says nothing they lie as they do when a round begins.
const LIES = [
  [1.376,-6.243,1.377],
  [3.204,-5.372,1.164],
  [-1.763,-6.185,0.898],
  [4.307,-4.778,-0.006],
  [-2.987,-5.497,0.058],
  [1.953,-5.021,0.244],
  [-0.610,-5.763,-0.261],
  [-1.007,-4.145,0.984],
  [1.958,-3.646,1.307],
  [4.419,-3.490,1.059],
  [-3.242,-4.150,1.133],
  [-4.732,-4.082,2.317],
  [0.544,-3.519,0.300],
  [-0.803,-2.032,0.984],
  [3.107,-3.008,0.202],
  [-2.161,-3.431,2.049],
];
const CHIP = i => .101+.063*(.5+.5*Math.sin(i*3.71));
function pieces(chips,count) {
  const bits = new Float32Array(16*4), all = chips?.length ? chips : LIES;
  for (let i=0;i<Math.min(16,count,all.length);i++) bits.set([all[i][0]/7,all[i][1]/7,all[i][2],CHIP(i)],4*i);
  return bits;
}

// The shards of one piece of a pane, for the shader: three corners each, the same way round, and with each whether the edge that begins
// there is one that another shard of it shares (0), or its rim (1).
const CELLS = 24;
function cells(list) {
  const out = new Float32Array(CELLS*9), key = (x,y,u,v) => [x+','+y,u+','+v].map(q => q.replace(/-?[\d.]+(e-?\d+)?/g,n => (+n).toFixed(2))).sort().join(' '), seen = {};
  const all = list.slice(0,CELLS).map(q => (q[2]-q[0])*(q[5]-q[1])-(q[3]-q[1])*(q[4]-q[0])<0 ? [q[0],q[1],q[4],q[5],q[2],q[3]] : q);
  const edge = (q,i) => key(q[2*i],q[2*i+1],q[(2*i+2)%6],q[(2*i+3)%6]);
  for (const q of all) for (let i=0;i<3;i++) seen[edge(q,i)]=(seen[edge(q,i)]||0)+1;
  all.forEach((q,n) => { for (let i=0;i<3;i++) out.set([q[2*i],q[2*i+1],seen[edge(q,i)]>1 ? 0 : 1],n*9+i*3); });
  return { many:all.length, corners:out };
}

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform mat4 vp, model;
uniform vec3 eye, sun, dim;
uniform vec4 setting;
uniform int kind;
uniform float level;
uniform int cells;
uniform vec3 cell[72];
`;
const VERT = `
uniform vec4 bounds;
out vec2 uv;
out vec4 origin, beyond;
void main(){
  vec2 corner = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1);
  uv = mix(bounds.xy,bounds.zw,corner);
  gl_Position = vec4(uv*2.-1.,0.,1.);
  mat4 inv = inverse(vp);
  origin = inv*gl_Position;
  beyond = inv[2];
}`;
const COMMON = `
in vec2 uv;
in vec4 origin,beyond;
out vec4 colour;
uniform sampler2D depths;
const int PANE=0, WHEEL=1, MIRROR=2, PRISM=3, LENS=4, SCOPE=5, MONITOR=6;
const float pi = 3.14159265359;
vec3 local(vec3 p){return (p-model[3].xyz)*mat3(model);}
vec3 world(vec3 p){return mat3(model)*p+model[3].xyz;}
vec3 receiver(vec2 st){
  vec4 h = origin + beyond*(texture(depths,st).r*2.-1.);
  return h.xyz/h.w;
}
vec3 pigment(float a) {
  vec3 c = .5+.5*cos(a-vec3(0.,2.094395,4.18879));
  return .048+.944*smoothstep(.065,.85,c);
}
vec3 dye(vec2 p) {
  if(kind!=WHEEL) return pigment(radians(setting.x));
  float a=(floor(atan(p.y,p.x)*3./pi)+.5)*pi/3.+.28;
  // Turning fast, all six are one: the mean of what they let through (S88OpticsKit.runs).
  return setting.x<=0. ? pigment(a) : mix(pigment(a),(pigment(.28)+pigment(1.327)+pigment(2.374)+pigment(3.422)+pigment(4.469)+pigment(5.516))/6.,setting.x);
}
// How the face of a pane is worked, so that each is told from the others without its colour: eight sorts round the
// circle of hues, each fading out before the next. The slope of the face, across and up.
vec2 worked(vec2 p) {
  float h=mod(kind==WHEEL ? floor(atan(p.y,p.x)*3./pi)+3. : setting.x/45.+.5,8.);
  int sort=int(h);
  float much=kind==WHEEL ? 1.-setting.x : smoothstep(.0,.12,.5-abs(fract(h)-.5));
  vec2 s=vec2(0.);
  if(sort==1) s.x=sin(p.x*3.1);
  else if(sort==2) s=vec2(sin((p.x+p.y)*2.3)*.7);
  else if(sort==3) s.y=sin(p.y*3.1);
  else if(sort==4) s=vec2(sin(p.x*2.4),sin(p.y*2.4))*.8;
  else if(sort==5) s=normalize(p+.001)*sin(length(p)*2.6);
  else if(sort==6) s=vec2(sin(p.x*1.7+2.*sin(p.y*1.1)),sin(p.y*1.9+2.*sin(p.x*.9)))*.8;
  else if(sort==7) s=vec2(1.,-1.)*sin((p.x-p.y)*2.3)*.7;
  return s*much;
}
vec3 through(vec2 p,float cm) {
  return exp(log(dye(p))*cm*.62);
}
// how far in from its rim. A piece of a pane: in one of its shards, and from that one's edges which no other shares
float edge(vec2 p) {
  if(cells>0){
    float best=-1e5;
    for(int i=0;i<24;i++){
      if(i>=cells) break;
      float all=1e5, rim=1e5;
      for(int k=0;k<3;k++){
        vec3 a=cell[i*3+k]; vec2 d=cell[i*3+(k+1)%3].xy-a.xy;
        float e=(d.x*(p.y-a.y)-d.y*(p.x-a.x))/length(d);
        all=min(all,e); if(a.z>.5) rim=min(rim,e);
      }
      if(all>=0.) return min(rim,3.);
      best=max(best,all);
    }
    return best;
  }
  vec2 r = dim.xy-abs(p);
  return kind==WHEEL ? dim.x-length(p) : min(r.x,r.y);
}`;

// Trace from the visible receiver to the key light, through each aperture. Depth locates the
// receiver, never the pane. The projected colour is independent of the observer's line of sight.
const LIGHT = COMMON + `
void main(){
  vec3 p=local(receiver(uv)), d=normalize(sun)*mat3(model);
  if(abs(d.z)<.001) discard;
  float t=-p.z/d.z;
  if(t<.02) discard;
  vec2 q=p.xy+t*d.xy;
  float pen=.24+.023*t;
  float e=edge(q);
  vec3 factor;
  if(kind==PRISM){
    float x=(q.x+dim.x)/dim.x;
    float band=1.-smoothstep(.12,.86,abs(x-.3));
    factor=mix(vec3(1.),.46+1.96*pigment(x*4.4+.14),band*setting.x);
  } else {
    if(kind==WHEEL) e=min(e,length(q)-2.5);
    vec3 light=through(q,dim.z/max(.66,abs(d.z)));
    factor=.29+1.59*light;
  }
  float coverage=smoothstep(-pen,pen,e)*min(1.,abs(d.z)*4.);
  vec3 transmission=mix(vec3(1.),factor,coverage*(.42+.54*level));
  float base=min(1.,min(transmission.r,min(transmission.g,transmission.b)));
  colour=vec4(transmission-base,base);
}`;

// Reflect the extended ray into the fundamental chamber. The three wall normals of the
// triangle are 120 degrees apart. For the square each opposed pair is a triangle wave.
const TUBE = `
uniform vec4 chips[16];
uniform sampler2D picture;
mat2 spin(float a){float s=sin(a),c=cos(a); return mat2(c,s,-s,c);}
vec2 fold(vec2 p,int mirrors,out float seam){
  if(mirrors==2){
    float a=abs(mod(atan(p.y,p.x)+pi/3.,2.*pi/3.)-pi/3.);
    seam=length(p)*min(a,pi/3.-a);
    return length(p)*vec2(cos(a),sin(a));
  }
  if(mirrors==4){
    vec2 q=.67-abs(mod(p+.67,2.68)-1.34);
    seam=.67-max(abs(q.x),abs(q.y));
    return q;
  }
  const vec2 a=vec2(0.,-1.),b=vec2(.8660254,.5),c=vec2(-.8660254,.5);
  for(int i=0;i<12;i++){
    vec3 s=vec3(dot(p,a),dot(p,b),dot(p,c));
    vec2 n=s.x>s.y && s.x>s.z ? a : s.y>s.z ? b : c;
    seam=.5-dot(p,n);
    if(seam>=0.) break;
    p+=2.*seam*n;
  }
  return p;
}
vec3 scope(vec2 p,vec3 ray,float distance){
  float turn=setting.x;
  int mirrors=int(setting.y);
  mat2 r=spin(turn-(mirrors==2 ? pi/2. : 0.));
  // Intersect the ray with the far end in the unfolded tube.
  vec2 end=p+ray.xy*dim.z/max(.08,-ray.z);
  float seam;
  // A field lens keeps the outer edge of the two-wall sector inside the end cell.
  float scale=mirrors==2 ? distance/(distance+dim.z) : 1.42;
  vec2 q=fold((end*r)*scale/dim.x,mirrors,seam);
  if(ray.z>0.) { q=(p*r)/dim.x; seam=1.; }
  vec2 cell=r*q;
  vec2 st=.5+.402*cell/max(1.,length(cell));
  vec3 c=texture(picture,st).rgb;
  for(int i=0;i<16;i++){
    if(i>=int(setting.w)) break;
    vec4 piece=chips[i];
    vec2 u=(cell-piece.xy)*spin(piece.z)/piece.w;
    // A cut stone, three broad facets and a narrow polished bevel.
    vec3 planes=vec3(u.y-.71,dot(u,vec2(.82,-.63))-.62,dot(u,vec2(-.92,-.51))-.65);
    float e=max(max(planes.x,planes.y),planes.z);
    if(e>0.) continue;
    vec3 glass=pigment(float(i)*2.4+4.1);
    vec2 n=planes.x==e?vec2(0,1):planes.y==e?vec2(.82,-.63):vec2(-.92,-.51);
    vec3 bent=texture(picture,st+spin(piece.z)*n*(e>-.12?.051:.016)).rgb;
    vec3 facet=.28*c+.72*bent;
    vec3 transmittance=pow(glass,vec3(.55-.22*e));
    c=sqrt((facet*facet+.074+.065*n.y)*transmittance);
    c+=vec3(.37,.35,.28)*smoothstep(-.12,-.03,e)*(.56+.43*n.x);
  }
  float rim=length(p)/dim.x;
  c*=1.-.20*smoothstep(.79,1.,rim);
  return c*(.88+.12*smoothstep(.0,.009,seam));
}`;

const GLASS = COMMON + TUBE + `
uniform sampler2D room, phosphor;
vec3 tubeFace(vec2 q){
  vec2 st=.5+.5*q*vec2(1.,-1.);
  vec2 pixel=1./vec2(textureSize(phosphor,0));
  vec3 beam=texture(phosphor,st).rgb;
  vec3 halo=vec3(0.);
  for(int k=0;k<8;k++){
    float a=float(k)*pi*.25;
    halo+=texture(phosphor,st+pixel*vec2(cos(a),sin(a))*2.4).rgb;
  }
  float stripes=st.x*144.;
  vec3 mask=.88+.19*cos(2.*pi*stripes+vec3(0.,-2.094,2.094))
    *(1.-smoothstep(.25,.63,fwidth(stripes)));
  float rows=st.y*108.;
  float scan=1.-.2*(.5+.5*cos(2.*pi*rows))*(1.-smoothstep(.3,.75,fwidth(rows)));
  return (beam*mask*scan+.034*halo*halo/8.)*(1.09-.13*dot(q,q));
}
uniform float reflection;
vec2 project(vec3 p) {
  vec4 q=vp*vec4(world(p),1.);
  return .5+.5*q.xy/max(q.w,.001);
}
vec3 behind(vec2 st) {
  // A nearer solid at the displaced sample is in front of this glass.
  if(texture(depths,st).r<gl_FragDepth-.00002) st=uv;
  return texture(room,st).rgb;
}
float first=-1e5,last=1e5;
vec3 normal;
void cut(vec3 e,vec3 r,vec3 n,float offset){
  float slope=dot(r,n), at=offset-dot(n,e);
  float t=at/(abs(slope)<1e-7 ? 1e-7 : slope);
  if(slope<0.) {
    if(t>first){ first=t; normal=n; }
  } else last=min(last,t);
}
void main(){
  vec3 e=local(eye), r=normalize(local(origin.xyz/origin.w)-e);
  vec3 X=vec3(1,0,0), Y=vec3(0,1,0), Z=vec3(0,0,1);
  float side=e.z<0.?-1.:1., bevel=.0;
  vec3 p;
  if(kind==MONITOR && setting.y==1.){
    if(e.z<=0. || r.z>=-.001) discard;
    p=e-r*(e.z/r.z);
    if(any(greaterThan(abs(p.xy),dim.xy))) discard;
    normal=Z;
  } else if(kind==MONITOR){
    if(e.z<0. || r.z>-.001) discard;
    // Near intersection of the eye ray with the paraboloid. Use the
    // conjugate root so a straight-on ray also works (a == 0).
    vec2 u=e.xy/dim.xy, v=r.xy/dim.xy;
    float a=.53*dot(v,v), b=r.z+1.06*dot(u,v), c=e.z-.98+.53*dot(u,u);
    float d=b*b-4.*a*c;
    if(d<0. || b>=0.) discard;
    float t=2.*c/(sqrt(d)-b);
    if(!(t>0.)) discard;
    p=e+r*t;
    vec2 q=p.xy/dim.xy;
    if(!(dot(pow(abs(q),vec2(7.)),vec2(1.))<=1.)) discard;
    normal=normalize(vec3(1.06*q/dim.xy,1.));
  } else if(kind==SCOPE){
    if(abs(r.z)<.001) discard;
    float t=((side>0.?0.:-dim.z)-e.z)/r.z;
    p=e+t*r;
    if(t<=0.||length(p.xy)>dim.x) discard;
    normal=Z*side;
  } else {
    cut(e,r,X,dim.x); cut(e,r,-X,dim.x);
    cut(e,r,Y,dim.y); cut(e,r,-Y,dim.y);
    float wedge=kind==PRISM ? dim.z/(4.*dim.x) : 0.;
    float halfZ=kind==PRISM ? dim.z*.25 : kind==LENS ? dim.z*.5+max(0.,setting.x)*.83 : dim.z*.5;
    cut(e,r,Z+wedge*X,halfZ); cut(e,r,-Z+wedge*X,halfZ);
    if(first>=last || first<0.) discard;
    p=e+first*r;
    normal=normalize(normal);
    if(kind==WHEEL||kind==LENS){
      if(kind==LENS&&abs(r.z)<.001) discard;
      if(length(p.xy)>dim.x) discard;
      if(kind==LENS){
        float sag=setting.x*.83;
        for(int i=0;i<3;i++){
          float h=dim.z*.5+max(sag,0.)-sag*dot(p.xy,p.xy)/(dim.x*dim.x);
          p=e+r*((side*h-e.z)/r.z);
        }
        if(length(p.xy)>dim.x) discard;
        normal=normalize(vec3(p.xy*2.*sag/(dim.x*dim.x),side));
      }
    }
    if(cells>0 && edge(p.xy)<0.) discard;
    float border=kind==LENS ? dim.x-length(p.xy) : edge(p.xy);
    if(kind==WHEEL) border=min(border,length(p.xy)*abs(sin(3.*atan(p.y,p.x)))/3.);
    bevel=1.-smoothstep(.08,.63,border);
    vec2 wall=dim.xy-abs(p.xy);
    vec2 outwards=kind==WHEEL||kind==LENS ? normalize(p.xy+.0001) :
      wall.x<wall.y ? vec2(sign(p.x),0.) : vec2(0.,sign(p.y));
    normal=normalize(normal+vec3(outwards,0.)*bevel*.53);
  }
  vec4 clip=vp*vec4(world(p),1.);
  if(clip.w<=0. || abs(clip.z)>clip.w) discard;
  gl_FragDepth=clip.z/clip.w*.5+.5;
  float cosine=clamp(-dot(normal,r),0.,1.);
  float fresnel=.043+.957*pow(1.-cosine,5.);
  vec3 ray=reflect(r,normal);
  vec3 l=normalize(sun-world(p))*mat3(model);
  vec3 gleam=vec3(1.,.91,.74)*pow(max(0.,dot(l,ray)),120.)*(.3+.6*level);
  vec3 reflected=texture(picture,.5+.5*p.xy/dim.xy).rgb;
  if(kind==MONITOR){
    vec2 q=p.xy/dim.xy;
    if(setting.y==1.){
      vec3 frame=texture(phosphor,.5+.5*q*vec2(1.,-1.)).rgb;
      if(setting.z>0.){
        vec2 px=max(fwidth(q),vec2(.0001)), d=abs(q)/px;
        float edge=min((1.-abs(q.x))/px.x,(1.-abs(q.y))/px.y);
        float crosshair=min(max(d.x-10.,d.y-.75),max(d.x-.75,d.y-10.));
        float line=min(edge-1.5,crosshair);
        frame=mix(frame,vec3(.04),1.-smoothstep(.25,1.25,line));
        frame=mix(frame,vec3(.98),1.-smoothstep(-.5,.5,line));
      }
      colour=vec4(frame,1.);
      return;
    }
    vec3 roomLight=texture(picture,.5+.45*q+.05*q*dot(q,q)).rgb;
    colour=vec4(tubeFace(q)+(.09+.28*fresnel)*roomLight+.4*gleam+.018,1.);
    return;
  }
  if(kind==MIRROR){
    colour=vec4(reflected*vec3(.96,.98,.98)+.035*bevel+.24*gleam,1.);
    return;
  }
  if(kind==SCOPE){
    vec3 c=scope(p.xy,r,max(.1,abs(e.z)));
    float angle=smoothstep(.18,.85,abs(r.z));
    colour=vec4(mix(vec3(.041,.05,.055),c,angle)+.08*gleam,1.);
    return;
  }
  if(kind==PANE||kind==WHEEL) normal=normalize(normal+vec3(worked(p.xy)*.085,0.)*(1.-bevel));
  vec3 bent=refract(r,normal,1./1.52);
  float path=min(last-first,dim.z/max(.12,abs(bent.z)));
  vec3 tint=vec3(.963,.992,.989), c;
  // A common image plane one handspan behind the glass. Depth at the incident
  // pixel belongs to another ray and would tear the image at each silhouette.
  float gap=(24.+side*p.z)/max(.35,abs(r.z));
  if(kind==PRISM){
    // The two faces have opposite z and the same x slope. Trace each wavelength separately.
    vec3 leave=normalize(vec3(-dim.z/(4.*dim.x),0.,side));
    c=vec3(0.);
    for(int i=0;i<3;i++){
      float index=1.52+float(i-1)*setting.x*.103;
      vec3 inside=refract(r,normal,1./index);
      vec3 outRay=refract(inside,leave,index);
      if(dot(outRay,outRay)<.01) outRay=reflect(inside,leave);
      float travel=max(0.,dot(p,leave)+dim.z*.25)/max(.3,-dot(leave,inside));
      vec3 exitPoint=p+travel*inside;
      float beyondGlass=(24.+side*exitPoint.z)/max(.35,abs(outRay.z));
      vec2 st=project(exitPoint+outRay*beyondGlass);
      c[i]=behind(st)[i];
    }
    tint=vec3(.91,.986,1.);
  } else if(kind==LENS){
    // Thin lens. Slope changes by the height over the focal length, even off axis.
    vec3 outgoing=r-vec3(p.xy*setting.x/46.,0.)*abs(r.z);
    c=behind(project(p+gap*outgoing));
  } else {
    vec2 slope=worked(p.xy);
    c=behind(project(p+bent*path-vec3(slope*.34,0.)))*(1.+.07*slope.x+.07*slope.y);
    tint=through(p.xy,path);
  }
  // The room buffer is display encoded. Combine the two light paths in approximately linear light.
  vec3 sky=mix(vec3(.14,.19,.24),vec3(.63,.69,.72),.5+.5*(mat3(model)*ray).y);
  reflected=mix(sky,reflected,reflection);
  vec3 light=c*c*tint;
  float shine=min(.92,fresnel+.24*bevel);
  vec3 result=sqrt(mix(light,reflected*reflected,shine));
  result+=gleam*.45+bevel*(.085+.30*max(0.,dot(normal,l)))*sqrt(tint);
  colour=vec4(result,1.);
}`;

// Reconstruct the receiver from the observer's depth, then project it
// through the lamp. The shadow map uses exactly that same frustum.
const PROJECT = COMMON + `
uniform mat4 throwVP;
uniform sampler2D slide, blockers, surfaceColor;
// Clip the sight line to the four sides of the cone and its near plane.
// A little suspended dust catches the light up to the first obstacle.
void cut(float a,float b,inout vec2 span){
  if(a<0. && b<0.) span.y=-1.;
  else if(a<0.) span.x=max(span.x,a/(a-b));
  else if(b<0.) span.y=min(span.y,a/(a-b));
}
vec3 dust(vec4 b,float distanceToWall){
  vec4 a=throwVP*vec4(eye,1.);
  vec2 span=vec2(0.,1.);
  cut(a.w-1.,b.w-1.,span);
  cut(a.w+a.x,b.w+b.x,span);cut(a.w-a.x,b.w-b.x,span);
  cut(a.w+a.y,b.w+b.y,span);cut(a.w-a.y,b.w-b.y,span);
  if(span.x>=span.y) return vec3(0.);
  vec3 sum=vec3(0.);
  for(int i=0;i<4;i++){
    vec4 pt=mix(a,b,mix(span.x,span.y,(float(i)+.5)/4.));
    vec3 u=.5+.5*pt.xyz/pt.w;
    if(u.z<=texture(blockers,u.xy).r)
      sum+=texture(slide,vec2(u.x,1.-u.y)).rgb/(1.+.00003*pt.w*pt.w);
  }
  return sum*setting.z*min(.04,.00024*distanceToWall*(span.y-span.x));
}
void main(){
  vec3 at=receiver(uv);
  vec4 clip=throwVP*vec4(at,1.);
  vec3 p=.5+.5*clip.xyz/clip.w;
  float bias=min(.003,max(.000025,fwidth(p.z)*1.5));
  vec3 shaft=dust(clip,length(at-eye));
  if(clip.w<1. || any(lessThan(p,vec3(0.))) || any(greaterThanEqual(p,vec3(1.)))){
    colour=vec4(shaft,0.);return;
  }
  vec2 pixel=1./vec2(textureSize(blockers,0));
  float lit=0.;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++)
    lit+=step(p.z-bias,texture(blockers,p.xy+vec2(i,j)*pixel).r)/9.;
  vec2 st=vec2(p.x,1.-p.y);
  float blur=min(.05,.06*abs(1.-setting.y/clip.w));
  vec3 lamp=texture(slide,st).rgb;
  if(blur>pixel.x*.3){
    for(int i=1;i<=12;i++){
      float a=float(i)*2.4;
      lamp+=texture(slide,st+vec2(cos(a),sin(a))*sqrt(float(i)/12.)*blur).rgb;
    }
    lamp/=13.;
  }
  vec3 bounce=.34+.66*texture(surfaceColor,uv).rgb;
  float watts=1.8*setting.z/(1.+.000012*clip.w*clip.w);
  colour=vec4(shaft+lamp*bounce*lit*watts,0.);
}`;
function projector(o){
  const m=o.model,eye=axis(m,3),forward=axis(m,2);
  // Looking toward local +z reverses horizontal handedness.
  return windowView(eye,add(eye,forward),axis(m,0).map(x=>-x),axis(m,1),forward,o.w,o.h);
}

const kinds = ['pane','glasswheel','mirror','prism','lens','kaleidoscope','monitor'];
const cache = new WeakMap(), depths = new WeakMap();
// Depth can be copied only between buffers of one format, and the canvas's own is the browser's choice: some
// keep a stencil beside it. Ask once, by copying a pixel. [internal format, format, type, attachment]
function depthOf(gl) {
  let is = depths.get(gl);
  if (is) return is;
  const packed = [gl.DEPTH24_STENCIL8,gl.DEPTH_STENCIL,gl.UNSIGNED_INT_24_8,gl.DEPTH_STENCIL_ATTACHMENT];
  const plain = [gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,gl.DEPTH_ATTACHMENT];
  const was = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), held = gl.getParameter(gl.TEXTURE_BINDING_2D), fb = gl.createFramebuffer(), t = gl.createTexture();
  while (gl.getError()) if (gl.isContextLost()) return plain;
  gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texImage2D(gl.TEXTURE_2D,0,packed[0],1,1,0,packed[1],packed[2],null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,packed[3],gl.TEXTURE_2D,t,0);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
  gl.blitFramebuffer(0,0,1,1,0,0,1,1,gl.DEPTH_BUFFER_BIT,gl.NEAREST);
  is = gl.getError() ? plain : packed;
  gl.bindFramebuffer(gl.FRAMEBUFFER,was); gl.bindTexture(gl.TEXTURE_2D,held); gl.deleteFramebuffer(fb); gl.deleteTexture(t);
  depths.set(gl,is);
  return is;
}
function make(gl) {
  function program(fragment) {
    const p = gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,VERT],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader,HEAD+source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p,shader); gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p,gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p));
    const uniform = {};
    return { p, u:name => name in uniform ? uniform[name] : (uniform[name]=gl.getUniformLocation(p,name)) };
  }
  function texture(depth) {
    const tex = gl.createTexture(), mode = depth ? gl.NEAREST : gl.LINEAR;
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mode);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,mode);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return tex;
  }
  /** @param {number} w @param {number} h */
  function target(w,h) {
    const fb = gl.createFramebuffer(), colour = texture(false);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,colour,0);
    const depth = texture(true);
    const [inside,format,type,where] = depthOf(gl);
    gl.texImage2D(gl.TEXTURE_2D,0,inside,w,h,0,format,type,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,where,gl.TEXTURE_2D,depth,0);
    return {fb,colour,depth,width:w,height:h,drop(){
      gl.deleteFramebuffer(fb); gl.deleteTexture(depth); gl.deleteTexture(colour);
    }};
  }
  const glass = program(GLASS), screens=new Map();
  let copy, other, light, project, shadow;
  const bind = (pr,name,index,texture) => {
    gl.activeTexture(gl.TEXTURE0+index); gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.uniform1i(pr.u(name),index);
  };
  function pass(pr,f,o,bounds,reflected) {
    const {u} = pr;
    gl.useProgram(pr.p);
    gl.uniformMatrix4fv(u('vp'),false,f.lens.vp);
    gl.uniformMatrix4fv(u('model'),false,o.model);
    gl.uniform3fv(u('eye'),f.eye); gl.uniform3fv(u('sun'),f.lights.sun);
    gl.uniform1f(u('level'),f.lights.level); gl.uniform1i(u('kind'),kinds.indexOf(o.kind));
    gl.uniform3f(u('dim'),o.w,o.h,o.depth);
    const [a=0,b=0,c=0,d=0] = o.settings;
    gl.uniform4f(u('setting'),a,b,c,d);
    gl.uniform4fv(u('bounds'),bounds);
    gl.uniform1i(u('cells'),o.cells?.many || 0); if (o.cells) gl.uniform3fv(u('cell[0]'),o.cells.corners);
    bind(pr,'depths',5,copy?.depth || other.depth);
    if (pr===project) {
      gl.uniformMatrix4fv(u('throwVP'),false,reflected.vp);
      bind(pr,'slide',4,reflected.tex); bind(pr,'blockers',6,shadow.depth);
      bind(pr,'surfaceColor',7,copy.colour);
    }
    if (pr===glass) {
      bind(pr,'room',6,copy?.colour || other.colour); bind(pr,'picture',7,reflected ? other.colour : copy?.colour || other.colour);
      gl.uniform1f(u('reflection'),reflected ? 1 : 0);
      if (o.kind==='monitor') {
        gl.activeTexture(gl.TEXTURE4);
        if (!screens.has(a)) screens.set(a,{tex:texture(false)});
        const screen=screens.get(a);
        bind(pr,'phosphor',4,screen.tex);
        const camera=b===1 ? a : root.S88RoomFilm?.slotOf(root.S88VideoPatch?.find(root.S88.song,a)?.video?.clip);
        const shot=camera>=0 && (b===1 || root.S88RoomCamera?.taking)
          ? {image:root.S88RoomFilm?.preview(camera,o.wake),light:null}
          : root.S88VideoPlay.monitor(a);
        if ((shot?.image||null)!==screen.uploaded) {
          screen.uploaded=shot?.image||null;
          if (shot?.image) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,shot.image);
          else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        }
        if (o.keep && shot?.light) o.keep.light=shot.light;
      } else gl.uniform1i(u('phosphor'),6);
      if (o.kind==='kaleidoscope') gl.uniform4fv(u('chips[0]'),pieces(o.chips,d));
    }
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  function render(f) {
    const [w,h] = f.size, fb = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    const lamps=f.lights.glass.filter(o=>o.kind==='projector');
    const all = lamps.length?f.lights.glass.filter(o=>o.kind!=='projector'):f.lights.glass;
    const casting = all.filter(o => ['pane','glasswheel','prism'].includes(o.kind))
      .map(o => boundsOf(f,o,true)).filter(Boolean);
    const visible = all.map(o => boundsOf(f,o)).filter(Boolean).sort((a,b) => b.distance-a.distance);
    for (const [slot,screen] of screens) if (!visible.some(({o})=>o.kind==='monitor' && o.settings[0]===slot)) {
      gl.deleteTexture(screen.tex); screens.delete(slot); root.S88VideoPlay?.unseen(slot);
      if(!screens.size && !visible.some(({o})=>o.kind==='monitor')) root.S88VideoPlay?.release();
    }
    if (!lamps.length && !visible.length && !casting.length) return;
    gl.activeTexture(gl.TEXTURE0);
    const through = visible.some(({o}) => o.kind!=='mirror' && o.kind!=='kaleidoscope' && o.kind!=='monitor');
    if (lamps.length || through || casting.length) {
      if (copy?.width!==w || copy.height!==h) { copy?.drop(); copy=target(w,h); }
    } else if (copy) { copy.drop(); copy=null; }
    const restore = () => { gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.viewport(0,0,w,h); };
    const grab = mask => {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,copy.fb);
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,mask,gl.NEAREST);
      restore();
    };
    if (copy) grab(gl.DEPTH_BUFFER_BIT);
    if(lamps.length){
      project ||= program(PROJECT);
      grab(gl.COLOR_BUFFER_BIT);
      const extent=Math.max(...lamps.map(o=>2*o.w*o.settings[1]*o.settings[3]));
      const V=root.S88Host?.pictures(),n=V?.width(Math.min(w,h*16/9,extent));
      if(V && shadow?.width!==n){shadow?.drop();shadow=target(n,n*9/16);}
      if(V) for(const o of lamps){
        const slot=o.settings[0],q=projector(o);
        const path=V.render(gl,'beam'+slot,n,shadow.height,V.channel(slot),V.time());
        if(!path) continue;
        if(path.pending) o.wake?.();
        f.scene(q.eye,q.to,q.lens,shadow,true);
        restore();
        gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
        pass(project,f,o,[0,0,1,1],{vp:q.lens.vp,tex:path.last});
        gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
      }
    }
    if (casting.length) {
      light ||= program(LIGHT);
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND);
      gl.blendFunc(gl.DST_COLOR,gl.SRC_ALPHA);
      for (const {o,bounds} of casting) pass(light,f,o,bounds,false);
      gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
    }
    // One reusable scene target at the largest visible aperture's resolution.
    let extent = 0;
    for (const q of visible) {
      const {o,bounds,distance} = q;
      q.reflected = o.kind==='monitor' ? !o.settings[1] : o.kind==='kaleidoscope' || o.kind==='mirror' || (!o.cells && Math.abs(local(o.model,f.eye)[2])<.74*distance);
      if (q.reflected) extent=Math.max(extent,(bounds[2]-bounds[0])*w,(bounds[3]-bounds[1])*h);
    }
    // The flat finder samples only phosphor. Keep valid sampler bindings
    // without drawing a reflection or copying the Room for it.
    if (!extent && !copy && !other) { other=target(1,1); restore(); }
    if (extent) {
      const n = Math.min(1536,Math.max(128,128*Math.ceil(extent/128)));
      if (other?.width!==n) { other?.drop(); other=target(n,n); }
    }
    // Far to near, a second pane sees the transmission of the first. An instrument
    // between them hides the far pane in just those pixels.
    // The pieces of a broken pane, one after another, share one look at what is behind them.
    let shard=false;
    for (const {o,bounds,reflected:reflect} of visible) {
      if (o.kind!=='kaleidoscope' && o.kind!=='mirror' && o.kind!=='monitor' && !(shard && o.cells)) grab(gl.COLOR_BUFFER_BIT);
      shard=!!o.cells;
      if (reflect) {
        const q=view(o,f.eye);
        // Only the sector between the mirrors can be seen. Include the maximum bevel
        // displacement and a texel of filtering at the edge of the captured region.
        const sector=o.kind==='kaleidoscope' && o.settings[1]===2 && local(o.model,f.eye)[2]>0;
        if (sector) {
          const n=other.width, a=o.settings[0]-Math.PI/3;
          const x=.5+.232*Math.cos(a), y=.5+.232*Math.sin(a), pad=.291;
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(Math.floor((x-pad)*n),Math.floor((y-pad)*n),Math.ceil(2*pad*n)+2,Math.ceil(2*pad*n)+2);
        }
        try { f.scene(q.eye,q.to,q.lens,other); }
        finally { if (sector) gl.disable(gl.SCISSOR_TEST); restore(); }
      }
      pass(glass,f,o,bounds,reflect);
    }
    gl.activeTexture(gl.TEXTURE0);
  }
  return { render, drop(){
    for(const screen of screens.values()) gl.deleteTexture(screen.tex);
    shadow?.drop(); if(project) gl.deleteProgram(project.p);
    copy?.drop(); other?.drop(); gl.deleteProgram(glass.p); if(light) gl.deleteProgram(light.p);
  }};
}

// Only shade the glass's screen rectangle. Fragments still intersect the actual planes in local space.
function boundsOf(f,o,cast=false) {
  const vp = root.S88TapeRoom.mul(f.lens.vp,o.model), eye=local(o.model,f.eye);
  if (o.kind==='monitor' && eye[2]<=0) return null;
  const end = eye[2]>0 ? 0 : -o.depth, tube=o.kind==='kaleidoscope';
  const half = o.kind==='lens' ? 3 : o.depth/2;
  const sun = f.lights.sun, m=o.model;
  // Eight corners of either the glass or the shaft of light from its face to
  // the floor. Include the penumbra even when the glass itself is off screen.
  const margin = cast ? 1+.04*(m[13]+o.w+o.h) : 0;
  let l=1,b=1,r=0,t=0,behind=0;
  for (const i of [-1,1]) for (const j of [-1,1]) for (const k of [-1,1]) {
    const x=i*(o.w+margin), y=j*(o.h+margin), z=cast ? 0 : tube ? end : k*half;
    const h=cast && k>0 ? Math.max(0,m[13]+x*m[1]+y*m[5])/sun[1] : 0;
    const at = (/** @type {number} */ a) => vp[a]*x+vp[a+4]*y+vp[a+8]*z+vp[a+12] -
      (h ? h*(f.lens.vp[a]*sun[0]+f.lens.vp[a+4]*sun[1]+f.lens.vp[a+8]*sun[2]) : 0);
    const w = at(3);
    if (w<.001) { ++behind; continue; }
    const u=.5+.5*at(0)/w,v=.5+.5*at(1)/w;
    l=Math.min(l,u); b=Math.min(b,v); r=Math.max(r,u); t=Math.max(t,v);
  }
  if (behind===8) return null;
  const bounds=behind ? [0,0,1,1] : [Math.max(0,l),Math.max(0,b),Math.min(1,r),Math.min(1,t)];
  if (bounds[0]>=bounds[2] || bounds[1]>=bounds[3]) return null; // beside the picture: nothing to draw, or to draw into
  return { o,bounds,distance:Math.hypot(...eye) };
}
/** @param {WebGL2RenderingContext} gl */
function draw(gl,frame) {
  if (!frame.lights.glass?.length || gl.isContextLost() || !frame.size[0] || !frame.size[1]) return;
  let renderer=cache.get(gl);
  if (!renderer) {
    renderer=make(gl); cache.set(gl,renderer);
    renderer.lost=() => cache.delete(gl);
    gl.canvas.addEventListener('webglcontextlost',renderer.lost,{once:true});
  }
  renderer.render(frame);
}
/** @param {WebGL2RenderingContext} gl */
function release(gl) {
  depths.delete(gl);
  const renderer=cache.get(gl);
  if (!renderer) return;
  gl.canvas.removeEventListener('webglcontextlost',renderer.lost);
  renderer.drop(); cache.delete(gl);
}
root.S88RoomOptics={draw,release,depthOf,view,projector,pieces,cells,LIES};
})(window);
