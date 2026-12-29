// A real stand and its own meter in a Room with a live input. The fan in
// 'first' has a noise floor, so master peak alone is not evidence.
// Run with S88_ENGINE_DIR pointing at a build from this checkout.
import test from 'node:test';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { A, C, M, H, Hosts, init } from '../hosts-kit.mjs';
import { engine } from '../room/sound.mjs';
import { T, Stand, display, Play, Robot } from './drawn.mjs';

/**
 * @typedef {{ play: { heads?: number[][]; up?: number[]; front?: number[] }; touch(a: () => [number, number], b: object, c: undefined, ray: { from: number[]; dir: number[] }): unknown }} FingerLook
 * @typedef {[unknown, Iterable<number>, unknown, number[], unknown, unknown, ({ id?: number } | undefined)?]} DisplayRow
 * @typedef {{ begin(ev: object, pt: number[], shift: boolean): boolean; end(ev: object): boolean }} PianoPointer
 * @typedef {{ S88: typeof M; S88C: typeof C; S88Plain: object; S88Tabletop: typeof T; S88TablePlayMap: typeof Play; S88PianoRoll: { make(): object }; S88L10n: { t(k: string): string }; S88TablePiano?: { make(o: object): PianoPointer } }} PianoView
 * @typedef {{ innerWidth?: number; S88Tabletop?: { stands: { PLAYED: string[] } } }} TabletopWindow
 */

const own = new Set('cello guitar clarinet saxophone trombone snare kick vibraphone gong chimes tongues springdrum marimba piano clavinet'.split(' '));
/** @type {PianoView} */
const view={S88:M, S88C:C, S88Plain:{}, S88Tabletop:T, S88TablePlayMap:Play,
  S88PianoRoll:{make:()=>({})}, S88L10n:{t:k=>k}};
vm.runInNewContext(readFileSync(new URL('../../ui/table/piano-hand.js',import.meta.url),'utf8'),
  {window:view,performance,setTimeout,clearTimeout});
/** @param {FingerLook} look @param {number} note */
function finger(look, note) {
  const p = look.play, a = Play.spot(p,'key',note);
  const normal = p.heads?.[0]?.slice(5) || p.up || p.front;
  assert(normal);
  const ray = {from:a.map((/** @type {number} */ x,/** @type {number} */ i)=>x+(normal[i]??0)*40), dir:normal.map(x=>-x)};
  return look.touch(() => [a[0],a[2]], {px:12, lies:[], at:()=>0}, undefined, ray);
}
/** @param {DisplayRow[]} rows @param {number} slot */
const pose = (rows,slot) => rows.filter(r => r[6]?.id === slot).flatMap(r => [...r[1]]);
/** @param {string} kind */
async function band(kind) {
  await init(1);
  if (kind === 'robot') {
    assert(C.exec('stand.add',{kind,x:-184,y:0,turn:0}));
    assert(C.exec('stand.add',{kind:'piano',x:0,y:0,turn:0}));
  } else {
    assert(C.exec('room.use',{preset:'first'}));
    assert(C.exec('stand.add',{kind}),kind);
  }
  const state=A.tabletop(), slot=state.things.find((/** @type {{ kind: string }} */ t)=>t.kind===kind).slot, tr=A.standBy(slot)[0];
  return {state,slot,tr};
}
/** @param {string} kind @param {'command' | 'finger' | 'song'} via */
async function check(kind,via) {
  const {state,slot,tr}=await band(kind);
  const look=Stand.LOOKS[kind], p=look.play;
  let note=p?.heads?.[0][0] ?? Play.notes(p).reduce((/** @type {number} */ a,/** @type {number} */ n)=>Math.abs(n-60)<Math.abs(a-60)?n:a,128);
  if(note===128) note=60;
  if(via==='song') assert(C.exec('note.add',{notes:[{n:note,s:0,l:2}]},{at:{track:tr}}));
  const e=await engine(), draw=display();
  assert(e.call('setSong',JSON.stringify(Hosts.expand(M.song,false))));
  /** @param {{ tabletop: unknown; heldNotes: number[][] }} st @param {number} secs */
  const picture=(st,secs)=>pose(draw(state,st.tabletop,{held:st.heldNotes,secs,tracks:{[slot]:[tr]}}),slot);
  e.render(.05);
  const base=picture(e.status(),.05);
  assert(base.length,kind+' drawn');
  const saved=[M.start,M.liveNoteOn,M.liveNoteOff];
  /** @type {PianoPointer | undefined} */
  let pointer;
  try {
    if(via==='song') e.call('play');
    else if(via==='finger') {
      const stand={look:(/** @type {string} */ k)=>Stand.LOOKS[k],spot:(/** @type {unknown} */ _,/** @type {unknown} */ p)=>p,
        touch:(/** @type {number} */ sl)=>sl===slot ? finger(look,note) : null,close(){},goNear(){}};
      assert(view.S88TablePiano);
      pointer=view.S88TablePiano.make({stand, room:{at:(/** @type {unknown} */ p)=>p,state:{w:880},held(){}},
        table:()=>state, run(){}, says(){}, hush(){}, paint(){}, kept(){},
        press(/** @type {number} */ n,/** @type {boolean} */ on,/** @type {number} */ sl,/** @type {number} */ vel) {
          assert.equal(sl,slot);
          note=n;
          const track=A.standBy(sl)[0];
          if(on) e.call('liveNoteOn',track,n,vel);
          else e.call('liveNoteOff',track,n);
        }});
      assert(pointer.begin({pointerId:1,pointerType:'touch',preventDefault(){}},[440,275],false));
    } else {
      M.start=()=>{};
      M.liveNoteOn=(/** @type {unknown[]} */ ...args)=>e.call('liveNoteOn',...args);
      M.liveNoteOff=(/** @type {unknown[]} */ ...args)=>e.call('liveNoteOff',...args);
      const result=C.exec('room.play',{slot,note,held:1300});
      assert.equal(result.track,tr);
    }
    let moved=false, level=0, held=false, peak=0, time=.05;
    for(const dt of [.04,.08,.28]) {
      peak=Math.max(peak,e.render(dt).peak);
      const st=e.status(), frame=picture(st,time+=dt);
      moved ||= frame.some((x,i)=>Math.abs(x-(base[i]??0))>.0001);
      level=Math.max(level,st.meters[tr]);
      held ||= st.heldNotes[tr].includes(note);
      if(moved && held && level>.0001) break;
    }
    if(via==='command') H.wait(1300);
    if(pointer) assert(pointer.end({pointerId:1,type:'pointerup'}));
    e.render(.45);
    const off=e.status();
    assert(!off.heldNotes[tr].includes(note),kind+' release');
    assert(held && level>.0001 && peak>0 && moved,JSON.stringify({kind,via,note,held,level,peak,moved}));
  } finally { [M.start,M.liveNoteOn,M.liveNoteOff]=saved; }
}
test('Room inventory, isolated player meter and drawing',async()=>{
  /** @type {string[]} */
  const errors=[];
  /** @type {TabletopWindow} */
  const win=window;
  assert(win.S88Tabletop);
  const by=win.S88Tabletop.stands.PLAYED;
  assert.equal(T.THINGS.length,193);
  // These are objects, mechanisms, processors or separately hosted voices.
  // A change of eligibility needs an explicit decision in this inventory.
  const other = 'anvil axe baffle baritone boot bow cam camera choristers cloth cog comb desk drumgrid fan fingers flywheel foot geneva giant glitch in kettle looper machine mainspring mallets marbles monitor needleplate out paper pegwheel pendulum picks projector quills rack scope screen singer singwheel slide speaker stepgears stepseq sticks synth tape tapper the-drop tuner videosynth';
  assert.equal(T.THINGS.map((/** @type {{ id: string }} */ t)=>t.id).filter((/** @type {string} */ id)=>!by.includes(id)).join(' '),other);
  for(const {id} of T.THINGS) {
    const l=Stand.LOOKS[id]; assert(l,id);
    if(!by.includes(id)) continue;
    if(own.has(id) || id==='harpsichord') assert(l.play && l.touch,id+' missing playing surface');
    for(const via of l.play ? /** @type {const} */ (['command','finger','song']) : /** @type {const} */ (['command','song'])) {
      try { await check(id,via); } catch(err) {
        const msg=err instanceof Error ? err.message : String(err);
        const line=err instanceof Error ? (err.stack?.split('\n')[1] ?? '') : '';
        errors.push(id+' '+via+' '+msg+' '+line);
      }
    }
  }
  assert.deepEqual(errors,[]);
});

test('a 30 ms gate between reports, a re-strike and a silent tail',async()=>{
  const {state,slot,tr}=await band('harpsichord');
  const e=await engine(48);
  assert(e.call('setSong',JSON.stringify(Hosts.expand(M.song,false))));
  const keep={}, t=T.at(state,slot), look=Stand.LOOKS.harpsichord;
  /** @param {unknown} st */
  function pose(st) {
    /** @type {{ keep: object; told: number[]; action?: { notes: Iterable<number> } }} */
    const g={keep,told:[]};
    const more=Robot.prepare(t,g,look,state,st);
    assert(g.action);
    return [[...g.action.notes],more];
  }
  e.render(.05);
  const initial=e.status();
  display()(state,initial.tabletop,{held:initial.heldNotes,tracks:{[slot]:[tr]}});
  assert.deepEqual(pose(initial),[[],false]);
  e.call('liveNoteOn',tr,60,96);
  e.render(.03);
  e.call('liveNoteOff',tr,60);
  e.render(.07);
  const short=e.status();
  assert.deepEqual(short.heldNotes[tr],[]);
  assert.deepEqual(pose(short),[[60],true]);
  assert.deepEqual(pose(short),[[],false]);
  function attack() {
    e.call('liveNoteOn',tr,60,96);
    e.render(.03);
    return e.status();
  }
  assert.deepEqual(pose(attack()),[[60],true]);
  e.call('liveNoteOff',tr,60);
  e.render(.003);
  const repeat=attack();
  assert.deepEqual(pose(repeat),[[],true]);
  assert.deepEqual(pose(repeat),[[60],true]);
  e.call('liveNoteOff',tr,60);
  e.render(.07);
  assert.deepEqual(pose(e.status()),[[],false]);
});

test('each rail or clapper plays the bar named by the play map',async()=>{
  for(const [kind,offset] of /** @type {const} */ ([['marimba',0],['tongues',0],['chimes',2],['vibraphone',4]])) {
    const {state,slot,tr}=await band(kind), look=Stand.LOOKS[kind];
    let e=await engine();
    const song=JSON.stringify(Hosts.expand(M.song,false));
    assert(e.call('setSong',song));
    const draw=display();
    /** @param {{ tabletop: unknown; heldNotes: number[][] }} st */
    const frame=st=>draw(state,st.tabletop,{held:st.heldNotes,tracks:{[slot]:[tr]}});
    e.render(.05);
    frame(e.status());
    let worst=0;
    const keys=Play.notes(look.play);
    for(let j=0;j<keys.length;j++) {
      const i=j%2 ? keys.length-1-(j>>1) : j>>1, n=keys[i];
      // A swinging chime can still have more displacement from an
      // earlier strike. Start those tests with the clapper at rest.
      if(kind==='chimes' && j) {
        e=await engine();
        assert(e.call('setSong',song));
        e.render(.05);
      }
      const before=e.status().tabletop.things[slot].slice(3);
      e.call('liveNoteOn',tr,n,96);
      e.render(.04);
      const st=e.status(), line=st.tabletop.things[slot].slice(3);
      if(kind==='marimba') {
        const hand=line.slice(4,8).findIndex((/** @type {number} */ v,/** @type {number} */ k)=>v!==before[4+k]);
        assert.equal(line[hand],i,kind+' '+n);
        const heads=frame(st).filter((/** @type {DisplayRow} */ r)=>r[6]?.id===slot && r[2]===Stand.MATERIAL.yarn && (r[3][0]??0)>.1);
        assert(heads.length>=4);
        const x=heads.at(hand-4)[1][12];
        const error=Math.abs(x-T.at(state,slot).x-look.barX(i));
        worst=Math.max(error,worst);
        assert(error<look.broad(i)/2,kind+' '+n+' missed by '+error);
      } else {
        const strengths=line.slice(offset,offset+keys.length).map(Math.abs);
        assert.equal(strengths.indexOf(Math.max(...strengths)),i,kind+' '+n);
      }
      e.call('liveNoteOff',tr,n);
      e.render(.31);
    }
    if(kind==='marimba') console.log('marimba worst x error, cm',worst);
  }
});
