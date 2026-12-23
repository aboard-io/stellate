// The rendered parts as the page's pictures: node tools/blender/pack.mjs RENDERS  (cwebp on the PATH). RENDERS is the
// folder render.sh wrote. Writes ui/kit/parts/*.webp, which ui/kit/parts.js loads, and prints what each costs.
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, statSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const to = fileURLToPath(new URL('../../ui/kit/parts/', import.meta.url)), from = resolve(process.argv[2]||'build/blender'); mkdirSync(to,{recursive:true});
const HOW = {grain:['-q','93'],field:['-lossless','-z','9']}, NAMES = ['knob-shade','knob-body','knob-paint','knob-top','slider-cap','matrix-cap','thumb','slot-slider','slot-matrix','slot-switch','screw','grain','field'];
let all = 0;
for (const n of NAMES) {
  const src = join(from,n+'.png'), out = join(to,n+'.webp'); if (!existsSync(src)) { console.log(n+': not rendered this time, kept as it is'); continue; }
  execFileSync('cwebp',['-quiet','-m','6',...(HOW[n]||['-q','86','-sharp_yuv']),'-alpha_q','100',src,'-o',out]);
  all += statSync(out).size; console.log(n.padEnd(12),'png',String(statSync(src).size).padStart(7),' webp',String(statSync(out).size).padStart(6));
}
console.log('all',all,'bytes');
