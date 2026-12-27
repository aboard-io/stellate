import { start, T } from '../harness.mjs'; import { beside, worn as every } from '../machines.mjs';
const s = T.state({ ...beside('axe', { EVERY: 0 }), bars: 8 }), go = async (from, secs) => { const e = await start(s, { note: null, bars: 32, bpm: 120, from }); e.render(secs); return e; };
const first = await go(0, 15.9);first.render(0.3);first.render(15.3); const there = await go(8, 15.5); const a=every(first), b=every(there);
a.forEach((x,i)=>{ if(JSON.stringify(x)!==JSON.stringify(b[i])) console.log(i,JSON.stringify(x),JSON.stringify(b[i])); }); console.log(a.length,b.length);
const r=(e)=>{const l=e.call('tabletopWorn',0,0,0),o=[];for(let i=0;i<l.length;i+=3)o.push(l.slice(i,i+3));return o}; const x=r(first),y=r(there); x.forEach((q,i)=>{if(q[2]!==y[i][2])console.log(q,y[i])});
