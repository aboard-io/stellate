// S88_ENGINE_DIR=build/mine node tests/table/automaton.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { standard, start, song, instrument, change, table, T, rms, peak, note, same, SR } from './harness.mjs';
import { play, band } from './room.test.mjs';

standard('automaton', { silent: {} });
const make = instrument('automaton');
const pose = e => e.status().tabletop.things[0].slice(3);
const rings = e => T.more(e.status().tabletop, 0).slice(0,44);
const held = (dials, key = 48) => start(make(dials), {note:key});

// Independent lossless transmission-line prediction. From the open end,
// propagate imaginary pressure and real volume velocity to the closed reed.
// The lip end correction is 8r/3π. A zero of velocity is a resonance.
function modes(bytes) {
  assert.equal(bytes.length, 44);
  // At 96 kHz a 17.5 cm tube spans 47 full travelling sections and
  // a fractional reed delay. Sample the drawing at those section centres.
  const rings = bytes.map(x => (x/64)**2), found = [], dx = 35000/96000;
  const a = Array.from({length:47}, (_,i) => {
    const x=(i+.5)*43/47, j=Math.floor(x);
    return rings[j]+(rings[j+1]-rings[j])*(x-j);
  });
  let last = 1;
  for (let f=5; f<3200 && found.length<2; f+=5) {
    const k = 2*Math.PI*f/35000, c = Math.cos(k*dx), s = Math.sin(k*dx);
    let p = -k*.85*Math.sqrt(a.at(-1)/Math.PI)/a.at(-1), u = 1;
    for (let i=a.length-1; i>=0; --i) [p,u] = [c*p - s*u/a[i], c*u + s*p*a[i]];
    u += Math.tan(k*(17.5-a.length*dx))*p*a[0];
    if (last*u < 0) found.push(f);
    last = u;
  }
  return found;
}
// The low key samples the envelope every 46 Hz. Undo the reed's spectral
// tilt before looking for local peaks, independently of the predicted pair.
function peaks(x) {
  const hz = 440*2**(-39/12), levels = [];
  for(let h=1; h*hz<2400; ++h) {
    let re=0, im=0;
    // Measure before the weight starts rocking and spreads the harmonics.
    for(let i=0; i<10560; ++i) {
      const a = x[i+3360]*(1-Math.cos(2*Math.PI*i/10560)), w = 2*Math.PI*h*hz*i/SR;
      re += a*Math.cos(w); im += a*Math.sin(w);
    }
    levels.push(Math.hypot(re,im)*h**1.5);
  }
  // Select the two strongest maxima below the third resonance. The reed
  // itself has a small peak near the fifth harmonic.
  return levels.flatMap((v,i) => v>levels[i-1] && v>levels[i+1] ? [i] : [])
    .sort((a,b)=>levels[b]-levels[a]).slice(0,2).sort((a,b)=>a-b).map(i=>Math.round((i+1)*hz));
}

test('the first two peaks follow the drawn tube, the jaw and the tongue', async () => {
  async function pair(VOWEL, JAW=0, BACK=0) {
    const e = await held({VOWEL,JAW,BACK},30), audio = e.render(.29), want = modes(rings(e)), got = peaks(audio.L);
    console.log({VOWEL,JAW,BACK,want,got});
    assert.equal(want.length,2);
    for(let i=0;i<2;i++) assert(Math.abs(want[i]-got[i]) < Math.max(55,want[i]*.05), 'peak '+(i+1));
    return got;
  }
  const ah = await pair(0);
  for(let i=1;i<5;++i) await pair(i);
  assert((await pair(0,1))[0] > ah[0]);
  assert((await pair(1,.6))[0] > (await pair(1,-.6))[0]+120);
  assert((await pair(1,0,.6))[1] > (await pair(1,0,-.6))[1]+250);
});

function line() {
  const s = song(make(), {notes:[[2,48,4],[7,52,6]]});
  s.tracks[0].patterns[0].notes.forEach((n,i)=>n.w=['see','me'][i]);
  return s;
}
test('the drum leads the beat, S hisses high, M shuts the lips, pegs lift out', async () => {
  const e = await play(line());
  e.render(.17);
  const hiss = e.render(.07);
  assert.equal(pose(e)[11],31);
  assert(rms(hiss)>.0001);
  e.render(.025);
  assert.equal(pose(e)[11],11);
  const vowel = e.render(.1);
  // First differences weight power by 4 sin²(π f / rate).
  const high = ({L}) => Math.sqrt(L.reduce((s,x,i)=>s+(x-(L[i-1]??x))**2,0)/L.reduce((s,x)=>s+x*x,0));
  console.log('S and Ee, difference / signal', high(hiss), high(vowel));
  assert(high(hiss)>.5 && high(hiss)>high(vowel)*3);
  assert(rms(hiss)<rms(vowel)*.2);
  e.render(.475);
  assert.equal(pose(e)[11],26); assert(pose(e)[3]>.45); assert(rings(e).at(-1)<=1);
  const s = line(), host = s.tracks[0].host;
  host.state = T.acts.unpin(host.state,{slot:0,step:0});
  const bare = await play(s); assert(peak(bare.render(.24))<1e-5);
  const fast = line(); fast.tracks[0].host.state.things[0].set.CRANK = 40;
  const hurry = await play(fast); hurry.render(.24); assert.equal(pose(hurry)[11],11);
  same((await play(line())).render(2), (await play(line())).render(2,[32,256,64,128]));
});

test('settled pitch, weight runs down and the bellows refill', async () => {
  for (const key of [45,57,67]) {
    const e = await held({},key), cents = 100*(note(e.render(.32),.09)-key);
    console.log('key',key,'cents',cents);
    assert(Math.abs(cents)<5, key+' missed by '+cents);
  }
  const e = await start(make(), {notes:[[0,48,64],[70,50,4]]});
  const a = e.render(7.9);
  assert(note(a,6.8)<47.9); assert(rms(a,7.7*SR)<1e-5);
  assert.equal(pose(e)[2],0); e.render(.65); assert(pose(e)[2]>.95);
  assert(rms(e.render(.45))>.02);
});

test('each catch lets go once, the damage can be kept and mended', async () => {
  const strike = e => e.call('tabletopThrow',0,0,0,[0,0,202],[0,0,-390]);
  const safe = await held({WEAR:0}); safe.render(.2);
  assert(strike(safe)); safe.render(.43); assert.equal(pose(safe)[6],0);
  const e = await held({VOWEL:2}); e.render(.2);
  for (const mask of [1,3,7,15]) {
    assert(strike(e));
    e.render(.43); assert.equal(pose(e)[6],mask);
  }
  assert.deepEqual(e.call('tabletopWorn',0,0,0),[12,60,1,13,60,1,14,60,1,15,60,1]);
  change(e,T.acts.mend(make({VOWEL:2}),{slot:0})); e.render(.2); assert.equal(pose(e)[6],0);
  const sing = async (what,VOWEL) => {
    const s = make({VOWEL}), x = await start(what ? T.acts.wear(s,{slot:0,what,how:1}) : s,{note:48});
    const a = x.render(.5);
    return {x,a,r:rings(x)};
  };
  const open = await sing(null,0), ee = await sing(null,2);
  const jaw = await sing('jaw',2);
  assert.deepEqual(jaw.r,open.r); same(jaw.a,open.a);
  assert((await sing('ring',0)).r[28] < open.r[28]*.5);
  const bent = await sing('ring',2);
  assert(bent.r[28] < ee.r[28]*.5);
  const nasal = await sing('flap',2); assert(pose(nasal.x)[3]>.6);
  const split = await sing('bellows',2); assert(rms(split.x.render(2),1.8*SR)<1e-5);
  for (const q of [jaw,bent,nasal,split]) {
    const diff = q.a.L.reduce((s,x,i)=>s+(x-ee.a.L[i])**2,0);
    assert(Math.sqrt(diff/q.a.L.length) > rms(ee.a)*.005);
  }
});

test('two open mouths answer, then fall silent',async()=>{
  const s = table([['automaton',-27,0,{HEARS:100}],['automaton',27,0,{HEARS:100},180]],[],{room:{w:500,d:500,h:300,walls:'GLASS',mix:100}});
  const e=await play(band(s,[{slot:0,notes:[[0,48,4]]}]));
  const a=e.render(.4); assert(peak(a)<2 && rms(a)>.001);
  assert(e.status().tabletop.things[1][0]>0);
  e.render(4); assert(peak(e.render(1))<.0001);
});

test('a treadle pumps the lung through teeth or a belt, a cam works the jaw', async () => {
  for (const belt of [false,true]) {
    const s = table([['automaton'], ['flywheel',belt ? 65 : 26.4,0,{SPEED:100},90], ['out',-60,0]],
      [[0,0,2,0,100,0], ...(belt ? [[1,0,0,0,100,1]] : [])]);
    assert.equal(T.trains(s)[0].root,1);
    assert.equal(!!T.trains(s)[0].belt,belt);
    const e = await start(s,{note:48});
    assert(rms(e.render(8),7.5*SR)>.02);
    assert(pose(e)[2]>.9);
  }
  const s = table([['automaton'],['cam',-43,0,{THROW:100}],['flywheel',-40,-48,{SPEED:100}]],[[2,0,1,0,100,1]]);
  assert.equal(T.leans(s,s.things[1]).key,'JAW');
  const e = await start(s,{note:48});
  e.render(.05); assert(pose(e)[7]<.05);
  const shut = rings(e);
  e.render(.35); assert(pose(e)[7]>.9); assert.notDeepEqual(rings(e),shut);
});

test('three untied starts, and the same round twice through the microphones', async () => {
  const {room} = await import('../room/machine.mjs');
  const m = await room();
  for (const preset of ['recital','encore','round-of-three']) {
    m.fresh();
    assert((await m.did('room.use',{preset})).ok);
    const s = m.table();
    assert.equal(s.strings.length,0); assert.equal(s.room.mix,100);
    assert.equal(s.things.length,preset==='round-of-three'?3:1);
    if (preset==='encore') assert.equal(s.thrown.length,6);
    else {
      const parts = m.M.song.tracks.filter(t=>t.host?.id==='stand');
      assert.equal(parts.length,s.things.length);
      for(const t of parts) assert.equal(t.patterns[0].notes[0].w,'Are');
    }
  }
  const a = await play(m.M.song), b = await play(m.M.song);
  const first = a.render(6);
  assert(rms(first,5.5*SR)>.01);
  assert.notDeepEqual(first.L,first.R);
  same(first,b.render(6,[32,128,256,64]));
  for(let i=0;i<3;++i) assert.equal(T.more(a.status().tabletop,i).length,50);
});


test('the silent section, the sounded bore and the moving leather agree',async()=>{
  const {drawn} = await import('./drawn.mjs');
  const mouths = [];
  for(let VOWEL=0; VOWEL<5; ++VOWEL) {
    const thing = make({VOWEL}).things[0], preview = T.asWorn(thing);
    const e = await start(make({VOWEL}));
    e.render(.4);
    const r = rings(e);
    assert.equal(preview.more.length,44);
    assert(r.every((n,j)=>Math.abs(preview.more[j]-n)<=1));
    const parts = drawn('automaton',{...preview,set:thing.set,pins:thing.pins});
    assert(parts.reduce((n,p)=>n+p.faces.length/3,0)<26000);
    const pads=parts.filter(p=>p.name==='fold');
    assert.equal(pads.length,88);
    const top = p => Math.max(...p.points.map(q=>q[1]));
    const bottom = p => Math.min(...p.points.map(q=>q[1]));
    for(let j=0;j<44;++j) {
      const gap=bottom(pads[2*j+1])-top(pads[2*j]);
      assert(Math.abs(gap-8*preview.more[j]/(64*Math.sqrt(Math.PI)))<.001);
    }
    const lips=parts.filter(p=>p.name==='lip');
    mouths.push(top(lips[0])-bottom(lips[1]));
  }
  assert(mouths[0]>mouths[1] && mouths[1]>mouths[2] && mouths[3]>mouths[4]);
});

test('the weight begins rocking late, deepens as the bellows empty and moves the bore',async()=>{
  const e=await held({VOWEL:1});
  const span=xs=>Math.max(...xs)-Math.min(...xs);
  const sample=n=>Array.from({length:n},()=>{
    e.render(.02);
    return [pose(e)[5]*100,rings(e)[26],T.more(e.status().tabletop,0)[46]];
  });
  const first=sample(13);
  assert(span(first.map(q=>q[0]))<6);
  e.render(.6);
  const early=sample(30);
  e.render(3.5);
  const late=sample(30), depth=q=>span(q.map(x=>x[0]))/2;
  console.log('early and late cam depth in cents',depth(early),depth(late));
  assert(depth(early)>12 && depth(late)>depth(early)+4 && depth(late)<32);
  assert(span(late.map(q=>q[1]))>=2 && span(late.map(q=>q[2]))>200);
});

test('one cam returns to a held key',async()=>{
  const e=await start(make(),{notes:[[0,48,10],[2,55,3]]});
  e.render(.4); assert(Math.abs(pose(e)[5]-55)<.1);
  e.render(.5); assert(Math.abs(pose(e)[5]-48)<.4);
});

test('a resting brick depresses the leather until removed',async()=>{
  const s=make(), at=make();
  at.thrown=[['brick',0,0,0,201.25,0,0,0,1]];
  const e=await start(at,{note:48}), plain=await held({});
  for(const t of [e,plain]) t.render(.4);
  assert(rings(e)[22]<.5*rings(plain)[22]);
  change(e,s);
  for(const t of [e,plain]) t.render(.5);
  assert.deepEqual(rings(e),rings(plain));
});

test('a blow rings the case and dents the throat without changing the written pitch',async()=>{
  for(const [x,z,part] of [[0,198,1],[0,108,2],[-10,198,4],[-17,198,8]]) {
    for(const speed of [75,390]) {
      const e=await held({});
      e.render(.3);
      const side = z < 135;
      assert(e.call('tabletopThrow',0,0,0,side?[x,-21.5,z]:[x,0,z+3.6],
        side?[0,speed,0]:[0,0,-speed]));
      const impact=e.render(.04);
      assert(peak(impact)>.01);
      assert(Math.abs(pose(e)[5]-48)<.2);
      assert.equal(pose(e)[6],speed===390?part:0);
      e.render(.085);
      assert(Math.abs(pose(e)[5]-48)<.2);
      const after=e.render(1);
      assert(rms(after,.9*SR)>.001);
      const plain=await held({}); plain.render(1.425);
      assert.notDeepEqual(rings(e),rings(plain));
    }
  }
});

test('the head lifts with pitch, the shoe marks the beat and the knees and shutters give on intake',async()=>{
  const {drawn} = await import('./drawn.mjs');
  const notes = [[0,67,8,116],[18,43,6,60]], e = await start(make(),{notes});
  const frame = dt => {
    e.render(dt);
    const parts = drawn('automaton',{told:pose(e),more:T.more(e.status().tabletop,0)});
    return (name,i=0) => parts.filter(p=>p.name===name)[i].points;
  };
  const hi = (p,d=1) => Math.max(...p.map(q=>q[d])), height = p => hi(p)-Math.min(...p.map(q=>q[1]));
  const beat=frame(.51), high=frame(.27), breath=frame(.27), low=frame(1.4);
  assert(hi(beat('clog',1))>hi(high('clog',1))+1);
  assert(hi(high('lip'))>hi(low('lip'))+2);
  assert(hi(high('chest'))>hi(breath('chest')));
  assert(hi(breath('knee'),2)>hi(high('knee'),2)+2);
  assert(height(breath('bulb'))<height(high('bulb'))*.5);
  const split = await start(T.acts.wear(make(),{slot:0,what:'bellows',how:1}),{notes});
  split.render(1.8);
  assert(pose(split)[2]>.9 && pose(split)[2]<.99);
  assert(rms(split.render(.75),Math.round(.55*SR))>.001);
});
