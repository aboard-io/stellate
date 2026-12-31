// Verifies Hanon 1–60 MIDI files, piano-books catalog, and share-alike score credits.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
/** @param {string} f */
const read = f => fs.readFileSync(new URL(f, root));
/** @param {string} f */
const readText = f => fs.readFileSync(new URL(f, root), 'utf8');

/** @typedef {{ t: number; d: number; n: number }} MidiNote */
/** @typedef {{ parts: { notes: MidiNote[] }[]; meters: { t: number; num: number; den: number }[]; keys: { t: number; fifths: number }[]; tempos: unknown[] }} ParsedMidi */
/** @typedef {{ S88MidiFile?: { read(bytes: Uint8Array): ParsedMidi } }} MidiVmCtx */
/** @typedef {{ ready: Promise<void> }} HeadlessHandle */

// 1. Verify all 60 Hanon MIDI files parse cleanly with 2 hands.
/** @type {MidiVmCtx & { window?: MidiVmCtx; globalThis?: MidiVmCtx }} */
const midiCtx = {};
midiCtx.window = midiCtx;
midiCtx.globalThis = midiCtx;
// Locate MIDI parser under ui/
const midiFiles = fs.readdirSync(new URL('ui/os/core/', root)).filter(f => /midi/i.test(f));
for (const f of ['ui/os/core/midifile.js', 'ui/os/core/midi-file.js', ...midiFiles.map(x => 'ui/os/core/' + x)]) {
  if (fs.existsSync(new URL(f, root))) {
    vm.runInNewContext(readText(f), midiCtx, { filename: f });
    if (midiCtx.S88MidiFile) break;
  }
}
/** @param {Buffer} buf @returns {ParsedMidi} */
const parseMidi = buf => {
  if (midiCtx.S88MidiFile) return midiCtx.S88MidiFile.read(new Uint8Array(buf));
  // Fallback minimal SMF parser for environments where S88MidiFile lives elsewhere.
  assert.equal(buf.subarray(0, 4).toString('ascii'), 'MThd');
  const tracks = buf.readUInt16BE(10), ppq = buf.readUInt16BE(12);
  let pos = 14;
  /** @type {{ notes: MidiNote[] }[]} */
  const parts = [];
  /** @type {{ t: number; num: number; den: number }[]} */
  const meters = [];
  /** @type {{ t: number; fifths: number }[]} */
  const keys = [];
  /** @param {Buffer} d @param {{ p: number }} o */
  const rv = (d, o) => { let v = 0, c = 0; do { c = d[o.p++] ?? 0; v = (v << 7) | (c & 0x7f); } while (c & 0x80); return v; };
  for (let i = 0; i < tracks; i++) {
    assert.equal(buf.subarray(pos, pos + 4).toString('ascii'), 'MTrk');
    const len = buf.readUInt32BE(pos + 4);
    const d = buf.subarray(pos + 8, pos + 8 + len);
    pos += 8 + len;
    /** @type {Map<number, number>} */
    const open = new Map();
    /** @type {MidiNote[]} */
    const notes = [];
    const o = { p: 0 };
    let t = 0, st = 0;
    while (o.p < d.length) {
      t += rv(d, o);
      let s = d[o.p] ?? 0; if (s & 0x80) { st = s; o.p++; } else s = st;
      if (s === 0xff) {
        const mt = d[o.p++] ?? 0, ml = rv(d, o), md = d.subarray(o.p, o.p + ml); o.p += ml;
        if (mt === 0x58) meters.push({ t: t / ppq, num: md[0] ?? 0, den: 1 << (md[1] ?? 0) });
        if (mt === 0x59) keys.push({ t: t / ppq, fifths: md.readInt8(0) });
      } else if (s === 0xf0 || s === 0xf7) o.p += rv(d, o);
      else {
        const hi = s & 0xf0, d1 = d[o.p++] ?? 0, d2 = (hi === 0xc0 || hi === 0xd0) ? 0 : (d[o.p++] ?? 0);
        if (hi === 0x90 && d2 > 0) open.set(d1, t / ppq);
        else if (hi === 0x80 || (hi === 0x90 && d2 === 0)) {
          const st0 = open.get(d1);
          if (st0 != null) { notes.push({ t: st0, d: t / ppq - st0, n: d1 }); open.delete(d1); }
        }
      }
    }
    if (notes.length) parts.push({ notes });
  }
  return { parts, meters, keys, tempos: [] };
};

for (let i = 1; i <= 60; i++) {
  const file = `ui/notebook/midi/Hanon-${String(i).padStart(2, '0')}.mid`;
  const m = parseMidi(read(file));
  assert.equal(m.parts.length, 2, `${file}: expected 2 piano hands`);
  const rh = m.parts[0], lh = m.parts[1];
  assert.ok(rh && lh && rh.notes.length > 0 && lh.notes.length > 0, `${file}: empty hand`);
  if (i <= 20) {
    assert.equal(m.meters[0]?.num, 2, `${file}: Part I must be 2/4`);
    assert.equal(m.meters[0]?.den, 4, `${file}: Part I must be 2/4`);
    assert.equal(m.keys[0]?.fifths, 0, `${file}: Part I must be C major`);
    assert.equal(rh.notes.length, 233, `${file}: expected 14*8 + 15*8 + 1 = 233 notes in RH`);
    assert.equal(lh.notes.length, 233, `${file}: expected 233 notes in LH`);
    for (let k = 0; k < 233; k++) {
      /** @type {MidiNote | undefined} */
      const rn = rh.notes[k];
      /** @type {MidiNote | undefined} */
      const ln = lh.notes[k];
      assert.ok(rn && ln);
      assert.equal(ln.n, rn.n - 12, `${file} note ${k}: hands must be an octave apart`);
      assert.ok(Math.abs(rn.t - ln.t) < 1e-6, `${file} note ${k}: hands aligned`);
    }
    const last = rh.notes[232];
    const lastL = lh.notes[232];
    assert.ok(last && lastL);
    assert.equal(last.n, 48, `${file}: must resolve on C3`);
    assert.equal(lastL.n, 36, `${file}: LH must resolve on C2`);
    assert.equal(Math.round(last.d * 4), 8, `${file}: final note fills closing 2/4 bar`);
  }
}
console.log('ok   all 60 Hanon MIDI files parse cleanly (Part I verified for 2/4 C major, 233 notes/hand, octave doubling)');

// 2. Verify ui/piano-books.js catalog covers 1..60 with Parts I/II/III.
/** @type {{ window: { S88PianoBooks?: { hanon: [string, string, string][] } } }} */
const pbCtx = { window: {} };
vm.runInNewContext(readText('ui/piano-books.js'), pbCtx, { filename: 'ui/piano-books.js' });
assert.ok(pbCtx.window.S88PianoBooks);
const { hanon } = pbCtx.window.S88PianoBooks;
assert.equal(hanon.length, 60);
assert.equal(hanon[0]?.[0], 'Hanon-01');
assert.match(hanon[0]?.[2] ?? '', /Part I$/);
assert.match(hanon[19]?.[2] ?? '', /Part I$/);
assert.match(hanon[20]?.[2] ?? '', /Part II$/);
assert.match(hanon[42]?.[2] ?? '', /Part II$/);
assert.match(hanon[43]?.[2] ?? '', /Part III$/);
assert.match(hanon[59]?.[2] ?? '', /Part III$/);
console.log('ok   ui/piano-books.js lists Hanon 1..60 across Parts I, II and III');

// 3. Verify "Air, with bricks" credits in bricks.json, CREDITS.txt, and docs/SCORE-CREDITS.md.
const bricks = JSON.parse(readText('ui/table/bands/bricks.json'));
const mutopiaUrl = 'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=242';
assert.ok(bricks.note && bricks.note.includes('Mutopia-2008/10/28-242') && bricks.note.includes(mutopiaUrl) && bricks.note.includes('CC BY-SA 4.0'), 'bricks.json missing full credit note');
const creditsTxt = readText('ui/CREDITS.txt');
assert.ok(creditsTxt.includes('Mutopia-2008/10/28-242') && creditsTxt.includes(mutopiaUrl), 'CREDITS.txt missing bricks Mutopia URL');
const scoreCredits = readText('docs/SCORE-CREDITS.md');
assert.ok(scoreCredits.includes('Air, with bricks') && scoreCredits.includes(mutopiaUrl) && scoreCredits.includes('CC BY-SA 4.0 (Mutopia Project)'), 'SCORE-CREDITS.md missing bricks entry');
console.log('ok   Air, with bricks credit and Mutopia URL present in bricks.json, CREDITS.txt and SCORE-CREDITS.md');

// 4. Verify S88Scores.creditForBuiltIn(entry) populates runtime song.note for CC BY / CC BY-SA scores.
/** @type {HeadlessHandle} */
const H = Object(createRequire(import.meta.url)('./headless.js')).boot();
await H.ready;
/** @typedef {{ title?: string; composer?: string; source?: string; licence?: string; note?: string }} CreditEntry */
/** @typedef {{ creditForBuiltIn(e: CreditEntry | null | undefined): string }} ScoresCreditApi */
/** @type {ScoresCreditApi | undefined} */
const Scores = Reflect.get(globalThis.window, 'S88Scores');
/** @type {{ scores: ScoresCreditApi }} */
const App = Object(Reflect.get(globalThis.window, 'S88App'));
assert.ok(Scores && typeof Scores.creditForBuiltIn === 'function', 'S88Scores.creditForBuiltIn must be defined');
assert.equal(Scores.creditForBuiltIn, App.scores.creditForBuiltIn);
/** @type {CreditEntry[]} */
const index = JSON.parse(readText('ui/spl/scores/index.json'));
assert.equal(index.find(e => !!e.licence?.startsWith('CC BY-SA')), undefined, 'built-in scores must not include CC BY-SA');
const ccBySa = {
  title: 'Example Piece',
  composer: 'Example Composer',
  source: 'Mutopia-2010/01/01-1',
  licence: 'CC BY-SA 4.0 (Mutopia Project)',
};
const note = Scores.creditForBuiltIn(ccBySa);
for (const piece of [ccBySa.title, ccBySa.composer, ccBySa.source, ccBySa.licence, 'https://creativecommons.org/licenses/by-sa/']) {
  assert.ok(note.includes(piece), `creditForBuiltIn missing ${piece}: ${note}`);
}
const ccBy = index.find(e => /^CC BY \d/.test(e.licence ?? ''));
assert.ok(ccBy, 'expected a CC BY score in index.json');
const byNote = Scores.creditForBuiltIn(ccBy);
assert.ok(byNote.includes(ccBy.title ?? '') && byNote.includes(ccBy.source ?? '') && byNote.includes('https://creativecommons.org/licenses/by/'), byNote);
const pd = index.find(e => /^Public Domain/.test(e.licence ?? ''));
assert.equal(Scores.creditForBuiltIn(pd), '', 'PD score should not require CC runtime note');
assert.equal(Scores.creditForBuiltIn(bricks), bricks.note, 'Table band with note returns its note');
console.log('ok   S88Scores.creditForBuiltIn formats CC BY-SA, CC BY, PD and Table notes properly');
process.exit(0);
