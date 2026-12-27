// EVERY RACK AND DRUM MACHINE AS A THING IN THE ROOM (docs/ROOM-SYNTHS.md): each rack of ui/spl/racks.json and each machine is measured on
// its own page, as ui/room/synth.js does it, and says what of it is solid. What cannot be shown is printed with why. One of each kind is
// photographed too. LIST=1 prints a line for each.
import {chromium} from './site.mjs';
import {room} from './room.mjs';
import assert from 'node:assert/strict';

const SHARDS = 3, browser = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const one = async shard => {
  const errors = [], page = await room(browser,'lab:table',{errors});
  const list = await page.evaluate(async([shard,SHARDS])=>{
    await S88RoomParts.need('table'); await S88RoomPanel.ready();
    const racks = (await (await fetch('spl/racks.json')).json()).racks.map(r=>r.id), kits = await (await fetch('presets/kits.json')).json();
    const all = [...racks,...S88Wholes.ALL.filter(w=>w.machine).map(w=>'machine '+w.id)].filter((_,i)=>i%SHARDS===shard), at = S88Hosts.at, out = [], seen = new Set();
    for (const id of all) {
      const o = {id}; out.push(o);
      try {
        let song, t = 0;
        if (id.startsWith('machine ')) { const w = S88Wholes.get(id.slice(8)); t = S88.song.tracks.length; S88C.exec('track.add',{mode:3}); S88C.exec('sound.put',{sound:{kit:kits.find(k=>k.name===w.kit).kit}},{at:{track:t}}); song = S88.song; }
        else { const b = await S88Racks.run(await S88RackStudio.fetchText('spl/racks/'+id+'.spl'),{lib:S88RackStudio.lib}); if (!b.ok) throw new Error(b.error); song = {...S88.song,tracks:[{}],micro:{d:{graph:b.built[0].graph}}}; S88Hosts.at = (s,t)=>s===song?{kind:'rack',design:'d'}:at(s,t); }
        const r = S88Tabletop.stands.rackAt(song,t), box = S88Tabletop.stands.caseOf(song,t); if (!r||!box) { o.why = 'no case'; continue; }
        const p = await S88RoomPanel.measure(song,t,true); if (!p) { o.why = 'no panel'; continue; }
        const l = S88RoomSynth.lay(p,box); o.fill = l.tall?Math.min(p.w*l.s/(box[0]-3),p.h*l.s/(box[2]-3)):1; o.size = [p.w,p.h]; o.keys = p.keys.length; o.black = p.keys.filter(k=>k.black).length; o.cords = p.cords.length; o.n = {};
        for (const e of p.parts) { o.n[e.is] = (o.n[e.is]||0)+1; if (!(e.x>=-1&&e.x<=p.w+1&&e.y>=-1&&e.y<=p.h+1)) o.out = e.is+' '+e.x+' '+e.y; if (e.is==='knob'&&!S88RoomSynth.KNOBS[e.model]) o.model = e.model; if (['knob','fader'].includes(e.is)&&!(e.u>=0&&e.u<=1)&&!e.matrix) o.odd = e.name; }
        const g = r.graph, own = r.machine||g&&S88Wholes.list(g)[0]?.whole; o.kind = own?own.id:String(g.nodes.find(n=>n.face)?.face||'').split(':')[0]+(g.matrix?' matrix':g.case?' case':'');
        o.drawn = !Object.keys(o.n).some(k=>k!=='glass'&&k!=='button');
        if (!seen.has(o.kind)&&!r.machine&&shard===[...o.kind].reduce((a,c)=>a+c.charCodeAt(0),0)%SHARDS) { seen.add(o.kind); const c = await S88RoomPanel.picture(await S88RoomPanel.measure(song,0),{scale:0.25}), d = c.getContext('2d').getImageData(0,0,c.width,c.height).data, got = new Set(); for (let i=0;i<d.length;i+=44) if (d[i+3]>200) got.add(d[i]>>4<<8|d[i+1]>>4<<4|d[i+2]>>4); o.tones = got.size; }
      } catch(e) { o.why = String(e.message||e).slice(0,200); } finally { S88Hosts.at = at; }
    }
    return out;
  },[shard,SHARDS]);
  assert.deepEqual(errors,[]); return list;
};
const list = (await Promise.all(Array.from({length:SHARDS},(_,k)=>one(k)))).flat(); await browser.close();
if (process.env.LIST) for (const o of list) console.log(JSON.stringify(o));
const cannot = list.filter(o=>o.why), flat = new Map(); for (const o of list) if (o.drawn) flat.set(o.kind,(flat.get(o.kind)||0)+1);
console.log(`${list.length} racks and machines, ${list.length-cannot.length} stand in the room`);
for (const o of cannot) console.log('cannot be shown: '+o.id+': '+o.why);
for (const [k,n] of flat) console.log(`shown flat: ${k} (${n}): its page is a drawing, with no knob on it that is a thing`);
const wrong = (say,test) => assert.deepEqual(list.filter(o=>!o.why&&test(o)).map(o=>o.id+' '+JSON.stringify(o)),[],say);
assert.ok(list.length>480); assert.deepEqual(cannot,[],'every one can stand there');
wrong('nothing stands beside its panel',o=>o.out); wrong('every knob has its body',o=>o.model); wrong('every knob stands somewhere on its way',o=>o.odd);
wrong('its case is about as large as its panel',o=>o.fill<0.8); wrong('a keyboard has black keys',o=>o.keys>11&&!o.black); wrong('its photograph has something on it',o=>o.tones!=null&&o.tones<4);
wrong('what is no drawing has solid parts',o=>!o.drawn&&!(o.n.knob||o.n.fader||o.n.jack));
