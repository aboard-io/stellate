// The browser scripts, in Chromium: node tests/browser/run.mjs [part of a name] (JOBS=2 at once; pwa-* and opening after
// tools/build.mjs web, which it runs when they are asked for). Prints what failed; exits 1 on a failure.
import {spawn, execFileSync, spawnSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = fileURLToPath(new URL('.',import.meta.url)), root = join(here,'../..'), only = process.argv[2]||'';
const NEEDS = {'movie-export.mjs':['ffmpeg','ffprobe']}; // (left out, and said so, where a tool is missing)
const has = tool => !spawnSync(tool,['-version']).error;
const SHARED = ['run.mjs','site.mjs','room.mjs','loop-page.mjs','measure.mjs']; // (what the scripts share, not scripts)
const todo = readdirSync(here).filter(f=>f.endsWith('.mjs') && !SHARED.includes(f) && f.includes(only)).sort();
if (!todo.length) { console.error('no browser script matches '+only); process.exit(2); }
if (todo.some(f=>f.startsWith('pwa-')||f==='opening.mjs')) execFileSync('node',['tools/build.mjs','web'],{cwd:root,stdio:'inherit'});

let bad = 0, left = 0;
const total = todo.length, limit = +(process.env.SECONDS||240)*1000;
const one = file => new Promise(done=>{
  const missing = (NEEDS[file]||[]).filter(tool=>!has(tool));
  if (missing.length) { left++; console.log('left out '+file+': no '+missing.join(', ')); return done(); }
  const t0 = Date.now(), p = spawn('node',[join(here,file)],{cwd:root,timeout:limit}); let out = '';
  p.stdout.on('data',d=>{out+=d;}); p.stderr.on('data',d=>{out+=d;});
  p.on('close',code=>{
    if (code!==0) bad++;
    console.log((code===0?'ok   ':'FAIL ')+file+' '+Math.round((Date.now()-t0)/1000)+' s'+(code===0?'':(code===null?'\n     out of time':'')+'\n     '+out.trim().split('\n').filter(l=>!/^\s+at |^\s*ok /.test(l)).slice(-24).join('\n     ')));
    done();
  });
});
await Promise.all(Array.from({length:+(process.env.JOBS||2)},async()=>{ while(todo.length) await one(todo.shift()); }));
console.log('\n'+(total-bad-left)+' of '+total+' passed'+(left?', '+left+' left out':''));
process.exit(bad?1:0);
