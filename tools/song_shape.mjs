// A song's shape in a few numbers a musician can check by ear, read from its notes (docs/GOOD-SONG.md says why these).
//   piece(B, song)    a genre's song, or a printed score, as bars: bars[bar][track] = [{ s, n, l, v, o }]
//   shape(piece)      { name: number }; NAMES says what each one is, in words
import { createRequire } from 'node:module';
const { barsOf, leadOf } = createRequire(import.meta.url)('./listen/spoil.js');

export const NAMES = {
  same_again: 'bars that are an earlier bar over again, note for note (share)',
  varied_return: 'bars that come back changed: some of an earlier bar and something new (share)',
  new_late: 'bars like nothing before them in the second half of the song (share)',
  peak_at: 'where the fullest four bars are (0 the start, 1 the end)',
  build: 'how much fuller the fullest four bars are than the middling ones (doublings)',
  players_change: 'how much the number of players changes from four bars to the next (players)',
  silence: 'beats in which nobody starts a note (share)',
  chords: 'different harmonies in eight bars, on average',
  pull: 'how far the harmony goes from home and comes back, phrase by phrase (0 to 1)',
  home_at_phrase: 'four-bar phrases that end nearer home than they were (share)',
  tune_range: 'the tune\'s range (half steps, without the outer tenths)',
  tune_steps: 'moves of the tune that go to a neighbouring note (share)',
  tune_breath: 'beats in which the tune is silent (share)',
  motif_moved: 'four-note shapes of the tune that come back at another pitch (share)',
  motif_copied: 'four-note shapes of the tune that come back as they were (share)',
  answer: 'phrases of the tune that begin as the one before and end elsewhere (share)',
  room: 'how much the others play when the tune rests, against when it plays (doublings)',
  off_beat: 'accents off the beat, all but the drums (share)',
  touch: 'how unlike each other the notes\' weights are (spread, in 127ths)',
  groove_moves: 'different bars of drumming in eight (0 for no drums)',
  clash: 'long or accented notes of the tune a half step from the chord under them (share)',
  joins: 'how much further the tune and the bass leap over a bar line than inside a bar (half steps)',
  ending: 'does it end: a whole phrase, home in the bass, a long last note (0 to 1)',
};

const sum = l => l.reduce((a, b) => a + b, 0), mean = l => (l.length ? sum(l) / l.length : 0);
const spread = l => { const m = mean(l); return Math.sqrt(mean(l.map(x => (x - m) ** 2))); };
const at = (l, q) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };
const mod = (a, b) => ((a % b) + b) % b;

/** the key a printed score sounds in: the profile of Krumhansl and Kessler that fits its notes best */
function keyOf(notes) {
  const P = [[6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]], w = Array(12).fill(0);
  for (const n of notes) w[mod(n.n, 12)] += n.l;
  const m = mean(w); let best = [-9, 0, 0];
  P.forEach((p, minor) => { const q = mean(p); for (let k = 0; k < 12; ++k) { let a = 0, b = 0, c = 0; for (let i = 0; i < 12; ++i) { const x = w[mod(i + k, 12)] - m, y = p[i] - q; a += x * y; b += x * x; c += y * y; } const r = a / Math.sqrt(b * c || 1); if (r > best[0]) best = [r, k, minor]; } });
  return { home: best[1], minor: best[2] };
}

/** a printed score has no band: its bars are cut from its scenes */
function scoreBars(B, song) {
  const m = song.meter || { num: 4, den: 4 }, BN = Math.round(m.num * 16 / m.den), out = [], put = (b, t, n) => { while (out.length <= b) out.push(song.tracks.map(() => [])); out[b][t].push(n); };
  let start = 0;
  for (const sec of song.sections) {
    const pats = (song.scenes.find(x => x.id === sec.scene) || {}).pats || [], size = sec.bars * 16;
    song.tracks.forEach((tr, t) => { const p = tr.patterns[pats[t]]; if (p && p.len > 0) for (let o = 0; o < size; o += p.len) for (const n of p.notes) if (o + n.s < size) { const x = start + o + n.s; put(Math.floor(x / BN), t, { ...n, s: x % BN }); } });
    start += size;
  }
  return { BN, bars: out };
}

export function piece(B, song) {
  const drum = song.tracks.map(t => t.mode === 3); let BN, bars, beat;
  if (song.band) { const b = barsOf(B, song); BN = b.BN; bars = b.heard[0].map((_, i) => b.heard.map(t => t[i])); beat = B.pulse(song.band.meter).beat; } else { ({ BN, bars } = scoreBars(B, song)); beat = Math.max(2, Math.round(16 / (song.meter?.den || 4))); }
  while (bars.length && !bars.at(-1).some(t => t.length)) bars.pop();
  const lead = song.band ? leadOf(song, bars) : leadOf({ tracks: song.tracks }, bars), key = song.band ? { home: song.key, minor: /MIN|AEO|DOR|PHR|LOC|HARM/.test(String(song.scale)) ? 1 : 0 } : keyOf(bars.flatMap(b => b.flatMap((t, k) => (drum[k] ? [] : t))));
  return { BN, beat, bars, drum, lead, ...key, bpm: song.bpm };
}

/** how much of one bar is in another: notes at the same place, by the players both have (0 to 1) */
function alike(a, b) { let both = 0; for (const k of a) if (b.has(k)) ++both; return both / (a.size + b.size - both || 1); }

/** the tune as phrases: a rest of a beat, or a long note, ends one */
function phrases(line, beat) {
  const out = []; let l = [];
  for (let i = 0; i < line.length; ++i) {
    l.push(line[i]); const next = line[i + 1];
    if (!next || next.t - line[i].t - line[i].l >= beat || (next.t - line[i].t >= 2 * beat && l.length > 2)) { if (l.length > 2) out.push(l); l = []; }
  }
  return out;
}

export function shape(P) {
  const { BN, beat, bars, drum, lead, home, minor } = P, N = bars.length, out = {}, fours = [];
  // what comes back: each bar against every bar before it
  const said = bars.map(b => new Set(b.flatMap((t, k) => t.map(n => k + ' ' + n.s + ' ' + n.n)))), near = said.map((s, i) => { let m = 0; for (let j = 0; j < i; ++j) m = Math.max(m, alike(s, said[j])); return s.size ? m : 1; });
  out.same_again = mean(near.map(x => +(x > 0.95))); out.varied_return = mean(near.map(x => +(x > 0.3 && x <= 0.95)));
  out.new_late = mean(near.slice(Math.floor(N / 2)).map(x => +(x <= 0.3)));
  // how full: loudness times how often, four bars at a time
  for (let i = 0; i < N; i += 4) { const l = bars.slice(i, i + 4); fours.push({ at: (i + l.length / 2) / N, full: sum(l.map(b => sum(b.map(t => sum(t.map(n => (n.v / 100) ** 2)))))) / l.length, who: mean(l.map(b => b.filter(t => t.length).length)) }); }
  const top = fours.reduce((a, b) => (b.full > a.full * 1.001 ? b : a));
  out.peak_at = top.at; out.build = Math.log2(top.full / (at(fours.map(f => f.full), 0.5) || 1)); out.players_change = mean(fours.slice(1).map((f, i) => Math.abs(f.who - fours[i].who)));
  // beats: who starts a note in each
  const perBar = Math.max(1, Math.round(BN / beat)), beats = Array.from({ length: N * perBar }, () => bars[0].map(() => 0));
  bars.forEach((b, i) => b.forEach((t, k) => t.forEach(n => { beats[Math.min(beats.length - 1, i * perBar + Math.floor(n.s / beat))][k]++; })));
  out.silence = mean(beats.map(b => +!sum(b)));
  // harmony, by the half bar: which notes sound, and how much of it is outside the home chord
  const half = BN / 2, H = Array.from({ length: N * 2 }, () => Array(12).fill(0));
  bars.forEach((b, i) => b.forEach((t, k) => { if (!drum[k] && k !== lead) t.forEach(n => { for (let s = n.s; s < n.s + Math.min(n.l, BN); ++s) { const h = i * 2 + Math.floor(s / half); if (H[h]) H[h][mod(n.n - home, 12)] += n.v / 100; } }); }));
  const chord = [0, minor ? 3 : 4, 7], away = H.map(h => { const w = sum(h); return w ? 1 - sum(chord.map(c => h[c])) / w : null; }), names = H.map(h => { const w = Math.max(...h); return w ? h.map((x, i) => (x > 0.45 * w ? i : '')).filter(x => x !== '').join('.') : ''; });
  const eights = []; for (let i = 0; i < names.length; i += 16) { const l = new Set(names.slice(i, i + 16).filter(Boolean)); if (l.size) eights.push(l.size); }
  out.chords = mean(eights);
  const bows = []; for (let i = 0; i + 8 <= away.length; i += 8) { const l = away.slice(i, i + 9).filter(x => x != null); if (l.length > 5) bows.push([Math.max(...l) - Math.min(...l), +(l.at(-1) < mean(l) - 0.05)]); }
  out.pull = mean(bows.map(b => b[0])); out.home_at_phrase = mean(bows.map(b => b[1]));
  // the tune: its top line
  const line = []; bars.forEach((b, i) => { const by = new Map(); for (const n of b[lead] || []) { const was = by.get(n.s); if (!was || n.n > was.n) by.set(n.s, n); } for (const n of [...by.values()].sort((x, y) => x.s - y.s)) line.push({ t: i * BN + n.s, n: n.n, l: n.l, v: n.v }); });
  const moves = line.slice(1).map((n, i) => n.n - line[i].n), told = line.map(n => n.n);
  out.tune_range = at(told, 0.9) - at(told, 0.1); out.tune_steps = moves.filter(Boolean).length ? moves.filter(m => m && Math.abs(m) <= 2).length / moves.filter(Boolean).length : 0;
  out.tune_breath = lead < 0 ? 1 : mean(beats.map(b => +!b[lead]));
  const cells = line.slice(3).map((_, i) => { const c = line.slice(i, i + 4); return { how: c.slice(1).map((n, k) => Math.round((n.t - c[k].t)) + ':' + Math.sign(n.n - c[k].n) * Math.min(3, Math.ceil(Math.abs(n.n - c[k].n) / 2))).join(' '), on: c.map(n => n.n).join() }; });
  const seen = new Map(); let moved = 0, copied = 0; for (const c of cells) { const s = seen.get(c.how); if (s) { if (s.has(c.on)) ++copied; else ++moved; s.add(c.on); } else seen.set(c.how, new Set([c.on])); }
  out.motif_moved = moved / (cells.length || 1); out.motif_copied = copied / (cells.length || 1);
  const ph = phrases(line, beat), begins = p => p.slice(1, 4).map((n, i) => n.t - p[i].t).join(), ends = p => p.slice(-2).map(n => n.n).join();
  out.answer = mean(ph.slice(1).map((p, i) => +(begins(p) === begins(ph[i]) && ends(p) !== ends(ph[i]))));
  // the parts: do the others fill the tune's rests
  const others = b => sum(b.map((n, k) => (k === lead || drum[k] ? 0 : n))), rest = beats.filter(b => !b[lead]).map(others), play = beats.filter(b => b[lead]).map(others);
  out.room = rest.length > 3 && play.length > 3 ? Math.log2((mean(rest) + 0.25) / (mean(play) + 0.25)) : 0;
  // the groove
  const loud = bars.flatMap(b => b.flatMap((t, k) => (drum[k] ? [] : t.map(n => [n.s % beat ? 1 : 0, n.v])))), all = sum(loud.map(x => x[1])); out.off_beat = all ? sum(loud.map(x => x[0] * x[1])) / all : 0;
  out.touch = mean(bars[0].map((_, k) => spread(bars.flatMap(b => b[k].map(n => n.v)))).filter(Boolean));
  const beatsOf = bars.map(b => b.flatMap((t, k) => (drum[k] ? t.map(n => k + ' ' + n.s + ' ' + n.n) : [])).sort().join()), drums = []; for (let i = 0; i < N; i += 8) { const l = beatsOf.slice(i, i + 8).filter(Boolean); if (l.length > 3) drums.push(new Set(l).size * 8 / l.length); }
  out.groove_moves = mean(drums);
  // the tune against its chord, and the way from bar to bar
  let rub = 0, held = 0; bars.forEach((b, i) => (b[lead] || []).forEach(n => { if (n.s % beat && n.l < beat) return; const h = H[i * 2 + Math.floor(n.s / half)], pc = mod(n.n - home, 12), w = Math.max(...h); if (!w) return; ++held; if (h[pc] < 0.1 * w && Math.max(h[mod(pc + 1, 12)], h[mod(pc - 1, 12)]) > 0.4 * w) ++rub; }));
  out.clash = held ? rub / held : 0;
  const bass = bars.map(b => { const l = b.flatMap((t, k) => (drum[k] || k === lead ? [] : t)), by = new Map(); for (const n of l) { const w = by.get(n.s); if (w == null || n.n < w) by.set(n.s, n.n); } return [...by].sort((x, y) => x[0] - y[0]).map(x => x[1]); });
  const tops = bars.map((_, i) => line.filter(n => Math.floor(n.t / BN) === i).map(n => n.n)), jump = l => { const inside = l.flatMap(b => b.slice(1).map((n, i) => Math.abs(n - b[i]))), over = l.slice(1).flatMap((b, i) => (b.length && l[i].length ? [Math.abs(b[0] - l[i].at(-1))] : [])); return inside.length && over.length ? mean(over) - mean(inside) : 0; };
  out.joins = (jump(tops) + jump(bass)) / 2;
  // the end
  const final = bars.at(-1).flatMap((t, k) => (drum[k] ? [] : t)), stop = Math.max(0, ...final.map(n => n.s)), lows = final.filter(n => n.s >= stop - beat).sort((x, y) => x.n - y.n), usual = mean(bars.flatMap(b => b.flatMap((t, k) => (drum[k] ? [] : t.map(n => n.l)))));
  out.ending = lows.length ? 0.3 * +(N % 4 === 0) + 0.35 * +(mod(lows[0].n - home, 12) === 0) + 0.35 * +(Math.max(...lows.map(n => n.l)) >= 1.5 * usual) : 0;
  return out;
}
