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
export const maqam = function (id, tonicMidi) {
  const slug = assertNonEmptyString(id,'id','Maqam').trim().toLowerCase().replace(/^scale\/arab\//,'');
  const x = shelf.get('scale/arab/'+slug);
  if (x?.kind !== 'maqam') throw new KitTypeError('UNKNOWN_VALUE','id','Unknown Arabic maqam.');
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
