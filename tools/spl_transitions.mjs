// Compile literal SPL commands to fixed tables. No contributed code runs at build time.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { loadG } from './icons/lib.mjs';
const file = path => new URL('../'+path,import.meta.url);
const read = path => readFileSync(file(path),'utf8');
const window = {}, G = loadG();
runInNewContext(read('ui/os/core/spl.js'),{window});
const ops = new Set('STUTTER SLOWDOWN SPEEDUP HALF DOUBLE REVERSE SHUFFLE SCRATCH GATE BUILD ECHOOUT FILTERDROP PICKUP AUTO CHOPPER SPLICER DRY REST'.split(' '));
const pads = [];
for (const name of readdirSync(file('ui/spl/transitions')).filter(n=>n.endsWith('.spl'))) {
  const path = 'ui/spl/transitions/'+name, source = read(path);
  const fail = msg => { throw Error(path+': '+msg); };
  const p = window.S88Spl.parse(source);
  if (!p.ok) fail(p.error+' at '+p.line);
  const score = window.S88Spl.transition(p);
  if (!score) fail('Expected section.transition k=here.section mode="NAME" steps=[{op:"DRY", parts:1}]');
  const info = window.S88Spl.metadata(source,fail);
  const meta = /^(\d+) (t[0-7]|plus)(?: (.+))?$/.exec(info.pad || '');
  if (!meta || !info.icon || !info.about) fail('Include @icon, @about and @pad SLOT COLOUR [ART]');
  const pad = {slot:Number(meta[1]),icon:info.icon,colour:meta[2],pad:meta[3]||info.icon,name:score.mode,tip:info.about};
  if (!Number.isInteger(pad.slot) || pad.slot<0 || !pad.tip || typeof pad.name!=='string' || !/^[A-Z][A-Z0-9 ]{0,14}$/.test(pad.name) || !/^(t[0-7]|plus)$/.test(pad.colour)) fail('Invalid pad, slot or listening tip');
  if (name!==pad.name.toLowerCase().replaceAll(' ','-')+'.spl' || name==='current.spl' || pad.name==='SPL') fail('Use the pad name as its filename. SPL and CURRENT are reserved');
  if (![12,24].every(n=>G.iconSizes(pad.icon).includes(n)) || ![16,32].every(n=>G.iconSizes(pad.pad).includes(n))) fail('Need 12/24px icon and 16/32px pad');
  pad.steps = score.steps;
  if (pad.steps.length<1 || pad.steps.length>16) fail('Use 1 to 16 steps');
  for (const step of pad.steps) {
    if (!ops.has(step.op) || !Number.isInteger(step.parts) || step.parts<1 || step.parts>16) fail('Unknown operation or parts outside 1..16');
    if (pad.steps.length>1 && ['AUTO','SPLICER'].includes(step.op)) fail('Auto and Splicer need the whole phrase');
  }
  pads.push(pad);
}
pads.sort((a,b)=>a.slot-b.slot);
if (!pads.length || pads.some((p,i)=>p.slot!==i) || new Set(pads.map(p=>p.name)).size!==pads.length) throw Error('Give each transition a unique name and consecutive slot starting at zero');
const banner = '// Generated from ui/spl/transitions by tools/spl_transitions.mjs';
const cpp = banner+'\n'+
  'inline constexpr int RM_COUNT = '+pads.length+';\n'+
  'inline constexpr const char* REMIX_MODES[RM_COUNT] = { '+pads.map(p=>JSON.stringify(p.name)).join(', ')+' };\n'+
  'inline constexpr TxOp TX_OPS[] = { '+[...ops].map(op=>'{ "'+op+'", RM_'+op+' }').join(', ')+' };\n'+
  'inline constexpr TxProgram TX_PROGRAMS[RM_COUNT] = {\n'+pads.map(p=>
    '    { '+p.steps.length+', '+p.steps.reduce((a,b)=>a+b.parts,0)+', { '+p.steps.map(s=>'{ RM_'+s.op+', '+s.parts+' }').join(', ')+' } }, // '+p.name).join('\n')+'\n};\n';
const model = read('ui/model.js');
const begin = model.indexOf(banner), end = model.indexOf('M.REMIX_LENGTHS =');
if (begin<0 || end<begin) throw Error('Missing model table markers');
const js = banner+'\nM.TX_OPS = '+JSON.stringify([...ops])+';\nM.TRANSITIONS = [\n'+pads.map(({name,icon,pad,colour,tip})=>'  '+JSON.stringify({name,icon,pad,colour,tip})+',').join('\n')+'\n];\nM.REMIX_MODES = M.TRANSITIONS.map(t => t.name);\n';
for (const [path,text] of [['ui/model.js',model.slice(0,begin)+js+model.slice(end)],['src/stellate88/Transitions.inc',cpp]]) {
  if (process.argv.includes('--check')) { if(read(path)!==text) throw Error(path+' needs npm run spl:index'); }
  else writeFileSync(file(path),text);
}
console.log(pads.length+' SPL transitions');
