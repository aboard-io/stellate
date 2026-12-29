// Exhaustive pair inventory for the detail mesh. Each record gives the
// draw indices and first sampled pose for a crossing still to classify.
// Run with node tests/instruments/audit.mjs [instrument ...].
import { instruments } from '../../tools/instrument.mjs';
import { geometry, crosses } from './clearance.mjs';

// The engine groups rigidly joined surfaces under one member. A few
// deliberate joints also span breakable members.
function joint(id,a,b) {
  if (!!a.holder!==!!b.holder) return false;
  if (a.piece===b.piece) return true;
  if (a.holder) return Math.abs(a.piece-b.piece)===1; // post in boss, bearing pad on post
  if (b.of==='redFelt' && b.size && Math.abs(a.at[0]-b.at[0])<.01) {
    if (a.undercut || id==='glockenspiel' && a.size && a.motion?.channel!=null)
      return true; // compressible nodal cushion
    if (id==='glockenspiel' && a.of==='chrome' && a.rod && Math.abs(a.at[2]-b.at[2])<.01)
      return true; // mounting pin through cushion
  }
  if (id==='pan-pipes' && a.of==='yarn' && b.of==='walnut') return true;
  if (id==='tubular-bells' && a.of==='nylon' && b.of==='iron') return true;
  if (id==='concert-vibraphone' && a.motion?.rpm && b.rod && b.axis==='x') return true;
  return false;
}

function inventory(id) {
  const {s,pose}=geometry(id), rest=pose(), hits=new Map();
  function scan(meshes,label) {
    const current=rest.slice();
    for (const m of meshes) current[m.i]=m;
    for (const a of meshes) for (const b of current) {
      if (a.i===b.i || joint(id,a.q,b.q) || joint(id,b.q,a.q)) continue;
      const key=a.i<b.i ? a.i+'-'+b.i : b.i+'-'+a.i;
      if (!hits.has(key) && crosses(a,b)) hits.set(key,label);
    }
  }
  scan(rest,'rest');
  const moving=rest.filter(m=>m.q.motion!=null);
  const frames=new Map();
  if (s.frame) for (let note=0;note<128;note++) {
    const f=s.frame(note,1);
    const key=JSON.stringify(f);
    if (!frames.has(key)) frames.set(key,{note,f});
  }
  for (const u of [.25,.5,.75,1]) {
    if (!s.frame) {
      const include=n=>s.draw[+n.slice(4)]?.motion!=null;
      scan(pose({include,told:Array(16).fill(u),more:Array(256).fill(u),secs:u}),'controls '+u);
      continue;
    }
    for (const {note,f} of frames.values()) {
      // Draw moving members together with their actual note's channels.
      // The rest of the assembly stays in its home position.
      const names=new Set();
      for (const m of moving) {
        const v=m.q.motion;
        if (typeof v!=='object' || v.rpm || v.told!=null || f[v.channel] ||
            v.vector!=null && f.slice(v.vector,v.vector+3).some(Boolean)) names.add(m.name);
      }
      if (names.size) scan(pose({include:n=>names.has(n),told:[note,u,0],secs:u}),note+' at '+u);
    }
  }
  return Object.fromEntries(hits);
}
let remaining=0;
for (const id of process.argv.length>2 ? process.argv.slice(2) : instruments.keys()) {
  const pairs=inventory(id);
  remaining+=Object.keys(pairs).length;
  console.log(JSON.stringify({id,pairs}));
}
if (remaining) {
  console.error(remaining+' mesh pairs need joint review or correction');
  process.exitCode=1;
}
