// What a document's cells need to run, apart from any page: the REPL's lines on a song of their own, and the order the cells
// run in, each keeping its result until something it hangs on changes. The reader (doc-cells-plane.js) and the manual's test
// (tests/manual.test.mjs) use the same. Defines S88DocRun.
(function (root) {
'use strict';
const clone = v => JSON.parse(JSON.stringify(v));

/** the REPL's lines, run on a copy of a song. shelf: { patches, kits }, the presets it can load */
async function repl(src, song, at, shelf) {
  const O = root.S88Ops, E = root.S88Edits, S = root.S88Schema, { patches, kits } = shelf, out = [], past = []; let s = clone(song), track = at.track, sec = at.section, own = null, why = '', bad = '';
  const put = ops => { const next = O.applyAll(s, clone(ops)), errs = S && S.validate ? S.validate(next) : []; if (errs.length) { why = errs[0]; return false; } past.push(s); s = next; return true; };
  const eng = root.S88Repl.create({
    song: () => s, activeTrack: () => track, setActiveTrack: t => { track = Math.max(0, Math.min(s.tracks.length - 1, t)); own = null; }, selectedSec: () => sec, setSelectedSec: k => { sec = k; own = null; },
    activePat: ti => { if (own != null) return own; const t = s.tracks[ti == null ? track : ti], p = (E.sceneOf(s, sec) || { pats: [] }).pats[ti == null ? track : ti]; return p === -1 ? -1 : t && t.patterns[p] ? p : 0; }, setActivePat: p => { own = p; },
    isPlaying: () => false, togglePlay() {}, setTab() {}, clearLog() {}, previewNote() {}, hearNotes() {}, dispatch: ops => put(ops), lastDocError: () => why,
    undo: () => (past.length ? (s = past.pop(), 'last edit') : null), redo: () => null, historyLen: () => past.length, collapseHistory: from => { past.length = Math.min(past.length, from + 1); },
    tunings: () => (root.S88D && root.S88D.TUNINGS) || [], presets: () => (s.tracks[track].mode === 3 ? kits : patches), presetNamed: n => root.S88Library.named(s.tracks[track].mode === 3 ? kits : patches, n),
    applyPreset: (t, p) => { put(s.tracks[t].mode === 3 ? [O.replaceSound(['tracks', t, 'kit'], clone(p.kit || p.pads))] : [O.replaceSound(['tracks', t, 'patch'], { ...clone(p.patch || p), name: p.name })]); },
  });
  const lines = src.split('\n');
  for (let i = 0; i < lines.length; ++i) {
    const l = lines[i].trim(); if (!l || l[0] === '#') continue;
    await eng.run(l, (kind, text) => { if (kind === 'err') bad = bad || String(text); else out.push([kind === 'in' ? 'in' : 'out', String(text)]); });
    if (bad) return { ok: false, error: bad, line: i + 1, log: out };
  }
  return { ok: true, song: s, at: { track, section: sec }, vars: new Map(), defs: {}, out: [], log: out, cmds: ['repl'] };
}

/** the cells of a document, run in order. o: { cells() -> [{ cell, src, values }], libs: name -> what its functions do, run (S88Songs.cell),
 *  shelf() -> the presets, live() -> still wanted, show(i, result) } */
function book(o) {
  const C = root.S88DocCells, kept = []; let plan = [], blank = null; const slot = i => kept[i] || (kept[i] = { key: '', result: null, busy: null });
  const replan = () => { plan = C.plan(o.cells().map(c => ({ ...c.cell, src: c.src })), root.S88Spl.parse, n => o.libs[n] || new Map()); };
  const keyOf = i => { const c = o.cells()[i]; return C.hash(c.src + '\u0000' + JSON.stringify(c.values) + '\u0000' + plan[i].libs.join() + '\u0000' + plan[i].needs.map(keyOf).join()); };
  const empty = async () => blank || (blank = await o.run('song.init'));
  /** the cell's result: what is kept if nothing it hangs on has changed, else made again (what it needs first) */
  async function made(i) {
    const c = o.cells()[i], k = slot(i), key = keyOf(i); if (k.key === key) return k.result; if (k.busy && k.busy.key === key) return k.busy.job;
    const job = (async () => {
      const p = plan[i], vars = new Map(), defs = {}; let bad = null;
      for (const n of p.needs) { const r = await made(n); if (!r.ok) { bad = { ok: false, line: 0, error: 'Cell ' + (n + 1) + ' has to run first, and it has a mistake: ' + r.error, out: [] }; break; } if (Object.values(p.names).includes(n) || p.needs.some(m => Object.values(plan[m].names).includes(n))) { for (const [a, v] of r.vars) if (plan[n].facts.makes.has(a)) vars.set(a, v); Object.assign(defs, r.own); } }
      const from = p.from >= 0 && !bad ? await made(p.from) : null; let r = bad;
      if (!r && c.cell.lang === 'repl') { const base = from || await empty(); r = await repl(c.src, base.song, base.at, await o.shelf()); r.media = base.media; r.own = {}; }
      if (!r) { const f = p.facts; r = await o.run(f.run, { tests: true, song: from && from.song, media: from?.media, at: from && from.at, vars, defs, uses: p.libs.filter(l => !f.libs.includes(l)), values: c.values }); if (r.ok) { r.own = {}; for (const n of f.makes) if (r.defs[n]) r.own[n] = r.defs[n]; } }
      r.from = from; r.key = key; if (keyOf(i) === key) { k.key = key; k.result = r; if (o.live()) o.show(i, r); } return r;
    })();
    k.busy = { key, job }; try { return await job; } finally { if (k.busy && k.busy.job === job) k.busy = null; }
  }
  return { made, replan, keyOf, empty, plan: () => plan, kept: i => slot(i) };
}
// ---- what of a cell can be heard. Most of the manual's examples build a sound, a rack, an effect or a list of notes and write no
// song: they are heard on a short phrase. Those that only set or say something are not, and their button says Run
const LINE = [[0, 48, 4, 100], [4, 55, 4, 92], [8, 60, 4, 96], [12, 64, 4, 92], [16, 55, 4, 96], [20, 60, 4, 92], [24, 67, 6, 100]], same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const written = s => !!s && s.tracks.some(t => (t.patterns || []).some(p => p.notes && p.notes.length) || (t.clips || []).length);
/** a phrase in the part of track T that plays first: notes [step, note, length, loudness] */
function phrased(song, t, notes) {
  const s = clone(song), tr = s.tracks[t], sc = s.scenes.find(x => x.id === (s.sections[0] || {}).scene) || s.scenes[0]; let k = tr.patterns.findIndex(p => p.mangles && p.mangles.length || p.lanes && p.lanes.length); if (k < 0) k = Math.max(0, sc.pats[t] == null ? 0 : sc.pats[t]);
  const p = tr.patterns[k]; if (!p) return null; sc.pats[t] = k; const end = Math.max(...notes.map(n => n[0] + n[2])); if (p.len < end) p.len = Math.min(128, Math.ceil(end / 16) * 16);
  p.notes = notes.filter(n => n[0] < p.len).map(([a, n, l, v]) => ({ s: a, n, l: Math.min(l, p.len - a), v, p: 100, c: 0, r: 1, o: 0 })); tr.mute = 0; return s;
}
/** a song whose parts play what was written in it: a pattern just written may be in none of them yet */
function played(s) {
  const sc = k => s.scenes.find(x => x.id === s.sections[k].scene), at = (tr, i) => (tr.patterns || [])[(sc(i[1]) || { pats: [] }).pats[i[0]]];
  if (s.tracks.some((tr, t) => (tr.clips || []).length || s.sections.some((_, k) => ((at(tr, [t, k]) || {}).notes || []).length))) return s;
  const q = clone(s), first = q.scenes.find(x => x.id === q.sections[0].scene); q.tracks.forEach((tr, t) => { const k = tr.patterns.findIndex(p => p.notes && p.notes.length); if (k >= 0) { first.pats[t] = k; tr.mute = 0; } }); return q;
}
/** whether a track has something to sound with */
const able = tr => tr.mode === 3 ? (tr.kit || []).length > 0 : !!tr.patch && window.S88.layers(tr.patch).some(o => o.type !== 'OFF');
/** the drums that were changed, one after another; the whole kit, as a beat */
function hits(kit, was) {
  const l = (kit || []).map((p, i) => i).filter(i => !was || !same(kit[i], was[i])), pads = l.length ? l : [0]; if (pads.length <= 4 && ((kit[pads[0]] || {}).ops || []).some(o => o.type === 'BUILT')) return [0, 16].map((x, i) => [x, pads[i % pads.length], 14, 118]); // (an instrument may have to be blown or bowed: held)
  if (pads.length <= 4) return Array.from({ length: 8 }, (_, i) => [i * 4, pads[i % pads.length], 3, 104]);
  const at = (re, d) => { const i = kit.findIndex(p => re.test(String(p.name || '').toUpperCase())); return i < 0 ? Math.min(d, kit.length - 1) : i; }, K = at(/KICK|BASS DR|^BD|BOOM/, 0), S = at(/SNARE|CLAP|^SD|RIM/, 1), H = at(/HAT|HH|SHAK/, 2);
  return [0, 16].flatMap(o => [[0, K], [6, K], [8, K], [4, S], [12, S], ...[0, 2, 4, 6, 8, 10, 12, 14].map(x => [x, H])].map(([x, n]) => [o + x, n, 1, 104]));
}
/** the song in which a cell's result is heard, or null. r: the result; base: the song it went on from, or an empty one; last: its last value */
function heard(r, base, last) {
  const s = r && r.ok && r.song, was = r && r.from && r.from.song || base; if (!s || !was) return null;
  if (last != null && typeof last === 'object') {
    const C = root.S88DocCells, l = Array.isArray(last) ? last : Array.isArray(last.notes) ? last.notes : null, kind = l && C.shape(l), t = kind === 'notes' && s.tracks[0].mode !== 3 ? 0 : -1;
    if (t >= 0) { const n = l.map(x => [+x.s || 0, Math.round(+x.n), Math.max(1, +x.l || 2), Math.min(127, +x.v || 96)]).filter(x => x[1] >= 0 && x[1] < 128 && x[0] < 128); if (n.length) return phrased(base, 0, n); }
  }
  if (same(s, was)) return null; if (written(s)) return played(s);
  // (the first sound that was made or changed: its instrument, its drums, its effects)
  const HEARD = ['patch', 'kit', 'inserts', 'sends', 'mode', 'zones'], t = s.tracks.findIndex((x, i) => { const w = was.tracks[i]; return x.mode !== 4 && (!w || HEARD.some(k => !same(x[k], w[k])) || x.patterns.some((p, j) => !same(p, w.patterns[j]))); });
  if (t >= 0 && s.tracks[t].mode === 3 && was.tracks[t] && same(s.tracks[t].kit, was.tracks[t].kit) && !same(s.tracks[t].patch, was.tracks[t].patch)) { const q = clone(s); q.tracks[t].mode = 0; return able(q.tracks[t]) ? phrased(q, t, LINE) : null; } // (an instrument made on the drums' track: heard as itself)
  if (t >= 0) return !able(s.tracks[t]) ? null : phrased(s, t, s.tracks[t].mode === 3 ? hits(s.tracks[t].kit, was.tracks[t] && was.tracks[t].kit) : LINE);
  // (a bus: the phrase is sent to it; the last effects: it goes through them anyway)
  const f = (s.buses || []).findIndex((x, i) => !same(x, (was.buses || [])[i])), one = s.tracks.findIndex(x => x.mode !== 4); if (one < 0) return null; const tune = s.tracks[one].mode === 3 ? hits(s.tracks[one].kit) : LINE;
  if (f >= 0 || !same(s.mix, was.mix) || !same(s.tuning, was.tuning)) { const q = phrased(s, one, tune); if (q && f >= 0) q.tracks[one].sends = s.buses.map((_, i) => (i === f ? 80 : (q.tracks[one].sends || [])[i] || 0)); return q; }
  if (s.tracks[one].mode === 3) return null; const M = root.S88;
  if (!same(s.progs, was.progs)) { const p = s.progs.find((x, i) => !same(x, was.progs[i])); let at = 0; const n = p ? p.chords.slice(0, 8).flatMap(c => { const a = at, l = Math.max(4, Math.min(32, (c.beats || 4) * 4)); at += l; if (M.octave(s)) return M.spellChord(c, [], 48, s.key, s.scale, s).map(n => [a, n, l, 92]); const q = M.chordPcs(c, s.key, s.scale); return q ? q.tones.map(i => [a, 48 + q.root + i, l, 92]) : []; }).filter(x => x[0] < 128) : []; return n.length ? phrased(s, one, n) : null; }
  return null;
}
root.S88DocRun = { repl, book, heard, written, played };
})(typeof window !== 'undefined' ? window : globalThis);
