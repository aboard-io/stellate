import { start, T } from '../harness.mjs';
const p = T.START.find(x => x.id === 'vindictive'), s = T.state(p), six = 60 / p.brings.bpm / 4;
const e = await start(s, { note: null, bars: p.bars, bpm: p.brings.bpm }); let o=[]; const z=()=>e.status().tabletop.bodies.filter(q=>q[1]===4).map(q=>q[5].toFixed(1)).join();
for (const t of [1,1,2,4,8,32,32]) { e.render(six*t); o.push(z()); } e.render(six*2); o.push('|'); for(let i=0;i<60;++i){e.render(.01); o.push(z());} console.log(o.join(' '));
