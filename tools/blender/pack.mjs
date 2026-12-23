// The rendered parts as the page's pictures: node tools/blender/pack.mjs RENDERS  (cwebp on the PATH)
// Writes tools/blender/parts/*.webp and build/blender/knobs.html, the demo as one file that opens by a double click,
// and prints what each picture costs as PNG, lossless WebP and lossy WebP (its alpha is lossless in every one).
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, existsSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url)), root = join(here,'../..'), from = resolve(process.argv[2]||'build/blender'), to = join(here,'parts'), tmp = join(from,'tmp');
mkdirSync(to,{recursive:true}); mkdirSync(tmp,{recursive:true});
const size = f=>statSync(f).size, webp = (src,out,...how)=>{ execFileSync('cwebp',['-quiet','-m','6',...how,src,'-o',out]); return size(out); };
// (the shader's normals are numbers, not colours: lossy would bend them)
const HOW = {'grain':['-q','93'],'field':['-lossless','-z','9'],'module':['-q','84'],'knob-normal':['-lossless','-z','9'],'knob-strip':['-q','82']};
for (const f of readdirSync(from).filter(f=>f.endsWith('.png'))) {
  const name = f.slice(0,-4), src = join(from,f), how = HOW[name]||['-q','86','-sharp_yuv'];
  const lossy = webp(src,join(to,name+'.webp'),...how,'-alpha_q','100'), whole = webp(src,join(tmp,name+'.webp'),'-lossless','-z','9');
  console.log(name.padEnd(14),'png',String(size(src)).padStart(8),' lossless webp',String(whole).padStart(8),' used',String(lossy).padStart(7));
}
// the demo in one file
const read = f=>readFileSync(f,'utf8'), uri = f=>'data:image/webp;base64,'+readFileSync(f).toString('base64');
let html = read(join(here,'demo.html'));
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,f)=>`<style>${read(join(here,f)).replace(/url\(([^)]+\.ttf)\)/g,(_,u)=>`url(data:font/ttf;base64,${readFileSync(join(here,u)).toString('base64')})`)}</style>`).replace(/<script src="([^"]+)"><\/script>/g,(_,f)=>`<script>${read(join(here,f)).replace(/<\/script/g,'<\\/script')}</script>`)
  .replace('<!--module-->',()=>read(join(here,'module-1004.html')))
  .replace('<!--parts-->',()=>`<script>window.CABINET=${read(join(here,'cabinet.json'))};window.PARTS=${JSON.stringify(Object.fromEntries(readdirSync(to).map(f=>[f.slice(0,-5),uri(join(to,f))])))}</script>`);
mkdirSync(join(root,'build/blender'),{recursive:true}); const out = join(root,'build/blender/knobs.html'); writeFileSync(out,html);
console.log('\nparts', readdirSync(to).reduce((n,f)=>n+size(join(to,f)),0), 'bytes;', out);
