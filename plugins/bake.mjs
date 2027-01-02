// The Mac plug-ins' sounds, worked out before they are built: each preset of plugins/catalog.json as the song the engine plays, and
// each of its knobs as the numbers in that song the host's parameter moves (docs/TARGETS.md, The plug-ins).
//   node plugins/bake.mjs OUT [ID ...]     OUT/ID/plugin.json (what it is, its parameters, its presets' names) and
//                                          OUT/ID/bank.txt (one preset a line: {song, doc?, p: [where each parameter stands, 0..1]})
//                                          OUT/ID/settings.txt (every setting it has, and what each parameter covers: the test's)
// A parameter: { id, since (plugins/param-ids.json), name, short, group, unit, min, max, curve, names?, sets }: plugins/ui/moves.js says what each is.
import {cabinet as bindCabinet} from './cabinet.mjs';
import {gridAddress} from './shared.mjs';
import {response} from './response.mjs';
import {mainControls,family,destinations,specialize} from './families.mjs';
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { idOf, meaning, table, proposed } from './param-ids.mjs';
import { RACKS, PATCH, LFO, LOGS, DRONE_FIRST, FIRST, ON, west as WEST, leaves, covers } from './settings.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(HERE), UI = path.join(ROOT, 'ui');
const [out, ...only] = process.argv.slice(2); if (!out) { console.error('node plugins/bake.mjs OUT [ID ...]'); process.exit(2); }
/** @type {{plugins:BakeEntry[],version:string}} */
const catalog = JSON.parse(fs.readFileSync(path.join(HERE, 'catalog.json'), 'utf8'));
const harness = createRequire(import.meta.url)('../tests/headless.js');
if (!harness || typeof harness !== 'object' || !('boot' in harness) || typeof harness.boot !== 'function') throw Error('Missing headless harness');
/** @type {{ready:Promise<unknown>,frames(n:number):void}} */
const H = harness.boot(); await H.ready;
const scope = globalThis.window;
/** @param {unknown} w @returns {w is BakeWindow} */
function isLoaded(w) { return !!w && typeof w==='object' && 'S88' in w && 'S88Hosts' in w && 'S88Ops' in w && 'S88Schema' in w; }
if (!isLoaded(scope)) throw Error('Missing bank compiler dependencies');
/** @type {BakeWindow} */
const W = scope;
const M = W.S88, A = W.S88App, C = W.S88C, HS = W.S88Hosts, O = W.S88Ops, clone = /** @template T @param {T} x @returns {T} */ x => JSON.parse(JSON.stringify(x));
const library=JSON.parse(fs.readFileSync(path.join(UI, 'presets/patches.json'), 'utf8'));
/** @type {{id:string,name:string,kind:string,ref?:string}[]} */
const items=JSON.parse(fs.readFileSync(path.join(UI,'presets/library.json'),'utf8')).items;
/** @type {Record<string,string[]>} */
const panels=JSON.parse(fs.readFileSync(path.join(HERE,'rack-panels.json'),'utf8'));
const racks=JSON.parse(fs.readFileSync(path.join(UI,'spl/racks.json'),'utf8')).racks;
/** @param {string} title */
function rackOf(title) {
  const row=racks.find((/** @type {{title:string}} */ r)=>r.title===title);
  if(!row) throw Error(title);
  return row;
}
/** @param {string} kind @param {string} name */
function reference(kind,name) {
  const hit=items.find(x=>x.kind===kind && (kind==='drones'?x.ref:x.name)===name);
  if(hit) return hit.id;
  if(kind==='drones') return kind+':'+name;
  throw Error(kind+' '+name);
}
const patches = new Map(library.map((/** @type {{name:string,patch:object}} */ x) => [x.name, x.patch])), kits = new Map(JSON.parse(fs.readFileSync(path.join(UI, 'presets/kits.json'), 'utf8')).map((/** @type {{name:string}} */ x) => [x.name, x]));
// Preserve the operators addressed by existing automation. The app now stores
// these sounds as instrument controls, with a different set of parameters.
// MIT, ui/presets/patches.json at 0f48fa405c140aa5173905d9ab3f17f79f0c0fa6.
const models = JSON.parse(fs.readFileSync(path.join(HERE, 'model-patches.json'), 'utf8'));
const nice = (/** @type {string} */ s) => { s = String(s).replace(/_/g, ' ').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s; };

/** @param {object} song @returns {song is BakeSong} */
function isTrackSong(song) {
  return 'tracks' in song && Array.isArray(song.tracks) && song.tracks.length===1 && song.tracks[0]?.patch;
}
/** a song of one track, with nothing on the master but a limiter that catches what would clip */
/** @param {object} track */
function single(track, more = {}) {
  const s = M.initSong(1), tr = Object.assign(s.tracks[0], track); s.id = 'plugin'; s.name = 'PLUGIN'; delete s.host;
  tr.level = 80; tr.pan = 0; tr.color = 'RED'; tr.midiCh = 1; tr.cur = 0; delete tr.mute; delete tr.solo;
  tr.patterns = [Object.assign(clone(M.initSong(1).tracks[0].patterns[0]), { notes: [] })]; tr.inserts = (tr.inserts || []).filter(x => x && x.type !== 'OFF');
  Object.assign(s.mix, { comp: 0, glue: 0, tape: 0, monoBass: 0, limiter: 1, ceiling: -0.3, dither: 0 }); if (s.fx) s.fx = s.fx.map(f => Object.assign(f, { type: 'OFF', ret: 0 }));
  return Object.assign(s, more);
}
const moves = createRequire(import.meta.url)('./ui/moves.js');
/** @param {unknown} obj @returns {obj is BakeMoves} */
function isMoves(obj) { return !!obj && typeof obj==='object' && 'played' in obj && 'stands' in obj && 'numbers' in obj; }
if (!isMoves(moves)) throw Error('Missing parameter mappings');
const V = moves, words = W.S88Settings.nice, SCHEMA = W.S88Schema, first = 'Main';
/** a place in a song made to say what it leaves to its default (a host's value is put only where there is one) */
/** @param {object} song @param {PlugParam[]} params */
const fill = (song, params) => { for (const q of params) for (const s of q.sets) if (s.or !== undefined && !s.sub) { const o = V.at(song, s.path.slice(0, -1)), k = String(s.path.at(-1)); if (o && typeof o==='object' && Reflect.get(o,k) === undefined) Reflect.set(o,k,s.or); } return song; };
/** @type {Record<string,string>} */
const SHORT = { oscillator: 'Osc', envelope: 'Env', filter: 'Flt', second: '2nd', microphone: 'Mic', microphones: 'Mics', loudness: 'Amp', resonance: 'Res', attack: 'Atk', decay: 'Dec', sustain: 'Sus', release: 'Rel', voice: 'V', effect: 'Fx', feedback: 'Fb', route: 'Rt', amount: 'Amt', depth: 'Dpt', speed: 'Spd', triangle: 'Tri', setting: 'Set', stage: 'St', track: 'Trk', left: 'L', right: 'R', level: 'Lvl', width: 'Wid', 'and': '', the: '', of: '', to: '', takes: '', moves: '', at: '', each: '', on: 'On', from: 'From', frequency: 'Frq', cutoff: 'Cut', amplifier: 'Amp', mixer: 'Mix', channel: 'Ch', follows: 'Fol', keys: 'Keys' };
/** a name in eight letters or fewer, another for each: what is said of it from the shortest words up, numbers kept whole */
/** @param {PlugParam[]} list */
function shorts(list) {
  const used = new Set(); const cut = (/** @type {string} */ name, /** @type {number} */ spare) => { const w = name.replace(/[^\w# ]/g, ' ').split(/\s+/).filter(Boolean).map((x, i) => { const l = x.toLowerCase(); let y = SHORT[l] ?? (x.length > 4 ? x.charAt(0) + x.slice(1).replace(/[aeiou]/g, '') : x); if (i || /^[a-z]/.test(y)) y = y.slice(0, 1).toUpperCase() + y.slice(1); return y; }).filter(Boolean); const size = () => w.join('').length; while (size() > 8 - spare) { let k = -1; w.forEach((x, i) => { if (!/^\d+$/.test(x) && x.length > 1 && (k < 0 || x.length > (w[k]?.length || 0))) k = i; }); if (k < 0) { w.splice(-2, 1); continue; } const word=w[k]; if (!word) throw Error(name); w[k] = /\d$/.test(word) && word.length > 2 ? word.slice(0, -2) + word.slice(-1) : word.slice(0, -1); } return w.join(''); };
  for (const p of list) { if (p.name.length <= 8 && !used.has(p.name)) { p.short = p.name; used.add(p.name); } }
  for (const p of list) { if (p.short) continue; let s = cut(p.name.replace(/ to$/, ' goal'), 0); for (let i = 2; used.has(s); ++i) s = cut(p.name, String(i).length) + i; p.short = s; used.add(s); }
}
// the first twelve or so are the ones that matter most: a host's own page, and many a controller, shows eight. The rest are by module, each
// module together. (before a preset says where each stands: that is by their order)
const order = (/** @type {PlugParam[]} */ params) => { for (const p of params) if (!p.group) p.group = first; const seen = [...new Set(params.map(p => p.group))]; if (seen.includes(first)) seen.sort((a, z) => Number(z === first) - Number(a === first)); params.sort((a, z) => seen.indexOf(a.group) - seen.indexOf(z.group)); return params; };
/** @param {PlugParam[]} params @param {{name:string,song:object,doc?:object,map?:PlugMapping}[]} songs */
const bank = (params, songs) => order(params) && songs.map(({ name, song, doc, map }) => { fill(song, params); return { name, line: { song, ...(doc ? { doc } : {}), ...(map ? { map } : {}), p: params.map(q => { const move = ((map && q.key && map[q.key]) || q.sets)[0]; if (!move) throw Error(q.name); const x = V.stands(q, song, move);
    if(q.key?.startsWith('main.')) {
      if(x<0) throw Error(name+' has no standing value for '+q.key);
      return x;
    }
    return x < 0 ? V.norm(q, Number(q.sets[0]?.or ?? q.min)) : Math.round(x * 1e6) / 1e6; }) } }; });

/** @type {Record<PluginEntry['kind'],(entry:BakeEntry)=>BakeResult|Promise<BakeResult>>} */
const KINDS = {
  async track(e) {
    const params=mainControls();
    const deep=M.TRACK_PARAMS.filter(p=>p.at[0]==='patch'||p.id==='decay');
    for (const {id,name,min,max,at,def} of deep) {
      const label=id==='env'?'filter envelope':id==='age'?'converter wear':name.toLowerCase();
      params.push({key:id,name:'Track '+label,group:'Track',min,max,
        sets:[{path:['tracks',0,...at],t:[min,max],or:def}]});
    }
    if(e.id==='drums') {
      params.push({key:'accent',name:'Kit accent',group:'Kit',min:0,max:100,unit:'%',
        sets:Array.from({length:16},(_,i)=>({path:['tracks',0,'kit',i,'accent'],t:[0,100]}))});
      for(let pad=0;pad<16;++pad) for(const key of ['level','fine','decay']) {
        const group='Pad '+(pad+1),min=key==='fine'?-100:0,max=key==='decay'?4000:100;
        const field=key==='level'?[key]:['ops',0,...key==='fine'?['fine']:['env','d']];
        params.push({key:'pad'+(pad+1)+'.'+key,name:group+' '+key,group,min,max,
          unit:key==='fine'?'cents':key==='decay'?'ms':'%',sets:[{path:['tracks',0,'kit',pad,...field],t:[min,max]}]});
      }
    }
    if (e.id==='model') {
      const keys=Object.values(M.INSTRUMENTS).flatMap(x=>Object.keys(x.limits || {}));
      for (const key of [...new Set(keys)].sort()) {
        const label=key.replace(/^perc$/,'percussion').replace(/(level|pitch)$/,' $1').trim();
        params.push({key:'model:'+key,name:'Model '+label,group:'Model',min:0,max:100,unit:'%',
          sets:[{path:['tracks',0,'patch','instrument','controls',key],t:[0,100]}]});
      }
      const MODEL_PATCH=new Set(['player','handling','board','sympathy','hammerNoise','micPair','micPattern','micHeight','micLX','micLY','micRX','micRY','filter','keytrack','fshape','width','panMode']);
      const S=W.S88Settings, node=(/** @type {string} */ p)=>p.split('.').reduce((x,k)=>{
        const child=/^\d+$/.test(k)?x.item:x.fields[k];
        if (!child) throw Error(p);
        return child;
      },SCHEMA.patch);
      for (const [p,group,name,o={}] of PATCH) {
        if (!MODEL_PATCH.has(p)) continue;
        const s=node(p), d=S.how(s,p.split('.').pop()||''), path=['tracks',0,'patch',...p.split('.').map(k=>(/^\d+$/.test(k)?+k:k))];
        const names=o.names||(d.choices&&d.choices.map(x=>x))||(d.control==='switched'?ON:null), lo=o.min??s.min, hi=o.max??s.max;
        const long=d.curve==='cube';
        params.push({key:'patch:'+p,name,group,unit:names?'':o.unit||d.unit||'',min:names?0:o.show?o.show[0]:lo,max:names?names.length-1:o.show?o.show[1]:hi,
          ...(long?{curve:'cube'}:{}),...(names?{names}:s.t==='int'&&hi-lo<=32&&!o.show?{steps:hi-lo+1}:{}),...(o.none?{none:o.none}:{}),
          sets:[{path,t:names?[0,names.length-1]:[lo,hi],...(long?{as:1}:{}),or:s.def}]});
      }
    }
    /** @type {{name:string,song:BakeSong,doc?:object,map:PlugMapping}[]} */
    const songs=[];
    const groups=[], labels=[], refs=[];
    const names=new Set();
    /** @param {string} title @param {string} group @param {BakeSong} song @param {string} ref @param {object} [doc] @param {import('./families.mjs').Sound} [native] @param {BakePanel[]} [rack] */
    function add(title,group,song,ref,doc,native,rack=[]) {
      refs.push(ref);
      const tr=song.tracks[0], pad=tr.mode===3;
      const patch=native || (pad?tr.kit?.[0]:tr.patch);
      if (!patch) throw Error(title);
      const {map,labels:row}=destinations(patch,pad);
      if(e.id==='rack' && !map['main.tune']) {
        // A fixed-pitch mechanism cannot transpose. Give the last
        // position to its stereo placement and label it accordingly.
        map['main.tune']=[{path:['tracks',0,'pan'],t:[-100,100]}];
        row[7]='Pan';
      }
      const inst=Reflect.get(patch,'instrument');
      for(const [i,label] of row.entries()) row[i]=labelsEn.get(label)||label;
      specialize(e.id,tr,map,row,M,rack,ref);
      response(e.id,ref,tr,map,row);
      for(const [i,label] of row.entries()) row[i]=label
        .replace(/^Perc$/,'Percussion').replace(/^Vib\b/,'Vibrato')
        .replace(/^Res\b/,'Resonance').replace(/\bpos\b/,'position')
        .replace(/^Mod ratio$/,'Modulation ratio').replace(/ mod\b/,' modulation')
        .replace(/^Resonance Modulation depth$/,'Resonance modulation')
        .replace(/^Rhythm of$/,'Rhythm steps').replace(/^Rhythm turn$/,'Rhythm rotation')
        .replace(/^OSC ([ac])/,(_,letter)=>'Oscillator '+letter.toUpperCase())
        .replace(/^OSC /,'Oscillator ').replace(/^VCO /,'Oscillator ')
        .replace(/^VCA /,'Volume ').replace(/^VCF /,'Filter ')
        .replace(/^DCO /,'Digital oscillator ').replace(/^DCW /,'Wave shaping ')
        .replace(/ Envelope\b/,' envelope').replace(/^Track Level$/,'Track level')
        .replace(/^HP /,'High-pass ').replace(/^LP /,'Low-pass ')
        .replace(/^A(\d)$/,'Step $1 pitch').replace(/^B(\d)$/,'Step $1 timbre')
        .replace(/^Dial 1 far out$/,'Rotation width').replace(/^Dial 1 turning$/,'Rotation depth')
        .replace(/^Dial 1 a$/,'Front left').replace(/^Dial 1 b$/,'Front right')
        .replace(/^Dial 1 c$/,'Rear right').replace(/^Dial 1 d$/,'Rear left');
      if(e.id==='rack') for(const [i,label] of row.entries()) row[i]=label
        .replace(/^921b /,'').replace(/^Wave buffer s/,'Sine ').replace(/^Wave buffer c/,'Cosine ')
        .replace(/^F Modulation (\d+) depth$/,'Pitch modulation $1')
        .replace(/^Freq\b/,'Frequency').replace(/^Gen ([ab])$/,(_,k)=>'Oscillator '+k.toUpperCase())
        .replace(/^Of$/,'Steps').replace(/^T2$/,'Decay time').replace(/^L(\d)$/,'Stage $1 level')
        .replace(/^Envelope dec$/,'Envelope decay').replace(/^Op(\d)/,'Operator $1')
        .replace(/^(Fold|Level|Voice|Decay|Root|Mix)(\d)$/, '$1 $2');
      if (inst) for (const [key,t] of Object.entries(M.INSTRUMENTS[inst.id]?.limits || {})) {
        const path=['tracks',0,'patch','instrument','controls',key];
        map['model:'+key]=[{path,t}];
      }
      let name=title;
      for(let n=2;names.has(name);++n) name=title+' '+n;
      names.add(name);
      groups.push(group);
      labels.push(row);
      songs.push({name,song,map,...(doc?{doc}:{})});
    }
    if(e.id==='rack') {
      const first=['Silverfish','Walnut','Quintet','Field Case','Orrery','Hundred','West Distributor'];
      /** @param {string} title */
      const rank=title=>first.includes(title)?first.indexOf(title):first.length;
      racks.sort((/** @type {{title:string}} */ a,/** @type {{title:string}} */ b)=>rank(a.title)-rank(b.title));
      for(const {id,title,cabinet} of racks) {
        await C.exec('song.init',{}, {confirmed:true}); H.frames(1);
        const r=await A.splRun(fs.readFileSync(path.join(UI,'spl/racks',id+'.spl'),'utf8')); H.frames(1);
        if(r?.ok===false) throw Error(id+': '+r.error);
        const s=M.song, tr=s.tracks.find((_,i)=>HS.at(s,i));
        if(!tr) throw Error(id+': no playable rack');
        let doc=single({name:title,mode:tr.mode,patch:clone(tr.patch),inserts:clone(tr.inserts)},
          {tables:clone(s.tables),micro:clone(s.micro)});
        // Some legacy designs have a panel but no assigned live slots.
        // Use the app's assignment command so the compiled graph hears them.
        const controls=HS.panelParams(doc,0);
        const assigned=new Set(controls.filter(p=>p.slot>=0).map(p=>p.slot));
        // Large cabinets list the modules in physical order. Start with
        // the controls actually patched into this particular voice.
        const keys=panels[id];
        const original=keys?V.played(HS,O,doc):null;
        const candidates=keys?keys.map(key=>{
          const p=controls.find(c=>c.key===key);
          if(!p || p.slot>=0 || Reflect.get(p,'why')) throw Error(id+' '+key);
          return p;
        }):controls.filter(p=>p.slot<0 && !Reflect.get(p,'why'));
        for(const p of candidates) {
          if(assigned.size>=8) break;
          let slot=0;
          while(assigned.has(slot)) ++slot;
          const edit=HS.assignOps(doc,0,p.key,slot);
          if(edit.error) continue;
          doc=O.applyAll(doc,edit.ops);
          assigned.add(slot);
        }
        const knobs=HS.panelParams(doc,0).sort((a,b)=>a.slot-b.slot)
          .map(p=>({...p,label:NAMES[p.label] || p.label}));
        const song=V.played(HS,O,doc);
        // The whole-instrument design installs the same dial defaults on
        // both racks. Give Orbit its faster rotation on the assigned dial.
        if(id==='west-distributor-orbit') {
          for(const rack of [doc,song]) {
            const dials=Reflect.get(rack.tracks[0].patch,'rack');
            dials[0]=42;
          }
        }
        if(original) {
          bindCabinet(original,song,candidates.map((p,slot)=>({...p,slot})));
          Reflect.set(doc.tracks[0].patch,'rack',Reflect.get(song.tracks[0].patch,'rack'));
        }
        const patch=doc.tracks[0].patch;
        const panel=destinations(patch,false);
        if(!Object.keys(panel.map).length) {
          // An input-only rack is an insert. Excite it from a played voice
          // and feed its track inlet from this strip.
          const net=JSON.parse(Reflect.get(song.tracks[0].patch.ops[0],'net'));
          const inlet=net.cables.find((/** @type {string[]} */ c)=>c[0]==='in.track');
          if(!inlet) throw Error(title+' has no input');
          inlet[0]='in.audio';
          const controls=Reflect.get(patch,'rack');
          const p=[50,50,50,50,...controls];
          const excited=single({name:title,patch:M.patch(clone(library[0].patch)),inserts:[{type:'USER',net:JSON.stringify(net),on:1,mix:100,p}]});
          add(title,cabinet,excited,'racks:'+id,doc,undefined,knobs);
        } else add(title,cabinet || 'Rack',song,'racks:'+id,doc,patch,knobs);
      }
      // Keep the original autonomous instrument as well as the SPL racks.
      const old=await KINDS.west(e);
      // Keep the former bank as a test fixture, outside the bundle.
      fs.mkdirSync(path.join(out,e.id),{recursive:true});
      fs.writeFileSync(path.join(out,e.id,'distributor.json'),JSON.stringify(old));
      const head=rackOf('West Distributor');
      for(const {name,line} of old.presets) {
        const song=single({name:head.title},{distributor:line.song});
        const order=[10,11,2,3,4,5,0,1,6,7,8,9,12,13];
        /** @type {PlugMapping} */
        const map={};
        const row=[];
        for(const [i,n] of order.entries()) {
          const q=old.params[n],key=params[i]?.key;
          if(!q || !key) throw Error(name);
          map[key]=q.sets.map(m=>({...m,path:['distributor',...m.path]}));
          row.push(q.name);
        }
        refs.push('racks:'+head.id);
        groups.push(head.title);
        labels.push(row);
        songs.push({name:head.title+' · '+name,song,doc:song,map});
      }
    } else if(e.id==='clockwork') {
      const folder=path.join(UI,'spl/room/clockwork');
      for(const file of fs.readdirSync(folder).filter(f=>f.endsWith('.spl')).sort()) {
        const text=fs.readFileSync(path.join(folder,file),'utf8');
        await C.exec('song.init',{}, {confirmed:true}); H.frames(1);
        const r=await A.splRun(text); H.frames(1);
        if(r?.ok===false) throw Error(file+': '+r.error);
        const s=JSON.parse(M.songForEngine(M.song));
        const tr=s.tracks.find((/** @type {BakeTrack} */ t)=>t.inserts.some(x=>x.tabletop));
        if(!tr) throw Error(file);
        const name=text.match(/@title (.*)/)?.[1]||file;
        const song=single(tr,{bpm:s.bpm});
        // Belt-driven instruments can have a score on a separate stand.
        for(const stand of s.tracks) if(stand!==tr && stand.patterns?.[0]?.notes?.length)
          song.tracks.push(stand);
        songs.push({name,song,map:{cloth:[{path:['tracks',0,'inserts',0,'tabletop'],sub:['cloth'],t:[0,1]}]}});
        groups.push('Clockwork'); labels.push([]);
      }
      // The app's geared movement lives in Machine Builder's fourthhand unit.
      // Use the same serialized plate as a native insert, without the rack.
      await C.exec('song.init',{}, {confirmed:true}); H.frames(1);
      const run=await A.splRun(fs.readFileSync(path.join(UI,'spl/racks',rackOf('Machine Builder').id+'.spl'),'utf8')); H.frames(1);
      if(run?.ok===false) throw Error(run.error);
      const host=M.song.tracks.find((_,i)=>HS.at(M.song,i));
      if(!host) throw Error('Missing Machine Builder');
      const played=V.played(HS,O,single({mode:host.mode,patch:clone(host.patch),inserts:clone(host.inserts)},
        {tables:clone(M.song.tables),micro:clone(M.song.micro)}));
      const net=JSON.parse(Reflect.get(played.tracks[0].patch.ops[0],'net'));
      const fourth=net.slots.find((/** @type {{unit:string}} */ x)=>x.unit==='fourthhand')?.config.fourth;
      if(!fourth) throw Error('Missing movement');
      const gear=['tracks',0,'inserts',0,'fourth'];
      songs.push({name:'Fourth Hand · Lullaby',song:single({mode:0,inserts:[{type:'USER',on:1,mix:100,fourth}]}),
        map:{level:[{path:gear,sub:['level'],t:[0,100]}],cloth:[{path:gear,sub:['felt'],t:[0,100]}]}});
      groups.push('Clockwork'); labels.push(['Level','Felt']);
      params.splice(0,params.length,...['level','cloth'].map(key=>({name:nice(key),key,min:0,max:100,
        sets:[{path:['tracks',0,'inserts',0,'tabletop'],sub:[key],t:[0,100]}]})));
    } else {
      if(e.id==='drums') for(const {name,group,kit} of kits.values())
        add(name,group,single({name,mode:3,kit:clone(kit)}),reference('kits',name));
      for(const {name,group,patch,ref} of [...library,...extra]) if(family(patch)===e.id)
        add(name,group,single({name,mode:0,patch:M.patch(clone(patch))}),ref || reference('patches',name));
      if(e.id==='model') for(const section of JSON.parse(fs.readFileSync(path.join(HERE,'model-variations.json'),'utf8'))) {
        const old=await KINDS.model({...e,...section});
        for(const {name,line} of old.presets) {
          const song=line.song;
          if(!isTrackSong(song)) throw Error(name);
          add(name,section.group,song,reference('patches',section.presets.find((/** @type {{name:string}} */ q)=>q.name===name).from));
        }
      }
    }
    if(!songs.length) throw Error(e.id);
    // Keep unfiltered physical-model presets open at Track cutoff = 127 (100%) / resonance = 0,
    // so resetting Track cutoff in a DAW never closes a 12 dB low-pass filter to 7.18 kHz.
    if(e.id==='model') for (const {name,song} of songs) {
      const p=song.tracks[0]?.patch;
      if (!p) continue;
      if (p.filter===1 && p.cut===110 && name!=='Talking acid') p.filter=0;
      if (p.filter===0) { p.cut=127; p.res=0; }
    }
    return {params,groups,labels,refs,all:params.map(p=>p.key),presets:bank(params,songs)};
  },
  effect(e) {
    if(e.insert==='GRID') {
      /** @type {PlugParam[]} */
      const params=[];
      for(let i=0;i<15;++i) {
        const path=['tracks',0,'inserts',i], group='Slot '+(i+1);
        for(const key of ['mix','on','p0','p1','p2','p3','p4','p5','p8']) {
          const k=key.startsWith('p')?Number(key.slice(1)):-1;
          const name=k<0?nice(key):'Control '+(k+1);
          const max=key==='on'?1:100;
          params.push({key:i?i+'.'+key:key,name:i?group+' '+name:name,group,min:0,max,
            ...(max===1?{names:ON}:{unit:'%'}),slot:k,
            sets:[{path:k<0?[...path,key]:[...path,'p',k],t:[0,max]}]});
        }
      }
      // Append deck addresses after the original 135, keeping their order.
      // Pan is a separate bank so no existing host index moves.
      for(const bank of [[6,7,...Array.from({length:39},(_,j)=>9+j),157],[48,49,50,51],Array.from({length:16},(_,j)=>213+j)])
      for(let i=0;i<15;++i) for(const k of bank) {
        // bank() sorts by group. Each appended bank must have its own
        // groups so that the host order still agrees with Grid::address.
        const key='p'+k, group='Slot '+(i+1)+(k>=213?' taps':k>=48 && k<=51?' pan':' details');
        params.push({key:i?i+'.'+key:key,name:group+' '+(k+1),group,min:0,max:100,slot:k,unit:'%',
          sets:[{path:['tracks',0,'inserts',i,'p',k],t:[0,100]}]});
      }
      /** @type {string[]} */
      const groups=[];
      /** @type {string[][]} */
      const labels=[];
      /** @type {{name:string,song:object,map:PlugMapping}[]} */
      const songs=[];
      /** @type {Record<string,PlugParam[]>} */
      const effects={};
      // what each effect says of itself, for its picture on the board and its own panel
      /** @type {Record<string,object>} */
      const faces={};
      /** @param {object} song @returns {PlugInsert[]} */
      function slots(song) {
        if(!('tracks' in song) || !Array.isArray(song.tracks) || !Array.isArray(song.tracks[0]?.inserts))
          throw Error('Missing insert chain');
        return song.tracks[0].inserts;
      }
      const outputTrim=new Map([
        ['Limit · Pumping compressor',-11],['Limit · More attack',-7],
        ['Fuzz · Edge amp',-8],['Fuzz · Crunch amp',-11]
      ]);
      /** @param {string} name @param {string} group @param {PlugInsert[]} inserts */
      function add(name,group,inserts) {
        // These library entries used a zero-width stereo field.
        const mod=inserts[0];
        if(mod && name==='Mod · Quick autopan') mod.p[2]=80;
        if(mod && name==='Mod · Extra wide') {
          mod.p[2]=100;
          mod.p[8]=80;
        }
        // Leave headroom for the compressor transients and driven amps.
        const trim=outputTrim.get(name);
        if(trim!=null) {
          const x=inserts[0];
          const output=x && effects[x.type]?.find(q=>q.name==='Output');
          if(!x || output?.slot==null) throw Error(name+' has no output trim');
          x.p[output.slot]=100*(trim-output.min)/(output.max-output.min);
        }
        const song={v:5,bpm:120,key:0,scale:'MAJOR',tracks:[{mode:4,inserts:inserts.map((x,slotId)=>({...x,slotId}))}]};
        /** @type {PlugMapping} */
        const map={};
        const row=[];
        for(const q of params) {
          const path=q.sets[0]?.path;
          const slot=Number(path?.[3]), x=inserts[slot];
          if(!x || !path || !q.key) continue;
          const spec=effects[x.type]?.find(v=>v.slot===q.slot);
          if(spec && x.type==='LOOPLAB' && spec.sets[0]) map[q.key]=[{path,t:spec.sets[0].t}];
          row.push(spec?.name || q.name);
        }
        groups.push(group);
        labels.push(row.slice(0,inserts.length*9));
        songs.push({name,song,map});
      }
      for(const type of ['LIMIT','FILTER','FUZZ','FREQ','DELAY','VERB','MOD','PITCH','BEAT','LOOP']) {
        const part=KINDS.effect({...e,insert:type+'LAB'});
        if(part instanceof Promise) throw Error(type);
        const detail=part.params.filter(q=>q.slot!=null && q.slot>=0);
        shorts(detail);
        effects[type+'LAB']=detail;
        if(part.sheet) faces[type+'LAB']=part.sheet;
        for(const {name,line} of part.presets)
          add(nice(type)+' · '+name,nice(type)+' Lab',slots(line.song));
      }
      /** @param {string} name @param {string[]} titles */
      function chain(name,titles) {
        add(name,'Chains',titles.map(title=>{
          const sound=songs.find(v=>v.name===title);
          if(!sound) throw Error(title);
          const first=slots(sound.song)[0];
          if(!first) throw Error(title);
          return first;
        }));
      }
      chain('Shuffled spring',['Delay · Shuffled echo','Verb · Dub spring']);
      chain('Close drum room',['Verb · Small room','Limit · Level a line']);
      chain('Tape and plate',['Delay · Skipping tape echo','Verb · Shared plate','Limit · Level a line']);
      // Settings compares the first program's display with the host.
      const first=slots(songs[0]?.song || {});
      const display=params.map(q=>{
        const slot=first[Number(q.sets[0]?.path[3])];
        if(!slot || !gridAddress(slot.type,q.slot)) return q;
        return effects[slot.type]?.find(d=>d.slot===q.slot) || q;
      });
      return {params,display,groups,labels,keyed:true,sheet:{effects,faces},
        all:params.map(p=>p.key),presets:bank(params,songs)};
    }

    // Use the same preset expander as the board, including the Loop palettes
    // and the additional Library folder. No user presets enter the bundle.
    const require = createRequire(import.meta.url);
    require('../ui/kit/fx-face.js');
    require('../ui/kit/fx-labs.js');
    const type = e.insert, x = M.insert({ type }), sheet = W.S88FxFace.sheetOf(x, M.initSong(1));
    const defs = W.S88D.insertParams(x), path = ['tracks', 0, 'inserts', 0];
    const loop = type === 'LOOPLAB', used = new Set(['Mix','On']);
    /** @type {PlugParam[]} */
    const params = defs.map((d,k) => {
      const q = sheet.params[k]; if (!q) throw Error(d.id); const min = d.min ?? 0, max = d.max ?? 100;
      const group = loop ? 'Deck ' + 'ABCD'[k>=48?k-48:Math.floor(k/12)] : q.out ? first : q.group || first;
      let name = loop ? group + ' ' + q.label.replace(/^.[ ]· /, '') : q.label;
      if (/^Part /.test(group) && name !== group) name = name==='Part' ? group : group + ' ' + name.replace(/ \d+$/, '');
      const n = d.id.match(/\d+$/)?.[0];
      if (n && !loop && !/\d/.test(name)) name += ' ' + n;
      if (used.has(name)) name = group + ' ' + name;
      if (used.has(name)) name += ' ' + d.id;
      used.add(name);
      const scaled = ['linear','exp'].includes(q.scale) && q.high > q.low && !loop;
      const marks = q.scale==='switch' ? {0:'Off',100:'On'} : q.marks;
      return { name, group:loop && k>=48?'Pan':group, key:'control.' + d.id, slot:k, ...(marks ? {marks} : {}),
        min:scaled?q.low:min, max:scaled?q.high:max, unit:scaled?q.unit:loop?q.unit:q.list?'':'%',
        ...(scaled && q.scale==='exp' && q.low>0 ? {curve:'log'} : {}),
        ...(q.list ? {names:q.list} : {}), sets:[{path:[...path,'p',k],t:[min,max]}] };
    });
    // Matrix codes are sparse. In the second bank 1.25 and 1 address
    // different controls. Never pass arbitrary fractions to the face.
    if (!loop) {
      const {matrix,fields,kind} = sheet.lab;
      const targets = new Map([[99,'Mix']]);
      for (const q of params) {
        const k = q.slot; if (k==null) throw Error(q.name);
        if (k && fields[k]?.[3]) continue;
        if (k < matrix) targets.set(k < 64 ? k : k-64+.25,q.name);
        else if (k < matrix+96) {
          if ((k-matrix)%3===2) targets.set(64+(k-matrix-2)/3,q.name);
        } else if (kind==='delay' && k>=matrix+98) targets.set(k-98-64+.25,q.name);
        else if (!['pitch','beat','delay'].includes(kind) && k>=matrix+97) targets.set(k-97,q.name);
      }
      const source = ['Off','Wave 1','Wave 2','Wave 3','Wave 4','Envelope 1','Envelope 2','Follower'];
      const sources = new Map([[0,'Off']]);
      for (let via=0;via<8;++via) for (let from=1;from<8;++from)
        sources.set(from+8*via,String(source[from])+(via?' via '+source[via]:''));
      for (let r=matrix;r<matrix+96;r+=3) for (const [j,list] of [sources,targets].entries()) {
        const q=params[r+j], codes=[...list.keys()].sort((a,b)=>a-b);
        if (!q?.sets[0]) throw Error(type);
        q.names=codes.map(code=>String(list.get(code)));
        q.min=0; q.max=codes.length-1;
        q.sets[0].t=codes;
      }
    }
    for (const key of ['mix','on']) {
      const max = key==='mix'?100:1;
      params.push({name:nice(key),key,min:0,max,unit:max===1?'':'%',...(max===1?{names:ON}:{}),sets:[{path:[...path,key],t:[0,max]}]});
    }
    // The face packs three independent settings into each wave clock.
    // Expose those settings separately, leaving the track-owner bits alone.
    if (!loop) for (let wave=0;wave<4;++wave) {
      for (const [field,shift] of /** @type {const} */ ([['Clock',0],['Turns',6],['Beats',10]])) {
        const key = 'wave'+(wave+1)+'.'+field.toLowerCase(), max = shift ? 15 : 4;
        params.push({name:'Wave '+(wave+1)+' '+field.toLowerCase(),group:'Timing',key,wave,shift,
          unit:'', min:shift?1:0, max:shift?16:4, ...(shift ? {steps:16} :
            {names:['Free','Division','Follow','Multiply','Restart']}),
          sets:[{path:['timing',key],t:[0,max]}]});
      }
    }
    const before = W.S88L;
    W.S88L = {presets:{inserts:require('../ui/presets/inserts.json')}};
    const sounds = W.S88Labs.library({sheet,x:()=>x,full:()=>x.p.slice()}).filter(p=>p.p);
    W.S88L = before;
    const names = new Set();
    const songs = sounds.map(p => {
      let name = p.label.replace(/leveller/g,'leveler');
      if (names.has(name)) name += ' (library)';
      names.add(name);
      const insert = {...x, p:p.p, mix:p.mix??x.mix, on:p.on??1, rows:p.rows||[], labClock:p.labClock||[0,0,0,0], gain:p.gain||0, ir:p.ir||''};
      const timing = Object.fromEntries(params.filter(q=>q.wave!=null).map(q=>
        [q.key,(Number(insert.labClock[Number(q.wave)])>>Number(q.shift))&(q.shift?15:7)]));
      return { name, song:{v:5,bpm:120,key:0,scale:'MAJOR',timing,tracks:[{mode:4,inserts:[insert]}]} };
    });
    return {params, sheet, all:params.map(p=>p.key), presets:bank(params,songs), keyed:!!W.S88D.insertDef(type).keyed};
  },

  west() {
    /** @type {BakeWindow['S88WestDistributorDsp']} */
    const D = W.S88WestDistributorDsp || (createRequire(import.meta.url)('../ui/west-distributor-dsp.js'), Reflect.get(globalThis,'S88WestDistributorDsp') || W.S88WestDistributorDsp);
    const list = Object.values(D.PRESETS);
    if(!list[0]) throw Error('Missing Distributor bank');
    /** @type {[string,PlugPath][]} */
    const P = [['Master', ['master']], ['Spring', ['spring']], ...[0, 1, 2, 3].map(/** @returns {[string,PlugPath]} */ c => ['Channel ' + (c + 1) + ' level', ['distLevel', c]]), ...[0, 1, 2, 3].map(/** @returns {[string,PlugPath]} */ c => ['Dial ' + (c + 1) + ' rate', ['rates', c]]), ['Fold', ['mixer', 0, 1]], ['FM', ['mixer', 0, 2]]];
    /** @type {PlugParam[]} */
    const params = [...P.map(([name, p]) => ({ name, unit: '%', min: 0, max: 100, sets: [{ path: p, t: [0, 1] }] })), ...WEST().map(([p, group, name, r, c]) => (isWords(r) ? { name, group, unit: '', min: 0, max: r.length - 1, names: Array.isArray(c)?c:[], sets: [{ path: p, words: r, t: [0, r.length - 1] }] }
      : c === 'keys' ? { name, group, unit: 'keys', min: Number(r[0]), max: Number(r[1]), steps: Number(r[1]) - Number(r[0]) + 1, sets: [{ path: p, t: r }] } : c ? { name, group, unit: '', min: 0, max: 1, names: c, sets: [{ path: p, t: r }] } : { name, group, unit: '%', min: Number(r[0]) * 100, max: 100, sets: [{ path: p, t: r }] }))];
    return { params, all: leaves({ ...D.createState(list[0].id) }), presets: bank(params, list.map(p => { const s = D.createState(p.id); if (s.preset !== p.id) D.applyPreset(s, p.id); return { name: nice(p.name), song: Object.assign(clone(s), { power: false }) }; })) };
  },
  drone(e) {
    const D = W.S88DroneVoices, T = W.S88DroneTunings, box = ['tracks', 0, 'inserts', 0, 'drone'], logs = LOGS(D), DIVS = M.LFO_DIVS.map(x => words(x).replace('Dot', 'dot'));
    // Probe four continuous insert controls. Presets keep their own insert types.
    const whole = D.state({ inserts: Array.from({ length: D.INSERTS }, (_, i) => ({ id: i + 1, type: 'USER' })) }), first12 = new Map(DRONE_FIRST);
    /** the place a control sets, found by setting it */
    const place = (/** @type {string} */ id) => { const a = clone(whole), b = clone(whole), ca = D.control(a, id), cb = D.control(b, id); if (!ca || !cb) throw Error(id); ca.set(ca.lo); cb.set(cb.hi);
      /** @type {PlugPath} */
      let to = []; const walk = (/** @type {unknown} */ x, /** @type {unknown} */ y, /** @type {PlugPath} */ p) => { if (typeof y !== 'object' || !y) { if (x !== y) to = p; return; } for (const k of Object.keys(y)) walk(V.at(x,[k]), Reflect.get(y,k), [...p, Array.isArray(y) ? (p.length === 1 && p[0] === 'inserts' ? { id: y[+k].id } : +k) : k]); }; walk(a, b, []); return { c: ca, to }; };
    const insert = (/** @type {number} */ k) => { const most = Object.fromEntries(M.INSERT_TYPES.filter(t => t.params[k] && t.params[k].list).map(t => [t.name, Number(t.params[k]?.list?.length) - 1])); return (/** @type {number} */ i) => ({ of: ['inserts', { id: i }, 'type'], most }); };
    /** @param {string} id @param {string} [group] @returns {PlugParam} */
    const turn = (id, group=first) => { // (one that an LFO can move too: the lab says its range, its words and how it reads)
      const { c, to } = place(id), leaf = id.split('.').pop() || '', say = first12.get(id), l = logs[id] || logs[leaf], key = leaf === 'ratio', fx = /^i(\d+)\.p(\d)$/.exec(id), name = say || (fx ? `Effect ${fx[1]} setting ${fx[2]}` : /^i\d+\.mix/.test(id) ? `Effect ${id.slice(1).split('.')[0]} mix` : words(c.name).replace(/^(\d)/, 'Band $1')), q = { name: name === 'Low' ? 'Band low' : name, group: say ? first : group, unit: '%', min: c.lo, max: c.hi, sets: [{ path: box, sub: to, t: [c.lo, c.hi] }] };
      if (say) return { ...q, min: 0, max: 100 };
      if (key) return { ...q, name: q.name.replace('ratio', 'pitch in the tuning'), min: 0, max: 100, sets: [{ path: box, sub: to, t: [0, 60], by: { of: ['tuning'], most: Object.fromEntries(T.LIST.map(t => [t.id, t.pitches.length - 1])) } }] };
      if (fx) { const by = insert(Number(fx[2]) - 1)(Number(fx[1])); return { ...q, min: 0, max: 100, sets: [{ path: box, sub: to, t: [0, 100], ...(Object.keys(by.most).length ? { by } : {}) }] }; }
      if (l) { const [unit, f] = l; if (Math.abs(Math.log(f((c.lo + c.hi) / 2) / Math.sqrt(f(c.lo) * f(c.hi)))) > 1e-6) throw new Error(id + ' is no longer by octaves'); return { ...q, unit, min: +f(c.lo).toPrecision(6), max: +f(c.hi).toPrecision(6), curve: 'log' }; }
      if (leaf === 'color') return { ...q, unit: '', min: 0, max: D.COLORS.length - 1, names: D.COLORS.map(words), between: 1 };
      if (leaf === 'holes') return { ...q, unit: '', steps: c.hi - c.lo + 1 };
      if (['x', 'y', 'z'].includes(leaf)) return { ...q, min: 0, max: 100 };
      return { ...q, unit: Object.entries({ fine: 'cents', tune: 'st', pan: 'pan', turn: '\u00b0', tilt: '\u00b0', phase: '\u00b0', start: '\u00b0' }).find(([k])=>k===leaf)?.[1] || '%' };
    };
    /** @type {(group:string,name:string,sub:PlugPath,names:string[],words?:string[])=>PlugParam} */
    const pick = (group, name, sub, names, w) => ({ name, group, unit: '', min: 0, max: names.length - 1, names, sets: [{ path: box, sub, ...(w ? { words: w } : {}), t: [0, names.length - 1] }] });
    /** @type {(count:number,make:(i:number)=>PlugParam[])=>PlugParam[]} */
    const n = (count, f) => Array.from({ length: count }, (_, i) => f(i + 1)).flat(), CUBES = D.CUBES, KINDS_ = D.MODULE_KINDS.map(k => k[0]);
    const params = [...['drive', 'space', 'level', 'feed'].map(id => turn(id)), ...['glide', 'spread'].map(k => ({ name: first12.get(k) || k, group: first, unit: '%', min: 0, max: 100, sets: [{ path: box, sub: [k], t: [0, 100] }] })), ...n(4, i => [turn(`v${i}.level`)]), turn('orbit.speed'),
      { ...pick('Notes', 'Tuning', ['tuning'], T.LIST.map(t => words(t.name)), T.LIST.map(t => t.id)), sets: ['tuning', 'ratios'].map(k => ({ path: box, sub: [k], words: T.LIST.map(t => (k === 'tuning' ? t.id : JSON.parse(D.told(D.state({ ...whole, tuning: t.id }))[0][1]).ratios)), t: [0, T.LIST.length - 1] })) }, pick('Notes', 'Key', ['root'], D.NOTES), { name: 'Octave', group: 'Notes', unit: '', min: 0, max: 5, steps: 6, sets: [{ path: box, sub: ['oct'], t: [0, 5] }] },
      ...n(4, i => { const g = 'Voice ' + i, v = ['voices', i - 1]; return [turn(`v${i}.ratio`, g), turn(`v${i}.fine`, g), turn(`v${i}.pan`, g), turn(`v${i}.noise`, g), turn(`v${i}.color`, g), pick(g, g + ' cube', [...v, 'cube'], CUBES.map(words), CUBES), ...['x', 'y', 'z'].map(k => turn(`v${i}.${k}`, g)), pick(g, g + ' muted', [...v, 'mute'], ON), pick(g, g + ' alone', [...v, 'solo'], ON),
        pick(g, g + ' in orbit', [...v, 'orbit'], ON), ...['size', 'stretch', 'turn', 'tilt', 'period', 'start'].map(k => turn(`v${i}.${k}`, g)), pick(g, g + ' orbit held', [...v, 'still'], ON), pick(g, g + ' orbit backwards', [...v, 'back'], ON), turn(`v${i}.shut`, g), turn(`v${i}.fall`, g), turn(`v${i}.holes`, g), ...n(16, k => [turn(`v${i}.peg${k}`, g)])]; }),
      ...n(8, i => { const g = 'Feedback ' + i; return [pick(g, g + ' kind', ['modules', i - 1, 'kind'], KINDS_.map(words), KINDS_), ...['tune', 'tone', 'level'].map(k => turn(`f${i}.${k}`, g))]; }),
      ...n(D.BANDS.length, i => [turn('bank.' + i, 'Filter bank')]), ...['time', 'feedback', 'tone', 'mix'].map(k => turn('delay.' + k, 'Delay')), pick('Delay', 'Delay in time', ['delay', 'div'], DIVS.slice(0, D.DELAY_DIVS + 1)),
      pick('Orbit', 'Orbit for', ['orbit', 'for'], ['Headphones', 'Speakers'], ['PHONES', 'SPEAKERS']), turn('orbit.doppler', 'Orbit'), ...['rate', 'soft', 'swing'].map(k => turn('pulse.' + k, 'Pulse')), pick('Pulse', 'Pulse in time', ['pulse', 'div'], DIVS.slice(0, D.DELAY_DIVS + 1)),
      ...n(D.LFOS, i => { const g = 'LFO ' + i, l = ['lfos', i - 1]; return [turn(`lfo${i}.rate`, g), turn(`lfo${i}.depth`, g), pick(g, g + ' shape', [...l, 'shape'], M.LFO_SHAPES.map(words)), pick(g, g + ' in time', [...l, 'div'], DIVS), ...['phase', 'x', 'y', 'z'].map(k => turn(`lfo${i}.${k}`, g))]; }),
      ...n(D.INSERTS, i => { const g = 'Effect ' + i; return [pick(g, g + ' on', ['inserts', { id: i }, 'on'], ON), turn(`i${i}.mix`, g), ...n(7, k => [k > 4 ? { name: `${g} setting ${k}`, group: g, unit: '%', min: 0, max: 100, sets: [{ path: box, sub: ['inserts', { id: i }, 'p', k - 1], t: [0, 100], by: insert(k - 1)(i) }] } : turn(`i${i}.p${k}`, g)])]; })];
    // Keep the previous order for hosts that remember a knob by index.
    params.push(turn('pulse.follower', 'Pulse'), turn('pulse.bar', 'Pulse'));
    const all = leaves({ ...whole, inserts: Object.fromEntries(whole.inserts.map(x => [x.id, { ...x, p: Array(7).fill(0) }])) });
    /** @type {string[]} */
    const drones=e.drones || JSON.parse(fs.readFileSync(path.join(HERE,'drone-presets.json'),'utf8'));
    if(!drones[0]) throw Error('Missing Drone bank');
    return { params, all, refs:drones.map(id=>reference('drones',id)), presets: bank(params, drones.map((/** @type {string} */ id) => { const s = D.preset(id), song = D.song(s), p = D.PRESETS.find(x => x.id === id); if (!p) throw Error(id); song.id = 'plugin'; return { name: nice(p.name), song, doc: s }; })), root: D.root(D.preset(drones[0])) };
  },
  model(e) {
    const songs = e.presets.map(q => {
      const patch = clone(models[q.from] || patches.get(q.from) || (() => { throw new Error('No sound called ' + q.from); })());
      // Variations address operator fields. Expand a control-only model just as the Synth Book does.
      const full = M.patch(patch.instrument ? W.S88FitJob.resonator(patch) : patch), { env, ...op } = q.op; Object.assign(full.ops[0], op); Object.assign(full.ops[0].env, env || {});
      full.name = q.name; full.filter = 0; full.cut = 127; full.res = 0; Object.assign(full, q.patch); return { name: q.name, song: single({ name: q.name.toUpperCase().slice(0, 14), mode: e.mono && !q.poly ? 1 : 0, patch: full }) };
    });
    // each number of the instrument has a name for what is played: one parameter for them all, called by each
    const wordsOf = new Map(); for (const { song } of songs) { const o = song.tracks[0].patch.ops[0]; for (const [k, label, , mask] of M.KINDS[o.type]?.fields || []) { if (mask && !(Math.floor(mask / 2 ** o.wave) % 2)) continue; if (!wordsOf.has(k)) wordsOf.set(k, new Set()); wordsOf.get(k).add(nice(label)); } }
    const op = ['tracks', 0, 'patch', 'ops', 0], top = (/** @type {string} */ k) => (['pos', 'posY', 'posZ'].includes(k) ? 127 : 100), pct = { unit: '%', min: 0, max: 100 };
    /** @type {PlugParam[]} */
    const params = [...['pos', 'posY', 'posZ', 'damp', 'snap', 'cons', 'breath', 'dens', 'detune', 'sub'].filter(k => wordsOf.has(k)).map(k => ({ name: [...wordsOf.get(k)].slice(0, 3).join(' / '), field: k, ...pct, sets: [{ path: [...op, k], t: [0, top(k)] }] })),
      { name: 'Tone', ...pct, sets: [{ path: ['tracks', 0, 'patch', 'cut'], t: [30, 127] }] }, ...(e.mono || e.id === 'stellate-strings' ? [{ name: 'Attack', unit: 'ms', min: 0, max: 2000, curve: 'square', sets: [{ path: [...op, 'env', 'a'], t: Array.from({ length: 33 }, (_, i) => Math.round(2000 * (i / 32) ** 2)) }] }] : []),
      { name: 'Release', unit: 'ms', min: 0, max: 4000, curve: 'square', sets: [{ path: [...op, 'env', 'r'], t: Array.from({ length: 33 }, (_, i) => Math.round(4000 * (i / 32) ** 2)) }] }, { name: 'Play', unit: '', min: 0, max: 1, names: ['Chords', 'One note'], sets: [{ path: ['tracks', 0, 'mode'], t: [0, 1] }] }, { name: 'Level', ...pct, sets: [{ path: ['tracks', 0, 'level'], t: [0, 100] }] }].filter(p => !(e.without || []).includes(p.name));
    // and the rest of the sound: the schema says each one's range and its choices (ui/os/doc/schema.js, settings.js), settings.mjs what it is called here
    const S = W.S88Settings, node = (/** @type {string} */ p) => p.split('.').reduce((x, k) => {
      const child=/^\d+$/.test(k) ? x.item : x.fields[k];
      if (!child) throw Error(p);
      return child;
    }, SCHEMA.patch), have = () => new Set(params.map(p => p.sets[0]?.path.join('.')));
    /** @param {string} p @param {string} group @param {string} name @param {import('./settings.mjs').PatchOptions} [o] */
    const add = (p, group, name, o = {}) => { const s = node(p), d = S.how(s, p.split('.').pop() || ''), path = ['tracks', 0, 'patch', ...p.split('.').map(k => (/^\d+$/.test(k) ? +k : k))], names = o.names || (d.choices && d.choices.map(x => (/^[\d./]+K$/.test(x) ? x : x))) || (d.control === 'switched' ? ON : null), lo = o.min ?? s.min, hi = o.max ?? s.max; if (have().has(path.join('.'))) return;
      const long = d.curve === 'cube'; params.push({ name, group, field: undefined, unit: names ? '' : o.unit || d.unit || '', min: names ? 0 : o.show ? o.show[0] : lo, max: names ? names.length - 1 : o.show ? o.show[1] : hi, ...(long ? { curve: 'cube' } : {}), ...(names ? { names } : s.t === 'int' && hi - lo <= 32 && !o.show ? { steps: hi - lo + 1 } : {}), ...(o.none ? { none: o.none } : {}), sets: [{ path, t: names ? [0, names.length - 1] : [lo, hi], ...(long ? { as: 1 } : {}), or: s.def }] }); };
    for (const [p, group, name, o] of PATCH) add(p, group, name, o);
    const routes = new Map(); for (const { song } of songs) song.tracks[0].patch.mod.forEach((m, k) => { if (m.amt) { if (!routes.has(k)) routes.set(k, new Set()); routes.get(k).add(m.src + ':' + m.dst); } }); // (what no preset joins moves nothing, so it is not offered)
    /** @type {Record<number,number>} */
    const lfo = { 2: 0, 3: 1, 12: 2, 13: 3 }, uses = new Set([...routes.values()].flatMap(s => [...s].map(x => lfo[+x.split(':')[0]])));
    /** @type {Record<string,string>} */
    const end = { 'TABLE X': 'pos', 'TABLE Y': 'posY', 'TABLE Z': 'posZ' };
    for (const i of [0, 1, 2, 3]) if (uses.has(i)) for (const [k, w, o = {}] of LFO) if (k === 'rate') { const hz = (/** @type {number} */ v) => 0.02 * 2 ** (v * 12 / 127), { min, max } = node('lfo.0.rate'); params.push({ name: `LFO ${i + 1} ${w}`, group: 'LFO ' + (i + 1), unit: 'Hz', min: +hz(min).toPrecision(6), max: +hz(max).toPrecision(6), curve: 'log', sets: [{ path: ['tracks', 0, 'patch', 'lfo', i, 'rate'], t: [min, max] }] }); } else add(`lfo.${i}.${k}`, 'LFO ' + (i + 1), `LFO ${i + 1} ${w}`, o.names === 'divs' ? { names: M.LFO_DIVS.map(x => words(x).replace('Dot', 'dot')) } : k === 'shape' ? { names: M.LFO_SHAPES.map(words) } : {unit:o.unit || ''});
    for (const [k, s] of [...routes].sort((a, b) => a[0] - b[0])) { const [src, dst] = [...s][0].split(':'), what = end[dst] && [...(wordsOf.get(end[dst]) || [dst])].slice(0, 2).join(' or '); add(`mod.${k}.amt`, 'What moves what', s.size > 1 ? `Route ${k + 1}` : `${words(String(M.MOD_SRCS[src]))} to ${(what || words(dst)).replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())}`, { unit: '%' }); }
    const patch = songs[0]?.song.tracks[0].patch; if (!patch) throw Error(e.id); const all = leaves({ ...patch, ops: Object.fromEntries(patch.ops.map((o, i) => [i, { ...Object.fromEntries([...['type', 'wave', 'level', 'vel', 'fine', 'keytrack', 'bend', ...wordsOf.keys()].map(k => [k, Reflect.get(o,k)]), ['env', o.env]]) }])), lfo: Object.fromEntries((patch.lfo || []).filter((_, i) => uses.has(i)).map((l, _i, _a) => [(patch.lfo || []).indexOf(l), l])), mod: Object.fromEntries(patch.mod.map((m, k) => [k, m]).filter(([k]) => routes.has(k))) });
    return { params, all: [...all, 'mode', 'track level'], presets: bank(params, songs) };
  },
  async rack(e) {
    const ids = [...e.racks, ...fs.readdirSync(path.join(UI, 'spl/racks')).filter(f => f.startsWith(e.rackPrefix)).map(f => f.slice(0, -4)).sort()], own = e.id.replace('-', ''), panel = new Map();
    /** @type {{name:string,song:BakeSong,doc:BakeSong,map?:PlugMapping}[]} */
    const songs = [];
    /** @type {PlugParam[]} */
    let params = [];
    for (const id of ids) {
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1); const r = await A.splRun(fs.readFileSync(path.join(UI, 'spl/racks', id + '.spl'), 'utf8')); H.frames(1); if (r && r.ok === false) throw new Error(id + ': ' + r.error);
      const whole = M.song, t = whole.tracks.findIndex((_, i) => HS.at(whole, i)), tr = clone(whole.tracks[t]); if (t < 0 || !tr) throw new Error(id + ': no rack');
      let doc = single({ name: e.name.toUpperCase(), mode: tr.mode, patch: tr.patch, inserts: tr.inserts }, { tables: clone(whole.tables), micro: clone(whole.micro) });
      (e.assign || []).forEach((key, i) => { const q = HS.assignOps(doc, 0, key, i); if (q.error) throw new Error(id + ' ' + key + ': ' + q.error); doc = O.applyAll(doc, q.ops); });
      const mine = HS.panelParams(doc, 0); for (const p of mine) { const had = panel.get(p.key); if (!had) panel.set(p.key, { ...p }); else { had.min = Math.min(had.min, p.min); had.max = Math.max(had.max, p.max); } }
      if (!params.length) params = mine.filter(p => p.slot >= 0).sort((a, b) => a.slot - b.slot).map(p => { const said = (FIRST[own] || {})[p.slot] || (p.names && p.names.map(nice));
        return { name: e.names?.[p.slot] || NAMES[p.label] || nice(p.label), key: p.key, unit: p.unit || '', min: p.min, max: p.max, ...(p.curve === 'log' ? { curve: 'log' } : {}), ...(said ? { names: said } : {}), sets: [{ path: ['tracks', 0, 'patch', 'rack', p.slot], t: [0, 100] }] }; });
      const song = V.played(HS, O, doc);
      const meta = A.splMetadata['racks/' + id], title = String(meta?.title || id).replace(new RegExp('^' + e.name + '\\s*', 'i'), '') || e.name; songs.push({ name: nice(title), song, doc });
    }
    // every other knob and switch of its panel. A machine that is one unit has them in its net's text by name; a patch bay is worked out to
    // numbers, whose places are another preset's own (V.numbers)
    if (!songs[0]) throw Error(e.id);
    const net = songs[0].song.tracks[0].patch.ops[0].type === 'NET', units = net ? W.S88NetUnits.get(own).in : [], left = new Set([...panel.keys()].filter(k => !params.some(p => p.key === k)));
    for (const [input, group, name, choices] of RACKS[own] || []) {
      const key = net ? `${own}.i_${input}.v` : input, p = panel.get(key); if (!p) throw new Error(`${e.id}: no setting ${key}`); if (!left.delete(key)) continue;
      const u = units.find(x => x.name === input), scale = p.scale || 1, names = choices || (p.names && p.names.map(nice)), count = names ? names.length : key === '123sequencer.seq.count' ? 8 : 0;
      const at0 = names ? Math.round(p.min / scale) : 0; if (names && at0 + names.length - 1 !== Math.round(p.max / scale)) throw new Error(`${e.id}: ${name} goes from ${p.min / scale} to ${p.max / scale} and has ${names.length} names`);
      params.push({ name, group, key, unit: names ? '' : p.unit || '', min: names ? at0 : p.min, max: names ? at0 + names.length - 1 : p.max, ...(p.curve === 'log' ? { curve: 'log' } : {}), ...(names ? { names } : count ? { steps: count } : {}), ...(names && scale !== 1 ? { scale } : {}),
        sets: [net ? { path: ['tracks', 0, 'patch', 'ops', 0, 'net'], sub: ['slots', 1, 'set', input], t: names ? [at0, at0 + names.length - 1] : [p.min / scale, p.max / scale], ...(p.curve === 'log' ? { as: 1 } : {}), or: u?.def } : { path: ['micro', 0, 'wave', key], t: [p.min, p.max] }] });
    }
    if (!net) {
      for (const s of songs) s.map = V.numbers(HS, O, s.doc, params); params = params.filter(p => p.sets[0]?.path[0] === 'tracks' || songs.some(s => p.key && s.map?.[p.key]));
      const map = songs[0].map; for (const p of params) if (p.sets[0]?.path[0] === 'micro') { const sets = p.key && map?.[p.key]; if (!sets) throw new Error(e.id + ': ' + p.key + ' moves nothing in the first preset'); p.sets = sets; }
      for (const s of songs) if (JSON.stringify(s.map) === JSON.stringify(map)) delete s.map; // (a preset with its cords as the first has them needs none of its own)
    }
    return { params, ids, all: [...panel.keys()], presets: bank(params, songs) };
  },
  drums(e) {
    const DM = W.S88DrumMachines, songs = e.kits.map(([name, from]) => { const k = kits.get(from); if (!k) throw new Error('No kit called ' + from); let s = single({ name: e.name.toUpperCase().slice(0, 14), mode: 3, kit: clone(k.kit || k.pads || k.patches) }); for (const p of DM.params(s.tracks[0])) if (p.label === 'LEVEL' && p.pad >= 0) s = O.applyAll(s, DM.ops(s, 0, p.key, p.value).ops); return { name, song: s }; });
    if (!songs[0]) throw Error(e.id);
    const base = songs[0].song;
    /** @type {(a:unknown,b:unknown,p?:PlugPath)=>PlugEdit[]} */
    const inside = (a, b, p = []) => (b && typeof b === 'object' ? Object.keys(b).flatMap(k => inside(V.at(a,[k]), Reflect.get(b,k), [...p, Array.isArray(b) ? +k : k])) : a === b ? [] : [[p, b]]);
    const params = DM.params(base.tracks[0]).filter(p => p.pad >= 0 || p.key === 'ACCENT.LEVEL').map(p => { const N = 40, sets = new Map(); for (let i = 0; i <= N; ++i) for (const o of DM.ops(base, 0, p.key, p.min + (p.max - p.min) * i / N).ops) for (const [q, v] of inside(null, o.value, o.path)) { if (typeof v !== 'number') continue; const k = q.join('.'); if (!sets.has(k)) sets.set(k, { path: q, t: [] }); sets.get(k).t[i] = v; }
      return { name: p.pad < 0 ? 'Accent' : nice(p.name), group: p.pad < 0 || p.label === 'LEVEL' ? 'Main' : nice(p.key.split('.')[0] || ''), key: p.key, unit: '', min: 0, max: 10, sets: [...sets.values()].filter(s => new Set(s.t).size > 1) }; });
    return { params, all: DM.params(base.tracks[0]).map(p => p.key), presets: bank(params, songs) };
  },
};
/** @type {Record<string,string>} */
const NAMES = { ENV2_RELEA: 'Release', ENV1_DECAY: 'Filter decay', LFO1_RATE: 'Slow rate', ENV_CUT: 'Contour', FM1_SH: 'Random pitch', VCF_ENV: 'Filter contour', VCF_SINE: 'Filter wobble', VOL1: 'Oscillator 1', VOL2: 'Oscillator 2', VOL3: 'Oscillator 3', FREQ1: 'Oscillator 1', FREQ2: 'Oscillator 2', FREQ3: 'Oscillator 3', FREQ_A: 'Frequency A', WIDTH_A: 'Width A', MIX_B: 'Oscillator B', ENV_AMOUNT: 'Contour', POLY_ENV: 'Envelope to pitch', POLY_B: 'B to pitch', LFO: 'Slow rate', FM: 'FM', ENV: 'Contour', WIDE: 'Width' };

/** @param {number[]|string[]} values @returns {values is string[]} */
function isWords(values) { return typeof values[0] === 'string'; }
const labelsEn=new Map();
for(const file of fs.readdirSync(path.join(UI,'locales/en')).filter(f=>f.endsWith('.ftl')))
  for(const m of fs.readFileSync(path.join(UI,'locales/en',file),'utf8').matchAll(/^([\w-]+) = (.+)$/gm)) labelsEn.set(m[1],m[2]);
// Read the picker once. Compile additional sources through the app command
// so sample names, multi-samples, GM voices and hybrids resolve identically.
createRequire(import.meta.url)('../ui/instrument-photos.js');
createRequire(import.meta.url)('../ui/kit/model-pictures.js');
createRequire(import.meta.url)('../ui/kit/plain.js');
const symbolFor=createRequire(import.meta.url)('../ui/instrument-picker.js');
if(typeof symbolFor!=='function') throw Error('Missing picker artwork');
const picker=W.S88Instruments;
await picker.ready();
const shelf=new Map();
/** @type {{name:string,patch:BakePatch,group:string,ref:string}[]} */
const extra=[];
// Several kit pads intentionally share the same recorded take. Tune
// those one-shots to the character of each kit when played on their own.
const kitTuning=new Map([
  ['room',-12],['power',18],['elec',30],['boom',-36],
  ['jazz',9],['brush',-21],['orch',-6]
]);
/** @type {{name:string,cat:string,offset:number}[]} */
const samples=JSON.parse(fs.readFileSync(path.join(UI,'samples.json'),'utf8'));
const sharedHits=new Set(samples.filter(s=>s.cat==='DRUM' &&
  samples.some(other=>other!==s && other.offset===s.offset)).map(s=>s.name));

for(const [index,section] of picker.families().entries()) for(const kind of section.kinds) for(const entry of kind.entries) {
  const group=section.name+' / '+kind.name;
  const info={group,picture:entry.picture,icon:symbolFor(index,entry),color:section.color,words:entry.words.join(' ')};
  for(const [sound,item] of entry.sounds.entries()) {
    const ref=item.for;
    shelf.set(ref,info);

    if(!/^(waves|recordings|gm|voices|hybrid):/.test(ref)) continue;
    const res=await C.exec('track.instrument',{t:0,id:entry.id,sound},{confirmed:true});
    if(res===false) throw Error('Cannot compile '+ref);
    const patch=clone(M.song.tracks[0].patch);
    if(!family(patch)) throw Error('No instrument family for '+ref);
    const op=patch.ops?.[0];
    if(op && ref.startsWith('recordings:') && sharedHits.has(Reflect.get(op,'sample'))) {
      const family=ref.slice('recordings:'.length).split('-')[0];
      const fine=kitTuning.get(family||'');
      if(fine!=null) Object.assign(op,{fine});
    }
    // These General MIDI programs start from the library's neutral models.
    const instrument=patch.instrument;
    if(instrument && ref==='gm:marimba') Object.assign(instrument.controls,{mallet:86,strike:55});
    if(instrument && ref==='gm:jazz-guitar') Object.assign(instrument.controls,{pick:38,coil:32});
    if(instrument && ref==='gm:drums') Object.assign(instrument.controls,{skinspitch:57,metallevel:44});
    if(ref==='recordings:synth-bass') Object.assign(patch,{filter:1,cut:78});
    extra.push({name:item.name,patch,group,ref});
  }
}
const IDS = table();
for (const e of catalog.plugins) {
  if (only.length && !only.includes(e.id)) continue; const b = await KINDS[e.kind](e), dir = path.join(out, e.id); fs.mkdirSync(dir, { recursive: true });
  const names = new Set(); for (const p of b.params) { if (names.has(p.name)) throw new Error(e.id + ': two knobs called ' + p.name); names.add(p.name); } const { presets: _p, racks: _r, rackPrefix: _x, kits: _k, drones: _d, assign: _a, names: _n, without: _o, ...about } = e;
  for (const p of b.params) delete p.field; shorts(b.params);
  if (!process.env.S88_NEW_IDS) b.params = b.params.map(p => { const known = idOf(IDS, e.id, p) || (e.kind==='effect' && proposed(IDS,e.id,p)); if (!known) throw new Error(`${e.id}: ${p.name} has no id (${meaning(p)}). node plugins/param-ids.mjs gives it one`); return { ...known, ...p }; });
  const info=b.presets.map(({line},i)=>{
    const ref=b.refs?.[i];
    if(ref) {
      const item=shelf.get(ref);
      if(!item) throw Error('No picker entry for '+ref);
      // A picker group may use a Room scene. Ship the actual body for
      // each Model program, including variations expanded to raw operators.
      if (e.id==='model' && isTrackSong(line.song)) {
        const patch=line.song.tracks[0].patch;
        const body=W.S88ModelPictures.photo(patch.ops?.[0],patch)?.id;
        if (body) return {ref,...item,body};
      }
      return {ref,...item};
    }
    return {group:b.groups?.[i]||e.name};
  });
  const meta = JSON.stringify({ ...about,info, version: catalog.version, groups:b.groups, labels:b.labels?.map(row=>row.map(k=>labelsEn.get(k)||k)), ...(b.sheet && { sheet: b.sheet, keyed:b.keyed }), ...(b.root == null ? {} : { root: b.root }), ...(b.ids ? { ids: b.ids } : {}), params: b.params, presets: b.presets.map(p => p.name) }), lines = b.presets.map(p => JSON.stringify(p.line)).join('\n') + '\n';
  const reads=(b.display || b.params).map(q=>[0,.25,.5,.8,1].map(x=>V.text(q,x)));
  const tell=JSON.stringify({kind:e.kind,all:b.all,reads,
    covers:Object.fromEntries(b.params.map(p=>[p.name,covers(p)]))});
  const index=JSON.stringify({id:e.id,name:e.name,kind:e.kind,version:catalog.version,presets:b.presets.map(p=>p.name)});
  for (const [f, t] of /** @type {const} */ ([['index.json',index],['plugin.json', meta], ['bank.txt', lines], ['settings.txt', tell]])) { const to = path.join(dir, f); if (!fs.existsSync(to) || fs.readFileSync(to, 'utf8') !== t) fs.writeFileSync(to, t); }
  console.log(e.id.padEnd(18), String(b.params.length).padStart(3), 'knobs', String(b.presets.length).padStart(3), 'presets', String(Math.round(lines.length / 1024)).padStart(5), 'KB');
}
process.exit(0);
