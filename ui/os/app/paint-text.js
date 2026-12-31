(function () {
'use strict';
const Host = window.S88Host;
const C = window.S88C;
const A = window.S88App;
const R = window.S88Raster;
const PT = A.paint, vid = A.drawings;
const TX = PT.text = /** @type {PaintTextApi} */ ({});
const clamp = Host.clamp;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
// The eleven original OFL outlines and the disk's display treatments.
PT.font = (name,size) => {
  const base=['BLOCK','DOTS','OUTLINE','STRIPES','SLANT','SHADOW','BUBBLE','TALL'].includes(name)
    ? name==='BUBBLE'?'ROUND':name==='TALL'?'NEWS':'SANS':name;
  return size+'px '+(name==='PIXEL'?'DepartureMono,monospace':'V'+base+',sans-serif');
};
PT.letter = (ctx,name,text,x,y,size) => {
  ctx.save();
  ctx.translate(x,y);
  if(name==='SLANT') ctx.transform(1,0,-.24,1,0,0);
  if(name==='TALL') ctx.scale(.67,1);
  if(name==='SHADOW'){ctx.shadowColor=String(ctx.fillStyle);ctx.shadowOffsetX=ctx.shadowOffsetY=size*.08;}
  if(name==='OUTLINE'||name==='BUBBLE'||name==='BLOCK'){
    ctx.lineWidth=size*(name==='BUBBLE'?.12:.045);
    ctx.lineJoin=name==='BLOCK'?'miter':'round';
    ctx.strokeStyle=ctx.fillStyle;ctx.strokeText(text,0,0);
  }
  if(name==='DOTS'||name==='STRIPES'){
    const w=ctx.measureText(text).width+size,step=Math.max(2,size/14);
    ctx.beginPath();
    for(let j=-size;j<=size;j+=step){
      if(name==='STRIPES') ctx.rect(-w,j,2*w,step*.65);
      else for(let i=-w;i<=w;i+=step){
        ctx.moveTo(i+step*.44,j);ctx.arc(i,j,step*.44,0,2*Math.PI);
      }
    }
    ctx.clip();
  }
  if(name!=='OUTLINE') ctx.fillText(text,0,0);
  ctx.restore();
};
PT.canType = () => !!window.S88Motion || typeof document!=='undefined';
PT.typeset = (font,size,s) => {
  const name=vid.FONTS[font]||'SANS';
  const canvas=typeof document!=='undefined' && document.createElement?.('canvas');
  const ctx=canvas && canvas.getContext?.('2d');
  if(!ctx || !ctx.measureText){
    // Hosts without a font engine use Motion's vector alphabet.
    const mo=window.S88Motion;
    const w=Math.max(1,Math.ceil(size*(s.length+1))),h=Math.ceil(size*1.5);
    const sc=mo.defScene();
    sc.shapes=[mo.defShape('TEXT',{text:s,face:font%3,h:size*mo.H/h,
      keys:[{...mo.defKey(0),s:100}]})];
    const mask=mo.render(sc,0,{width:w,height:h}).px.map((v)=>v?255:0);
    return {w,h,width:w,mask};
  }
  const face=PT.font(name,size);
  ctx.font=face;
  const width=ctx.measureText(s).width;
  const w=canvas.width=Math.max(1,Math.ceil(Math.min(width,PT.W*2)+size*.6)),h=canvas.height=Math.ceil(size*1.6);
  ctx.font=face;
  PT.letter(ctx,name,s,size*.3,size*1.15,size);
  const data=ctx.getImageData(0,0,w,h).data,mask=new Uint8Array(w*h);
  for(let i=0;i<mask.length;i++) mask[i]=data[i*4+3]||0;
  return {w,h,width,mask};
};
// ======================================================================= the settings
TX.MAX = 40; // letters
TX.SIZES = { min: 7, max: 100, def: 24 };
TX.OUTLINE_MAX = 3; TX.SHADOW_MAX = 8;
/** @type {PaintTextValues} */
const DEF = { words: 'Stellate', face: 0, size: TX.SIZES.def, outline: 0, shadow: 0 };
const own = () => { const u = PT.ui(); if (!u.opt) u.opt = {}; return u.opt.TEXT || (u.opt.TEXT = {}); };
// the faces there are: the ROM's four, the cartridge's eight while it is in its slot, FACES DISK 1's eight while it is in
// Brush lettering uses the drawing library's face list.
TX.faces = () => vid.facesIn();
TX.font = (/** @type {number} */ face) => Math.max(0, vid.FONTS.indexOf(TX.faces()[face]));
// Keep Unicode code points intact.
TX.clean = s => Array.from(String(s??'')).slice(0,TX.MAX).join('');
TX.get = () => {
  const o = own(), n = TX.faces().length;
  return { words: o.words == null ? DEF.words : TX.clean(o.words), face: clamp((o.face == null ? DEF.face : o.face) | 0, 0, n - 1),
    size: clamp((o.size == null ? DEF.size : o.size) | 0, TX.SIZES.min, TX.SIZES.max), outline: clamp((o.outline | 0), 0, TX.OUTLINE_MAX), shadow: clamp((o.shadow | 0), 0, TX.SHADOW_MAX) };
};
TX.put = v => Object.assign(own(), v);
// ======================================================================= the brush
// the words' face as a mask cut to its letters (coverage at least half: the picture's pixels have one colour each),
// or null (no words, no chip)
TX.mask = v => {
  const t = v.words.trim() ? PT.typeset(TX.font(v.face), v.size, v.words) : null; if (!t || !t.mask) return null;
  let x0 = t.w, x1 = -1, y0 = t.h, y1 = -1;
  for (let y = 0; y < t.h; ++y) for (let x = 0; x < t.w; ++x) if (t.mask[y * t.w + x] >= 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, px = new Uint8Array(w * h);
  for (let y = 0; y < h; ++y) for (let x = 0; x < w; ++x) px[y * w + x] = t.mask[(y + y0) * t.w + x + x0] >= 128 ? 1 : 0;
  return { w, h, px };
};
// the brush: the face in fg; round it OUTLINE pixels (a disc's) and SHADOW pixels down and right of the face and its
// outline, both in bg; the key the first colour that is neither; its handle in the middle. Its side kept to the
// picture's width (PT.BRUSH_MAX). Null when there is nothing to set
// (kept a while, by what made it; forgotten when the hook changes)
/** @type {Map<string, RasterBrush | null>} */
const made = new Map();
/** @type {unknown} */
let hook = null;
TX.brush = (fg, bg, v = TX.get()) => {
  fg &= 255; bg &= 255;
  const loaded=typeof document!=='undefined' && document.fonts?.check(PT.font(vid.FONTS[v.face]||'SANS',v.size));
  const k = [v.words, v.face, v.size, v.outline, v.shadow, fg, bg,loaded].join('|');
  if (hook !== PT.typeset) { made.clear(); hook = PT.typeset; }
  if (made.has(k)) return /** @type {RasterBrush | null} */ (made.get(k));
  const m = TX.mask(v); if (!m) { made.set(k, null); return null; }
  const ol = v.outline, sh = v.shadow, pad = ol, w = Math.min(PT.BRUSH_MAX || PT.W, m.w + 2 * pad + sh), h = Math.min(PT.H, m.h + 2 * pad + sh);
  let key = 0; while (key === fg || key === bg) key++;
  const br = { w, h, px: new Uint8Array(w * h).fill(key), ox: w >> 1, oy: h >> 1, key };
  const face = (/** @type {number} */ x, /** @type {number} */ y) => x >= 0 && y >= 0 && x < m.w && y < m.h && m.px[y * m.w + x] === 1;
  // the face grown by the outline (a disc of radius ol), in the brush's places
  const grown = new Uint8Array(w * h);
  for (let y = 0; y < h; ++y) for (let x = 0; x < w; ++x) {
    let on = false;
    for (let dy = -ol; dy <= ol && !on; ++dy) for (let dx = -ol; dx <= ol && !on; ++dx) if (dx * dx + dy * dy <= ol * ol + ol && face(x - pad + dx, y - pad + dy)) on = true;
    grown[y * w + x] = on ? 1 : 0;
  }
  if (sh) for (let y = sh; y < h; ++y) for (let x = sh; x < w; ++x) if (grown[(y - sh) * w + x - sh]) br.px[y * w + x] = bg;
  for (let i = 0; i < w * h; ++i) if (grown[i]) br.px[i] = bg;
  for (let y = 0; y < h; ++y) for (let x = 0; x < w; ++x) if (face(x - pad, y - pad)) br.px[y * w + x] = fg;
  made.set(k, br); if (made.size > 32) made.delete(/** @type {string} */ (made.keys().next().value));
  return br;
};
// how far the words run past the picture's right edge, in pixels (0 when they fit): what is past it is cut
/** @type {[string, unknown, number]} */
let overWas = ['', null, 0];
TX.over = (v = TX.get()) => {
  const k = [v.words, v.face, v.size].join('|'); if (overWas[0] === k && overWas[1] === PT.typeset) return overWas[2];
  const t = v.words.trim() ? PT.typeset(TX.font(v.face), v.size, v.words) : null, n = t ? Math.max(0, t.width - Math.min(t.w, PT.W)) : 0;
  overWas = [k, PT.typeset, n]; return n;
};
// why there is nothing to set, in words ('' when there is)
TX.why = (v = TX.get()) => !v.words.trim() ? 'Type the words first' : !PT.canType() ? 'The letters are the video chip\'s, and it is not running here' : '';
// ======================================================================= the tool, the panel
// TEXT: a press puts the words down there, their middle at the pointer, in their own colours (the face in the colour,
// the outline and the shadow in the background colour)
PT.tool({ key: 'TEXT', name: 'TEXT', icon: 'shText', order: 75, kind: 'click', cursor: 'cross', tip: 'Press to put the words down, set in the TEXT panel\'s face',
  apply: (bm, pts, o) => { const p = pts[pts.length - 1], br = p && TX.brush(o.fg, o.bg); if (br) R.stamp(bm, br, p[0], p[1], 'MATTE', o.fg); } });
// ======================================================================= the commands
/** @type {(id: string, key: 'size' | 'outline' | 'shadow', label: string, min: number, max: number, tip: string) => CommandSpec} */
const num = (id, key, label, min, max, tip) => ({ id, args: { value: 'int' }, label, noIcon: 'a number', tip, writes: [], get: () => TX.get()[key], range: { min, max },
  gen: (c, r) => ({ value: min + rnd(r, max - min + 1) }), run: (c, a) => { TX.put({ [key]: clamp(Math.round(+a.value || 0), min, max) }); } });
C.defs('vid', [
  { id: 'paint.text.words', args: { value: 'str' }, label: 'THE WORDS', noIcon: 'text', tip: 'What TEXT sets: one line, ' + TX.MAX + ' letters at most', writes: [],
    get: () => TX.get().words, gen: (c, r) => ({ value: ['Stellate', 'NEWS AT TEN', 'Hello', ''][rnd(r, 4)] }), run: (c, a) => { TX.put({ words: TX.clean(a.value) }); } },
  { id: 'paint.text.face', args: { value: 'int' }, label: 'FACE', noIcon: 'a choice', tip: 'The face for the words, from the type ROM, the cartridge or the disk', writes: [],
    get: () => TX.get().face, opts: () => TX.faces(), when: (c, a) => a.value == null || (a.value | 0) < TX.faces().length, whyNot: 'That face is on TYPE CARTRIDGE 1 or FACES DISK 1, which is out',
    gen: (c, r) => ({ value: rnd(r, TX.faces().length) }), run: (c, a) => { TX.put({ face: clamp(a.value | 0, 0, TX.faces().length - 1) }); } },
  num('paint.text.size', 'size', 'SIZE', TX.SIZES.min, TX.SIZES.max, 'How tall the capitals are, in pixels'),
  num('paint.text.outline', 'outline', 'OUTLINE', 0, TX.OUTLINE_MAX, 'A line this many pixels wide round the letters, in the background colour'),
  num('paint.text.shadow', 'shadow', 'SHADOW', 0, TX.SHADOW_MAX, 'A shadow this many pixels down and right, in the background colour'),
  { id: 'paint.text.brush', args: {}, label: 'AS A BRUSH', icon: 'pickup', tip: 'The words picked up as your brush, to draw with, turn, or fly in with MOVE', writes: [],
    when: () => !TX.why() && !!TX.brush(PT.ui().fg, PT.ui().bg), whyNot: () => TX.why() || 'The words have no letters to set', gen: () => TX.why() ? null : {},
    run: () => { const u = PT.ui(), br = TX.brush(u.fg, u.bg); if (!br) return; PT.setCustom(br); u.mode = PT.MODES.indexOf('MATTE'); u.tool = 'DRAW'; } },
]);
})();
