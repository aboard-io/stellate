import { start, usual, change } from '../harness.mjs';
const o=(await import('fs')).readFileSync('tests/table/tuner.test.mjs','utf8').match(/standard\('tuner', (\{.*\})\)/); const opt=o?eval('('+o[1]+')'):{};
const jump = b => { let d = 0, at=0; for (const x of [b.L, b.R]) for (let i = 2; i < x.length; ++i) {const v=Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]); if(v>d){d=v;at=i}} return d.toFixed(3)+'@'+at; };
const e = await start(usual('tuner',opt.set), {note:'note' in opt?opt.note:48}); console.log([1,.25,.25,.25,.25,1,1,1].map(t=>jump(e.render(t))).join(' '));
