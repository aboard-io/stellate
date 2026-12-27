import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import assert from 'node:assert/strict';
globalThis.window = globalThis;
await import('../ui/os/core/spl.js');
const vars = new Map();
for (const book of ['desk','pictures']) {
  const script = readFileSync('ui/video-synth/' + book + '.spl','utf8');
  const result = await S88Spl.run(script, {}, {vars, defs:{}, loaded:new Set(), rng:88});
  assert.ok(result.ok, JSON.stringify(result));
}
const { modules, caps, cases, tube, tables, pictures, sockets, words, vary, axes } = Object.fromEntries(vars);
const all = modules.flatMap(q => q[1]);
const keys = new Set(all.map(q => q[0]));
for (const [,name,p] of pictures) for (const [k,v] of Object.entries(p))
  assert.ok(keys.has(k) && v>=0 && v<=100, name+' '+k);
const data = {modules, caps, tube, pictures, sockets, words, vary, axes};
const json = JSON.stringify;
writeFileSync('ui/os/core/video-score.js', '// Written by tools/video-synth.mjs\n'+
  '(function (/** @type {any} */ root) {\nroot.S88VideoScore = '+json(data,null,1)+';\n})(window);\n');
const path = id => 'ui/table/things/'+id+'/';
for (const [kind,name,about,size,weight] of cases) {
  const tv = kind==='monitor';
  const controls = tv ? tube : caps.map(k => all.find(q => q[0]===k));
  const lines = ['# Written by tools/video-synth.mjs','# @title '+name,'# @about '+about,
    'thing '+kind+' v1','  stands '+size.join(' '),'  weighs '+weight,
    '  solid box 0 0 0 '+size.join(' '),'  price 0'];
  for (const [id,label,value] of controls) {
    lines.push('  knob '+id+' = '+value,
      '  control '+id+' "'+label+'" linear 0 100 "%" "'+label+'."');
  }
  lines.push('  main '+controls[0][0],'  group "'+name+'" '+controls.map(q=>q[0]).join(' '),
    '  handle '+controls[0][0]+' up','  handle '+controls[1][0]+' across');
  for (const q of ['knocked','blown','wet','tied','alone'])
    lines.push('  when '+q+' "'+(q==='alone'?about:words.nothing)+'"');
  writeFileSync(path(kind)+'thing.spl',lines.join('\n')+'\n');
  const near = tv ? {at:[0,22,17],wide:58,high:49,from:0,down:8}
    : {at:[0,9,0],wide:62,high:41,from:0,down:65};
  writeFileSync(path(kind)+'page.json',json({id:'table/'+kind,plain:true,sentence:about,near},null,2)+'\n');
}
for (const [id,name,kind,preset,key,deep,notes] of tables) {
  const set = Object.fromEntries(Object.entries(pictures.find(q=>q[1]===preset)[2]).filter(([k])=>caps.includes(k)));
  const video = {preset, moves:{[key]:{by:'TRACK',track:-1,deep}}};
  const things = [{slot:0,kind,x:-78,y:-15},{slot:1,kind:'out',x:-40,y:53},
    {slot:2,kind:'videosynth',x:38,y:29,video,set},
    {slot:3,kind:'monitor',x:38,y:-18,video:{clip:'synth:2'}}];
  const riff = {steps:32,notes:notes.flatMap((n,i)=>[[8*i,n,4,112],[8*i+5,n+2,2,58+i*9]])};
  const start = {id,name,from:'KEYS',chosen:0,things,strings:[[0,0,1,0,78,0]],riff};
  writeFileSync(path('videosynth')+'start-'+id+'.json',json(start,null,2)+'\n');
}
if (!process.argv.includes('--data')) {
  await import('../ui/os/core/video-score.js');
  await import('../ui/video-synth/signal.js');
  const w=128,h=72, stride=w*3+1;
  // A two-channel scope calibration signal for the sound-driven thumbnails.
  const sine=n=>Float32Array.from({length:240},(_,i)=>.84*Math.sin(i*Math.PI*n/120));
  const sound={left:sine(3),right:sine(4),line:sine(6),level:.84};
  const pixels=Buffer.alloc(stride*h*pictures.length);
  for (const [i,[,,settings]] of pictures.entries()) {
    const frame=S88Signal.draw(w,h,10,()=>({set:settings,sound}),false).Out;
    for (let j=0;j<frame.length;j++) pixels[(i*h+Math.floor(j/(3*w)))*stride+1+j%(3*w)]=frame[j];
  }
  const num=n=>{const b=Buffer.alloc(4); b.writeUInt32BE(n); return b;};
  const chunk=(id,...parts)=>{
    const b=Buffer.concat([Buffer.from(id),...parts]);
    return Buffer.concat([num(b.length-4),b,num(crc32(b))]);
  };
  writeFileSync('ui/video-synth/pictures.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',num(w),num(h*pictures.length),Buffer.from([8,2,0,0,0])),
    chunk('IDAT',deflateSync(pixels)),chunk('IEND')]));
}
