// The same glass, controls, hand and mixer commands as the Room. No canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import '../synth-look-data.mjs';
import { M, C, Doc, A, O, Hosts, engine, init, clone, peak } from '../hosts-kit.mjs';

const need = createRequire(import.meta.url);
need('../../ui/kit/plain.js');
for (const name of ['music-labels', 'daw-tracks', 'mod-bar', 'kit/fx-shapes', 'kit/fx-face', 'kit/widgets', 'kit/fx-labs',
  'room/synth-look-console', 'room/desk', 'room/machine', 'room/synth-panel',
  'room/synth-hand', 'room/synth', 'table/things/desk/look'])
  need('../../ui/' + name + '.js');
const { S88RoomDesk: desk, S88Tabletop: T } = window;
await init(2);
Doc.load(need('../../ui/songs/six-in-a-room.json'));
C.exec('stand.all', {});
const song = M.song, types = Object.keys(M.LABS);
const cabinet = (/** @type {string} */ kind) => A.tabletop().things.find((/** @type {{ kind: string }} */ t) => t.kind === kind);
const dense = { ...song, tracks: Array.from({ length:32 }, (_,i) =>
  ({ name:'Track ' + i, inserts:types[i] ? [M.insert({ type:types[i] })] : [] })),
  buses:Array.from({ length:16 }, (_,i) => ({ name:'Bus ' + i })) };

/** @param {unknown} w
 * @returns {asserts w is {S88Later?:{ran:(file:string)=>boolean}, S88L:{presetsReady:(kind:string)=>Promise<unknown>},
 * S88RoomMachine:{presetRevision:number}}} */
function checkRoomHost(w) {
  assert(w && typeof w==='object' && 'S88RoomMachine' in w && 'S88L' in w);
}
test('Going straight to the Room loads the factory bank and redraws a late preset page', async ()=>{
  /** @type {unknown} */
  const host=window;
  checkRoomHost(host);
  const file='os/app/lab-bank.js', later=host.S88Later;
  const L=host.S88L, ready=L.presetsReady;
  const look=desk.look('desk'), t={...cabinet('desk'),keep:{},px:20};
  const draw=()=>look.draw({ in(/** @type {unknown} */ _o,/** @type {()=>void} */ f){ f(); }, part(){} },t);
  C.exec('bus.select',{g:0});
  // With S88_LATER=1 the real loader runs on the first sheet read.
  if(later) assert(!later.ran(file));
  draw();
  if(later) assert(later.ran(file));
  const full=M.labBank, type=t.keep.panel.wing.active.type;
  assert(full && full[type].length===M.LABS[type].mixes.length);
  const last=full[type].at(-1);
  const lab=M.LABS[type];
  const params= (/** @type {number} */ index)=>lab.fields.map(
    (/** @type {[string,string,number]} */ field,/** @type {number} */ k)=>full[type].at(index).values[k]??field[2]);
  assert(C.exec('insert.lab',{g:0,slot:0,type,p:params(-1),mix:lab.mixes.at(-1)}));
  draw();
  const wing=t.keep.panel.wing, revision=host.S88RoomMachine.presetRevision;
  let requested='';
  let finish=()=>{};
  const pending=new Promise(resolve=>{finish=()=>resolve(true);});
  try {
    M.labBank=undefined;
    L.presetsReady=kind=>{ requested=kind; return pending; };
    wing.page=wing.pages.length-1;
    wing.dirty=true;
    draw();
    const short=t.keep.panel.wing;
    assert.equal(requested,'inserts');
    assert.notEqual(short.pageName,last.name);
    M.labBank=full;
    finish();
    await pending;
    assert(short.dirty);
    assert.equal(host.S88RoomMachine.presetRevision,revision+1);
    draw();
    assert.notEqual(t.keep.panel.wing,short);
    assert.equal(t.keep.panel.wing.pageName,last.name);
    let next;
    t.keep.panel.wing.controls.find((/** @type {{key:string}} */ q)=>q.key==='wing.presets.prev').perform((/** @type {string} */ id,/** @type {{p:number[]}} */ args)=>{
      assert.equal(id,'insert.lab');
      next=args.p;
    });
    assert.deepEqual(next,params(-2));
  } finally {
    L.presetsReady=ready;
    M.labBank=full;
    Doc.load(song);
    C.exec('track.select',{t:0});
  }
});

test('Desk has a labelled control for each mixer action or a documented exception', () => {
  const page = readFileSync('ui/daw-mixer.js','utf8'), notes = readFileSync('docs/ROOM-DESK.md','utf8');
  const ids = new Set(desk.panel(song).controls.map(q => q.command));
  // The page delegates its faders, routing and strip buttons to helpers.
  const commands = ['song.master','io.track.arm', ...['track','bus','pad'].flatMap(prefix =>
    ['level','pan','mute','solo','send','out'].map(k => prefix+'.'+k)),
    ...Array.from(page.matchAll(/act\('([\w]+\.\w+)'/g), m => m[1])];
  for (const id of commands) assert(ids.has(id) || notes.includes('`'+id+'`'), id);
  for (const q of desk.panel(song).controls) {
    if (q.perform) continue;
    const args = q.kind === 'switch' ? q.args : { ...q.args, value:q.value };
    assert(C.when(q.command,args), q.key);
  }
});
test('Desk grows in eights and the nine SPL faces have working scales and traces', () => {
  /** @param {{ controls: Array<{ key: string, label?: string, command?: string, perform?: unknown, args?: unknown, value: number, def: number, format?: (v: number) => unknown }> }} p */
  function check(p) {
    assert.equal(new Set(p.controls.map(q => q.key)).size, p.controls.length);
    for (const q of p.controls) {
      assert(q.label && (q.command || q.perform) && q.args && Number.isFinite(q.value) && Number.isFinite(q.def), q.key);
      if (q.format) assert(q.format(q.value), q.key);
    }
  }
  for (let n = 1; n <= 48; n++) {
    const p = desk.panel({ tracks:dense.tracks.slice(0,n), buses:dense.buses.slice(0,Math.max(0,n-32)) });
    assert.equal(p.wide, 72+Math.max(120,24+32*Math.ceil(n/8)));
    assert.equal(p.controls.filter(q => q.travel && !q.wing).length, n+1);
    assert(p.strips.every(q => Math.abs(q.x) <= p.wide/2-4));
    check(p);
  }
  for (const [t,type] of types.entries()) {
    A.U.track=t;
    A.U.mix.sel=null;
    const p=desk.panel(dense);
    assert.equal(p.wing.active.type,type);
    assert.equal(p.wing.cells.length,15);
    const points=p.wing.screen.plot();
    assert(points.length && points.every(Number.isFinite),type);
    check(p);
  }
  A.U.track=0;
});

// Aim along the normal to a real plate and go through the Room's finger hit test.
/** @param {string} kind @param {string} command */
function handAt(kind,command) {
  if (command.startsWith('insert.')) C.exec('bus.select',{g:0});
  const thing = cabinet(kind), look = desk.look(kind);
  look.draw({ in(o,f) { f(); }, part() {} }, { ...thing, keep:{}, px:32 });
  const k = desk.laid.get(thing.slot);
  if (command==='insert.lab') {
    k.panel.wing.page=k.panel.wing.pages.length-1;
    k.panel.wing.dirty=true;
    look.draw({ in(o,f) { f(); }, part() {} }, { ...thing, keep:k, px:32 });
  }
  const l = k.body.lies, p = l.controls.find(q => command==='insert.lab'?q.key==='wing.presets.next':q.command === command &&
    (!command.startsWith('insert.') || q.wing));
  const c = Math.cos(l.roll), s = Math.sin(l.roll);
  /** @type {string[]} */
  const said = [];
  /** @type {object[]} */
  const calls = [];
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
    assert(said.at(-1)===p.label || said.at(-1).startsWith(p.label+' '),said.at(-1));
  } };
}
test('Desk and lab turns agree with the mixer and undo in one step', () => {
  for (const id of ['track.level','track.pan','track.eq','track.mute','track.solo','track.send',
    'bus.level','bus.pan','bus.eq','song.master','mix.width','insert.mix','insert.param','insert.bypass']) {
    Doc.load(song);
    const h = handAt('desk',id);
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
    C.exec('bus.select',{g:0});
    const m = t;
    draw();
    const active = (face,id) => face.keep.panel.controls.find(q => q.command === id).live;
    assert.equal(active(m,'insert.param'),43);
    assert.equal(active(m,'insert.bypass'),0);
    draw();
    const fader = t.keep.body.lies.controls.find(q => q.command === 'track.level');
    assert.equal(fader.live,17.5);
    assert.equal(active(t,'track.eqOn'),0);
    assert.equal(active(t,'mix.summing'),1);
    const status=M.status;
    try {
      const fx=M.song.buses[0].inserts[0], lab=M.LABS[fx.type];
      const row=[-1,0,63,...fx.p,...Array(16).fill(76)];
      row[row.length-1]=lab.count;
      row[3]=76;
      M.status={mix:{insertNow:[row]}};
      S88DawTracks.played=()=>[];
      draw();
      assert.equal(active(t,'insert.param'),76);
      assert.equal(t.keep.panel.wing.dim,false);
    } finally { M.status=status; }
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

test('The console and its wing leave both channels bit-identical', async () => {
  const bare = clone(song);
  const room = bare.tracks.find(t => t.host?.id === T.ID).host.state;
  room.things = room.things.filter(t => !(t.kind==='desk'));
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

test('48 strips and a loaded wing share the console draw batch', () => {
  need('../../ui/table/throw-hand.js');
  Doc.load(dense);
  A.U.mix.sel=null;
  A.U.track=0;
  const things = [cabinetFrom('desk',0)];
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
  assert(desk.laid.get(0).panel.wing.active);
  assert(stand.goNear(0,false));
  const span = i => Math.max(...frame.map(p => p[i])) - Math.min(...frame.map(p => p[i]));
  assert(span(0) < 14 && span(1) > 19 && span(2) < 4);
  const cabinets = solids.filter(s => ['desk','console.knob'].includes(s[6]?.kind));
  assert(cabinets.length > 8000);
  batch.set(cabinets,m => S88TapeMaterials.CLEAR.includes(m) || m === 101);
  batch.each(false,{ u:() => 0 }, go => go());
  batch.each(true,{ u:() => 0 }, go => go());
  console.log(cabinets.length,'parts in',calls,'draw calls per pass');
  assert(calls > 0 && calls <= 25);
  assert(calls <= 3);
  const prior = uploads;
  guests.solids(0,0,() => false);
  assert.equal(uploads,prior);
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
  for (const t of A.tabletop().things.filter(t => (t.kind==='desk'))) {
    desk.look(t.kind).draw({ in(o,f) { f(); },part() {} },{ ...t,keep:{} });
    const p = desk.laid.get(t.slot).panel, seen = new Set();
    for (let i = 0; i <= (p.strips?.length || 0)+1; i++) {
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

test('The desk keeps A before the first edit and a preset step adds one undo', () => {
  Doc.load(song);
  A.U.mix.ab = null;
  const level = M.song.tracks[0].level;
  handAt('desk','track.level').gesture(35);
  assert.notEqual(M.song.tracks[0].level,level);
  handAt('desk','mix.ab').gesture();
  assert.equal(M.song.tracks[0].level,level);
  const count = Doc.history.length;
  const step=handAt('desk','insert.lab');
  step.gesture();
  assert.equal(step.calls.length,1);
  assert.equal(Doc.history.length,count+1);
});

test('The seated band uses the song faders up to unity (100 ceiling)',()=>{
  Doc.load(song);
  const controls = desk.panel(M.song).controls.filter(q=>q.travel);
  assert.equal(controls.filter(q=>!q.wing).length,song.tracks.length+song.buses.length+1);
  for (const q of controls) {
    const read = () => q.keys.reduce((x,k)=>x[k],M.song);
    assert.equal(q.value,read(),q.path);
    assert.equal(q.max,100,q.path);
    assert.equal(q.up(100),100,q.path);
    const next = q.value === 92 ? 72 : 92;
    assert(C.exec(q.command,{...q.args,value:next}));
    assert.equal(read(),next,q.path);
    assert.equal(q.keys.reduce((x,k)=>x[k],Hosts.expand(M.song,false)),next,q.path);
    Doc.undo();
    assert.equal(read(),q.value,q.path);
  }
});
test('Desk joins meet the correct cells even when slot order differs',()=>{
  const inserts=[6,0,1].map(cell=>M.insert({type:'FILTERLAB',cell}));
  const joins=[0,6].map(from=>({from,to:1,kind:'all',level:100,split:50}));
  const p=desk.panel({tracks:[{name:'Room',inserts,joins}],buses:[]});
  const nodes=p.controls.filter(q=>q.gridCell!=null);
  assert.deepEqual(nodes.map(q=>q.gridCell),[6,0,1]);
  const pos=cell=>{const {x,z}=nodes.find(q=>q.gridCell===cell);return [x,z];};
  assert.deepEqual(p.links,joins.map(j=>[...pos(j.from),...pos(j.to)]));
});
test('Wing keeps all main, part, motion and preset controls on the same knobs',()=>{
  for (const [t,type] of types.entries()) {
    A.U.track=t;
    A.U.mix.sel=null;
    const main=desk.panel(dense).wing;
    const def=M.LABS[type];
    const found=new Set();
    for (let i=0;i<main.pages.length;i++) {
      const wing=desk.panel(dense,0,i).wing;
      assert.equal(wing.module,main.module);
      for (const q of wing.controls) {
        assert(q.hit.every(v=>v>=2.6));
        if (q.command==='insert.param') {
          found.add(q.args.k);
          assert(q.format(q.value));
          assert(q.legend.length<=9);
        }
      }
      wing.controls.find(q=>q.label==='Page').perform();
      assert.equal(wing.page,(i+1)%wing.pages.length);
      if (i===main.pages.length-1) {
        const keys=wing.controls.filter((/** @type {{key:string}} */ q)=>q.key.startsWith('wing.presets.'));
        assert.equal(keys.length,3);
        const seen=new Set();
        const songCopy=structuredClone(dense);
        let page=wing;
        for(let n=0;n<def.presets.length;n++) {
          page.controls.find((/** @type {{key:string}} */ q)=>q.key==='wing.presets.next').perform((/** @type {string} */ cmd,/** @type {object} */ args)=>{
            assert.equal(cmd,'insert.lab');
            Object.assign(songCopy.tracks[t].inserts[0],args);
          });
          page=desk.panel(songCopy,0,i).wing;
          seen.add(page.pageName);
        }
        assert.equal(seen.size,def.presets.length,type+' step through bank');
        assert.equal(keys.find((/** @type {{key:string}} */ q)=>q.key==='wing.presets.all').label,'Lab preset · '+wing.pageName);
      }
    }
    for (let k=0;k<9+def.count*def.stride;k++) assert(found.has(k),type+' '+k);
    for (let i=0;i<12;i++) assert(found.has(def.sources+i));
  }
  A.U.track=0;
});

test('River wing follows the strip, frames the plate and reuses the glass',()=>{
  Doc.load(need('../../ui/songs/river.json'));
  C.exec('stand.all',{});
  const t=cabinet('desk');
  assert(!cabinet('machine'));
  A.U.mix.sel=null;
  const sizes=new Set();
  let count=0;
  for (const [i] of M.song.tracks.entries()) {
    C.exec('track.select',{t:i});
    const p=desk.panel(M.song);
    sizes.add(p.wide);
    count+=p.wing.labs.length;
    assert.equal(p.wing.at.t,i);
    assert(p.wing.controls.filter(q=>q.command==='insert.param').length<=9);
  }
  for (const [g] of M.song.buses.entries()) {
    C.exec('bus.select',{g});
    const p=desk.panel(M.song);
    sizes.add(p.wide);
    count+=p.wing.labs.length;
    assert.equal(p.wing.at.g,g);
  }
  assert.equal(count,12);
  assert.equal(sizes.size,1);
  C.exec('track.select',{t:8});
  assert.equal(A.U.mix.sel,null);
  const wing=desk.panel(M.song).wing;
  let guests, calls=0, updates=0, frame;
  const gl=new Proxy({
    drawElementsInstanced(){ calls++; },
    bufferSubData(){ updates++; }
  },{get:(o,k)=>o[k] || (()=>({}))});
  const batch=S88TapeBatch.make(gl);
  const state={w:1366,h:740,view:{d:100,yaw:0},unit:1100};
  const stand=S88TableStand.make({ guests(g){ guests=g; },mesh:batch.mesh,
    state,eye:()=>[0,110,100],near(points){frame=points;} },T);
  stand.table(T.state({things:[t],mics:[]}));
  const solids=guests.solids(0,0,()=>false);
  const rows=solids.filter(q=>['desk','console.knob'].includes(q[6]?.kind));
  batch.set(rows,m=>S88TapeMaterials.CLEAR.includes(m)||m===101);
  for (const clear of [false,true]) batch.each(clear,{u:()=>0},go=>go());
  console.log('River console',rows.length,'parts,',calls,'draws per pass');
  assert(calls>0 && calls<=2);
  assert(stand.canLock(t.slot));
  const presets=desk.panel(M.song,0,wing.pages.length-1).wing.controls.filter(
    (/** @type {{command:string,key:string}} */ q)=>q.command==='insert.lab'||q.key.startsWith('wing.presets.'));
  assert.equal(presets.length,3);
  for (const [width,height] of [[390,844],[360,800],[1366,800],[1440,900],[320,568],[375,667]]) {
    state.w=width;
    state.h=height-60;
    const phone=width<700;
    const views=[];
    for (const pan of [wing.field,wing.module]) {
      const view=stand.lockFrame(t.slot,pan);
      views.push(view);
      assert.equal(frame.length,4);
      if (phone) {
        // Phone frames one plate (Patch or module) at a time.
        assert.equal(view.panX,pan);
        assert.equal(view.viewW,36);
      } else {
        // Wide windows frame Patch and the active module together, filling the width
        // right to the console cheek so studio floor does not occupy the right third.
        assert(view.viewW>=72);
        assert(view.panX-view.viewW/2<=wing.field-18+1e-6);
        assert(view.panX+view.viewW/2>=wing.module+18-1e-6);
        assert(view.panX+view.viewW/2<=view.totalW/2+1e-6);
      }
      // With pitch normal to the face, tape-room.holding reduces to the
      // smaller of the two spans after the lock controls and toolbar.
      const padH=phone?180:132;
      const scale=Math.min((width-8)/view.viewW,(state.h-padH)/view.viewH);
      if(pan===wing.module) for(const q of presets){
        assert.ok(Math.min(...q.hit)*2*scale>=44,width+' '+q.label+' '+2*Math.min(...q.hit)*scale);
        assert.ok(Math.abs(q.x-view.panX)+q.hit[0]<=view.viewW/2);
        assert.ok(Math.abs(q.z-2+view.panY)+q.hit[1]<=view.viewH/2);
      }
      const target=Math.min(...wing.controls.flatMap(q=>q.hit))*2*scale;
      assert(target>=44,width+'px target '+target);
      assert(1.72*scale>=14,width+'px legend '+1.72*scale);
      if (pan===wing.module) console.log(width,'px',scale.toFixed(2),'px/cm',target.toFixed(1),'px target',(1.72*scale).toFixed(1),'px legend');
    }
    if (!phone) assert.equal(views[0].panX,views[1].panX);
  }
  // In landscape the bar takes 60px, and the lock strip and toolbar take another 180.
  state.w=568;
  state.h=320-60;
  for(const q of [...wing.controls,...presets]){
    const view=stand.lockFrame(t.slot,q.x<wing.field+18?wing.field:wing.module,2-q.z);
    const scale=Math.min((state.w-8)/view.viewW,(state.h-180)/view.viewH);
    assert.ok(2*Math.min(...q.hit)*scale>=44,q.label+' '+2*Math.min(...q.hit)*scale);
    assert.ok(Math.abs(q.x-view.panX)+q.hit[0]<=view.viewW/2);
    // A long fader spans more than the opening. Pan to either end and check
    // that a full finger target fits there, as well as at the centre.
    const radius=22/scale;
    for(const z of [q.z-q.hit[1]+radius,q.z,q.z+q.hit[1]-radius]){
      const at=stand.lockFrame(t.slot,view.panX,2-z);
      assert.ok(Math.abs(z-2+at.panY)+radius<=at.viewH/2,q.label+' '+z);
    }
  }
  const keep=desk.laid.get(t.slot), face=keep.panel.wing;
  const buffer=face.screen.buffer;
  assert(buffer);
  let first;
  buffer.write=v=>{updates++;first??=v;assert.equal(v,first);};
  face.meter=.6;
  updates=0;
  for (let i=1;i<=120;i++) face.tick({},i/120,false);
  assert.equal(updates,20);
  const vp=new Float32Array(16), matrix=new Float32Array(16);
  vp[12]=3; vp[15]=1;
  face.tick({M:matrix,room:{state:{vp}}},2,false);
  assert.equal(updates,20);
  Doc.load(song);
});

test('The patch field places, joins, swaps and selects through the real hand',()=>{
  Doc.load(song);
  A.U.mix.sel=null;
  C.exec('track.select',{t:2});
  const t={...cabinet('desk'),keep:{},px:12};
  const draw=()=>{
    desk.look('desk').draw({in(o,f){f();},part(){}},t);
    return t.keep.panel.wing;
  };
  let wing=draw(), point, choices;
  const {roll,y,z}=t.keep.panel.pose, c=Math.cos(roll), s=Math.sin(roll);
  const run=(id,args,merge)=>{
    assert(C.when(id,args),id+' '+C.whyNot(id,args));
    return C.exec(id,args,{merge});
  };
  const hand=S88RoomHand.make({table:()=>({things:[t]}),
    stand:{line:()=>({from:[point.x,y+50*c-point.z*s,z+50*s+point.z*c],dir:[0,-c,-s]})},
    room:{pick(){},state:{unit:500,locked:true},held(){}},choose(){},paint(){},
    says(){},linger(){},run});
  const press=(from,to)=>{
    point=from;
    const ev={pointerType:'touch',pointerId:3,preventDefault(){},type:'pointerup'};
    assert(hand.begin(ev,[0,0],false));
    if (to) {point=to;hand.move(ev,[100,100]);}
    assert(hand.end(ev));
  };
  const was=window.S88Plain.menu, doc=window.document;
  try {
    window.S88Plain.menu=(_,items)=>{choices=items;};
    window.document??={createElement(){return {};}};
    for (const cell of [0,5]) {
      const before=Doc.history.length;
      press(wing.cells[cell]);
      choices[cell?1:0].go();
      wing=draw();
      assert.equal(wing.active.cell,cell);
      assert.equal(Doc.history.length,before+1);
    }
    const seam=wing.controls.find(q=>q.seam);
    assert(seam);
    press(seam);
    assert.equal(choices.length,9);
    choices[3].go();
    wing=draw();
    const grid=()=>M.gridOf(M.song.tracks[2]);
    assert.equal(grid().joins[0].kind,'lows');
    const before=JSON.stringify(grid());
    press(wing.cells[0],wing.cells[5]);
    wing=draw();
    assert.equal(grid().inserts[0].cell,5);
    assert.equal(grid().joins[0].from,5);
    Doc.undo();
    assert.equal(JSON.stringify(grid()),before);
    wing=draw();
    press(wing.cells[0]);
    wing=draw();
    assert.equal(wing.active.slot,0);
    assert.equal(A.roomUi.lock.pan,wing.module);
    press({x:wing.module,z:-25},{x:wing.module+1,z:-25});
    assert.equal(A.roomUi.lock.pan,wing.field);
    const n=Doc.history.length, seats=A.tabletop().things.length;
    point={x:wing.field,z:26};
    assert(hand.begin({button:2,preventDefault(){}},[0,0],false));
    choices.find(q=>q.label==='Add a Room Lab').go();
    choices[0].go();
    wing=draw();
    assert.equal(wing.at.g,S88Edits.roomBus(M.song));
    assert.equal(wing.active.type,types[0]);
    assert.equal(A.tabletop().things.length,seats);
    assert.equal(Doc.history.length,n+1);
    Doc.undo();
    assert.equal(S88Edits.roomBus(M.song),-1);
    C.exec('room.lock',{on:false});
  } finally {
    window.S88Plain.menu=was;
    window.document=doc;
    Doc.load(song);
  }
});
