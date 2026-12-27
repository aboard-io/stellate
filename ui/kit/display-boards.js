// FOUR MORE KINDS OF DISPLAY (docs/DISPLAYS.md), for the drum machines' panels, made with what ui/kit/display.js has: S88Display.make and .view take them as they take its own.
//     'panes'   pieces of cast coloured glass in a black frame, a lamp behind each: o.at: [[x, y], …] their middles, o.inks: [[r, g, b], …], and each place is of the piece whose middle is
//               nearest (o.tall: a length up counts so many times one across). d.show(put, secs), PUT(levels): how bright each lamp is. A thread takes a moment to be hot, and longer to go dark
//     'card'    a sheet of dark card with holes cut in it, and behind it a strip of light that stands under one column: o.cols by o.rows holes, the first at o.left, o.top, o.cw by o.rh each.
//               PUT(holes, lamp): holes[2 * (col + row * cols)] how much of it is open, 0 to 1, and after it 1 for one that is let through whole; lamp.at the column, lamp.on how bright
//     'bars'    columns of lit segments that stand on a polished black floor, o.base from the top, and are seen in it: the pen has
//         pen.bar(x, wide, tall, level, [r, g, b])          pen.mark(x, y, w, h, level, [r, g, b])   a flat piece of light
//         pen.pane(x, top, foot)                            a sheet of half-silvered glass on its foot, seen from its edge
//     'wires'   resistance wire between china beads, on a black board: as hot as it is, from a red that is hardly seen to white:
//         pen.wire([x, y, x, y, …], [heat, …], wide)        a heat, 0 to 1, for each point      pen.bead(x, y, size)
(function (/** @type {any} */ root) {
'use strict';
const D = root.S88Display, { glass, program, texture, picture, shaders, HEAD, QUAD, NOISE } = D.bench, clamp = (/** @type {number} */ v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
Object.assign(shaders, {
  // (whose piece a place is of, how far it is from the frame, and how far from its lamp: worked out once for a size)
  pieces: [QUAD, HEAD + `in vec2 uv; uniform vec2 box; uniform vec2 at[32]; uniform float n, tall; out vec4 o; void main(){ vec2 p=vec2(uv.x,1.-uv.y)*box; float a=1e9, b=1e9; int k=0, j=0; for(int i=0;i<int(n);++i){ vec2 q=p-at[i]; q.y*=tall; float d=dot(q,q); if(d<a){ b=a; j=k; a=d; k=i; } else if(d<b){ b=d; j=i; } }
    vec2 u=at[k]-at[j]; vec2 m=vec2(1.,tall); float e=abs(b-a)/max(1.,2.*length(u*m*m)); vec2 r=min(p,box-p); e=min(e,min(r.x,r.y)+1.); o=vec4(float(k)/255.,clamp(e/32.,0.,1.),clamp(sqrt(a)/160.,0.,1.),1); }`],
  panes: [QUAD, HEAD + NOISE + `in vec2 uv; uniform sampler2D now, level, inks, art; uniform vec2 box, px; out vec4 o; void main(){ vec4 q=texelFetch(now,ivec2(uv*px),0); int id=int(q.r*255.+.5); float e=q.g*32., d=q.b*160., l=texelFetch(level,ivec2(id,0),0).r, z=px.x/box.x, aa=.8/z; vec3 ink=texelFetch(inks,ivec2(id,0),0).rgb; ink*=ink;
    float wave=texture(art,vec2(uv.x,1.-uv.y)*box/64.+float(id)*.37).r*2.-1., in_=smoothstep(2.4-aa,2.4+aa,e), lamp=.34+.86*exp(-d*d/4200.), rim=exp(-max(0.,e-2.4)/2.2);
    vec3 pane=ink*(.165+.110*wave)+vec3(.05)*max(0.,wave)*max(0.,wave)*.6; pane+=ink*l*(lamp*(1.05+.55*wave)+.30*rim)+vec3(1.,.72,.42)*l*l*pow(lamp,4.)*.10;
    vec2 g=vec2(dFdx(e),dFdy(e)); g/=max(length(g),1e-4); float bevel=smoothstep(2.6,1.5,e)*smoothstep(.2,1.1,e); vec3 frame=vec3(.020,.021,.022)*(.8+.4*grain(uv*px/1.4))+vec3(.115,.12,.125)*bevel*max(0.,dot(g,vec2(-.55,.83)))+ink*l*.16*smoothstep(0.,2.4,e);
    o=vec4(1.-exp(-mix(frame,pane,in_)*1.7),1); }`],
  card: [QUAD, HEAD + NOISE + `in vec2 uv; uniform sampler2D now, art; uniform vec2 box, px, res, first, cell, lamp; out vec4 o;
    float hole(vec2 p, vec2 id, vec4 q){ vec2 h=cell*(q.g>.5?vec2(.42,.39):vec2(.38,.34)); vec2 a=abs(p-first-(id+.5)*cell)-h+4.; return length(max(a,0.))+min(max(a.x,a.y),0.)-4.; }
    vec3 warm(float l){ return vec3(1.,.40,.10)*l*1.3+vec3(.9,.80,.52)*l*l*.62; }
    void main(){ vec2 p=vec2(uv.x,1.-uv.y)*box, id=floor((p-first)/cell); float aa=.7*box.x/px.x, X=first.x+(lamp.x+.5)*cell.x, u=(p.x-X)/cell.x, strip=lamp.y*exp(-u*u*u*u*9.), wide=lamp.y*exp(-u*u*1.3), n=grain(uv*px/1.3);
    float house_=.34+.05*sin(p.x*.05)*sin(p.y*.04+1.), back=house_+1.25*strip; float t=texture(art,p/64.).r*2.-1.;
    vec3 card=vec3(.066,.043,.030)*(1.05+.65*t)*(1.12-.34*p.y/box.y)*(.95+.1*n); card+=vec3(1.,.30,.075)*(wide*.050+strip*.075)*(1.+1.3*t);
    float glow=0.; vec3 inside=vec3(0.); float in_=0.; for(int y=-1;y<=1;++y) for(int x=-1;x<=1;++x){ vec2 k=id+vec2(x,y); if(k.x<0.||k.y<0.||k.x>=res.x||k.y>=res.y) continue; vec4 q=texelFetch(now,ivec2(k),0); if(q.r<.02) continue; float d=hole(p,k,q), up=first.x+(k.x+.5)*cell.x, m=(up-X)/cell.x, l=(house_+1.25*lamp.y*exp(-m*m*m*m*9.))*(q.g>.5?1.45:1.);
      if(d<aa){ float c=smoothstep(aa,-aa,d), foot=first.y+(k.y+.5)*cell.y+cell.y*.34, open=smoothstep(-aa,aa,p.y-(foot-q.r*cell.y*.68)); if(q.r>.98) open=1.; float cut_=smoothstep(0.,-2.6,d); vec3 thick=vec3(.10,.050,.022)+warm(l)*.22; vec3 lit=mix(thick,warm(back*(q.g>.5?1.45:1.))*(.90+.10*n),cut_); inside=mix(card*.42+warm(l)*.06,lit,open); in_=c; }
      else glow+=exp(-d/4.5)*l*l*.30*q.r+exp(-d/13.)*l*l*.10*q.r; }
    vec3 col=mix(card+vec3(1.,.46,.13)*glow,inside,in_); float corner=p.x+p.y-15.; col=mix(vec3(.008),col,smoothstep(-aa,aa,corner)); col+=vec3(.05,.036,.026)*smoothstep(1.6,.4,abs(corner-1.)); o=vec4(1.-exp(-col*1.75),1); }`],
  floor: [QUAD, HEAD + NOISE + `in vec2 uv; uniform vec2 box, px; uniform float base; out vec4 o; void main(){ vec2 p=vec2(uv.x,1.-uv.y)*box; float n=grain(uv*px/1.4), y=p.y-base, on=step(0.,y); vec3 wall=vec3(.013,.014,.016)*(.8+.35*p.y/base), top=vec3(.021,.023,.026)*exp(-y/60.)+vec3(.030,.033,.037)*exp(-y/1.2)*on; o=vec4(1.-exp(-mix(wall,top,on)*(.9+.2*n)*1.5),1); }`],
  slate: [QUAD, HEAD + NOISE + `in vec2 uv; uniform sampler2D art; uniform vec2 box, px; out vec4 o; void main(){ vec2 p=vec2(uv.x,1.-uv.y)*box; float n=grain(uv*px/1.4), t=texture(art,p/vec2(96.,64.)).r*2.-1., rule=abs(fract(p.y/22.+.5)-.5)*22.; vec3 col=vec3(.050,.056,.058)*(1.12-.42*p.y/box.y)*(1.+.42*t+.10*n); col*=1.-.45*smoothstep(.9,.3,rule); col+=vec3(.02)*smoothstep(.9,.3,abs(rule-1.)); o=vec4(1.-exp(-col*1.4),1); }`],
  bar: [HEAD + `in vec4 seg; in vec2 e; in vec3 ink; uniform vec2 box; out vec2 xy; flat out vec4 q; flat out vec3 c; void main(){ float m=7.; q=vec4(seg.zw,e); vec2 lo=e.y>.5?vec2(-m):vec2(-m,-seg.w*.8-2.), hi=e.y>.5?seg.zw+m:vec2(seg.z+m,seg.w+m); vec2 u=vec2((gl_VertexID&1)==0?lo.x:hi.x,(gl_VertexID>>1)==0?lo.y:hi.y); xy=u; c=ink; vec2 p=vec2(seg.x+u.x,e.y>.5?seg.y+u.y:seg.y-u.y)/box; gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1); }`,
    HEAD + `in vec2 xy; flat in vec4 q; flat in vec3 c; uniform float zoom, pitch; out vec4 o; void main(){ float aa=.7/zoom, w=q.x, h=q.y, l=q.z; vec2 a=vec2(max(-xy.x,xy.x-w),max(-xy.y,xy.y-h)); if(q.w>.5){ float d=max(a.x,a.y); o=vec4(1.-exp(-c*l*(smoothstep(aa,-aa,d)+exp(-max(d,0.)/2.)*.18)),0); return; }
    float v=xy.y, under=step(v,0.), y=abs(v), k=1.-under*(1.-.34*exp(-y/26.)), soft=aa+under*(.25+y*.045), side=smoothstep(soft,-soft,a.x), in_=smoothstep(soft,-soft,y-h), s=abs(fract(y/pitch)-.5)*pitch, seg_=smoothstep(pitch*.5-.55+soft,pitch*.5-.55-soft,s);
    float lit=side*in_*seg_, halo=exp(-max(a.x,0.)/2.6)*exp(-max(y-h,0.)/2.6)*.16, top=smoothstep(h-pitch*1.05,h-pitch*.95,y)*lit; o=vec4(1.-exp(-(c*l*k*(lit*1.05+halo)+vec3(1.)*l*k*top*.45)*1.3),0); }`],
  wire: [HEAD + `in vec4 seg; in vec2 e; in vec3 ink; uniform vec2 box; out vec2 xy; flat out vec4 q; void main(){ vec2 d=seg.zw-seg.xy; float l=length(d); vec2 t=l>1e-4?d/l:vec2(1,0), n=vec2(-t.y,t.x); float r=ink.x+2.+15.*max(e.x,e.y); float a=(gl_VertexID&1)==0?-r:l+r, b=(gl_VertexID>>1)==0?-r:r; xy=vec2(a,b); q=vec4(l,e,ink.x); vec2 p=(seg.xy+t*a+n*b)/box; gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1); }`,
    HEAD + `in vec2 xy; flat in vec4 q; uniform float zoom; out vec4 o; void main(){ float x=clamp(xy.x,0.,q.x), d=length(vec2(xy.x-x,xy.y)), w=q.w*.5, aa=.7/zoom, h=mix(q.y,q.z,q.x>.01?x/q.x:0.), in_=smoothstep(w+aa,w-aa,d), u=clamp(xy.y/w,-1.,1.);
    vec3 cold=vec3(.115,.108,.102)*(.55+.75*max(0.,.6-u)), hot=vec3(1.,.13,.012)*smoothstep(.02,.42,h)*1.5+vec3(.9,.62,.12)*smoothstep(.30,.80,h)*1.2+vec3(.5,.75,.85)*smoothstep(.62,1.05,h)*1.3; float far=max(0.,d-w);
    vec3 col=(cold+hot*(1.-.25*u*u))*in_+(vec3(1.,.24,.04)*exp(-far/2.2)*.50+vec3(1.,.20,.03)*exp(-far/6.5)*.20)*h*h*(1.-in_*.6)*smoothstep(15.,4.,far); o=vec4(1.-exp(-col*1.35),1); }`],
  piece: [HEAD + `in vec4 seg; in vec4 cut; uniform vec2 box; out vec2 t; void main(){ vec2 u=vec2(gl_VertexID&1,gl_VertexID>>1); t=mix(cut.xy,cut.zw,u); vec2 p=(seg.xy+u*seg.zw)/box; gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1); }`, HEAD + `in vec2 t; uniform sampler2D art; out vec4 o; void main(){ vec4 a=texture(art,t); o=vec4(a.rgb*a.a,a.a); }`],
});
/** one of the kit's pictures, for GL: null until it has come, and then the display draws again */
const laid = (/** @type {any} */ gl, /** @type {any} */ it, /** @type {any} */ A, /** @type {any} */ N, again = false) => { if (it.art) return it.art; if (!A.on) { if (!it.asked) { it.asked = true; A.there.then(() => { N.dirty = true; }); } return null; } gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); it.art = texture(gl, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, A.i], true, true); if (again) for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT); gl.generateMipmap(gl.TEXTURE_2D); return it.art; };
/** what a lamp's thread does on its way to TO */
const thread = (/** @type {Float32Array} */ now, /** @type {Float32Array} */ to, /** @type {number} */ secs, /** @type {boolean} */ still) => { let moves = false; for (let i = 0; i < now.length; ++i) { const t = clamp(to[i]), v = still ? t : t + (now[i] - t) * Math.exp(-secs / (t > now[i] ? 0.03 : 0.12)); if (Math.abs(v - t) < 0.004) now[i] = t; else { now[i] = v; moves = true; } } return moves; };

function panes(/** @type {any} */ cv, /** @type {any} */ o) {
  const n = o.at.length, want = new Float32Array(n), now = new Float32Array(n), bytes = new Uint8Array(n), A = picture('dp-cast');
  return glass(cv, { most: 1.2e6, ...o }, (/** @type {any} */ gl) => {
    const it = /** @type {any} */ ({ P: program(gl, 'panes'), lay: program(gl, 'pieces'), none: gl.createVertexArray(), level: texture(gl, [gl.R8, n, 1, 0, gl.RED, gl.UNSIGNED_BYTE, null], false), at: null, sized() { if (it.at) { gl.deleteTexture(it.at.t); gl.deleteFramebuffer(it.at.b); it.at = null; } } });
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); it.inks = texture(gl, [gl.RGB8, n, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, Uint8Array.from(o.at.flatMap((/** @type {any} */ _q, /** @type {number} */ i) => o.inks[i % o.inks.length]))], false); return it;
  }, (/** @type {any} */ gl, /** @type {any} */ it, /** @type {any} */ pass, /** @type {any} */ put, /** @type {number} */ secs, /** @type {any} */ N) => {
    want.fill(0); put(want); const moves = thread(now, want, secs, N.still); now.forEach((v, i) => { bytes[i] = Math.round(v * 255); }); gl.bindVertexArray(it.none);
    if (!it.at) { const t = texture(gl, [gl.RGBA8, cv.width, cv.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null], false), b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); it.at = { t, b, w: cv.width, h: cv.height }; gl.useProgram(it.lay.p); gl.uniform2fv(it.lay.u('at'), o.at.flat()); pass(it.lay, it.at, { box: [o.w, o.h], n, tall: o.tall || 1 }); }
    const art = laid(gl, it, A, N, true); if (!art) return moves; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, it.level); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, 1, gl.RED, gl.UNSIGNED_BYTE, bytes);
    pass(it.P, null, { now: it.at.t, level: it.level, inks: it.inks, art, box: [o.w, o.h], px: [cv.width, cv.height] }); return moves;
  });
}
function card(/** @type {any} */ cv, /** @type {any} */ o) {
  const { cols, rows } = o, holes = new Float32Array(2 * cols * rows), bytes = new Uint8Array(2 * cols * rows), lamp = { at: -1, on: 0 }, is = { at: -1, on: 0 }, A = picture('dp-press');
  return glass(cv, { most: 1.4e6, ...o }, (/** @type {any} */ gl) => ({ P: program(gl, 'card'), none: gl.createVertexArray(), t: texture(gl, [gl.RG8, cols, rows, 0, gl.RG, gl.UNSIGNED_BYTE, null], false) }), (/** @type {any} */ gl, /** @type {any} */ it, /** @type {any} */ pass, /** @type {any} */ put, /** @type {number} */ secs, /** @type {any} */ N) => {
    holes.fill(0); lamp.at = -1; lamp.on = 0; put(holes, lamp); holes.forEach((v, i) => { bytes[i] = Math.round(clamp(v) * 255); });
    // (the strip slides on to the next column; to any other it is there at once)
    const to = lamp.on ? lamp.at : is.at, by = N.still || is.on < 0.02 || Math.abs(to - is.at) > 1.6 ? 1 : 1 - Math.exp(-secs / 0.022); is.at += (to - is.at) * by; is.on = N.still ? lamp.on : lamp.on + (is.on - lamp.on) * Math.exp(-secs / 0.07); if (Math.abs(to - is.at) < 0.01) is.at = to; if (Math.abs(lamp.on - is.on) < 0.01) is.on = lamp.on;
    const art = laid(gl, it, A, N, true); if (!art) return false; gl.bindVertexArray(it.none); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, it.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RG, gl.UNSIGNED_BYTE, bytes);
    pass(it.P, null, { now: it.t, art, box: [o.w, o.h], px: [cv.width, cv.height], res: [cols, rows], first: [o.left, o.top], cell: [o.cw, o.rh], lamp: [is.at, is.on] }); return is.at !== to || is.on !== lamp.on;
  });
}
/** 'bars' and 'wires': many of one thing, and the kit's own parts between them */
function many(/** @type {any} */ cv, /** @type {string} */ kind, /** @type {any} */ o) {
  const wires = kind === 'wires', A = picture(wires ? 'dp-bead' : 'dp-pane'), S = wires && picture('dp-press'); let l = new Float32Array(9 * 512), n = 0, m = 0; const parts = new Float32Array(8 * 64);
  const one = (/** @type {number[]} */ ...v) => { if (9 * n + 9 > l.length) { const more = new Float32Array(l.length * 2); more.set(l); l = more; } l.set(v, 9 * n++); }, piece = (/** @type {number[]} */ ...v) => { if (8 * m + 8 <= parts.length) parts.set(v, 8 * m++); };
  const pen = { w: o.w, h: o.h, bar: (/** @type {number} */ x, /** @type {number} */ wide, /** @type {number} */ tall, /** @type {number} */ level, /** @type {number[]} */ ink) => one(x, o.base, wide, tall, level, 0, ink[0], ink[1], ink[2]), mark: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ level, /** @type {number[]} */ ink) => one(x, y, w, h, level, 1, ink[0], ink[1], ink[2]),
    // (the picture of the sheet is 24 by 96 units: its upper end, a stretch of it that is drawn out, and its foot)
    pane(/** @type {number} */ x, /** @type {number} */ top, /** @type {number} */ foot) { const a = 16, b = 30; piece(x - 12, top, 24, a, 0, 0, 1, a / 96); piece(x - 12, top + a, 24, foot - top - a - b, 0, a / 96, 1, 1 - b / 96); piece(x - 12, foot - b, 24, b, 0, 1 - b / 96, 1, 1); },
    wire(/** @type {ArrayLike<number>} */ p, /** @type {ArrayLike<number>} */ heat, wide = 2) { for (let i = 0; i + 3 < p.length; i += 2) one(p[i], p[i + 1], p[i + 2], p[i + 3], heat[i / 2], heat[i / 2 + 1], wide, 0, 0); }, bead: (/** @type {number} */ x, /** @type {number} */ y, size = 14) => piece(x - size / 2, y - size / 2, size, size, 0, 0, 1, 1) };
  return glass(cv, { most: 1.4e6, ...o }, (/** @type {any} */ gl) => {
    const it = /** @type {any} */ ({ P: program(gl, wires ? 'wire' : 'bar'), back: program(gl, wires ? 'slate' : 'floor'), part: program(gl, 'piece'), none: gl.createVertexArray(), va: gl.createVertexArray(), vb: gl.createBuffer(), pa: gl.createVertexArray(), pb: gl.createBuffer(), room: 0, under: {} });
    const lay = (/** @type {any} */ P, /** @type {any} */ va, /** @type {any} */ vb, /** @type {any[]} */ list, /** @type {number} */ step) => { gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); for (const [k, size, at] of list) { const a = P.a(k); if (a < 0) continue; gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, size, gl.FLOAT, false, step, at); gl.vertexAttribDivisor(a, 1); } };
    lay(it.P, it.va, it.vb, [['seg', 4, 0], ['e', 2, 16], ['ink', 3, 24]], 36); lay(it.part, it.pa, it.pb, [['seg', 4, 0], ['cut', 4, 16]], 32); gl.bufferData(gl.ARRAY_BUFFER, parts.byteLength, gl.DYNAMIC_DRAW); return it;
  }, (/** @type {any} */ gl, /** @type {any} */ it, /** @type {any} */ pass, /** @type {any} */ draw, /** @type {number} */ _secs, /** @type {any} */ N) => {
    n = m = 0; draw(pen); gl.bindVertexArray(it.none); const slate = S ? laid(gl, it.under, S, N, true) : null; if (S && !slate) return false; pass(it.back, null, { ...(slate ? { art: slate } : {}), box: [o.w, o.h], px: [cv.width, cv.height], base: o.base || 0 }); gl.enable(gl.BLEND);
    if (n) { gl.bindVertexArray(it.va); gl.bindBuffer(gl.ARRAY_BUFFER, it.vb); if (it.room < l.byteLength) gl.bufferData(gl.ARRAY_BUFFER, it.room = l.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, l, 0, 9 * n); gl.useProgram(it.P.p); gl.uniform2f(it.P.u('box'), o.w, o.h); gl.uniform1f(it.P.u('zoom'), cv.width / o.w); if (!wires) gl.uniform1f(it.P.u('pitch'), o.pitch || 5);
      // (where two pieces of a wire meet it is no hotter: the brighter of them is seen)
      if (wires) gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, wires ? gl.ONE : gl.ONE_MINUS_SRC_COLOR); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.blendEquation(gl.FUNC_ADD); }
    const art = m && laid(gl, it, A, N); if (art) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(it.part.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, art); gl.uniform1i(it.part.u('art'), 0); gl.uniform2f(it.part.u('box'), o.w, o.h); gl.bindVertexArray(it.pa); gl.bindBuffer(gl.ARRAY_BUFFER, it.pb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, parts, 0, 8 * m); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m); }
    gl.bindVertexArray(it.none); return false;
  });
}

// ---- and where there is no WebGL2, on a plain canvas
const rgb = (/** @type {number[]} */ t, a = 1) => `rgba(${t.map(v => Math.round(clamp(v) * 255)).join()},${clamp(a).toFixed(3)})`, tinted = (/** @type {number[]} */ t, /** @type {number} */ k) => `rgb(${t.map(v => Math.round(v * k)).join()})`;
function pieces(/** @type {any} */ o) {
  const paths = o.at.map(() => new root.Path2D());
  for (let y = 0; y < o.h; y += 4) {
    let from = 0, last = -1;
    for (let x = 0; x < o.w; x += 4) {
      let best = Infinity, k = 0;
      for (let i = 0; i < o.at.length; i++) {
        const [u, v] = o.at[i], d = (x - u) ** 2 + ((y - v) * (o.tall || 1)) ** 2;
        if (d < best) { best = d; k = i; }
      }
      if (k === last) continue;
      if (last >= 0) paths[last].rect(from, y, x - from, 4);
      from = x;
      last = k;
    }
    if (last >= 0) paths[last].rect(from, y, o.w - from, 4);
  }
  return paths;
}
function flat(/** @type {any} */ cv, /** @type {string} */ kind, /** @type {any} */ o) {
  const paths = kind === 'panes' ? pieces(o) : null;
  const g = cv.getContext('2d'); if (!g) return null; const want = new Float32Array(kind === 'card' ? 2 * o.cols * o.rows : (o.at || []).length), lamp = { at: -1, on: 0 };
  const pen = { w: o.w, h: o.h, bar(/** @type {number} */ x, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ l, /** @type {number[]} */ ink) { g.fillStyle = rgb(ink, l); g.fillRect(x, o.base - h, w, h); }, mark(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ l, /** @type {number[]} */ ink) { g.fillStyle = rgb(ink, l); g.fillRect(x, y, w, h); }, pane(/** @type {number} */ x, /** @type {number} */ top, /** @type {number} */ foot) { g.fillStyle = '#c9d6d8'; g.fillRect(x - 1.5, top, 3, foot - top); },
    wire(/** @type {any} */ p, /** @type {any} */ heat, wide = 2) { g.lineCap = 'round'; g.lineWidth = wide; for (let i = 0; i + 3 < p.length; i += 2) { const h = heat[i / 2]; g.strokeStyle = `rgb(${Math.round(90 + 165 * clamp(h * 1.6))},${Math.round(80 + 140 * h * h)},${Math.round(74 + 100 * h * h * h)})`; g.beginPath(); g.moveTo(p[i], p[i + 1]); g.lineTo(p[i + 2], p[i + 3]); g.stroke(); } }, bead(/** @type {number} */ x, /** @type {number} */ y, size = 14) { g.fillStyle = '#d8d2c6'; g.beginPath(); g.arc(x, y, size * 0.36, 0, 7); g.fill(); } };
  const N = { still: false, frames: 0, dirty: true, tail: 0, off() {}, show(/** @type {any} */ put) {
    D.bench.fit(cv, g, o); g.fillStyle = kind === 'card' ? '#3c2b20' : '#0c0d0e'; g.fillRect(0, 0, o.w, o.h); ++N.frames; N.dirty = false; if (kind === 'bars' || kind === 'wires') { put(pen); return false; } want.fill(0); lamp.on = 0; put(want, lamp);
    if (kind === 'card') { for (let i = 0; i < o.cols * o.rows; ++i) if (want[2 * i] > 0.02) { const c = i % o.cols; g.fillStyle = lamp.on && c === lamp.at ? '#fff3cf' : want[2 * i + 1] ? '#ffcf7a' : '#e08a35'; g.fillRect(o.left + (c + 0.12) * o.cw, o.top + (Math.floor(i / o.cols) + 0.16) * o.rh, o.cw * 0.76, o.rh * 0.68); } return false; }
    for (let k = 0; k < paths.length; ++k) {
      g.fillStyle = tinted(o.inks[k % o.inks.length], 0.3 + 0.6 * want[k]);
      g.fill(paths[k]);
    }
    return false;
  } };
  return N;
}
for (const [kind, make] of /** @type {any[]} */ ([['panes', panes], ['card', card], ['bars', (/** @type {any} */ cv, /** @type {any} */ o) => many(cv, 'bars', o)], ['wires', (/** @type {any} */ cv, /** @type {any} */ o) => many(cv, 'wires', o)]])) D.add(kind, make, (/** @type {any} */ cv, /** @type {any} */ o) => flat(cv, kind, o));
})(typeof window !== 'undefined' ? window : globalThis);
