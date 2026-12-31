import '../../ui/generators/shelf.js';
import '../../ui/os/music/world.js';
import { assertDenseArray, assertObject, assertSafeInteger as int, assertNonEmptyString as text } from '../shared/validate.mjs';
import { KitTypeError } from '../shared/errors.mjs';

const root = typeof window === 'undefined' ? globalThis : window;
const shelf = Reflect.get(root, 'S88TheoryShelf');
const world = Reflect.get(root, 'S88World');

/** Use the same stroke parsing, subdivisions and row velocities as theory.use. */
/** @type {typeof import('./cycles.d.ts').cycle} */
export function cycle(id) {
  const key = text(id,'id','Rhythm').trim().toLowerCase();
  const path = key.includes('/') ? key : 'rhythm/arab/' + (key === 'maqsoum' ? 'maqsum' : key);
  const r = shelf.get(path);
  if (!r || !path.startsWith('rhythm/'))
    throw new KitTypeError('UNKNOWN_VALUE','id','Unknown rhythm: ' + id);
  const steps = world.steps(r), lengths = world.lengths(r);
  /** @type {import('./cycles.d.ts').CycleHit[]} */
  const hits = [];
  for (const hit of world.hits(r)) {
    // Shorter rows repeat independently within one common round.
    const stride = lengths?.[hit.n] || steps;
    for (let s=hit.s; s<steps; s+=stride) hits.push({...hit,s});
  }
  hits.sort((a,b)=>a.s-b.s || a.n-b.n);
  return {id:r.id, name:r.name, steps, step:r.step || 1, groups:[...(r.groups || [])], rows:world.rows(r), hits};
}

/** Expand the plan in song order. A repeated passage owns its percussion. */
/** @type {typeof import('./cycles.d.ts').form} */
export function form(parts, stepsPerBar=16) {
  assertDenseArray(parts,'parts','Passages');
  int(parts.length,1,1024,'parts.length','Passage count');
  int(stepsPerBar,1,128,'stepsPerBar','Steps per bar');
  /** @type {import('./cycles.d.ts').FormSection[]} */
  const sections = [];
  let steps = 0;
  for (const [i,p] of parts.entries()) {
    const at = 'parts['+i+']';
    assertObject(p,at,'Passage');
    const name = text(p.name,at+'.name','Section name');
    if ('repeat' in p && ('bars' in p || 'cycle' in p))
      throw new KitTypeError('INVALID_FORMAT',at,'A return inherits its length and rhythm.');
    const prior = 'repeat' in p ? sections[int(p.repeat,0,i-1,at+'.repeat','Earlier section')] : undefined;
    const bars = prior ? prior.bars : int(p.bars,1,256,at+'.bars','Bars');
    const length = bars*stepsPerBar;
    int(steps+length,1,65536,at,'Total steps');
    const rhythm = prior ? structuredClone(prior.cycle) : p.cycle === undefined ? null : cycle(p.cycle);
    /** @type {import('./cycles.d.ts').CycleHit[]} */
    const hits = [];
    if (rhythm) {
      if (length%rhythm.steps)
        throw new KitTypeError('INVALID_FORMAT',at+'.bars','Fit a whole number of cycles in the passage.');
      for (let s=0; s<length; s+=rhythm.steps)
        for (const h of rhythm.hits) hits.push({...h,s:s+h.s});
    }
    sections.push({name,bars,source:prior?.source ?? i,start:steps,steps:length,cycle:rhythm,hits});
    steps += length;
  }
  return {steps,sections};
}
