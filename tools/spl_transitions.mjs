// Compile the transitions (ui/transitions/NAME.json, one SPL command and its tags as data) to fixed tables.
// No contributed code runs at build time.
import S88L10n from '../ui/lib/l10n/index.js';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { iconNames } from './make_icon_svgs.mjs';
const file = path => new URL('../'+path,import.meta.url);
const read = path => readFileSync(file(path),'utf8');
const dir = fileURLToPath(file('ui/transitions'));
const window = {}, icons = iconNames();
runInNewContext(read('ui/os/core/spl.js'),{window,S88L10n});
const ops = new Set('STUTTER SLOWDOWN SPEEDUP HALF DOUBLE REVERSE SHUFFLE SCRATCH GATE BUILD ECHOOUT FILTERDROP PICKUP AUTO CHOPPER SPLICER DRY REST'.split(' '));
const keys = ['name','icon','about','slot','colour','pad','steps'];
const text = (v,max) => typeof v==='string' && v.trim()===v && v.length>0 && v.length<=max && !/[\r\n]/.test(v);
const pads = [];
for (const name of readdirSync(dir).filter(n=>n.endsWith('.json')).sort()) {
  const path = 'ui/transitions/'+name;
  const fail = msg => { throw Error(path+': '+msg); };
  let d;
  try { d = JSON.parse(readFileSync(join(dir,name),'utf8')); } catch (e) { fail(e.message); }
  if (!d || typeof d!=='object' || Array.isArray(d) || Object.keys(d).some(k=>!keys.includes(k))) fail('Write one object with '+keys.join(', '));
  if (!text(d.icon,48) || !text(d.about,180) || (d.pad!==undefined && !text(d.pad,48))) fail('Include an icon, an about and, if the pad shows other art, a pad');
  if (!Array.isArray(d.steps) || !d.steps.length || d.steps.some(s=>!s || typeof s!=='object' || Object.keys(s).some(k=>k!=='op' && k!=='parts')))
    fail('Give steps like [{"op": "DRY", "parts": 1}]');
  // The script Script shows for it, checked as the Script command checks it
  const p = window.S88Spl.parse(window.S88Spl.transitionScript(d));
  if (!p.ok) fail(p.error+' at '+p.line);
  const issue=window.S88Spl.transitionIssue(p,[...ops]);
  if (issue) fail(issue.error);
  const score = window.S88Spl.transition(p);
  if (!score) fail('Give steps like [{"op": "DRY", "parts": 1}]');
  const pad = {slot:d.slot,icon:d.icon,colour:d.colour,pad:d.pad??d.icon,name:score.mode,tip:d.about};
  if (!Number.isInteger(pad.slot) || pad.slot<0 || !pad.tip || typeof pad.name!=='string' || !/^[A-Z][A-Z0-9 ]{0,14}$/.test(pad.name) || typeof pad.colour!=='string' || !/^(t[0-7]|plus)$/.test(pad.colour)) fail('Invalid pad, slot or listening tip');
  if (name!==pad.name.toLowerCase().replaceAll(' ','-')+'.json' || name==='current.json' || pad.name==='SPL') fail('Use the pad name as its filename. SPL and CURRENT are reserved');
  if (!icons.has(pad.icon) || !icons.has(pad.pad)) fail('No icon called '+pad.icon+' or '+pad.pad+' in tools/icons/svg');
  pad.steps = score.steps;
  if (pad.steps.length===1) pad.op=pad.steps[0].op;
  pads.push(pad);
}
pads.sort((a,b)=>a.slot-b.slot);
if (!pads.length || pads.some((p,i)=>p.slot!==i) || new Set(pads.map(p=>p.name)).size!==pads.length) throw Error('Give each transition a unique name and consecutive slot starting at zero');
const banner = '// Generated from ui/transitions by tools/spl_transitions.mjs';
const cpp = banner+'\n'+
  'inline constexpr int RM_COUNT = '+pads.length+';\n'+
  'inline constexpr const char* REMIX_MODES[RM_COUNT] = { '+pads.map(p=>JSON.stringify(p.name)).join(', ')+' };\n'+
  'inline constexpr TxOp TX_OPS[] = { '+[...ops].map(op=>'{ "'+op+'", RM_'+op+' }').join(', ')+' };\n'+
  'inline constexpr TxProgram TX_PROGRAMS[RM_COUNT] = {\n'+pads.map(p=>
    '    { '+p.steps.length+', '+p.steps.reduce((a,b)=>a+b.parts,0)+', { '+p.steps.map(s=>'{ RM_'+s.op+', '+s.parts+' }').join(', ')+' } }, // '+p.name).join('\n')+'\n};\n';
const model = read('ui/model.js');
const begin = model.indexOf(banner), end = model.indexOf('M.REMIX_LENGTHS =');
if (begin<0 || end<begin) throw Error('Missing model table markers');
const js = banner+'\nM.TX_OPS = '+JSON.stringify([...ops])+';\nM.TRANSITIONS = [\n'+pads.map(({name,icon,pad,colour,tip,op})=>'  '+JSON.stringify({name,icon,pad,colour,tip,op}).replace('"tip":'+JSON.stringify(tip), '"tip":S88L10n.t(\'transition-'+name.toLowerCase().replaceAll(' ','-')+'-tip\')')+',').join('\n')+'\n];\nM.REMIX_MODES = M.TRANSITIONS.map(t => t.name);\n';
for (const [path,text] of [['ui/model.js',model.slice(0,begin)+js+model.slice(end)],['src/stellate88/Transitions.inc',cpp]]) {
  if (process.argv.includes('--check')) { if(read(path)!==text) throw Error(path+' needs npm run spl:index'); }
  else writeFileSync(file(path),text);
}
console.log(pads.length+' transitions');
