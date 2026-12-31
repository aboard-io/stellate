// Which settings change nothing that can be heard: each is moved to both ends while a song or a chord plays, and the sound compared.
// SONG=song.json [ONLY="FILTERLAB,MODLAB"] node tools/dead_settings.mjs inserts|sends|models|patch SHARD OF. What it lists is a suspect, not a fault: some act only with others.
import { readFileSync } from 'node:fs';import { createRequire } from 'node:module';
const ROOT=new URL('..',import.meta.url).pathname,rq=createRequire(import.meta.url),engine=rq(ROOT+'ui/s88engine.js');globalThis.window=globalThis;rq(ROOT+'ui/model.js');const M=globalThis.S88,B=128,wasmBinary=readFileSync(ROOT+'ui/s88engine.wasm');
const [,,what,sh='0',of='1']=process.argv,river=JSON.parse(readFileSync(process.env.SONG));
const txt=f=>readFileSync(ROOT+'ui/'+f,'utf8'),bin=f=>readFileSync(ROOT+'ui/'+f),lib=[txt('samples.json'),bin('samples.wav')],tab=[txt('tables.json'),bin('tables.wav')];
let m=await engine({wasmBinary});const str=s=>{const n=m.lengthBytesUTF8(s)+1,p=m._malloc(n);m.stringToUTF8(s,p,n);return p},call=(c,...a)=>{const x=str(c),y=str(JSON.stringify(a));const result=m._s88_call(x,y);m._free(x);m._free(y);if(c==='setSong'&&m.UTF8ToString(result)!=='true')throw Error('Song rejected')};
async function run(song,notes=[52,59,64],hold=220,tail=160,play=0){m=await engine({wasmBinary});m._s88_init(48000,B);for(const [f,[j,w]] of [['_s88_load_library',lib],['_s88_load_tables',tab]]){const a=str(j),p=m._malloc(w.length);m.HEAPU8.set(w,p);m[f](a,p,w.length);m._free(a);m._free(p)}
 call('setSong',JSON.stringify(song), 1);if(play){call('transport',{mode:'SONG',rec:false,metro:false});call('locate',{bar:play===true?0:play});call('play')}const N=(hold+tail)*B*2,L=new Float32Array(N),R=new Float32Array(N);let at=0;const rd=(n,keep=1)=>{for(let i=0;i<n;i++){m._s88_process(B);if(i%12===0)m._s88_status(0);if(!keep)continue;const a=m._s88_out_left()>>2,b=m._s88_out_right()>>2;L.set(m.HEAPF32.subarray(a,a+B),at);R.set(m.HEAPF32.subarray(b,b+B),at);at+=B}};
 rd(60,0);if(play){rd((hold+tail)*2);return[L,R]}for(const n of notes)call('noteOn',0,n,110);rd(hold);for(const n of notes)call('noteOff',0,n);rd(tail);for(const n of notes)call('noteOn',0,n-7,45);rd(hold);for(const n of notes)call('noteOff',0,n-7);rd(tail);return[L,R]}
const rms=(f,n)=>{let s=0;for(let i=0;i<n;i++){const x=f(i);s+=x*x}return Math.sqrt(s/n)},db=x=>+(20*Math.log10(x+1e-9)).toFixed(1);
const diff=([L,R],[l,r])=>{const n=l.length,a=Math.hypot(rms(i=>l[i],n),rms(i=>r[i],n))+1e-9,mo=rms(i=>l[i]+r[i],n)+1e-9;return[db(Math.hypot(rms(i=>L[i]-l[i],n),rms(i=>R[i]-r[i],n))/a),db(rms(i=>L[i]+R[i]-l[i]-r[i],n)/mo)]};
const loud=([l,r])=>db(Math.hypot(rms(i=>l[i],l.length),rms(i=>r[i],l.length)));
const say=(name,[s,m],lim=-40)=>{const f=!(s>lim)?'NOTHING':!(m>lim)?'MONO':'';if(f)console.log(f.padEnd(8),name.padEnd(48),'stereo',s,'mono',m)};
const best=(...d)=>[Math.max(...d.map(x=>x[0])),Math.max(...d.map(x=>x[1]))];
const jobs=[];const add=f=>jobs.push(f);

const presets=JSON.parse(txt('presets/patches.json')).map(r=>r.patch||r);
if(what==='models')for(const [type,kd] of Object.entries(M.KINDS).filter(([t])=>!process.env.ONLY||process.env.ONLY.split(',').includes(t)))kd.models.forEach((name,wave)=>add(async()=>{const mine=presets.filter(p=>p.ops&&p.ops[0]&&p.ops[0].type===type&&(p.ops[0].wave||0)===wave).slice(0,2);const pats=mine.length?mine:[{ops:[{type,wave,level:90,env:{a:1,d:3000,s:80,r:300}}],cut:127}];
 const got={};for(const pat of pats){const mk=(o={})=>{const q=structuredClone(pat);Object.assign(q.ops[0],o);return run({v:5,tracks:[{mode:0,level:80,patch:q}]})};const b=await mk();if(loud(b)<-60){console.log('SILENT  ',type,name,mine.length?'preset':'bare',loud(b));continue}
 for(const [key,label] of M.kindFields(pat.ops[0])){if(['partials','sample','table'].includes(key))continue;const id=type+' '+name+': '+label+' ('+key+')'+(mine.length?'':' BARE');if(got[id]&&got[id][0]>-40)continue;const top=key==='fm'?8:/^pos|dens/.test(key)?127:100;const r=[];for(const v of [0,.37,.71,1])r.push(diff(await mk({[key]:Math.round(top*v)}),b));got[id]=got[id]?best(got[id],...r):best(...r)}}
 for(const [k,v] of Object.entries(got))say(k,v)}));
if(what==='inserts'){const song=ins=>{const s=structuredClone(river);s.tracks=[s.tracks[0]];s.tracks[0].inserts=ins;return s};
 for(const T of M.INSERT_TYPES.filter(t=>t.name!=='OFF'&&(!process.env.ONLY||process.env.ONLY.split(',').includes(t.name))))for(const [mi,mn] of (T.modes&&T.modes.length>1?T.modes:['']).entries())add(async()=>{const D=T.params.map(q=>q.def),mk=p=>run(song(p?[M.insert({type:T.name,mode:mi,p})]:[]),[],300,200,8),dry=await mk();say(T.name+' '+mn+' against none',diff(await mk(D),dry));
  const lists=T.params.map((q,i)=>q.list?i:-1).filter(i=>i>=0);for(let j=0;j<T.params.length;j++){const q=T.params[j];let b=[-999,-999];for(const c of [null,...lists.filter(i=>i!==j).flatMap(i=>T.params[i].list.slice(0,4).map((_,v)=>[i,T.params[i].min+v]))]){const base=[...D];if(c)base[c[0]]=c[1];const r=await mk(base);for(const v of [0,.37,.71,1]){const p=[...base];p[j]=q.list?Math.round(q.min+(q.max-q.min)*v):q.min+(q.max-q.min)*v;b=best(b,diff(await mk(p),r))}if(b[0]>-40)break}say(T.name+' '+mn+': '+q.label,b)}})}
if (what === 'sends') {
  for (const type of ['DELAYLAB', 'VERBLAB', 'RESONATOR']) add(async () => {
    const go = level => {
      const s = structuredClone(river);
      s.tracks = [s.tracks[0]];
      s.tracks[0].inserts = [];
      s.tracks[0].sends = [level];
      s.buses = [M.newBus(0, { level: 80, inserts: [M.insert({ type, mix: 100 })] })];
      delete s.fx;
      return run(s, [], 300, 200, 8);
    };
    const dry = await go(0);
    console.log(type, 'dry loudness', loud(dry), 'send on drums, against none', ...diff(await go(80), dry));
  });
}
for(let i=+sh;i<jobs.length;i+=+of){try{await jobs[i]()}catch(e){console.log('ERROR',i,e.message)}}console.log('done',what,sh,jobs.length);
