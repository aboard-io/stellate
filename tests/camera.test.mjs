// What a camera in the room sees, reckoned (ui/room/camera.js): no picture is drawn here. node tests/camera.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ui = f => new URL('../ui/' + f, import.meta.url), require = createRequire(import.meta.url);
const ctx = vm.createContext({ console, setTimeout, clearTimeout, performance, S88L10n: require(ui('lib/l10n/index.js').pathname) }); ctx.window = ctx;
for (const f of ['model.js', 'os/doc/ops.js', 'os/doc/names.js', 'os/music/automata.js', 'os/doc/sub-life.js', 'os/doc/sub-types.js', 'os/doc/schema.js', 'os/doc/edits.js', 'table/things.js', 'table/solid.js', 'os/core/rack-tracks.js', 'os/core/hosts.js', 'os/core/tabletop.js', 'room/camera.js']) vm.runInContext(readFileSync(ui(f), 'utf8'), ctx, { filename: f });
/** @typedef {[number,number,number]} Point
 * @typedef {{slot:number,turn:number,x:number,y:number}} Thing
 * @typedef {{eye:Point,to:Point,lens:number,yaw:number,tilt:number,roll:number,rig:{shoulder:Point},on:Thing}} Pose
 * @typedef {{cameras:Record<number,Pose>,told:{things:number[][]}}} Picture
 * @typedef {{snapshot(frame:number):Picture,turned(slot:number,pos:number):number,thing(slot:number):Thing,
 *   pose(t:Thing,pos:number):Pose,spot(t:Thing,p:Point):Point,cameras():Thing[],state:{things:Thing[]},
 *   value(t:Thing,key:string,pos:number):number,raw(t:Thing,key:string,pos:number):number}} TableView
 * @typedef {{from(s:object,options?:object):TableView,at(song:object):TableView,live():{on:TableView},
 *   frameAt(beat:number,bpm:number):number,beatOf(frame:number,bpm:number):number,
 *   stands(t:{slot:number,posed?:Thing}):{eye:Point,face:number,yaw:number,tilt:number,roll:number},
 *   taking:{by:number},gl:()=>object}} Camera
 * @typedef {{id:string,name:string,things:Thing[],strings:number[][]}} Start
 * @typedef {{START:Start[],state(input:object):Start,kind(id:string):{dials:{id:string}[]},
 *   at(s:Start,n:number):Thing,trains(s:Start):Record<number,{jam:boolean}>}} Tables
 * @param {vm.Context} page
 * @returns {asserts page is vm.Context & {S88RoomCamera:Camera,S88Tabletop:Tables}}
 */
function loaded(page) { assert.ok(page.S88RoomCamera && page.S88Tabletop); }
loaded(ctx);
const C = ctx.S88RoomCamera, T = ctx.S88Tabletop, near = (a, b, by = 1e-6, m = '') => assert(Math.abs(a - b) <= by, `${a} is not ${b} ${m}`), plain = x => JSON.parse(JSON.stringify(x));
const table = (things, more = {}) => T.state({ things: things.map(([slot, kind, x, y, set = {}, turn = 0]) => ({ slot, kind, x, y, turn, set })), strings: [], ...more });
const AT = slot => (slot + 1) / 64 * 100, LFO = { shape: 0, div: 0, rate: 90, phase: 0, depth: 100 }, all = q => plain({ ...q, on: null });

test('a camera keeps a subject centred inside the stops', () => {
  for (const [x, y] of [[80, 0], [-120, 60], [10, -150]]) {
    const at = C.from(table([[0, 'camera', 0, 0, { AIM: AT(1), HIGH: 8 }], [1, 'pegwheel', x, y]])), t = at.thing(1), p = at.snapshot(0).cameras[0];
    assert.ok(p); assert.equal(p.on.slot, 1); near(p.to[0], t.x); near(p.to[1], t.y);
  }
  const p = C.from(table([[0, 'camera', 0, 0, {}, 90]])).snapshot(0).cameras[0]; assert.ok(p); near(p.to[0], p.eye[0], 1e-6); assert(p.to[1] > p.eye[1], 'pointed at nothing it looks the way it stands');
});

test('film has 25 pictures a second from the first beat, at any tempo', () => {
  for (const bpm of [60, 97, 120, 173.5]) { assert.equal(C.frameAt(0, bpm), 0); for (const f of [1, 24, 25, 1000, 99999]) { const b = C.beatOf(f, bpm); near(b * 60 / bpm, f / 25, 1e-6); assert.equal(C.frameAt(b, bpm), f); assert.equal(C.frameAt(b + 0.03 * bpm / 60, bpm), f); } }
});

test('a snapshot is a matter of the song and its number: played, jumped to and gone back to are the same', () => {
  const s = table([[0, 'camera', 0, 0, { AIM: AT(1), BOOM: 50, LAZY: 40 }], [1, 'pegwheel', 100, 40], [2, 'pane', -60, 0]], { gestures: [[0, 'ROUND', [0, 20, 16, 80, 40, 10]]] }), o = { bpm: 97, lfos: [LFO], sways: [[0, 'HIGH', 1, 25], [2, 'COLOUR', 1, 50]] };
  const played = C.from(s, o), way = []; for (let f = 0; f < 200; ++f) way.push(all(played.snapshot(f)));
  for (const f of [199, 3, 77, 150]) assert.deepEqual(all(C.from(s, o).snapshot(f)), way[f]);
  const eye = way.map(q => q.cameras[0].eye), glass = way.map(q => q.table.things[2].set.COLOUR); assert(eye.some(p => Math.abs(p[2] - eye[0][2]) > 3), 'the LFO moves it'); assert(eye.some(p => Math.abs(p[0] - eye[0][0]) > 10), 'the lane moves it');
  assert(Math.max(...glass) - Math.min(...glass) > 30, 'glass is given to the picture with the colour the LFO has taken it to'); assert.equal(way[0].table.chosen, -1, 'nothing is chosen on film');
});

test('every dial of the camera and of glass can be moved by a lane and by an LFO, and stays within its ends', () => {
  let n = 0; for (const kind of ['camera', 'pane', 'glasswheel', 'mirror', 'prism', 'lens', 'kaleidoscope']) for (const d of T.kind(kind).dials) {
    const one = (more, o) => { const s = table([[0, kind, 0, 0]], more), at = C.from(s, o); return p => at.raw(s.things[0], d.id, p); };
    const lane = one({ gestures: [[0, d.id, [0, 0, 8, 50, 9, 60]]] }); near(lane(8), 50, 1e-6, kind + ' ' + d.id); near(lane(8.5), 55, 1e-6); near(lane(0), 0); const sway = one({}, { lfos: [LFO], sways: [[0, d.id, 1, 100]] }), l = Array.from({ length: 200 }, (_, i) => sway(i)); assert(Math.max(...l) > Math.min(...l), kind + ' ' + d.id); assert(l.every(v => v >= 0 && v <= 100)); ++n;
  } assert(n > 30);
});

test('its lens goes to the eyepiece of a kaleidoscope, and looks down the tube wherever it stands and is turned', () => {
  for (const [x, y, turn] of /** @type {const} */ ([[0, 0, 0], [40, -30, 70], [-90, 10, 200]])) {
    // Set the foot on the eyepiece side so the pan stop is clear.
    const a = turn * Math.PI / 180;
    const at = C.from(table([[0, 'camera', x - 110*Math.sin(a), y + 110*Math.cos(a), { AIM: AT(1), THROUGH: 100, PAN: 80 }], [1, 'kaleidoscope', x, y, {}, turn]])), p = at.snapshot(5).cameras[0], t = at.thing(1), front = at.spot(t, [0, 27, 14]);
    assert.ok(p);
    const d = [0, 1, 2].map(i => p.to[i] - p.eye[i]), l = Math.hypot(...d), e = front.map((v, i) => v - p.eye[i]), along = e.reduce((n, v, i) => n + v * d[i] / l, 0); near(along, 17, 1e-6); near(Math.hypot(...e), 17, 1e-6, 'the eyepiece is in the middle of the picture');
  }
});

test('its arm goes round with the wheel that drives it, a turn for so many of the wheel', () => {
  const start = T.START.find(p => p.id === 'glass-crane'); assert.ok(start);
  const s = T.state(start), at = C.from(s, { bpm: 120 }), cam = at.cameras()[0]; assert.ok(cam); assert(T.trains(s)[cam.slot], 'the belt drives it');
  const way = Array.from({ length: 640 }, (_, i) => at.pose(cam, i / 2.5)), a = way.map(p => Math.atan2(p.eye[1] - p.rig.shoulder[1], p.eye[0] - p.rig.shoulder[0])); assert(a.some(v => v > 2) && a.some(v => v < -2), 'all the way round'); for (const p of way) near(Math.hypot(p.eye[0] - p.rig.shoulder[0], p.eye[1] - p.rig.shoulder[1]), at.value(cam, 'BOOM', 0), 1e-6);
});

test('the six tables that show it are whole, have few words, and each has a film', () => {
  const mine = T.START.filter(p => /^glass-(crane|noon|wheel|dark|tube|behind)$/.test(p.id)); assert.equal(mine.length, 6);
  for (const p of mine) { const s = T.state(p); assert.equal(s.things.length, p.things.length, p.id); assert.equal(s.strings.length, p.strings.length, p.id); for (const t of p.things) { const q = T.at(s, t.slot); assert(Math.hypot(q.x - t.x, q.y - t.y) < 0.5, p.id + ' ' + t.kind + ' stands where it was put'); } assert(p.name.length <= 40, p.name); assert.equal(C.from(s).cameras().length, 1, p.id); const j = Object.entries(T.trains(s)).filter(([, q]) => q.jam); assert.equal(j.length, 0, p.id + ' jams'); }
});

test('a wheel of panes never flashes: from 2.4 panes a second its colours are one', () => {
  vm.runInContext(readFileSync(ui('room/optics-kit.js'), 'utf8'), ctx); const K = ctx.S88OpticsKit, at = passes => [K.runs({ told: [0, passes / 6 * 44, 3], rim: { steps: 44 } }, 6), K.runs({ told: [0, 0], rim: { steps: 44, pace: passes / 6 * 44 } }, 6)];
  for (const v of [0, 0.6, 1.2]) for (const f of at(v)) near(f, 0); for (const v of [2.4, -2.4, 3, 40]) for (const f of at(v)) near(f, 1); assert(K.STEADY < 3);
});

test('four finders share the picture and the Room pose at walls, on a path and aiming at each other', async () => {
  const page = vm.createContext({console, S88Tabletop:T, setTimeout:()=>0, clearTimeout() {},
    document:{createElement:()=>({getContext:()=>({drawImage(){}})})},
    S88RoomParts:{load:async()=>{}}, S88TableStand:{make:()=>({})},
    S88TapeRoom:{make:()=>({gl:{isContextLost:()=>false},table(){}})}});
  page.window=page;
  for(const f of ['room/camera.js','room/camera-film.js']) vm.runInContext(readFileSync(ui(f),'utf8'),page);
  loaded(page);
  /** @param {vm.Context} w @returns {asserts w is vm.Context & {S88RoomFilm:{film(ref:string):{opened:Promise<void>},preview(slot:number):object}}} */
  function ready(w) { assert.ok(w.S88RoomFilm); }
  ready(page);
  const camera=page.S88RoomCamera, film=page.S88RoomFilm;
  let frame=0;
  const seen=new Map();
  camera.gl=()=>({take(/** @type {object} */ room,/** @type {object} */ picture,/** @type {object} */ eye) {
    assert.ok(room);
    seen.set(camera.taking.by,{picture,eye});
  }});
  for(const PATH of [0,100]) {
    const shafts=Object.fromEntries(['ROUND','ELBOW','SHOULDER','PAN','TILT','ROLL']
      .flatMap(k=>[[k+'FROM',AT(24)],[k+'RATE',100]]));
    const cams=Array.from({length:4},(_,i)=>[i,'camera',i%2?260:-260,i<2?210:-210,
      {...shafts,BOOM:100,EXTEND:100,HEAD:100,LAZY:PATH?100:50,PATH,AIM:AT((i+1)%4)},i*90]);
    const obstacles=Array.from({length:20},(_,i)=>[4+i,'monitor',i%5*80-160,Math.floor(i/5)*80-120]);
    const state=table([...cams,...obstacles,[24,'mainspring',0,200]],{room:{w:600,d:500,h:300},
      gestures:cams.map((_,i)=>[i,'ROUND',Array.from({length:300},(_,j)=>[j,j%100]).flat()])});
    const song={bpm:120,tracks:[{host:{id:'tabletop',state}}]};
    page.S88={song,heardSteps:()=>frame*8/25};
    const on=camera.live().on;
    assert.equal(on.state.things.length,25);
    await Promise.all(cams.map((_,i)=>film.film('camera:'+i).opened));
    const cameras=on.cameras();
    const run=()=>{
      const picture=on.snapshot(frame);
      for(const t of cameras) {
        film.preview(t.slot);
        const stand=camera.stands(t), eye=picture.cameras[t.slot];
        assert.ok(eye);
        assert.equal(seen.get(t.slot).picture,picture);
        assert.equal(seen.get(t.slot).eye,eye);
        near(stand.yaw+stand.face,eye.yaw); near(stand.tilt,eye.tilt); near(stand.roll,eye.roll);
        const world=on.spot(t,stand.eye);
        for(let j=0;j<3;j++) near(world[j],eye.eye[j]);
      }
    };
    for(frame=0;frame<50;frame++) run();
    const start=performance.now();
    for(;frame<350;frame++) run();
    const ms=(performance.now()-start)/300;
    console.log('4 cameras, PATH',PATH,ms.toFixed(3),'ms/frame');
    assert.ok(ms<2);
    for(frame of [228,5,331,228]) {
      run();
      assert.deepEqual(plain(on.snapshot(frame).cameras),plain(C.at(song).snapshot(frame).cameras));
    }
  }
});

test('flywheel starts at zero even with cord out, and replay from sparse checkpoints is exact',()=>{
  const state=table([[0,'flywheel',0,0,{HAND:75,SPEED:50,BEAT:0,BRAKE:100}],[1,'camera',0,70,{HEAD:10,BOOM:60}]],
    {strings:[[0,0,1,0,0,1]],gestures:[[0,'BRAKE',[0,100,1,0]],[0,'HAND',[0,75,1,100,2,0,3,90]]]});
  const on=C.from(state), first=on.snapshot(0);
  assert.deepEqual(plain(first.told.things[0]?.slice(3)),[0,8]);
  near(on.turned(1,0),0);
  const early=[3,127,128,129,401].map(f=>all(on.snapshot(f)));
  const hour=all(on.snapshot(90000));
  assert.ok(hour.told.things[0][3]>28000);
  const times=[];
  for(const f of [3,127,128,129,401]) {
    assert.deepEqual(all(on.snapshot(f)),early.shift());
    const start=performance.now();
    const shot=on.snapshot(90000);
    times.push(performance.now()-start);
    assert.deepEqual(all(shot),hour);
  }
  console.log('60 minute repeat seeks (ms)',times);
  assert.ok(Math.max(...times)<5);
  // Wrap the checkpoint ring, then cross back over its oldest entry.
  const later=all(on.snapshot(132000));
  assert.deepEqual(all(on.snapshot(90000)),hour);
  assert.deepEqual(all(on.snapshot(132000)),later);
  assert.deepEqual(all(on.snapshot(0)),all(first));
});

test('the seven pre-crane starts keep the eye, aim and lens of 20d595d9c',()=>{
  // Golden poses from the original camera.js and original tables at frame 71.
  const poses={
    'glass-crane':[62.68723202,-20.707021268,54.004,0,0,14.85,.582591325],
    'glass-behind':[0,70,34.076,13.398841944,1.29431585,14.85,.864383107],
    'glass-dark':[10,92,26.02,0,0,14.85,.582591325],
    'glass-noon':[26,112,21.992,0,0,14.85,.926628755],
    'glass-tube':[0,92.210285103,32.121196822,0,52.161345437,19.468828204,.678026991],
    'glass-wheel':[74,66,45.948,0,0,14.85,.556777853],
    afterimage:[0,90,77.96,0,-70,77.08,.668080835]
  };
  for(const [id,expected] of Object.entries(poses)) {
    const start=T.START.find(p=>p.id===id); assert.ok(start);
    const on=C.from(T.state(start));
    const [t]=on.cameras(); assert.ok(t);
    const q=on.snapshot(71).cameras[t.slot]; assert.ok(q);
    const actual=[...q.eye,...q.to,q.lens];
    expected.forEach((v,j)=>near(actual[j],v,1e-6,id));
  }
  const low=C.from(table([[0,'camera',0,0,{HIGH:0,AIM:AT(1)}],[1,'screen',40,0,{RISE:100}]]));
  const eye=low.snapshot(0).cameras[0]; assert.ok(eye && eye.tilt>Math.PI/4);
});

test('live stand follows an uncommitted turn and move, and tape edits invalidate the table',()=>{
  const state=table([[0,'camera',0,0,{HEAD:20,JIB:20,AIM:AT(1)}],[1,'screen',150,50]]);
  const song={bpm:120,tracks:[{host:{id:'tabletop',state}}]};
  const was=ctx.S88;
  try {
    ctx.S88={song,heardSteps:()=>0};
    const on=C.live().on, posed={...on.thing(0),x:15,y:-40,turn:45};
    const before=C.stands({slot:0}), held=C.stands({slot:0,posed}), expected=on.pose(posed,0);
    near(held.face,Math.PI/4);
    near(held.yaw+held.face,expected.yaw);
    near(held.tilt,expected.tilt);
    assert.deepEqual(C.stands({slot:0}),before);
    Object.assign(song,{tapeTable:{}});
    assert.notEqual(C.live().on,on);
  } finally { ctx.S88=was; }
});
