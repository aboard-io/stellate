import { start, change, usual } from '../harness.mjs';
const e = await start(usual('ball'), {note:null}); e.render(1); change(e, usual('ball',{BAT:100})); e.render(.25); change(e, usual('ball',{BAT:0})); const r=e.render(.1);
const q=[]; for(let i=1;i<4000;++i){const v=Math.abs(r.L[i+1]-2*r.L[i]+r.L[i-1]); if(v>0.02)q.push(i+':'+v.toFixed(3)+' ('+r.L[i].toFixed(2)+')');} console.log(q.slice(0,40).join('  '));
