import { T, start } from '../harness.mjs';
const p = T.START.find(q => q.id === 'bricks'), told = (e, k = 0) => e.status().tabletop.things[k].slice(3), n=v=>{let c=0;for(v|=0;v;v&=v-1)++c;return c};
const e = await start(T.state(p), { note: null, bars: 32, bpm: p.brings.bpm }); let o=[]; for (let b=0;b<20;++b){ const r=e.render(240/33); const s=e.status().tabletop; o.push(`bar ${b+2}: legs ${told(e)[2]} boards ${n(told(e,1)[12])} bodies ${s.bodies.length} ${(r.ms/72.7).toFixed(1)} %`);} console.log(o.join('\n'));
