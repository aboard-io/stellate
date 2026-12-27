// Some bars of a score engraved alone (ui/os/music/score-window.js), fingers read from a file, and fingers worked out.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
const require = createRequire(import.meta.url); for (const f of ['note-score', 'score-marks']) require('../ui/os/doc/' + f + '.js');
const MX = require('../ui/os/doc/musicxml.js'), Win = require('../ui/os/music/score-window.js');
const c = { console, S88MusicXml: MX }; c.window = c; vm.createContext(c);
for (const f of ['ui/vendor/abc2svg-1.js', 'ui/os/music/abc.js', 'ui/os/music/score-window.js']) vm.runInContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), c, { filename: f });
const bars = { start: 16, steps: 16, barSteps: 16, num: 4, den: 4, fifths: 0, minor: false, fingers: true }, engrave = (notes, o = {}, q = {}) => c.S88ScoreWindow.engrave([{ clef: 'treble', notes, ...q }], { ...bars, ...o }), heads = g => new Set([...g.svg.matchAll(/score-note" data-s0="([\d.]+)" data-s1="([\d.]+)/g)].map(m => m[1] + '-' + m[2])).size; // (tied notes are one)

// triplets, thirty-seconds, a chord, two voices: each note is there once, at its time
{
  const third = 4 / 3, l = [0, 1, 2].map(i => ({ s: 16 + i * third, n: 60 + i * 2, l: third })), g = engrave([...l, { s: 20, n: 72, l: 0.5 }, { s: 20.5, n: 74, l: 0.5 }, { s: 21, n: 76, l: 3 }, { s: 24, n: 60, l: 8 }, { s: 24, n: 64, l: 8 }]);
  assert.equal(heads(g), 7, 'three, three and a chord'); assert.ok(g.marks.every((m, i, a) => !i || m[0] >= a[i - 1][0] && m[1] >= a[i - 1][1]), 'time goes to the right'); assert.ok(g.marks.some(m => Math.abs(m[0] - 16 - third) < 0.05));
}
// nothing outside the bars is drawn, and a note held into them or out of them is half tied
{
  const g = engrave([{ s: 0, n: 60, l: 4 }, { s: 12, n: 64, l: 8 }, { s: 28, n: 67, l: 8 }, { s: 40, n: 60, l: 4 }]);
  assert.equal(heads(g), 2); assert.deepEqual([...g.ties].map(q => [q.side, q.n]), [['in', 64], ['out', 67]]);
}
// the whole of a bar without notes, and drums
assert.equal(heads(engrave([])), 0); assert.ok(heads(engrave([{ s: 16, n: 0, l: 1 }, { s: 20, n: 1, l: 1 }], {}, { drums: true })) >= 2);
// fingers: drawn as figures, and only when asked for
{
  const l = [{ s: 16, n: 60, l: 4, fi: 1 }, { s: 20, n: 64, l: 4, fi: 3 }], of = g => [...g.svg.matchAll(/score-finger"[^>]*>(\d)/g)].map(m => +m[1]);
  assert.deepEqual(of(engrave(l)), [1, 3]); assert.deepEqual(of(engrave(l, { fingers: false })), []); assert.deepEqual(of(engrave(l, {}, { below: true })), [1, 3]);
}
// words under their notes, one mark of loudness where it changes, and an accent
{
  const l = [['Twin', 60], ['kle', 60], ['star', 67]].map(([w, n], i) => ({ s: 16 + i * 4, n, l: 4, w })), g = engrave(l); for (const q of l) assert.ok(g.svg.includes(q.w), q.w);
  const soft = Array.from({ length: 16 }, (_, i) => ({ s: i * 2, n: 60 + i % 5, l: 2, v: i === 4 ? 90 : i < 8 ? 50 : 104 })); assert.deepEqual([...c.S88ScoreWindow.loud(soft, 16)].map((q, i) => q && i + q).filter(Boolean), ['0p', '4>', '8f']);
}
// a scale has the scale's own fingers, up and mirrored, a triad 1 3 5, and no finger is on two keys of a chord
const scale = [60, 62, 64, 65, 67, 69, 71, 72].map((n, i) => ({ s: i * 2, n, l: 2 }));
assert.deepEqual(Win.fingers(scale), [1, 2, 3, 1, 2, 3, 4, 5]); assert.deepEqual(Win.fingers(scale, true), [5, 4, 3, 2, 1, 3, 2, 1]);
assert.deepEqual(Win.fingers([60, 64, 67].map(n => ({ s: 0, n, l: 4 }))), [1, 3, 5]); assert.deepEqual(Win.fingers([48, 52, 55].map(n => ({ s: 0, n, l: 4 })), true), [5, 3, 1]);
assert.ok(Win.plain(scale, Win.fingers(scale), 16).filter(Boolean).length < 6, 'only where the hand moves');

// a piano in one track: the stride of a left hand under a tune, and one hand alone
{
  const l = [], left = []; for (let i = 0; i < 16; ++i) { for (const n of i % 2 ? [55, 60] : [36, 48]) { l.push({ s: i * 4, n, l: 3 }); left.push(true); } for (const n of [67 + i % 5, 76]) { l.push({ s: i * 4, n, l: 3 }); left.push(false); } }
  assert.deepEqual(Win.halves(l), left); assert.equal(Win.halves(scale), null);
}
// in 9/8 a held note goes to the end of its beat and on in whole ones; in 4/4 a syncopated quarter is one note
{
  const written = (num, den, steps, notes) => (engrave(notes, { start: 0, steps, barSteps: steps, num, den }).svg.match(/score-note/g) || []).length;
  assert.equal(written(9, 8, 18, [{ s: 2, n: 60, l: 16 }]), 3); assert.equal(written(4, 4, 16, [{ s: 0, n: 60, l: 2 }, { s: 2, n: 62, l: 4 }, { s: 6, n: 64, l: 2 }, { s: 8, n: 65, l: 8 }]), 4);
}
// a printed finger is read from MusicXML, and written out again
{
  const xml = f => `<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type><notations><technical><fingering>${f}</fingering></technical></notations></note></measure></part></score-partwise>`;
  const read = MX.read(xml('5-4')); assert.equal(read.parts[0].notes[0].fi, 5); assert.match(MX.write(read).text, /<technical><fingering>5<\/fingering>/); assert.equal(MX.read(xml('')).parts[0].notes[0].fi, undefined);
}
console.log('score-window: ok');
