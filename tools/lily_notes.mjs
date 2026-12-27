// A LilyPond score as a source of notes, as readMidi (tools/import_midi.mjs) has a MIDI file: its staves, metres, tempos and key.
// The file is read as text and never run. tools/import_midi.mjs uses it for a score that has no MIDI file beside it, and for where
// the repeats of one that has are; `node tools/lily_notes.mjs FILE.ly FILE.mid` holds the two against each other.
import Marks from '../ui/os/doc/score-marks.js';
import { parse, sounding } from './lily_dynamics.mjs';

const FEEL = [0, 2, 4, 5, 7, 9, 11], NAMES = 'CDEFGAB';
const midi = q => 48 + 12 * q.o + FEEL[q.s] + q.a;
const GRACE = 9 / 40; // (how long LilyPond plays a grace note, of what is written: it comes before the beat)

/** a staff's notes with their ornaments, dots and rolled chords played @param {any[]} notes @param {{ t: number, f: number }[]} keys the
 *  signatures, in fifths @param {{ quarter?: number, above?: boolean }} o */
export const sounded = (notes, keys, o) => notes.flatMap(({ orn, roll, dot, wedge, ten, ...x }) => {
    if (roll) { const late = Math.min(0.045 / (o.quarter || 0.6) * 4, x.d / 3) * roll; x.t += late; x.d -= late; }
    if (dot || wedge) return [{ ...x, d: x.d * Marks.length({ dot, wedge, ten }) }];
    if (!orn) return [x];
    const sign = /^(mordent|turn|prall)$/.test(orn) ? orn : orn === 'reverseturn' ? 'back turn' : 'trill';
    return Marks.ornament({ ...x, at: x.t, orn: sign }, { quarter: o.quarter || 0.6, above: o.above, fifths: (keys.filter(k => k.t <= x.t + 1e-6).pop() || { f: 0 }).f })
      .map(y => ({ t: y.at, d: y.d, n: y.n, v: y.soft ? 76 : 80, ...(x.fi && !y.under ? { fi: x.fi } : {}) })).map((y, i) => (x.w && !i ? { ...y, w: x.w } : y));
  });

/** one \score as { parts: [{ id, name, notes: [{ t, d, n, v }] }], tempos, meters, key, pickup, order, end }, times in quarter notes
 *  @param {any} score @param {{ unfold?: boolean, plain?: boolean, quarter?: number, above?: boolean }} [o] unfold: its repeats played
 *  (`order` says how to play them where they are not). plain: no ornament, dot or rolled chord played, as in the MIDI file LilyPond
 *  makes. quarter: a quarter note's seconds, and above: trills begin on the note over them (S88ScoreMarks.ornament) */
export function notesOf(score, o = {}) {
  if (o.words && !o.said) { // the notes of that voice as they are written, each with its syllable, whichever time round it is
    const { voice, beams, timed } = o.words, said = new Map(), lines = o.syllables, slots = []; let slur = 0, beam = 0;
    notesOf(score, { plain: true, said, heard: (m, t, c) => { if (timed ? c.staff.made !== 1 && c.staff !== c.top : c.voice !== voice) return; if (timed) { slots.push({ m, t }); return; }
      const held = slur || (beams && beam) || c.tied, j = m.joins || ''; if (/\(/.test(j)) slur = 1; if (/\)/.test(j)) slur = 0; if (/\[/.test(j)) beam = 1; if (/\]/.test(j)) beam = 0;
      if (!held && !slots.some(x => Math.abs(x.t - t) < 1e-6)) slots.push({ m, t }); } });
    o = { ...o, said, count: { slots: slots.length, words: lines.map(l => l.length) } };
    lines.forEach((list, k) => (timed ? list.forEach(x => { const s = slots.find(q => Math.abs(q.t - x.t) < 1e-6); if (s && x.w) put(s, x.w, k); else if (x.w) o.count.lost = (o.count.lost || 0) + 1; }) : slots.forEach((s, i) => { if (list[i]) put(s, list[i], k); })));
    function put(s, w, k) { const l = said.get(s.m) || []; l[k] = w; said.set(s.m, l); }
  }
  const sung = new Map(), top = new Map();
  const unfold = !!o.unfold, keys = [];
  const staves = new Map(), meters = [], tempos = [], turns = []; const bars = []; let key = '', pickup = 0, count = 0, chord = null, ornaments = 0, down = 0, from = 0, loose = null; const free = [];
  const staff = (name, made) => { const id = name || '#' + ++count; if (!staves.has(id)) staves.set(id, { name, notes: [], open: new Map(), made: Infinity }); const s = staves.get(id); if (made && s.made === Infinity) s.made = ++count; return s; };
  const first = staff('', false), firstMade = () => [...staves.values()].sort((a, b) => a.made - b.made)[0];
  const put = (s, t, d, n, tie, more) => {
    const was = s.open.get(n); s.open.delete(n);
    let x = was && Math.abs(was.t + was.d - t) < 1e-6 ? was : null;
    if (x) x.d += d; else s.notes.push(x = { t, d, n, v: 80, ...more });
    if (tie) s.open.set(n, x);
  };
  const grace = (m, t, by, c) => { // its notes, one after another, end where the note they are for begins
    const list = []; let at = 0;
    const walk = m => { if (!m) return; if (m.k === 'note') { if (!m.silent) list.push({ at, d: m.d * GRACE, ns: (m.q || []).map(q => midi(q) + down) }); if (m.q) chord = m.q; } if (m.k === 'note' || m.k === 'rest') at += m.d * GRACE; (m.list || []).forEach(walk); walk(m.m); };
    walk(m); const from = Math.max(0, t - at * by); for (const x of list) for (const n of x.ns) c.staff.notes.push({ t: from + x.at * by, d: x.d * by, n, v: 76, grace: true });
  };
  const walk = (m, t, by, c) => {
    if (!m) return t;
    switch (m.k) {
      case 'note': { if (m.silent) return t + m.d * by; const qs = m.again ? chord || [] : m.q || []; if (qs.length) chord = qs; if (o.heard && qs.length) { const tied = top.get(c.voice); o.heard(m, t, { ...c, tied: tied && Math.abs(tied - t) < 1e-6, top: firstMade() }); top.set(c.voice, m.tie ? t + m.d * by : 0); }
        const l = o.words && qs.length && o.said.get(m), turn = l ? sung.get(m) || 0 : 0, w = l ? l[o.words.once ? turn : Math.min(turn, l.length - 1)] : ''; if (l) sung.set(m, turn + 1); if (m.orn) ++ornaments; const how = m.how || [], roll = how.includes('arpeggio') && qs.length > 1, up = qs.map(midi).sort((a, b) => a - b);
        for (const q of qs) { const n = midi(q) + down, fi = q.fi || (qs.length === 1 && m.fi) || 0;
          put(c.staff, t, m.d * by, n, m.tie || q.tie, { ...(w && q === qs.at(-1) ? { w } : {}), ...(fi ? { fi } : {}), ...(m.orn ? { orn: m.orn } : {}), ...(roll ? { roll: up.indexOf(midi(q)) / up.length } : {}), ...(how.includes('staccatissimo') ? { wedge: true } : how.includes('staccato') ? { dot: true, ten: how.includes('tenuto') } : {}) }); }
        return t + m.d * by; }
      case 'rest': return t + m.d * by;
      case 'seq': for (const x of m.list) t = walk(x, t, by, c); return t;
      case 'par': { let e = t; for (const x of m.list) e = Math.max(e, walk(x, t, by, { ...c })); return e; }
      case 'scale': if (m.by) return walk(m.m, t, by * m.by, c); grace(m.m, t, by, c); return t;
      case 'unfold': return walk(m.m, t, by, { ...c, un: !o.once });
      case 'ctx': return walk(m.m, t, by, /Staff$/.test(m.type) && !/Piano|Grand|Choir|Group/.test(m.type) ? { ...c, staff: staff(m.name.replace(/["#]/g, ''), true) } : /Voice$/.test(m.type) ? { ...c, voice: m.name.replace(/["#]/g, '') } : { ...c });
      case 'change': c.staff = staff(m.to, false); return t;
      case 'position': if (t < 1e-6) from = m.at; return t;
      case 'time': if (by !== 1) { let num = m.num * by, den = m.den; while (den > 4 && Math.abs(num / 2 - Math.round(num / 2)) < 1e-6) { num /= 2; den /= 2; } num = Math.round(num); if (!meters.some(x => Math.abs(x.t - t) < 1e-6)) meters.push({ t, num, den }); return t; } // (a staff in triplets of its own: its bar is as long as the others')
        if (!meters.some(x => Math.abs(x.t - t) < 1e-6)) meters.push({ t, num: m.num, den: m.den }); return t;
      case 'free': if (m.on) { if (loose === null) loose = t; } else if (loose !== null) { if (t > loose + 1e-6 && !free.some(x => Math.abs(x.b - t) < 1e-6)) free.push({ a: loose, b: t }); loose = null; } return t; // (a cadenza: its bar is as long as it is)
      case 'tempo': if (!tempos.some(x => Math.abs(x.t - t) < 1e-6)) tempos.push({ t, bpm: m.bpm }); return t;
      case 'bar': bars.push(t); return t;
      case 'partial': if (t < 1e-6) pickup = m.d; return t;
      case 'sounds': down = m.by; return t;
      case 'key': keys.push({ t, f: [0, 2, 4, -1, 1, 3, 5][m.s] + 7 * m.a - ({ minor: 3, dorian: 2 }[m.mode] || 0) }); if (!key && t < 1e-6) key = NAMES[m.s] + ({ '1': ' sharp', '-1': ' flat' }[m.a] || '') + ' ' + m.mode; return t;
      case 'rep': {
        const volta = m.kind === 'volta', alt = o.once && volta ? (m.alt || []).slice(-1) : m.alt || [], n = volta && !c.un ? 1 : m.n, turn = { a: t, b: 0, n: m.n, alts: [] };
        for (let k = 0; k < n; ++k) { t = walk(m.m, t, by, c); if (!k) turn.b = t; if (alt.length && (c.un || !volta)) t = walk(alt[Math.max(0, k - (m.n - alt.length))], t, by, c); }
        if (alt.length && volta && !c.un) for (const x of alt) { const a = t; t = walk(x, t, by, c); turn.alts.push([a, t]); }
        if (volta && !c.un && m.n > 1 && sounding(m) && !turns.some(x => Math.abs(x.a - turn.a) < 1e-6)) turns.push(turn);
        return t;
      }
      default: return t;
    }
  };
  let end = walk(score.m, 0, 1, { staff: first, un: unfold });
  const last = Math.max(0, ...[...staves.values()].flatMap(s => s.notes.map(x => x.t + x.d))); if (last && end > last + 16) end = last; // (a line of tempos or pedals that says too many bars)
  for (const x of free) if (!meters.some(m => Math.abs(m.t - x.b) < 1e-6)) { const m = meters.filter(m => m.t < x.b).sort((a, b) => b.t - a.t)[0] || { num: 4, den: 4 }; meters.push({ t: x.b, num: m.num, den: m.den }); }
  const afresh = m => free.some(x => Math.abs(x.b - m.t) < 1e-6);
  meters.sort((a, b) => a.t - b.t); for (let i = meters.length - 1; i > 0; --i) if (meters[i].num === meters[i - 1].num && meters[i].den === meters[i - 1].den && !afresh(meters[i])) meters.splice(i, 1);
  if (from && !pickup) { const m = meters[0] || { num: 4, den: 4 }; pickup = Math.max(0, m.num * 4 / m.den - from); } // (an upbeat said by where in the bar it begins)
  // the bar lines the engraver wrote are where the metre has them, or a length or a pitch was read wrong
  const line = t => { let at = pickup, m = meters[0] || { t: 0, num: 4, den: 4 }, k = 0; for (;;) { while (meters[k + 1] && meters[k + 1].t <= at + 1e-6) m = meters[++k]; if (at >= t - 1e-3) return Math.abs(at - t) < 1e-3; at += m.num * 4 / m.den; if (meters[k + 1] && meters[k + 1].t < at - 1e-6 && afresh(meters[k + 1])) at = meters[k + 1].t; } };
  const off = [...new Set(bars.filter(t => t > 1e-6 && !line(t) && !free.some(x => t > x.a + 1e-6 && t < x.b - 1e-6)).map(t => Math.round(t * 100) / 100))];
  if (!o.plain) for (const s of staves.values()) s.notes = sounded(s.notes, keys, o);
  const parts = [...staves.values()].filter(s => s.notes.length).sort((a, b) => a.made - b.made).map((s, i) => ({ id: String(i), name: s.name, notes: s.notes.sort((a, b) => a.t - b.t || a.n - b.n) }));
  const r = x => Math.round(x * 1e4) / 1e4; let order = null;
  if (turns.length) { // the spans played, one after the other. A repeat inside another is not known here
    turns.sort((a, b) => a.a - b.a); order = []; let at = 0;
    for (const x of turns) { if (x.a < at - 1e-6) return { parts, tempos, meters, key, pickup, order: null, nested: true, end, off, lines: bars.length };
      const stop = x.alts.length ? x.alts.at(-1)[1] : x.b;
      for (let k = 0; k < x.n; ++k) { const alt = x.alts[Math.max(0, k - (x.n - x.alts.length))]; order.push([k ? x.a : at, x.b]); if (alt) order.push(alt); }
      at = stop; }
    if (at < end - 1e-6 && at < last - 1e-3) order.push([at, end]);
    const joined = []; for (const [a, b] of order) { const l = joined.at(-1); if (l && Math.abs(l[1] - a) < 1e-6) l[1] = b; else joined.push([a, b]); }
    order = joined.map(([a, b]) => r(a) + '-' + r(b)).join();
  }
  return { parts, tempos, meters, key, pickup, order, end, ornaments, off, lines: bars.length, ...(o.count ? { said: o.count } : {}) };
}
/** the syllables of one line of words in the file, as notesOf takes them: "glo-" goes on, '' is a note with none. timed: they have
 *  lengths of their own, and come as { w, t } @param {string} src @param {string} name @param {boolean} [timed] */
export function wordsOf(src, name, timed) {
  const at = new RegExp('^' + name + '\\s*=[^{]*', 'm').exec(src); if (!at) throw new Error('no words called ' + name);
  let i = at.index + at[0].length, d = 0, j = i; do { if (src[j] === '{') ++d; if (src[j] === '}') --d; ++j; } while (d && j < src.length);
  const list = src.slice(i + 1, j - 1).replace(/%.*/g, ' ').replace(/\\set\s+\w+\s*=\s*("[^"]*"|\S+)/g, ' ').replace(/\\\w+/g, ' ').match(/"[^"]*"|\S+/g) || [], out = []; let t = 0, long = 1;
  for (const x of list) {
    if (x === '--') { if (out.length) { const l = out.at(-1); if (timed) l.w += '-'; else out[out.length - 1] += '-'; } continue; } if (x === '__') continue;
    let w = x.replace(/^"|"$/g, '');
    if (timed) { const m = /^(.*?)(\d+)(\.*)$/.exec(w); if (m) { w = m[1]; long = 4 / +m[2] * (2 - 0.5 ** m[3].length); } out.push({ w: w.replace(/^_+/, ''), t }); t += long; } else out.push(w === '_' ? '' : w.replace(/^_/, '').replace(/_/g, ' '));
  }
  return out;
}
/** the scores of a file that are played @returns {any[]} */
export const scoresOf = text => { const { scores } = parse(text), played = scores.filter(s => s.midi); return played.length ? played : scores; };

/** how a score's notes stand against a MIDI file's: how many of each there are, and how many of them agree on pitch and time */
export function compare(a, b, near = 0.02) {
  const flat = x => { const seen = new Set(); return x.parts.flatMap(p => p.notes).filter(n => { const k = Math.round(n.t * 48) + ':' + n.n; return !seen.has(k) && seen.add(k); }); }, A = flat(a), B = flat(b), by = new Map();
  for (const x of B) { if (!by.has(x.n)) by.set(x.n, []); by.get(x.n).push(x); }
  let hit = 0, miss = null; for (const x of A) { const l = by.get(x.n) || [], i = l.findIndex(y => Math.abs(y.t - x.t) < near); if (i >= 0) { l.splice(i, 1); ++hit; } else miss ||= x; }
  return { a: A.length, b: B.length, hit, miss };
}
