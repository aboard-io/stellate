// node tools/genre-effects.js [seed] [GENRE ...] > docs/GENRE-EFFECTS.tsv
// Use the same device registry and DSP cost model as the editor.
'use strict';
global.window ||= {};
require('../ui/model.js');
const M = window.S88, B = require('../ui/stellate.js');
B.setGenres(require('../ui/genres.json'));
B.usePresets({ patches: require('../ui/presets/patches.json'), kits: require('../ui/presets/kits.json') });

function inspect(song) {
  const fx = song.fx, dsp = M.dspLoad(require('../ui/os/doc/sends-to-buses.js').asBuses(song)), issues = new Set(), inserts = new Set(), lanes = new Set();
  const scenes = new Map(song.scenes.map(s => [s.id, s.pats]));
  const patterns = song.sections.map(x => scenes.get(x.scene));
  const enabled = song.tracks.map((tr, t) => !tr.mute && patterns.some(row => {
    const p = tr.patterns[row[t]];
    return p && (p.notes.length || p.subs?.length);
  }));
  // (a piano has no notes of its own: its two hands play into it, and the sound is there)
  song.tracks.forEach((tr, t) => { if (enabled[t] && tr.playsInto >= 0) enabled[tr.playsInto] = !song.tracks[tr.playsInto].mute; });
  const sends = new Set(), chains = [], pads = [], mods = new Set(), writers = new Map();
  if (dsp.bypassed) issues.add('DSP bypass');
  song.tracks.forEach((tr, t) => {
    const used = [...new Set(patterns.map(row => row[t]).filter(i => i >= 0))].map(i => tr.patterns[i]);
    const wet = new Set(), devices = [];
    if (tr.inserts.length > 3) issues.add('chain exceeds three slots');
    if (enabled[t]) tr.sends.forEach((v, i) => { if (v > 0) sends.add(i); });
    for (const p of used) {
      const seen = new Set();
      for (const l of p.lanes || []) {
        if (l.on === 0) continue;
        const d = l.dst;
        if (seen.has(d) || !M.destOf(d) || l.vals.length !== p.len ||
            l.vals.some(v => !Number.isInteger(v) || v < -1 || v > 127)) issues.add('invalid lane ' + d);
        seen.add(d);
        if (enabled[t]) lanes.add(d);
        if (['CUTOFF', 'RESONANCE'].includes(d) && !tr.patch?.filter) issues.add('filter off');
        const slot = /^INSERT (\d+) (.*)/.exec(d);
        if (slot) {
          const i = +slot[1] - 1, x = tr.inserts[i];
          if (!x?.on || !dsp.fits[t][i]) issues.add('inactive ' + d);
          if (slot[2] === 'P1' && !(x?.type === 'FILTER' && x.band === 'hp' && x.mode === 2)) issues.add('misrouted sweep');
          if (slot[2] === 'MIX' && l.vals.some(v => v > 0)) wet.add(i);
        }
        const send = /^(FX|SEND) ([ABC])/.exec(d);
        if (!send) continue;
        const i = 'ABC'.indexOf(send[2]), f = fx[i];
        if (!f?.ret || f.type === 'OFF') issues.add('silent ' + d);
        if (send[1] === 'SEND' && enabled[t] && l.vals.some(v => v > 0)) sends.add(i);
        if ((d === 'SEND A' || d === 'FX A P2') && !(M.FX_SYNC[f.type] === 'ECHO' && f.sync)) issues.add('wrong delay');
        if (d === 'SEND C' && !M.isReverbFx(f.type)) issues.add('wrong reverb');
        if (send[1] === 'FX') {
          if (new Set(l.vals).size < 2) issues.add('flat ' + d);
          if (writers.has(d) && writers.get(d) !== t) issues.add('competing writers ' + d);
          writers.set(d, t);
        }
      }
    }
    if (!enabled[t]) return;
    const hits = tr.kit?.length ? new Set(B.flatten(song, t).flat().map(x => x.n)) : null;
    for (const [i, patch] of (hits ? tr.kit : [tr.patch]).entries()) {
      if (!patch || (hits && !hits.has(i))) continue;
      for (const route of patch.mod || []) {
        if (!route.src || !route.amt) continue;
        const d = M.destId(route.dst);
        if (!M.destOf(d)) issues.add('unknown route ' + d);
        if (d && d !== 'OFF') mods.add(d);
      }
      const strip = patch.strip, all = strip?.inserts || [];
      if (strip?.sends) strip.sends.forEach((v, k) => { if (v > 0) sends.add(k); });
      for (const ins of all) if (ins?.on && ins.mix) {
        if (!B.hasInsert(ins.type)) issues.add('unknown pad insert ' + ins.type);
        pads.push((i + 1) + ' ' + patch.name + ' → ' + ins.type);
      }
    }
    tr.inserts.forEach((x, i) => {
      if (!x.on || !dsp.fits[t][i] || (!x.mix && !wet.has(i))) return;
      if (!B.hasInsert(x.type)) issues.add('unknown insert ' + x.type);
      if (x.key >= 0 && !enabled[x.key]) issues.add('silent key ' + x.type);
      inserts.add(x.type);
      devices.push(x.type);
    });
    if (devices.length) chains.push((t + 1) + ' ' + tr.sound + ' → ' + devices.join(' → '));
  });
  const order = song.fxOrder || [0, 1, 2];
  order.forEach((id, k) => {
    if (!sends.has(id) || !fx[id].feed) return;
    const next = order.slice(k + 1).find(i => fx[i].type !== 'OFF');
    if (next != null) sends.add(next);
  });
  const buses = fx.map((f, i) => sends.has(i) && f.ret && f.type !== 'OFF' ? f.type : '');
  return { buses, chains, pads, mods, inserts, lanes, issues, load: dsp.load };
}
module.exports = { inspect };
if (require.main === module) {
  const seed = Number(process.argv[2] || 7), names = process.argv.slice(3);
  const counts = { bus: {}, insert: {}, lane: {} };
  let bad = 0;
  console.log(['Genre', 'Style', 'Seed', 'A', 'B', 'C', 'Active insert chains', 'Lane destinations', 'DSP', 'Problems', 'Pad inserts', 'Modulation destinations'].join('\t'));
  for (const name of (names.length ? names : B.genres().map(g => g.name)).sort()) {
    const song = B.build(null, {genre: name, seed});
    const { buses, chains, pads, mods, inserts, lanes, issues, load } = inspect(song);
    for (const [kind, keys] of Object.entries({ bus: new Set(buses.filter(Boolean)), insert: inserts, lane: lanes })) {
      for (const k of keys) counts[kind][k] = (counts[kind][k] || 0) + 1;
    }
    if (issues.size) ++bad;
    console.log([name, song.band.style, seed, ...buses, chains.join(' / '), [...lanes].sort().join(', '), load, [...issues].join(', ') || '—', pads.join(' / '), [...mods].sort().join(', ') || '—'].join('\t'));
  }
  console.error(JSON.stringify(counts), 'genres with problems', bad);
  if (bad) process.exitCode = 1;
}
