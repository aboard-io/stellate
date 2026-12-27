import { T } from '../harness.mjs';
const p = T.START.find(x => x.id === 'vindictive'); for (const t of p.things) if(t.set) console.log(t.kind, Object.entries(t.set).map(([k,v])=>k+' '+T.meant(T.dial(T.kind(t.kind),k),v)).join('  '));
