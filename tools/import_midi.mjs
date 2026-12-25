// Public-domain scores as editable songs: a Standard MIDI File (or MusicXML, plain or .mxl) and its entry in
// tools/repertoire.json in, ui/spl/scores/ID.spl out (written by ui/os/doc/song-spl.js), with ui/spl/scores/index.json
// and the event counts tests/scores.test.mjs checks.
//   node tools/import_midi.mjs --fetch [ID ...]    fetch the sources that build/repertoire-src/files does not have yet
//   node tools/import_midi.mjs [ID ...]            import them all, or these, each checked by a round trip
//   node tools/import_midi.mjs --sounds [ID ...]   give the scripts the sounds and levels in the list, from what is written; needs no source
//   node tools/import_midi.mjs --marks DIR     read the loudness marks of the LilyPond sources in DIR (ID.ly, or a folder ID) into tools/repertoire-dynamics.json
//   node tools/import_midi.mjs --dynamics [ID ...]  play those marks in the scripts: only how hard each note is struck changes
//   node tools/import_midi.mjs --inspect FILE      what a source file holds: parts, notes, meters, tempos, repeats
// An entry's own choices, all optional but `parts` and `bpm`:
//   parts     [{name, from, sound, level, pan, role}]: `from` lists the source's parts ("0", "1" ... in a MIDI file;
//             "P1:2" is part 1, staff 2 in MusicXML), "0<60" and "0>=60" split one at a pitch. `shift` moves a part
//             by semitones (guitar music written an octave up), `pitch` puts a drum's notes on one key
//             `playsInto` names the part whose instrument this one plays, and then it has no sound, level or pan of
//             its own: a piano's or a harpsichord's second staff plays into the first, on one set of strings
//   bpm       quarter notes a minute at the start; the source's own tempo changes are kept in proportion
//   steady    true: leave the source's tempo changes out
//   pickup    MIDI only: the length of an upbeat, in quarter notes (MusicXML says so itself)
//   order     MIDI only: the spans played, in quarter notes of the source, "0-12,0-11,12-34.5": the repeats of the
//             score, where the file plays it straight through (its first and second endings one after the other)
//   member    the file wanted from a .zip of several
//   leave     source parts not used (an organ stop's octave doublings), and why in `note`
//   note      a sentence on what differs from the printed score, kept in the script
//   movement  MusicXML only: which movement of the file, from 1
//   norepeat  MusicXML only: true leaves the repeats out
// The files are data from elsewhere: they are parsed here and never run.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import presetLibrary from '../ui/library.js';
import gmTable from '../ui/os/doc/gm-table.js';
const { named } = presetLibrary;

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIST = path.join(ROOT, 'tools/repertoire.json'), OUT = path.join(ROOT, 'ui/spl/scores'), SRC = path.join(ROOT, 'build/repertoire-src/files');
const STEP = 4; // steps a quarter note

// ===================================================================== a Standard MIDI File
/** {parts: [{id, name, notes: [{t, d, n, v}]}], tempos: [{t, bpm}], meters: [{t, num, den}], end}, times in quarter notes */
export function readMidi(buf) {
  const str = (a, b) => buf.toString('latin1', a, b);
  if (str(0, 4) !== 'MThd') throw new Error('not a MIDI file');
  const tracks = buf.readUInt16BE(10), div = buf.readUInt16BE(12);
  if (div & 0x8000) throw new Error('SMPTE time is not supported');
  let at = 8 + buf.readUInt32BE(4);
  const parts = [], tempos = [], meters = []; let end = 0;
  for (let k = 0; k < tracks && at + 8 <= buf.length; ++k) {
    const id = str(at, at + 4), stop = at + 8 + buf.readUInt32BE(at + 4); let p = at + 8, t = 0, run = 0; at = stop;
    if (id !== 'MTrk') { --k; continue; }
    const vlq = () => { let x = 0, b; do { b = buf[p++]; x = x * 128 + (b & 127); } while (b & 128 && p < stop); return x; };
    const open = new Map(), notes = []; let name = '';
    while (p < stop) {
      t += vlq(); let s = buf[p]; if (s & 128) ++p; else s = run;
      if (s === 0xFF) {
        const type = buf[p++], n = vlq(), q = p; p += n;
        if (type === 3 && !name) name = str(q, p).trim();
        if (type === 0x51) tempos.push({ t: t / div, bpm: 60e6 / (buf[q] << 16 | buf[q + 1] << 8 | buf[q + 2]) });
        if (type === 0x58) meters.push({ t: t / div, num: buf[q], den: 1 << buf[q + 1] });
        if (type === 0x2F) break;
        continue;
      }
      if (s === 0xF0 || s === 0xF7) { const n = vlq(); p += n; continue; }
      run = s; const type = s >> 4, a = buf[p++], b = type === 12 || type === 13 ? 0 : buf[p++], key = (s & 15) * 128 + a;
      if (type === 9 && b) { const x = { t: t / div, d: 0, n: a, v: b }; if (!open.has(key)) open.set(key, []); open.get(key).push(x); notes.push(x); }
      else if (type === 8 || type === 9) { const x = (open.get(key) || []).shift(); if (x) x.d = t / div - x.t; }
      end = Math.max(end, t / div);
    }
    for (const list of open.values()) for (const x of list) x.d = t / div - x.t;
    if (notes.length) parts.push({ id: String(parts.length), name, notes: notes.filter(x => x.d > 0) });
  }
  const order = (a, b) => a.t - b.t; tempos.sort(order); meters.sort(order);
  return { parts, tempos, meters, end };
}

// ===================================================================== MusicXML
/** one file out of a zip: the named one, or a compressed .mxl's score */
export function unzipFile(buf, want) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) --e;
  if (e < 0) throw new Error('not a zip');
  const files = {}; let p = buf.readUInt32LE(e + 16);
  for (let k = buf.readUInt16LE(e + 10); k > 0; --k) {
    const how = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), full = buf.readUInt32LE(p + 24), n = buf.readUInt16LE(p + 28), x = buf.readUInt16LE(p + 30), c = buf.readUInt16LE(p + 32), h = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + n), from = h + 30 + buf.readUInt16LE(h + 26) + buf.readUInt16LE(h + 28);
    if (full > 1 << 27) throw new Error('a file of ' + full + ' bytes in the zip');
    files[name] = () => how === 8 ? zlib.inflateRawSync(buf.subarray(from, from + size), { maxOutputLength: 1 << 27 }) : buf.subarray(from, from + size);
    p += 46 + n + x + c;
  }
  const name = Object.keys(files).find(f => want ? f.split('/').pop() === want : !f.startsWith('META-INF') && /\.(musicxml|xml)$/.test(f));
  if (!name) throw new Error('no ' + (want || 'score') + ' in the zip');
  return Buffer.from(files[name]());
}
/** a small XML reader: {tag, at: {attributes}, kids, text}. No entities but the five, no DTD */
export function readXml(text) {
  const top = { tag: '', at: {}, kids: [], text: '' }, stack = [top];
  const plain = s => s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (m, k) => ({ lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" })[k] || String.fromCodePoint(k[1] === 'x' ? parseInt(k.slice(2), 16) : +k.slice(1)));
  for (const m of text.matchAll(/<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<[?!][^>]*>|<(\/?)([\w:.-]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)/g)) {
    const here = stack[stack.length - 1];
    if (m[1] !== undefined) here.text += m[1]; else if (m[6] !== undefined) here.text += plain(m[6]);
    else if (m[3] && m[2]) stack.pop();
    else if (m[3]) { const x = { tag: m[3], at: {}, kids: [], text: '' }; for (const a of m[4].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) x.at[a[1]] = plain(a[2] ?? a[3]); here.kids.push(x); if (!m[5]) stack.push(x); }
  }
  return top;
}
const kid = (x, tag) => x && x.kids.find(k => k.tag === tag), kids = (x, tag) => x ? x.kids.filter(k => k.tag === tag) : [];
const words = (x, tag) => { const k = kid(x, tag); return k ? k.text.trim() : ''; };
const LOUD = { pppp: 28, ppp: 34, pp: 42, p: 54, mp: 66, mf: 78, f: 92, ff: 104, fff: 114, ffff: 120, fp: 60, sf: 98, sfz: 98 };

// How loud a printed mark is, for the files that leave them out: read from the engraving (tools/lily_dynamics.mjs), in the source's own time
const MARKED = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/repertoire-dynamics.json'), 'utf8')).pieces;
const said = id => MARKED[id].marks.length ? '# Dynamics: as printed in the score.' : '# The edition prints no dynamics: the phrasing here is ours.';
const STRESS = { sf: 16, sfz: 16, fz: 16, rf: 12, rfz: 12, sff: 22, '^': 9 }, DROPS = { fp: ['f', 'p'], sfp: ['f', 'p'], sp: ['mf', 'p'], spp: ['mf', 'pp'] };
/** a level source with its marks played: each note as loud as the last mark, on its way through a hairpin, or stressed */
export function played(sc, marks) {
  const parts = sc.parts.map(p => {
    const mine = marks.filter(m => !m[2] || m[2].split(',').includes(p.id)), levels = [], pins = [], hits = new Map(); let open = null;
    const shut = (t, to) => { if (open) { pins.push({ ...open, to: t, aim: to }); open = null; } };
    for (const [t, x] of mine) {
      if (x === '!') shut(t); else if (x[0] === '<' || x[0] === '>') { shut(t); open = { t, up: x[0] === '<', slow: x[1] === '~' }; }
      else if (STRESS[x]) hits.set(t, Math.max(hits.get(t) || 0, STRESS[x]));
      else if (DROPS[x]) { shut(t); const [a, b] = DROPS[x]; levels.push({ t, v: LOUD[b] }); hits.set(t, LOUD[a] - LOUD[b]); }
      else { const v = LOUD[x] || (x[0] === 'p' ? 26 : 120); shut(t, v); levels.push({ t, v }); }
    }
    if (open) shut(open.t + 8);
    // the level at a time: a hairpin starts from where the music is. With no mark at its end, the music goes back over two bars or so
    const steps = [...levels.map(l => ({ ...l })), ...pins].sort((a, b) => a.t - b.t || (a.to ? 1 : -1)), line = []; let now = (levels[0] && levels[0].t < 16 ? levels[0].v : 70);
    line.push([-1e9, now]); let base = now, last = null;
    for (const s of steps) if (s.to === undefined) { if (last && s.t > last.t + 8) line.push([last.t + 8, last.base]); last = null; now = base = s.v; line.push([s.t - 1e-3, now, true]); } else {
      const long = s.slow && s.aim === undefined ? Math.min(s.to, s.t + 32) : s.to, next = s.aim ?? (levels.find(l => l.t >= s.to - 1e-3 && l.t <= s.to + 1.01) || {}).v, aim = next !== undefined && (next > now) === s.up ? next : Math.max(34, Math.min(112, now + (s.up ? 16 : -16)));
      if (last && s.t > last.t + 0.3) { const k = Math.min(1, (s.t - last.t) / 8); now = last.v + (last.base - last.v) * k; if (k === 1) line.push([last.t + 8, last.base]); }
      const got = next === undefined ? Math.max(34, Math.min(112, Math.max(base - 22, Math.min(base + 22, now + (s.up ? 16 : -16))))) : aim, to = Math.max(s.t + 1e-3, long - 1e-3);
      line.push([s.t, now]); line.push([to, got]); now = got; last = next === undefined ? { t: to, v: got, base } : null; }
    if (last) line.push([last.t + 8, last.base]);
    const at = t => { let i = 0; while (i + 1 < line.length && line[i + 1][0] <= t + 1e-6) ++i; const a = line[i], b = line[i + 1]; return !b || b[2] || b[1] === a[1] || a[0] < -1e8 ? a[1] : a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); };
    return { ...p, notes: p.notes.map(x => { let hit = 0; for (const [t, v] of hits) if (Math.abs(t - x.t) < 0.04) hit = Math.max(hit, v); return { ...x, v: Math.max(20, Math.min(124, Math.round(at(x.t) + hit))) }; }) };
  });
  return { ...sc, parts, expressive: true, marked: true };
}

/** the order the measures are played in: repeats, endings, da capo, dal segno, fine and coda */
export function playOrder(marks) {
  const order = []; let i = 0, from = 0, pass = 1, back = false, was = -1;
  const lastEnding = k => { let a = k, m = 0; while (a > 0 && marks[a - 1].ending) --a; for (; a < marks.length && marks[a].ending; ++a) m = Math.max(m, ...marks[a].ending); return m; };
  while (i < marks.length) {
    if (order.length > 5000) throw new Error('the repeats never end');
    const m = marks[i];
    if (m.forward && i !== from) { from = i; pass = 1; }
    if (m.ending && !m.ending.includes(back ? lastEnding(i) : pass)) { was = i++; continue; }
    if (!m.ending && i && marks[i - 1].ending && was === i - 1 && pass > 1) { pass = 1; from = i; } // (past the last ending)
    order.push(i); was = i;
    if (m.backward && !back) {
      if (pass < (m.ending ? Math.max(2, lastEnding(i)) : m.backward)) { ++pass; i = from; continue; }
      if (!(marks[i + 1] && marks[i + 1].ending)) { pass = 1; from = i + 1; }
    }
    if (back && m.fine) break;
    if (back && m.tocoda) { const c = marks.findIndex((x, k) => x.coda && k > i); if (c > 0) { i = c; continue; } }
    if (!back && (m.dacapo || m.dalsegno)) { back = true; i = m.dacapo ? 0 : Math.max(0, marks.findIndex(x => x.segno)); continue; }
    ++i;
  }
  return order;
}

/** the same shape as readMidi, the repeats played out, plus bars: [{t, len, label}] */
export function readMusicXml(text, { movement = 0, norepeat = false } = {}) {
  const score = kid(readXml(text), 'score-partwise'); if (!score) throw new Error('not a partwise MusicXML score');
  const names = {}; for (const p of kids(kid(score, 'part-list'), 'score-part')) names[p.at.id] = words(p, 'part-name');
  const all = kids(score, 'part'); let lists = all.map(p => kids(p, 'measure'));
  // movements of one file: the measure numbers start again (an upbeat's number, 0 or X1, may come first)
  const starts = [0]; let high = 0;
  lists[0].forEach((m, i) => { const n = /^\d+$/.test(m.at.number) ? +m.at.number : NaN; if (i && (n <= 1) && high > 1) { if (starts[starts.length - 1] !== i - 1 || i === 1) starts.push(i); high = n; } else if (n > high) high = n; });
  const count = lists[0].length, marks = Array.from({ length: count }, () => ({})), len = Array(count).fill(0), meters = [], label = lists[0].map(m => m.at.number);
  const tempo = Array.from({ length: count }, () => []), parts = [], from = movement ? starts[movement - 1] : 0, to = movement && starts[movement] || count;
  if (from === undefined) throw new Error('there are ' + starts.length + ' movements');
  all.forEach((part, pi) => {
    const id = 'P' + (pi + 1), staves = new Map(), loud = [], wedges = []; let div = 1, move = 0, open = null, wedge = null;
    lists[pi].forEach((m, i) => {
      if (i >= count) return;
      let pos = 0, last = 0; const graces = [];
      if (open) marks[i].ending = open;
      for (const x of m.kids) {
        if (x.tag === 'attributes') {
          if (kid(x, 'divisions')) div = +words(x, 'divisions');
          const tr = kid(x, 'transpose'); if (tr) move = (+words(tr, 'chromatic') || 0) + 12 * (+words(tr, 'octave-change') || 0);
          const time = kid(x, 'time'); if (time && kid(time, 'beats') && !pi) meters.push({ m: i, num: words(time, 'beats').split('+').reduce((a, b) => a + +b, 0), den: +words(time, 'beat-type') });
        } else if (x.tag === 'backup') pos -= +words(x, 'duration') / div;
        else if (x.tag === 'forward') pos += +words(x, 'duration') / div;
        else if (x.tag === 'direction' || x.tag === 'sound') {
          const at = pos + (+words(x, 'offset') || 0) / div, s = x.tag === 'sound' ? x : kid(x, 'sound');
          if (s) { if (s.at.tempo && +s.at.tempo > 0) tempo[i].push({ at: Math.max(0, at), bpm: +s.at.tempo }); for (const k of ['dacapo', 'dalsegno', 'fine', 'tocoda', 'coda', 'segno']) if (s.at[k]) marks[i][k] = true; }
          for (const d of kids(x, 'direction-type')) {
            for (const y of (kid(d, 'dynamics') || { kids: [] }).kids) if (LOUD[y.tag]) loud.push({ m: i, at, v: LOUD[y.tag] });
            const w = kid(d, 'wedge'); if (w) { if (w.at.type === 'stop') { if (wedge) { wedge.m2 = i; wedge.at2 = at; wedges.push(wedge); wedge = null; } } else if (w.at.type !== 'continue') wedge = { m: i, at, up: w.at.type === 'crescendo' }; }
          }
        } else if (x.tag === 'barline') {
          const r = kid(x, 'repeat'), e = kid(x, 'ending');
          if (r) { if (r.at.direction === 'forward') marks[i].forward = true; else marks[i].backward = +r.at.times || 2; }
          if (e) { if (e.at.type === 'start') { open = (e.at.number || '1').split(/[ ,]+/).map(Number).filter(Boolean); marks[i].ending = open; } else open = null; }
        } else if (x.tag === 'note') {
          const chord = kid(x, 'chord'), grace = kid(x, 'grace'), d = grace ? 0 : +words(x, 'duration') / div, at = chord ? last : pos;
          if (!chord) { last = pos; pos += d; }
          len[i] = Math.max(len[i], pos);
          const p = kid(x, 'pitch'); if (!p || kid(x, 'cue')) continue;
          const n = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[words(p, 'step')] + 12 * (+words(p, 'octave') + 1) + Math.round(+words(p, 'alter') || 0) + move;
          const ties = kids(x, 'tie').map(t => t.at.type), art = kids(x, 'notations').flatMap(k => kids(k, 'articulations')).flatMap(k => k.kids.map(y => y.tag));
          const note = { m: i, at, d, n, start: ties.includes('start'), stop: ties.includes('stop'), short: art.includes('staccatissimo') ? 0.35 : art.includes('staccato') ? 0.55 : 1, accent: art.includes('accent') || art.includes('strong-accent') };
          const staff = id + ':' + (words(x, 'staff') || '1'); if (!staves.has(staff)) staves.set(staff, []);
          if (grace) { graces.push(note); note.staff = staff; note.main = null; note.chord = !!chord; continue; }
          // grace notes: before the beat, a sixteenth of a quarter's room each
          const mine = graces.filter(g => g.staff === staff);
          if (mine.length && !chord) { const steps = []; for (const g of mine) if (g.chord && steps.length) steps[steps.length - 1].push(g); else steps.push([g]);
            const unit = Math.min(0.125, 0.4 / steps.length), onBeat = at - unit * steps.length < 0;
            steps.forEach((list, k) => { for (const g of list) { g.at = onBeat ? at + k * unit : at - (steps.length - k) * unit; g.d = unit; g.soft = true; staves.get(staff).push(g); } });
            if (onBeat && d > unit * steps.length * 2) { note.at += unit * steps.length; note.d -= unit * steps.length; note.shift = unit * steps.length; }
            for (const g of mine) graces.splice(graces.indexOf(g), 1);
          } else if (chord) { const lead = staves.get(staff)[staves.get(staff).length - 1]; if (lead && lead.shift && lead.m === i) { note.at += lead.shift; note.d -= lead.shift; note.shift = lead.shift; } }
          staves.get(staff).push(note);
        }
      }
    });
    const key = x => x.m * 1000 + x.at; loud.sort((a, b) => key(a) - key(b));
    const level = x => { const k = key(x); let v = 74; for (const l of loud) if (key(l) <= k + 1e-6) v = l.v; else break;
      const w = wedges.find(q => key(q) <= k && k < q.m2 * 1000 + q.at2); if (!w) return v;
      const next = loud.find(l => key(l) >= w.m2 * 1000 + w.at2 - 1.01 && key(l) > key(w)), aim = next && (next.v > v) === w.up && next.m <= w.m2 + 1 ? next.v : v + (w.up ? 14 : -14);
      const spot = q => len.slice(w.m, q.m).reduce((a, b) => a + b, 0) + q.at, a = spot(w), b = spot({ m: w.m2, at: w.at2 }); return b > a ? v + (aim - v) * (spot(x) - a) / (b - a) : v; };
    for (const [staff, notes] of staves) { for (const x of notes) x.v = Math.max(20, Math.min(124, Math.round(level(x) + (x.accent ? 12 : 0) - (x.soft ? 8 : 0)))); parts.push({ id: staff, name: names[part.at.id] || '', notes, loud: loud.length }); }
  });
  const order = (norepeat ? marks.slice(from, to).map((_, i) => i) : playOrder(marks.slice(from, to))).map(i => i + from), bars = []; let t = 0;
  for (const i of order) { bars.push({ t, len: len[i], label: label[i], i }); t += len[i]; }
  const state = i => { let b = 0; for (let k = from; k < i; ++k) for (const x of tempo[k]) b = x.bpm; return b; };
  const tempos = [], outMeters = [];
  for (const b of bars) {
    const s = state(b.i); if (s) tempos.push({ t: b.t, bpm: s }); for (const x of tempo[b.i]) tempos.push({ t: b.t + Math.min(x.at, b.len), bpm: x.bpm });
    const mt = meters.filter(q => q.m <= b.i).pop(); if (mt) { b.full = mt.num * 4 / mt.den; if (!outMeters.length || outMeters[outMeters.length - 1].num !== mt.num || outMeters[outMeters.length - 1].den !== mt.den) outMeters.push({ t: b.t, num: mt.num, den: mt.den }); }
  }
  if (tempos.length && tempos[0].t < 8) tempos[0].t = 0;
  for (const p of parts) {
    const by = new Map(); for (const x of p.notes) { if (!by.has(x.m)) by.set(x.m, []); by.get(x.m).push(x); }
    const out = [], held = new Map();
    for (const b of bars) for (const x of (by.get(b.i) || []).slice().sort((a, c) => a.at - c.at)) {
      const at = Math.max(0, b.t + x.at), k = x.n, h = held.get(k);
      if (x.stop && h && Math.abs(h.t + h.d - at) < 0.02) { h.d = at + x.d - h.t; if (!x.start) { h.d -= x.d * (1 - x.short); held.delete(k); } continue; }
      const y = { t: at, d: x.start ? x.d : x.d * x.short, n: x.n, v: x.v }; out.push(y); if (x.start) held.set(k, y);
    }
    p.notes = out;
  }
  return { parts: parts.filter(p => p.notes.length), tempos, meters: outMeters, bars, end: t, movements: starts.length, expressive: parts.some(p => p.loud > 1) };
}

export function readScore(file, e = {}) {
  let buf = fs.readFileSync(file); if (buf[0] === 0x50 && buf[1] === 0x4B) buf = unzipFile(buf, e.member);
  return buf.toString('latin1', 0, 4) === 'MThd' ? readMidi(buf) : readMusicXml(buf.toString('utf8'), e);
}

// ===================================================================== a score's bars, and the order they are played in
/** a MIDI file's bars from its meters and the entry's upbeat, its notes and tempos first laid out in the order played */
function layOut(sc, e) {
  if (sc.bars) return sc;
  if (e.order) {
    const out = { ...sc, tempos: [], meters: [], parts: sc.parts.map(p => ({ ...p, notes: [] })) }; let now = 0;
    for (const span of e.order.split(',')) {
      const [a, b] = span.split('-').map(Number), E = 1e-3; if (!(b > a)) throw new Error('order: ' + span);
      const s = sc.tempos.filter(x => x.t <= a + E).pop(), m = sc.meters.filter(x => x.t <= a + E).pop(), l = out.meters[out.meters.length - 1];
      if (s) out.tempos.push({ t: now, bpm: s.bpm }); if (m && !(l && l.num === m.num && l.den === m.den)) out.meters.push({ ...m, t: now });
      for (const x of sc.tempos) if (x.t > a + E && x.t < b - E) out.tempos.push({ t: x.t - a + now, bpm: x.bpm });
      for (const x of sc.meters) if (x.t > a + E && x.t < b - E) out.meters.push({ ...x, t: x.t - a + now });
      sc.parts.forEach((p, i) => { for (const x of p.notes) if (x.t >= a - E && x.t < b - E) out.parts[i].notes.push({ ...x, t: Math.max(0, x.t - a) + now }); });
      now += b - a;
    }
    sc = out;
  }
  const meters = sc.meters.length ? sc.meters : [{ t: 0, num: 4, den: 4 }], end = Math.max(...sc.parts.flatMap(p => p.notes.map(x => x.t + x.d))), bars = [];
  const at = t => meters.filter(m => m.t <= t + 1e-6).pop() || meters[0];
  let t = 0, k = 1; if (e.pickup) { bars.push({ t: 0, len: e.pickup, label: '0', full: at(0).num * 4 / at(0).den }); t = e.pickup; }
  while (t < end - 0.02) { const m = at(t), full = m.num * 4 / m.den, next = meters.find(q => q.t > t + 1e-6), l = next && next.t - t < full - 1e-6 ? next.t - t : full; bars.push({ t, len: l, label: String(k++), full }); t += l; }
  return { ...sc, bars, end: t };
}

/** where to cut: every cut on a sixteen-step line, on a bar line and near eight bars (or what fits 256 steps) apart */
function cuts(bars, pad, total, jumps) {
  const lines = new Map(); bars.forEach((b, i) => lines.set(Math.round((pad + b.t * STEP) * 100) / 100, i));
  for (let want = 8; want <= 64; want *= 2) {
    const out = [0]; let c = 0;
    while (c < total) {
      let best = null;
      for (let w = 16; w <= 256; w += 16) {
        const q = c + w; if (q >= total) { const n = 0; best = !best || w <= 128 || best.cost > 4 ? { q: total, cost: n } : best; break; }
        const i = lines.get(q), at = lines.get(c) ?? bars.findIndex(b => pad + b.t * STEP + b.len * STEP > c);
        const n = i === undefined ? w / 16 : i - at, cost = Math.abs(n - want) + (i === undefined ? 40 : 0) + (jumps.has(i) ? -6 : 0) + (n > want ? 0.5 : 0);
        if (!best || cost < best.cost) best = { q, cost };
      }
      c = best.q; out.push(c);
    }
    if (out.length <= 61 || want === 64) return out;
  }
  return [];
}

// ===================================================================== sounds
const COLOR = ['ORANGE', 'SKY', 'YELLOW', 'GREEN', 'PINK', 'TEAL', 'PURPLE', 'RED'];
// Every part plays a modelled instrument: none of them plays back a recording. A part's
// `trim` (dB, on its patch's gain) was measured, so that the piece keeps the balance it had. `singers` makes a voice several people on one line; without it, it is one person.
const SOUNDS = { 'Pipe organ, model': { level: 66, send: 45 }, 'Upright piano, model': { level: 74, send: 14 }, 'Grand piano, model': { level: 74, send: 24 }, 'Harpsichord, model': { level: 70, send: 24 },
  'Violin, model': { level: 70, send: 34 }, 'Viola, model': { level: 70, send: 34 }, 'Cello, model': { level: 72, send: 34 }, 'Recorder, model': { level: 68, send: 30 }, 'Soprano, sung': { level: 70, send: 38 }, 'Alto, sung': { level: 70, send: 38 }, 'Cantor, sung': { level: 70, send: 38 }, 'Bass choir, sung': { level: 70, send: 38 } };
// (transcribed by hand, so not in the list of sources: what their one track plays)
const EDITIONS = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/repertoire-editions.json'), 'utf8'));
/** the patch a part plays */
export const patchOf = (patches, p) => {
  if (p.gm != null) {
    const patch = gmTable.patch(p.gm, { patches });
    if (p.trim) patch.gain = Math.max(-24, Math.min(24, Math.round(((patch.gain || 0) + p.trim) * 100) / 100));
    return patch;
  }
  const rec = named(patches, p.sound); if (!rec) throw new Error('no sound ' + p.sound);
  const patch = JSON.parse(JSON.stringify(rec.patch)); if (p.trim) patch.gain = Math.max(-24, Math.min(24, Math.round(((patch.gain || 0) + p.trim) * 100) / 100));
  if (p.singers) { patch.speech.vib = 30; for (const o of patch.ops) if (o.type === 'VOICE') { o.choir = p.singers; o.harmony = 0; } } return patch; };
/** what a part's track is besides its notes: a sound and a strip, or the part whose instrument it plays */
const trackOf = (patches, p) => { if (p.playsInto) return { playsInto: p.playsInto }; const d = SOUNDS[p.sound] || { level: 70, send: 28 };
  return { level: p.level ?? d.level, pan: p.pan ?? 0, sends: [0, 0, p.send ?? d.send], patch: patchOf(patches, p) }; };
const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const keyOf = s => { const m = /^([A-G])( flat| sharp)? (major|minor|dorian|phrygian|lydian|mixolydian|aeolian)$/i.exec(s || ''); if (!m) throw new Error('key: ' + s);
  return { key: (KEYS.indexOf(m[1].toUpperCase()) + (/flat/i.test(m[2] || '') ? 11 : /sharp/i.test(m[2] || '') ? 1 : 0)) % 12, scale: m[3].toUpperCase() }; };
const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;

/** the entry's tracks: which source notes each plays. A note doubled in one track (two voices on one key) is one note */
function trackNotes(sc, e) {
  let doubled = 0; const used = new Set();
  const list = (e.parts || []).map(p => {
    const notes = [].concat(p.from).flatMap(f => {
      const m = /^([^<>=]+)(<|>=)?(\d+)?$/.exec(f), src = sc.parts.find(q => q.id === m[1]); if (!src) throw new Error(e.id + ': no part ' + f);
      used.add(m[1]); return m[2] ? src.notes.filter(x => m[2] === '<' ? x.n < +m[3] : x.n >= +m[3]) : src.notes;
    }).map(x => ({ ...x, n: p.pitch ?? x.n + (p.shift || 0) })).sort((a, b) => a.t - b.t || a.n - b.n || b.d - a.d);
    const out = [], last = new Map();
    for (const x of notes) {
      const h = last.get(x.n);
      if (h && Math.abs(h.t - x.t) < 0.004) { h.d = Math.max(h.d, x.d); h.v = Math.max(h.v, x.v); ++doubled; continue; }
      if (h && h.t + h.d > x.t) h.d = x.t - h.t; // struck again while it sounds: the first one ends there
      const y = { ...x }; out.push(y); last.set(x.n, y);
    }
    return out;
  });
  const left = sc.parts.filter(p => !used.has(p.id) && !(e.leave || []).includes(p.id)); if (left.length) throw new Error(e.id + ': parts not used: ' + left.map(p => p.id + ' ' + p.name).join(', '));
  return { list, doubled };
}

/** velocities: a file with real dynamics keeps them. One at a level is shaped a little: the bar, the beat, the line */
function shape(list, sc, e) {
  const all = new Set(list.flat().map(x => x.v)), flat = !sc.expressive && all.size < 5;
  const barAt = t => { let a = 0, b = sc.bars.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (sc.bars[m].t <= t + 1e-3) a = m; else b = m - 1; } return sc.bars[a]; };
  // (nothing printed: each four bars rise a little and fall, and so does each sixteen)
  const arch = t => { const k = sc.bars.indexOf(barAt(t)) + (t - barAt(t).t) / (barAt(t).len || 1), hill = n => Math.sin(Math.PI * (k % n) / n); return hill(4) * 7 + hill(16) * 6 - 6; };
  return list.map((notes, i) => {
    const mean = notes.reduce((a, x) => a + x.n, 0) / (notes.length || 1), low = (e.parts[i].role || '') === 'under' ? -9 : 0;
    return notes.map(x => {
      const b = barAt(x.t), at = x.t - b.t + (b.full && b.len < b.full && b === sc.bars[0] ? b.full - b.len : 0), beat = Math.abs(at) < 0.01 ? 6 : Math.abs(at - Math.round(at)) < 0.01 ? 1 : -3;
      const v = flat ? 80 + low + beat + Math.max(-7, Math.min(7, (x.n - mean) * 0.45)) + (sc.bars.length > 7 ? arch(x.t) : 0) : x.v + low / 2 + (sc.expressive ? beat / 2 : 0) + (sc.marked ? Math.max(-4, Math.min(4, (x.n - mean) * 0.3)) + arch(x.t) / 2 : 0);
      return Math.max(1, Math.min(127, Math.round(v)));
    });
  });
}

/** the source as one list, so that a built song can be compared with it, and a number for it that says any change */
const eventsOf = list => list.map(notes => notes.map(x => [Math.round(r2(x.at) * 100), x.n, Math.round(r3(x.l) * 100)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
export const hashOf = events => createHash('sha256').update(JSON.stringify(events.map(t => t.map(x => x.slice(0, 2))))).digest('hex').slice(0, 16);
/** a song's notes as heard, track by track: [onset, pitch, length], the first and last in hundredths of a step */
export function heard(song) {
  const at = []; let c = 0; for (const s of song.sections) for (let k = 0; k < (s.repeat || 1); ++k) { at.push([c, song.scenes.find(q => q.id === s.scene), s.bars * 16]); c += s.bars * 16; }
  return song.tracks.map((t, i) => at.flatMap(([from, sc, long]) => { const p = t.patterns[sc.pats[i]]; if (!p || sc.pats[i] < 0) return []; if (p.len !== long) throw new Error(t.name + ' ' + p.name + ': ' + p.len + ' steps in a section of ' + long);
    return p.notes.map(x => [Math.round((from + x.s) * 100 + (x.o || 0)), x.n, Math.round(x.l * 100)]); }).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
}
export function secondsOf(M, song) { const map = M.tempoMap(song), steps = song.sections.reduce((a, s) => a + s.bars * (s.repeat || 1), 0) * 16; return map ? map.secs : steps * 15 / song.bpm; }

/** an entry and its score as the data song.put takes, with what the round trip compares */
export function toSong(e, source, patches) {
  const marks = (MARKED[e.id] || {}).marks, sc = layOut(marks && marks.length ? played(source, marks) : source, e), { list, doubled } = trackNotes(sc, e), vel = shape(list, sc, e), first = sc.bars[0];
  if (sc.bars.length > 1 && first.full && first.len > first.full + 1e-6) throw new Error(e.id + ': the first bar is too long');
  const up = sc.bars.length > 1 && first.full ? first.full - first.len : 0, factor = e.steady || !sc.tempos.length ? 0 : e.bpm / sc.tempos[0].bpm;
  // an upbeat starts part way into a bar, so the bar lines fall where the machine's do; a long wait for it is left out
  const pad = up > 0.01 && Number.isInteger(r3(up * STEP)) && up * 60 / e.bpm <= 3 ? Math.round(up * STEP) : 0;
  const last = Math.max(...list.flat().map(x => (x.t + x.d) * STEP)) + pad, total = Math.ceil((last + 2) / 16) * 16;
  const jumps = new Set(); sc.bars.forEach((b, i) => { if (i && +b.label !== +sc.bars[i - 1].label + 1) jumps.add(i); });
  const at = cuts(sc.bars, pad, total, jumps), { key, scale } = keyOf(e.key);
  const label = (a, b) => { const inside = sc.bars.filter(q => pad + (q.t + q.len) * STEP > a + 0.01 && pad + q.t * STEP < b - 0.01); const x = inside[0], y = inside[inside.length - 1]; return x ? (x === y ? x.label : x.label + '-' + y.label) : 'END'; };
  const src = list.map(notes => notes.map(x => ({ at: x.t * STEP + pad, n: x.n, l: x.d * STEP })));
  const tracks = e.parts.map((p, i) => {
    return { name: p.name.slice(0, 24), mode: 'POLY', color: COLOR[i % 8], follow: 'OFF', ...trackOf(patches, p), patterns: [] };
  });
  const scenes = [], sections = [], seen = new Map();
  for (let w = 0; w + 1 < at.length; ++w) {
    const a = at[w], b = at[w + 1], name = label(a, b);
    const pats = src.map((notes, i) => {
      const mine = []; notes.forEach((x, k) => { const q = r2(x.at); if (q < a || q >= b) return; const s = Math.min(b - a - 1, Math.max(0, Math.ceil(q - a - 0.5))), o = r2((q - a - s) * 100), l = Math.max(0.01, r3(x.l)); mine.push({ s, n: x.n, l, v: vel[i][k], ...(o ? { o } : {}) }); });
      if (!mine.length) return -1;
      const id = JSON.stringify([b - a, mine]), had = tracks[i].patterns.findIndex(p => p.id === id); if (had >= 0) return had;
      tracks[i].patterns.push({ id, name, len: b - a, notes: mine }); return tracks[i].patterns.length - 1;
    });
    const k = pats.join() + '/' + (b - a); if (!seen.has(k)) { seen.set(k, 's' + (scenes.length + 1)); scenes.push({ id: seen.get(k), name: ('BARS ' + name).slice(0, 16), color: COLOR[scenes.length % 8], pats }); }
    sections.push({ scene: seen.get(k), bars: (b - a) / 16 });
  }
  for (const t of tracks) { if (t.patterns.length > 64) throw new Error(e.id + ': ' + t.patterns.length + ' patterns'); for (const p of t.patterns) delete p.id; }
  const tempo = []; if (factor) for (const x of sc.tempos) { const p = { bar: r3((x.t * STEP + pad) / 16), bpm: r2(Math.max(20, Math.min(300, x.bpm * factor))) }; if (tempo.length && Math.abs(tempo[tempo.length - 1].bar - p.bar) < 0.01) tempo.pop(); if (!tempo.length || tempo[tempo.length - 1].bpm !== p.bpm) tempo.push(p); }
  const data = { name: e.name, bpm: e.bpm, key, scale, id: 'score-' + e.id, meter: sc.meters.length ? { num: sc.meters[0].num, den: sc.meters[0].den } : undefined,
    ...(tempo.length > 1 ? { tempo } : {}), fx: [{ type: 'OFF', p: [0, 0, 0, 0] }, { type: 'OFF', p: [0, 0, 0, 0] }, { type: 'HALL', p: e.room || [34, 8, 50, 75], ret: 62, sync: 0 }],
    progs: [{ id: 'p1', name: 'HOME', chords: [{ deg: 'I', q: /major|lydian/i.test(e.key) ? 'MAJ' : 'MIN', inv: 0, beats: 16 }] }], tracks, scenes, sections }; // (the notes follow no chords: only the key's own is there)
  if (tempo.length > 256) throw new Error(e.id + ': ' + tempo.length + ' tempo changes');
  return { data, events: eventsOf(src), doubled, bars: sc.bars.length, pad };
}

// ===================================================================== the command line
const extOf = e => /\.zip$/.test(e.file) ? '.zip' : /\.mxl$/.test(e.file) ? '.mxl' : /\.(musicxml|xml)$/.test(e.file) ? '.xml' : '.mid';
const clock = s => Math.floor(Math.round(s) / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');
async function main() {
  const argv = process.argv.slice(2), ids = argv.filter(a => !a.startsWith('--'));
  if (argv.includes('--inspect')) {
    for (const f of ids) { const sc = readScore(f); console.log(f, 'end', r2(sc.end), 'bars', sc.bars ? sc.bars.length : '', 'movements', sc.movements || '');
      for (const p of sc.parts) console.log('  part', p.id, JSON.stringify(p.name), p.notes.length, 'notes', Math.min(...p.notes.map(x => x.n)) + '-' + Math.max(...p.notes.map(x => x.n)), 'velocities', new Set(p.notes.map(x => x.v)).size);
      console.log('  meters', sc.meters.slice(0, 8).map(m => m.num + '/' + m.den + '@' + r2(m.t)).join(' '), ' tempos', sc.tempos.length, sc.tempos.slice(0, 6).map(m => r2(m.bpm) + '@' + r2(m.t)).join(' ')); }
    return;
  }
  const all = JSON.parse(fs.readFileSync(LIST, 'utf8')), todo = all.filter(e => !ids.length || ids.includes(e.id));
  fs.mkdirSync(SRC, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
  if (argv.includes('--fetch')) {
    for (const e of todo) { const f = path.join(SRC, e.id + extOf(e)); if (fs.existsSync(f)) continue;
      const r = await fetch(e.file, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; score-fetch/1.0)' } }); if (!r.ok) { console.log(e.id, r.status); continue; }
      fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); console.log('fetched', e.id); await new Promise(d => setTimeout(d, 1000)); }
    return;
  }
  if (argv.some(a => a.startsWith('--') && !['--sounds', '--marks', '--dynamics'].includes(a))) { console.log('see the head of this file'); process.exit(2); }
  if (argv.includes('--marks')) {
    const { align, whole } = await import('./lily_dynamics.mjs'), dir = ids[0], out = {}; if (!dir) throw new Error('--marks wants the folder of .ly files');
    for (const e of all) {
      const one = path.join(dir, e.id + '.ly'), box = path.join(dir, e.id), files = fs.existsSync(one) ? [one] : fs.existsSync(box) ? fs.readdirSync(box, { recursive: true }).map(String).filter(f => /ly[a-z]?$/.test(f)).map(f => path.join(box, f)).filter(f => fs.statSync(f).isFile()) : []; if (!files.length) continue;
      const read = n => { const f = files.find(x => path.basename(x) === n); return f ? fs.readFileSync(f, 'utf8') : null; }, { fit, marks } = align(files.filter(f => f.endsWith('.ly')).map(f => whole(fs.readFileSync(f, 'utf8'), read)), readScore(path.join(SRC, e.id + extOf(e)), e), e);
      out[e.id] = { fit: Math.round(fit * 1000) / 1000, marks: marks || [] }; console.log(e.id.padEnd(30), fit.toFixed(3), marks ? marks.length + ' marks' : 'does not agree');
    }
    const was = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/repertoire-dynamics.json'), 'utf8')); Object.assign(was.pieces, out);
    fs.writeFileSync(path.join(ROOT, 'tools/repertoire-dynamics.json'), '{\n "about": ' + JSON.stringify(was.about) + ',\n "pieces": {\n' + Object.entries(was.pieces).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n }\n}\n'); return;
  }
  const H = createRequire(import.meta.url)('../tests/headless.js').boot(); await H.ready;
  const { S88SongSpl: Spl, S88: M } = globalThis.window, patches = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/presets/patches.json'), 'utf8')); let bad = 0;
  if (argv.includes('--sounds')) { // the notes stay as they are written: each part gets its sound and level from the list
    const { S88App: A, S88C: C, S88Spl: Run, S88Doc: Doc } = globalThis.window;
    for (const { id, about, edition } of JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8'))) {
      if (ids.length && !ids.includes(id)) continue; const f = path.join(OUT, id + '.spl'), was = fs.readFileSync(f, 'utf8'), at = was.search(/^# .*: \d[\d.]* BPM, /m), parts = edition ? [EDITIONS[id]] : all.find(e => e.id === id).parts;
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1); Doc.begin(); let r; try { r = await Run.run(was, A.splHost); } finally { Doc.end(); }
      if (!r.ok || at < 0 || M.song.tracks.length !== parts.length) { ++bad; console.log('FAIL', id, r.error || 'not as the list has it'); continue; }
      const song = JSON.parse(JSON.stringify(M.song)), notes = hashOf(heard(song)); song.tracks.forEach((t, i) => {
        const p = parts[i], into = p.playsInto ? parts.findIndex(x => x.name === p.playsInto) : -1; if (p.playsInto && into < 0) throw new Error(id + ': no part ' + p.playsInto);
        if (into >= 0) { t.playsInto = into; t.patch = patchOf(patches, parts[into]); delete t.sound; delete t.width; t.level = 80; t.pan = 0; t.sends = [0, 0, 0]; return; }
        const d = trackOf(patches, p); delete t.playsInto; t.patch = d.patch; if (t.sound) t.sound = p.sound; t.level = d.level; if (p.pan != null) t.pan = p.pan; });
      if (hashOf(heard(song)) !== notes) throw new Error(id + ': the notes changed'); fs.writeFileSync(f, was.slice(0, at) + Spl.write(song, edition ? {} : { about }));
    }
    process.exit(bad ? 1 : 0);
  }
  if (argv.includes('--dynamics')) { // the notes and the sounds stay: each is struck as the score says
    const { S88App: A, S88C: C, S88Spl: Run, S88Doc: Doc } = globalThis.window;
    for (const e of todo) { if (!MARKED[e.id]) continue; const f = path.join(OUT, e.id + '.spl'), was = fs.readFileSync(f, 'utf8'), at = was.search(/^# .*: \d[\d.]* BPM, /m);
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1); Doc.begin(); let r; try { r = await Run.run(was, A.splHost); } finally { Doc.end(); }
      if (!r.ok || at < 0) { ++bad; console.log('FAIL', e.id, r.error); continue; }
      const song = JSON.parse(JSON.stringify(M.song)), notes = hashOf(heard(song)), made = Spl.build(toSong(e, readScore(path.join(SRC, e.id + extOf(e)), e), patches).data);
      song.sections = made.sections; song.scenes = made.scenes; song.tracks.forEach((t, i) => { t.patterns = made.tracks[i].patterns; });
      if (hashOf(heard(song)) !== notes) { ++bad; console.log('FAIL', e.id, 'the notes changed'); continue; }
      const v = made.tracks.flatMap(t => t.patterns.flatMap(p => p.notes.map(x => x.v))).sort((a, b) => a - b);
      const head = was.slice(0, at).split('\n').filter(l => !/^# (Dynamics|The edition prints)/.test(l)); head.splice(head.lastIndexOf('#'), 0, said(e.id));
      fs.writeFileSync(f, head.join('\n') + Spl.write(song, { about: e.about })); console.log(e.id.padEnd(30), 'velocities', v[0] + '-' + v[v.length - 1], 'middle', v[v.length >> 1]); }
    process.exit(bad ? 1 : 0);
  }
  for (const e of todo) try {
    const source = readScore(path.join(SRC, e.id + extOf(e)), e), made = toSong(e, source, patches), song = Spl.build(made.data), got = heard(song);
    made.events.forEach((want, i) => { if (want.length !== got[i].length) throw new Error(got[i].length + ' notes for ' + want.length);
      want.forEach((x, k) => { const y = got[i][k]; if (x[0] !== y[0] || x[1] !== y[1] || Math.abs(x[2] - y[2]) > 1) throw new Error('track ' + i + ', note ' + k + ': ' + y + ' for ' + x); }); });
    if (!MARKED[e.id] && !source.expressive && new Set(source.parts.flatMap(p => p.notes.map(x => x.v))).size < 5) throw new Error('its source has no loudness: read the marks from the printed score with --marks first');
    const secs = secondsOf(M, song), about = e.about;
    const head = ['# ' + e.title, '# ' + e.composer + ' (' + e.dates + '), ' + e.year, '# Score: ' + e.source, '# Licence: ' + e.licence + '. Encoded by ' + e.encoder + '.', ...(e.note ? ['# ' + e.note] : []), ...(MARKED[e.id] ? [said(e.id)] : []), '#'];
    const text = head.join('\n') + '\n' + Spl.write(song, { about }); fs.writeFileSync(path.join(OUT, e.id + '.spl'), text);
    e.events = { notes: made.events.reduce((a, t) => a + t.length, 0), doubled: made.doubled, bars: made.bars, steps: song.sections.reduce((a, s) => a + s.bars, 0) * 16, seconds: Math.round(secs * 10) / 10, onsets: hashOf(made.events) };
    console.log(e.id.padEnd(30), String(e.events.notes).padStart(5), 'notes', String(made.bars).padStart(4), 'bars', String(song.sections.length).padStart(3), 'sections', String(song.scenes.length).padStart(3), 'scenes', clock(secs), Math.round(text.length / 1024) + ' KB', made.doubled ? made.doubled + ' doubled' : '');
  } catch (x) { ++bad; console.log('FAIL', e.id, x.message); }
  fs.writeFileSync(LIST, '[\n' + all.map(e => JSON.stringify(e)).map(s => '  ' + s).join(',\n') + '\n]\n');
  // (transcribed by hand from a printed edition, not imported: they keep their places at the end)
  const kept = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')).filter(e => e.edition);
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify([...all.filter(e => e.events).map(e => ({ id: e.id, title: e.title, composer: e.composer, year: e.year, family: e.family, key: e.key, meter: e.meter, bpm: e.bpm, bars: e.events.bars, tracks: e.parts.length, length: clock(e.events.seconds), about: e.about, licence: e.licence, source: e.source })), ...kept], null, 1) + '\n');
  process.exit(bad ? 1 : 0);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
