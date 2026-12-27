// What the band makes of a genre, held against what the reading in its script says the music is. A script has two parts:
// `let genre = {...}`, what is played, and `let reading = {...}`, what the music is (docs/GENRE-READING.md).
//   node tools/genre-check.js NAME [NAME...]    these genres, each claim and what was made
//   node tools/genre-check.js --family N        every genre of a family (ui/spl/genres/families.json, from 1)
//   node tools/genre-check.js                   every genre that has a reading; --all: and fail for those without one
// It builds the genre's song at three seeds and fails when one is outside its reading: tempo, metre, onsets, scale,
// chords, sounds that must be there and sounds that must not.
'use strict';
const fs = require('fs'), path = require('path');
const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v), text = v => typeof v === 'string' && !!v.trim(), texts = (v, a, b) => Array.isArray(v) && v.length >= a && v.length <= b && v.every(text);
const SEEDS = [1, 7, 88], World = require('../ui/os/music/world.js'), Shelf = require('../ui/generators/shelf.js'), LANES = { kick: 0, snare: 1, clap: 2, hat: 3, open_hat: 4, tom: 5, rim: 6, bell: 7 };
const CHORDS = ['none', 'one', 'few', 'many'], SURE = ['well', 'fairly', 'little'];

// ---- the parts of a reading: [what is wrong with a value, or ''], whether it must be there
const prose = most => v => !text(v) ? 'needs words' : v.length > most ? 'has ' + v.length + ' letters and room for ' + most : '';
const some = (a, b) => v => texts(v, a, b) ? '' : 'needs ' + a + ' to ' + b + ' entries, in words';
const PARTS = {
  defines: [some(3, 6), 1], tempo: [v => Array.isArray(v) && v.length === 2 && v.every(x => x >= 20 && x <= 300) && v[0] <= v[1] ? '' : 'needs [slowest, fastest], in beats a minute as the program counts them', 1],
  meter: [some(1, 6), 1], scale: [v => Array.isArray(v) && v.length && v.every(x => text(x) || Array.isArray(x)) ? '' : 'needs the names of its scales, or half steps', 1],
  steps: [v => isMap(v) && Object.entries(v).every(([k, l]) => k in LANES && Array.isArray(l) && l.length && l.every(s => Number.isInteger(s) && s >= 0)) ? '' : 'needs drums and the steps they cannot be without, such as {kick: [0, 8]}'],
  chords: [v => CHORDS.includes(v) ? '' : 'needs ' + CHORDS.join(', '), 1], has: [some(1, 12), 1], lacks: [some(1, 12)],
  rhythm: [prose(420), 1], melody: [prose(420), 1], harmony: [prose(420), 1], instruments: [prose(420), 1], form: [prose(420), 1], production: [prose(420), 1],
  who: [prose(260), 1], where: [prose(160), 1], when: [prose(160), 1], from: [some(1, 8)], led_to: [some(1, 8)], hear: [some(2, 3), 1], articles: [some(1, 12), 1],
  sure: [v => SURE.includes(v) ? '' : 'needs ' + SURE.join(', '), 1], own: [some(1, 8)], cannot: [some(1, 6)],
};
/** what is wrong with a reading's shape: ['tempo needs ...'] */
function shape(r) {
  if (!isMap(r)) return ['reading needs its parts, such as {defines: [...]}'];
  const lost = Object.keys(r).filter(k => !PARTS[k]).map(k => k + ' is no part of a reading. It has ' + Object.keys(PARTS).join(', '));
  return lost.concat(Object.entries(PARTS).map(([k, [bad, must]]) => r[k] === undefined ? must ? k + ' is missing' : '' : (s => s && k + ' ' + s)(bad(r[k]))).filter(Boolean));
}

// ---- what a song is made of
const barsOf = (B, song, t) => { const l = B.flatten(song, t); return Array.from({ length: song.band.bars }, (_, b) => l[b] || []); };
const padOf = (tr, n) => String(tr.kit?.[n]?.name || '').toLowerCase();
/** What a seat's part is in the script where the cast has somebody else for it (`him` in ui/cast.json): a reading is about the music, and
 * that has a singer whether or not ours is good enough yet. By track: the words of the one stood in for */
function standIns(B, song) {
  const g = B.genre(song.band.genre), was = B.genreAsWritten(song.band.genre), out = new Map(); if (!g || !was) return out;
  const put = (t, sound, name) => { if (t >= 0) out.set(t, [sound, name, ...(/, sung$/.test(sound) ? ['singer'] : [])].filter(Boolean).map(s => s.toLowerCase())); };
  for (const m of [1, 2, 3]) { const a = B.soundFor(was, m); if (a !== B.soundFor(g, m)) { const t = song.band.members[m]; put(t, a.replace('PATCH:', ''), m === 3 ? was.who?.[2] : song.tracks[t]?.name); } }
  (was.extras || []).forEach((x, i) => { if (x.sound !== g.extras[i].sound) put(seatOf(song, x.name.toLowerCase()), x.sound, x.who || x.name); });
  return out;
}
/** the tracks: {name, sound, seat, bars, sung, kit, most: the notes it strikes at once, words: what `has` and `lacks` may name} */
function players(B, song) {
  const cycle = Shelf.get(song.theory?.rhythm || song.theory?.guide), from = p => String(cycle?.kit?.find(d => d.name.toLowerCase() === p)?.from || '').split('/')[1] || '';   // (a shelf rhythm's stroke names, and the drums they are struck on)
  const kits = B.presets().kits, M = song.band.members, stands = standIns(B, song);
  return song.tracks.map((tr, t) => {
    const bars = barsOf(B, song, t), notes = bars.flat(), kit = !!tr.kit && tr.mode === 3 || kits.some(k => k.name === tr.sound), used = [...new Set(notes.map(n => n.n))];
    const pads = kit ? used.map(n => padOf(tr, n) || String(kits.find(k => k.name === tr.sound)?.pads[n] || '').toLowerCase()) : [];
    const sung = !!tr.patch?.ops?.some(o => o.type === 'VOICE' && o.level > 0), at = new Map(); if (!kit) for (const [b, l] of bars.entries()) for (const n of l) { const k = b + ':' + n.s; at.set(k, (at.get(k) || new Set()).add(n.n)); }
    // (a mouth organ's fifths and octaves double the tune: they are no chord)
    const doubles = song.band.added?.some(a => a.track === t && a.plays === 'fifths');
    const chords = doubles ? 0 : [...at.values()].filter(s => s.size > 2).length / Math.max(1, at.size), words = [tr.sound, tr.name, ...pads, ...pads.map(from)].filter(Boolean).map(s => String(s).toLowerCase());
    if (sung) words.push('singer'); if (chords > 0.1) words.push('chords'); if (M[1] === t) words.push('bass'); if (kit && pads.includes('kick') && pads.some(p => /snare/.test(p))) words.push('drum kit');
    if (stands.has(t)) words.splice(0, words.length, ...stands.get(t), ...words.filter(w => w === 'bass' || w === 'chords'));
    return { t, name: tr.name, sound: tr.sound, seat: M.indexOf(t), bars, notes, kit, sung, chords, words, tr };
  }).filter(p => p.notes.length);
}
const named = (p, want) => p.words.some(w => ['bass', 'chords', 'singer', 'drum kit'].includes(want) ? w === want : w.includes(want));
/** a scale's pitches in half steps, by its name in a genre file */
function pitches(G, B, w) { const r = G.make(Object.assign(JSON.parse(JSON.stringify(G.PLAIN)), { name: 'X', tune_scale: w }), {}).genre; return r && (G.Scales.exact(r.subj) || B.MODES[r.subj]); }

// ---- what a script asks for and the song does not have
const SEATS = ['drums', 'bass', 'chords', 'lead'], half = 0.5;
const seatOf = (song, seat) => (song.band.added || []).find(x => x.seat === seat)?.track ?? -1;   // (the track a seat plays on)
/** how long each note of a part counts in the tune: all of it, but for the step by which a slur is held into the next note, which is
 * the next one's. A slur is one note on its own that ends one step inside the next one, alone too and of another pitch; two voices
 * sounding together each count whole @param {any[][]} bars @param {number} N steps to a bar @returns {Map<any, number>} */
function lengths(bars, N) {
  const at = new Map(); bars.forEach((l, b) => l.forEach(n => { const t = b * N + n.s; if (!at.has(t)) at.set(t, []); at.get(t).push(n); }));
  const times = [...at.keys()].sort((a, b) => a - b), out = new Map();
  times.forEach((t, i) => { const now = at.get(t), next = at.get(times[i + 1]), over = now[0].l - (times[i + 1] - t), slur = now.length === 1 && next?.length === 1 && next[0].n !== now[0].n && over > 0 && over <= 1; for (const n of now) out.set(n, slur ? n.l - over : n.l); });
  return out;
}
/** every player, section and setting of the script that came to nothing: ['the counter is silent'] */
function unheard(B, G, name, seeds = SEEDS) {
  const g = B.genre(name), lost = new Map(), asked = new Set(['drums', 'bass', 'chords', 'lead']);
  const miss = (what, seed) => lost.set(what, (lost.get(what) || new Set()).add(seed)), extras = (g.extras || []).map(x => ({ x, seat: B.players([x], 16)[0].name.toLowerCase()}));
  for (const e of extras) asked.add(e.seat);
  for (const s of G.read(g).form.sections || []) for (const [k, l] of Object.entries({ with: s.with, lead: s.lead, opens: s.opens })) for (const who of [].concat(l || [])) if (!asked.has(who) && !(k === 'with' && who === 'bass')) miss('a ' + s.role + ' names ' + who + ', who is not in the band', 'any');
  const refrains = extras.filter(e => e.x.plays === 'refrain').map(e => e.seat);
  for (const seed of seeds) {
    const song = B.build(null, { genre: name, seed }), M = song.band.members, bars = t => t >= 0 ? barsOf(B, song, t).map(l => l.length) : [], hears = l => l.some(Boolean);
    const at = new Map(SEATS.map((n, m) => [n, bars(M[m])])); const PIANO = /^(PIANO|LEFT HAND|RIGHT HAND)$/, hand = t => PIANO.test(song.tracks[t]?.name);
    for (const e of extras) { const t = seatOf(song, e.seat); at.set(e.seat, hand(t) ? song.tracks.map((x, i) => i).filter(hand).map(bars).reduce((a, l) => l.map((n, b) => n + (a[b] || 0)), []) : bars(t)); }
    // a piano takes the hands of whoever plays it
    const hands = song.tracks.map((t, i) => /^(PIANO|LEFT HAND|RIGHT HAND)$/.test(t.name) ? bars(i) : null).filter(Boolean), joined = n => song.band.members[SEATS.indexOf(n)] < 0 || hands.length > 0;
    const plays = { drums: Object.keys(g.drums || {}).length || g.cycle || g.timeline, bass: g.bassline || g.themes[0], chords: g.comping || g.themes[1], lead: g.melody || g.written || g.themes[2] }; for (const k of SEATS) if (typeof plays[k] === 'string' && !/[^.-]/.test(plays[k])) plays[k] = '';
    for (const [who, l] of at) if (!hears(l) && (!SEATS.includes(who) || plays[who] && !(who === 'drums' && (g.flags || []).includes('NOKIT')) && (!(g.sections || []).length || g.sections.some(s => !s.with || s.with.includes(who)))) && !(joined(who) && hands.some(hears)) && !(g.form || {}).without?.includes?.(who)) miss(who + ' never plays', seed);
    song.band.form.forEach((f, i) => {
      const part = l => l.slice(f.start, f.start + f.bars), where = 'section ' + (i + 1) + ', ' + f.role.toLowerCase();
      const rests = who => who === 'lead' && (f.own?.lead ? !f.own.lead.includes('lead') : f.role === 'SOLO') || refrains.includes(who) && ['VERSE', 'BRIDGE'].includes(f.role) && f.with.includes('lead');   // (another has the solo; a refrain waits for its chorus)
      for (const who of [...new Set([...(f.with || []), ...(f.own?.lead || [])])]) if (at.has(who) && hears(at.get(who)) && !hears(part(at.get(who))) && !rests(who)) miss(where + ': ' + who + ' is named and silent', seed);
      if (f.own?.riser && !hears(part(bars(song.tracks.findIndex(t => t.name === 'RISER'))))) miss(where + ': no riser', seed);
    });
    for (const [who, on] of Object.entries({ ...g.opens }).map(([m, v]) => [SEATS[+m], v]).concat(extras.filter(e => e.x.opens).map(e => [e.seat, e.x.opens]))) {
      const t = SEATS.includes(who) ? M[SEATS.indexOf(who)] : seatOf(song, who); if (on && t >= 0 && hears(at.get(who)) && !song.tracks[t].patterns.some(p => (p.lanes || []).some(l => l.dst === 'CUTOFF'))) miss('the filter of ' + who + ' never opens', seed);
    }
    if (g.chop && !(M[3] >= 0 && song.tracks[M[3]].patterns.some(p => p.notes.some((n, i) => p.notes.some(q => q.n === n.n && q.s === n.s + n.l && n.l <= 2))))) miss('nothing of the lead is chopped', seed);
    if (g.score) continue;
    const ask = (g.sections || []).filter(s => !(s.chance < 100)).length; if (ask && song.band.form.length < ask) miss('only ' + song.band.form.length + ' of ' + ask + ' sections are played', seed);
  }
  return [...lost].filter(([, by]) => by.has('any') || by.size > seeds.length * half).map(([w]) => w);
}

/** the chord under a moment of a bar, in half steps over the home note; `part` runs from 0 to 1 through the bar */
function chordAt(song, bar, part) {
  const halves = String(song.band.chords?.[bar] || '').split('|');
  return halves[Math.min(halves.length - 1, Math.floor(part * halves.length))].split('.').filter(Boolean).map(Number);
}
/** what a chord brings in from outside the song's own seven notes: a tune that follows it there has not left its key */
const borrowed = (chord, scale) => scale.length < 7 ? [] : chord.filter(k => !scale.includes(k));

/** who plays, where the genre is played as it was written: with the man of THE SINGERS leading it (ui/cast.json, `him`).
 * He leads only where he was marked good, and elsewhere another has his part: what a reading says of the singers is then no fault */
function written(B, name, seed) {
  const cast = B.cast(); if (!cast?.him || !B.isFactoryGenre(name)) return null;
  try { B.setCast({ ...cast, him: undefined }); return players(B, B.build(null, { genre: name, seed })); } finally { B.setCast(cast); }
}

/** each claim against each song: [{claim, made, ok}] */
function check(B, G, name, reading, seeds = SEEDS) {
  const out = [], say = (claim, made, ok, seed) => out.push({ claim, made, ok: !!ok, seed });
  for (const seed of seeds) {
    const song = B.build(null, { genre: name, seed }), P = players(B, song), N = B.pulse(song.band.meter).steps, tuned = k => song.tuning?.scale ? (k ? song.tuning.scale[k - 1] / 100 : 0) : k;
    say('tempo ' + reading.tempo.join(' to '), Math.round(song.bpm), song.bpm >= reading.tempo[0] - 0.5 && song.bpm <= reading.tempo[1] + 0.5, seed);
    const meter = G.meterOf({ meter: song.band.meter }); const free = !!song.band.free || song.band.text !== undefined && !P.some(p => p.kit);   // (a chant's words give its time)
    say('meter ' + reading.meter.join(' or '), free ? 'free' : meter, reading.meter.includes(free ? 'free' : meter), seed);
    // the tune: what the lead and the voices beside it sing and play, over the home note
    // (whoever spells the chords out, held or broken, plays no tune)
    const g = B.genre(name), spells = new Set((g.extras || []).filter(x => ['held', 'arpeggio'].includes(x.plays)).map(x => x.name.toLowerCase()));
    const under = new Set((song.band.added || []).filter(x => spells.has(x.seat)).map(x => x.track)); if (g.comping?.style) under.add(song.band.members[2]);
    const sung = P.filter(p => !p.kit && p.seat !== 1 && p.chords <= 0.1 && p.name !== 'RISER' && !under.has(p.t)), pitched = sung.filter(p => !(p.seat === 3 && song.band.cast?.voice === 'RAP')), lines = pitched.length ? pitched : sung,   // (a rapper's pitch is speech: the scale is in what the others play)
      away = b => song.band.form.find(f => b >= f.start && b < f.start + f.bars)?.own || {}, tune = (lines.length ? lines : P.filter(p => !p.kit)).flatMap(p => { const long = lengths(p.bars, N); return p.bars.flatMap((l, b) => away(b).scale ? [] : l.map(n => [((n.n - song.key - (away(b).key || 0) - (song.band.lift && b >= song.band.lift.bar ? song.band.lift.by : 0)) % 12 + 12) % 12, long.get(n), chordAt(song, b, n.s / N)])); }), all = tune.reduce((a, x) => a + x[1], 0);
    const home = B.MODES[g.mode] || B.MODES[g.subj] || [];   // (the seven notes its chords are built on)
    const parts = reading.scale.map(w => { const l = pitches(G, B, w); return l ? tune.reduce((a, [k, n, chord]) => a + (l.some(x => Math.abs(x - tuned(k)) < 0.26) || borrowed(chord, home).includes(k) ? n : 0), 0) / (all || 1) : 0; }), best = parts.indexOf(Math.max(...parts));
    if (all) say('scale ' + reading.scale.map(s => [].concat(s).join(' ')).join(' or '), Math.round(parts[best] * 100) + '% of the tune in ' + [].concat(reading.scale[best]).join(' '), parts[best] >= 0.85, seed);
    for (const [lane, steps] of Object.entries(reading.steps || {})) {
      const round = 2 ** Math.ceil(Math.log2(Math.floor(Math.max(...steps) / N) + 1)),   // (a cycle of 1, 2, 4 or 8 bars)
         from = song.band.form, hits = P.filter(p => p.kit).map(p => p.bars.map(l => l.filter(n => n.n === LANES[lane]).map(n => n.s)));
      const share = Math.max(0, ...hits.map(h => { let n = 0, ok = 0; for (const f of from) for (let b = f.start; b + round <= f.start + f.bars; b += round) { const l = h.slice(b, b + round).flatMap((x, i) => x.map(s => s + i * N)); if (!l.length) continue; ++n; if (steps.every(s => l.includes(s))) ++ok; } return n ? ok / n : 0; }));
      say(lane + ' on ' + steps.join(' '), 'in ' + Math.round(share * 100) + '% of its bars', share >= 0.6, seed);
    }
    // the rhythm its script takes from the theory shelf: every stroke of it, round after round from each section's first bar
    const id = B.genre(name).theory?.rhythm, thing = id ? Shelf.get(id) : null, by = B.genre(name).theory?.player;
    if (thing && (thing.kind !== 'timeline' || by)) {
      const x = World.fit(thing, song.meter), line = thing.kind === 'timeline', rows = World.rows(x), want = World.hits(x).filter(h => !line || h.n === 0), len = World.steps(x); let n = 0, all = 0;
      const p = P.find(q => q.kit && want.every(h => q.tr.kit?.some(d => d.name === rows[h.n])));
      if (p) for (const f of song.band.form) for (let at = 0; at + len <= f.bars * N; at += len) { const got = want.map(h => { const s = at + h.s; return p.bars[f.start + Math.floor(s / N)].some(q => q.s === s % N && p.tr.kit[q.n]?.name === rows[h.n]); }); if (!got.some(Boolean)) continue; ++all; if (got.every(Boolean)) ++n; }
      say('plays ' + thing.name, p ? 'in ' + Math.round(100 * n / (all || 1)) + '% of its rounds, by ' + p.name : 'by nobody', all && n / all >= 0.9, seed);
    }
    // a tune over one chord that is carried to another key has two: a tune with no chords under it still has none
    const heardChords = song.scenes.flatMap(s => song.progs.find(p => p.id === s.prog)?.chords || []);
    const degrees = new Set(heardChords.map(c => c.deg.toLowerCase())).size;
    const places = new Set(heardChords.map(c => c.tr === song.band.lift?.by ? 0 : c.tr || 0)).size;
    const prog = degrees < 2 && P.some(p => p.chords > 0.1) ? places : degrees, struck = P.some(p => p.chords > 0.1), many = !struck && prog < 2 ? 'none' : prog < 2 ? 'one' : prog < 6 ? 'few' : 'many';
    say('chords: ' + reading.chords, many + ' (' + prog + ')', reading.chords === many || (reading.chords === 'none' && !struck && prog < 2) || (reading.chords === 'many' && prog > 3), seed);
    const there = (l, w) => l.find(p => w.split('|').some(x => named(p, x.trim().toLowerCase()))), known = new Map();
    const asWritten = () => { if (!known.has(seed)) known.set(seed, written(B, name, seed)); return known.get(seed); };
    for (const w of reading.has) {
      const p = there(P, w), his = !p && there(asWritten() || [], w);
      say('has ' + w, p ? 'there' : his ? 'there, but for the man: ' + his.sound : 'not in ' + P.map(q => q.name + ': ' + q.sound).join(', '), p || his, seed);
    }
    for (const w of reading.lacks || []) {
      const p = there(P, w), l = p && asWritten(), his = l && !there(l, w);
      say('lacks ' + w, p ? p.name + ' plays ' + p.sound + (his ? ', for the man' : '') : 'right', !p || his, seed);
    }
  }
  for (const what of unheard(B, G, name, seeds)) say('plays all it asks for', what, false, 0);
  return out;
}

module.exports = { shape, check, lengths, unheard, players, PARTS, SEEDS };
if (require.main === module) (async () => {
  const argv = process.argv.slice(2), R = require('./genres.js'), G = require('../ui/genre-spl.js'), { band } = await import('./genre_songs.mjs'), B = band();
  const { families } = JSON.parse(fs.readFileSync(path.join(R.DIR, 'families.json'), 'utf8')), at = R.folders(), n = argv.indexOf('--family'), all = JSON.parse(fs.readFileSync(path.join(R.DIR, 'index.json'), 'utf8')).genres;
  let ids = argv.filter((a, i) => !a.startsWith('--') && (n < 0 || i !== n + 1)).map(a => at.has(a) ? a : R.slug(a)); const asked = ids.length > 0;
  if (n >= 0) { const f = families[argv[n + 1] - 1]; if (!f) throw Error('There are families 1 to ' + families.length); ids = all.filter(i => at.get(i) in f.folders); } else if (!asked) ids = all;
  const { maps, readings, genres } = await R.run(all, ids.map(i => { const m = fs.readFileSync(R.fileOf(i, at), 'utf8').match(/\bname:\s*"((?:[^"\\]|\\.)*)"/); return JSON.parse('"' + m[1] + '"'); }));
  B.setWrittenGenres([...genres.values()].map(g => Object.assign(g, B.genre(g.name) ? { family: B.genre(g.name).family, kin: B.genre(g.name).kin, x: 0, y: 0 } : { family: g.tag, kin: [], x: 0, y: 0 })));
  let bad = 0, read = 0, none = 0;
  for (const id of ids) {
    const name = [...maps.keys()].find(k => R.slug(k) === id), r = readings.get(name);
    if (!r) { ++none; if (asked || n >= 0 || argv.includes('--all')) { console.log('NO READING  ' + name); ++bad; } continue; }
    ++read; const wrong = check(B, G, name, r), by = new Map(); for (const c of wrong) by.set(c.claim, (by.get(c.claim) || []).concat(c));
    const fails = [...by].filter(([, l]) => l.some(c => !c.ok)); if (fails.length) ++bad;
    console.log((fails.length ? 'WRONG  ' : 'ok     ') + name + '  ' + by.size + ' claims'); for (const [claim, l] of asked ? by : fails) console.log('   ' + (l.every(c => c.ok) ? '  ' : 'X ') + claim + ': ' + [...new Set(l.map(c => c.made))].join(', '));
  }
  console.log(read + ' read and checked, ' + bad + ' to put right' + (none ? ', ' + none + ' of ' + ids.length + ' without a reading' : '')); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(String(e && e.stack || e)); process.exit(2); });
