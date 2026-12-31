// Printed scores as editable songs: a Standard MIDI File (or MusicXML, plain or .mxl, LilyPond, or Humdrum **kern) and its entry in
// tools/repertoire.json in, ui/spl/scores/ID.spl out (written by ui/os/doc/song-spl.js), with ui/spl/scores/index.json
// and the event counts tests/scores.test.mjs checks.
//   node tools/import_midi.mjs --fetch [ID ...]    fetch the sources that build/repertoire-src/files does not have yet
//   node tools/import_midi.mjs [ID ...]            import them all, or these, each checked by a round trip
//   node tools/import_midi.mjs --chords [ID ...]   read the chords from the scripts themselves, including the printed editions
//   node tools/import_midi.mjs --index             rebuild the index with the curated search terms in tools/scores/repertoire-search.json
//   node tools/import_midi.mjs --metadata          refresh titles, credits and index without fetching editions
//   node tools/import_midi.mjs --sounds [ID ...]   give the scripts the sounds and levels in the list, from what is written; needs no source
//   node tools/import_midi.mjs --marks DIR     read the loudness marks of the LilyPond sources in DIR (ID.ly, or a folder ID) into tools/repertoire-dynamics.json
//   node tools/import_midi.mjs --marks . [ID ...]   the same for the scores whose source is LilyPond or **kern, from that source
//   node tools/import_midi.mjs --notes [ID ...]     read the notes, their joins, the tempo and the marks again; the sounds, the sends and the mix stay as they are
//   node tools/import_midi.mjs --inspect FILE      what a source file holds: parts, notes, meters, tempos, repeats
// An entry's own choices, all optional but `parts` and `bpm`:
//   title     English catalog title or established name. originalTitle follows in parentheses, then subtitle.
//   parts     [{name, from, sound, level, pan, role}]: `from` lists the source's parts ("0", "1" ... in a MIDI file;
//             "P1:2" is part 1, staff 2 in MusicXML), "0<60" and "0>=60" split one at a pitch. `shift` moves a part
//             by semitones (guitar music written an octave up), `pitch` puts a drum's notes on one key
//             `line` is "top" or "under": one of two lines on a staff, where each is sung by people of its own
//             `wordsFrom` follows another track by zero-based index. For a wordless vowel, include vocalCredit.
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
//   norepeat  MusicXML and LilyPond: true leaves the repeats out
//   score     LilyPond only: which \score of the file, from 0. Without it, the first that is meant to be played
//   tempos    [[t, bpm]]: the tempo changes a **kern or MusicXML source gives in words only, at quarter notes of the source
//   endings   [[first, last, pass]]: the endings over bars of a MusicXML source that has only the repeat
//   mend      [[t, was, is]]: misprints of the source put right, a note at a quarter note of it (`is` null: the note goes; `is` '~': tied to the same note before, or to a fourth value's); say so in `note`
//             [t, null, is, d, k]: a note the source leaves out, `d` long, in its part `k` (from 0)
//   with      LilyPond only: the files beside it that it includes and that have notes
//   beginner  the folder for beginners it is in, not its composer's: Folk songs, Nursery rhymes, Christmas carols or Easy pieces
//   words     LilyPond only: { voice, text, beams, timed, once }: which voice sings, the names of its words in the file ("A+B" one
//             after the other, a list for a second time round), whether a beam joins notes on a syllable, whether the words have
//             lengths of their own, and whether a repeat has none. The words of a song in the folder for beginners are written under its notes
//   set, no   the set of pieces it is one of (its folder in the library) and its place there; ui/kit/shelf.js has the sets
// Our own settings of old tunes (licence MIT) are LilyPond files in tools/scores/settings/ID.ly, and nothing is fetched for them.
// The files are data from elsewhere: they are parsed here and never run.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { parse, whole } from './lily_dynamics.mjs';
import { notesOf, scoresOf, wordsOf } from './lily_notes.mjs';
import { readKern } from './kern.mjs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import presetLibrary from '../ui/library.js';
import gmTable from '../ui/os/doc/gm-table.js';
import Marks from '../ui/os/doc/score-marks.js';
import MusicXml from '../ui/os/doc/musicxml.js';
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

// ===================================================================== MusicXML: read by ui/os/doc/musicxml.js, as the page reads it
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
const LOUD = { ...Marks.LEVEL, fp: 60, sf: 98, sfz: 98 };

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
    const swell = line.flatMap(([t, v, jump], i) => t < 0 ? [[0, v]] : jump ? [[t, line[i - 1][1]], [t, v]] : [[t, v]]);
    return { ...p, swell, notes: p.notes.map(x => { let hit = 0; for (const [t, v] of hits) if (Math.abs(t - x.t) < 0.04) hit = Math.max(hit, v); return { ...x, v: Math.max(20, Math.min(124, Math.round(at(x.t) + hit))) }; }) };
  });
  return { ...sc, parts, expressive: true, marked: true };
}

/** a MusicXML score with its marks at their printed strength; trills of before 1800 begin on the note above */
function readPrint(text, e) {
  const sc = MusicXml.read(text, e.id, { movement: e.movement, norepeat: e.norepeat, printed: true, quarter: e.bpm ? 60 / e.bpm : undefined, above: +e.year < 1800 });
  return { ...sc, printed: true, expressive: sc.parts.some(p => p.marks) };
}
const isKern = e => /\.krn$/.test(e.file || '');
const isLily = e => /\.i?ly$/.test(e.member || e.file || '');
/** a LilyPond source as one text, with the files beside it in its zip that it includes */
function lilyText(file, e) {
  const buf = fs.readFileSync(file); if (buf[0] !== 0x50 || buf[1] !== 0x4B) return whole(buf.toString('utf8'), n => (e.with || []).includes(n) ? fs.readFileSync(path.join(path.dirname(file), e.id, n), 'utf8') : null);
  return whole(unzipFile(buf, e.member).toString('utf8'), n => { try { return unzipFile(buf, n).toString('utf8'); } catch { return null; } });
}
/** a LilyPond score, its repeats and its ornaments played; trills of before 1800 begin on the note above */
export function readLily(text, e) {
  const from = e.score == null ? scoresOf(text)[0] : parse(text).scores[e.score], sc = notesOf(from, { unfold: !e.norepeat, once: e.norepeat, quarter: e.bpm ? 60 / e.bpm : undefined, above: +e.year < 1800, plain: e.plain, ...(e.words ? { words: e.words, syllables: [].concat(e.words.text).map(l => l.split('+').flatMap(n => wordsOf(text, n, e.words.timed))) } : {}) });
  if (sc.said) { const { slots, words, lost } = sc.said; if (lost || (!e.words.timed && words.some(n => n !== slots))) console.log(e.id + ': ' + slots + ' notes for words, ' + words + ' syllables' + (lost ? ', ' + lost + ' lost' : '')); }
  if (!sc.meters.length) sc.meters.push({ t: 0, num: 4, den: 4 }); // (as LilyPond has it where the file says none)
  return { ...sc, end: Math.max(...sc.parts.flatMap(p => p.notes.map(x => x.t + x.d))), pickup: undefined, order: undefined };
}
/** a MusicXML file's text with the endings it leaves out, [[first bar, last bar, pass]] */
const withEndings = (xml, list) => (list || []).reduce((s, [a, b, pass]) => {
  const at = n => { const i = s.indexOf('<measure number="' + n + '"'); if (i < 0) throw new Error('endings: no bar ' + n); return i; }, mark = (side, type) => '<barline location="' + side + '"><ending type="' + type + '" number="' + pass + '"/></barline>';
  const stop = s.indexOf('</measure>', at(b)); s = s.slice(0, stop) + mark('right', 'stop') + s.slice(stop);
  const start = s.indexOf('>', at(a)) + 1; return s.slice(0, start) + mark('left', 'start') + s.slice(start);
}, xml);
export function readScore(file, e = {}) {
  if (e.tempos && !e.plain) { const sc = readScore(file, { ...e, tempos: null }); return { ...sc, tempos: e.tempos.map(([t, bpm]) => ({ t, bpm })) }; }
  if (e.mend) {
    const sc = readScore(file, { ...e, mend: null }), E = 0.02, of = (x, [t, was]) => x.n === was && Math.abs(x.t - t) < E, more = e.mend.filter(m => m[1] == null), put = e.mend.filter(m => m[1] != null);
    for (const m of put) if (!sc.parts.some(p => p.notes.some(x => of(x, m)))) throw new Error('mend: no ' + m[1] + ' at ' + m[0]);
    return { ...sc, parts: sc.parts.map((p, k) => {
      const notes = [];
      for (const x of p.notes) {
        const m = put.find(m => of(x, m)), last = m && m[2] === '~' && notes.filter(q => q.n === (m[3] ?? x.n) && q.t < x.t - E && q.t + q.d > x.t - 0.1).pop();
        if (m && m[2] === '~') { if (!last) throw new Error('mend: nothing to tie ' + m[1] + ' at ' + m[0] + ' to'); last.d = Math.max(last.d, x.t + x.d - last.t); }
        else if (!m) notes.push({ ...x }); else if (m[2] != null) notes.push({ ...x, n: m[2] });
      }
      for (const [t, , n, d, to] of more) if (to === k) { const near = notes.reduce((a, q) => Math.abs(q.t - t) < Math.abs(a.t - t) ? q : a); notes.push({ ...near, t, n, d }); }
      return { ...p, notes: notes.sort((a, b) => a.t - b.t) };
    }) };
  }
  if (isLily(e)) return readLily(lilyText(file, e), e);
  if (isKern(e)) return readKern(fs.readFileSync(file, 'utf8'), { plain: e.plain, quarter: e.bpm ? 60 / e.bpm : undefined, above: +e.year < 1800 });
  let buf = fs.readFileSync(file); if (buf[0] === 0x50 && buf[1] === 0x4B) buf = unzipFile(buf, e.member);
  return buf.toString('latin1', 0, 4) === 'MThd' ? readMidi(buf) : readPrint(withEndings(buf.toString('utf8'), e.endings), e);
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
  'Violin, model': { level: 70, send: 34 }, 'Viola, model': { level: 70, send: 34 }, 'Cello, model': { level: 72, send: 34 }, 'Bass viol, model': { level: 70, send: 34 }, 'Recorder, model': { level: 68, send: 30 }, 'Soprano, sung': { level: 70, send: 38 }, 'Contralto, sung': { level: 70, send: 38 }, 'Cantor, sung': { level: 70, send: 38 }, 'Bass choir, sung': { level: 70, send: 38 } };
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
  if (p.singers) { for (const o of patch.ops || []) if (o.type === 'VOICE') { o.choir = p.singers; o.harmony = 0; } } return patch; };
/** what a part's track is besides its notes: a sound and a strip, or the part whose instrument it plays */
const trackOf = (patches, p) => { if (p.playsInto) return { playsInto: p.playsInto }; const d = SOUNDS[p.sound] || { level: 70, send: 28 };
  return { level: p.level ?? d.level, pan: p.pan ?? 0, sends: [p.send ?? d.send], patch: patchOf(patches, p) }; };

// The same mix is applied on first import and on a local --sounds refresh.
// A level ride is [pattern, first step, exclusive end, 0..127 fader].
/**
 * @typedef {{dst: string, on: number, play: string, vals: number[]}} MixLane
 * @typedef {{level: number, wordsFrom?: number, vowel?: string, patterns: {len: number, lanes?: MixLane[]}[]}} MixTrack
 * @param {MixTrack} track
 * @param {{name: string, wordsFrom?: number, vowel?: string, levelRides?: [number, number, number, number][]}} part
 */
function applyPartMix(track, part) {
  if (part.wordsFrom != null) track.wordsFrom = part.wordsFrom;
  if (part.vowel) track.vowel = part.vowel;
  if (!part.levelRides) return;
  for (const pattern of track.patterns) pattern.lanes = (pattern.lanes || []).filter(l => l.dst !== 'LEVEL');
  for (const [i, start, end, value] of part.levelRides) {
    const pattern = track.patterns[i];
    if (!pattern || start < 0 || start >= end || end > pattern.len) throw Error(part.name + ': invalid level ride');
    const lanes = pattern.lanes ??= [];
    let lane = lanes.find(l => l.dst === 'LEVEL');
    if (!lane) {
      lane = { dst: 'LEVEL', on: 1, play: 'LOOP', vals: Array(pattern.len).fill(Math.round(track.level * 127 / 100)) };
      lanes.push(lane);
    }
    lane.vals.fill(value, start, end);
  }
}

const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const keyOf = s => { const m = /^([A-G])( flat| sharp)? (major|minor|harmonic minor|dorian|phrygian|lydian|mixolydian|aeolian)$/i.exec(s || ''); if (!m) throw new Error('key: ' + s);
  return { key: (KEYS.indexOf(m[1].toUpperCase()) + (/flat/i.test(m[2] || '') ? 11 : /sharp/i.test(m[2] || '') ? 1 : 0)) % 12, scale: m[3].toUpperCase().replace('HARMONIC MINOR', 'HARMONIC MIN') }; };
const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;

/** one of the two lines that are written on one staff, each for singers of its own: where only one note sounds, both sing it */
const lineOf = (notes, line) => notes.filter(x => {
  const beside = notes.filter(y => y !== x && !y.grace && Math.min(x.t + x.d, y.t + y.d) - Math.max(x.t, y.t) > 0.1);
  // two voices on one key: a note of each line, or of the upper one where it strikes the key that the lower one holds
  return !beside.length || (line === 'top' ? beside.every(y => y.n <= x.n) : beside.some(y => y.n > x.n || (y.n === x.n && y.t > x.t - 0.004)));
});

/** the entry's tracks: which source notes each plays. A note doubled in one track (two voices on one key) is one note */
function trackNotes(sc, e) {
  let doubled = 0; const used = new Set();
  const list = (e.parts || []).map(p => {
    const notes = [].concat(p.from).flatMap(f => {
      const m = /^([^<>=]+)(<|>=)?(\d+)?$/.exec(f), src = sc.parts.find(q => q.id === m[1]); if (!src) throw new Error(e.id + ': no part ' + f);
      used.add(m[1]); return m[2] ? src.notes.filter(x => m[2] === '<' ? x.n < +m[3] : x.n >= +m[3]) : src.notes;
    }).map(x => ({ ...x, n: p.pitch ?? x.n + (p.shift || 0) })).sort((a, b) => a.t - b.t || a.n - b.n || b.d - a.d);
    const out = [], last = new Map(), line = p.line ? lineOf(notes, p.line) : notes;
    if (p.line === 'top') for (const x of notes) if (x.w && !line.includes(x)) { const over = line.find(y => Math.abs(y.t - x.t) < 0.004); if (over) over.w ||= x.w; } // (sung by a voice that is under another here)
    for (const x of line) {
      const h = last.get(x.n);
      if (h && Math.abs(h.t - x.t) < 0.004) { h.d = Math.max(h.d, x.d); h.v = Math.max(h.v, x.v); if (x.w) h.w = x.w; if (x.fi && !h.fi) h.fi = x.fi; ++doubled; continue; }
      if (h && h.t + h.d > x.t) h.d = x.t - h.t; // struck again while it sounds: the first one ends there
      const y = { ...x }; if (p.line === 'under') delete y.w; out.push(y); last.set(x.n, y);
    }
    return out;
  });
  const left = sc.parts.filter(p => !used.has(p.id) && !(e.leave || []).includes(p.id)); if (left.length) throw new Error(e.id + ': parts not used: ' + left.map(p => p.id + ' ' + p.name).join(', '));
  return { list, doubled };
}

/** velocities as written: a file with none is at one level, and what players do with that is the score player's (docs/SCORE-PLAYER.md).
 *  A page with no marks keeps what its signs ask for, an accent or a grace note, about the same level */
function written(list, sc, e) {
  const flat = isFlat(list.flat(), sc), own = x => sc.printed ? x.v + 78 - Marks.FIRST : 78;
  return list.map((notes, i) => { const low = (e.parts[i].role || '') === 'under' ? -9 : 0; return notes.map(x => Math.max(1, Math.min(127, Math.round(flat ? own(x) + low : x.v + low / 2)))); });
}
const isFlat = (notes, sc) => !sc.expressive && new Set(notes.map(x => x.v)).size < 5;
/** what the score player goes by. None for a file that is a performance: its player has shaped it already */
function playOf(e, sc, list, pad) {
  if (!(sc.printed || sc.marked || isFlat(list.flat(), sc))) return null;
  const from = p => [].concat(p.from).map(f => sc.parts.find(q => q.id === /^[^<>=]+/.exec(f)[0]) || {});
  const parts = list.map((notes, i) => ({ notes, solo: from(e.parts[i]).flatMap(q => q.solo || []), swell: from(e.parts[i])[0].swell }));
  return { ...Marks.play(parts, sc, t => r2(t * STEP + pad)), amount: e.play ?? 50 };
}

/** the source as one list, so that a built song can be compared with it, and a number for it that says any change */
const eventsOf = list => list.map(notes => notes.map(x => [Math.round(r2(x.at) * 100), x.n, Math.round(r3(x.l) * 100)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
const digest = x => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
export const hashOf = events => digest(events.map(t => t.map(x => x.slice(0, 2))));
/** ... and one that says a change of a length, a loudness or a join */
export const strokesOf = song => digest(song.tracks.map(t => t.patterns.map(p => p.notes.map(x => [Math.round(x.l * 100), x.v, x.j || 0]))));
/** a song's notes as heard, track by track: [onset, pitch, length], the first and last in hundredths of a step */
export function heard(song) {
  const at = []; let c = 0; for (const s of song.sections) for (let k = 0; k < (s.repeat || 1); ++k) { at.push([c, song.scenes.find(q => q.id === s.scene), s.bars * 16]); c += s.bars * 16; }
  return song.tracks.map((t, i) => at.flatMap(([from, sc, long]) => { const p = t.patterns[sc.pats[i]]; if (!p || sc.pats[i] < 0) return []; if (p.len !== long) throw new Error(t.name + ' ' + p.name + ': ' + p.len + ' steps in a section of ' + long);
    return p.notes.map(x => [Math.round((from + x.s) * 100 + (x.o || 0)), x.n, Math.round(x.l * 100)]); }).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
}
// how long a score is as it is printed (its players' own breaths come on top: M.breathsOf)
export function secondsOf(M, song) { const map = M.tempoMap({ ...song, play: undefined }), steps = song.sections.reduce((a, s) => a + s.bars * (s.repeat || 1), 0) * 16; return map ? map.secs : steps * 15 / song.bpm; }

// The same reader as prog.find. A padded upbeat ends on the grid already.
const padding = (up, bpm) => up > 0.01 && Number.isInteger(r3(up * STEP)) && up * 60 / bpm <= 3 ? Math.round(up * STEP) : 0;
function readChords(song, pickup) {
  const Q = globalThis.window.S88Piece, line = Q.findChords(song, pickup);
  if (!line.length || song.tracks.some(t => t.follow !== 'OFF')) throw new Error(song.name + ': expected written notes, independent of the chords');
  Object.assign(song, Q.withChords(song, line));
}

// Verblab's Hall. Keep the score's size, pre-delay, damping and width.
function scoreRoom([size, pre, damping, width] = [34, 8, 50, 75]) {
  const decay = 100 * Math.log(5.35 * (1 + .05 * size)) / Math.log(200);
  return [
    +decay.toFixed(6), 10 + .7 * size, pre, 100, 18.181818, damping, 30, 0, 71.428571, 0, 64, 42,
    47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100,
    0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42,
    42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47,
    100, 88.37209, 16, width, 0, 0
  ];
}

/** an entry and its score as the data song.put takes, with what the round trip compares */
export function toSong(e, source, patches) {
  const marks = (MARKED[e.id] || {}).marks, sc = layOut(marks && marks.length ? played(source, marks) : source, e), { list, doubled } = trackNotes(sc, e), vel = written(list, sc, e), first = sc.bars[0];
  if (sc.bars.length > 1 && first.full && first.len > first.full + 1e-6) throw new Error(e.id + ': the first bar is too long');
  const up = sc.bars.length > 1 && first.full ? first.full - first.len : 0, factor = e.steady || !sc.tempos.length ? 0 : e.bpm / sc.tempos[0].bpm;
  // an upbeat starts part way into a bar, so the bar lines fall where the machine's do; a long wait for it is left out
  const pad = padding(up, e.bpm);
  const last = Math.max(...list.flat().map(x => (x.t + x.d) * STEP)) + pad, total = Math.ceil((last + 2) / 16) * 16;
  const jumps = new Set(); sc.bars.forEach((b, i) => { if (i && +b.label !== +sc.bars[i - 1].label + 1) jumps.add(i); });
  const at = cuts(sc.bars, pad, total, jumps), { key, scale } = keyOf(e.key);
  const label = (a, b) => { const inside = sc.bars.filter(q => pad + (q.t + q.len) * STEP > a + 0.01 && pad + q.t * STEP < b - 0.01); const x = inside[0], y = inside[inside.length - 1]; return x ? (x === y ? x.label : x.label + '-' + y.label) : 'END'; };
  const src = list.map(notes => notes.map(x => ({ at: x.t * STEP + pad, n: x.n, l: x.d * STEP, ...(x.fi ? { fi: x.fi } : {}), ...(x.w && e.beginner ? { w: x.w } : {}) })));
  const tracks = e.parts.map((p, i) => {
    return { name: p.name.slice(0, 24), mode: 'POLY', color: COLOR[i % 8], follow: 'OFF', ...trackOf(patches, p), patterns: [] };
  });
  const sounds = tracks.map(t => (t.playsInto ? tracks.find(q => q.name === t.playsInto) || {} : t).patch);
  const joins = list.map((notes, i) => Marks.asked(notes, sounds[i]));
  const scenes = [], sections = [], seen = new Map();
  for (let w = 0; w + 1 < at.length; ++w) {
    const a = at[w], b = at[w + 1], name = label(a, b);
    const pats = src.map((notes, i) => {
      const mine = []; notes.forEach((x, k) => { const q = r2(x.at); if (q < a || q >= b) return; const s = Math.min(b - a - 1, Math.max(0, Math.ceil(q - a - 0.5))), o = r2((q - a - s) * 100), l = Math.max(0.01, r3(x.l)); mine.push({ s, n: x.n, l, v: vel[i][k], ...(o ? { o } : {}), ...(joins[i][k] ? { j: joins[i][k] } : {}), ...(x.fi ? { fi: x.fi } : {}), ...(x.w ? { w: x.w } : {}) }); });
      if (!mine.length) return -1;
      const id = JSON.stringify([b - a, mine]), had = tracks[i].patterns.findIndex(p => p.id === id); if (had >= 0) return had;
      tracks[i].patterns.push({ id, name, len: b - a, notes: mine }); return tracks[i].patterns.length - 1;
    });
    const k = pats.join() + '/' + (b - a); if (!seen.has(k)) { seen.set(k, 's' + (scenes.length + 1)); scenes.push({ id: seen.get(k), name: ('BARS ' + name).slice(0, 16), color: COLOR[scenes.length % 8], pats }); }
    sections.push({ scene: seen.get(k), bars: (b - a) / 16 });
  }
  for (const t of tracks) { if (t.patterns.length > 64) throw new Error(e.id + ': ' + t.patterns.length + ' patterns'); for (const p of t.patterns) delete p.id; }
  tracks.forEach(/** @param {MixTrack} t @param {number} i */ (t, i) => applyPartMix(t, e.parts[i]));
  const tempo = []; if (factor) for (const x of sc.tempos) { const p = { bar: r3((x.t * STEP + pad) / 16), bpm: r2(Math.max(1, Math.min(1000, x.bpm * factor))), to: 'HOLD' }; if (tempo.length && Math.abs(tempo[tempo.length - 1].bar - p.bar) < 0.01) tempo.pop(); if (!tempo.length || tempo[tempo.length - 1].bpm !== p.bpm) tempo.push(p); }
  const play = playOf(e, sc, list, pad);
  const data = { name: e.name, bpm: e.bpm, key, scale, id: 'score-' + e.id, meter: sc.meters.length ? { num: sc.meters[0].num, den: sc.meters[0].den } : undefined,
    ...(tempo.length > 1 ? { tempo } : {}), ...(play ? { play } : {}), buses: [{ name: 'Verblab', color: 'TEAL', level: 62, inserts: [{ type: 'VERBLAB', mix: 100, p: scoreRoom(e.room), sync: 0 }] }],
    tracks, scenes, sections };
  readChords(data, up && !pad ? Math.round(first.len * STEP) : 0);
  if (tempo.length > 256) throw new Error(e.id + ': ' + tempo.length + ' tempo changes');
  return { data, events: eventsOf(src), doubled, bars: sc.bars.length, pad };
}

// ===================================================================== the command line
const extOf = e => /\.zip$/.test(e.file) ? '.zip' : /\.i?ly$/.test(e.file) ? '.ly' : /\.krn$/.test(e.file) ? '.krn' : /\.mxl$/.test(e.file) ? '.mxl' : /\.(musicxml|xml)$/.test(e.file) ? '.xml' : '.mid';
/** an entry's source file: fetched from its edition, or a setting of our own, which is in the repository */
const sourceOf = /** @param {{id: string, file: string, licence: string}} e */ e => /^MIT /.test(e.licence) ? path.join(ROOT, 'tools/scores/settings', e.id + '.ly') : path.join(SRC, e.id + extOf(e));
const clock = s => Math.floor(Math.round(s) / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');
const eventsNow = (M, song, made) => ({ notes: made.events.reduce((a, t) => a + t.length, 0), doubled: made.doubled, bars: made.bars, steps: song.sections.reduce((a, s) => a + s.bars, 0) * 16,
  seconds: Math.round(secondsOf(M, song) * 10) / 10, onsets: hashOf(made.events), strokes: strokesOf(song) });
const spaced = v => Array.isArray(v) ? '[' + v.map(spaced).join(', ') + ']' : v && typeof v === 'object' ? '{' + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ': ' + spaced(x)).join(', ') + '}' : JSON.stringify(v);
const writeList = all => fs.writeFileSync(LIST, '[\n' + all.map(e => '  ' + spaced(e)).join(',\n') + '\n]\n');
/** what an edition's licence asks for: where it is, and that this script, made from it, is under the same */
const deedOf = e => { const m = /^CC (BY(?:-SA)?) (\d\.\d)/.exec(e.licence); return m && 'https://creativecommons.org/licenses/' + m[1].toLowerCase() + '/' + m[2] + '/'; };
const shareAlike = e => deedOf(e) ? ['# ' + deedOf(e) + ' Its notes are written here as steps' + (/-SA/.test(e.licence) ? ', under the same licence.' : '.')] : [];
/** @param {{title: string, originalTitle?: string, subtitle?: string}} e */
const scoreTitle = e => e.originalTitle ? e.title + ' (' + e.originalTitle + ')' + (e.subtitle ? ', ' + e.subtitle : '') : e.title;
/** @param {{vocalCredit?: string}} e */
const vocalCredit = e => e.vocalCredit ? ' ' + e.vocalCredit : '';
/** Replace just the score list, retaining later sections of ui/CREDITS.txt. */
function writeCredits(all) {
  const f = path.join(ROOT, 'ui/CREDITS.txt'), was = fs.readFileSync(f, 'utf8'), from = 'The editions that ask for a credit:\n', a = was.indexOf(from); if (a < 0) throw new Error('ui/CREDITS.txt has no list of the scores');
  const end = was.indexOf('\n\n', a);
  const tail = end < 0 ? '' : was.slice(end + 1);
  const other = was.slice(a, end < 0 ? undefined : end).split('\n').filter((l, i, all) => /^- .*\), in "/.test(l) || /^ {2}https:/.test(l) && /^- .*\), in "/.test(all[i - 1] || '')).map(l => l + '\n').join(''); // (what a start's song takes from an edition, written there by hand)
  fs.writeFileSync(f, was.slice(0, a) + from + other + all.filter(e => e.events && deedOf(e)).map(e => '- ' + scoreTitle(e) + ' (' + e.composer + '). ' + e.encoder + '. ' + e.licence + '.' + vocalCredit(e) + '\n  ' + e.source + '\n').join('') + tail);
}
/** the list a page reads. (Those transcribed by hand from a printed edition, not imported, keep their places at the end) */
function writeIndex(all) {
  const search = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/scores/repertoire-search.json'), 'utf8'));
  const kept = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')).filter(e => e.edition);
  const entries = [...all.filter(e => e.events).map(e => ({ id: e.id, title: scoreTitle(e), composer: e.composer, year: e.year, family: e.family, key: e.key, meter: e.meter, bpm: e.bpm, bars: e.events.bars, tracks: e.parts.length, length: clock(e.events.seconds), about: e.about, licence: e.licence, credit: e.encoder.replace(/, Mutopia-.*/, '') + (e.vocalCredit ? '. ' + e.vocalCredit : ''), source: e.source, ...(e.beginner ? { beginner: e.beginner } : {}), ...(e.set ? { set: e.set } : {}), ...(e.no ? { no: e.no } : {}) })), ...kept].map(entry => {
    if (!entry.licence || !entry.source) throw Error('Missing score credits for ' + entry.id);
    const terms = search[entry.id];
    if (!terms) throw Error('Missing search terms for ' + entry.id);
    // Keep the catalogue and its credits intact even for works excluded from discovery.
    const composer = (entry.composer || '').trim();
    const hidden = entry.living || !composer || /^(?:unknown|anonymous|anon)\b/i.test(composer);
    delete entry.hidden;
    return { ...entry, instruments: terms.instruments, level: terms.level, tags: terms.tags, ...(hidden ? { hidden: true } : {}) };
  });
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(entries, null, 1) + '\n');
}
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
  if (argv.includes('--index')) return writeIndex(all);
  if (argv.includes('--metadata')) {
    for (const e of todo) {
      const f = path.join(OUT, e.id + '.spl'), was = fs.readFileSync(f, 'utf8');
      const src = was.replace(/^# .*/, '# ' + scoreTitle(e))
        .replace(/^# .*?(?=: [\d.]+ BPM, )/m, '# ' + e.name)
        .replace(/^(  name: )"[^"]*"(?=, bpm: )/m, '$1' + JSON.stringify(e.name))
        .replace(/^# Licence: .*/m, '# Licence: ' + e.licence + '. Encoded by ' + e.encoder + '.' + vocalCredit(e));
      if (was !== src) fs.writeFileSync(f, src);
    }
    writeIndex(all);
    writeCredits(all);
    return;
  }
  if (argv.includes('--fetch')) {
    const wanted = todo.flatMap(e => [[e.id, sourceOf(e), e.file], ...(e.with || []).map(n => [e.id, path.join(SRC, e.id, n), new URL(n, e.file).href])]);
    for (const [id, f, url] of wanted) { if (fs.existsSync(f)) continue; fs.mkdirSync(path.dirname(f), { recursive: true });
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; score-fetch/1.0)' } }); if (!r.ok) { console.log(id, r.status); continue; }
      fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); console.log('fetched', id); await new Promise(d => setTimeout(d, 1000)); }
    return;
  }
  if (argv.some(a => a.startsWith('--') && !['--sounds', '--marks', '--notes', '--chords'].includes(a))) { console.log('see the head of this file'); process.exit(2); }
  if (argv.includes('--marks')) {
    const { align } = await import('./lily_dynamics.mjs'), dir = ids[0], out = {}; if (!dir) throw new Error('--marks wants the folder of .ly files');
    const agree = (e, texts) => { const { fit, marks } = align(texts, readScore(sourceOf(e), { ...e, plain: true }), e); out[e.id] = { fit: Math.round(fit * 1000) / 1000, marks: marks || [] }; console.log(e.id.padEnd(30), fit.toFixed(3), marks ? marks.length + ' marks' : 'does not agree'); };
    if (dir === '.') for (const e of all) if (isKern(e) && (ids.length < 2 || ids.includes(e.id))) out[e.id] = { fit: 1, marks: readKern(fs.readFileSync(path.join(SRC, e.id + '.krn'), 'utf8'), { plain: true }).marks.map(([t, x, p]) => [r3(t), x, p]) };
    if (dir === '.') for (const e of all) if (isLily(e) && (ids.length < 2 || ids.includes(e.id))) agree(e, [lilyText(sourceOf(e), e)]);
    for (const e of all) {
      if (dir === '.') break;
      const one = path.join(dir, e.id + '.ly'), box = path.join(dir, e.id), files = fs.existsSync(one) ? [one] : fs.existsSync(box) ? fs.readdirSync(box, { recursive: true }).map(String).filter(f => /ly[a-z]?$/.test(f)).map(f => path.join(box, f)).filter(f => fs.statSync(f).isFile()) : []; if (!files.length) continue;
      const read = n => { const f = files.find(x => path.basename(x) === n); return f ? fs.readFileSync(f, 'utf8') : null; };
      agree(e, files.filter(f => f.endsWith('.ly')).map(f => whole(fs.readFileSync(f, 'utf8'), read)));
    }
    const was = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/repertoire-dynamics.json'), 'utf8')); Object.assign(was.pieces, out);
    fs.writeFileSync(path.join(ROOT, 'tools/repertoire-dynamics.json'), '{\n "about": ' + JSON.stringify(was.about) + ',\n "pieces": {\n' + Object.entries(was.pieces).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n }\n}\n'); return;
  }
  const H = createRequire(import.meta.url)('../tests/headless.js').boot(); await H.ready;
  const { S88SongSpl: Spl, S88: M } = globalThis.window, patches = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/presets/patches.json'), 'utf8')); let bad = 0;
  if (argv.includes('--chords')) {
    const { S88App: A, S88C: C, S88Spl: Run, S88Doc: Doc } = globalThis.window;
    const load = async text => {
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1); Doc.begin();
      try { const r = await Run.run(text, A.splHost); if (!r.ok) throw new Error(r.error); }
      finally { Doc.end(); }
      return M.song;
    };
    for (const entry of JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8'))) {
      const { id, edition } = entry;
      if (ids.length && !ids.includes(id)) continue;
      const e = edition ? entry : all.find(x => x.id === id), f = path.join(OUT, id + '.spl'), was = fs.readFileSync(f, 'utf8');
      const at = was.search(/^# .*: \d[\d.]* BPM, /m), song = structuredClone(await load(was));
      if (at < 0) throw new Error(id + ': no header');
      const [num, den] = e.meter.split('/').map(Number);
      song.meter ??= { num, den };
      if (!edition) Object.assign(song, keyOf(e.key));
      const pickup = edition ? EDITIONS[id].pickup : e.pickup && !padding(num * 4 / den - e.pickup, e.bpm) ? e.pickup : 0;
      readChords(song, (pickup || 0) * STEP);
      const text = was.slice(0, at) + Spl.write(song, edition ? {} : { about: e.about });
      const back = await load(text);
      if (JSON.stringify(back.tracks) !== JSON.stringify(song.tracks) || JSON.stringify(back.sections) !== JSON.stringify(song.sections)
        || JSON.stringify(back.progs) !== JSON.stringify(song.progs)) throw new Error(id + ': changed in the round trip');
      fs.writeFileSync(f, text);
    }
    writeIndex(all);
    process.exit(0);
  }
  if (argv.includes('--sounds')) { // the notes stay as they are written: each part gets its sound and level from the list
    const { S88App: A, S88C: C, S88Spl: Run, S88Doc: Doc } = globalThis.window;
    for (const { id, about, edition } of JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8'))) {
      if (ids.length && !ids.includes(id)) continue; const f = path.join(OUT, id + '.spl'), was = fs.readFileSync(f, 'utf8'), at = was.search(/^# .*: \d[\d.]* BPM, /m), parts = edition ? [EDITIONS[id]] : all.find(e => e.id === id).parts;
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1); Doc.begin(); let r; try { r = await Run.run(was, A.splHost); } finally { Doc.end(); }
      if (!r.ok || at < 0 || M.song.tracks.length !== parts.length) { ++bad; console.log('FAIL', id, r.error || 'not as the list has it'); continue; }
      const song = JSON.parse(JSON.stringify(M.song)), notes = hashOf(heard(song)); song.tracks.forEach((t, i) => {
        const p = parts[i], into = p.playsInto ? parts.findIndex(x => x.name === p.playsInto) : -1; if (p.playsInto && into < 0) throw new Error(id + ': no part ' + p.playsInto);
        if (into >= 0) { t.playsInto = into; t.patch = patchOf(patches, parts[into]); delete t.sound; delete t.width; t.level = 80; t.pan = 0; t.sends = [0]; return; }
        const d = trackOf(patches, p); delete t.playsInto; t.patch = d.patch; if (t.sound) t.sound = p.sound; t.level = d.level; applyPartMix(t, p); if (p.pan != null) t.pan = p.pan; });
      if (hashOf(heard(song)) !== notes) throw new Error(id + ': the notes changed'); fs.writeFileSync(f, was.slice(0, at) + Spl.write(song, edition ? {} : { about }));
    }
    process.exit(bad ? 1 : 0);
  }
  if (argv.includes('--notes')) { // the sounds, the sends and the mix stay as they are: the notes, the tempo and the marks are read again
    const { S88App: A, S88C: C, S88Spl: Run, S88Doc: Doc } = globalThis.window;
    for (const e of todo) try { const source = sourceOf(e); if (!fs.existsSync(source)) continue; const f = path.join(OUT, e.id + '.spl'), was = fs.readFileSync(f, 'utf8'), at = was.search(/^# .*: \d[\d.]* BPM, /m);
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1); Doc.begin(); let r; try { r = await Run.run(was, A.splHost); } finally { Doc.end(); }
      if (!r.ok || at < 0) { ++bad; console.log('FAIL', e.id, r.error); continue; }
      const song = JSON.parse(JSON.stringify(M.song)), notes = JSON.stringify(heard(song)), out = toSong(e, readScore(source, e), patches), made = Spl.build(out.data);
      for (const k of ['sections', 'scenes', 'progs', 'prog', 'key', 'scale', 'tempo', 'play']) if (made[k] != null) song[k] = made[k]; else delete song[k]; song.tracks.forEach((t, i) => { t.patterns = made.tracks[i].patterns; });
      e.events = eventsNow(M, song, out);
      const v = made.tracks.flatMap(t => t.patterns.flatMap(p => p.notes.map(x => x.v))).sort((a, b) => a - b);
      const head = was.slice(0, at).split('\n').filter(l => !/^# (Dynamics|The edition prints)/.test(l)); if (MARKED[e.id]) head.splice(head.lastIndexOf('#'), 0, said(e.id));
      fs.writeFileSync(f, head.join('\n') + Spl.write(song, { about: e.about })); console.log(e.id.padEnd(30), 'velocities', v[0] + '-' + v[v.length - 1], 'middle', v[v.length >> 1], JSON.stringify(heard(song)) === notes ? '' : 'its notes changed'); } catch (x) { ++bad; console.log('FAIL', e.id, x.message); }
    writeList(all); writeIndex(all);
    process.exit(bad ? 1 : 0);
  }
  for (const e of todo) try {
    const source = readScore(sourceOf(e), e), made = toSong(e, source, patches), song = Spl.build(made.data), got = heard(song);
    made.events.forEach((want, i) => { if (want.length !== got[i].length) throw new Error(got[i].length + ' notes for ' + want.length);
      want.forEach((x, k) => { const y = got[i][k]; if (x[0] !== y[0] || x[1] !== y[1] || Math.abs(x[2] - y[2]) > 1) throw new Error('track ' + i + ', note ' + k + ': ' + y + ' for ' + x); }); });
    if (!MARKED[e.id] && !source.expressive && new Set(source.parts.flatMap(p => p.notes.map(x => x.v))).size < 5) throw new Error('its source has no loudness: read the marks from the printed score with --marks first');
    const secs = secondsOf(M, song), about = e.about;
    const head = ['# ' + scoreTitle(e), '# ' + e.composer + ' (' + e.dates + '), ' + e.year, '# Score: ' + e.source, '# Licence: ' + e.licence + '. Encoded by ' + e.encoder + '.' + vocalCredit(e), ...shareAlike(e), ...(e.note ? ['# ' + e.note] : []), ...(MARKED[e.id] ? [said(e.id)] : []), '#'];
    const text = head.join('\n') + '\n' + Spl.write(song, { about }); fs.writeFileSync(path.join(OUT, e.id + '.spl'), text);
    e.events = eventsNow(M, song, made);
    console.log(e.id.padEnd(30), String(e.events.notes).padStart(5), 'notes', String(made.bars).padStart(4), 'bars', String(song.sections.length).padStart(3), 'sections', String(song.scenes.length).padStart(3), 'scenes', clock(secs), Math.round(text.length / 1024) + ' KB', made.doubled ? made.doubled + ' doubled' : '');
  } catch (x) { ++bad; console.log('FAIL', e.id, x.message); }
  writeList(all); writeIndex(all); writeCredits(all);
  process.exit(bad ? 1 : 0);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
