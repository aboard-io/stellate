// The same glass, controls, hand and mixer commands as the Room. No canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import '../synth-look-data.mjs';
import { M, C, Doc, A, O, Hosts, engine, init, clone, peak } from '../hosts-kit.mjs';

const need = createRequire(import.meta.url);
window.S88Plain ||= {};
for (const name of ['music-labels', 'daw-tracks', 'mod-bar', 'kit/fx-shapes', 'kit/fx-face', 'kit/fx-labs',
  'room/synth-look-console', 'room/desk', 'room/machine', 'room/synth-panel',
  'room/synth-hand', 'room/synth', 'table/things/desk/look', 'table/things/machine/look'])
  need('../../ui/' + name + '.js');
const { S88RoomDesk: desk, S88RoomMachine: machine, S88Tabletop: T } = window;
await init(2);
Doc.load(need('../../ui/songs/six-in-a-room.json'));
C.exec('stand.all', {});
const song = M.song, types = Object.keys(M.LABS);
const cabinet = kind => A.tabletop().things.find(t => t.kind === kind);
const dense = { ...song, tracks: Array.from({ length:32 }, (_,i) =>
  ({ name:'Track ' + i, inserts:types[i] ? [M.insert({ type:types[i] })] : [] })),
  buses:Array.from({ length:16 }, (_,i) => ({ name:'Bus ' + i })) };

test('Desk has a labelled control for each mixer action or a documented exception', () => {
  const page = readFileSync('ui/daw-mixer.js','utf8'), notes = readFileSync('docs/ROOM-DESK.md','utf8');
  const ids = new Set(desk.panel(song).controls.map(q => q.command));
  // The page delegates its faders, routing and strip buttons to helpers.
  const commands = ['song.master','io.track.arm', ...['track','bus','pad'].flatMap(prefix =>
    ['level','pan','mute','solo','send','out'].map(k => prefix+'.'+k)),
    ...Array.from(page.matchAll(/act\('([\w]+\.\w+)'/g), m => m[1])];
  for (const id of commands) assert(ids.has(id) || notes.includes('`'+id+'`'), id);
  for (const q of desk.panel(song).controls) {
    const args = q.kind === 'switch' ? q.args : { ...q.args, value:q.value };
    assert(C.when(q.command,args), q.key);
  }
});
test('Desk grows in eights and the nine SPL faces have working scales and traces', () => {
  function check(p) {
    assert.equal(new Set(p.controls.map(q => q.key)).size, p.controls.length);
    for (const q of p.controls) {
      assert(q.label && q.command && q.args && Number.isFinite(q.value) && Number.isFinite(q.def), q.key);
      if (q.format) assert(q.format(q.value), q.key);
    }
  }
  for (let n = 1; n <= 48; n++) {
    const p = desk.panel({ tracks:dense.tracks.slice(0,n), buses:dense.buses.slice(0,Math.max(0,n-32)) });
    assert.equal(p.wide, Math.max(120,24+32*Math.ceil(n/8)));
    assert.equal(p.controls.filter(q => q.travel).length, n+1);
    assert(p.strips.every(q => Math.abs(q.x) <= p.wide/2-4));
    check(p);
  }
  const labs = T.stands.labs(dense);
  assert.equal(labs.length,9);
  for (const lab of labs) {
    const p = machine.panel(dense,lab), { v } = p.trace.mesh();
    assert(v.length && v.every(Number.isFinite),lab.x.type);
    const { count,stride } = M.LABS[lab.x.type];
    assert.equal(p.controls.filter(q => q.command === 'insert.param').length,9+count*stride+12);
    check(p);
  }
});

// Aim along the normal to a real plate and go through the Room's finger hit test.
function handAt(kind,command) {
  const thing = cabinet(kind), look = desk.look(kind);
  look.draw({ in(o,f) { f(); }, part() {} }, { ...thing, keep:{}, px:32 });
  const l = desk.laid.get(thing.slot).body.lies, p = l.controls.find(q => q.command === command);
  const c = Math.cos(l.roll), s = Math.sin(l.roll), said = [], calls = [];
  const line = () => ({ from:[p.x,l.y+20*c-p.z*s,l.z+20*s+p.z*c], dir:[0,-c,-s] });
  const hand = S88RoomHand.make({ table:() => ({ things:[thing] }), stand:{ line },
    mine:()=>false, chosen() { assert.fail('A control opened the case menu'); },
    room:{ pick() {}, state:{ unit:800 }, held() {} }, choose() {}, paint() {}, linger() {},
    says(xy,text) { said.push(text); },
    run(id,args,merge) {
      assert.equal(id,command);
      assert(C.when(id,args),id);
      calls.push(args);
      C.exec(id,args,{ merge });
    } });
  const ev = { pointerType:'touch', pointerId:1, preventDefault() {}, type:'pointerup' };
  return { p, calls, gesture(d = 0) {
    assert(hand.begin(ev,[0,0],false),command);
    if (d) for (const y of [d/2,d]) hand.move(ev,[0,y]);
    assert(hand.end(ev));
    assert(said.at(-1).startsWith(p.label+' '));
  } };
}
test('Desk and lab turns agree with the mixer and undo in one step', () => {
  for (const id of ['track.level','track.pan','track.eq','track.mute','track.solo','track.send',
    'bus.level','bus.pan','bus.eq','song.master','mix.width','insert.mix','insert.param','insert.bypass']) {
    Doc.load(song);
    const h = handAt(id.startsWith('insert.') ? 'machine' : 'desk',id);
    h.gesture(h.p.kind === 'switch' ? 0 : h.p.value > h.p.min+10 ? 60 : -60);
    assert.equal(Doc.history.length,1,id);
    const result = JSON.stringify(M.song);
    Doc.undo();
    assert.equal(JSON.stringify(M.song) === JSON.stringify(song),true,id);
    const args = h.calls.at(-1);
    // The mixer writes level and pan directly with g.set(path); buttons and effects use act.
    const direct = { 'track.level':['tracks',0,'level'], 'track.pan':['tracks',0,'pan'],
      'bus.level':['buses',0,'level'], 'bus.pan':['buses',0,'pan'], 'song.master':['master'] };
    if (direct[id]) Doc.dispatch([O.set(direct[id],args.value)],{ label:id });
    else C.exec(id,args);
    assert.equal(JSON.stringify(M.song) === result,true,id);
  }
  Doc.load(song);
  C.exec('track.pan',{ t:0,value:55 });
  const h = handAt('desk','track.pan');
  h.gesture(); h.gesture();
  assert.equal(M.song.tracks[0].pan,0);
});
test('The desk follows the playing lane and meter without writing to the song', () => {
  Doc.load(song);
  const look = desk.look('desk'), t = { ...cabinet('desk'), keep:{}, px:20 };
  const draw = () => look.draw({ in(o,f) { f(); }, part() {} },t);
  const was = A.playing, prior = S88DawTracks.played, peak = M.meters[0];
  try {
    M.meters[0] = .5;
    assert.equal(desk.panel(song).bars[0].hot(),S88DawTracks.meterOf(.5));
    A.playing = () => true;
    S88DawTracks.played = () => [['tracks.0.level',17.5],['tracks.0.eq.on',0],
      ['mix.consoleOn',1],['buses.0.inserts.0.p.0',43],['buses.0.inserts.0.on',0]];
    const m = { ...cabinet('machine'),keep:{},px:15 };
    desk.look('machine').draw({ in(o,f) { f(); },part() {} },m);
    const active = (face,id) => face.keep.panel.controls.find(q => q.command === id).live;
    assert.equal(active(m,'insert.param'),43);
    assert.equal(active(m,'insert.bypass'),0);
    draw();
    const fader = t.keep.body.lies.controls.find(q => q.command === 'track.level');
    assert.equal(fader.live,17.5);
    assert.equal(active(t,'track.eqOn'),0);
    assert.equal(active(t,'mix.summing'),1);
    A.playing = () => false;
    draw();
    assert.equal(fader.live,undefined);
    assert.equal(fader.value,song.tracks[0].level);
    assert.equal(Doc.history.length,0);
  } finally {
    A.playing = was;
    M.meters[0] = peak;
    S88DawTracks.played = prior;
  }
});

test('The two silent kinds leave both channels bit-identical', async () => {
  const bare = clone(song);
  const room = bare.tracks.find(t => t.host?.id === T.ID).host.state;
  room.things = room.things.filter(t => !['desk','machine'].includes(t.kind));
  const play = async s => {
    const e = await engine(Hosts.expand(s,false));
    e.call('play','SONG');
    return e.stereo(2);
  };
  const a = await play(bare), b = await play(song);
  for (const ch of ['l','r']) {
    assert(peak(a[ch]) > .001);
    assert(Buffer.from(a[ch].buffer).equals(Buffer.from(b[ch].buffer)),ch);
  }
});

test('48 strips and nine machines use at most 25 more draws per pass', () => {
  need('../../ui/table/throw-hand.js');
  Doc.load(dense);
  for (const lab of T.stands.labs(M.song)) {
    const p = machine.panel(M.song,lab);
    for (const q of p.controls) {
      const args = q.kind === 'switch' ? q.args : { ...q.args,value:q.value };
      assert(C.when(q.command,args),lab.x.type + ' ' + q.label);
    }
  }
  const things = [cabinetFrom('desk',0), ...T.stands.labs(M.song).map(({ insert },i) =>
    ({ ...cabinetFrom('machine',i+1), insert }))];
  function cabinetFrom(kind,slot) { return { kind,slot,x:0,y:0,turn:0,set:{} }; }
  let calls = 0, guests, uploads = 0, strokes = 0, bytes = 0;
  // Count at the WebGL boundary. All transforms, meshes and batching are real.
  const gl = new Proxy({
    drawElementsInstanced() { calls++; },
    bufferData() { uploads++; },
    bufferSubData() { strokes++; },
    texSubImage2D(...a) { bytes += a.at(-1).byteLength; },
  }, { get:(o,k) => o[k] || (() => ({})) });
  const batch = S88TapeBatch.make(gl);
  let frame;
  const stand = S88TableStand.make({ guests(g) { guests = g; }, mesh:batch.mesh,
    state:{ w:390, h:844, view:{ d:100,yaw:0 }, unit:1100 }, eye:() => [0,110,100],
    near(points) { frame = points; } }, T);
  const placed = T.state({ things,mics:[] });
  stand.table(placed);
  const solids = guests.solids(0,0,() => false);
  assert.equal(desk.laid.get(0).strips.length,48);
  assert.equal(desk.laid.get(9).insert,things[9].insert);
  assert(stand.goNear(0,false));
  const span = i => Math.max(...frame.map(p => p[i])) - Math.min(...frame.map(p => p[i]));
  assert(span(0) < 10 && span(1) > 19 && span(2) < 4);
  const cabinets = solids.filter(s => ['desk','machine','console.knob'].includes(s[6]?.kind));
  assert(cabinets.length > 10000);
  batch.set(cabinets,m => S88TapeMaterials.CLEAR.includes(m) || m === 101);
  batch.each(false,{ u:() => 0 }, go => go());
  batch.each(true,{ u:() => 0 }, go => go());
  console.log(cabinets.length,'parts in',calls,'draw calls per pass');
  assert(calls > 0 && calls <= 25);
  // Desk, machine, shared knobs and the glass pass. The previous
  // machine used two opaque batches (case and shared spindles).
  assert(calls <= 3+5);
  // Compare front silhouettes in the actual mesh transforms. Project
  // each triangle onto vertical scan lines at 1 cm intervals.
  const outlines = new Set();
  for (const t of placed.things.filter(t=>t.kind==='machine')) {
    const top = Array(65).fill(0);
    for (const [mesh,m,,,,,owner] of cabinets) {
      if (owner.kind!=='machine' || owner.id!==t.slot) continue;
      if (m[13]<110) continue;
      const {v,i} = mesh;
      const point = k => [0,1].map(j=>m[j]*v[k]+m[j+4]*v[k+1]+m[j+8]*v[k+2]+m[j+12]-(j ? 0 : t.x));
      for (let j=0;j<i.length;j+=3) {
        const a = point(8*i[j]), b = point(8*i[j+1]), c = point(8*i[j+2]);
        for (const [u,w] of [[a,b],[b,c],[c,a]]) {
          if (u[0]>=w[0]) continue;
          for (let x=Math.ceil(u[0]);x<w[0];x++) {
            const y = u[1]+(w[1]-u[1])*(x-u[0])/(w[0]-u[0]);
            if (Math.abs(x)<=32) top[x+32] = Math.max(top[x+32],Math.round(y));
          }
        }
      }
    }
    assert(Math.max(...top)>127 && Math.max(...top)<=155,t.insert);
    outlines.add(top.join());
  }
  assert.equal(outlines.size,types.length);
  const full = bytes, meshes = stand.parts();
  bytes = uploads = strokes = 0;
  const idle = guests.solids(0,0,() => false).filter(s =>
    ['desk','machine','console.knob'].includes(s[6]?.kind));
  batch.set(idle,m => S88TapeMaterials.CLEAR.includes(m) || m === 101);
  assert.equal(bytes+uploads+strokes,0,'no mesh or transform uploads at rest');
  bytes = uploads = 0;
  const lab = T.stands.labs(M.song).find(l => l.x.type === 'DELAYLAB');
  for (let value = 20; value < 23; value++) {
    C.exec('insert.param',{ ...lab.args,k:0,value });
    C.exec('track.level',{ t:0,value });
    const frame = guests.solids(0,0,() => false).filter(s => ['desk','machine','console.knob'].includes(s[6]?.kind));
    batch.set(frame,m => S88TapeMaterials.CLEAR.includes(m) || m === 101);
    assert.equal(stand.parts(),meshes);
    assert.equal(uploads,0);
  }
  assert(strokes && bytes > 0 && bytes < full);
  const small = [], preview = [], origin = [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
  stand.miniature('desk',origin,1,small);
  stand.miniature('machine',origin,1,preview,{ insert:lab.insert });
  assert(small.length > 50 && small.length < 150);
  assert(preview.some(row => row[0].write));
  batch.end();
  Doc.load(song);
});

test('The same cabinet follows its socket through moves and removal, in one undo', () => {
  const s = clone(need('../../ui/songs/six-in-a-room.json'));
  const fuzz = () => M.insert({ type:'FUZZLAB' });
  s.tracks[1].inserts = [fuzz(),fuzz()];
  s.tracks[2].inserts = [fuzz()];
  s.mix = { ...M.MIX_DEFAULTS(),inserts:[fuzz()] };
  s.tracks[0].kit[0].strip = { ...M.PAD_STRIP_DEFAULTS(),inserts:[fuzz()] };
  Doc.load(s);
  C.exec('stand.all',{});
  const before = JSON.stringify(M.song);
  const at = id => A.tabletop().things.find(t => t.insert === id).slot;
  const first = at('t1.0.FUZZLAB'), second = at('t1.1.FUZZLAB'), other = at('t2.0.FUZZLAB');
  const bus = at('g0.0.DELAYLAB'), pad = at('t0p0.0.FUZZLAB'), master = at('master.0.FUZZLAB');
  for (const [cmd,args,expected] of [
    ['track.move',{ from:1,to:3 },[[first,'t3.0.FUZZLAB'],[other,'t1.0.FUZZLAB']]],
    ['track.remove',{ t:0 },[[first,'t0.0.FUZZLAB'],[other,'t1.0.FUZZLAB'],[pad]]],
    ['track.remove',{ t:1 },[[first],[second],[other,'t1.0.FUZZLAB']]],
    ['bus.move',{ from:0,to:1 },[[bus,'g1.0.DELAYLAB']]],
    ['bus.remove',{ g:0 },[[bus]]],
    ['insert.move',{ t:1,slot:1,to:0 },[[first,'t1.1.FUZZLAB'],[second,'t1.0.FUZZLAB']]],
    ['insert.move',{ t:1,slot:0,toT:2,to:0 },[[first,'t2.0.FUZZLAB'],[second,'t1.0.FUZZLAB'],[other,'t2.1.FUZZLAB']]],
    ['insert.remove',{ t:1,slot:0 },[[first],[second,'t1.0.FUZZLAB']]],
    ['insert.remove',{ t:0,pad:0,slot:0 },[[pad]]],
    ['insert.remove',{ g:-1,slot:0 },[[master]]],
    ['insert.remove',{ g:0,slot:0 },[[bus]]]
  ]) {
    assert(C.when(cmd,args),cmd);
    C.exec(cmd,args);
    for (const [slot,id] of expected) {
      const t = T.at(A.tabletop(),slot);
      if (id) assert.equal(t?.insert,id,cmd+' '+JSON.stringify(args));
      else assert(!t,cmd+' '+JSON.stringify(args));
    }
    Doc.undo();
    assert(JSON.stringify(M.song) === before,cmd);
  }
  Doc.load(song);
});

test('A bank selects its first strip and every offered route is legal', () => {
  const p = desk.panel({ ...dense,tracks:[...dense.tracks,...dense.tracks.slice(0,16)] });
  const next = p.controls.find(q => q.after);
  assert.equal(next.command,'bus.select');
  next.after();
  const second = desk.panel({ ...dense,tracks:[...dense.tracks,...dense.tracks.slice(0,16)] },p.bank);
  assert.equal(second.strips.length,16);
  assert.deepEqual(second.strips[0].at,{ g:0 });
  for (const q of desk.panel(song).controls.filter(q => q.choices))
    for (const value of q.choices) assert(C.when(q.command,{ ...q.args,value }));
});

test('Room focus reaches each control, with the reading the hand uses', () => {
  need('../../ui/room/hud/focus.js');
  const focus = window.S88HudFocus;
  Doc.load(song);
  for (const t of A.tabletop().things.filter(t => ['desk','machine'].includes(t.kind))) {
    desk.look(t.kind).draw({ in(o,f) { f(); },part() {} },{ ...t,keep:{} });
    const p = desk.laid.get(t.slot).panel, seen = new Set();
    for (let i = 0; i <= (p.strips?.length || 0); i++) {
      const cabinets = focus.cabinets([t],'face:'+t.slot+':'+i,() => ({ x:0,y:0,w:44,h:44 }));
      for (const it of focus.order({ cabinets })) if (it.q && it.valueText) {
        assert(it.label);
        assert.equal(it.valueText,S88RoomHand.shown(it.q));
        seen.add(it.q);
      }
    }
    assert.equal(seen.size,p.controls.length);
  }
});

test('The desk keeps A before the first edit and a lit preset adds no undo', () => {
  Doc.load(song);
  A.U.mix.ab = null;
  const level = M.song.tracks[0].level;
  handAt('desk','track.level').gesture(35);
  assert.notEqual(M.song.tracks[0].level,level);
  handAt('desk','mix.ab').gesture();
  assert.equal(M.song.tracks[0].level,level);
  handAt('machine','insert.lab').gesture();
  const count = Doc.history.length;
  handAt('machine','insert.lab').gesture();
  assert.equal(Doc.history.length,count);
});

test('Every machine key has a clear 44 px touch target and a labeled command', () => {
  Doc.load(dense);
  const look = desk.look('machine');
  for (const lab of T.stands.labs(M.song)) {
    const t = {slot:19,kind:'machine',insert:lab.insert,keep:{}};
    look.draw({in(o,f){f();},part(){}},t);
    const p = t.keep.panel, list = p.controls;
    assert.equal(p.chips.length,4);
    const icons = list.filter(q=>q.icon);
    assert.equal(icons.length,4);
    for (const q of icons) {
      const a = window.S88SynthParts.print();
      machine.icon(a,q);
      assert(a.v.length && a.v.every(Number.isFinite),lab.insert+' '+q.label);
    }
    for (const [i,q] of list.entries()) {
      const [w,h] = q.hit;
      assert(q.command && q.label && q.args);
      assert(w*22>=44 && h*22>=44);
      for (const r of list.slice(i+1))
        assert(Math.abs(q.x-r.x)>=w+r.hit[0] || Math.abs(q.z-r.z)>=h+r.hit[1],
          lab.insert+' '+q.label+' and '+r.label);
      for (const dx of [-2,0,2]) for (const dz of [-2,0,2]) {
        const line = {from:[q.x+dx,p.pose.y-q.z-dz,p.pose.z+100.5],dir:[0,0,-1]};
        assert.equal(desk.under(t,line,true,1100)?.p,q,q.label);
      }
    }
    const cheek = {from:[30,p.pose.y,p.pose.z+100.5],dir:[0,0,-1]};
    assert.equal(desk.under(t,cheek,true,1100,true).far,100);
    assert(!desk.under(t,cheek,true,1100));
  }
  Doc.load(song);
});
test('The apparatus responds to channel signal and stops in silence and bypass', () => {
  const prior = desk.level;
  let peak = 0;
  desk.level = () => peak;
  try {
    for (const lab of T.stands.labs(dense)) {
      const p = machine.panel(dense,lab);
      const body = window.S88SynthLook.make('machine',p);
      function headAt(secs) {
        const rows = [];
        body.draw({in(o,f){f();},part(shape,mat,c,o) {
          if (o?.z < -42) rows.push([shape,o.x,o.z,o.turn,o.glow]);
        }},{secs});
        return JSON.stringify(rows);
      }
      const before = headAt(0);
      assert.equal(headAt(1),before);
      peak = .85;
      headAt(2);
      assert(headAt(2.06)!==before,lab.insert);
      p.controls[0].live = 0;
      assert.equal(headAt(3),headAt(4));
      peak = 0;
      p.controls[0].live = 1;
      assert.equal(headAt(5),headAt(6));
    }
  } finally { desk.level = prior; }
});

test('The seated band uses the song faders with room above unity',()=>{
  Doc.load(song);
  const controls = desk.panel(M.song).controls.filter(q=>q.travel);
  assert.equal(controls.length,song.tracks.length+song.buses.length+1);
  for (const q of controls) {
    const read = () => q.keys.reduce((x,k)=>x[k],M.song);
    assert.equal(q.value,read(),q.path);
    assert(q.value<q.max && q.up(q.value)<100 && q.up(100)<100,q.path);
    assert(C.exec(q.command,{...q.args,value:112}));
    assert.equal(read(),112,q.path);
    assert.equal(q.keys.reduce((x,k)=>x[k],Hosts.expand(M.song,false)),112,q.path);
    Doc.undo();
    assert.equal(read(),q.value,q.path);
  }
});
