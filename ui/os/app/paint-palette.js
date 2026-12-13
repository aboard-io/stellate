// STELLATE 88 core: PAINT's palette, its colour cycling and the TV's graphics (docs/STELLATE88.md 43.18;
// os/app/paint.js says how a panel and a command are added). First the maths, pure (a palette in, a new one out,
// nothing read from the screen or the clock, so node's tests load this file alone): a 12-bit colour's guns, SPREAD's
// ramp, the colours a composite signal can carry and MAKE SAFE's pull toward grey, colour cycling as the chip turns a
// clip's palette (the same rule, so the canvas's preview and the song's video agree) and the rows that twitter on an
// interlaced set. Then the panels PALETTE, CYCLE and TV and their commands: each change to the picture's palette or
// its cycles is one undo step, and an empty slot is made a picture first (one frame in the key colour). The drawing,
// and the clock the preview turns by, are the screen's (os/hires/pages/v-paint-palette.js). Defines S88App.paint's
// palette members (and module.exports in node: the maths).
(function (root) {
'use strict';
const PM = /** @type {PaintPalMaths} */ ({});
const c4 = (/** @type {number} */ v) => Math.max(0, Math.min(15, v | 0));
// ======================================================================= a colour: 0xRGB, each gun 0..15
PM.guns = c => [(c >> 8) & 15, (c >> 4) & 15, c & 15];
PM.rgb12 = (r, g, b) => (c4(r) << 8) | (c4(g) << 4) | c4(b);
PM.withGun = (c, k, v) => { const g = PM.guns(c); g[Math.max(0, Math.min(2, k | 0))] = v; return PM.rgb12(g[0], g[1], g[2]); };
// x / d rounded to the nearest whole number, a half away from nought, in integers (the same in any language)
const rdiv = (/** @type {number} */ x, /** @type {number} */ d) => (x < 0 ? -1 : 1) * Math.floor((2 * Math.abs(x) + d) / (2 * d));
// ======================================================================= the palette's edits
// SPREAD: the entries from a to b (either way round) a ramp from a's colour to b's, each gun on its own, rounded to the
// nearest (a half up) in integers; the two ends keep their colours
PM.spread = (pal, a, b) => {
  const out = pal.slice(), lo = Math.min(a, b), hi = Math.max(a, b), n = hi - lo; if (lo < 0 || hi >= pal.length || n < 2) return out;
  const p = PM.guns(pal[lo]), q = PM.guns(pal[hi]), at = (/** @type {number} */ k, /** @type {number} */ i) => p[k] + Math.floor((2 * (q[k] - p[k]) * i + n) / (2 * n));
  for (let i = 1; i < n; ++i) out[lo + i] = PM.rgb12(at(0, i), at(1, i), at(2, i));
  return out;
};
// SWAP's pixels: a frame with indexes a and b exchanged (with the palette's two entries exchanged it looks the same)
PM.swapPx = (px, a, b) => { const out = px.slice(); if (a === b) return out; for (let i = 0; i < out.length; ++i) { const v = out[i]; if (v === a) out[i] = b; else if (v === b) out[i] = a; } return out; };
// the greys: sixteen of each of the sixteen levels, black (the key) to white
PM.greys = () => Array.from({ length: 256 }, (_, k) => (k >> 4) * 0x111);
// ======================================================================= legal colours, what a TV can carry
// R, G, B 0..1; Y = 0.299 R + 0.587 G + 0.114 B, U = 0.492 (B - Y), V = 0.877 (R - Y), the chroma C = sqrt(U^2 + V^2).
// The signal swings Y +/- C: past 1.10 (about 110 IRE, over white) or under -0.20 it buzzes and bleeds on a set, so
// full yellow, cyan and green and the most saturated reds and blues are out. Floats: the screen's check, not the chip's
PM.HI = 1.10;
PM.LO = -0.20;
PM.yc = c => { const [r, g, b] = PM.guns(c).map(v => v / 15), y = 0.299 * r + 0.587 * g + 0.114 * b, u = 0.492 * (b - y), v = 0.877 * (r - y); return [y, Math.sqrt(u * u + v * v)]; };
PM.legal = c => { const [y, ch] = PM.yc(c); return y + ch <= PM.HI && y - ch >= PM.LO; };
PM.illegal = pal => { const out = []; for (let k = 0; k < pal.length; ++k) if (!PM.legal(pal[k] | 0)) out.push(k); return out; };
// MAKE SAFE: an illegal colour pulled toward its own grey (its luma as a 4-bit grey) in 12-bit steps, each gun the
// same part of its way there each step (so the hue holds: a gun moves a level a step at most), until it is legal. A
// grey is always legal, so it ends there at the most. A legal colour is kept as it is
PM.safe = c => {
  c = c | 0; if (PM.legal(c)) return c;
  const g = PM.guns(c), grey = Math.round(PM.yc(c)[0] * 15);
  for (let m = 14; m > 0; --m) { const t = PM.rgb12(grey + rdiv((g[0] - grey) * m, 15), grey + rdiv((g[1] - grey) * m, 15), grey + rdiv((g[2] - grey) * m, 15)); if (PM.legal(t)) return t; }
  return grey * 0x111;
};
PM.safePal = pal => pal.map(PM.safe);
// ======================================================================= colour cycling (clip.cycle, the chip's rule)
// The ranges apply in order, each on the palette the one before left. A range with on 0, rate 0, or fewer than two
// entries does nothing. lo and hi either way round: a = the lower, b = the higher, n = b - a + 1. It has turned
// steps = floor(beat ? beats * rate : seconds * rate) (rate: steps a second, or with beat steps a beat), and
// s = steps mod n (never negative). Forward (rev 0) entry a + i shows the colour entry a + ((i - s) mod n) had: the
// colours move up the range. rev 1: entry a + i shows a + ((i + s) mod n), down it. A new palette; the one given is
// left as it is
PM.cyclePal = (pal, cycles, seconds, beats) => PM.cycleBy(pal, cycles, (rate, beat) => Math.floor(beat ? beats * rate : seconds * rate));
// The chip's own form, exact in integers: t the frame period (0 the first), fps its frame rate, tempo in hundredths
// of a beat a minute; steps = floor(t rate / fps), or with beat floor(t tempo rate / (6000 fps)). The seconds and
// beats in floating point above can land a hair under a whole step that this lands on; the VSE-88 is held to this one
// (tests/vse88.test.mjs) and PREVIEW shows it
PM.cycleAt = (pal, cycles, t, fps, tempo) => PM.cycleBy(pal, cycles, (rate, beat) => Math.floor(beat ? t * tempo * rate / (6000 * fps) : t * rate / fps));
// the turning itself, the steps of each range given by stepsOf(rate, beat)
PM.cycleBy = (pal, cycles, stepsOf) => {
  const out = pal.slice(), top = out.length - 1;
  for (const c of cycles || []) {
    if (!c || (c.on != null && !c.on)) continue;
    const rate = (c.rate || 0) | 0, lo = (c.lo || 0) | 0, hi = (c.hi || 0) | 0; if (rate <= 0) continue;
    const a = Math.max(0, Math.min(top, Math.min(lo, hi))), b = Math.max(0, Math.min(top, Math.max(lo, hi))), n = b - a + 1; if (n < 2) continue;
    const steps = stepsOf(rate, !!c.beat), s = ((steps % n) + n) % n; if (!s) continue; // (NaN: not turned)
    const was = out.slice(a, b + 1);
    for (let i = 0; i < n; ++i) out[a + i] = was[c.rev ? (i + s) % n : (i - s + n) % n];
  }
  return out;
};
// ======================================================================= interlace twitter
// An interlaced set draws the odd rows in one field and the even in the next, each 25 or 30 times a second: a detail
// one row high is in one field only and flickers. The rows marked: runs of at least TW_RUN pixels each brighter than
// both the pixel above and the one below by TW_STEP or more, or darker than both by as much (a line one pixel high, not
// an edge). Brightness is the luma in integers, 299 R + 587 G + 114 B (white 15,000); TW_STEP a quarter of white.
// [y, x0, x1] a run, top to bottom, left to right
PM.TW_STEP = 3750;
PM.TW_RUN = 4;
PM.lumas = pal => Int32Array.from({ length: 256 }, (_, k) => { const [r, g, b] = PM.guns(pal[k] | 0); return 299 * r + 587 * g + 114 * b; });
PM.twitter = (px, w, h, pal, step = PM.TW_STEP, run = PM.TW_RUN) => {
  const L = PM.lumas(pal), out = [];
  for (let y = 1; y < h - 1; ++y) {
    let x0 = -1;
    for (let x = 0; x <= w; ++x) {
      let on = false;
      if (x < w) { const i = y * w + x, l = L[px[i]], up = l - L[px[i - w]], dn = l - L[px[i + w]]; on = (up >= step && dn >= step) || (up <= -step && dn <= -step); }
      if (on) { if (x0 < 0) x0 = x; }
      else if (x0 >= 0) { if (x - x0 >= run) out.push([y, x0, x - 1]); x0 = -1; }
    }
  }
  return out;
};
if (typeof module !== 'undefined' && module.exports) module.exports = PM;
// ======================================================================= the paint program's part (not node's)
const A = root.S88App; if (!A || !A.paint) return;
const C = root.S88C, PT = A.paint, vid = A.vid, clamp = root.S88Host.clamp;
Object.assign(PT, { palMaths: PM, cyclePal: PM.cyclePal, cycleAt: PM.cycleAt, spread: PM.spread, legal: PM.legal, illegal: PM.illegal, safe: PM.safe, safePal: PM.safePal, twitter: PM.twitter });
// the screen's state of the panels (U.paint.opt, beside the tools' own): CYCLE's preview (on while the canvas turns the
// colours) and the cycle shown; TV's twitter guide
PT.cycleUi = () => { const o = PT.ui().opt; return /** @type {PaintCycleUi} */ (o.CYCLE || (o.CYCLE = { preview: 0, sel: 0 })); };
PT.tvUi = () => { const o = PT.ui().opt; return /** @type {PaintTvUi} */ (o.TV || (o.TV = { twitter: 0 })); };
// the safe areas' choices (U.paint.guides: 1 action, 2 title, 3 both) and the ready-made palettes
PT.GUIDES = ['OFF', 'ACTION', 'TITLE', 'BOTH'];
PT.READY = ['DEFAULT', 'GREYS', 'TV SAFE'];
/** @type {number[][]} */
const ready = [];
PT.readyPal = i => ready[i] || (ready[i] = [PT.defPal, PM.greys, () => PM.safePal(PT.defPal())][clamp(i | 0, 0, 2)]());
// the picture's palette and cycles (an empty slot's: what a new picture has)
PT.palOf = s => { const c = PT.clip(s, PT.ui().slot); return c ? c.pal : PT.readyPal(0); };
PT.cyclesOf = s => { const c = PT.clip(s, PT.ui().slot); return (c && c.cycle) || []; };
PT.CYCLES = 4;
PT.rampCycle = (a, b) => ({ lo: Math.min(a, b), hi: Math.max(a, b), rate: 8, beat: 1, rev: 0, on: 1 });
const blank = () => new Uint8Array(PT.FRAME_BYTES);
const same = (/** @type {number[]} */ a, /** @type {number[]} */ b) => a.length === b.length && a.every((v, k) => (v | 0) === (b[k] | 0));
// the ops that give the slot's picture the palette pal: one entry changed, that entry (['clips', slot, 'pal', k]);
// more, the palette as one. An empty slot is made a picture first (one frame of colour 0, the palette a new picture
// has), unless pal is that palette
PT.palOps = (s, pal, slot = PT.ui().slot) => {
  const c = PT.clip(s, slot);
  if (!c) return same(pal, PT.readyPal(0)) || !PT.room(s) ? [] : vid.then(s, PT.putOps(s, slot, 0, blank()), t => PT.palOps(t, pal, slot));
  const diff = []; for (let k = 0; k < pal.length; ++k) if ((c.pal[k] | 0) !== (pal[k] | 0)) diff.push(k);
  if (!diff.length) return [];
  return diff.length === 1 ? vid.setOps(s, ['clips', slot, 'pal', diff[0]], pal[diff[0]] | 0) : vid.setOps(s, ['clips', slot, 'pal'], pal.map(v => v | 0));
};
// the ops that give the slot's picture these cycles (['clips', slot, 'cycle']), an empty slot made a picture first
PT.cycleOps = (s, list) => {
  const slot = PT.ui().slot, c = PT.clip(s, slot);
  if (!c) return !list.length || !PT.room(s) ? [] : vid.then(s, PT.putOps(s, slot, 0, blank()), t => PT.cycleOps(t, list));
  return vid.setOps(s, ['clips', slot, 'cycle'], list.slice(0, PT.CYCLES).map(q => ({ lo: clamp((q.lo || 0) | 0, 0, 255), hi: clamp((q.hi || 0) | 0, 0, 255), rate: clamp((q.rate || 0) | 0, 0, 255), beat: q.beat ? 1 : 0, rev: q.rev ? 1 : 0, on: q.on == null || q.on ? 1 : 0 })));
};
// SWAP: entries a and b exchanged and every frame's pixels of the two with them, so the picture looks the same: the
// clip as one op (its frames a string each from now, as a stroke leaves them)
PT.swapOps = (s, a, b) => {
  const slot = PT.ui().slot, c = PT.clip(s, slot); if (!c || a === b) return [];
  const pal = c.pal.slice(), t = pal[a]; pal[a] = pal[b]; pal[b] = t;
  const fd = []; for (let k = 0; k < c.n; ++k) fd.push(vid.frameTo(PM.swapPx(PT.frameOf(s, slot, k) || blank(), a, b)));
  return vid.setOps(s, ['clips', slot], Object.assign({}, c, { pal, fd, data: '', n: fd.length }));
};
// ======================================================================= the panels (their drawing: the screen's)
PT.panel({ key: 'PALETTE', name: 'PALETTE', tip: 'The picture\'s colours: red, green and blue, ramps, copies and swaps', order: 40 });
PT.panel({ key: 'CYCLE', name: 'CYCLE', tip: 'Runs of the palette turned round as the picture plays', order: 50 });
PT.panel({ key: 'TV', name: 'TV', tip: 'Safe areas, the key, twitter and the colours a TV can carry', order: 60 });
// ======================================================================= the commands
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const has = (/** @type {CommandCtx} */ c) => !!PT.clip(c.s, PT.ui().slot);
const can = (/** @type {CommandCtx} */ c) => has(c) || PT.room(c.s);
const FULL = 'The clip memory is full';
const byte = (/** @type {unknown} */ v, /** @type {number} */ d) => v == null ? d : clamp(/** @type {number} */ (v) | 0, 0, 255);
const GUNS = ['RED', 'GREEN', 'BLUE'];
// a cycle's settings: lo, hi and rate numbers 0..255, the rest a choice of two
/** @type {Record<string, [string, string, string[] | null]>} */
const CYK = { lo: ['FROM', 'The first colour of the run that turns', null], hi: ['TO', 'The last colour of the run that turns', null],
  rate: ['RATE', 'How fast it turns, in steps a second or a beat', null], beat: ['COUNTED', 'Steps counted a second, or a beat of the song', ['A SECOND', 'A BEAT']],
  rev: ['DIRECTION', 'Which way the colours move along the run', ['UP', 'DOWN']], on: ['CYCLE', 'This cycle turning or still', ['OFF', 'ON']] };
PT.CYCLE_KEYS = Object.keys(CYK);
PT.cycleKey = k => CYK[k] || null;
const nCyc = (/** @type {CommandCtx} */ c) => PT.cyclesOf(c.s).length;
// (the walk's way in to a command on a cycle: a cycle first)
const cycNeeds = (/** @type {CommandCtx} */ c) => nCyc(c) ? null : /** @type {[string, object]} */ (['paint.cycleAdd', {}]);
const selOf = (/** @type {CommandCtx} */ c) => clamp(PT.cycleUi().sel | 0, 0, Math.max(0, nCyc(c) - 1));
const kOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.k == null ? selOf(c) : a.k | 0;
C.defs('vid', [
  // ---- the palette
  { id: 'paint.gun', args: { gun: 'int', value: 'int' }, label: (c, a) => GUNS[clamp(a.gun | 0, 0, 2)], noIcon: 'a bar',
    tip: (c, a) => 'How much ' + GUNS[clamp(a.gun | 0, 0, 2)].toLowerCase() + ' the drawing colour has, 0 to 15', get: (c, a) => PM.guns(PT.palOf(c.s)[PT.ui().fg] | 0)[clamp(a.gun | 0, 0, 2)],
    range: { min: 0, max: 15 }, when: can, whyNot: FULL, gen: (c, r) => ({ gun: rnd(r, 3), value: rnd(r, 16) }),
    run: (c, a) => { const u = PT.ui(), pal = PT.palOf(c.s).slice(); pal[u.fg] = PM.withGun(pal[u.fg] | 0, a.gun | 0, clamp(a.value | 0, 0, 15)); return PT.palOps(c.s, pal); } },
  { id: 'paint.colour', args: { k: 'int', value: 'int' }, label: 'SET A COLOUR', noIcon: 'a number', tip: 'One of the picture\'s 256 colours set to a 12-bit red, green and blue',
    when: can, whyNot: FULL, gen: (c, r) => ({ k: rnd(r, 256), value: rnd(r, 4096) }),
    run: (c, a) => { const pal = PT.palOf(c.s).slice(); pal[clamp(a.k | 0, 0, 255)] = clamp(a.value | 0, 0, 4095); return PT.palOps(c.s, pal); } },
  { id: 'paint.rampPreview', args: { value: 'int' }, label: 'TRY A RAMP', noIcon: 'a choice',
    tip: (c, a) => ['Show the original colours', 'Preview the gradient between the two colours', 'Preview the gradient moving eight places per beat'][a.value] || 'Preview a gradient',
    on: (c, a) => (PT.cycleUi().ramp || 0) === a.value,
    when: (c, a) => !a.value || (Math.abs(PT.ui().fg - PT.ui().bg) >= 2 && (a.value !== 2 || nCyc(c) < PT.CYCLES)),
    whyNot: () => Math.abs(PT.ui().fg - PT.ui().bg) < 2 ? 'Choose two colours with room between them' : 'The picture already has four cycles',
    gen: (c, r) => ({ value: rnd(r, 3) }), run: (c, a) => { const o = PT.cycleUi(); o.ramp = clamp(a.value | 0, 0, 2); o.preview = 0; } },
  { id: 'paint.spread', args: { from: 'int?', to: 'int?', cycle: 'int?' }, label: 'SPREAD', icon: 'stairs', tip: (c, a) => a.cycle ? 'Keep the gradient and add its cycle to the picture' : 'Fill the colours between the drawing colour and background with a gradient',
    when: (c, a) => can(c) && (!a.cycle || nCyc(c) < PT.CYCLES) && Math.abs(byte(a.from, PT.ui().fg) - byte(a.to, PT.ui().bg)) >= 2, whyNot: (c, a) => !can(c) ? FULL : a.cycle && nCyc(c) >= PT.CYCLES ? 'The picture already has four cycles' : 'The drawing colour and the background must be two or more apart',
    gen: (c, r) => ({ from: rnd(r, 256), to: rnd(r, 256) }), run: (c, a) => {
      const u = PT.ui(), from = byte(a.from, u.fg), to = byte(a.to, u.bg), o = PT.cycleUi();
      const ops = PT.palOps(c.s, PM.spread(PT.palOf(c.s), from, to));
      o.ramp = 0;
      if (!a.cycle) return ops;
      o.sel = nCyc(c);
      return vid.then(c.s, ops, s => PT.cycleOps(s, PT.cyclesOf(s).concat(PT.rampCycle(from, to))));
    } },
  { id: 'paint.copyColour', args: { from: 'int?', to: 'int?' }, label: 'COPY', icon: 'dup', tip: 'The drawing colour copied into the background colour\'s place',
    when: (c, a) => can(c) && byte(a.from, PT.ui().fg) !== byte(a.to, PT.ui().bg), whyNot: c => !can(c) ? FULL : 'The drawing colour and the background are the same one',
    gen: (c, r) => ({ from: rnd(r, 256), to: rnd(r, 256) }), run: (c, a) => { const pal = PT.palOf(c.s).slice(); pal[byte(a.to, PT.ui().bg)] = pal[byte(a.from, PT.ui().fg)] | 0; return PT.palOps(c.s, pal); } },
  { id: 'paint.swap', args: { a: 'int?', b: 'int?' }, label: 'SWAP', icon: 'random', tip: 'The two colours exchanged, and their pixels, so the picture looks the same',
    when: (c, a) => has(c) && byte(a.a, PT.ui().fg) !== byte(a.b, PT.ui().bg), whyNot: c => !has(c) ? 'The slot is empty. Draw in it first' : 'The drawing colour and the background are the same one',
    gen: (c, r) => has(c) ? { a: rnd(r, 256), b: rnd(r, 256) } : null, run: (c, a) => PT.swapOps(c.s, byte(a.a, PT.ui().fg), byte(a.b, PT.ui().bg)) },
  { id: 'paint.palette', args: { value: 'int' }, label: (c, a) => PT.READY[clamp(a.value | 0, 0, 2)], noIcon: 'its label',
    tip: (c, a) => ['The palette a new picture has', 'Sixteen greys, sixteen of each, black to white', 'The palette a new picture has, its colours made legal for TV'][clamp(a.value | 0, 0, 2)],
    on: (c, a) => same(PT.palOf(c.s), PT.readyPal(a.value | 0)), when: can, whyNot: FULL, gen: (c, r) => ({ value: rnd(r, PT.READY.length) }),
    run: (c, a) => PT.palOps(c.s, PT.readyPal(a.value | 0)) },
  // ---- colour cycling
  { id: 'paint.cycleRange', needs: cycNeeds, args: { value: 'int' }, label: (c, a) => 'CYCLE ' + (clamp(a.value | 0, 0, 3) + 1), noIcon: 'its number', tip: 'Which of the picture\'s cycles the panel shows',
    on: (c, a) => selOf(c) === (a.value | 0) && nCyc(c) > 0, when: (c, a) => (a.value | 0) >= 0 && (a.value | 0) < nCyc(c), whyNot: 'The picture has no cycle there yet. + CYCLE adds one',
    gen: (c, r) => nCyc(c) ? { value: rnd(r, nCyc(c)) } : null, run: (c, a) => { PT.cycleUi().sel = clamp(a.value | 0, 0, PT.CYCLES - 1); } },
  { id: 'paint.cycleAdd', args: {}, label: 'ADD A CYCLE', short: '+ CYCLE', icon: 'plus', tip: 'A new cycle over the colours from the background to the drawing colour',
    when: c => can(c) && nCyc(c) < PT.CYCLES, whyNot: c => !can(c) ? FULL : 'A picture has four cycles at most', gen: c => can(c) && nCyc(c) < PT.CYCLES ? {} : null,
    run: c => { const u = PT.ui(), l = PT.cyclesOf(c.s); let lo = Math.min(u.fg, u.bg), hi = Math.max(u.fg, u.bg); if (hi === lo) { hi = Math.min(255, lo + 15); lo = hi - 15; }
      PT.cycleUi().sel = l.length; return PT.cycleOps(c.s, l.concat([{ lo, hi, rate: 8, beat: 0, rev: 0, on: 1 }])); } },
  { id: 'paint.cycleDel', needs: cycNeeds, args: { k: 'int?' }, label: 'REMOVE THE CYCLE', short: '- CYCLE', icon: 'del', tip: 'Take the cycle shown out of the picture',
    when: (c, a) => kOf(c, a) >= 0 && kOf(c, a) < nCyc(c), whyNot: 'The picture has no cycles', gen: (c, r) => nCyc(c) ? { k: rnd(r, nCyc(c)) } : null,
    run: (c, a) => { const k = kOf(c, a), l = PT.cyclesOf(c.s).filter((q, j) => j !== k); PT.cycleUi().sel = Math.max(0, Math.min(k, l.length - 1)); return PT.cycleOps(c.s, l); } },
  { id: 'paint.cycleSet', needs: cycNeeds, args: { k: 'int?', key: 'str', value: 'int' }, label: (c, a) => (CYK[a.key] || ['A SETTING'])[0], noIcon: 'a number or a choice',
    tip: (c, a) => (CYK[a.key] || ['', 'A setting of the cycle'])[1], get: (c, a) => { const q = PT.cyclesOf(c.s)[kOf(c, a)]; return q && a.key in CYK ? /** @type {any} */ (q)[a.key] | 0 : 0; },
    opts: (c, a) => ((CYK[a.key] || [])[2] || []).slice(), range: { min: 0, max: 255 },
    when: (c, a) => a.key in CYK && kOf(c, a) >= 0 && kOf(c, a) < nCyc(c), whyNot: 'The picture has no cycles. + CYCLE adds one',
    gen: (c, r) => { if (!nCyc(c)) return null; const key = PT.CYCLE_KEYS[rnd(r, PT.CYCLE_KEYS.length)]; return { k: rnd(r, nCyc(c)), key, value: CYK[key][2] ? rnd(r, 2) : rnd(r, 256) }; },
    run: (c, a) => { const k = kOf(c, a); if (!(a.key in CYK)) return []; return PT.cycleOps(c.s, PT.cyclesOf(c.s).map((q, j) => j === k ? Object.assign({}, q, { [a.key]: clamp(a.value | 0, 0, CYK[a.key][2] ? 1 : 255) }) : q)); } },
  { id: 'paint.cycleFrom', needs: c => cycNeeds(c) || (PT.ui().fg === PT.ui().bg ? /** @type {[string, object]} */ (['paint.fg', { value: (PT.ui().bg + 1) % 256 }]) : null), // (the two colours the same: another to draw with)
    args: { k: 'int?' }, label: 'FROM THE COLOURS', short: 'BG TO FG', icon: 'stairs', tip: 'The cycle shown set to run from the background to the drawing colour',
    when: (c, a) => kOf(c, a) >= 0 && kOf(c, a) < nCyc(c) && PT.ui().fg !== PT.ui().bg, whyNot: c => !nCyc(c) ? 'The picture has no cycles. + CYCLE adds one' : 'The drawing colour and the background are the same one',
    gen: (c, r) => nCyc(c) ? { k: rnd(r, nCyc(c)) } : null,
    run: (c, a) => { const k = kOf(c, a), u = PT.ui(); return PT.cycleOps(c.s, PT.cyclesOf(c.s).map((q, j) => j === k ? Object.assign({}, q, { lo: Math.min(u.fg, u.bg), hi: Math.max(u.fg, u.bg) }) : q)); } },
  { id: 'paint.cyclePreview', args: {}, label: 'PREVIEW', icon: 'loop', tip: 'The canvas turns the colours as the picture will play, while it is lit',
    on: () => !!PT.cycleUi().preview, gen: () => ({}), run: () => { const o = PT.cycleUi(); o.preview = o.preview ? 0 : 1; } },
  // ---- the TV
  { id: 'paint.guides', args: { value: 'int' }, label: 'SAFE AREAS', noIcon: 'a choice', tip: 'Guides over the picture for the edges a TV crops',
    get: () => clamp(PT.ui().guides | 0, 0, 3), opts: () => PT.GUIDES.slice(), gen: (c, r) => ({ value: rnd(r, PT.GUIDES.length) }), run: (c, a) => { PT.ui().guides = clamp(a.value | 0, 0, 3); } },
  { id: 'paint.key', args: {}, label: 'SHOW THE KEY', noIcon: 'its label', tip: 'Colour 0, the key, shown as a checker where the picture under will show',
    on: () => !!PT.ui().key, gen: () => ({}), run: () => { const u = PT.ui(); u.key = u.key ? 0 : 1; } },
  { id: 'paint.twitter', args: {}, label: 'TWITTER', noIcon: 'its label', tip: 'Mark the rows a line one pixel high would flicker on an interlaced TV',
    on: () => !!PT.tvUi().twitter, gen: () => ({}), run: () => { const o = PT.tvUi(); o.twitter = o.twitter ? 0 : 1; } },
  { id: 'paint.makeSafe', args: {}, label: 'MAKE SAFE', icon: 'smooth', tip: 'Each colour too bright or too strong for TV pulled toward its own grey',
    when: c => can(c) && PM.illegal(PT.palOf(c.s)).length > 0, whyNot: c => !can(c) ? FULL : 'Every colour of the picture is legal for TV',
    gen: c => can(c) && PM.illegal(PT.palOf(c.s)).length ? {} : null, run: c => PT.palOps(c.s, PM.safePal(PT.palOf(c.s))) },
]);
})(typeof window !== 'undefined' ? window : globalThis);
