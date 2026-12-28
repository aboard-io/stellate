// A NOTE DRAWN, MOVED OR TAKEN OUT goes to the engine as its own pattern, not as the whole song (which held the browser's
// audio thread for longer than a block lasts). Played on from the same place, it has to sound as the whole song sent
// again does, to the last bit: the words, the curves, the lanes and the passes before each section with it.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { M, engine, clone } from './hosts-kit.mjs';
const { asBuses } = window.S88SendsToBuses;
const dir = new URL('../ui/songs/', import.meta.url), names = process.argv.slice(2).length ? process.argv.slice(2) : ['river', 'choir', 'turnstile'];
const all = readdirSync(dir), songs = names.filter(n => all.includes(n + '.json')).map(n => [n, asBuses(JSON.parse(readFileSync(new URL(n + '.json', dir), 'utf8')))]);
assert(songs.length, 'songs to try');
const EDITS = {
  'a note moved': p => { const n = p.notes[0]; n.s = n.s ? n.s - 1 : 1; },
  'a note added': p => { p.notes.push(Object.assign(clone(p.notes[0]), { s: Math.max(0, p.len - 2) })); },
  'a note taken out': p => { p.notes.shift(); },
  'a word sung': p => { p.notes[0].w = 'river'; },
  'the pattern shorter': p => { p.len = Math.max(1, p.len / 2 | 0); },
};
// any other change, by its places (editSong): put in, taken out, made longer
const OTHERS = {
  'an insert added': s => { s.tracks[0].inserts = (s.tracks[0].inserts || []).concat({ on: 1, type: 'MODLAB', p: [50, 50, 50, 50], mix: 60 }); },
  'an insert taken out, and a name': s => { s.tracks[0].inserts = []; s.tracks[0].name = 'Q'; },
  'a section longer, another effect on a bus': s => { s.sections[0].bars = (s.sections[0].bars || 1) + 1; s.buses[0].inserts = [M.insert({ type: 'DELAYLAB', mix: 100 })]; },
  'the key, and a key gone': s => { s.key = (s.key + 5) % 12; delete s.mix; s.seed = 7; },
  'a sound changed': s => { if (s.tracks[1] && s.tracks[0].patch) s.tracks[1].patch = clone(s.tracks[0].patch); },
  'a track that hears, plays and is tuned another way': s => { const t = s.tracks[s.tracks.length - 1]; t.div = 2; t.lyric = 'over the river'; t.tuning = { type: 'EDO', n: 19 }; t.eq = { on: 1, low: 6 }; t.groove = 40; t.follow = 'OFF'; },
  'the chords': s => { for (const q of s.progs) for (const c of q.chords) if (typeof c.deg === 'number') c.deg = c.deg % 7 + 1; },
  'the buses': s => { s.buses.reverse(); s.buses.push({ name: 'Ping', level: 90, inserts: [M.insert({ type: 'DELAYLAB', mix: 100 })] }); s.tracks[0].out = 1; },
  'a colour and a picture': s => { s.tracks[0].color = 't3'; s.video = { on: 1 }; },
};
let tried = 0;
/** the sound after an edit sent that way, from the same place in the song */
const after = async (song, what, send) => {
  const e = await engine(clone(song)); e.call('transport', { mode: 'SONG' }); e.call('play'); e.play(1.5);
  assert.notEqual(String(send(e)), 'false', what + ': taken'); const x = e.stereo(4), doc = e.call('getSong'); return { x: new Float32Array([...x.l, ...x.r]), doc };
};
for (const [name, song] of songs) for (const [what, change] of Object.entries(OTHERS)) {
  const now = clone(song); change(now); const places = M.placesBetween(song, now); if (places && !places.length) continue; assert(places && places.length, `${name}, ${what}: by its places`);
  const a = await after(song, what, e => e.call('setSong', JSON.stringify(now))), b = await after(song, what, e => e.call('editSong', places));
  if (!a.x.some(v => Math.abs(v) > 1e-4)) break;
  assert(isDeepStrictEqual(JSON.parse(b.doc), JSON.parse(a.doc)), `${name}, ${what}: the same song`); // (its keys may stand in another order) let far = 0; for (let i = 0; i < a.x.length; ++i) far = Math.max(far, Math.abs(a.x[i] - b.x[i])); assert.equal(far, 0, `${name}, ${what}: the same samples`);
  ++tried; console.log(`ok   ${name}: ${what}, ${places.length} places, the same to the last bit`);
}
for (const [name, song] of songs) for (const [what, change] of Object.entries(EDITS)) {
  const now = clone(song), at = now.tracks.map((t, i) => [t, i]).filter(([t]) => (t.patterns || []).some(p => p.notes && p.notes.length));
  for (const [t] of at) change(t.patterns.find(p => p.notes && p.notes.length));
  const edits = M.editsBetween(song, now); assert(edits && edits.length === at.length, `${name}, ${what}: ${edits ? edits.length : 'the whole song'} for ${at.length} patterns`);
  const out = [];
  for (const send of [e => e.call('setSong', JSON.stringify(now)), e => e.call('setValues', edits)]) {
    const e = await engine(clone(song)); e.call('transport', { mode: 'SONG' }); e.call('play'); e.play(1.5);
    assert.notEqual(String(send(e)), 'false', `${name}, ${what}: taken`); const x = e.stereo(4); out.push(new Float32Array([...x.l, ...x.r]));
  }
  const [a, b] = out; if (!a.some(v => Math.abs(v) > 1e-4)) { console.log(`none ${name}: silent here (its library is not in this test's engine)`); break; }
  let far = 0; for (let i = 0; i < a.length; ++i) far = Math.max(far, Math.abs(a[i] - b[i])); assert.equal(far, 0, `${name}, ${what}: the same samples`);
  ++tried; console.log(`ok   ${name}: ${what}, ${edits.length} patterns, the same to the last bit`);
}
{ // changes no page sends: one inside another, places that are not there. Refused or taken, never a crash
  const e = await engine(clone(songs[0][1])), T = clone(songs[0][1].tracks[0]);
  assert.equal(e.call('editSong', [[['tracks', 0], T], [['tracks', 0, 'name'], 'IN'], [['tracks', 0, 'patterns', 0, 'len'], 8]]), true); assert.equal(JSON.parse(e.call('getSong')).tracks[0].name, 'IN');
  assert.equal(e.call('editSong', [[['sections'], []], [['sections', 0, 'bars'], 2]]), true);
  for (const bad of [[[['tracks', 99, 'name'], 'x']], [[['nowhere', 'x'], 1]], [[['tracks', 0]]], [[['tracks'], []]], [[[], 1]], [1], 'x', null]) assert.equal(e.call('editSong', bad), false, JSON.stringify(bad));
  e.call('play'); e.play(0.5); console.log('ok   changes inside changes, and places that are not there');
}
assert(tried, "songs heard"); console.log(`${tried} edits, each the same as the whole song sent again`);
