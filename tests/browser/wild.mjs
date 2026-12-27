// WILD's sounds, operators and songs, played in Chromium by the browser engine as built (docs/WILD.md): each is finite, heard,
// and lets go. An engine built before WILD fails here: sh wasm/build.sh.
import assert from 'node:assert/strict';
import {chromium, home} from './site.mjs';
import {whole} from './room.mjs';
const b=await chromium.launch();
try {
  const p=await b.newPage(), errors=[]; p.on('pageerror',e=>errors.push(e.message));
  await p.goto(home()); await whole(p);
  const out=await p.evaluate(async()=>{
    if (!window.S88Engine) await new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='s88engine.js'; s.onload=ok; s.onerror=no; document.head.append(s); });
    const SR=48000, N=512, m=await window.S88Engine(), J=async f=>(await fetch(f)).json(), bytes=async f=>new Uint8Array(await (await fetch(f)).arrayBuffer()), text=async f=>(await fetch(f)).text();
    const str=s=>{ const n=m.lengthBytesUTF8(s)+1, q=m._malloc(n); m.stringToUTF8(s,q,n); return q; };
    const call=(c,...a)=>{ const x=str(c), y=str(JSON.stringify(a)), r=m._s88_call(x,y), s=m.UTF8ToString(r); m._free(x); m._free(y); try { return JSON.parse(s); } catch { return s; } };
    m._s88_init(SR,N);
    // (the lists, and then the pieces of the files that a song reads: the files do not fit whole in the engine's 64 MB, tests/banks.mjs)
    const P=window.S88Engine.pieces(m), file=async(j,w)=>({json:await text(j),buf:await bytes(w)}), read=P.open({lib:await file('samples.json','samples.wav'),tables:await file('tables.json','tables.wav'),cards:[]}), raw=m._s88_call;
    m._s88_call=(x,y)=>P.run(read,()=>raw(x,y));
    const run=secs=>{ let e=0,n=0,peak=0,bad=0; for (let t=0;t<secs*SR;t+=N) { m._s88_process(N); for (const at of [m._s88_out_left(),m._s88_out_right()]) for (let i=0;i<N;i++) { const x=m.HEAPF32[(at>>2)+i]; if (!Number.isFinite(x)) bad++; else { e+=x*x; peak=Math.max(peak,Math.abs(x)); } n++; } } return {rms:Math.sqrt(e/n),peak,bad}; };
    const M=window.S88, got=[], base=await J('songs/init.json'), kinds=x=>x.ops.some(o=>o.type==='WILD'||o.type==='NET');
    const hear=(name,patch,key)=>{ const s=JSON.parse(JSON.stringify(base)); s.tracks=[M.newTrack(0,{patch:M.patch(patch)})]; call('setSong',JSON.stringify(s)); run(.1); call('noteOn',0,key,100); const on=run(2); call('noteOff',0,key); run(12); got.push({name,...on,after:run(.5).rms}); };
    for (const q of await J('presets/patches.json')) if (kinds(q.patch)) hear(q.name,q.patch,q.home||48);
    for (const q of await J('presets/ops.json')) if (q.op.type==='WILD') hear('operator '+q.name,{filter:0,ops:[q.op]},60);
    const songs=[]; for (const f of ['turnstile','first-light','night-shift']) { call('setSong',await text('songs/'+f+'.json')); call('play'); songs.push({name:f,...run(20)}); call('stop'); call('allOff'); run(1); }
    return {got,songs};
  });
  const bad=[...out.got,...out.songs].filter(x=>x.bad||!(x.rms>5e-4)||x.peak>2||x.after>.02);
  if (process.env.SHOW) for (const x of [...out.got,...out.songs]) console.log(x.name.padEnd(30),x.rms.toFixed(4),x.peak.toFixed(3),x.after==null?'':x.after.toFixed(5),x.bad);
  assert.deepEqual(bad,[]); assert.equal(out.got.filter(x=>x.name.startsWith('operator ')).length,15); assert(out.got.length>=58,out.got.length+' sounds'); assert.deepEqual(errors,[]);
  console.log('ok: '+out.got.length+' WILD sounds and operators, and '+out.songs.length+' songs, played by the browser engine');
} finally { await b.close(); }
