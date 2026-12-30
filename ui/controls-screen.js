// THE SMALL SCREEN of a control surface: 128 by 64 dots, each on or off, as a portable controller has it (docs/CONTROLS.md, section
// 4). It takes a view (ui/os/core/control-surface.js) and gives the dots. No page, no canvas: the panel paints them
// (ui/controls-panel.js) and a device could send them. From the top: where you are, light on dark turned round; the knobs,
// the one touched alone and twice as high, or three rows of the menu; and what was said last, or the tempo.
// Defines window.S88ControlScreen.
(function (root) {
'use strict';
const W = 128, H = 64;

// Letters five dots wide and seven high, a column to a pair of digits, the top dot the lowest bit. From the space to ~.
const FONT = ('0000000000 00005f0000 0007000700 147f147f14 242a7f2a12 2313086462 3649562050 0000070000 001c224100 0041221c00 2a1c7f1c2a 08083e0808'
  + ' 0050300000 0808080808 0000606000 2010080402 3e5149453e 00427f4000 7249494946 2141494d33 1814127f10 2745454539 3c4a494931 4121110907'
  + ' 3649494936 464949291e 0000140000 0040340000 0008142241 1414141414 0041221408 0201590906 3e415d594e 7c1211127c 7f49494936 3e41414122'
  + ' 7f4141413e 7f49494941 7f09090901 3e41415173 7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f021c027f 7f0408107f 3e4141413e'
  + ' 7f09090906 3e4151215e 7f09192946 2649494932 03017f0103 3f4040403f 1f2040201f 3f4038403f 6314081463 0304780403 6159494d43 007f414141'
  + ' 0204081020 004141417f 0402010204 4040404040 0003070800 2054547840 7f28444438 3844444428 384444287f 3854545418 00087e0902 18a4a49c78'
  + ' 7f08040478 00447d4000 2040403d00 7f10284400 00417f4000 7c04780478 7c08040478 3844444438 fc18242418 18242418fc 7c08040408 4854545424'
  + ' 04043f4424 3c4040207c 1c2040201c 3c4030403c 4428102844 4c9090907c 4464544c44 0008364100 0000770000 0041360800 0201020402').split(' ')
  .map(s => (s.match(/../g) || []).map(x => parseInt(x, 16)));
// (no wider than it is drawn, so eight letters fit over a knob)
const trim = cols => { const ink = cols.map((c, i) => (c ? i : -1)).filter(i => i >= 0); return ink.length ? cols.slice(ink[0], ink[ink.length - 1] + 1) : [0, 0, 0]; };
const GLYPHS = new Map(FONT.map((cols, i) => [String.fromCharCode(32 + i), trim(cols)]));
GLYPHS.set('\u00b0', [7, 5, 7]); GLYPHS.set('f', [8, 126, 9]); GLYPHS.set('t', [4, 63, 68]);
/** a letter's columns: its own, or without its accent, or a box where this small font has none */
const glyph = c => GLYPHS.get(c) || (c.normalize && GLYPHS.get(c.normalize('NFD')[0])) || [127, 65, 65, 127];
const letters = s => [...String(s).replace(/[\u2066-\u2069]/g, '')].map(glyph);
const wide = (s, k = 1) => letters(s).reduce((n, g) => n + (g.length + 1) * k, -k);
/** the text as it fits in ROOM dots: the end goes */
function fit(s, room, k = 1) { let t = String(s); while (t && wide(t, k) > room) t = t.slice(0, -1); return t.replace(/\s+$/, ''); }

/** a name for a narrow place: without its last vowels, not its last letters, while that is enough */
function brief(s, room) {
  // (a number at the end is what tells two alike apart: it stays)
  const number = (String(s).match(/\d+$/) || [''])[0]; let t = String(s).slice(0, String(s).length - number.length); if (number) room -= wide(number) + 1;
  while (wide(t) > room) { const less = t.replace(/^(.+)[aeiou](.*?)$/, '$1$2'); if (less === t) break; t = less; }
  return fit(t, room) + number;
}
/** a value for a narrow place: keep kHz/s distinctions and trailing digits */
function amount(s, room) {
  s = String(s); if (wide(s) <= room) return s;
  const m = /^([-+]?\d+(?:\.\d+)?)\s+(kHz|Hz|ms|s|dB|st|bpm|cents)$/i.exec(s);
  if (m) {
    const tag = m[2] === 'kHz' ? 'k' : m[2] === 's' ? 's' : '';
    return fit(m[1] + tag, room);
  }
  return brief(s, room);
}

/** a sheet of dots to draw on @param {Uint8Array} [out] */
function sheet(out) {
  const dots = out && out.length === W * H ? (out.fill(0), out) : new Uint8Array(W * H);
  const box = (x, y, w, h, on = 1) => { for (let j = Math.max(0, y); j < Math.min(H, y + h); ++j) for (let i = Math.max(0, x); i < Math.min(W, x + w); ++i) dots[j * W + i] = on; };
  const text = (s, x, y, { k = 1, on = 1, room = W - x } = {}) => {
    for (const cols of letters(fit(s, room, k))) { cols.forEach((c, i) => { for (let j = 0; j < 8; ++j) if (c >> j & 1) box(x + i * k, y + j * k, k, k, on); }); x += (cols.length + 1) * k; }
    return x;
  };
  /** how far along something is: a frame with a part of it filled */
  const bar = (x, y, w, h, at) => { box(x, y, w, h); box(x + 1, y + 1, w - 2, h - 2, 0); box(x + 1, y + 1, Math.round((w - 2) * at), h - 2); };
  return { dots, box, text, bar };
}

const HEAD = 10, FOOT = 49;
/** a line broken at a space so that it fits twice */
function twoLines(s) {
  const w = String(s).split(' '); let a = ''; while (w.length && wide((a + ' ' + w[0]).trim()) <= W) a = (a + ' ' + w.shift()).trim();
  return a ? [a, w.join(' ')] : [s, ''];
}
/** one knob over the whole width, its value twice as high: read from further off, and by eyes that see less */
function big(s, k) {
  s.text(k.name, 0, HEAD + 3, { k: wide(k.name, 2) <= W && !k.why ? 2 : 1 });
  s.text(k.enabled ? wide(k.long, 2) <= W ? k.long : k.text : k.why, 0, HEAD + 19, { k: k.enabled ? 2 : 1 });
  if (k.enabled) s.bar(0, FOOT - 5, W, 5, k.at);
}
function knobs(s, list) {
  const cols = list.length > 4 ? 4 : Math.max(1, Math.min(2, list.length)), rows = Math.max(1, Math.ceil(list.length / cols)), w = W / cols, h = rows > 1 ? 19 : 38;
  list.forEach((k, i) => {
    if (!k) return; const x = i % cols * w, y = HEAD + Math.floor(i / cols) * h;
    s.text(brief(k.short, w - 2), x, y); if (k.enabled) s.text(amount(k.text, w - 2), x, y + 8);
    if (k.enabled) s.box(x, y + 16, Math.max(1, Math.round((w - 3) * k.at)), 2); // (a short line is low, a long one high)
  });
}
function menu(s, v) {
  const first = Math.max(0, Math.min(v.row - 1, v.rows.length - 3));
  v.rows.slice(first, first + 3).forEach((r, i) => {
    const y = HEAD + 1 + i * 12, here = first + i === v.row; if (here) s.box(0, y, W, 11);
    s.text(r.label, 2, y + 2, { on: here ? 0 : 1, room: W - 14 }); if (r.kind === 'place') s.text('>', W - 8, y + 2, { on: here ? 0 : 1 });
  });
}
/** The dots of a view (track.t below 0: a place with no tracks). touched: the knob to show alone, -1 for none; toast: what was said, '' for nothing; none: words for an
 * empty place; tempo, bar: the tempo and the bar of the steps, in words. @returns {Uint8Array} 128 across, 64 down, 1 where it is lit */
function draw(v, { touched = v.touched, toast = '', none = '', tempo = String(Math.round(v.bpm)), bar = v.bar + 1 + '/' + v.bars, out = null } = {}) {
  const s = sheet(out), listed = v.shows === 'menu' && !v.knobs[touched], pages = listed ? v.row + 1 + '/' + v.rows.length : v.pages > 1 ? v.page + 1 + '/' + v.pages : '', right = W - wide(pages) - 2;
  s.box(0, 0, W, HEAD - 1); if (pages) s.text(pages, right, 1, { on: 0 });
  const x = s.text((v.track.t < 0 ? '' : v.track.t + 1 + ' ') + v.track.name, 2, 1, { on: 0, room: 52 }); s.text(v.title, x + 5, 1, { on: 0, room: (pages ? right : W) - x - 9 });
  const one = v.knobs[touched] || (v.knobs.length === 1 && v.knobs[0]);
  if (listed) menu(s, v); else if (one) big(s, one); else knobs(s, v.knobs);
  if (!v.knobs.some(Boolean) && v.shows !== 'menu') s.text(none, 0, HEAD + 14);
  if (toast) twoLines(toast).forEach((t, i) => s.text(t, 0, FOOT - 1 + i * 8));
  else {
    if (v.playing) [7, 5, 3, 1].forEach((h, i) => s.box(i, FOOT + 5 + i, 1, h)); else s.box(0, FOOT + 6, 5, 5);
    s.text(tempo, 9, FOOT + 5); if (v.bars > 1) s.text(bar, W - wide(bar), FOOT + 5);
  }
  return s.dots;
}
const api = { W, H, draw, wide };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.S88ControlScreen = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
