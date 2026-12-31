import '../../ui/generators/shelf.js';
import '../../ui/os/music/world.js';
import { assertNonEmptyString, assertSafeInteger as int, assertNumberInRange } from '../shared/validate.mjs';
import { KitTypeError } from '../shared/errors.mjs';

const root = typeof window === 'undefined' ? globalThis : window;
const shelf = Reflect.get(root, 'S88TheoryShelf');
const world = Reflect.get(root, 'S88World');

/** Walk by scale degree, including both endpoints.
 * @param {number} start @param {number} end */
function walk(start, end) {
  return Array.from({length: Math.abs(start-end)+1}, (_, i) => start + i*Math.sign(end-start));
}

/** Use the same keys, intonation and one-based example phrases as the theory shelf. */
/** @type {typeof import('./maqam.d.ts').maqam} */
export const maqam = function (id, tonicMidi, profile='shelf', amount=1) {
  const slug = assertNonEmptyString(id,'id','Maqam').trim().toLowerCase().replace(/^scale\/arab\//,'');
  let x = shelf.get('scale/arab/'+slug);
  if (slug==='bayati-shuri') {
    const home = shelf.get('scale/arab/bayati');
    const upper = shelf.get('scale/arab/hijaz').steps.slice(0,4);
    x = {...home, id:'scale/arab/'+slug, name:'Bayati Shuri',
      steps:[...home.steps.slice(0,3), ...upper.map((/** @type {number} */ c)=>home.steps[3]+c)],
      phrases:[[1,2,3,4],[4,5,6,7,6,5,4],[4,3,2,1]]};
  }
  if (x?.kind !== 'maqam') throw new KitTypeError('UNKNOWN_VALUE','id','Unknown Arabic maqam.');
  assertNumberInRange(amount,0,1,'amount','Profile strength');
  if (profile!=='shelf') {
    // Direction from Sami Abu Shumays' microtonal analyses of Bayati 2 and Rast 1/3.
    // These adjustable offsets are musical choices.
    /** @type {[number,number] | null} */
    const change = slug==='bayati' && profile==='levant-folk' ? [5,-20]
      : slug==='rast' && profile==='egypt' ? [2,-12]
      : slug==='rast' && profile==='syria' ? [2,12] : null;
    if (!change) throw new KitTypeError('UNKNOWN_VALUE','profile','Unsupported intonation for this maqam.');
    x = {...x, name:x.name+' '+profile, keys:world.keys(x), steps:x.steps.slice()};
    x.steps[change[0]] += Math.round(amount*change[1]);
  }
  const tonic = int(tonicMidi,0,127,'tonicMidi','Tonic');
  const pivot = x.king-1;
  /** @param {number} d */
  const zero = d => d-1;
  /** @type {number[][]} */
  const phrases = x.phrases.map((/** @type {number[]} */ p) => p.map(zero));
  // Split a complete turn at its resting point. Reuse the upper fragment
  // of a longer sentence when there is one, otherwise visit its neighbour.
  const opening = phrases.find(p => p[0]===0 && p.includes(pivot)) ?? walk(0,pivot);
  const open = opening.slice(0, opening.indexOf(pivot)+1);
  const close = phrases.find(p => p.at(-1)===0 && p.includes(pivot)) ?? [...open].reverse();
  const resolve = close.slice(close.lastIndexOf(pivot));
  const upper = phrases.find(p => p.includes(pivot) && Math.max(...p)>pivot);
  const rise = upper ? upper.slice(upper.indexOf(pivot), upper.indexOf(Math.max(...upper))+1) : [pivot,pivot+1];
  const explore = rise.concat(rise.slice(0,-1).reverse());

  /** @param {number} d */
  function key(d) {
    int(d,-127,127,'degree','Degree');
    return int(tonic+world.degree(x,d+1),0,127,'degree','Resulting MIDI key');
  }
  return {
    id:x.id, name:x.name, tonic, scale:world.keys(x).join(' '), tuning:world.tuning(x),
    pivot, rests:x.rests.map(zero), key,
    pitch(d) {
      const n = key(d);
      return assertNumberInRange(n+world.say(x,n-tonic).off/100,0,127,'degree','Sounding pitch');
    },
    path(phase, from) {
      const route = phase==='open' ? open : phase==='explore' ? explore : phase==='resolve' ? resolve : null;
      if (!route) throw new KitTypeError('UNKNOWN_VALUE','phase','Unknown melodic phase.');
      let path = route.slice();
      if (from !== undefined) {
        key(from);
        const i = route.indexOf(from);
        if (i>=0) path = route.slice(i);
        else if (phase==='resolve' && from<0) path = walk(from,0);
        else path = walk(from,Number(route[0])).concat(route.slice(1));
      }
      path.forEach(key);
      return path;
    }
  };
};

/** @type {typeof import('./maqam.d.ts').modulate} */
export function modulate(home, away, pivotKey) {
  int(pivotKey,0,127,'pivotKey','Pivot key');
  const key = home.tonic%12;
  const pivot = (pivotKey-key+12)%12;
  /** @type {Map<number,number>} */
  const notes = new Map();
  for (const mode of [home,away]) {
    let shares = false;
    for (const k of mode.scale.split(' ').map(Number)) {
      const slot = (mode.tonic-key+k+12)%12;
      const cents = slot*100 + (mode.tuning?.scale[k-1] ?? k*100) - k*100;
      if (notes.has(slot) && notes.get(slot)!==cents)
        throw new KitTypeError('INVALID_FORMAT','tuning','The modes need different pitches on the same key.');
      notes.set(slot,cents);
      if (slot===pivot) shares = true;
    }
    if (!shares) throw new KitTypeError('INVALID_FORMAT','pivotKey','Choose a pivot in both modes.');
  }
  const keys = [...notes.keys()].sort((a,b)=>a-b);
  const steps = keys.map(k=>Number(notes.get(k)));
  if (steps.some((c,i)=>i>0 && c<=Number(steps[i-1])) || Number(steps.at(-1))>=1200)
    throw new KitTypeError('INVALID_FORMAT','tuning','Combined pitches must ascend within one octave.');
  const tuning = world.tuning({name:home.name+' / '+away.name,steps,keys});
  return {key,scale:keys.join(' '),tuning,pivotKey};
}
