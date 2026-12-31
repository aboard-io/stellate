// Exercise short repeated plucks, firm strokes and the half-flat used by
// the Courtyard rehearsal. No reference recordings or generated song needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engine, SR, ui } from './fourth-kit.mjs';
/** @typedef {{ ops: { cons?: number, pos?: number, posY?: number, damp?: number, snap?: number }[], player?: number, instrument?: { controls: { expression: number } } }} ModelPatch */
/** @type {{ patches?: { name: string, patch?: ModelPatch }[] } | { name: string, patch?: ModelPatch }[]} */
const bank = JSON.parse(readFileSync(ui('presets/patches.json'), 'utf8'));
const list = Array.isArray(bank) ? bank : (bank.patches ?? []);
for (const name of ['Oud, model', 'Violin, model', 'Qanun, model']) {
  const found = list.find(p => p.name === name);
  const patch = found?.patch ?? found;
  const notes = [[0, 62, 2, 72], [2, 62, 1, 96], [3, 62, 1, 76], [4, 64, 4, 105], [9, 74, 2, 127]]
    .map(([s = 0, n = 62, l = 1, v = 80]) => ({ s, n, l, v }));
  const e = await engine({ v: 5, bpm: 60, seed: 7, key: 2,
    tuning: { name: 'Bayati', keyed: 1, scale: [100,150,300,400,500,600,700,800,900,1000,1100,1200] },
    tracks: [{ name, level: 80, mode: 0, patch, patterns: [{ name: 'A', len: 16, notes }] }],
    scenes: [{ id: 's', name: 'S', pats: [0] }], sections: [{ scene: 's', bars: 1 }] });
  e.call('transport', {mode:'SONG'});
  e.call('play');
  const { L, R } = e.render(3.95);
  for (const x of [L, R]) {
    assert(x.every(v => Number.isFinite(v) && Math.abs(v) < 1), name);
    /** @param {number} a @param {number} b */
    const peak = (a, b) => x.subarray(a*SR,b*SR).reduce((m,v)=>Math.max(m, Math.abs(v)), 0);
    for (const {s} of notes) assert(peak(s/4, s/4+.2) > .001, name+' attack '+s);
    assert(peak(3.8,3.9) < peak(2.25,2.75)*.01, name+' release');
  }
  // Compare the settled fundamental with the two neighbouring tempered keys.
  /** @param {number} midi */
  function strength(midi) {
    const w = 2*Math.PI*440*2**((midi-69)/12)/SR;
    let r=0, i=0;
    for(let j=1.12*SR|0; j<1.42*SR; j++) {
      const s = L[j] ?? 0;
      r+=s*Math.cos(w*j);
      i+=s*Math.sin(w*j);
    }
    return Math.hypot(r,i);
  }
  assert(strength(63.5)>Math.max(strength(63),strength(64)),name+' half-flat');
  console.log('ok',name);
}

// Live input has no written duration. The performer must respond immediately
// and repeat deterministically, including after a player's lift.
for (const name of ['Oud, model', 'Violin, model', 'Qanun, model']) {
  /** @param {boolean} enabled */
  const live = async enabled => {
    const raw = list.find(p => p.name === name)?.patch;
    assert.ok(raw);
    const patch = structuredClone(raw);
    if (!enabled) {
      patch.player = 0;
      if (patch.instrument) patch.instrument.controls.expression = 0;
    }
    const e = await engine({ v:5, bpm:60, seed:7, tracks:[{name, mode:0, level:80, patch}] });
    const run = [];
    for (const key of [62,64,65,62]) {
      e.call('noteOn',0,key,90);
      const x = e.render(.14).L;
      assert(x.every(Number.isFinite) && x.some(v => Math.abs(v)>.001), name);
      run.push(x);
      e.call('noteOff',0,key);
      e.render(.045);
    }
    return run;
  };
  const a = await live(true);
  assert.deepEqual(a, await live(true));
  assert.notDeepEqual(a[1], (await live(false))[1]);
}

// Keep the played D fixed and move only the unplayed fifth. The change
// must reach the bridge, and vanish with sympathetic coupling disabled.
/** @param {number} fifth @param {number} coupling */
async function ring(fifth, coupling) {
  const found = list.find(p => p.name === 'Qanun, model');
  const raw = found?.patch;
  assert.ok(raw);
  const patch = structuredClone(raw);
  if (patch.ops[0]) patch.ops[0].cons = coupling;
  const e = await engine({ v:5, bpm:60, seed:7, key:2,
    tuning:{name:'Probe', keyed:1, scale:[100,150,300,400,500,600,fifth,800,900,1000,1100,1200]},
    tracks:[{name:'Probe',level:80,mode:0,patch,patterns:[{name:'A',len:16,notes:[]}]}] });
  e.call('noteOn',0,62,88);
  return e.render(.8).L.slice();
}
for (const coupling of [0,100]) {
  const a = await ring(700,coupling), b = await ring(650,coupling);
  assert(a.some(v => Math.abs(v) > .001));
  const difference = a.reduce((d,x,i) => Math.max(d,Math.abs(x-(b[i] ?? 0))),0);
  assert(coupling ? difference > 1e-6 : difference === 0, 'sympathetic fifth, difference '+difference);
}

// An equal-force scale should not disappear across a bridge resonance.
{
  const raw = list.find(p => p.name === 'Qanun, model')?.patch;
  assert.ok(raw);
  const patch = structuredClone(raw);
  if (patch.ops[0]) Object.assign(patch.ops[0],{pos:46,posY:73,damp:62,snap:56});
  const notes = [62,64,65,67,69,70,72,74].map((n,i)=>({s:i*4,n,v:88,l:3}));
  const e = await engine({v:5,bpm:60,seed:7,key:2,
    tuning:{name:'Bayati',keyed:1,scale:[100,150,300,400,500,600,700,800,900,1000,1100,1200]},
    tracks:[{name:'Probe',mode:0,level:80,patch,patterns:[{name:'A',len:32,notes}]}],
    scenes:[{id:'s',name:'S',pats:[0]}],sections:[{scene:'s',bars:2}]});
  e.call('transport',{mode:'SONG'});
  e.call('play');
  const {L} = e.render(8);
  const levels = notes.map((_,i)=>10*Math.log10(L.subarray(i*SR,(i+.2)*SR).reduce((sum,v)=>sum+v*v,0)));
  const spread = Math.max(...levels)-Math.min(...levels);
  assert(spread<7,'qanun attack spread in dB '+spread);

  // After the nail transient the first two harmonics should carry
  // the pitch. A sustained shelf of upper harmonics sounds like brass.
  const ratios = notes.map(({n},i)=>{
    const hz = 440*2**(((n===64?63.5:n)-69)/12);
    /** @param {number} h */
    function energy(h) {
      const w = 2*Math.PI*hz*h/SR;
      let re=0, im=0;
      for(let j=0;j<SR/5;j++){
        const v=(L[i*SR+Math.round(.24*SR)+j] ?? 0)*(1-Math.cos(10*Math.PI*j/SR));
        re+=v*Math.cos(w*j);
        im+=v*Math.sin(w*j);
      }
      return re*re+im*im;
    }
    return [3,4,5,6,7,8].reduce((sum,h)=>sum+energy(h),0)/(energy(1)+energy(2));
  });
  const mean = ratios.reduce((a,b)=>a+b,0)/ratios.length;
  assert(mean<.25,'sustained upper harmonic energy ratio '+mean);

}

// A short-window pitch estimate misses a slow beat between the three
// strings. Follow the half-flat fundamental against a fixed oscillator
// through the body of a held note, independent of the starting phase.
{
  const raw = list.find(p => p.name === 'Qanun, model')?.patch;
  assert.ok(raw);
  const patch = structuredClone(raw);
  if (patch.ops[0]) Object.assign(patch.ops[0],{pos:46,posY:73,damp:62,snap:56});
  const e = await engine({v:5,bpm:60,seed:7,key:2,
    tuning:{name:'Bayati',keyed:1,scale:[100,150,300,400,500,600,700,800,900,1000,1100,1200]},
    tracks:[{name:'Held',mode:0,level:80,patch}]});
  e.call('noteOn',0,64,88);
  const {L} = e.render(4);
  const w = 2*Math.PI*440*2**((63.5-69)/12)/SR;
  /** @param {number} start */
  function phase(start) {
    let re=0, im=0;
    for(let j=0;j<SR/5;j++){
      const n=Math.round(start*SR)+j;
      const x=(L[n] ?? 0)*(1-Math.cos(10*Math.PI*j/SR));
      re+=x*Math.cos(w*n);
      im-=x*Math.sin(w*n);
    }
    assert(Math.hypot(re,im)>1,'audible fundamental');
    return Math.atan2(im,re);
  }
  const initial=phase(.5);
  for(let i=1;i<=16;i++){
    const delta=phase(.5+i*.2)-initial;
    assert(Math.cos(delta)>Math.cos(Math.PI/9),'held qanun phase drift '+delta);
  }
}
