// LIGHT ON A DISPLAY (docs/DISPLAYS.md): kinds of display hardware, driven by lines, points and cells. None of them knows of a synth: a
// face (ui/kit/classics/*.js) says what is lit, and this says what that looks like on the glass.
//   const d = S88Display.make(kind, canvas, o)      W, H: the canvas's size in the panel's units (o.w, o.h). Null: nothing can be drawn
//     'raster'  a green tube that is written in lines from side to side: dots of o.dot units (1.7), hidden lines, words of 5 by 7 dots
//     'vector'  a tube whose beam draws: bright at corners and wherever it goes slowly, and it leaves an afterglow
//       d.show(draw, secs)      DRAW(pen) puts the light there, SECS after the last picture. True while light is still dying away
//         pen.line([x, y, x, y, …], level, { wide, shut })    as bright all along
//         pen.trace(the same)                                 the beam takes the same time from point to point: slow is bright
//         pen.dot(x, y, level, wide)    pen.cut([x, y, …], foot)   what is under a line, down to FOOT, is dark: it stands in front
//         pen.word(text, x, y, level, { at: 'start', 'middle' or 'end', size })
//     'leds'    dies behind smoked glass, o.cols by o.rows, red and green in each (both: amber), in o.steps levels
//     'grid'    vacuum fluorescent: dots in a grid, o.cols by o.rows (o.tall: only so far down), and o.segments, shapes that are there for good (path data, or { d, pen } for a line), behind a mesh
//       d.show(put, secs)       PUT(cells, segments) writes levels, 0 to 1: cells[2 * (col + row * cols)] and the second colour after it; segments[2 * (n + 1)] likewise
//     'sheet'   a sheet that glows evenly, and over it dark liquid crystal, square cells of o.dot units: the pen of a raster, and what it draws is dark. pen.glow: how bright the sheet is
//     'pipes'   rods of clear acrylic on a black board, each carrying light from its first end to its second: d.show(draw, secs), with
//         pen.rod(x, y, x, y, wide, level, [r, g, b])    a rod WIDE across, and an end of one where both points are the same. A later one lies on an earlier
//     'flips'   a board of discs, o.cols by o.rows, black on one side and painted on the other (o.inks: a colour for each row), that a magnet turns over: d.show(put, secs), PUT(cells) says which, 1 or 0
//     'neon'    tubes that glow as far up as they are driven: o.at: [[x, y], …] the top middle of each, o.wide by o.tall; PUT(cells) says how far, and how bright: cells[2 * n], cells[2 * n + 1]
//     'mask'    a colour tube, three guns behind a mask of holes: the pen of a vector, and pen.ink = [r, g, b] is the colour of what is drawn next (one array for each colour)
//     'plasma'  gas between crossed wires, square cells of o.dot units: the pen of a raster. A dot glows or it does not, and a half light is a pattern of dots
//         pen.area([x, y, …], foot, level)    on any tube: what is under a line, down to FOOT, is lit
//     'haze'    laser beams in smoke: pen.beam(x, y, x, y, level, [r, g, b]), seen as far along its way as it is strong, and only by the smoke. pen.air = [how thick, how far up, when],
//         pen.mote = [how much dust, when]; pen.part(x, y, w, h) a nozzle
//     'plates'  sheets of clear acrylic on their edges, lit from the foot (o.lean, o.thick): pen.plate(x, foot, wide, tall, up, level, [r, g, b]), cut at UP of its height, 0 to 1. A later
//         one stands before an earlier. pen.part(x, y, w, h) a length of the rail that they stand in
//     'panes', 'card', 'bars' and 'wires' are in ui/kit/display-boards.js
//     d.still = true: no afterglow, for a person who asks for less motion. d.off(): given back
//   S88Display.view(canvas, kind, o)         the same on a panel: { tick(key, moving, put, free), pause() }, drawn only when there is something to draw
//   S88Display.bulbs(canvas, { w, h, at: [[x, y], …], size })    small lamps with a thread that warms and cools: { show(levels, secs) }
//   S88Display.gas(wide, tall)               where in such a tube the light begins and ends, from its top: { low, high }
//   S88Display.house(kind, [x, y, w, h])     the housing round a display that is seen at X, Y, W by H: 'tube', 'scope', 'window', 'lens'
//   S88Display.dots(text)                    [[col, row], …] of a word in the 5 by 7 letters, and its width as .wide
//   S88Display.slide(ink), .slot(x, y, tall, ink), .cap(w, h, word, on, lit)     a fader and a key on the panel's metal, in a drawing
//   S88Display.ring(way, r), .tab(word, w, h), .hand(g, x, y, way, lit)     what a hand can take, as light on the glass: for an svg, and on a canvas.
//     One rule for them all: at rest a thin open ring or tab in the one blue, which hides nothing; full light only under the finger, the pointer or the
//     keyboard's focus. It stands beside what it moves, never over it, a finger's room (44 px) from the next and from the glass's edge
// The light is made in WebGL2 (one small context for each display that is on the page, given back with it); where there is none, flat.
// A display draws only when it is told to, and nobody is to tell it while it cannot be seen (ui/kit/true-lamps.js, pace).
(function (/** @type {any} */ root) {
'use strict';
const doc = root.document, clamp = (/** @type {number} */ v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), f = (/** @type {number} */ v) => String(Math.round(v * 10) / 10);

// ======================================================================= the letters that are made of dots: a row of five is one sign, 0 to v
const FONT = /** @type {Record<string, string>} */ ({ A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'sihhhis', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhf', H: 'hhhvhhh', I: 'e44444e', J: '72222ic', K: 'hikokih', L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih', S: 'fgge11u', T: 'v444444', U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllla', X: 'hha4ahh', Y: 'hhha444', Z: 'v1248gv',
  0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c', '.': '00000cc', '-': '000v000', '/': '01248g0', ':': '0cc0cc0', '+': '044v440', '%': 'op248j3', '#': 'aavavaa', ' ': '0000000' });
/** @param {string} text @returns {any} */
const spelt = /** @type {Map<string, any>} */ (new Map());
function dots(/** @type {string} */ text) { let l = spelt.get(text); if (!l) { if (spelt.size > 300) spelt.clear(); spelt.set(text, l = spell(text)); } return l; }
/** @param {string} text @returns {any} */
function spell(text) { const out = /** @type {any} */ ([]); let x = 0; for (const ch of String(text).toUpperCase()) { const g = FONT[ch] || FONT['-'], thin = ch === '.' || ch === ':' ? 1 : 0; for (let r = 0; r < 7; ++r) { const v = parseInt(g[r], 32); for (let c = 0; c < 5; ++c) if (v >> (4 - c) & 1) out.push([x + c - thin, r]); } x += ch === '.' || ch === ':' ? 3 : 6; } out.wide = Math.max(0, x - 1); return out; }

// ======================================================================= the light, in WebGL2
const HEAD = '#version 300 es\nprecision highp float;\n', QUAD = HEAD + 'out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1); uv=p; gl_Position=vec4(p*2.-1.,0,1); }';
const NOISE = 'float grain(vec2 p){ return fract(sin(dot(floor(p),vec2(12.9898,78.233)))*43758.5453); }\n';
const SHADERS = /** @type {Record<string, string[]>} */ ({
  // a piece of the beam's way: how much of it falls on a place, worked out exactly, so two that meet are as bright as one that goes on
  beam: [HEAD + `in vec4 seg; in vec2 e; uniform vec2 box; out vec2 xy; flat out vec3 q; void main(){ vec2 d=seg.zw-seg.xy; float l=length(d); vec2 t=l>1e-4?d/l:vec2(1,0), n=vec2(-t.y,t.x); float r=3.2*e.y; float a=(gl_VertexID&1)==0?-r:l+r, b=(gl_VertexID>>1)==0?-r:r; xy=vec2(a,b); q=vec3(l,e); vec2 p=(seg.xy+t*a+n*b)/box; gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1); }`,
    HEAD + `in vec2 xy; flat in vec3 q; uniform vec3 ink; out vec4 o; float erf(float x){ float s=sign(x), a=abs(x); x=1.+(.278393+(.230389+.078108*(a*a))*a)*a; x*=x; return s-s/(x*x); } void main(){ float s=q.z, k=.70711/s, along=q.x<.001?exp(-xy.x*xy.x*k*k)/(2.5066*s):(erf(xy.x*k)-erf((xy.x-q.x)*k))*.5/q.x; o=vec4(ink*(q.y*along*exp(-xy.y*xy.y*k*k)/(2.5066*s)),1); }`],
  cut: [HEAD + 'in vec2 at; uniform vec2 box; void main(){ gl_Position=vec4(at.x/box.x*2.-1.,1.-at.y/box.y*2.,0,1); }', HEAD + 'out vec4 o; uniform float left; uniform vec3 ink; void main(){ o=vec4(ink,left); }'],
  keep: [QUAD, HEAD + 'in vec2 uv; uniform sampler2D now,was; uniform float k; out vec4 o; void main(){ o=vec4(max(texture(now,uv).rgb,texture(was,uv).rgb*k-.0012),1); }'],
  blur: [QUAD, HEAD + 'in vec2 uv; uniform sampler2D now; uniform vec2 by; out vec4 o; void main(){ vec3 a=texture(now,uv).rgb*.2270; a+=(texture(now,uv+by*1.3846).rgb+texture(now,uv-by*1.3846).rgb)*.3162; a+=(texture(now,uv+by*3.2308).rgb+texture(now,uv-by*3.2308).rgb)*.0703; o=vec4(a,1); }'],
  vector: [QUAD, HEAD + NOISE + `in vec2 uv; uniform sampler2D now,near,far; uniform vec2 box,px; uniform vec3 tint,hot; out vec4 o; void main(){ vec2 c=uv*2.-1.; vec2 u=uv; float l=texture(now,u).r, h=texture(near,u).r, w=texture(far,u).r, g=grain(uv*px/1.6);
    float edge=1.-.5*dot(c*c,c*c); vec3 glass=tint*vec3(.026,.018,.016)*(.55+.45*edge)*(.9+.2*g); vec3 col=glass+tint*(l*(1.05+.12*g)+h*.55+w*.75)+hot*smoothstep(.45,2.4,l)*.9; o=vec4(1.-exp(-col*1.35),1); o.rgb=pow(o.rgb,vec3(.94)); }`],
  raster: [QUAD, HEAD + NOISE + `in vec2 uv; uniform sampler2D now,near,far; uniform vec2 res,px; uniform vec3 tint,hot; out vec4 o; void main(){ vec2 c=uv*2.-1., g=uv*res; float row=floor(g.y), y=fract(g.y)-.5, l=0.; for(int i=-1;i<=1;++i){ float t=texture(now,vec2(g.x,row+float(i)+.5)/res).r, s=.27+.10*min(t,1.2), d=y-float(i); l+=t*exp(-d*d/(2.*s*s)); }
    float h=texture(near,uv).r, w=texture(far,uv).r, n=grain(uv*px/1.5), line=.72+.28*cos(6.2832*y), edge=1.-.55*dot(c*c,c*c); vec3 glass=tint*vec3(.024,.030,.024)*edge*(.80+.20*n)*(.6+.55*line);
    vec3 col=glass+tint*(l*1.18*(.93+.14*n)+(h*.42+w*.55)*(.55+.45*line))+hot*smoothstep(.7,1.9,l)*.55; o=vec4(1.-exp(-col*1.3),1); }`],
  // (light behind liquid crystal: what is written is dark, and throws a little shade on the sheet behind it)
  sheet: [QUAD, HEAD + NOISE + `in vec2 uv; uniform sampler2D now; uniform vec2 res,px; uniform vec3 tint; uniform float glow; out vec4 o; float of(vec2 id){ return smoothstep(.10,.85,texelFetch(now,ivec2(clamp(id,vec2(0),res-1.)),0).r); }
    void main(){ vec2 g=uv*res, id=floor(g), q=abs(g-id-.5); float aa=.9*res.x/px.x, cell=smoothstep(.47+aa,.47-aa,max(q.x,q.y)), dark=of(id)*mix(.45,1.,cell); vec2 s=uv+vec2(-.8,1.1)/res; float shade=smoothstep(.10,.85,texture(now,s).r); vec2 c=uv*2.-1.;
    float n=grain(uv*px/1.6), sheet=(1.-.13*dot(c*c,c*c))*(.985+.03*n)*(1.-.035*(1.-cell)); vec3 base=tint*glow*sheet+vec3(.030,.034,.034); vec3 ink=vec3(.022,.060,.070)+tint*glow*.035; o=vec4(mix(base*(1.-.26*shade),ink,dark*.95),1); }`],
  board: [QUAD, HEAD + NOISE + `in vec2 uv; uniform vec2 px; out vec4 o; void main(){ vec2 c=uv*2.-1.; float n=grain(uv*px/1.4), m=grain(uv*px/5.); vec3 col=vec3(.020,.022,.023)*(1.15-.35*dot(c*c,c*c)*.5)*(.80+.28*n+.12*m)+vec3(.012)*smoothstep(1.6,0.,length(c-vec2(-.7,.9))); o=vec4(col,1); }`],
  // (a rod: its own body, clear and with the room in it; the light in it, and what of it falls on the board)
  rod: [HEAD + `in vec4 seg; in vec2 e; in vec3 ink; uniform vec2 box; out vec2 xy; flat out vec3 q; flat out vec3 c; flat out vec2 n; void main(){ vec2 d=seg.zw-seg.xy; float l=length(d); vec2 t=l>1e-4?d/l:vec2(1,0); n=vec2(-t.y,t.x); float r=e.x*.5+max(9.,e.x*2.6); float a=(gl_VertexID&1)==0?-r:l+r, b=(gl_VertexID>>1)==0?-r:r; xy=vec2(a,b); q=vec3(l,e.x*.5,e.y); c=ink; vec2 p=(seg.xy+t*a+n*b)/box; gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1); }`,
    HEAD + `in vec2 xy; flat in vec3 q; flat in vec3 c; flat in vec2 n; uniform float zoom; out vec4 o; void main(){ float x=clamp(xy.x,0.,q.x), d=length(vec2(xy.x-x,xy.y)), w=q.y, aa=.7/zoom, body=smoothstep(w+aa,w-aa,d), u=clamp(xy.y/w,-1.,1.), k=q.x>.01?x/q.x:1.;
    vec3 N=vec3(n*u,sqrt(max(0.,1.-u*u))); float shine=pow(max(dot(N,normalize(vec3(-.45,-.62,.64))),0.),18.), rim=pow(abs(u),3.); vec3 clear_=vec3(.050,.056,.058)*(.55+.9*rim)+vec3(.42)*shine*.62;
    float carried=mix(1.12,.72,k), end_=q.x>.01?smoothstep(w*1.5,0.,q.x-xy.x):1.; float core=exp(-u*u*9.); vec3 lit=c*q.z*(carried*(.40+.95*rim+.75*core)+.9*end_)+vec3(1.)*q.z*(.20*core*carried+.42*end_*(1.-.6*rim)); float far=max(0.,d-w), halo=exp(-far/(w*.55+1.6))*.34+exp(-far/(w*1.5+4.))*.10; float fade=smoothstep(max(9.,w*5.2),0.,far);
    vec3 on=1.-exp(-(clear_+lit)*1.35); o=vec4(on*body+(1.-exp(-c*q.z*halo*fade*1.3))*(1.-body),body*.97); }`],
  // (three guns behind a mask: a dot of the screen is of one colour, and only its own gun can reach it. Towards the corners the three no longer quite meet)
  mask: [QUAD, HEAD + NOISE + `in vec2 uv; uniform sampler2D now,near,far; uniform vec2 box,px; out vec4 o; const mat3 P=mat3(1.,.10,.05, .20,1.,.16, .22,.34,1.);
    void main(){ vec2 c=uv*2.-1.; float zoom=px.x/box.x, d=max(1.62,2.7/zoom); vec2 p=uv*box/d; float r=p.y/.866, q=p.x-r*.5, s=-q-r, a=round(q), b=round(r), e=round(s); vec3 off=abs(vec3(a-q,b-r,e-s)); if(off.x>off.y&&off.x>off.z) a=-b-e; else if(off.y>off.z) b=-a-e;
    vec2 v=vec2(q-a+(r-b)*.5,(r-b)*.866); int gun=int(mod(a-b+300.,3.)); vec2 at=vec2((a+b*.5)*d,b*.866*d)/box, lean=c*dot(c,c)*(gun==0?.55:gun==2?-.55:0.)/box; float l=texture(now,at+lean)[gun], aa=.55/(d*zoom), dot_=smoothstep(.43+aa,.43-aa,length(v)), n=grain(uv*px/1.4);
    float edge=1.-.42*dot(c*c,c*c); vec3 glass=vec3(.020,.021,.023)*edge*(.85+.2*n)*(.55+.9*dot_); vec3 col=glass+P[gun]*dot_*(l*3.+max(0.,l-.8)*1.2)+vec3(1.)*dot_*smoothstep(.9,2.2,l)*.5+texture(near,uv).rgb*.36+texture(far,uv).rgb*.40; o=vec4(1.-exp(-col*1.3),1); }`],
  // (gas between two sheets of glass, wires up one and across the other: where two cross it glows or it does not, and a half light is every other dot)
  plasma: [QUAD, HEAD + NOISE + `in vec2 uv; uniform sampler2D now,near,far; uniform vec2 res,px; out vec4 o; float half_(vec2 a){ a=floor(a); return fract(a.x*.5+a.y*a.y*.75); } float order(vec2 a){ return half_(a*.5)*.25+half_(a); }
    void main(){ vec2 g=uv*res, id=floor(g), q=g-id-.5, c=uv*2.-1.; float l=texelFetch(now,ivec2(clamp(id,vec2(0),res-1.)),0).r, on=smoothstep(-.05,.05,l-(.14+.72*(order(id)+.03))), r=length(q), n=grain(uv*px/1.5), edge=1.-.25*dot(c*c,c*c);
    vec2 w=smoothstep(.13,.05,abs(q)); vec3 base=vec3(.021,.014,.011)*edge*(.85+.25*n)+vec3(.030,.017,.010)*max(w.x,w.y)*.55; float h=texture(near,uv).r, f_=texture(far,uv).r; vec3 gas_=vec3(1.,.27,.055);
    vec3 col=base+on*(gas_*exp(-r*r*7.5)*1.75+vec3(1.,.66,.30)*smoothstep(.36,.06,r)*.62)+gas_*(h*.20+f_*.34); o=vec4(1.-exp(-col*1.45),1); }`],
  // (smoke, as it hangs now, made once for a picture and looked up by all that go through it: AIR is how thick, how far up it is blown, and when)
  smoke: [QUAD, HEAD + `in vec2 uv; uniform vec2 box; uniform vec3 air; out vec4 o; float at(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(at(i),at(i+vec2(1,0)),f.x),mix(at(i+vec2(0,1)),at(i+vec2(1,1)),f.x),f.y); } float cloud(vec2 p){ float a=0., k=.5; for(int i=0;i<4;++i){ a+=k*n(p); p=p*2.03+vec2(17.3,9.1); k*=.5; } return a; }
    void main(){ vec2 p=uv*box/box.y; float t=air.z; vec2 w=vec2(cloud(p*2.6+vec2(0,-t*.21)),cloud(p*2.6+vec2(5.2,-t*.17))); float c=cloud(p*3.1+w*1.5+vec2(0,-t*.30)), mid=exp(-pow((uv.x-.5)*2.4,2.)), up=smoothstep(air.y+.28,air.y-.22,uv.y); o=vec4(clamp(.30+(c-.42)*(1.1+1.5*air.x)+air.x*.75*mid*up*(.4+c),.05,1.6)); }`],
  air: [QUAD, HEAD + NOISE + `in vec2 uv; uniform sampler2D now; uniform vec2 px; uniform vec3 lit; out vec4 o; void main(){ float s=texture(now,uv).r; vec2 c=uv*2.-1.; vec3 col=vec3(.010,.012,.013)*(1.1-.3*dot(c*c,c*c))+(lit*.20+vec3(.055,.062,.066))*s*s; col*=.93+.14*grain(uv*px/1.5); o=vec4(col,1); }`],
  // (a beam: it is seen only by what it meets, and each stretch of smoke leaves less of it, so a strong one is seen further)
  laser: [HEAD + `in vec4 seg; in vec2 e; in vec3 ink; uniform vec2 box; out vec2 xy; out vec2 uv; flat out vec2 q; flat out vec3 c; void main(){ vec2 d=seg.zw-seg.xy; float l=length(d); vec2 t=d/max(l,1e-3), n=vec2(-t.y,t.x); float r=7.+e.x*3.; float a=(gl_VertexID&1)==0?-r:l+r, b=(gl_VertexID>>1)==0?-r:r; xy=vec2(a,b); q=vec2(l,e.y); c=ink; vec2 p=(seg.xy+t*a+n*b)/box; uv=vec2(p.x,1.-p.y); gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1); }`,
    HEAD + NOISE + `in vec2 xy, uv; flat in vec2 q; flat in vec3 c; uniform sampler2D now; uniform vec2 box; uniform vec3 mote; out vec4 o; void main(){ float x=xy.x/q.x, h=q.y, s=texture(now,uv).r, y=abs(xy.y); if(h<.004) discard; float on=x<0.?0.:min(1.7,.62*exp(4.6*(h-x)))*smoothstep(0.,.10,h)*smoothstep(1.03,.97,x), wide=.95+x*.7, core=exp(-y*y/(2.*wide*wide)), halo=exp(-y/2.4)*.13;
    vec2 g=uv*box/2.6+vec2(0,-mote.y*9.); float dust=step(.985-.05*mote.x,grain(g))*mote.x*(.5+.5*sin(mote.y*17.+grain(g+7.)*40.)); vec3 col=c*on*(core*(.30+1.15*s)+halo*s)+vec3(1.)*on*core*(smoothstep(.75,1.7,on)*.42+dust*1.5); float mouth=exp(-dot(xy,xy)*.09)*smoothstep(0.,.3,h); col+=c*mouth*(.35+.9*h)+vec3(1.)*mouth*mouth*h*.7; o=vec4(1.-exp(-col*1.35),0); }`],
  // (a sheet of clear acrylic on its edge, light let in at its foot: it is seen where the light gets out, at the edges and wherever it has been cut)
  plate: [HEAD + `in vec4 seg; in vec2 e; in vec3 ink; uniform vec2 box; uniform float lean; out vec2 xy; flat out vec4 q; flat out vec3 c; void main(){ float m=9.; vec2 u=vec2((gl_VertexID&1)==0?-m:seg.z+m,(gl_VertexID>>1)==0?-m:seg.w+m); xy=u; q=vec4(seg.zw,e); c=ink; vec2 p=(seg.xy+vec2(u.x,-u.y-u.x*lean))/box; gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1); }`,
    HEAD + `in vec2 xy; flat in vec4 q; flat in vec3 c; uniform float zoom,thick; out vec4 o; void main(){ float aa=.8/zoom, w=q.x, h=q.y, lev=q.z*h, l=q.w; vec2 a=min(xy,vec2(w,h)-xy); float in_=smoothstep(-aa,aa,min(a.x,a.y)), v=clamp(xy.y/h,0.,1.), fall=1.15-.45*v;
    float side=smoothstep(thick+aa,thick-aa,w-xy.x)*in_, top=smoothstep(thick*.62+aa,thick*.62-aa,h-xy.y)*in_, rest=smoothstep(.9+aa,.9-aa,min(xy.x,xy.y))*in_, cut_=smoothstep(lev+aa,lev-aa,xy.y)*in_, d=xy.y-lev, line=exp(-d*d/1.9)*in_, glow=exp(-abs(d)/4.5)*in_;
    float shine=in_*.018*(1.+smoothstep(.55,.0,abs(fract((xy.x+xy.y*.55)/w)-.5)*4.)); vec3 col=vec3(.75,.85,.9)*shine+c*l*(cut_*(.05+.20*pow(clamp(xy.y/max(lev,1.),0.,1.),2.2))+line*1.55+glow*.22+side*.62*fall+top*.42+rest*.16)+vec3(1.)*l*(line*.42+side*top*.5+side*.05); float gone=in_*(.17+.35*side)+line*.35; o=vec4(1.-exp(-col*1.4),gone); }`],
  // (a part of the kit's own, rendered, laid where the light comes out of it)
  part: [HEAD + `in vec4 seg; uniform vec2 box; out vec2 t; void main(){ vec2 u=vec2(gl_VertexID&1,gl_VertexID>>1); t=u; vec2 p=(seg.xy+u*seg.zw)/box; gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1); }`, HEAD + `in vec2 t; uniform sampler2D art; out vec4 o; void main(){ vec4 a=texture(art,t); o=vec4(a.rgb*a.a,a.a); }`],
  flips: [QUAD, HEAD + `in vec2 uv; uniform sampler2D now,inks,art; uniform vec2 res,px; out vec4 o; void main(){ vec2 g=vec2(uv.x,1.-uv.y)*res, id=floor(g), q=g-id; float a=texelFetch(now,ivec2(id),0).r*8., f=floor(a), pit=px.x/res.x; vec2 t=clamp(q,.02,.98); float lod=max(0.,log2(60./pit)-.35);
    vec2 v=mix(textureLod(art,vec2((f+t.x)/9.,t.y),lod).rg,textureLod(art,vec2((min(8.,f+1.)+t.x)/9.,t.y),lod).rg,a-f); vec3 ink=texelFetch(inks,ivec2(0,int(id.y)),0).rgb; vec2 c=uv*2.-1.; float lamp=1.04-.16*dot(c*c,c*c)*.5+.05*(uv.y-uv.x); o=vec4((ink*v.r*1.06+vec3(.90,.93,.96)*v.g*.82)*lamp,1); }`],
  leds: [QUAD, HEAD + NOISE + `in vec2 uv; uniform sampler2D now; uniform vec2 res,px; out vec4 o; const vec3 A=vec3(1.,.075,.028), B=vec3(.26,1.,.05); vec3 of(vec2 v){ return A*v.r*1.05+B*v.g*.86; }
    void main(){ vec2 g=vec2(uv.x,1.-uv.y)*res, id=floor(g), q=g-id-.5; vec2 at=(id+.5)/res; vec2 v=texelFetch(now,ivec2(id),0).rg; float pit=px.x/res.x, r=length(q), aa=1.1/pit, die=smoothstep(.37+aa,.37-aa,r), cup=smoothstep(.45+aa,.45-aa,r);
    vec3 haze=of(textureLod(now,g/res,1.6).rg)*.10+of(textureLod(now,g/res,3.1).rg)*.085; float n=grain(uv*px/1.3);
    vec3 body=vec3(.0125,.0115,.0115)*(.86+.28*n); vec3 off=mix(vec3(.030,.024,.022),vec3(.060,.050,.046),smoothstep(.5,-.45,q.y+q.x*.6))*die + vec3(.10,.09,.085)*smoothstep(.13,.02,length(q-vec2(-.13,-.15)))*.42; float ring=cup-die;
    vec3 lit=of(v); float m=max(v.r,v.g); vec3 on=lit*(1.45-1.9*r*r)*die + mix(lit,vec3(1.,.86,.62)*m,.42)*smoothstep(.26,.0,r)*m*.75; vec3 col=body*(1.-ring*.55)+off*(1.-m*.7)+on+lit*(1.-die)*exp(-r*r*7.)*.42+haze; o=vec4(1.-exp(-col*1.5),1); }`],
  grid: [QUAD, HEAD + NOISE + `in vec2 uv; uniform sampler2D now,mask,which,level; uniform vec2 res,px,box; uniform float segs,tall; out vec4 o; const vec3 A=vec3(.16,1.12,.92), B=vec3(1.1,.40,.09); vec3 of(vec2 v){ return A*v.r+B*v.g; }
    void main(){ vec2 t=vec2(uv.x,1.-uv.y), a=vec2(t.x,t.y/tall), g=a*res, id=floor(g), q=abs(g-id-.5); float in_=step(a.y,1.); vec2 v=texelFetch(now,ivec2(min(id,res-1.)),0).rg*in_; float pit=px.x/res.x, aa=.9/pit, d=max(q.x,q.y), dot_=in_*smoothstep(.37+aa,.37-aa,d)*smoothstep(.50,.44,length(q)); 
    float n=grain(uv*px/1.2), vig=1.-.35*dot(uv*2.-1.,uv*2.-1.)*.5; vec3 base=vec3(.0085,.0115,.0125)*vig*(.9+.2*n), off=vec3(.0135,.0195,.0195); vec3 col=base+off*dot_*.75;
    vec3 lit=of(v); col+=lit*dot_*(1.02+.10*n)+mix(lit,vec3(max(v.r,v.g)),.55)*dot_*max(v.r,v.g)*.30;
    vec3 haze=of(textureLod(now,a,1.2).rg)*.085+of(textureLod(now,a,2.4).rg)*.085+of(textureLod(now,a,3.6).rg)*.07; col+=haze*mix(smoothstep(1.12,1.,a.y),1.,in_);
    if(segs>0.){ float m=texture(mask,t).r; vec2 w=texture(which,t).rg; float i=floor(w.r*255.+.5); vec2 e=texelFetch(level,ivec2(int(i),0),0).rg; vec3 s=of(e); col+=s*(textureLod(mask,t,2.6).r*.20+textureLod(mask,t,4.).r*.26)*(1.-m); col=mix(col,base+off+s*(1.06+.1*n)+vec3(max(e.r,e.g))*.26,m); }
    vec2 p=uv*px; float zoom=px.x/box.x; vec2 h=p/(3.1*zoom); h.x+=mod(floor(h.y),2.)*.5; vec2 k=abs(fract(h)-.5); float mesh=smoothstep(.36,.5,max(k.x,k.y)); col*=1.-.24*mesh; float y=t.y*box.y, wire=0.; for(int i=0;i<4;++i){ float at=box.y*(float(i)+.6)/4.; wire+=smoothstep(.75,.25,abs(y-at)); } col=col*(1.-wire*.30)+vec3(.050,.030,.018)*wire; o=vec4(1.-exp(-col*1.55),1); }`],
});
/** @param {any} gl @param {string} name */
function program(gl, name) {
  const p = gl.createProgram(); SHADERS[name].forEach((text, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + gl.getShaderInfoLog(s)); gl.deleteShader(s); });
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + gl.getProgramInfoLog(p)); const at = /** @type {any} */ ({}); return { p, was: /** @type {Record<string, any>} */ ({}), u: (/** @type {string} */ k) => (k in at ? at[k] : (at[k] = gl.getUniformLocation(p, k))), a: (/** @type {string} */ k) => gl.getAttribLocation(p, k) };
}
const texture = (/** @type {any} */ gl, /** @type {any[]} */ of, smooth = true, mip = false) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (of) gl.texImage2D(gl.TEXTURE_2D, 0, ...of); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
/** what is common to a tube and to cells: the context, the canvas's size in pixels, one pass
 * @param {any} cv @param {any} o @param {(gl: any) => any} build @param {(gl: any, it: any, pass: any, arg: any, secs: number, N: any) => boolean} paint @param {number=} tail how many seconds what was there can still be seen */
function glass(cv, o, build, paint, tail = 0) {
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) return null;
  let it = /** @type {any} */ (null), lost = -1; const N = { still: false, frames: 0, dirty: true, broken: false, tail, show, off, gl }; // (BROKEN: this browser cannot make the glass after all, and nothing was drawn)
  function missing() {
    it = null;
    N.dirty = true;
    const now = root.performance.now();
    if (lost < 0) lost = now;
    N.broken = now - lost >= 1000;
    return false;
  }
  const away = (/** @type {Event} */ e) => { e.preventDefault(); missing(); };
  const back = () => { lost = -1; it = null; N.dirty = true; N.broken = false; };
  cv.addEventListener('webglcontextlost', away);
  cv.addEventListener('webglcontextrestored', back);
  // (as many pixels as the screen has there, and no more than a large phone's screen: past that nobody sees it)
  let room = [o.w * (root.devicePixelRatio || 1), o.h * (root.devicePixelRatio || 1)]; const told = new root.ResizeObserver((/** @type {any[]} */ [q]) => { const d = root.devicePixelRatio || 1, b = q.contentRect; if (b.width) { room = [b.width * d, b.height * d]; N.dirty = true; } }); told.observe(cv);
  function sized() { const k = Math.min(1, Math.sqrt((o.most || 1.5e6) / (room[0] * room[1]))), w = Math.max(8, Math.round(room[0] * k)), h = Math.max(8, Math.round(room[1] * k)); if (Math.abs(cv.width - w) < 2 && Math.abs(cv.height - h) < 2 && it) return; cv.width = w; cv.height = h; if (it) it.sized?.(); N.dirty = true; }
  /** a number or a few, for a program: said to the driver only when it is not what it was, since every word to it costs */
  const say = (/** @type {any} */ q, /** @type {string} */ k, /** @type {any} */ v) => { const old = q.was[k]; if (typeof v === 'number') { if (old === v) return; q.was[k] = v; gl.uniform1f(q.u(k), v); return; } if (old && old.length === v.length && v.every((/** @type {number} */ x, /** @type {number} */ i) => x === old[i])) return; q.was[k] = v; const at = q.u(k); if (v.length === 2) gl.uniform2f(at, v[0], v[1]); else gl.uniform3f(at, v[0], v[1], v[2]); };
  const pass = (/** @type {any} */ q, /** @type {any} */ to, /** @type {Record<string, any>} */ set) => {
    gl.useProgram(q.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.b : null); gl.viewport(0, 0, to ? to.w : cv.width, to ? to.h : cv.height); let unit = 0;
    for (const k in set) { const v = set[k], at = q.u(k); if (at == null) continue; if (typeof v === 'number' || Array.isArray(v)) say(q, k, v); else { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.t || v); if (q.was[k] !== unit) gl.uniform1i(at, q.was[k] = unit); ++unit; } }
    gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  function show(/** @type {any} */ arg, secs = 0.033) {
    if (lost >= 0 || gl.isContextLost()) return missing();
    sized();
    if (!it) {
      try { it = build(gl); }
      catch (e) {
        if (gl.isContextLost()) return missing();
        N.broken = true;
        root.S88Faults?.warn('a display', e);
        return false;
      }
      if (gl.isContextLost()) return missing();
    }
    ++N.frames;
    N.dirty = false;
    return paint(gl, it, pass, arg, Math.min(0.5, secs), N);
  }
  function off() { told.disconnect(); cv.removeEventListener('webglcontextlost', away); cv.removeEventListener('webglcontextrestored', back); gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  return N;
}
const WHITE = [1, 1, 1], NONE = [0, 0, 0];
const LOOK = /** @type {Record<string, any>} */ ({
  raster: { tint: [0.13, 1.0, 0.36], hot: [0.62, 0.9, 0.62], fades: 0.16, wide: 0.62 },
  sheet: { tint: [0.46, 0.86, 0.76], hot: [0, 0, 0], fades: 0.075, wide: 0.62, paper: '#6cc9b8', ink: [0.05, 0.13, 0.15] },
  mask: { tint: [1, 1, 1], hot: [0, 0, 0], fades: 0.05, wide: 1.3, paper: '#0b0c0e' },
  plasma: { tint: [1, 0.34, 0.08], hot: [0, 0, 0], fades: 0.03, wide: 0.62, paper: '#0c0806' },
  vector: { tint: [1.0, 0.56, 0.13], hot: [0.55, 0.62, 0.45], fades: 0.085, wide: 0.62 },
});
/** a tube, or what is written on as one is: 'raster', 'vector', 'mask', 'sheet', 'plasma' @param {any} cv @param {string} kind @param {any} o */
function tube(cv, kind, o) {
  const L = { ...LOOK[kind], ...o }, dot = o.dot || 1.7, colour = kind === 'mask', raster = kind !== 'vector' && !colour, sheet = kind === 'sheet'; let segs = new Float32Array(24576), cuts = new Float32Array(16384), n = 0, m = 0, ops = /** @type {any[]} */ ([]);
  /** room for that many numbers, as much again when it is full: a line that had none would not be drawn, and one behind it would show through */
  const roomy = (/** @type {Float32Array} */ a, /** @type {number} */ need) => { if (need <= a.length) return a; const b = new Float32Array(Math.max(need, a.length * 2)); b.set(a); return b; };
  const seg = (/** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ x1, /** @type {number} */ y1, /** @type {number} */ e, /** @type {number} */ s) => { if (!(e > 0)) return; segs = roomy(segs, 6 * n + 6); const last = ops[ops.length - 1]; if (last && last.beam && last.ink === pen.ink) ++last.n; else ops.push({ beam: true, from: n, n: 1, ink: pen.ink }); let i = 6 * n++; segs[i++] = x0; segs[i++] = y0; segs[i++] = x1; segs[i++] = y1; segs[i++] = e; segs[i] = s; };
  const kept = /** @type {Map<string, { key: any, a: Float32Array, c: Float32Array, l: any[] }>} */ (new Map()), join = (/** @type {any} */ q) => { const last = ops[ops.length - 1]; if (q.beam && last && last.beam && last.ink === q.ink) last.n += q.n; else ops.push({ ...q }); }, least = raster ? dot * 0.42 : 0, W = (/** @type {any} */ q) => Math.max(least, q || L.wide), ROOT = 2.5066;
  const pen = {
    w: o.w, h: o.h, dot, glow: 1, /** (one array for each colour: what is drawn with the same one goes to the glass in one piece) */ ink: WHITE,
    /** what stands still: drawn by DRAW once, and copied until KEY is another: its lines and what is dark under them, in the order that they were drawn in */
    keep(/** @type {string} */ name, /** @type {any} */ key, /** @type {() => void} */ draw) {
      let k = kept.get(name); if (!k || k.key !== key) { const n0 = n, m0 = m, all = ops; ops = []; draw(); k = { key, a: segs.slice(6 * n0, 6 * n), c: cuts.slice(2 * m0, 2 * m), l: ops.map(q => ({ ...q, from: q.from - (q.beam ? n0 : m0) })) }; kept.set(name, k); const made = ops; ops = all; made.forEach(join); return; }
      const n0 = n, m0 = m; segs = roomy(segs, 6 * n + k.a.length); segs.set(k.a, 6 * n); n += k.a.length / 6; cuts = roomy(cuts, 2 * m + k.c.length); cuts.set(k.c, 2 * m); m += k.c.length / 2; for (const q of k.l) join({ ...q, from: q.from + (q.beam ? n0 : m0) }); },
    line(/** @type {ArrayLike<number>} */ p, level = 1, /** @type {any} */ q = {}) { const s = W(q.wide), l = p.length, end = q.shut ? l : l - 2; for (let i = 0; i < end; i += 2) { const j = (i + 2) % l, d = Math.hypot(p[j] - p[i], p[j + 1] - p[i + 1]); seg(p[i], p[i + 1], p[j], p[j + 1], level * Math.max(d, 0.01) * s * ROOT, s); } },
    trace(/** @type {ArrayLike<number>} */ p, level = 1, /** @type {any} */ q = {}) { const s = W(q.wide), l = p.length, end = q.shut ? l : l - 2; let all = 0; for (let i = 0; i < end; i += 2) { const j = (i + 2) % l; all += Math.hypot(p[j] - p[i], p[j + 1] - p[i + 1]); } const mean = q.pace || all / (end / 2); for (let i = 0; i < end; i += 2) { const j = (i + 2) % l; seg(p[i], p[i + 1], p[j], p[j + 1], level * mean * s * ROOT, s); } },
    dot_(/** @type {number} */ x, /** @type {number} */ y, level = 1, wide = 0) { const s = W(wide); seg(x, y, x, y, level * s * s * ROOT * ROOT, s); },
    cut(/** @type {ArrayLike<number>} */ p, /** @type {number} */ foot, left = 1) { const from = m; cuts = roomy(cuts, 2 * m + 2 * p.length); for (let i = 0, j = 2 * m; i < p.length; i += 2, m += 2) { cuts[j++] = p[i]; cuts[j++] = p[i + 1]; cuts[j++] = p[i]; cuts[j++] = foot; } ops.push({ from, n: m - from, left, ink: NONE }); },
    /** what is under a line, down to FOOT, is lit so much */
    area(/** @type {ArrayLike<number>} */ p, /** @type {number} */ foot, level = .3) { pen.cut(p, foot, 0); ops[ops.length - 1].ink = pen.ink.map((/** @type {number} */ v) => v * level); },
    word(/** @type {string} */ text, /** @type {number} */ x, /** @type {number} */ y, level = 1, /** @type {any} */ q = {}) {
      if (raster) { const l = dots(text), d = dot, a = o.w / Math.round(o.w / d), b = o.h / Math.round(o.h / d), x0 = Math.round(x / a - (q.at === 'middle' ? l.wide / 2 : q.at === 'end' ? l.wide : 0)), y0 = Math.round(y / b); /* (in whole dots of the glass, of which there is a whole number) */ const s = d * (kind === 'plasma' ? 0.3 : 0.52); /* (gas has no half light: what spilled over would be a dot of its own) */ for (const [c, r] of l) { const X = (x0 + c + 0.5) * a, Y = (y0 + r - 6.5) * b; seg(X, Y, X, Y, level * 1.05 * s * s * ROOT * ROOT, s); } return; }
      const s = W(q.wide || (colour ? 0.9 : 0.5)); for (const l of written(text, q.size || 10, q.at || 'start')) if (l.length === 4 && Math.hypot(l[2] - l[0], l[3] - l[1]) < 1) seg(x + l[0], y + l[1], x + l[0], y + l[1], level * 3 * s * s * ROOT * ROOT, s); /* (a full stop: the beam stays) */ else for (let i = 0; i + 3 < l.length; i += 2) seg(x + l[i], y + l[i + 1], x + l[i + 2], y + l[i + 3], level * Math.max(0.01, Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1])) * s * ROOT, s);
    },
  };
  /** @type {any} */ (pen).point = pen.dot_;
  return glass(cv, o, gl => {
    // (light in halves of a float: it adds up and dies away without steps. Where a browser cannot, in bytes)
    const half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'), kind_ = half ? [colour ? gl.RGBA16F : gl.R16F, colour ? gl.RGBA : gl.RED, gl.HALF_FLOAT] : [colour ? gl.RGBA8 : gl.R8, colour ? gl.RGBA : gl.RED, gl.UNSIGNED_BYTE];
    const plate = (/** @type {number} */ w, /** @type {number} */ h) => { w = Math.max(4, Math.round(w)); h = Math.max(4, Math.round(h)); const t = texture(gl, [kind_[0], w, h, 0, kind_[1], kind_[2], null]), b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, b, w, h, off() { gl.deleteTexture(t); gl.deleteFramebuffer(b); } }; };
    const it = /** @type {any} */ ({ P: Object.fromEntries(['beam', 'cut', 'keep', 'blur', kind].map(k => [k, program(gl, k)])), half, plates: null, sized() { if (it.plates && !raster) { for (const q of Object.values(it.plates)) /** @type {any} */ (q).off(); it.plates = null; } } });
    it.make = () => { const k = raster ? 1 / dot : Math.min(2, cv.width / o.w), a = o.w * k, b = o.h * k; it.plates = { now: plate(a, b), one: plate(a, b), two: plate(a, b), n1: plate(o.w / 2.4, o.h / 2.4), n2: plate(o.w / 2.4, o.h / 2.4), f1: plate(o.w / 7, o.h / 7), f2: plate(o.w / 7, o.h / 7) }; };
    it.va = gl.createVertexArray(); gl.bindVertexArray(it.va); it.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, it.vb); 
    const A = it.P.beam.a('seg'), B = it.P.beam.a('e'); it.at = [A, B]; for (const q of [A, B]) { gl.enableVertexAttribArray(q); gl.vertexAttribDivisor(q, 1); }
    it.ca = gl.createVertexArray(); gl.bindVertexArray(it.ca); it.cb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, it.cb); it.room = [0, 0]; const C = it.P.cut.a('at'); gl.enableVertexAttribArray(C); gl.vertexAttribPointer(C, 2, gl.FLOAT, false, 0, 0); it.none = gl.createVertexArray(); return it;
  }, (gl, it, pass, draw, secs, N) => {
    if (!it.plates) it.make(); n = m = 0; ops = []; draw(pen); const { P, plates: q } = it, box = [o.w, o.h];
    gl.bindFramebuffer(gl.FRAMEBUFFER, q.now.b); gl.viewport(0, 0, q.now.w, q.now.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND);
    [[it.vb, segs, n * 6], [it.cb, cuts, m * 2]].forEach(([b, a, l], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); if (it.room[i] < a.byteLength) gl.bufferData(gl.ARRAY_BUFFER, it.room[i] = a.byteLength, gl.DYNAMIC_DRAW); if (l) gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, l); });
    for (const k of ops) {
      if (k.beam) { gl.useProgram(P.beam.p); gl.uniform2f(P.beam.u('box'), box[0], box[1]); gl.uniform3f(P.beam.u('ink'), k.ink[0], k.ink[1], k.ink[2]); gl.bindVertexArray(it.va); gl.bindBuffer(gl.ARRAY_BUFFER, it.vb); gl.vertexAttribPointer(it.at[0], 4, gl.FLOAT, false, 24, k.from * 24); gl.vertexAttribPointer(it.at[1], 2, gl.FLOAT, false, 24, k.from * 24 + 16); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, k.n); }
      else { gl.useProgram(P.cut.p); gl.uniform2f(P.cut.u('box'), box[0], box[1]); gl.uniform1f(P.cut.u('left'), 1 - k.left); gl.uniform3f(P.cut.u('ink'), k.ink[0], k.ink[1], k.ink[2]); gl.bindVertexArray(it.ca); gl.blendFunc(gl.ONE, gl.SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, k.from, k.n); }
    }
    gl.bindVertexArray(it.none); const k = N.still ? 0 : Math.exp(-secs / L.fades); pass(P.keep, q.two, { now: q.now, was: q.one, k }); [q.one, q.two] = [q.two, q.one];
    if (sheet) { const to = pen.glow, by = N.still ? 1 : 1 - Math.exp(-secs / 0.09); it.glow = it.glow == null || Math.abs(to - it.glow) < 0.01 ? to : it.glow + (to - it.glow) * by; pass(P[kind], null, { now: q.one, res: [q.one.w, q.one.h], px: [cv.width, cv.height], tint: L.tint, glow: it.glow }); return it.glow !== to; }
    pass(P.blur, q.n1, { now: q.one, by: [1 / q.n1.w, 0] }); pass(P.blur, q.n2, { now: q.n1, by: [0, 1 / q.n1.h] }); if (N.still || N.frames < 3 || N.frames & 1) { pass(P.blur, q.f1, { now: q.n2, by: [1 / q.f1.w, 0] }); pass(P.blur, q.f2, { now: q.f1, by: [0, 1 / q.f1.h] }); pass(P.blur, q.f1, { now: q.f2, by: [2 / q.f1.w, 0] }); pass(P.blur, q.f2, { now: q.f1, by: [0, 2 / q.f1.h] }); } // (the far glow is slow: every other time is enough)
    pass(P[kind], null, { now: q.one, near: q.n2, far: q.f2, box, res: [q.one.w, q.one.h], px: [cv.width, cv.height], tint: L.tint, hot: L.hot });
    return false;
  }, 4.5 * L.fades);
}
const words = /** @type {Map<string, any>} */ (new Map());
/** a word as the beam goes, at 0, 0: worked out once */
const written = (/** @type {string} */ text, /** @type {number} */ size, /** @type {string} */ anchor) => { const key = anchor + size + text; let l = words.get(key); if (!l) { if (words.size > 300) words.clear(); words.set(key, l = strokes(root.S88Type.use('guide', () => root.S88Type.draw(text, { x: 0, y: 0, size, track: 0.22, anchor })).d)); } return l; };
/** the lines of path data of M, L and C, as points: what the beam draws letters with @param {string} d */
function strokes(d) {
  const out = /** @type {number[][]} */ ([]); let now = /** @type {number[]} */ ([]), x = 0, y = 0;
  for (const [, k, rest] of d.matchAll(/([MLC])([^MLC]*)/g)) { const v = (rest.match(/-?[\d.]+(?:e-?\d+)?/g) || []).map(Number); if (k === 'M') { now = [v[0], v[1]]; out.push(now); } else if (k === 'L') for (let i = 0; i < v.length; i += 2) now.push(v[i], v[i + 1]); else for (let i = 0; i < v.length; i += 6) for (let j = 1; j <= 5; ++j) { const t = j / 5, u = 1 - t, at = (/** @type {number} */ a, /** @type {number} */ b) => u * u * u * a + 3 * u * u * t * v[i + b] + 3 * u * t * t * v[i + b + 2] + t * t * t * v[i + b + 4]; now.push(at(x, 0), at(y, 1)); } x = now[now.length - 2]; y = now[now.length - 1]; }
  return out;
}
/** cells: 'leds' or 'grid' @param {any} cv @param {string} kind @param {any} o */
function cells(cv, kind, o) {
  const { cols, rows } = o, S = o.segments || [], want = new Float32Array(cols * rows * 2), now = new Float32Array(want.length), bytes = new Uint8Array(want.length), sw = new Float32Array(512), sn = new Float32Array(512), sb = new Uint8Array(512), fades = o.fades || (kind === 'leds' ? 0.05 : 0.07), steps = o.steps || (kind === 'leds' ? 12 : 64), power = kind === 'leds' ? 1.35 : 1.15;
  // (how bright each of its levels is, worked out once; and only as many shapes as there are)
  const bright = Uint8Array.from({ length: steps + 1 }, (_, i) => Math.round((i / steps) ** power * 255)), shapes = 2 * (S.length + 1);
  return glass(cv, { most: 1.2e6, ...o }, gl => {
    const it = /** @type {any} */ ({ P: program(gl, kind), t: texture(gl, [gl.RG8, cols, rows, 0, gl.RG, gl.UNSIGNED_BYTE, null], true, true), none: gl.createVertexArray(), sized() { if (it.masks) it.masks.forEach((/** @type {any} */ t) => gl.deleteTexture(t)); it.masks = null; } }); if (kind === 'grid') it.level = texture(gl, [gl.RG8, 256, 1, 0, gl.RG, gl.UNSIGNED_BYTE, null], false); return it;
  }, (gl, it, pass, put, secs, N) => {
    want.fill(0); sw.fill(0); put(want, sw); const k = N.still ? 0 : Math.exp(-secs / fades); let fading = false;
    for (const [w, x, b, l] of /** @type {any[]} */ ([[want, now, bytes, want.length], [sw, sn, sb, shapes]])) for (let i = 0; i < l; ++i) { const v = Math.max(w[i], x[i] * k); if (v < 0.004) { x[i] = b[i] = 0; continue; } x[i] = v; if (v > w[i] + 0.012) fading = true; b[i] = bright[v >= 1 ? steps : v * steps + 0.5 | 0]; }
    gl.bindVertexArray(it.none); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, it.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RG, gl.UNSIGNED_BYTE, bytes); gl.generateMipmap(gl.TEXTURE_2D);
    const set = /** @type {any} */ ({ now: it.t, res: [cols, rows], px: [cv.width, cv.height], box: [o.w, o.h], segs: 0 });
    if (kind === 'grid') { set.tall = (o.tall || o.h) / o.h; if (!it.masks) it.masks = masks(gl, S, cv.width, cv.height, o); gl.bindTexture(gl.TEXTURE_2D, it.level); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RG, gl.UNSIGNED_BYTE, sb); Object.assign(set, { segs: S.length, mask: it.masks[0], which: it.masks[1], level: it.level }); }
    pass(it.P, null, set); return fading;
  });
}
/** the shapes that are there for good, S[i] path data in units, to be filled, or { d, pen } a line so wide: how much of each pixel is of one, and of which (1 on; 0 none). The second goes wider, for the light round one */
function masks(/** @type {any} */ gl, /** @type {any[]} */ S, /** @type {number} */ w, /** @type {number} */ h, /** @type {any} */ o) {
  return [0, 1].map(which => { const c = doc.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.scale(w / o.w, h / o.h); g.lineCap = g.lineJoin = 'round'; for (const more of which ? [10, 3] : [0]) S.forEach((d, i) => { const pen = d.pen || 0, p = new root.Path2D(pen ? d.d : d); g.fillStyle = g.strokeStyle = which ? `rgb(${i + 1},0,0)` : '#fff'; if (!pen) g.fill(p); g.lineWidth = pen + more; if (g.lineWidth) g.stroke(p); }); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); const t = texture(gl, [gl.R8, gl.RED, gl.UNSIGNED_BYTE, c], !which, !which); if (!which) gl.generateMipmap(gl.TEXTURE_2D); return t; });
}

/** things that light goes along, each drawn whole, a later one on an earlier: 'pipes', 'haze' or 'plates' @param {any} cv @param {string} kind @param {any} o */
function things(cv, kind, o) {
  const haze = kind === 'haze', plates = kind === 'plates', name = haze ? 'laser' : plates ? 'plate' : 'rod', art = haze ? picture('dp-nozzle') : plates ? picture('dp-rail') : null; let l = new Float32Array(9 * 512), n = 0, parts = new Float32Array(4 * 128), m = 0, had = false; const lit = [0, 0, 0];
  const one = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c, /** @type {number} */ d, /** @type {number} */ e, /** @type {number} */ g, /** @type {number[]} */ ink) => { if (9 * n + 9 > l.length) { const more = new Float32Array(l.length * 2); more.set(l); l = more; } l.set([a, b, c, d, e, g, ink[0], ink[1], ink[2]], 9 * n++); };
  const pen = /** @type {any} */ ({ w: o.w, h: o.h, rod: one, plate: one, air: [0.3, 0.3, 0], mote: [0, 0, 0],
    beam(/** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ x1, /** @type {number} */ y1, /** @type {number} */ level, /** @type {number[]} */ ink) { one(x0, y0, x1, y1, 1, level, ink); for (let i = 0; i < 3; ++i) lit[i] += ink[i] * level * 0.12; },
    part(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) { if (4 * m + 4 <= parts.length) parts.set([x, y, w, h], 4 * m++); } });
  return glass(cv, { most: haze ? 1.1e6 : 1.5e6, ...o }, gl => {
    const it = /** @type {any} */ ({ P: program(gl, name), back: program(gl, haze ? 'air' : 'board'), va: gl.createVertexArray(), vb: gl.createBuffer(), none: gl.createVertexArray(), room: 0 }); gl.bindVertexArray(it.va); gl.bindBuffer(gl.ARRAY_BUFFER, it.vb);
    for (const [k, size, at] of /** @type {any[]} */ ([['seg', 4, 0], ['e', 2, 16], ['ink', 3, 24]])) { const a = it.P.a(k); if (a < 0) continue; gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, size, gl.FLOAT, false, 36, at); gl.vertexAttribDivisor(a, 1); }
    if (haze) { it.smoke = program(gl, 'smoke'); const w = 168, h = Math.max(24, Math.round(168 * o.h / o.w)), t = texture(gl, [gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null]), b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); it.hangs = { t, b, w, h }; }
    if (art) { it.part = program(gl, 'part'); it.pa = gl.createVertexArray(); it.pb = gl.createBuffer(); gl.bindVertexArray(it.pa); gl.bindBuffer(gl.ARRAY_BUFFER, it.pb); gl.bufferData(gl.ARRAY_BUFFER, parts.byteLength, gl.DYNAMIC_DRAW); const a = it.part.a('seg'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(a, 1); it.art = null; } return it;
  }, (gl, it, pass, draw, _secs, N) => {
    n = m = 0; lit.fill(0); draw(pen); gl.bindVertexArray(it.none); if (haze) pass(it.smoke, it.hangs, { box: [o.w, o.h], air: pen.air }); pass(it.back, null, { px: [cv.width, cv.height], now: it.hangs, lit: [...lit] }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (art && m) { if (!art.on) { if (!had) { had = true; art.there.then(() => { N.dirty = true; }); } } else { if (!it.art) { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); it.art = texture(gl, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, art.i], true, true); gl.generateMipmap(gl.TEXTURE_2D); } gl.useProgram(it.part.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, it.art); gl.uniform1i(it.part.u('art'), 0); gl.uniform2f(it.part.u('box'), o.w, o.h); gl.bindVertexArray(it.pa); gl.bindBuffer(gl.ARRAY_BUFFER, it.pb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, parts, 0, 4 * m); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m); } }
    if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, it.vb); if (it.room < l.byteLength) gl.bufferData(gl.ARRAY_BUFFER, it.room = l.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, l, 0, 9 * n); gl.useProgram(it.P.p); gl.uniform2f(it.P.u('box'), o.w, o.h);
      if (haze) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, it.hangs.t); gl.uniform1i(it.P.u('now'), 0); gl.uniform3f(it.P.u('mote'), pen.mote[0], pen.mote[1], 0); } else gl.uniform1f(it.P.u('zoom'), cv.width / o.w); if (plates) { gl.uniform1f(it.P.u('lean'), o.lean || 0.3); gl.uniform1f(it.P.u('thick'), o.thick || 2.6); }
      gl.bindVertexArray(it.va); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
    gl.bindVertexArray(it.none); return false;
  });
}
/** a picture of the kit's own, once for all: { i, on } @param {string} name */
const picture = (name, had = /** @type {any} */ (picture).had || (/** @type {any} */ (picture).had = new Map())) => { let a = had.get(name); if (!a) { const i = new root.Image(); i.src = new URL('kit/parts/' + name + '.webp', doc.baseURI).href; a = { i, on: false, there: i.decode().then(() => { a.on = true; }, () => {}) }; had.set(name, a); } return a; };
/** (a disc takes this long to turn over; no two quite the same) */
const TURNS = 0.11;
/** discs that are turned over @param {any} cv @param {any} o */
function flips(cv, o) {
  const { cols, rows } = o, all = cols * rows, want = new Float32Array(all), now = new Float32Array(all).fill(-1), bytes = new Uint8Array(all), A = picture('dp-flip'), quick = Float32Array.from({ length: all }, (_, i) => 0.7 + 0.6 * ((i * 7919 + (i >> 3) * 104729) % 997) / 997); let had = false;
  const N = glass(cv, { most: 1.6e6, ...o }, gl => {
    const it = /** @type {any} */ ({ P: program(gl, 'flips'), none: gl.createVertexArray(), t: texture(gl, [gl.R8, cols, rows, 0, gl.RED, gl.UNSIGNED_BYTE, null], false) }); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    it.inks = texture(gl, [gl.RGB8, 1, rows, 0, gl.RGB, gl.UNSIGNED_BYTE, Uint8Array.from(Array.from({ length: rows }, (_, r) => o.inks[Math.min(r, o.inks.length - 1)]).flat())], false); it.art = null; return it;
  }, (gl, it, pass, put, secs, N) => {
    want.fill(0); put(want); let turning = false; for (let i = 0; i < all; ++i) { const to = want[i] > 0.5 ? 1 : 0; if (now[i] < 0 || N.still) now[i] = to; else if (now[i] !== to) { const by = secs / TURNS * quick[i]; now[i] = to > now[i] ? Math.min(1, now[i] + by) : Math.max(0, now[i] - by); if (now[i] !== to) turning = true; } bytes[i] = Math.round(now[i] * 255); }
    if (!A.on) { if (!had) { had = true; A.there.then(() => { N.dirty = true; }); } return turning; } gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (!it.art) { it.art = texture(gl, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, A.i], true, true); gl.generateMipmap(gl.TEXTURE_2D); }
    gl.bindVertexArray(it.none); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, it.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RED, gl.UNSIGNED_BYTE, bytes); pass(it.P, null, { now: it.t, inks: it.inks, art: it.art, res: [cols, rows], px: [cv.width, cv.height] }); return turning;
  });
  return N;
}
/** where the light in a tube of gas begins and ends, from the top of a tube WIDE by TALL (the picture is 32 units by 128) */
const gas = (/** @type {number} */ wide, /** @type {number} */ tall) => ({ low: tall - 21.5 * wide / 32, high: 15.5 * wide / 32 });
/** tubes that glow part of the way up @param {any} cv @param {any} o */
function neon(cv, o) {
  const g = cv.getContext('2d'); if (!g) return null; const A = picture('dp-neon'), n = o.at.length, want = new Float32Array(2 * n), now = new Float32Array(2 * n), { wide: W, tall: H } = o, { low, high } = gas(W, H), R = W * 1.25; let back = /** @type {any} */ (null), z = 0, had = false;
  // (from the wire outward: nearly white, the gas, and what it throws on the trough and the board)
  const STOPS = [[0, 255, 226, 200, 1], [0.09, 255, 190, 140, 0.98], [0.17, 255, 112, 58, 0.86], [0.25, 255, 78, 34, 0.62], [0.29, 255, 70, 30, 0.24], [0.5, 255, 66, 28, 0.10], [1, 255, 60, 24, 0]], stops = (/** @type {any} */ q) => { for (const [at, r, b, c, a] of STOPS) q.addColorStop(at, `rgba(${r},${b},${c},${a})`); return q; };
  const N = { still: false, frames: 0, dirty: true, broken: false, tail: 0, off() {}, show(/** @type {any} */ put, secs = 0.033) {
    want.fill(0); put(want); let moves = false; for (let i = 0; i < 2 * n; ++i) { const to = clamp(want[i]), v = N.still ? to : to + (now[i] - to) * Math.exp(-secs / (i & 1 ? 0.06 : 0.03)); if (Math.abs(v - to) < 0.004) now[i] = to; else { now[i] = v; moves = true; } }
    ++N.frames; N.dirty = false; const k = Math.min(3, (root.devicePixelRatio || 1) * 1.25); if (z !== k) { z = k; cv.width = Math.round(o.w * z); cv.height = Math.round(o.h * z); back = null; }
    if (!A.on && !had) { had = true; A.there.then(() => { N.dirty = true; }); } if (!back && A.on) { back = doc.createElement('canvas'); back.width = cv.width; back.height = cv.height; const b = back.getContext('2d'); b.scale(z, z); const u = A.i.width / 32, K = W / 32, T = 34, F = 36; for (const [x, y] of o.at) for (const [s0, s1, d0, d1] of [[0, T, 0, T * K], [T, 128 - F, T * K, H - F * K], [128 - F, 128, H - F * K, H]]) b.drawImage(A.i, 0, s0 * u, A.i.width, (s1 - s0) * u, x - W / 2, y + d0, W, d1 - d0 + 0.3); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); if (back) g.drawImage(back, 0, 0); g.globalCompositeOperation = 'lighter';
    o.at.forEach((/** @type {number[]} */ [x, y], /** @type {number} */ i) => { const l = now[2 * i + 1]; if (l < 0.004) return; const foot = y + low, top = foot - Math.max(0.012, now[2 * i]) * (low - high); g.setTransform(z, 0, 0, z, x * z, 0); g.globalAlpha = l;
      g.fillStyle = stops(g.createLinearGradient(0, 0, R, 0)); g.fillRect(0, top, R, foot - top); g.fillStyle = stops(g.createLinearGradient(0, 0, -R, 0)); g.fillRect(-R, top, R, foot - top);
      // (its upper end is round, and its foot is on the collar, which stops it)
      for (const [at, a, b] of [[top, Math.PI, 0], [foot, 0, Math.PI]]) { g.translate(0, at); if (at === foot) g.scale(1, 0.7); g.fillStyle = stops(g.createRadialGradient(0, 0, 0, 0, 0, R)); g.beginPath(); g.arc(0, 0, R, a, b); g.fill(); g.setTransform(z, 0, 0, z, x * z, 0); } });
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; return moves; } };
  return N;
}

// ======================================================================= flat, where there is no WebGL2
function fit(/** @type {any} */ cv, /** @type {any} */ g, /** @type {any} */ o) {
  const z = root.devicePixelRatio || 1, w = Math.round(o.w * z), h = Math.round(o.h * z);
  if (cv.width !== w) cv.width = w;
  if (cv.height !== h) cv.height = h;
  g.setTransform(z, 0, 0, z, 0, 0);
}
function flat(/** @type {any} */ cv, /** @type {string} */ kind, /** @type {any} */ o) {
  if (MORE.has(kind)) return MORE.get(kind).flat(cv, o);
  const g = cv.getContext('2d'); if (!g) return null; const L = LOOK[kind], board = kind === 'flips', cellsOf = kind === 'leds' || kind === 'grid' || board, want = cellsOf && new Float32Array(o.cols * o.rows * 2), PAPER = L && L.paper || '#05080a', sw = new Float32Array(512), dot = o.dot || 1.7, rgb = (/** @type {number[]} */ t, /** @type {number} */ a) => `rgba(${t.map(v => Math.round(255 * v)).join()},${clamp(a).toFixed(3)})`;
  const draw = (/** @type {any} */ p, /** @type {number} */ level, /** @type {any} */ q = {}) => { g.strokeStyle = lit(level); g.lineWidth = 2 * (q.wide || L.wide); g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); if (q.shut) g.closePath(); g.stroke(); };
  const lit = (/** @type {number} */ a) => (kind === 'mask' ? rgb(pen.ink, a) : rgb(L.ink || L.tint, a)); const pen = /** @type {any} */ ({ w: o.w, h: o.h, dot, glow: 1, ink: WHITE, air: [0, 0, 0], mote: [0, 0, 0], part() {}, beam(/** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ x1, /** @type {number} */ y1, /** @type {number} */ level, /** @type {number[]} */ ink) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, rgb(ink, 1)); q.addColorStop(clamp(level, 0.02, 1), rgb(ink, 0)); g.strokeStyle = q; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); },
    plate(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ up, /** @type {number} */ level, /** @type {number[]} */ ink) { const k = o.lean || 0.3, at = (/** @type {number} */ v) => { g.moveTo(x, y - v); g.lineTo(x + w, y - v - w * k); }; g.fillStyle = 'rgba(8,10,11,.3)'; g.strokeStyle = rgb(ink, level * 0.5); g.lineWidth = 1; g.beginPath(); at(0); g.lineTo(x + w, y - h - w * k); g.lineTo(x, y - h); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = rgb(ink, level); g.lineWidth = 2.4; g.beginPath(); at(h * up); g.stroke(); },
    area(/** @type {any} */ p, /** @type {number} */ foot, level = .3) { g.fillStyle = lit(level); g.beginPath(); g.moveTo(p[0], foot); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.lineTo(p[p.length - 2], foot); g.fill(); }, rod: (/** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ x1, /** @type {number} */ y1, /** @type {number} */ wide, /** @type {number} */ level, /** @type {number[]} */ ink) => { g.lineCap = 'round'; for (const [c, w] of [['#2a2e30', wide], [rgb(ink, level), wide * 0.7]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 + 0.01, y1); g.stroke(); } }, keep: (/** @type {string} */ _n, /** @type {any} */ _k, /** @type {() => void} */ put) => put(), line: (/** @type {any} */ p, l = 1, /** @type {any} */ q) => draw(p, l, q), trace: (/** @type {any} */ p, l = 1, /** @type {any} */ q) => draw(p, l, q), dot_(/** @type {number} */ x, /** @type {number} */ y, l = 1, wide = 1) { g.fillStyle = lit(l); g.fillRect(x - wide, y - wide, 2 * wide, 2 * wide); }, point: (/** @type {number} */ x, /** @type {number} */ y, l = 1, w = 1) => pen.dot_(x, y, l, w),
    cut(/** @type {any} */ p, /** @type {number} */ foot) { g.fillStyle = PAPER; g.beginPath(); g.moveTo(p[0], foot); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.lineTo(p[p.length - 2], foot); g.fill(); },
    word(/** @type {string} */ t, /** @type {number} */ x, /** @type {number} */ y, l = 1, /** @type {any} */ q = {}) { const w = dots(t), d = L && kind !== 'vector' && kind !== 'mask' ? dot : (q.size || 10) / 7, x0 = x - (q.at === 'middle' ? w.wide / 2 : q.at === 'end' ? w.wide : 0) * d; for (const [c, r] of w) pen.dot_(x0 + (c + 0.5) * d, y + (r - 6.5) * d, l, d / 2); } });
  const N = { still: false, frames: 0, dirty: true, tail: 0, off() {}, show(/** @type {any} */ put) { fit(cv, g, o); g.fillStyle = PAPER; g.fillRect(0, 0, o.w, o.h); ++N.frames; N.dirty = false; if (!cellsOf) { put(pen); return false; } want.fill(0); sw.fill(0); put(want, sw); if (board) { const a = o.w / o.cols, b = o.h / o.rows; for (let i = 0; i < o.cols * o.rows; ++i) { g.fillStyle = want[i] > 0.5 ? `rgb(${o.inks[Math.min(o.inks.length - 1, Math.floor(i / o.cols))]})` : '#17181a'; g.beginPath(); g.arc((i % o.cols + 0.5) * a, (Math.floor(i / o.cols) + 0.5) * b, a * 0.42, 0, 7); g.fill(); } return false; } const a = o.w / o.cols, b = (o.tall || o.h) / o.rows, C = kind === 'leds' ? [[1, 0.2, 0.1], [0.4, 1, 0.2]] : [[0.3, 1, 0.85], [1, 0.5, 0.2]], of = (/** @type {any} */ v, /** @type {number} */ i) => { const a = clamp(v[i]), b = clamp(v[i + 1]), m = Math.max(a, b); return rgb(C[0].map((c, j) => (m ? Math.min(1, (c * a + C[1][j] * b) / m) : c)), 0.1 + 0.9 * m); }; for (let i = 0; i < o.cols * o.rows; ++i) { g.fillStyle = of(want, 2 * i); g.fillRect((i % o.cols + 0.15) * a, (Math.floor(i / o.cols) + 0.15) * b, a * 0.7, b * 0.7); } (o.segments || []).forEach((/** @type {any} */ d, /** @type {number} */ i) => { g.fillStyle = g.strokeStyle = of(sw, 2 * (i + 1)); g.lineWidth = d.pen || 0; if (d.pen) g.stroke(new root.Path2D(d.d)); else g.fill(new root.Path2D(d)); }); return false; } };
  return N;
}

/** kinds that another file adds (ui/kit/display-boards.js): MADE(cv, o), or null, and FLAT(cv, o), where there is no WebGL2 */
const MORE = /** @type {Map<string, any>} */ (new Map()), add = (/** @type {string} */ kind, /** @type {any} */ made, /** @type {any} */ flat) => { MORE.set(kind, { made, flat }); };
/** @param {string} kind @param {any} cv @param {any} o */
function make(kind, cv, o) {
  let d = null; try { d = MORE.has(kind) ? MORE.get(kind).made(cv, o) : kind === 'leds' || kind === 'grid' ? cells(cv, kind, o) : kind === 'flips' ? flips(cv, o) : kind === 'pipes' || kind === 'haze' || kind === 'plates' ? things(cv, kind, o) : kind === 'neon' ? neon(cv, o) : tube(cv, kind, o); } catch (e) { root.S88Faults?.warn('a display', e); }
  return d || flat(cv, kind, o);
}

/** a display on a panel, drawn when there is something to draw: { tick(key, moving, put, free), pause() }. KEY: what is shown, said in a word; it is drawn again
 *  when that has changed, while MOVING, and until what was lit has died away. PUT(pen or cells, …, secs) as in show(). FREE: a hand is moving it */
function view(/** @type {any} */ cv, /** @type {string} */ kind, /** @type {any} */ o) {
  const T = root.S88True, pace = T.pace(() => cv); let d = /** @type {any} */ (null), was = /** @type {any} */ (null), plain = false, fading = true, timer = 0, until = 0, then = -1e9; const wait = root.matchMedia?.('(pointer: coarse)').matches ? 47 : 0; // (on a phone twenty a second, unless a hand is moving it: its battery is small, and so is the glass)
  // (its context is given back when it has not been looked at for a while: a browser has a few of them, and they are for everybody)
  const free = () => {
    timer = 0;
    if (!d) return;
    d.off();
    d = null;
    T.forget(cv);
    const n = cv.cloneNode();
    cv.replaceWith(n);
    cv = n;
  };
  const pause = () => {
    if (d && !timer) timer = root.setTimeout(free, 1500);
  };
  const visible = () => {
    if (!T.seen(cv, false)) { pause(); return false; }
    if (timer) { root.clearTimeout(timer); timer = 0; }
    return true;
  };
  return { pause, visible, get canvas() { return cv; },
    get frames() { return d ? d.frames : 0; },
    get dirty() { return !d || d.dirty; },
    tick(/** @type {any} */ key, /** @type {boolean} */ moving, /** @type {any} */ put, hand = false) {
      if (!visible()) return 0;
      if (d && key === was && !moving && !fading && !d.dirty) return 0;
      if (!hand && key === was && root.performance.now() - then < wait) return 0;
      const secs = pace.due(root.performance.now(), hand || key !== was);
      if (!secs) return 0;
      if (!d) { d = plain ? flat(cv, kind, o) : make(kind, cv, o); if (!d) return 0; cv.dataset.dpKind = kind; } const now = then = root.performance.now(); d.still = T.still(); if (moving || key !== was || d.dirty) until = now + (d.still ? 0 : d.tail * 1000); was = key;
      // (what moved is drawn once more when it has stopped, as it is then, and until the glow of where it was has gone)
      const draw = (/** @type {any[]} */ ...a) => put(...a, secs); let more = d.show(draw, secs);
      // (it can be found out only now that the glass cannot be made: a canvas that has had WebGL takes nothing else, so another stands there, drawn flat, from now on)
      if (d.broken) { free(); plain = true; d = flat(cv, kind, o); if (!d) return 0; cv.dataset.dpKind = kind; more = d.show(draw, secs); }
      fading = more || moving || now < until; cv.dataset.dpFrames = String(d.frames); return secs; } };
}

// ======================================================================= lamps with a thread
/** (a thread takes a moment to be hot, and longer to go dark: red last of all) */
const WARMS = 0.045, COOLS = 0.16;
let art = /** @type {any} */ (null);
const bulbArt = () => art || (art = (() => { const i = new root.Image(); i.src = new URL('kit/parts/dp-bulb.webp', doc.baseURI).href; return { i, there: i.decode().then(() => { art.on = true; }, () => {}) }; })());
function bulbs(/** @type {any} */ cv, /** @type {any} */ o) {
  const g = cv.getContext('2d'), size = o.size || 34, heat = o.at.map(() => 0), A = bulbArt(); let was = '', z = 0;
  return { frames: 0, still: false, show(/** @type {number[]} */ levels, secs = 0.033) {
    let moves = false; const now = heat.map((/** @type {number} */ h, /** @type {number} */ i) => { const to = clamp(levels[i] || 0); if (/** @type {any} */ (this).still) return to; const v = to + (h - to) * Math.exp(-secs / (to > h ? WARMS : COOLS)); if (Math.abs(v - to) < 0.004) return to; moves = true; return v; }); heat.splice(0, heat.length, ...now);
    const k = root.devicePixelRatio || 1, key = now.map((/** @type {number} */ v) => v.toFixed(2)).join() + !!A.on + k; if (key === was) return moves; was = key; ++this.frames; if (z !== k) { z = k; cv.width = Math.round(o.w * z); cv.height = Math.round(o.h * z); }
    g.setTransform(z, 0, 0, z, 0, 0); g.clearRect(0, 0, o.w, o.h);
    o.at.forEach(([x, y]=[0, 0], /** @type {number} */ i) => { const h = now[i], R = size * 1.05, put = (/** @type {number} */ n, /** @type {number} */ a) => { if (!A.on || a <= 0) return; const w = A.i.width / 3; g.globalAlpha = a; g.drawImage(A.i, n * w, 0, w, A.i.height, x - size / 2, y - size / 2, size, size); };
      put(0, 1); if (h > 0.01) { const l = g.createRadialGradient(x, y, 0, x, y, R); l.addColorStop(0, `rgba(255,${Math.round(140 + 70 * h)},${Math.round(50 + 70 * h)},${(0.75 * h).toFixed(3)})`); l.addColorStop(0.45, `rgba(255,150,60,${(0.30 * h * h).toFixed(3)})`); l.addColorStop(1, 'rgba(255,130,40,0)'); put(1, Math.min(1, h * 2.2)); put(2, h * h); g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'; g.fillStyle = l; g.fillRect(x - R, y - R, 2 * R, 2 * R); g.globalCompositeOperation = 'source-over'; } g.globalAlpha = 1; });
    return moves; }, there: A.there };
}

// ======================================================================= the housings, and what a hand takes
/** how wide a housing's frame is round the glass, in units */
const FRAME = /** @type {Record<string, number>} */ ({ tube: 12.7, scope: 14.8, window: 8.4, lens: 9.2 }), ROOM = 8, CUT = 52;
/** K: smaller or larger than it was made */
function house(/** @type {string} */ kind, /** @type {number[]} */ [x, y, w, h], k = 1) { const by = (FRAME[kind] + ROOM) * k; return `<i class="dp-house is-${kind}" aria-hidden="true" style="left:${f(x - by)}px;top:${f(y - by)}px;width:${f(w + 2 * by)}px;height:${f(h + 2 * by)}px;--cut:${f(CUT * k)}px"></i>`; }
/** a canvas for a display at X, Y, W by H of the panel */
const screen = (/** @type {number[]} */ [x, y, w, h], more = '', cls = '') => `<canvas class="dp-light${cls ? ' ' + cls : ''}" aria-hidden="true"${more} style="left:${f(x)}px;top:${f(y)}px;width:${f(w)}px;height:${f(h)}px"></canvas>`;
/** the room, seen in the glass */
const shine = (/** @type {number[]} */ [x, y, w, h], cls = '') => `<i class="dp-shine${cls ? ' ' + cls : ''}" aria-hidden="true" style="left:${f(x)}px;top:${f(y)}px;width:${f(w)}px;height:${f(h)}px"></i>`;
const WAYS = /** @type {Record<string, string>} */ ({ v: 'M0,-6.2V6.2M-3.2,-3.1L0,-6.3L3.2,-3.1M-3.2,3.1L0,6.3L3.2,3.1', h: 'M-6.2,0H6.2M-3.1,-3.2L-6.3,0L-3.1,3.2M3.1,-3.2L6.3,0L3.1,3.2', x: 'M0,-6.2V6.2M-6.2,0H6.2M-2.2,-4.2L0,-6.4L2.2,-4.2M-2.2,4.2L0,6.4L2.2,4.2M-4.2,-2.2L-6.4,0L-4.2,2.2M4.2,-2.2L6.4,0L4.2,2.2' });
const inside = (/** @type {string} */ way) => (WAYS[way] ? `<path class="dp-way" d="${WAYS[way]}"/>` : way ? `<g class="dp-say">${root.S88Classics.kit.word(way, 0, 4.1, { size: 9.3, track: 0.04, pen: 1.5 })}</g>` : '');
const ring = (/** @type {string} */ way, r = 10, cls = 'sc-bead') => `<circle class="dp-halo" r="${f(r * 1.95)}"/><circle class="dp-halo" r="${f(r * 1.45)}"/><circle class="${cls} dp-ring" r="${r}"/>${inside(way)}`;
/** a tab W by H, with a word on it or the way it goes; GOES 'x': and round it, that it goes both up and across */
const tab = (/** @type {string} */ way, w = 30, h = 20, cls = 'sc-bead', goes = '') => { const box = (/** @type {number} */ m) => `x="${f(-w / 2 - m)}" y="${f(-h / 2 - m)}" width="${f(w + 2 * m)}" height="${f(h + 2 * m)}" rx="${f(h / 2 + m)}"`; return `<rect class="dp-halo" ${box(8)}/><rect class="dp-halo" ${box(4)}/><rect class="${cls} dp-ring" ${box(0)}/>${inside(way)}${goes === 'x' ? `<path class="dp-way" d="M-3,${f(-h / 2 - 3.4)}l3,-3l3,3M-3,${f(h / 2 + 3.4)}l3,3l3,-3M${f(-w / 2 - 3.4)},-3l-3,3l3,3M${f(w / 2 + 3.4)},-3l3,3l-3,3"/>` : ''}`; };
/** a fader's cap, which a hand moves, and the slot it goes in: TALL to each side of Y */
const slide = (/** @type {string} */ ink) => `<rect x="-15" y="-6.5" width="33" height="18" rx="4" fill="#000" fill-opacity="0.38"/><rect class="sc-bead dp-tab" x="-16" y="-9" width="32" height="18" rx="3.4"/><path d="M-15,-6.2V-6Q-15,-8.2 -12.6,-8.2H12.6Q15,-8.2 15,-6" fill="none" stroke="#fff" stroke-opacity="0.75" stroke-width="1.3"/><path d="M-15,-5.2H15V-2.2H-15zM-15,2.2H15V5.4H-15z" fill="#fff" fill-opacity="0.14"/><path d="M-15.4,6.4H15.4V7Q15,8.6 12.6,8.6H-12.6Q-15,8.6 -15.4,7z" fill="#000" fill-opacity="0.32"/><path d="M-13,0H13" stroke="${ink}" stroke-width="1.8" stroke-linecap="round"/>`;
const slot = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ tall, /** @type {string} */ ink) => `<path d="M${f(x)},${y - tall}V${y + tall}" stroke="#0d0907" stroke-width="9" stroke-linecap="round"/><path d="M${f(x + 1.6)},${y - tall}V${y + tall}" stroke="#7b6a5b" stroke-opacity="0.5" stroke-width="0.8"/><path d="M${f(x - 14)},${y}h6M${f(x + 8)},${y}h6M${f(x - 12)},${y - tall}h4M${f(x + 8)},${y - tall}h4M${f(x - 12)},${y + tall}h4M${f(x + 8)},${y + tall}h4" stroke="${ink}" stroke-opacity="0.8" stroke-width="1.2"/>`;
/** a moulded key in a drawing, W by H about its middle */
const cap = (/** @type {number} */ w, /** @type {number} */ h, /** @type {string} */ word, /** @type {boolean} */ on, lit = '#ffc857', plain = '#efe5cf', ink = '#2a1d14') => `<rect class="sc-key" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="5.4" style="fill:${on ? lit : plain};stroke:none"/><foreignObject x="${-w / 2 - 8}" y="${-h / 2 - 8}" width="${w + 16}" height="${h + 16}"><i class="dp-cap${on ? ' is-in' : ''}"></i></foreignObject>${root.S88Scene.word(word, 0, 5, ink, 9.8, { pen: 1.8 })}`;
let blue = '';
function hand(/** @type {any} */ g, /** @type {number} */ x, /** @type {number} */ y, way = 'both', lit = false) {
  blue = blue || root.getComputedStyle(doc.documentElement).getPropertyValue('--blue').trim() || '#1d5bff'; const r = 10, w = { up: 'v', across: 'h', both: 'x' }[way] || 'x', round = (/** @type {number} */ k) => { g.beginPath(); g.arc(0, 0, r * k, 0, 7); }; g.save(); g.translate(x, y); g.fillStyle = g.strokeStyle = blue; g.lineCap = g.lineJoin = 'round';
  if (lit) { for (const [k, a] of [[1.95, 0.16], [1.45, 0.26], [1, 1]]) { g.globalAlpha = a; round(k); g.fill(); } g.strokeStyle = '#fff'; }
  g.lineWidth = lit ? 2 : 1.8; round(1); g.stroke(); g.lineWidth = lit ? 1.9 : 1.6; g.stroke(new root.Path2D(WAYS[w])); g.restore();
}
root.S88Display = { add, bench: { fit, glass, program, texture, picture, shaders: SHADERS, HEAD, QUAD, NOISE }, make, view, bulbs, gas, house, screen, shine, dots, ring, tab, slide, slot, cap, hand, strokes, FRAME, WAYS };
})(typeof window !== 'undefined' ? window : globalThis);
