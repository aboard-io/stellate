// EVERY RACK AND DRUM MACHINE AS A THING IN THE ROOM (docs/ROOM-SYNTHS.md): for each rack of ui/spl/racks.json and each machine its body is made
// from its data, and compared with its own page: every knob of the page has a body, and stands where the page has it. What cannot be shown is
// printed with why. LIST=1 prints a line for each.
import {chromium} from './site.mjs';
import {room} from './room.mjs';
import assert from 'node:assert/strict';

const S88 = k => /^[a-z0-9]+$/.test(k)&&!['cabinet','hundred','west','eurorack','module'].includes(k); // (not one of modules in rows)
const SHARDS = 3, browser = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
/** @typedef {{ id: string, why?: string, kind: string, size: number[], fill: number, slope: number[], more: number, n: Record<string, number>, lost: number, off: number, twice: number, lamps: number, controls: number }} Found */
const one = async (/** @type {number} */ shard) => {
  const errors = [], page = await room(browser,'room',{errors});
  const list = await page.evaluate(async([shard,SHARDS])=>{
    await S88RoomParts.need('table'); await S88RoomPanel.ready(); const stage = document.createElement('div'); stage.className = 'rs-stage is-near'; stage.style.cssText = 'position:fixed;left:-30000px;top:0;width:6000px;height:4000px;overflow:hidden;contain:strict'; document.body.append(stage);
    const racks = (await (await fetch('spl/racks.json')).json()).racks.map(r=>r.id), kits = await (await fetch('presets/kits.json')).json();
    const all = [...racks,...S88Wholes.ALL.filter(w=>w.machine).map(w=>'machine '+w.id)].filter((_,i)=>i%SHARDS===shard), out = [], seen = new Set();
    for (const id of all) {
      /** @type {Found} */ const o = {id,kind:'',size:[],fill:0,slope:[],more:0,n:{},lost:0,off:0,twice:0,lamps:0,controls:0}; out.push(o);
      try {
        let song, t = 0;
        if (id.startsWith('machine ')) { const w = S88Wholes.get(id.slice(8)); t = S88.song.tracks.length; S88C.exec('track.add',{mode:3}); S88C.exec('sound.put',{sound:{kit:kits.find(k=>k.name===w.kit).kit}},{at:{track:t}}); song = S88.song; }
        else { const b = await S88Racks.run(await S88RackStudio.fetchText('spl/racks/'+id+'.spl'),{lib:S88RackStudio.lib}); if (!b.ok) throw new Error(b.error); song = {...S88.song,tracks:[{patch:{ops:[{type:'TABLE',table:'T'}]}}],tables:[{name:'T',design:0}],micro:[{tool:'VOICE',name:id,graph:b.built[0].graph}]}; }
        const r = S88Tabletop.stands.rackAt(song,t), box = S88Tabletop.stands.caseOf(song,t); if (!r||!box) { o.why = 'no case'; continue; }
        const g = r.machine?S88RackTracks.bare(r.machine.id):r.graph, look = S88SynthLook.make(id,{graph:g,notes:[],track:song.tracks[t]}), Y = S88RoomSynth, v = Y.valuesOf(song,t);
        stage.replaceChildren(); S88RackStudio.still(stage,g,t); const page = stage.querySelector('.rk-case'); if (!page) { o.why = 'no page'; continue; }
        const parts = S88RoomPanel.things(page), m = Y.fitted(v,look,parts), more = Y.moreOf(look,m,parts), has = new Map(look.lies.controls.map(q=>[Y.paramOf(v,q),q]));
        o.size = look.size; o.fill = Math.min(...box.map((b,i)=>b/look.size[i])); o.slope = [m.x[0],m.y[0]]; o.more = more.length; o.n = {}; o.lost = 0; o.off = 0; const ids = new Set(look.lies.controls.map(q=>q.node+'|'+q.field)); o.twice = more.filter(e=>e.kind!=='switch'&&ids.has(e.id)).length; o.lamps = look.lies.modular ? Y.lampsOf(look,m,parts).filter(e=>!e.id).length : 0;
        for (const e of parts) { o.n[e.is] = (o.n[e.is]||0)+1; if (e.is!=='knob'||e.node==null) continue; const p = v.of.get(e.node+'|'+e.param), q = p&&has.get(p); if (!q) { if (!more.some(x=>x.page===e)) o.lost++; continue; } if (q.flat) continue;
          const [x,y] = Y.toPage(look,m,q.x,q.z); o.off = Math.max(o.off,Math.hypot(x-e.x,y-e.y)); }
        // (and each switch of the page: a body, or what is made of the page itself where it is near)
        o.bare = [...page.querySelectorAll('.rk-sw[data-rk-node],.pt-sw[data-rk-node]')].filter(e=>{ if (e.closest('[hidden]')) return false; const p = v.of.get(e.dataset.rkNode+'|'+e.dataset.rkParam); return !(p&&has.get(p))&&!more.some(x=>x.el===e); }).map(e=>e.getAttribute('aria-label')).slice(0,4); if (!o.bare.length) delete o.bare;
        const own = r.machine||S88Wholes.list(g)[0]?.whole; o.kind = own?own.id:String(g.nodes.find(n=>n.face)?.face||'').split(':')[0]+(g.matrix?' matrix':g.case?' case':''); o.controls = look.lies.controls.filter(q=>q.node||q.field||/\./.test(q.param)).length;
      } catch(e) { o.why = String(e.message||e).slice(0,200); }
    }
    return out;
  },[shard,SHARDS]);
  assert.deepEqual(errors,[]); return list;
};
const list = (await Promise.all(Array.from({length:SHARDS},(_,k)=>one(k)))).flat(); await browser.close();
if (process.env.LIST) for (const o of list) console.log(JSON.stringify(o));
const cannot = list.filter(o=>o.why), kinds = f => { const m = new Map(); for (const o of list) if (!o.why&&f(o)) m.set(o.kind,(m.get(o.kind)||0)+1); return [...m].map(q=>q.join(' ')).join(', '); };
console.log(`${list.length} racks and machines, ${list.length-cannot.length} stand in the room`);
for (const o of cannot) console.log('cannot be shown: '+o.id+': '+o.why);
console.log('a knob of the page has no body: '+(kinds(o=>o.lost)||'none')); console.log('a switch of the page has no body: '+(kinds(o=>o.bare)||'none')); console.log('a knob stands more than 6 px from where the page has it: '+(kinds(o=>o.off>6)||'none')); console.log('its page has no knob, only a drawing: '+(kinds(o=>!o.n.knob&&!o.n.fader)||'none'));
const wrong = (/** @type {string} */ say, /** @type {(o: Found) => unknown} */ test) => assert.deepEqual(list.filter(o=>!o.why&&test(o)).map(o=>o.id+' '+JSON.stringify(o)),[],say);
assert.ok(list.length>480); assert.deepEqual(cannot,[],'every one can stand there');
wrong('its case in the song is as large as its body',o=>o.fill<0.8); wrong('every one has something to turn or press',o=>!o.controls);
wrong('an instrument in one piece has every knob where its page has it',o=>S88(o.kind)&&(o.lost||o.off>6));
wrong('modules in rows have every knob where their page has it',o=>!S88(o.kind)&&o.off>6); wrong('no knob is there twice',o=>o.twice); wrong('no lamp of a module is there twice',o=>o.lamps);
