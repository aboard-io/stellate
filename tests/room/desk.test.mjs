// The same glass, controls, hand and mixer commands as the Room. No canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import '../synth-look-data.mjs';
import { M, C, Doc, A, O, Hosts, engine, init, clone, peak } from '../hosts-kit.mjs';

const need = createRequire(import.meta.url);
window.S88Plain ||= {};
for (const name of ['music-labels', 'daw-tracks', 'kit/fx-shapes', 'kit/fx-face', 'kit/fx-labs',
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
    assert.equal(p.controls.filter(q => q.command === 'insert.param').length,9+count*stride);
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
    S88DawTracks.played = () => [['tracks.0.level',17.5]];
    draw();
    const fader = t.keep.body.lies.controls.find(q => q.command === 'track.level');
    assert.equal(fader.live,17.5);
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
  let calls = 0, guests;
  // Count at the WebGL boundary. All transforms, meshes and batching are real.
  const gl = new Proxy({ drawElementsInstanced() { calls++; } }, { get:(o,k) => o[k] || (() => ({})) });
  const batch = S88TapeBatch.make(gl);
  let frame;
  const stand = S88TableStand.make({ guests(g) { guests = g; }, mesh:batch.mesh,
    state:{ w:390, h:844, view:{ d:100,yaw:0 }, unit:1100 }, eye:() => [0,110,100],
    near(points) { frame = points; } }, T);
  stand.table(T.state({ things, mics:[] }));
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
  batch.end();
  Doc.load(song);
});
