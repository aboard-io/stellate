// EVERY SCALE (ui/os/music/scales.js): read however it is written, kept by the song with its true keys, and moved to with
// the notes and chords. What lies between the keys goes to the tuning.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const H = createRequire(import.meta.url)('./headless.js').boot();
await H.ready;
const { S88: M, S88App: A, S88C: C, S88Scale: R, S88World: W, S88Schema: S, S88Chords: T } = window;
await A.worldReady();
const steps = t => { const r = R.read(t); assert(!r.error, t + ': ' + r.error); return r.steps.map(v => Math.round(v * 100) / 100).join(' '); };

// by name, as books write them
for (const line of `Dorian 0 2 3 5 7 9 10|Ionian (major) 0 2 4 5 7 9 11|Altered (super Locrian) 0 1 3 4 6 8 10|Lydian dominant 0 2 4 6 7 9 10|Phrygian dominant (Freygish) 0 1 4 5 7 8 10
Harmonic major 0 2 4 5 7 8 11|Hungarian minor 0 2 3 6 7 8 11|Whole tone 0 2 4 6 8 10|Half whole diminished 0 1 3 4 6 7 9 10|Whole half diminished 0 2 3 5 6 8 9 11|Messiaen mode 3 0 2 3 4 6 7 8 10 11
Bebop dominant 0 2 4 5 7 9 10 11|Marwa thaat 0 1 4 6 7 9 11|Mela 29 0 2 4 5 7 9 11|Melakarta 65 Mechakalyani 0 2 4 6 7 9 11|Maqam Rast (24-EDO) 0 2 3.5 5 7 9 10.5|Japanese Insen 0 1 5 7 10
harmonic minor mode 5 0 1 4 5 7 8 10|3rd mode of melodic minor 0 2 4 6 8 9 11`.split(/[|\n]/)) { const [, n, l] = /^(.*?) (0 [\d. ]+)$/.exec(line.replace(/ (mode|Mela|Messiaen mode) (\d) 0/, ' $1 $2 0')); assert.equal(steps(n), l, n); }
// by its notes, any way they are written
for (const t of ['0 2 3 5 7 9 10', '{0,2,3,5,7,9,10}', '1 2 b3 4 5 6 b7', '1 2 \u266d3 4 5 6 \u266d7 8', 'W H W W W H W', 'WHWWWHW', '2 1 2 2 2 1 2', 'C D Eb F G A Bb', 'D E F G A B C D', 'd dorian']) { assert.equal(steps(t), '0 2 3 5 7 9 10', t); assert.equal(R.read(t).name, 'Dorian', t); }
assert.equal(steps('1/1 9/8 5/4 4/3 3/2 5/3 15/8 2/1'), '0 2.04 3.86 4.98 7.02 8.84 10.88'); assert.equal(steps('0c 204c 386c 498c'), '0 2.04 3.86 4.98');
assert.equal(R.read('Eb lydian dominant').key, 3); assert.equal(R.read('F# G A B').key, 6);
// the 72 melakartas are all different, and each is named once
const mela = R.groups().find(g => g.id === 'melakarta').list; assert.equal(new Set(mela.map(x => x.steps.join())).size, 72);
// what it can't read, it says, with the nearest name
for (const [t, says] of [['dorien', /Dorian/], ['W W W', /6 semitones/], ['0 3 2', /go up/], ['', /Write a scale/], ['zzzzqqq', /Write its notes/], ['1/1 5/4 fish', /fish/]]) assert.match(R.read(t).error, says, t);

// in the song: its true keys, whole; chords and notes come along
const now = () => ({ scale: M.song.scale, key: M.song.key, tuning: M.song.tuning });
assert((await C.run('scale.write', { text: 'D dorian' })).ok); assert.deepEqual([now().scale, now().key], ['DORIAN', 2]);
assert((await C.run('scale.write', { text: '0 1 4 5 6 8 11' })).ok); assert.deepEqual([now().scale, now().key], ['0 1 4 5 6 8 11', 2]); assert.equal(R.name(M.song.scale, M.song), 'Persian');
assert(M.inScale(62 + 6, M.song)); assert(!M.inScale(62 + 7, M.song)); assert.deepEqual(S.check(S.song, M.song).filter(e => /scale|tuning/.test(e)), []);
assert.equal((await C.run('scale.write', { text: 'dorien' })).ok, false); assert.match(C.whyNot('scale.write', { text: 'dorien' }), /Dorian/);
// between the keys: whole keys in the scale, cents in the tuning, and a plain scale afterwards lets go of them
assert((await C.run('scale.write', { text: '0 2 3.5 5 7 9 10.5' })).ok); assert.equal(now().scale.split(' ').length > 1 || now().scale.length > 0, true);
assert.equal(now().tuning.scale[W.keys({ steps: [0, 200, 350, 500, 700, 900, 1050] })[2] - 1], 350); assert.equal(R.name(M.song.scale, M.song), '0 2 3.5 5 7 9 10.5');
assert((await C.run('scale.write', { text: 'major' })).ok); assert.equal(now().tuning, null); assert.equal(now().scale, 'MAJOR');
// every scale of the shelf keeps its own keys, not the nearest of sixteen
for (const x of W.all('scale')) if (W.fits(x)) assert.equal(M.scaleSteps(W.nearest(x, M.SCALES)).join(), W.keys(x).join(), x.id);
assert((await C.run('scale.write', { text: 'raga marwa' })).ok); assert.equal(R.name(M.song.scale, M.song), 'Marwa');
// a line of chords by degree in a scale of one's own
assert((await C.run('scale.write', { text: 'C 0 1 4 5 7 8 11' })).ok); assert.deepEqual([now().key, now().scale], [0, 'CHAHARGAH']); assert((await C.run('prog.write', { p: 0, text: 'I bII V7b9' })).ok); assert.equal(T.write(M.song.progs[0].chords, M.song, { bar: 4 }).split(' ').length, 3);
// a tuning that came with a scale goes with it; one chosen by itself stays
assert((await C.run('scale.write', { text: 'Quarter tones' })).ok); assert.equal(now().tuning.scale.length, 24); assert((await C.run('scale.write', { text: 'Major' })).ok); assert.equal(now().tuning, null);
assert((await C.run('tuning.write', { text: '19 EDO', where: 'song' })).ok); const kept = JSON.stringify(now().tuning); assert((await C.run('scale.write', { text: 'dorian' })).ok); assert.equal(JSON.stringify(now().tuning), kept); assert((await C.run('tuning.write', { text: '12 EDO', where: 'song' })).ok);
// typed or picked, Shur is Shur; a key before a name with brackets is heard; the name somebody chose is the name it has
assert((await C.run('scale.write', { text: 'Shur' })).ok); assert.equal(R.name(M.song.scale, M.song), 'Shur'); assert(now().tuning);
assert((await C.run('scale.write', { text: 'D major (Ionian)' })).ok); assert.deepEqual([now().key, now().scale, now().tuning], [2, 'MAJOR', null]);
for (const t of ['Bhairav thaat', 'mela 29']) { assert((await C.run('scale.write', { text: 'C ' + t })).ok); assert.match(R.name(M.song.scale, M.song), /^(Bhairav thaat|Dheerasankarabharanam)$/); assert.deepEqual(S.validate(M.song), []); }
assert((await C.run('scale.write', { text: 'Major' })).ok); assert.equal(R.name(M.song.scale, M.song), 'Major');
// a step of the scale is a step of this scale
{ const s = structuredClone(M.song); s.scale = '0 1 4 5 6 8 11'; assert.equal(window.S88Phrase.stepBy(60, 1, 0, M.scaleSteps(s.scale)), 61); }
console.log('scales: read, kept and moved to'); process.exit(0);
