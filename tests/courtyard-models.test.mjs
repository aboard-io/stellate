// Exercise short repeated plucks, firm strokes and the half-flat used by
// the Courtyard rehearsal. No reference recordings or generated song needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engine, SR, ui } from './fourth-kit.mjs';
const bank = JSON.parse(readFileSync(ui('presets/patches.json'), 'utf8'));
for (const name of ['Oud, model', 'Violin, model', 'Qanun, model']) {
  const found = (bank.patches || bank).find(p => p.name === name);
  const notes = [[0, 62, 2, 72], [2, 62, 1, 96], [3, 62, 1, 76], [4, 64, 4, 105], [9, 74, 2, 127]]
    .map(([s, n, l, v]) => ({ s, n, l, v }));
  const e = await engine({ v: 5, bpm: 60, seed: 7, key: 2,
    tuning: { name: 'Bayati', keyed: 1, scale: [100,150,300,400,500,600,700,800,900,1000,1100,1200] },
    tracks: [{ name, level: 80, mode: 0, patch: found.patch || found, patterns: [{ name: 'A', len: 16, notes }] }],
    scenes: [{ id: 's', name: 'S', pats: [0] }], sections: [{ scene: 's', bars: 1 }] });
  e.call('transport', {mode:'SONG'});
  e.call('play');
  const { L, R } = e.render(3.95);
  for (const x of [L, R]) {
    assert(x.every(v => Number.isFinite(v) && Math.abs(v) < 1), name);
    const peak = (a, b) => x.subarray(a*SR,b*SR).reduce((m,v)=>Math.max(m, Math.abs(v)), 0);
    for (const {s} of notes) assert(peak(s/4, s/4+.2) > .001, name+' attack '+s);
    assert(peak(3.8,3.9) < peak(2.25,2.75)*.01, name+' release');
  }
  // Compare the settled fundamental with the two neighbouring tempered keys.
  function strength(midi) {
    const w = 2*Math.PI*440*2**((midi-69)/12)/SR;
    let r=0, i=0;
    for(let j=1.12*SR|0; j<1.42*SR; j++) {
      r+=L[j]*Math.cos(w*j);
      i+=L[j]*Math.sin(w*j);
    }
    return Math.hypot(r,i);
  }
  assert(strength(63.5)>Math.max(strength(63),strength(64)),name+' half-flat');
  console.log('ok',name);
}
