import { T, start, table } from '../harness.mjs';
const kick = (f) => T.state({ ...table([['cello', 0, 0], ['out', 190, 0]]), flings:f, bars: 4 });
for (const v of [-600,-1200,-2000]) { const e = await start(kick([[8, 0, 10, 60, 30, 0, v, 0, 0, 0, 0]]), {note:null}); e.render(0.99); let o=[]; for (let i=0;i<16;++i){ e.render(i<10?0.02:0.2); const t=e.status().tabletop, q=t.bodies.find(q=>q[1]===-1); o.push([q&&q.slice(2,6).map(x=>+(+x).toFixed(0)).join('/'), t.things[0][3+12], t.bodies.filter(q=>q[1]>=0).length].join(' ')); } console.log(v, o.join(' | ')); }
