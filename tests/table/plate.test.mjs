import test from 'node:test';
import assert from 'node:assert/strict';
import {standard, table, start, peak, rms, same, SR, T, H, engine, db, swing} from './harness.mjs';
import {band, play} from './room.test.mjs';

// A seek cannot replay the track audio that drove the sheet. Check its free tail separately.
standard('plate',{air:true});

async function driven(set, wired=true) {
  // A zero send to Way out isolates the pickups from the dry snare.
  const s=table([['snare',-110,0],['plate',0,0,set],['out',110,0]],
    [...(wired?[[0,0,1,0,65]]:[]),[1,0,2,0,90],[0,0,2,0,0]],{from:'KEYS',chosen:0,cloth:1});
  return (await start(s,{notes:[[0,38,1,110]]})).render(1);
}

test('the two pickups sample different positions on the same vibrating sheet',async()=>{
  const a=await driven({}), b=await driven({LEFT:50});
  const delta=k=>Math.sqrt(a[k].reduce((sum,v,i)=>sum+(v-b[k][i])**2,0)/SR);
  // There is a little crossfeed at the stereo master.
  assert(delta('L')>.01 && delta('L')>5*delta('R'));
  assert(rms(a,SR*.65)>50*rms(await driven({DAMP:100}),SR*.65));
  assert.equal(peak(await driven({DRIVE:0})),0);
});

test('two pressure samples can excite the suspended plate without wiring',async()=>{
  const a=await driven({HEARS:100},false), b=await driven({},false);
  assert(a.L.some((v,i)=>Math.abs(v-b.L[i])>.001));
});

// Second differences put the weight on the short waves. Compare absolute
// levels too, so just losing bass cannot pass for a bloom.
function treble(b,from,to) {
  let power=0;
  for (const x of [b.L,b.R]) for(let i=from*SR+2;i<to*SR;i++)
    power+=(x[i]-2*x[i-1]+x[i-2])**2;
  return Math.sqrt(power/(2*(to-from)*SR));
}

test('a felt head makes contact, then the short waves rise with the blow',async()=>{
  const s=table([['plate',0,0,{DAMP:2}],['out',110,0]],[[0,0,1,0]],{from:'KEYS'});
  const hit=async v=>(await start(s,{notes:[[0,52,1,v]]})).render(1.5);
  const soft=await hit(12), felt=await hit(25), steel=await hit(127);
  const bloom=b=>treble(b,.3,.5)/treble(b,.04,.12);
  assert(rms(felt,0,.01*SR)>2*rms(felt,.04*SR,.12*SR));
  assert(bloom(felt)>1.5 && bloom(felt)>2*bloom(soft));
  assert(treble(felt,1.2,1.5)>treble(felt,.3,.5)*.2);
  assert(treble(steel,.04,.12)>50*treble(felt,.04,.12));
});

test('a steady felt roll builds body without a motor pulse or sustained bright buzz',async()=>{
  // Keep the clock rigid so variations in the player's bounce cannot hide a fault.
  const s=table([['plate',0,0,{DAMP:2}],['out',110,0]],[[0,0,1,0]],{from:'KEYS'});
  const notes=Array.from({length:30},(_,i)=>[i+1,50+i%5,1,25]);
  const a=(await start(s,{notes,bpm:150})).render(3.2);
  assert(rms(a,SR,2*SR)>1.4*rms(a,.1*SR,.2*SR));
  const body=rms(a,.4*SR,2.7*SR);
  assert(treble(a,.4,2.7)<.005*body);
  const ms=SR/1000;
  const envelope=Array.from({length:2300},(_,i)=>rms(a,(400+i)*ms,(401+i)*ms));
  for (const hz of [10,20,30]) assert(swing(envelope,hz,1000)<.1,`${hz} Hz pulse`);
});

test('the driver favours long waves over the pitched middle of the sheet',async()=>{
  const b=await driven({});
  let slope=0;
  const from=.04*SR, to=.4*SR;
  for(const x of [b.L,b.R]) for(let i=from;i<to;i++) slope+=(x[i]-x[i-1])**2;
  const hz=SR/(2*Math.PI)*Math.sqrt(slope/(2*(to-from)))/rms(b,from,to);
  assert(hz<320, String(hz));
});

test('Steel and felt loads both players and retains all placements and connections', async()=>{
  const p=T.START.find(p=>p.id==='plate-room'), s=T.state(p);
  for (const t of p.things) {
    const q=T.at(s,t.slot);
    assert.equal(t.x,q.x); assert.equal(t.y,q.y);
  }
  assert.equal(s.strings.length,2);
  const go=async blocks=>(await play(band(s,p.players))).render(1,blocks);
  const a=await go([128]);
  assert(rms(a)>.001 && peak(a)<2);
  same(a,await go([11,73,128,49]),2e-6);
});

test('Steel and felt leaves headroom and the wires settle through the last chimes',async()=>{
  const p=T.START.find(p=>p.id==='plate-room');
  const song=band(T.state(p),p.players,{bpm:p.brings.bpm});
  // The harness disables the limiter. Undo the master fader for the peak.
  Object.assign(song.mix,{monoBass:0,consoleOn:0,dither:0});
  const e=await play(song), first=e.render(5.5);
  const tail=Array.from({length:10},()=>{
    const b=e.render(.25);
    assert(e.status().tabletop.things[0][9]<.05,'snare wire lift');
    return b;
  });
  assert(db(Math.max(peak(first),...tail.map(peak))/(song.master*.013))<-3);
  assert(rms(tail.at(-1))<rms(first)*.02);
  const dry=T.state(p);
  T.at(dry,1).set.DRIVE=0;
  const air=(await play(band(dry,p.players,{bpm:p.brings.bpm}))).render(5.5);
  assert(rms(air)>.0001 && rms(first)>3*rms(air));
});

for (const rate of [44100,48000,96000]) for (const distance of [0,40,100,400]) {
  test(`open plate feedback dies at ${rate} Hz, ${distance ? distance+' cm facing' : 'own pickup'}`,async()=>{
    const set={DAMP:0,HEARS:100,DRIVE:100};
    const state=table([['plate',0,0,set],distance?['plate',distance,0,set,180]:['out',100,0]],
      distance?[]:[[0,0,1,0]],{from:'KEYS',bars:8});
    const players=(distance?[0,1]:[0]).map(slot=>({slot,notes:[[0,60,1,12]]}));
    const song=H.expand(band(state,players,{bpm:100}),false);
    if (!distance) {
      // The editor rejects a self-wire. Exercise the native reader directly.
      const insert=song.tracks[0].inserts[0], spec=JSON.parse(insert.tabletop);
      spec.strings.push([0,0,0,0,100,0]);
      insert.tabletop=JSON.stringify(spec);
    }
    const e=await engine(128,rate);
    assert.equal(e.call('setSong',JSON.stringify(song)),true);
    e.call('transport',{mode:'SONG'}); e.call('play');
    const first=e.render(1), middle=e.render(3), last=e.render(4);
    const a=rms(first), b=rms(middle,2*rate), c=rms(last,3*rate);
    assert(a>1e-5 && b<a*.2 && c<a*.005,[a,b,c].map(db).join(', '));
    assert(Math.max(peak(first),peak(middle),peak(last))<.5);
  });
}

test('a send keeps the snare on its stand and in the pair, Way out bypasses pair mix',async()=>{
  const p=T.START.find(p=>p.id==='plate-room');
  const render=async (mix,mute,drive,level)=>{
    const s=T.state({...p,room:{...p.room,mix}});
    T.at(s,1).set.DRIVE=drive;
    return (await play(band(s,[{...p.players[0],more:{level}}],{room:{mute}}))).render(1);
  };
  assert(rms(await render(0,1,100,80))>.001);
  assert(rms(await render(100,0,0,0))>.001);
  const wire=await render(0,0,100,0);
  assert(rms(wire)>.001);
  const both=await render(100,0,100,0), dry=await render(100,0,0,0);
  for (const k of ['L','R']) both[k].forEach((v,i)=>both[k][i]=v-dry[k][i]);
  same(wire,both,2e-6);
});

test('a freely struck sheet repeats exactly across block boundaries and comes to rest',async()=>{
  const s=table([['plate',0,0,{DAMP:0}],['out',110,0]],[[0,0,1,0]],{from:'KEYS',chosen:0,bars:8});
  const go=()=>start(s,{notes:[[0,52,1,120],[1,68,1,30]],bpm:100});
  const a=await go(), b=await go();
  const first=a.render(2);
  assert(peak(first)>.01);
  same(first,b.render(2,[11,73,128,49]));
  a.render(11);
  assert.equal(peak(a.render(.2)),0);
});

test('the plate and cabinet read from left to right when facing +X',async()=>{
  const {drawn,Stand}=await import('./drawn.mjs');
  const magnets=drawn('plate').filter(p=>p.name==='magnet');
  for(const [j,dial] of ['LEFT','DRIVER','RIGHT'].entries()){
    const zs=magnets[j].points.map(p=>p[2]), z=(Math.min(...zs)+Math.max(...zs))/2;
    const d=T.dial(T.kind('plate'),dial);
    assert(Math.abs(z-(75-1.5*T.meant(d,d.rest)))<.001);
  }
  const rack=Stand.LOOKS.rack, knob=rack.shapes(Stand.K).knob;
  const xs=knob.v.filter((_,i)=>i%8===0);
  assert(Math.abs(Math.min(...xs))<.001 && Math.abs(Math.max(...xs)-2.3)<.001);
  const ticks=[];
  rack.draw({part:(name,m,c,pos)=>{if(name==='tick') ticks.push(pos);}},
    {px:10,units:[{p:[0,50],mix:100}]});
  assert.equal(ticks.length,3);
  assert(ticks[0].z>5 && ticks[1].z>ticks[2].z);
  assert(ticks[0].roll>0 && ticks[2].roll<0 && ticks.every(t=>!t.tip));
});
