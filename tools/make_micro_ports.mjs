// The porter: the machine's simple inserts written in the DSP-88's microcode (docs/STELLATE88.md 49.3), each to sound
// as its C++ does (held to it by tests/s88micro.cpp: its level, and how far its samples stray). Writes ui/micro/<name>.json
// for each, and ui/os/core/micro-ported.js (S88Micro.PORTED, which DESIGN opens) from the same SPL sources.
//   node tools/make_micro_ports.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { splFile, splNames, splRead } from './spl_files.mjs'; // (a kind's scripts, in its subfolders too)
import { createContext, runInContext } from 'node:vm';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const UI = join(dirname(fileURLToPath(import.meta.url)), '..', 'ui');
const PORTS = [];
const OWN = [];
const FACES = []; // (the faces of the effects whose sound is in the engine: `native`)
const SHELF = { delay: 'echo' }; // (a folder that the inserts call something else: ui/model.js, INSERT_TYPES kind)

// ---------------------------------------------------------------- written out
const fileOf = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
// Build editable effects with the same compiler as Script. Numbered slots
// keep design.open commands stable when a file is added or renamed.
const chip=createContext({window:{}});
for (const name of ['micro','spl','spl-bands','spl-effect']) {
  const filename=join(UI,'os/core',name+'.js');
  runInContext(readFileSync(filename,'utf8'),chip,{filename});
}
// the instruments whose sound is the engine's: their faces are in ui/spl/faces, under the unit's own name
for (const file of splNames('faces')) {
  const read=chip.window.S88Effect.from(splRead('faces',file),true), name=read.face.native;
  if (name!==file) throw Error('faces/'+file+'.spl: write native '+file+', the unit of the engine it is the face of');
  FACES.push({ ...read.prog, name });
}
const labs=new Set(readdirSync(join(UI,'spl/libraries/labs')).filter(f=>f.endsWith('lab.spl')).map(f=>basename(f,'.spl').toUpperCase()));
const slots=new Map(), kinds={};
const taken=new Set(chip.window.S88Micro.NATIVES.map(([name])=>fileOf(name)));
for (const file of splNames('effects').map(n=>n+'.spl')) {
  const src=splRead('effects',file.slice(0,-4));
  const fail=msg=>{ throw Error('effects/'+file+': '+msg); };
  const {factory,insert}=chip.window.S88Spl.metadata(src,fail);
  if (!factory && !insert) continue;
  const slot=Number(factory);
  if (factory && (!/^[1-9]\d*$/.test(factory) || slots.has(slot))) fail('Choose a unique positive @factory number');
  let p, native;
  try { const read=chip.window.S88Effect.from(src,true); p=read.prog; native=read.face.native; }
  catch (e) { fail('line '+e.line+' — '+e.message); }
  if (p.spl && !/\bend\s*$/.test(p.spl)) fail('Too long a text: a program keeps 20000 letters');
  if (native) {
    if (factory || native!==(insert || native) || p.name!==native || !labs.has(native) && !chip.window.S88Micro.NATIVES.some(([name])=>name===native))
      fail('Use the exact name of the engine\'s effect in effect, @insert and native, without @factory');
    if (FACES.some(other=>other.name===native) || PORTS.some(other=>other.name===native)) fail('Duplicate insert '+native);
    FACES.push(p);
    continue;
  }
  if (insert) {
    if (factory || p.name!==insert || !chip.window.S88Micro.NATIVES.some(([name])=>name===insert))
      fail('Use the exact insert name in @insert and effect, without @factory');
    if (PORTS.some(other=>other.name===insert)) fail('Duplicate insert '+insert);
    PORTS.push(p);
    continue;
  }
  const id=fileOf(p.name);
  if (!/^[A-Z][A-Z0-9 ]*$/.test(p.name) || taken.has(id)) fail('Choose a unique effect name using letters, numbers and spaces');
  taken.add(id);
  slots.set(slot,p);
  const folder=basename(dirname(splFile('effects',file.slice(0,-4))));
  kinds[p.name]=SHELF[folder] || folder; // (what sort of effect it is)
}
for (const [slot,p] of [...slots].sort(([a],[b])=>a-b)) {
  if (slot!==OWN.length+1) throw Error(p.name+': next available @factory number is '+(OWN.length+1));
  OWN.push(p);
}
function output(file,text) {
  if (process.argv.includes('--check')) {
    if (readFileSync(file,'utf8')!==text) throw Error(file+' is stale. Run npm run spl:index');
  } else writeFileSync(file,text);
}
const read = p => {
  while (p.init.length > 8 && p.init[p.init.length - 1] === 0) p.init.pop();
  const text=JSON.stringify(p)+'\n';
  output(join(UI,'micro',fileOf(p.name)+'.json'),text);
  return JSON.parse(text);
};
const all = PORTS.map(read), own = OWN.map(read);
const js = `// S88Micro.PORTED: the machine's own effects ported to its microcode (docs/STELLATE88.md section 49), by name. The ECHO is
// held bit for bit to its C++, the inserts (49.3, written by tools/make_micro_ports.mjs) to sound as theirs, by
// tests/s88micro.cpp, which reads each file (ui/micro/<name>.json); this is the same program for the screens, held to the
// file by tests/micro.test.mjs. DESIGN opens one of these where the machine's effect has been ported, and a native block
// (NATIVE) where it has not; and S88Micro.OWN, the factory's own (49.4). Written by tools/make_micro_ports.mjs: do not edit.
'use strict';
(function () {
  const MC = window.S88Micro;
  MC.PORTED = {
${all.map(p => '    ' + JSON.stringify(p.name) + ': ' + JSON.stringify(p) + ',').join('\n')}
  };
  // the effects whose sound stays in the engine: only what their files say of them, for their faces (docs/PLUGIN-STANDARD.md, 2)
  MC.NATIVE_FACES = {
${FACES.map(({ name, knobs, defaults, about, spl }) => '    ' + JSON.stringify(name) + ': ' + JSON.stringify({ name, knobs, defaults, about, spl }) + ',').join('\n')}
  };
  // (49.4) the factory's own: effects the machine never had, on the KEY, the song's clock and the band bank
  MC.OWN = {
${own.map(p => '    ' + JSON.stringify(p.name) + ': ' + JSON.stringify(p) + ',').join('\n')}
  };
  // what sort of effect each of those is: the shelf of its script
  MC.OWN_KINDS = ${JSON.stringify(Object.fromEntries(own.map(p => [p.name, kinds[p.name]])))};
})();
`;
output(join(UI, 'os', 'core', 'micro-ported.js'), js);
// the Studio's library lists every one of them (ui/library-index.json, micro)
const libFile=join(UI,'library-index.json'), lib=JSON.parse(readFileSync(libFile,'utf8'));
lib.micro=[...all.map(p=>[fileOf(p.name),p]),...own.map(p=>[fileOf(p.name),p])]
  .map(([id,p])=>({id,file:id+'.json',name:p.name,knobs:p.knobs,defaults:p.defaults,about:p.about,cost:p.cost,tool:p.tool})).sort((a,b)=>a.id<b.id?-1:1);
output(libFile,JSON.stringify(lib));
console.log(all.concat(own).map(p => p.name + ' ' + p.code.length).join(', '));
