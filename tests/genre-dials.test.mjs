// The dials (ui/genre-dials.js): each does one thing, the more the further it is turned, and nothing at rest; what they
// may not touch; and where a script says them. tools/genre_dials.mjs turns every dial of every genre.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { read } from '../tools/genre_songs.mjs';
import { apart, hear, turn } from '../tools/genre_dials.mjs';

const require = createRequire(import.meta.url), D = require('../ui/genre-dials.js'), G = require('../ui/genre-spl.js'), B = require('../ui/stellate.js');
const genres = read('ui/genres.json').genres, ok = s => console.log('ok   ' + s), ATREST = Object.fromEntries(D.NAMES.map(n => [n, D.DIALS[n].rest]));

assert.deepEqual([...D.ORDER].sort(), [...D.NAMES].sort(), 'every dial has its turn');
for (const g of genres) { const n = Object.keys(g.dials || {}); assert.ok(n.length >= 5 && n.length <= 9, g.name + ' has ' + n.length + ' dials'); assert.ok(n.every(k => D.DIALS[k]), g.name); }
ok('every genre has a few dials');

const has = new Map(); genres.forEach(g => Object.keys(g.dials).forEach(d => has.set(d, [...(has.get(d) || []), g.name])));
for (const d of D.NAMES) { assert.ok(has.has(d), 'no genre has ' + d); const l = has.get(d), genre = l[Math.floor(l.length / 2)], r = turn(genre, d, 11); assert.deepEqual(r.wrong, [], d + ' in ' + genre + ' ' + JSON.stringify(r.far)); }
ok('each dial: nothing at rest, something when turned, more the further it is turned (' + D.NAMES.length + ')');

// a dial moves only its own players
const only = (genre, dial, players) => { const a = hear(genre, 3, ATREST).bars, b = hear(genre, 3, { ...ATREST, [dial]: 80 }).bars; for (let m = 0; m < 4; ++m) { const one = x => [0, 1, 2, 3].map(q => q === m ? x[q] : []); assert.equal(apart(one(a), one(b)) > 0, players.includes(m), genre + ' ' + dial + ' and player ' + m); } };
for (const [g, d, who] of [['MINUET', 'trills', [3]], ['MINUET', 'hands', [1, 3]], ['TRAP', 'hat_rolls', [0]], ['BLUES', 'walking', [1]], ['REGGAE', 'skank', [2]], ['NOCTURNE', 'broken', [2]], ['MINUET', 'rubato', []], ['DUB', 'echo', []]]) only(g, d, who);
ok('a dial moves only its own players');

const same = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
same(B.build(null, { genre: 'MINUET', seed: 5 }), B.build(null, { genre: 'MINUET', seed: 5 }));
for (const s of [1, 7]) { const { bars } = hear('MINUET', s, { rubato: 100, hands: 100, trills: 100 }), g = B.genre('MINUET'); for (const m of [1, 2, 3]) { const [lo, hi] = B.castRange(g, m); assert.ok(bars[m].flat().every(x => x.n >= lo && x.n <= hi && x.s >= 0 && x.s < 12 && Math.abs(x.o || 0) <= 48)); } }
for (const name of ['MINUET', 'NOCTURNE', 'TANGO']) { const { song } = hear(name, 7, { rubato: 100, pauses: 100, hurries: 100, slows: 100 }); assert.ok(song.tempo.length > 4 && song.tempo.every((p, i, a) => p.bpm >= 20 && p.bpm <= 300 && (!i || p.bar >= a[i - 1].bar))); }
{ // the man of the SINGERs slides and leans as he sings: with him in, none of it is written into his tune. Her tunes keep it
  const M = globalThis.window.S88, was = M.SUNG;
  const lead = (name, SUNG) => { M.SUNG = SUNG; try { return hear(name, 88).bars[3]; } finally { M.SUNG = was; } }, old = { woman: 5, man: 5 }, both = { woman: 6, man: 6 };
  for (const name of ['QAWWALI', 'OUTLAW CTRY']) assert.ok(lead(name, both).flat().length < 0.9 * lead(name, old).flat().length, name + ': fewer notes, none of them a slide');
  same(lead('FADO', both), lead('FADO', old));
  ok('no slides are written for the man who sings them himself');
  // and the song is in his key: his tune lies low, nothing is over G3, and the band stays where it was. A key asked for stays
  M.SUNG = both;
  try {
    for (const name of ['QAWWALI', 'OUTLAW CTRY', 'HONKY-TONK', 'SOFT FOLK', 'NASHVILLE']) {
      const { bars } = hear(name, 88), n = m => bars[m].flat().map(x => x.n).sort((a, b) => a - b), his = n(3), g = B.genre(name);
      assert.ok(his[his.length >> 1] >= 40 && his[his.length >> 1] <= 55 && his.at(-1) <= 55, name + ' ' + his[his.length >> 1] + ' ' + his.at(-1));
      for (const m of [1, 2]) { const [lo, hi] = B.castRange(g, m); assert.ok(n(m).every(x => x >= lo && x <= hi), name + ' ' + m); }
    }
    assert.equal(B.build(null, { genre: 'HONKY-TONK', seed: 88, key: 5 }).key, 5);
  } finally { M.SUNG = was; }
  ok('a man\'s song is written in his key');
}
{ // the man leads where cast.json says that he is good, and nowhere else; no group of men sings outside `groups`
  const { him } = JSON.parse(readFileSync(new URL('../ui/cast.json', import.meta.url), 'utf8')), M = globalThis.window.S88, wrong = [], led = [];
  for (const { name } of B.genres()) {
    const song = B.build(null, { genre: name, seed: 88 });
    song.tracks.forEach((t, i) => {
      const o = t.patch?.ops?.find(o => o?.type === 'VOICE' && o.engine === 6);
      if (!o || !(o.mixed || o.voiceType < 2)) return;
      if (i === song.band.members[3] && him.leads.includes(name) && !(o.choir > 1)) led.push(name);
      else if (!him.groups.includes(name)) wrong.push(name + ': ' + t.name + ', ' + t.sound);
    });
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual(led.sort(), him.leads.slice().sort());
  ok('the man leads in the genres listed for him, and in no other');
}
{ // a long song that breathes at every phrase: no more points than a song keeps, and the last section still has its own speed
  const secs = [0, 1, 2, 3].map(i => ({ role: 'VERSE', nth: i, start: 60 * i, bars: 60, ...(i === 3 ? { tempo: 70, wait: 1 } : { wait: 1 }) })), c = { seed: 7, secs, total: 240, BN: 16, BT: 4 };
  const l = D.time(c, { rubato: 100, pauses: 100 }, 100, 16), at = l.findIndex(p => p.bar === 180);
  assert.ok(l.length > 200 && l.length <= 256, l.length + ' points'); assert.equal(l[0].bar, 0); assert.equal(l.at(-1).bar, 240); assert.ok(l.every((p, i) => !i || p.bar >= l[i - 1].bar));
  assert.ok(at > 0 && l[at + 1].bar === 180 && l[at].bpm < 40 && l[at + 1].bpm > 60 && l[at + 1].bpm < 80, 'the pause at 180 and the speed after it are both kept: ' + JSON.stringify(l.slice(at - 1, at + 3)));
}
{ // ninety-six pauses are more than a song keeps: those that stay are whole, short, and all through it
  const secs = Array.from({ length: 8 }, (_, i) => ({ role: 'VERSE', nth: i, start: 48 * i, bars: 48, ...(i % 2 ? { tempo: 90 } : {}) })), l = D.time({ seed: 7, secs, total: 384, BN: 16, BT: 4 }, { pauses: 100 }, 100, 16), backs = [];
  l.forEach((p, i) => { const q = l[i + 1]; if (q && q.bar === p.bar && q.bpm > p.bpm * 1.5) backs.push(i); });
  assert.ok(l.length <= 256 && backs.length >= 40, backs.length + ' pauses, ' + l.length + ' points');
  for (const i of backs) { let k = i; while (k && l[k].bpm < l[i + 1].bpm * 0.97) --k; assert.ok(l[i].bar - l[k].bar <= 1, 'the pause at ' + l[i].bar + ' starts at ' + l[k].bar); }
  assert.ok(l[backs[0]].bar < 20 && l[backs.at(-1)].bar > 370); for (let b = 48; b < 384; b += 48) assert.ok(l.filter(p => p.bar === b).length === 2, 'the step at ' + b);
}
{ // nobody lurches: a pause is a beat drawn out and then the old speed, a section keeps the speed it says to its end
  const secs = [{ role: 'VERSE', nth: 0, start: 0, bars: 8 }, { role: 'VERSE', nth: 1, start: 8, bars: 8, tempo: 50 }], c = o => ({ seed: 1, secs, total: 16, BN: 16, BT: 4, ...o });
  assert.deepEqual(D.time(c(), {}, 100, 16).map(p => [p.bar, p.bpm]), [[0, 100], [8, 100], [8, 50], [16, 50]]);
  const plain = secs.map(s => ({ ...s, tempo: undefined })), of = (o, dials, bpm, steps = 16) => D.time(c({ secs: plain, ...o }), dials, bpm, steps);
  /** a pause that ends at a bar: where it starts, and the beats it adds */
  const pause = (t, end) => { const back = t.findIndex(p => p.bar === end), bpm = t[back + 1].bpm; let k = back; while (t[k - 1].bpm < bpm * 0.99) --k; --k; let secs = 0; for (let i = k; i < back; ++i) { const [p, q] = [t[i], t[i + 1]]; secs += (q.bar - p.bar) * 4 * 60 * (p.bpm === q.bpm ? 1 / p.bpm : Math.log(q.bpm / p.bpm) / (q.bpm - p.bpm)); } return [t[k].bar, +(secs * bpm / 60 - (end - t[k].bar) * 4).toFixed(1)]; };
  for (const bpm of [160, 100, 70, 50]) { const [from, adds] = pause(of({}, { pauses: 100 }, bpm), 4); assert.equal(adds, 1, 'a beat at ' + bpm); assert.ok(from >= 3.5 && from <= 3.75, 'near the last beat at ' + bpm); }
  const drums = [[...Array(16)].map(() => [{ s: 0, n: 0 }]), [], [], []];
  assert.equal(pause(of({ bars: drums }, { pauses: 100 }, 100), 4)[1], 0.5, 'half that, where they are dancing');
  assert.equal(pause(of({ sung: true }, { pauses: 100 }, 100), 4)[1], 2, 'two, in a chant');
  assert.equal(pause(of({ wait: [2, 0] }, { pauses: 100 }, 100), 4)[1], 2, 'or what the genre says');
  // the last beat of three-four, and the last group of 2+2+3: the slowing goes on into the pause and does not turn back
  for (const [BN, BT, last] of [[12, 4, 4], [14, 2, 6]]) { const t = of({ BN, BT, last }, { rubato: 100, pauses: 100 }, 140, BN), end = 4 * BN / 16, k = t.findIndex(p => p.bar === end), way = t.slice(0, k + 1).filter(p => p.bar >= end - last / 16); assert.equal(way[0].bar, end - last / 16); assert.ok(way.every((p, i) => !i || p.bpm < way[i - 1].bpm)); }
}
{ // a floating tune: late, but a grace stays before its note, a strong beat stays, and a repeated key is let go first
  const c = (LEAD, o) => ({ seed: 3, secs: [{ role: 'VERSE', nth: 0, start: 0, bars: 1 }], total: 1, key: 0, scale: [0, 2, 4, 5, 7, 9, 11], H: [], range: () => [40, 90], BN: 16, BT: 4, bars: [[[]], [[]], [[]], [LEAD]], ...o });
  const float = (l, o) => D.play(c(l, o), { floats: 100 }).bars?.[3][0] ?? D.play(c(l, o), { floats: 100 })[3][0];
  const grace = float([{ s: 3, n: 62, l: 1, v: 80, o: 0 }, { s: 3, n: 60, l: 3, v: 90, o: 32 }]);
  assert.deepEqual(grace.map(x => x.n), [62, 60]); assert.equal(grace[1].o - grace[0].o, 32); assert.ok(grace[1].o > 32 && grace[1].o <= 48);
  const again = float([{ s: 5, n: 60, l: 3, v: 90, o: 0 }, { s: 8, n: 60, l: 4, v: 90, o: 0 }]); assert.equal(again[1].o, 0); assert.equal(again[0].l, 2);
  const three = float([0, 4, 8].map(s => ({ s, n: 60 + s, l: 2, v: 90, o: 0 })), { BN: 12 }); assert.equal(three[0].o, 0); assert.ok(three[1].o > 0 && three[2].o > 0, 'in three, only the first beat is held to');
}
ok('the same seed is the same song; notes stay in range and in the bar, and the tempo in order');

{ // what the genre says of a drum stands, and a chant keeps a syllable to a note
  B.setOwnGenres([{ ...B.stellateGenre('HOUSE'), name: 'HELD', never: { C: [4, 12] }, always: { K: [0] }, dials: { claps: 100, chops: 100, busy: 0 } }]);
  const { bars } = hear('HELD', 7); assert.ok(bars[0].flat().some(x => x.n === 2) && !bars[0].flat().some(x => x.n === 2 && [4, 12].includes(x.s))); B.setOwnGenres([]);
  for (const name of ['GREGORIAN', 'STICHERON', 'ZEMA', 'CHAZZANUT']) for (const d of ['trills', 'melisma', 'graces', 'hands', 'room']) { const { song, bars: b } = hear(name, 7, { [d]: 80 }), t = song.tracks[song.band.members[3]]; assert.equal(t.lyric.trim().split(/\s+/).length, b[3].flat().length, name + ' ' + d); }
  ok('never and always stand, and a chant has a syllable a note');
}
{ // in a script
  const of = n => G.read(B.stellateGenre(n)), m = G.make({ ...of('MINUET'), dials: { trils: 4, hands: 101 } });
  assert.deepEqual(m.errors.map(e => e.path), ['dials.trils', 'dials.hands']); assert.match(m.errors[0].say, /Try trills/);
  assert.equal(G.blend(of('MINUET'), of('WALTZ'), 50).dials.hands, Math.round(of('MINUET').dials.hands / 2));
  assert.ok(G.complete('let genre = {\n  dials: {tri}\n}', 27).list.some(x => x.text === 'trills' && /shake/.test(x.about)));
  ok('a script: a wrong name, a number too high, half of another genre, and completion');
}
