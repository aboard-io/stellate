// AN OCTAVE THAT IS NOT TWELVE KEYS (docs/TUNING-OCTAVES.md): how a tuning lays the notes of the octave on the keys, which key each
// note of a scale or a chord is on, and what a key is called. The engine's twin is src/stellate88/Octave.cpp, and
// tests/tuning-octaves.test.mjs holds one to the other. A song in twelve has none of this: of() is null, and nobody asks more.
// S88Octave.
(function (root) {
'use strict';
const M = () => root.S88, mod = (x, n) => ((x % n) + n) % n, near0 = Math.round, nearest = x => Math.floor(x + 0.5);
// where a half step over a note stands in the chain of fifths, as it is mostly spelt: Db D Eb E F F# G Ab A Bb B
const FIFTHS = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5], LETTERS = 'CDEFGAB', PLACE = { C: 0, D: 2, E: 4, F: -1, G: 1, A: 3, B: 5 }, HALF = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], MAJOR = [0, 2, 4, 5, 7, 9, 11];

/** the cents of a key from the tuning's first note, as the engine's table has it. A key that plays nothing: the one below it */
function cents(t, d) {
  const sc = t.scale, n = sc.length, map = t.map && t.map.length ? t.map : null, size = t.size || (map ? map.length : 0);
  if (size) { let i = mod(d, size); const o = Math.floor(d / size); if (map) while (!(map[i] >= 0) && i > 0) --i; d = o * (t.octave || n) + (map ? Math.max(0, map[i] ?? -1) : i); }
  const g = mod(d, n); return Math.floor(d / n) * sc[n - 1] + (g ? sc[g - 1] : 0);
}

class Octave {
  /** @param {any} t the tuning, or null for twelve equal @param {number} songKey @param {string} scale */
  constructor(t, songKey, scale) {
    let per = 12; const start = !t ? 60 : t.keyed ? 60 + songKey : t.root ?? 60;
    if (t) {
      const keys = t.size || (t.map && t.map.length) || t.scale.length, turn = cents(t, keys) - cents(t, 0), times = near0(turn / 1200), whole = times >= 1 && Math.abs(turn - 1200 * times) < 35;
      per = whole && keys % times === 0 ? keys / times : whole || (keys > 1 && turn >= 600) ? keys : Math.max(1, Math.min(256, nearest(1200 / turn * keys)));
    }
    /** keys to the octave */ this.per = per;
    this.songKey = mod(songKey, 12); this.scale = scale; this.fifth = 0;
    this.at = Array.from({ length: per }, (_, i) => t ? start + cents(t, 60 + i - start) / 100 : 60 + i);
    /** the octave, in half steps */ this.period = t ? (cents(t, 60 + per - start) - cents(t, 60 - start)) / 100 : 12;
    if (per !== 12) { // spelt by fifths, where four of them make a third
      const step = this.period / per, f = nearest(7.01955 / step), third = 4 * f - 2 * per, off = third * step - 4;
      if (Math.abs(this.period - 12) < 0.35 && this.at.every((p, i) => Math.abs(p - this.at[0] - i * step) < 0.01) && Math.abs(off) <= 0.3 && (off <= 0 || third === nearest(4 / step)) && 7 * f > 4 * per) this.fifth = f;
    }
    /** keys in a sharp: C to C# */ this.sharp = this.fifth ? 7 * this.fifth - 4 * per : 0;
    const steps = M().scaleSteps(scale) || MAJOR, notes = (/^0( \d+(\.\d+)?)+$/.test(scale) ? scale.split(' ').map(Number) : steps).filter(v => v < 11.5);
    /** the song's key, as a key modulo per (60 is C4) */ this.key = mod(per === 12 ? this.songKey : this.spelt(KEYS[this.songKey]), per);
    this.seven = notes.length === 7;
    /** the scale, in keys over that key @type {number[]} */ this.steps = per === 12 ? steps : this.laid(notes);
    this.names = [];
  }
  pitch(k) { return this.at[mod(k - 60, this.per)] + this.period * Math.floor((k - 60) / this.per); }
  /** the key that sounds nearest a pitch, the lower of two as near */
  near(x) {
    let best = 60, off = 1e9;
    this.at.forEach((a, i) => { const o = nearest((x - a) / this.period), k = 60 + i + o * this.per, d = Math.abs(a + this.period * o - x); if (d < off - 1e-4 || (d < off + 1e-4 && k < best)) { off = d; best = k; } });
    return best;
  }
  /** a place in the chain of fifths, as keys over the note it starts from */
  chain(f) { return f * this.fifth - this.per * Math.floor(7 * f / 12); }
  /** how many keys a note t half steps over a key is above it. has: the half steps of the chord it is in, by which it is spelt */
  over(from, t, has) {
    const s = nearest(t); if (!this.fifth || Math.abs(t - s) > 1e-6) return this.near(this.pitch(from) + t) - from;
    const o = Math.floor(s / 12), p = s - o * 12, h = n => !!has && has.has(n);
    let f = FIFTHS[p];
    if (p === 3 && h(4)) f = 9; if (p === 6 && !h(7)) f = -6; if (p === 8 && h(4) && !h(7)) f = 8; if (p === 9 && h(3) && h(6) && !h(7)) f = -9;
    return this.chain(f) + o * this.per;
  }
  /** how far a key is over another, in half steps to keep: a whole one where that finds the same key again */
  halves(from, k, has) { const x = this.pitch(k) - this.pitch(from), s = nearest(x); return Math.max(-48, Math.min(48, from + this.over(from, s, has) === k ? s : Math.round(x * 1000) / 1000)); }
  /** a key of twelve, on the key of the tuning that is the same note: in the scale by its place there, else by how it is spelt */
  fromTwelve(n) {
    if (Math.abs(this.period - 12) >= 0.35) return this.within(this.near(n));
    const r = n - this.songKey, up = Math.floor(r / 12), p = r - 12 * up, l = M().scaleSteps(this.scale) || MAJOR, i = l.length === this.steps.length ? l.indexOf(p) : -1;
    const c = this.near(60), home = c + mod(this.key - c, this.per), k = home + (i >= 0 ? this.steps[i] : this.over(home, p)) + (up - 5) * this.per;
    return this.within(k);
  }
  /** and back: the half step nearest to it */
  toTwelve(k) { let n = nearest(this.pitch(k)); while (n > 127) n -= 12; while (n < 0) n += 12; return n; }
  /** on the keyboard: an octave or more lower or higher where it is off it */
  within(k) { while (k > 127) k -= this.per; while (k < 0) k += this.per; return k; }
  /** a key of the song when its key and scale become another's (to: the same tuning in them): its place in the scale kept, and how far over it */
  moved(n, to) {
    const l = this.steps, m = to.steps, by = mod(to.key - this.key, this.per), d12 = mod(to.songKey - this.songKey, 12), shift = by - (d12 > 6 ? this.per : 0); if (l.length !== m.length) return n + shift;
    const r = mod(n - this.key, this.per), d = l.filter(x => x <= r).length - 1; return n + shift + m[d] - l[d];
  }
  /** a chord drawn at one press (the note editor's shapes), of the scale's own notes. None: no whole one stands there */
  stamp(root, kind) {
    if (kind === 'NOTE') return [root]; if (kind === 'OCTAVE') return [root, root + this.per]; if (kind === 'POWER') return [root, root + this.over(root, 7)];
    const l = this.steps, d = l.indexOf(mod(root - this.key, this.per)), on = i => root + l[i % l.length] + this.per * Math.floor(i / l.length) - l[d];
    if (d < 0) return []; if (this.seven && l.length === 7) return { SEVENTH: [0, 2, 4, 6], SUS: [0, 3, 4], OPEN: [0, 4, 9] }[kind]?.map(i => on(d + i)) || [0, 2, 4].map(i => on(d + i));
    const q = (kind === 'SEVENTH' ? [[0, 4, 7, 11], [0, 3, 7, 10], [0, 4, 7, 10], [0, 3, 6, 10]] : kind === 'SUS' ? [[0, 5, 7]] : [[0, 4, 7], [0, 3, 7], [0, 3, 6], [0, 4, 8]]).map(t => t.map(v => this.over(root, v, new Set(t)))).find(t => t.every(v => this.in(root + v)));
    return !q ? [] : kind === 'OPEN' ? [root, root + q[2], root + q[1] + this.per] : q.map(v => root + v);
  }
  lifted(semis) { return semis < 0 ? -this.over(60, -semis) : this.over(60, semis); }
  /** 'D', 'Bb', 'C^' (a key above C), 'Ev': the key, near 60. null: no note */
  spelt(name) {
    const m = /^([A-Ga-g])((?:\u00bd?[#b]|[\^v\u2191\u2193])*)$/.exec(name || ''); if (!m) return null;
    const w = m[2].replace(/\u00bd#/g, '^'.repeat(Math.max(1, this.sharp / 2))).replace(/\u00bdb/g, 'v'.repeat(Math.max(1, this.sharp / 2))).replace(/\u2191/g, '^').replace(/\u2193/g, 'v');
    const l = m[1].toUpperCase(), n = c => w.split(c).length - 1, acc = n('#') - n('b'), by = n('^') - n('v');
    return this.fifth ? this.near(60) + this.chain(PLACE[l] + 7 * acc) + by : this.near(60 + HALF[l] + acc) + by;
  }
  /** the half step (0..11) a key is nearest to */
  half(k) { return mod(nearest(this.pitch(k)), 12); }
  laid(notes) {
    const has = new Set(notes.map(v => mod(nearest(v), 12))); has.delete(4);
    const out = notes.map((v, i) => {
      const s = nearest(v), f = this.fifth && notes.length === 7 && Math.abs(v - s) < 1e-6 ? [0, -7, 7, -14, 14].map(a => PLACE[LETTERS[i]] + a).find(x => mod(7 * x, 12) === s) : undefined;
      return mod(f !== undefined ? this.chain(f) : this.over(this.key, v, has), this.per);
    });
    return [...new Set(out)].sort((a, b) => a - b);
  }
  /** a chord of the song on the keys: { root, bass, tones, lift, pedal?, voicing? }, its classes modulo per. null: it is none
   * @param {any} c a chord as the song keeps it @param {any} [p] the same read as half steps (M.chordPcs) */
  put(c, p) {
    p ||= M().chordPcs(c, this.songKey, this.scale); if (!p) return null;
    const raw = p.q && /^0 /.test(p.q) ? p.q.split(' ').map(Number) : p.tones, has = new Set(raw.map(v => mod(nearest(v), 12)));
    const pc = (s, name) => { const k = name ? this.spelt(name) : null; return k ?? this.key + this.over(this.key, mod(s, 12)); };
    const r0 = mod(p.root - p.lift, 12), up = this.lifted(p.lift); let r = pc(r0 - this.songKey, c.deg ? '' : c.root);
    const m = /^([b#]*)(VII|III|VI|IV|II|V|I)/i.exec(c.deg || '');
    if (m) {
      const acc = [...m[1]].reduce((a, x) => a + (x === '#' ? 1 : -1), 0), sc = this.seven && this.steps.length === 7 ? this.steps : this.laid(MAJOR);
      if (sc.length === 7) { r = this.key + sc[['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'].indexOf(m[2].toUpperCase())]; r += this.fifth ? acc * this.sharp : this.over(r, acc); }
    }
    // Two written tones can share a rounded semitone and still occupy distinct keys.
    const tones = raw.map(t => this.over(r, t, has)), b0 = mod(p.bass - p.lift, 12), at = raw.findIndex(t => mod(r0 + nearest(t), 12) === b0);
    const b = c.bass && this.spelt(c.bass) != null ? this.spelt(c.bass) : b0 === r0 ? r : at >= 0 ? r + tones[at] : pc(b0 - this.songKey), o = { root: mod(r + up, this.per), bass: mod(b + up, this.per), tones, lift: up, q: p.q, has };
    const pedal = this.spelt(c.pedal?.note);
    if (pedal != null) Object.assign(o, { pedal: mod(pedal + up, this.per) });
    if (Array.isArray(c.voicing) && c.voicing.length) Object.assign(o, { voicing: c.voicing.map(v => this.over(r, v, has)) });
    return o;
  }
  // ---------------------------------------------------------------- what a key is called
  /** { pc: the natural it is written from (0..11), sign, mark: the sign as a song keeps it, k: how far over the natural of octave 4 } */
  parts(k) {
    const i = mod(k - 60, this.per); if (this.names[i]) return this.names[i];
    const c0 = this.near(60), at = d => mod(k - c0 - d, this.per), out = (l, sign, mark, d) => (this.names[i] = { pc: HALF[l], sign, mark, d });
    if (!this.fifth) { const p = this.pitch(60 + i), n = KEYS[mod(nearest(p), 12)], off = p - nearest(p); return out(n[0], (n[1] || '') + (off > 0.2 ? '\u2191' : off < -0.2 ? '\u2193' : ''), n.slice(1), 0); }
    const s = this.sharp, place = l => this.chain(PLACE[l]), all = [];
    for (const l of LETTERS) all.push([l, '', '', place(l), 0]);
    for (const l of 'CFGDA') all.push([l, '#', '#', place(l) + s, 1]);
    for (const l of 'BEADG') all.push([l, 'b', 'b', place(l) - s, 1]);
    if (s % 2 === 0) { for (const l of LETTERS) all.push([l, '\u00bd#', '^'.repeat(s / 2), place(l) + s / 2, 2]); for (const l of LETTERS) all.push([l, '\u00bdb', 'v'.repeat(s / 2), place(l) - s / 2, 2]); }
    const twelve = new Set(M().NOTE_NAMES.map(n => n.length > 1 ? n[1] + n[0] : '')), find = d => all.filter(a => at(a[3] + d) === 0).sort((a, b) => a[4] - b[4] || +twelve.has(b[2] + b[0]) - +twelve.has(a[2] + a[0]))[0];
    for (let d = 0; d <= this.per; ++d) for (const w of d ? [d, -d] : [0]) { const a = find(w); if (a) return out(a[0], a[1] + (w > 0 ? '\u2191' : '\u2193').repeat(d), a[2] + (w > 0 ? '^' : 'v').repeat(d), a[3] + w); }
    return out('C', '', '', 0);
  }
  /** which octave a key is in, as it is written */
  number(k) { return this.fifth ? Math.floor((k - this.near(60) - this.parts(k).d) / this.per + 0.001) + 4 : Math.floor(nearest(this.pitch(k)) / 12) - 1; }
  name(k, oct = true) { const p = this.parts(k); return KEYS[p.pc] + p.sign + (oct ? this.number(k) : ''); }
  /** as a song keeps a root: 'C#', 'C^' */
  written(k) { const p = this.parts(k); return KEYS[p.pc] + p.mark; }
  /** a note with no sign: a white row */
  plain(k) { return !!this.fifth && !this.parts(k).sign; }
  /** a root as people read it: C\u00bd# for C^. One with a plain name stays as it is written */
  shown(root) {
    if (!this.fifth) return root.replace(/\^/g, '\u2191').replace(/v/g, '\u2193');
    const k = /[\^v]/.test(root) ? this.spelt(root) : null; return k == null ? root : this.name(k, false);
  }
  /** the roots to choose from, from C up: twelve by their names in the key, with their places there, and the keys between, from 12 on @param {string[]} names */
  roots(names) {
    const c = this.near(60), l = names.map((label, value) => ({ label, value, at: mod(this.spelt(label) - c, this.per) })), had = new Set(l.map(q => q.at));
    for (let i = 0; i < this.per; ++i) if (!had.has(i)) l.push({ label: this.name(c + i, false), value: 12 + i, at: i });
    return l.sort((a, b) => a.at - b.at).map(({ label, value }) => ({ label, value }));
  }
  rootAt(value, names) { return value < 12 ? names[value] : this.written(this.near(60) + value - 12); }
  /** the place of a root among them, where it is between the twelve; -1 */
  rootPlace(root) { return /[\^v]/.test(root || '') ? 12 + mod(this.spelt(root) - this.near(60), this.per) : -1; }
  in(k) { return this.steps.includes(mod(k - this.key, this.per)); }
}

/** @type {{ t: any, key: number, scale: string, o: Octave | null }[]} */ const kept = [];
function made(t, key, scale, always) {
  const tuned = !!(t && t.scale && t.scale.length && t.scale.at(-1) > 0); if (!tuned && !always) return null;
  const was = kept.find(x => x.t === t && x.key === key && x.scale === scale); let o = was ? was.o : null;
  if (!was) { o = new Octave(tuned ? t : null, key, scale); kept.unshift({ t, key, scale, o }); kept.length = Math.min(kept.length, 12); }
  return o && (o.per !== 12 || always) ? o : null;
}
/** the octave of a song, or of a track of it with a tuning of its own; null where it is twelve keys. (A track in twelve, in a song that is not, has one) */
function of(s, tr) {
  if (!s || tr && tr.mode === 3) return null;
  const key = mod(s.key | 0, 12), scale = String(s.scale || 'MAJOR'), song = made(s.tuning, key, scale, false);
  return tr && tr.tuning ? made(tr.tuning, key, scale, !!song) : song;
}
/** a chord on a song's keys, brought to a track that is tuned otherwise: each note to the key that sounds nearest */
function bring(c, from, to) {
  if (from === to || !to) return c;
  const pitch = k => from ? from.pitch(k) : k, place = k => 60 + mod(k - 60, from?.per || 12);
  const home = place(c.root), r = to.near(pitch(home)), pc = k => mod(to.near(pitch(place(k))), to.per);
  return { ...c, root: mod(r, to.per), bass: c.bass === c.root ? mod(r, to.per) : pc(c.bass), ...c.pedal >= 0 ? { pedal: pc(c.pedal) } : {}, tones: c.tones.map(t => to.near(pitch(home + t)) - r), lift: to.near(to.pitch(60) + pitch(60 + c.lift) - pitch(60)) - 60, ...c.voicing ? { voicing: c.voicing.map(t => to.near(pitch(home + t)) - r) } : {} };
}
/** a chord of the song in a track's keys, as M.chordPcs says one @param {any} c @param {any} s @param {any} [tr] */
function chord(c, s, tr) {
  const from = of(s), to = tr && tr.tuning ? of(s, tr) : from, p = M().chordKeyed(c, s.key || 0, s.scale, s);
  if (p && !from && c.pedal?.note) {
    const pedal = M().chordPcs({ root: c.pedal.note, tr: c.tr });
    if (pedal) return bring({ ...p, pedal: pedal.root }, from, to);
  }
  return p && bring(p, from, to);
}
const api = { of, bring, chord };
root.S88Octave = /** @type {any} */ (api);
if (root.S88) root.S88.octaveOf = of; // (what the model asks: M.octave)
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
