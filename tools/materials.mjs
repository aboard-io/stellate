// THE MATERIALS OF THE TABLE: one table, ui/table/materials.json, read by the page and by the engine (docs/MATERIALS.md).
//
//   node tools/materials.mjs            writes ui/tape-stuffs.js, src/stellate88/table/Materials.h and the table in docs/MATERIALS.md
//   node tools/materials.mjs --check    says whether they are as the table is
//
// A material:  is        what kind of thing it is to the eye: the shader has one way of drawing each (ui/tape-materials.js)
//   seen       colour, dark (its own second colour: late wood, pores, tarnish), rough, metal, streak (drawn out along the grain), coat and
//              coatRough (a clear skin over it), through (light that comes through), sheen, grain (cm: a year's ring, a winding, a grain of
//              the casting), mark (how plainly that shows), rays, flecks, pores (of wood), bump
//   heard      density kg/m3; along, across GPa; loss at 1 kHz, and slope: it goes as frequency to this power; hard MPa (what a hard ball
//              leaves); stiffens: the force goes as the dent to this power (1.5 where it is not said: a ball on a solid)
//   felt       wet: what is left of its stiffness when it is soaked; swell: % it grows by; ruin: what becomes of it
//   from       where each number was found: { source: 'density along' }. A source that says read: false was not opened for this table
//   like       heard and felt as another one: brass is brass, lacquered or not
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = f => fileURLToPath(new URL('../' + f, import.meta.url)), FIRST = 34, HEARD = ['density', 'along', 'across', 'loss', 'slope', 'hard', 'wet', 'swell'];
export const KINDS = ['wood', 'ply', 'cast', 'metal', 'wound', 'felt', 'yarn', 'leather', 'cork', 'plain', 'skin', 'paper', 'glass'];
const RUIN = ['dents', 'cracks', 'tears', 'rusts', 'tarnishes', 'wears'];

// A material added with a new instrument has a single globally unique
// name. Keep the base order, then append additions in stable folder order.
export function catalog() {
  const table = JSON.parse(readFileSync(at('ui/table/materials.json'), 'utf8'));
  const names = new Set([...Object.keys(table.materials), 'oak','brick','stone','cloth','many','none']);
  for (const root of ['instruments','parts']) for (const dir of readdirSync(at(root)).sort()) {
    const file = at(root+'/'+dir+'/materials.json');
    if (!existsSync(file)) continue;
    const { sources, materials } = JSON.parse(readFileSync(file,'utf8'));
    for (const [key,source] of Object.entries(sources ?? {})) {
      if (Object.hasOwn(table.sources,key)) throw Error('Duplicate source '+key);
      table.sources[key] = source;
    }
    for (const [name,m] of Object.entries(materials)) {
      if (!/^[a-z][a-zA-Z]*$/.test(name) || names.has(name) || m.number != null)
        throw Error('Duplicate or invalid material '+name);
      if (!Array.isArray(m.contact) || m.contact.length !== 8 || !m.contact.every(Number.isFinite))
        throw Error('Supply eight Matter.h contact values for '+name);
      names.add(name);
      table.materials[name] = m;
    }
  }
  return table;
}

/** the table, whole and checked: [{ name, number, ...}] */
export function read() {
  const { sources, materials } = catalog(), wrong = []; let next = FIRST;
  const list = Object.entries(materials).map(([name, m]) => {
    const as = m.like ? materials[m.like] : m, all = { name, number: m.number || next++, ...m, ...Object.fromEntries([...HEARD, 'stiffens', 'ruin', 'from'].map(k => [k, as?.[k]])) };
    if (!KINDS.includes(m.is)) wrong.push(`${name}: what is '${m.is}'?`); if (!as) wrong.push(`${name}: like what?`);
    for (const k of HEARD) { if (!Number.isFinite(all[k])) wrong.push(`${name}: no ${k}`); if (!Object.values(all.from || {}).some(l => l.split(' ').includes(k))) wrong.push(`${name}: where is ${k} from?`); }
    for (const s of Object.keys(all.from || {})) if (!sources[s]) wrong.push(`${name}: no source '${s}'`);
    if (all.stiffens && !Object.values(all.from).some(l => l.split(' ').includes('stiffens'))) wrong.push(`${name}: where is stiffens from?`);
    for (const r of (all.ruin || '').split(' ')) if (!RUIN.includes(r)) wrong.push(`${name}: what is '${r}'?`);
    if (!Array.isArray(m.colour) || m.colour.length !== 3) wrong.push(`${name}: no colour`);
    return all;
  });
  if (wrong.length) throw new Error(wrong.join('\n')); return { sources, list };
}

const n = (v, d = 4) => String(+(+v).toFixed(d)), round = v => +(+v).toFixed(4);
/** four times four numbers of it for the shader: kind, rough, streak, metal; the second colour over the first, grain; coat, its roughness, through, sheen; mark, rays and flecks, pores, bump */
export const drawn = m => [
  [KINDS.indexOf(m.is), m.rough, m.streak || 0, m.metal ?? (['metal', 'wound'].includes(m.is) ? 1 : 0)],
  [...m.colour.map((v, i) => round((m.dark || m.colour)[i] / v)), m.grain || 0.1],
  [m.coat || 0, m.coatRough ?? 0.2, m.through || 0, m.sheen || 0],
  [m.mark || 0, Math.round((m.rays || 0) * 9) + (m.flecks || 0) * 0.9, m.pores || 0, m.bump || 0]];

function page({ list }) {
  const own = list.filter(m => m.number >= FIRST);
  return `// Written by tools/materials.mjs from ui/table/materials.json. What the things of the Table are made of: docs/MATERIALS.md.
// S88TableMaterials.NUMBER: a material's number in the shader. COLOUR: what it looks like unless a look says otherwise. OF: all that is known of it.
(function (root) {
'use strict';
const OF = {
${list.map(m => ` ${m.name}: { number: ${m.number}, is: '${m.is}', colour: [${m.colour.map(v => n(v)).join(', ')}], ${HEARD.map(k => `${k}: ${m[k]}`).join(', ')}, stiffens: ${m.stiffens || 1.5}, ruin: '${m.ruin}' },`).join('\n')}
};
const all = f => Object.fromEntries(Object.entries(OF).map(([name, m]) => [name, f(m)]));
/** four vec4 each, for materials ${FIRST} and on (tools/materials.mjs says which is which) */
const DRAWN = [
${own.map(m => ` [${drawn(m).map(q => `[${q.map(v => n(v)).join(', ')}]`).join(', ')}], // ${m.name}`).join('\n')}
];
root.S88TableMaterials = { FIRST: ${FIRST}, KINDS: ${JSON.stringify(KINDS).replace(/"/g, "'").replace(/,/g, ', ')}, OF, NUMBER: all(m => m.number), COLOUR: all(m => m.colour), DRAWN };
})(window);
`;
}

function engine({ list }) {
  const f = v => { const s = String(v); return (/[.e]/.test(s) ? s : s + '.0') + 'f'; };
  const extra = list.filter(m => m.contact);
  const contact = extra.length ? [
    '#define S88_LOCAL_NAMES ' + extra.map(m => m.name.replace(/[A-Z]/g,c => '_'+c).toUpperCase()+',').join(' '),
    '#define S88_LOCAL_CONTACT ' + extra.map(m => '{ '+m.contact.map(f).join(', ')+' },').join(' '), ''
  ].join('\n') : '';
  return `// Written by tools/materials.mjs from ui/table/materials.json: what the things of the Table are made of, as it is heard (docs/MATERIALS.md).
#pragma once
#include "../Maths.h"\n#include <cmath>
#include <cstring>

namespace s88 {
namespace stuff {

/** density kg/m3; along and across the grain, GPa; loss at 1 kHz, which goes as frequency to the power slope; hard, MPa; stiffens: force
 *  goes as the dent to this power; wet: what is left of its stiffness when soaked; swell, % */
struct Material { const char* name; float density, along, across, loss, slope, hard, stiffens, wet, swell; };
${contact}enum Name : int { NONE = -1,
  ${list.map(m => m.name.replace(/[A-Z]/g, c => '_' + c).toUpperCase()).join(', ').replace(/(.{100,130}?), /g, '$1,\n  ')}, MANY };
constexpr Material OF[MANY] = {
${list.map(m => `    {"${m.name}", ${[m.density, m.along, m.across, m.loss, m.slope, m.hard, m.stiffens || 1.5, m.wet, m.swell].map(f).join(', ')}},`).join('\n')}
};
/** the material of this name, or NONE */
inline int named(const char* name) { for (int i = 0; i < MANY; ++i) if (!std::strcmp(OF[i].name, name)) return i; return NONE; }
/** what it loses of what swings in it, at so many Hz: the part of its energy in one radian */
inline float loss(int m, float hz) { const Material& q = OF[m]; return q.slope > 0.0f ? q.loss * float(s88m::pow(hz * 0.001f, q.slope)) : q.loss; }
/** how fast sound runs along it, m/s */
inline float speed(int m) { return std::sqrt(OF[m].along * 1.0e9f / OF[m].density); }
/** how hard two of them meet, across their grain, as Rough.h asks it: 0.15 rubber on maple, 0.9 steel on it, and between them as the logarithm of
 *  the stiffness that both have together. The softer of the two decides, so steel and brass on wood are nearly one */
inline float meets(int a, int b) { const float e = 1 / (1 / OF[a].across + 1 / OF[b].across), h = 0.9f + 0.1294f * s88m::log(e / 1.647f); return h < 0 ? 0 : h > 1 ? 1 : h; }

} // namespace stuff
} // namespace s88
`;
}

function told({ sources, list }) {
  const rows = list.map(m => { const src = k => Object.entries(m.from).find(([, l]) => l.split(' ').includes(k))?.[0], sure = k => (sources[src(k)].read ? '' : '?'); return `| ${m.name} | ${HEARD.slice(0, 3).map(k => m[k] + sure(k)).join(' | ')} | ${m.loss}${sure('loss')} | ${m.hard}${sure('hard')} | ${m.wet}${sure('wet')} | ${m.ruin.replace(/ /g, ', ')} | ${Object.keys(m.from).join(', ')} |`; });
  return ['| | density kg/m³ | along GPa | across GPa | loss at 1 kHz | hard MPa | stiffness left wet | what becomes of it | from |', '|---|---|---|---|---|---|---|---|---|', ...rows, '', '**The sources.** `?` in the table marks a number whose source was not opened while the table was made.', '', ...Object.entries(sources).map(([k, s]) => `- \`${k}\`${s.read ? '' : ' (?)'} ${s.what}${s.url ? ` <${s.url}>` : ''}`)].join('\n');
}

const MARK = ['<!-- the table: tools/materials.mjs -->', '<!-- end of the table -->'];
export function files() {
  const t = read(), doc = readFileSync(at('docs/MATERIALS.md'), 'utf8'), [a, b] = MARK.map(m => doc.indexOf(m)); if (a < 0 || b < a) throw new Error('docs/MATERIALS.md has no place for the table');
  return { 'ui/tape-stuffs.js': page(t), 'src/stellate88/table/Materials.h': engine(t), 'docs/MATERIALS.md': doc.slice(0, a + MARK[0].length) + '\n' + told(t) + '\n' + doc.slice(b) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const late = []; for (const [f, s] of Object.entries(files())) { let was = ''; try { was = readFileSync(at(f), 'utf8'); } catch {} if (was === s) continue; if (process.argv.includes('--check')) late.push(f); else { writeFileSync(at(f), s); console.log('wrote ' + f); } }
  if (late.length) { console.error('not as ui/table/materials.json is: ' + late.join(', ') + '. Run node tools/materials.mjs'); process.exit(1); }
}
