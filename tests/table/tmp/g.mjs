import { start, T } from '../harness.mjs';
const p = T.START.find(x => x.id === 'vindictive'), s = T.state(p), six = 60 / p.brings.bpm / 4;
const e = await start(s, { note: null, bars: p.bars, bpm: p.brings.bpm }); e.render(79*six); let last='';
for (let t = 79; t < 8*16; t += .5) { e.render(six/2); const th=e.status().tabletop.things, w=e.call('tabletopWorn',0,0,0), o={}; for(let i=0;i<w.length;i+=3){const k=T.WORN[w[i]]; (o[k]=o[k]||[]).push(w[i+1]+':'+w[i+2]);} const l=['axe','boot','anvil','tuner'].map((n,i)=>n+' '+th[i+2][7]).join(' ')+' '+JSON.stringify({string:(o.string||[]).length,leg:o.leg,crack:o.crack})+' legs '+th[0][5]; if(l!==last)console.log(t,l); last=l; }
