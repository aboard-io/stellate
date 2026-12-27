import { T, start, table, usual, rms } from './harness.mjs';
const s = table([['ball', 0, 0, { BAT: 100, PUSH: 70 }], ['out', 30, 40], ['fan', -45, 0, { SPEED: 100, WEIGHT: 0 }]], [[0, 0, 1, 0]], { from: 'KEYS', chosen: 0, bars: 16 });
const e = await start(s, { note: null, bars: 16 }); for (let i=0;i<10;++i){ e.render(0.4); const b=e.status().tabletop; console.log(JSON.stringify(b.bodies), b.loose.length, b.things[0].slice(3).join(' ')); }
const a = await start(table([['airbed', 0, 0, { PUMP: 0, HOLD: 0, LOAD: 20, LEAK: 0, NOISE: 0 }]]), { note: null }); for (let i=0;i<8;++i){ a.render(0.25); const q=a.status().tabletop.bodies[0]; console.log(q.slice(3).map(v=>+v.toFixed(4)).join(' '), a.status().tabletop.things[0].slice(3,6).join(' ')); }
