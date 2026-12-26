// A song laid out bar by bar, and the same song spoilt in one known way: what a listener who knows music must hear.
// Both are laid out alike, so the damage is all that differs. Songs without singers only: words do not survive it.
//   layOut(B, song, { bar, bars, spoil })   spoil: null, or a name in SPOILS
'use strict';
const PART = 4; // bars in a scene

/** a small steady dice, so that a spoilt song is the same each time */
function dice(seed) { let x = seed >>> 0 || 1; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; }

/** every track's notes, bar by bar as they are heard (B.flatten), each with its timing, accent and slide kept */
function barsOf(B, song) {
  if (song.was) { const b = barsOf(B, song.was.song); return { ...b, heard: b.heard.map(t => song.was.kept.map(i => t[i])) }; } // (told once less)
  const BN = B.pulse(song.band.meter).steps, all = song.sections.reduce((n, s) => n + s.bars, 0), one = song.one || all / song.band.bars; // (one: a song laid out again here)
  const heard = song.tracks.map((tr, t) => {
    const flat = song.one ? [] : B.flatten(song, t), out = Array.from({ length: Math.round(all / one) }, () => []), taken = {}; let start = 0;
    song.sections.forEach((sec, si) => {
      const pats = (song.scenes.find(x => x.id === sec.scene) || {}).pats || [], pat = tr.patterns[pats[t]], size = Math.round(sec.bars / one) * BN;
      if (pat && pat.len > 0) for (let o = 0; o < size; o += pat.len) for (const n of B.notesAtPass(pat, Math.round(o / pat.len), { song, drum: tr.mode === 3, before: 0 })) {
        if (o + n.s >= size) continue;
        const at = start + o + n.s, bar = Math.floor(at / BN), k = taken[bar] || 0; taken[bar] = k + 1;
        out[bar].push({ ...n, s: at - bar * BN, n: (flat[bar] || [])[k]?.n ?? n.n }); // (its pitch follows the chord)
      }
      start += size;
    });
    return out;
  });
  return { BN, heard, one };
}

const SPOILS = {
  /** the bars in another order: every bar is good and nothing follows */
  shuffled(bars, say) {
    const order = [...bars.keys()];
    for (let i = order.length - 1; i > 0; --i) { const k = Math.floor(say.roll() * (i + 1)); [order[i], order[k]] = [order[k], order[i]]; }
    return order.map(i => bars[i]);
  },
  /** two bars, over and over, note for note */
  looped(bars) { return bars.map((_, i) => bars[i % 2]); },
  /** the tune a half step above its chords */
  offkey(bars, say) { return bars.map(b => b.map((t, k) => (k === say.lead ? t.map(n => ({ ...n, n: n.n + 1 })) : t))); },
  /** every note as loud as the next, exactly on the grid */
  flat(bars, say) { return bars.map(b => b.map((t, k) => t.map(n => ({ ...n, v: say.mean[k], o: 0, a: 0 })))); },
  /** it stops in the middle of a phrase */
  cut(bars) { return bars.map((b, i) => (i < bars.length - 3 ? b : b.map(() => []))); },
};

/** the track with the tune: the band's lead, if it plays here, else the highest line */
function leadOf(song, bars) {
  const says = t => bars.reduce((n, b) => n + b[t].length, 0), lead = song.band && song.band.members[3];
  if (lead >= 0 && says(lead) > 4) return lead;
  const high = song.tracks.map((t, i) => ({ i, n: says(i), p: bars.flatMap(b => b[i]).reduce((a, n) => a + n.n, 0) / (says(i) || 1), drum: t.mode === 3 }));
  return high.filter(x => !x.drum && x.n > 4).sort((a, b) => b.p - a.p)[0]?.i ?? -1;
}

function layOut(B, song, { bar = 0, bars = 16, spoil = null, seed = 1 } = {}) {
  const { BN, heard, one } = barsOf(B, song), all = song.band.bars;
  const n = Math.floor(Math.min(bars, all - bar) / PART) * PART;
  let l = Array.from({ length: n }, (_, i) => heard.map(t => (t[bar + i] || []).map(x => ({ ...x }))));
  const lead = leadOf(song, l), mean = song.tracks.map((_, k) => { const v = l.flatMap(b => b[k].map(x => x.v)); return Math.round(v.reduce((a, x) => a + x, 0) / (v.length || 1)); });
  if (spoil) l = SPOILS[spoil](l, { roll: dice(seed * 7919), lead, mean });
  const out = { ...song, one, sections: [], scenes: [] };
  if (song.tempo) { // (the rubato of these bars, from their first)
    const from = bar * one, was = song.tempo.filter(p => p.bar <= from).at(-1) || song.tempo[0];
    out.tempo = [{ ...was, bar: 0 }, ...song.tempo.filter(p => p.bar > from && p.bar < from + n * one).map(p => ({ ...p, bar: p.bar - from }))];
  }
  out.tracks = song.tracks.map(t => ({ ...t, follow: 'OFF', patterns: [] }));
  for (let at = 0; at < n; at += PART) {
    const id = 's' + (at / PART + 1), pats = out.tracks.map((t, k) => {
      const notes = l.slice(at, at + PART).flatMap((b, i) => b[k].map(x => ({ ...x, s: x.s + i * BN })));
      if (!notes.length) return -1;
      return t.patterns.push({ name: id, len: PART * BN, notes, mangles: [], lanes: [], subs: [] }) - 1;
    });
    out.scenes.push({ id, name: id, color: 'GREEN', pats, prog: song.scenes[0].prog }); out.sections.push({ scene: id, bars: Math.round(PART * one) });
  }
  return { song: out, lead, bars: n };
}
/** the song told once less: a part that has been twice does not come a third time, but for the last thing played */
function shorter(song) {
  const form = song.band.form, one = song.sections.reduce((n, s) => n + s.bars, 0) / song.band.bars, out = { ...song, sections: [] }, kept = [], tempo = []; let at = 0, put = 0;
  for (const sec of song.sections) {
    const f = form.findLast(x => x.start * one <= at + 1e-6), keep = f.nth < 2 || f === form.at(-1);
    if (keep) {
      if (song.tempo) { const was = song.tempo.filter(p => p.bar <= at).at(-1) || song.tempo[0]; tempo.push({ ...was, bar: put }, ...song.tempo.filter(p => p.bar > at && p.bar < at + sec.bars).map(p => ({ ...p, bar: p.bar - at + put }))); }
      for (let b = Math.round(at / one); b < Math.round((at + sec.bars) / one); ++b) kept.push(b);
      out.sections.push(sec); put += sec.bars;
    }
    at += sec.bars;
  }
  if (song.tempo) out.tempo = tempo;
  return Object.defineProperty(out, 'was', { value: { song, kept } }); // (its notes are read from there)
}
module.exports = { shorter, layOut, leadOf, barsOf, SPOILS };
