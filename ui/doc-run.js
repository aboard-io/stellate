// What a document's cells need to run, apart from any page: the REPL's lines on a song of their own, and the order the cells
// run in, each keeping its result until something it hangs on changes. The reader (doc-page.js) and the manual's test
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
    applyPreset: (t, p) => { put(s.tracks[t].mode === 3 ? [O.set(['tracks', t, 'kit'], clone(p.kit || p.pads))] : [O.set(['tracks', t, 'patch'], { ...clone(p.patch || p), name: p.name })]); },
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
      if (!r && c.cell.lang === 'repl') { const base = from || await empty(); r = await repl(c.src, base.song, base.at, await o.shelf()); r.own = {}; }
      if (!r) { const f = p.facts; r = await o.run(f.run, { song: from && from.song, at: from && from.at, vars, defs, uses: p.libs.filter(l => !f.libs.includes(l)), values: c.values }); if (r.ok) { r.own = {}; for (const n of f.makes) if (r.defs[n]) r.own[n] = r.defs[n]; } }
      r.from = from; r.key = key; if (keyOf(i) === key) { k.key = key; k.result = r; if (o.live()) o.show(i, r); } return r;
    })();
    k.busy = { key, job }; try { return await job; } finally { if (k.busy && k.busy.job === job) k.busy = null; }
  }
  return { made, replan, keyOf, plan: () => plan, kept: i => slot(i) };
}
root.S88DocRun = { repl, book };
})(typeof window !== 'undefined' ? window : globalThis);
