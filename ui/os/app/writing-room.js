// STELLATE 88 app: THE LESSONS ON WRITING MUSIC DOWN (docs/THEORY-PLAN.md): a line of signs that is read aloud, round and round.
// The signs are the thing kept, and what is heard is worked out from them by a reader; so another reader, another key or
// another tuning reads the same signs to another sound, and that is what these lessons are about. The song, the taps and the
// checks they share with the lessons on words are A.makeLineRoom's (os/app/words-room.js).
//   a part of the shelf has `system` and `signs`, one sign a place, with its length in steps:
//   degree   3@4  1'@2 (high)  6,@4 (low)  0@4 (rest)  .@4 (goes on)  b3@4      script: numbers solfa sargam gongche kepatihan
//   tab      2.1@8   the second string, first fret
//   neume    pes:2-3   its notes' heights, from 0
//   chart    1@16  6-@16     a chord a bar
//   drawn    line:0:2:8:6   from 0, height 2, 8 long, to height 6
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, L = window.S88L, W = window.S88World, { soft, lenOf, list } = A.lineHelp;
const MAJOR = [0, 2, 4, 5, 7, 9, 11], STRINGS = [64, 59, 55, 50, 45, 40], OPEN = [62, 57, 55, 50, 45, 38], MINOR3 = [2, 3, 6];
const SHAPES = /** @type {Record<string, number[]>} */ ({ punctum: [0], pes: [0, 1], clivis: [0, -1], torculus: [0, 1, 0], porrectus: [0, -1, 0] });

/** one sign read into a cell @param {string} system @param {string} word @returns {any} */
function cellOf(system, word) {
  if (system === 'neume') { const [shape, at] = word.split(':'), hs = at.split('-').map(Number); return { shape, hs, l: hs.length * 3 }; }
  if (system === 'drawn') { const [kind, x, y, w, to] = word.split(':'); return { kind, x: +x, y: +y, wide: +w, to: +(to || y), l: +w }; }
  const [sign, len] = word.split('@'); if (system === 'tab') { const [s, f] = sign.split('.').map(Number); return { str: s, fret: f, l: +len }; } return { sign, l: +len };
}
/** a degree's own parts: 1 to 7, its octave, its flat @param {string} sign */
const degree = sign => { const m = /^(b?)([0-9.])([',]*)$/.exec(sign) || ['', '', '0', '']; return { flat: m[1] ? 1 : 0, d: m[2] === '.' ? -1 : +m[2], o: m[3].split('').reduce((a, c) => a + (c === '\'' ? 1 : -1), 0) }; };
const chord = (/** @type {string} */ sign) => { const d = +sign[0] || 1, minor = sign.includes('-'), root = MAJOR[d - 1]; return { root, tones: [0, minor ? 3 : 4, 7].concat(sign.includes('7') ? [10] : []) }; };
const slendro = (/** @type {any} */ v) => W.get('tuning/java/' + (v.o.set || 'slendro-one-set'));

/** everything the ear gets, from the signs and who reads them. Each cell has its place and its notes after this @param {any} v */
function read(v) {
  const q = v.voices[0], o = v.o, key = o.key || 0, sys = q.system; if (o.script) q.script = o.script; let s = 0;
  if (sys === 'drawn') { q.cells.sort((/** @type {any} */ a, /** @type {any} */ b) => a.x - b.x); for (const c of q.cells) { c.s = c.x; c.notes = [{ n: 60 + deg5(o.turn ? 11 - c.y : c.y), l: c.wide }]; } return; }
  q.cells.forEach((/** @type {any} */ c, /** @type {number} */ k) => {
    c.s = s;
    if (sys === 'neume') { const hs = o.reader === 'stranger' && !o.lines ? guess(c, k) : c.hs, all = hs.length * 3, free = o.time === 'free' && hs.length > 1; c.notes = hs.map((/** @type {number} */ h, /** @type {number} */ j) => ({ n: 60 + MAJOR[((h % 7) + 7) % 7] + 12 * Math.floor(h / 7), l: free ? j === hs.length - 1 ? all - 2 * j : 2 : 3 })); if (k === q.cells.length - 1) c.notes[c.notes.length - 1].l = 6; }
    else if (sys === 'tab') c.notes = [{ n: (o.tune === 'open' ? OPEN : STRINGS)[c.str - 1] + c.fret + (o.capo || 0), l: c.l }];
    else if (sys === 'chart') { const x = chord(c.sign); c.notes = [{ n: 48 + key + x.root, l: c.l }]; }
    else { const x = degree(c.sign), five = q.script === 'kepatihan', keys = five ? W.keys(slendro(v)) : MAJOR, i = five ? [1, 2, 3, 5, 6].indexOf(x.d) : x.d - 1, flat = x.flat || !five && o.mode === 'komal' && MINOR3.includes(x.d - 1) ? 1 : 0;
      c.rest = x.d === 0; c.on = x.d === -1; c.notes = [{ n: i < 0 ? 60 : 60 + (five ? 0 : key) + keys[i] - flat + 12 * x.o, l: c.l }]; if (c.on || c.rest) { const p = q.cells[k - 1]; if (p) c.notes[0].n = p.notes[0].n; } }
    s += lenOf(c); });
  v.len = Math.max(16, Math.ceil(s / 16) * 16); if (q.bar === 3) v.len = Math.ceil(s / 12) * 12;
}
const deg5 = (/** @type {number} */ y) => [0, 2, 4, 7, 9][((y % 5) + 5) % 5] + 12 * Math.floor(y / 5) - 5;
/** a singer who never heard the tune: each sign says up or down, and not how far, nor from where */
const guess = (/** @type {any} */ c, /** @type {number} */ k) => { const at = [3, 1, 4, 2, 5, 0, 3, 1][k % 8]; return c.hs.map((/** @type {number} */ h, /** @type {number} */ j) => j ? at + Math.sign(h - c.hs[0]) * [1, 3, 2, 4][(k + j) % 4] : at); };

/** how loud each is set, and how hard it is played, so that none is much louder than another */
const LOUD = /** @type {Record<string, [number, number]>} */ ({ 'Flute, model': [100, 1.4], 'Clarinet, model': [100, 1.35], 'Sitar, model': [100, 1.25], 'Steel guitar, model': [100, 1.25], 'Grand piano, model': [66, 1], 'Tonewheel organ, model': [60, 1], 'Double bass, model': [62, 1], 'Alto, sung': [70, 1], 'Gamelan, FM': [68, 1] });
/** what plays @param {any} v */
function plan(v) {
  const q = v.voices[0], o = v.o, sys = q.system, parts = /** @type {any[]} */ ([]), part = (/** @type {string} */ name, /** @type {string} */ sound, /** @type {any[]} */ notes, /** @type {any} */ more = {}) => parts.push({ name, sound, lang: 'IPA', mode: 0, div: 1, notes: notes.filter(n => n.s < v.len).map(n => ({ ...n, v: Math.min(120, Math.round((n.v || 84) * (LOUD[sound] || [0, 1])[1])), n: Math.max(0, Math.min(127, n.n)), l: Math.max(0.5, Math.min(n.l, v.len - n.s)) })), patch: () => soft(sound), hall: 14, ...(LOUD[sound] ? { level: LOUD[sound][0] } : {}), ...(more || {}) });
  if (sys === 'drawn') { drawn(v, part); return { parts, tuning: null }; }
  if (sys === 'chart') { q.cells.forEach((/** @type {any} */ c) => { c.x = chord(c.sign); }); const key = o.key || 0, all = /** @type {any[]} */ ([]), low = /** @type {any[]} */ ([]), who = o.reader || 'piano';
    q.cells.forEach((/** @type {any} */ c) => { const { root, tones } = c.x, base = 60 + key; let l = tones.map((/** @type {number} */ t) => { let n = base + root + t; while (n > 72) n -= 12; return n; }).sort((/** @type {number} */ a, /** @type {number} */ b) => a - b); if (who === 'guitar') l = l.concat(l.map((/** @type {number} */ n) => n - 12)).sort((/** @type {number} */ a, /** @type {number} */ b) => a - b);
      if (who === 'organ') l.forEach((/** @type {number} */ n) => all.push({ s: c.s, n, l: c.l, v: 70 })); else if (who === 'guitar') for (let s = 0; s < c.l; s += 2) all.push({ s: c.s + s, n: l[[0, 2, 4, 3, 5, 3, 4, 2][(s / 2) % 8] % l.length], l: 4, v: s % 8 ? 74 : 92 }); else for (let s = 0; s < c.l; s += 4) l.forEach((/** @type {number} */ n) => all.push({ s: c.s + s, n, l: 3, v: s % 8 ? 66 : 82 }));
      let b = 36 + key + root; while (b > 47) b -= 12; for (let s = 0; s < c.l; s += 8) low.push({ s: c.s + s, n: b, l: 7, v: 84 }); }); q.cells.forEach((/** @type {any} */ c) => { delete c.x; });
    part(who.toUpperCase(), { piano: S88L10n.t('ui-writing-room-grand-piano-model-notice'), guitar: S88L10n.t('ui-writing-room-steel-guitar-model-notice'), organ: S88L10n.t('ui-writing-room-tonewheel-organ-model-notice') }[/** @type {'piano'} */ (who)], all); if (who !== 'guitar') part('BASS', S88L10n.t('ui-writing-room-double-bass-model-notice'), low); return { parts, tuning: null }; }
  const line = /** @type {any[]} */ ([]); q.cells.forEach((/** @type {any} */ c) => { if (c.rest) return; if (c.on) { const p = line[line.length - 1]; if (p) p.l += c.l; return; } let s = c.s; c.notes.forEach((/** @type {any} */ n, /** @type {number} */ j) => { line.push({ s, n: n.n, l: n.l, v: c.mark ? 100 : 82, ...(sys === 'neume' ? { w: j ? '-' : 'ah', v: 66 } : {}) }); s += n.l; }); });
  if (sys === 'tab' && o.time === 'even') line.forEach((n, i) => { n.s = Math.floor(i * v.len / line.length); n.l = Math.max(1, Math.floor(v.len / line.length)); });
  // (two notes that share a beat, leaning: long and short in place of even)
  if (o.time === 'lean') for (let i = 0; i + 1 < line.length; ++i) { const a = line[i], b = line[i + 1]; if (a.l === 2 && b.l === 2 && a.s % 4 === 0) { a.l = 3; b.s += 1; b.l = 1; } }
  if (o.turns) for (const n of line.slice()) if (n.l >= 4) { const up = q.pent ? 3 : 2; line.push({ ...n, s: n.s + n.l - 2, n: n.n + up, l: 1, v: 62 }, { ...n, s: n.s + n.l - 1, l: 1, v: 66 }); n.l -= 2; }
  part(q.name, q.sound, line.sort((a, b) => a.s - b.s), { mode: sys === 'neume' ? 1 : 0, ...(sys === 'neume' ? { hall: 34 } : {}) }); if (q.script !== 'kepatihan') return { parts, tuning: null };
  // Java: the gongs that mark the round, and a part that is not written: the bonang takes each pair of notes twice, at double speed
  const cells = q.cells, last = cells.length - 1; if (o.gongs !== 0) { const g = /** @type {any[]} */ ([]); cells.forEach((/** @type {any} */ c, /** @type {number} */ k) => { if (c.gong) g.push({ s: c.s, n: cells[last].notes[0].n - 36, l: 24, v: 100 }); else if (k % 4 === 3) g.push({ s: c.s, n: c.notes[0].n - 12, l: 10, v: 70 }); }); part('GONGS', 'Gong, sampled', g, { hall: 26 }); }
  if (o.part) { const b = /** @type {any[]} */ ([]); for (let k = 0; k + 1 < cells.length; k += 2) { const x = cells[k], y = cells[k + 1], a = x.notes[0].n, z = y.notes[0].n; [a, z, a, z].forEach((n, i) => { b.push({ s: x.s + i * 2, n: n + 12, l: 2, v: i === 3 ? 82 : 68 }); }); } part('BONANG', 'Gamelan, FM', b, { level: 58, patch: () => Object.assign(soft('Gamelan, FM') || {}, { filter: 1, cut: 78, res: 0 }) }); }
  const t = W.tuning(slendro(v)); return { parts, tuning: t };
}
/** a drawing, by three players with a rule of their own @param {any} v @param {(name: string, sound: string, notes: any[], more?: any) => void} part */
function drawn(v, part) {
  const who = v.o.reader || 'flute', notes = /** @type {any[]} */ ([]), y = (/** @type {any} */ c, /** @type {number} */ t) => { const h = c.y + (c.to - c.y) * t; return v.o.turn ? 11 - h : h; };
  for (const c0 of v.voices[0].cells) { const c = v.o.turn ? { ...c0, x: v.len - c0.x - c0.wide, y: c0.to, to: c0.y } : c0, w = c.wide, at = (/** @type {number} */ t) => 60 + deg5(Math.round(y(c, t)));
    if (who === 'flute') { if (c.kind === 'line') { let was = null; for (let s = 0; s < w; ++s) { const n = at(s / Math.max(1, w - 1)); if (was && was.n === n) was.l += 1; else notes.push(was = { s: c.x + s, n: n + 7, l: 1, v: 84 }); } } if (c.kind === 'dots') for (let s = 0; s < w; s += 2) notes.push({ s: c.x + s, n: at(0) + 7 + (s % 4 ? 5 : 0), l: 0.6, v: 90 }); if (c.kind === 'block') notes.push({ s: c.x, n: at(0) - 5, l: w, v: 70 }); }
    else if (who === 'piano') { if (c.kind === 'line') for (let s = 0; s < w; s += 2) notes.push({ s: c.x + s, n: at(s / Math.max(1, w - 1)), l: 6, v: 76 }); if (c.kind === 'dots') for (let s = 0; s < w; ++s) notes.push({ s: c.x + s, n: at(0) + [0, 12, 3, 17, 7, 24][(s * 5) % 6], l: 0.6, v: 72 + (s * 7) % 24 }); if (c.kind === 'block') for (const d of [0, 1, 2, 4, 6]) notes.push({ s: c.x, n: at(0) - 12 + d, l: w, v: 78 }); }
    else { const low = (/** @type {number} */ t) => 48 + Math.round(y(c, t) * 1.5); if (c.kind === 'line') for (let s = 0; s < w; s += Math.max(1, Math.round(3 - 2 * s / w))) notes.push({ s: c.x + s, n: low(s / w), l: 1, v: 60 + Math.round(40 * s / w) }); if (c.kind === 'dots') for (let s = 0; s < w; s += 3) notes.push({ s: c.x + s, n: low(0), l: 1, v: 96 }); if (c.kind === 'block') for (let s = 0; s < w; ++s) notes.push({ s: c.x + s, n: 45 + (s % 2) * 3, l: 1, v: 58 + (s % 4 ? 0 : 30) }); } }
  const seen = new Set(), l = notes.sort((a, b) => a.s - b.s || a.n - b.n).filter(n => { const k = n.s + '.' + n.n; if (seen.has(k)) return false; seen.add(k); return true; }); part(who === 'drum' ? 'LOG DRUM' : who.toUpperCase(), { flute: 'Flute, model', piano: S88L10n.t('ui-writing-room-grand-piano-model-notice'), drum: S88L10n.t('ui-writing-room-log-drum-sampled-notice') }[/** @type {'flute'} */ (who)], l, { hall: 26 });
}

// ---- what a hand does
const at = (/** @type {any} */ v, /** @type {any} */ a) => v.voices[0].cells[a.k];
const ops = /** @type {Record<string, (v: any, a: any) => void>} */ ({
  // a sign put in an empty place is what you think you hear; put over another, it is what is read from now on
  write(v, a) { const c = at(v, a), sys = v.voices[0].system, sign = String(a.sign); if (!c) return; if (c.blank) { c.ink = sign; return; } if (sys === 'tab') { if (/^\d$/.test(sign)) c.fret = +sign; } else if (sys === 'neume') { const s = SHAPES[sign]; if (s) { c.shape = sign; c.hs = s.map(d => c.hs[0] + d); } } else if (sys === 'chart') { if (/^[1-7]-?7?$/.test(sign)) c.sign = sign; } else if (/^(b?[0-7][',]*|\.)$/.test(sign)) c.sign = sign; },
  blank(v, a) { for (const k of a.at) { const c = v.voices[0].cells[k]; c.blank = 1; delete c.ink; } },
  long(v, a) { const c = at(v, a); if (!c || c.l == null) return; const l = a.to || (a.by > 0 ? c.l * 2 : c.l / 2); if (l >= 1 && l <= 32) c.l = l; },
  octave(v, a) { const c = at(v, a); if (!c || !c.sign || !/[1-7]/.test(c.sign)) return; const x = degree(c.sign), o = Math.max(-1, Math.min(1, x.o + a.by)); c.sign = (x.flat ? 'b' : '') + x.d + (o > 0 ? '\'' : o < 0 ? ',' : ''); },
  across(v, a) { const c = at(v, a); if (!c || !c.str) return; const to = c.str + a.by, f = STRINGS[c.str - 1] + c.fret - (STRINGS[to - 1] || 0); if (to < 1 || to > 6 || f < 0 || f > 12) return; c.str = to; c.fret = f; },
  lift(v, a) { const c = at(v, a); if (!c || !c.hs) return; if (Math.min(...c.hs) + a.by < 0 || Math.max(...c.hs) + a.by > 6) return; c.hs = c.hs.map((/** @type {number} */ h) => h + a.by); },
  mark(v, a) { const c = at(v, a); if (!c) return; const w = v.voices[0].script === 'kepatihan' ? 'gong' : 'mark'; if (c[w]) delete c[w]; else c[w] = 1; },
  unmark(v) { for (const c of v.voices[0].cells) { delete c.mark; delete c.gong; } },
  split(v, a) { const c = at(v, a), l = v.voices[0].cells; if (!c || c.l < 16) return; c.l /= 2; l.splice(a.k + 1, 0, { ...c, sign: a.sign || c.sign }); },
  draw(v, a) { const l = v.voices[0].cells, x = Math.max(0, Math.min(v.len - 2, Math.round(a.x))); if (l.length > 15 || !['line', 'dots', 'block'].includes(a.kind)) return; const w = Math.max(2, Math.min(v.len - x, Math.round(a.w))), y = (/** @type {number} */ q) => Math.max(0, Math.min(11, Math.round(q))); l.push({ kind: a.kind, x, y: y(a.y), wide: w, to: y(a.kind === 'line' && a.to != null ? a.to : a.y), l: w }); },
  rub(v, a) { const l = v.voices[0].cells; if (l[a.k] && l.length > 1) l.splice(a.k, 1); },
  wipe(v) { v.voices[0].cells.length = 1; },
  shift(v, a) { const c = at(v, a); if (!c || !c.kind) return; c.x = Math.max(0, Math.min(v.len - c.wide, c.x + (a.x || 0))); const d = a.y || 0; if (Math.min(c.y, c.to) + d >= 0 && Math.max(c.y, c.to) + d <= 11) { c.y += d; c.to += d; } },
  tilt(v, a) { const c = at(v, a); if (c && c.kind === 'line') c.to = Math.max(0, Math.min(11, c.to + a.by)); },
  set(v, a) { if (a.what === 'bpm') v.bpm = a.value; else { v.o[a.what] = a.value; if (a.what === 'script') v.voices[0].script = a.value; } },
});
for (const k of Object.keys(ops)) { const f = ops[k]; ops[k] = (v, a) => { if (k !== 'write' && k !== 'blank') for (const c of v.voices[0].cells) { delete c.blank; delete c.ink; } f(v, a); read(v); }; } // (what was filled in is ink like the rest, once something else is done)
/** the sign of a cell, as a pen would say it */
const signOf = (/** @type {any} */ v, /** @type {any} */ c) => { const s = v.voices[0].system; return s === 'tab' ? String(c.fret) : s === 'neume' ? c.shape : c.sign; };
const bare = (/** @type {any} */ c) => { const { ink, blank, notes, s, rest, on, ...x } = c; void ink; void blank; void notes; void s; void rest; void on; return JSON.stringify(x); };

const R = A.makeLineRoom('writing', 'written', {
  ops, plan, read,
  start(/** @type {any} */ v, /** @type {any} */ r) {
    const p = (r.parts || [])[0], q = v.voices[0]; q.system = p.system; q.script = p.script || ''; q.pent = p.pent ? 1 : 0; q.cells = list(p.signs).map(w => cellOf(p.system, w)); v.voices.length = 1; if (p.gongs) for (const k of p.gongs) q.cells[k].gong = 1; if (p.marks) for (const k of p.marks) q.cells[k].mark = 1; delete q.rows; delete q.labels;
    read(v); v.goal = q.cells.map(bare);
  },
  places: (/** @type {any} */ v, /** @type {string} */ on) => v.voices[0].cells.filter((/** @type {any} */ c, /** @type {number} */ k) => on === 'bars' ? c.s % 16 === 0 : on === 'fours' ? k % 4 === 3 : !c.rest && !c.on).map((/** @type {any} */ c) => c.s),
  apart(/** @type {any} */ a, /** @type {any} */ b) { const x = a.voices[0].cells.map(bare), y = b.voices[0].cells.map(bare); let d = Math.abs(x.length - y.length); for (let i = 0; i < Math.min(x.length, y.length); ++i) if (x[i] !== y[i]) ++d; for (const k of Object.keys({ ...a.o, ...b.o })) if (a.o[k] !== b.o[k]) ++d; return d; },
  score(/** @type {any} */ c, /** @type {any} */ v) {
    const n = A.roomCount, l = v.voices[0].cells;
    if (c.filled) { const e = l.filter((/** @type {any} */ x) => x.blank); return n(e.filter((/** @type {any} */ x) => x.ink === signOf(v, x)).length, e.length, 'RIGHT'); }
    if (c.whole) { const ok = l.filter((/** @type {any} */ x, /** @type {number} */ i) => bare(x) === v.goal[i]).length; return n(ok, v.goal.length, 'RIGHT'); }
    if (c.across) { const was = v.goal.map((/** @type {string} */ t) => JSON.parse(t)), d = l.filter((/** @type {any} */ x, /** @type {number} */ i) => x.str !== was[i].str && STRINGS[x.str - 1] + x.fret === STRINGS[was[i].str - 1] + was[i].fret).length; return n(Math.min(d, c.across), c.across, 'ON ANOTHER STRING'); }
    if (c.marks) { const on = l.map((/** @type {any} */ x, /** @type {number} */ i) => x.mark || x.gong ? i : -1).filter((/** @type {number} */ i) => i >= 0), ok = c.marks.filter((/** @type {number} */ k) => on.includes(k)).length, r = n(ok, c.marks.length, 'MARKED'); if (on.length > ok) { r.ok = false; r.text += ', ' + (on.length - ok) + ' TO TAKE OFF'; } return r; }
    if (c.dots) { const d = l.filter((/** @type {any} */ x) => x.on).length; return n(Math.min(d, c.dots), c.dots, 'DOTS'); }
    if (c.split) { const d = l.filter((/** @type {any} */ x) => x.l === 8).length / 2; return n(Math.min(d, c.split), c.split, c.split === 1 ? 'BAR SPLIT' : 'BARS SPLIT'); }
    if (c.drawn) { const d = l.filter((/** @type {any} */ x) => x.kind === c.drawn.kind && (c.drawn.way == null || Math.sign(x.to - x.y) === c.drawn.way)).length; return n(Math.min(d, c.drawn.n), c.drawn.n, c.drawn.kind === 'line' ? c.drawn.n === 1 ? 'LINE' : 'LINES' : 'GROUPS OF DOTS'); }
    if (c.silence) { const used = new Set(); for (const x of l) for (let i = 0; i < x.wide; ++i) used.add(x.x + i); let best = 0, run = 0; for (let i = 0; i < v.len; ++i) { run = used.has(i) ? 0 : run + 1; best = Math.max(best, run); } return n(Math.min(best, c.silence), c.silence, 'STEPS OF SILENCE'); }
    return undefined;
  },
});
A.lineRooms.writing.signOf = (/** @type {any} */ c) => signOf(R.now(), c); A.lineRooms.writing.degree = degree; A.lineRooms.writing.strings = STRINGS; A.lineRooms.writing.keyName = (/** @type {number} */ k) => ['C', 'C#', 'D', 'E\u266d', 'E', 'F', 'F#', 'G', 'A\u266d', 'A', 'B\u266d', 'B'][((k % 12) + 12) % 12];
A.lineRooms.writing.chordName = (/** @type {string} */ s, /** @type {number} */ key) => A.lineRooms.writing.keyName(key + MAJOR[+s[0] - 1]) + (s.includes('-') ? 'm' : '') + (s.includes('7') ? '7' : '');

const has = (/** @type {any} */ a) => { const v = R.now(); return !!(R.live() && v && v.voices[0].cells[a.k]); }, noOne = () => S88L10n.t('ui-writing-room-no-such-sign-here-notice'), no = () => S88L10n.t('ui-writing-room-open-a-lesson-on-writing-first-notice');
const one = (/** @type {string} */ id, /** @type {any} */ args, /** @type {any} */ label, /** @type {string} */ icon, /** @type {string} */ tip, /** @type {any} */ gen, /** @type {string} */ undo) => ({ id: 'signs.' + id, args, label, icon, tip, when: (/** @type {any} */ c, /** @type {any} */ a) => 'k' in args ? has(a) : R.live(), whyNot: 'k' in args ? noOne : no, gen: () => gen, run: (/** @type {any} */ c, /** @type {any} */ a) => { R.change(id, a, undo); } });
C.defs('studios', /** @type {any[]} */ ([
  { id: 'signs.tap', args: { at: 'num?' }, copyKeys: 'lt', icon: 'hand', when: R.live, whyNot: no, gen: () => ({}), run: (/** @type {any} */ c, /** @type {any} */ a) => { R.press(a.at == null ? null : a.at); } },
  one('write', { k: 'int', sign: 'str' }, S88L10n.t('ui-writing-room-write-a-sign-label'), 'pencil', S88L10n.t('ui-writing-room-put-a-sign-in-this-place-tip'), { k: 0, sign: '1' }, 'A SIGN WRITTEN'),
  one('long', { k: 'int', by: 'int?', to: 'int?' }, (/** @type {any} */ c, /** @type {any} */ a) => a.by < 0 ? S88L10n.t('ui-writing-room-half-as-long-label') : S88L10n.t('ui-writing-room-twice-as-long-label'), 'ruler', S88L10n.t('ui-writing-room-write-a-sign-half-as-long-tip'), { k: 0, by: 1 }, 'A SIGN LONGER OR SHORTER'),
  one('octave', { k: 'int', by: 'int' }, (/** @type {any} */ c, /** @type {any} */ a) => a.by < 0 ? S88L10n.t('ui-writing-room-an-octave-down-label') : S88L10n.t('ui-writing-room-an-octave-up-label'), 'up', S88L10n.t('ui-writing-room-put-a-sign-an-octave-higher-tip'), { k: 0, by: 1 }, 'AN OCTAVE'),
  one('across', { k: 'int', by: 'int' }, S88L10n.t('ui-writing-room-the-same-note-on-another-string-label'), 'right', S88L10n.t('ui-writing-room-move-a-note-to-the-string-tip'), { k: 0, by: 1 }, 'ANOTHER STRING'),
  one('lift', { k: 'int', by: 'int' }, (/** @type {any} */ c, /** @type {any} */ a) => a.by < 0 ? S88L10n.t('ui-writing-room-a-line-lower-label') : S88L10n.t('ui-writing-room-a-line-higher-label'), 'up', S88L10n.t('ui-writing-room-write-a-shape-higher-or-lower-tip'), { k: 0, by: 1 }, 'A SHAPE HIGHER OR LOWER'),
  one('mark', { k: 'int' }, S88L10n.t('ui-writing-room-mark-the-beat-label'), 'accent', S88L10n.t('ui-writing-room-mark-this-sign-the-strong-beat-tip'), { k: 0 }, 'A MARK'),
  one('split', { k: 'int', sign: 'str?' }, S88L10n.t('ui-writing-room-two-chords-in-the-bar-label'), 'clipHalf', S88L10n.t('ui-writing-room-split-a-bar-of-the-chart-tip'), { k: 0 }, 'A BAR SPLIT'),
  one('draw', { kind: 'str', x: 'num', y: 'num', w: 'num', to: 'num?' }, S88L10n.t('ui-writing-room-draw-label'), 'pencil', S88L10n.t('ui-writing-room-draw-a-line-dots-or-a-tip'), { kind: 'line', x: 0, y: 2, w: 8, to: 9 }, 'DRAWN'),
  one('shift', { k: 'int', x: 'int?', y: 'int?' }, S88L10n.t('ui-writing-room-move-a-shape-label'), 'right', S88L10n.t('ui-writing-room-move-a-drawn-shape-along-the-tip'), { k: 0, x: 1 }, 'A SHAPE MOVED'),
  one('tilt', { k: 'int', by: 'int' }, S88L10n.t('ui-writing-room-tilt-a-line-label'), 'up', S88L10n.t('ui-writing-room-raise-or-lower-the-end-of-tip'), { k: 0, by: 1 }, 'A LINE TILTED'),
  one('rub', { k: 'int' }, S88L10n.t('ui-writing-room-rub-out-label'), 'trash', S88L10n.t('ui-writing-room-take-a-drawn-shape-off-the-tip'), { k: 0 }, 'RUBBED OUT'),
  one('set', { what: 'str', value: 'any' }, S88L10n.t('ui-writing-room-how-it-is-read-label'), 'ear', S88L10n.t('ui-writing-room-set-who-reads-the-signs-in-tip'), { what: 'bpm', value: 90 }, 'HOW IT IS READ'),
  { id: 'signs.use', args: { id: 'str' }, label: (/** @type {any} */ c, /** @type {any} */ a) => { const r = W.get(a.id); return r ? r.name.toUpperCase() : S88L10n.t('command-signs-use-label'); }, noIcon: 'its name', copyKeys: 't', on: (/** @type {any} */ c, /** @type {any} */ a) => { const v = R.now(); return !!v && v.id === a.id; }, when: (/** @type {any} */ c, /** @type {any} */ a) => { const r = W.get(a.id); return R.live() && !!r && !!(/** @type {any} */ (r.parts || [])[0] || {}).system; }, whyNot: () => S88L10n.t('command-signs-use-why-1'), gen: () => { const v = R.now(); return v ? { id: v.id } : null; }, run: (/** @type {any} */ c, /** @type {any} */ a) => { R.use(a.id); } },
  { id: 'signs.keep', args: {}, copyKeys: 'lt', icon: 'check', when: () => R.mine() && !!R.now(), whyNot: no, gen: () => ({}), run: () => { R.keep(); } },
]));
void M; void L;
})();
