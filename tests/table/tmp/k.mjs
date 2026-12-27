import { start, T } from '../harness.mjs'; import { beside } from '../machines.mjs';
const s = T.state({ ...beside('axe', { EVERY: 0 }), bars: 8 }), from=+process.argv[2]; const e = await start(s, { note: null, bars: 32, bpm: 120, from }); if(from) e.render(15.5); else { e.render(15.9); console.log('==='); e.render(.3); e.render(15.3); }
