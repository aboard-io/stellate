// The big files for an engine in node, as a page gives them: the lists of the sample library, the wavetables and THE GM CARD, and
// then the pieces its song reads (src/stellate88/Pieces.h). None of the files fits whole in the engine's 64 MB beside a song.
//   banks(m, S88Engine, ['samples', 'tables', 'gm'])   after s88_init: s88_call and s88_status then see to the pieces
import { readFileSync } from 'node:fs';
const ui = f => new URL('../ui/' + f, import.meta.url), kept = new Map(), DIR = n => (n === 'gm' ? 'cards/' : '');
const file = name => {
  if (!kept.has(name)) kept.set(name, readFileSync(ui(name)));
  return kept.get(name);
};
export function banks(m, S88Engine, names = ['samples', 'tables']) {
  const has = n => names.includes(n), of = (n, ext) => ({ json: file(DIR(n) + n + '.json').toString('utf8'), buf: file(DIR(n) + n + ext) }), P = S88Engine.pieces(m);
  const opened = P.open({ lib: has('samples') && of('samples', '.wav'), tables: has('tables') && of('tables', '.wav'), cards: has('gm') ? [{ name: 'GM', ...of('gm', '.bin') }] : [] });
  // The ES-module worklet has no CommonJS file reader. Supply requested neural cards as the page does.
  /** @param {string} name @param {number} at @param {number} n */
  const read = (name, at, n) => {
    const bytes = opened(name, at, n);
    if (bytes || !/^cards\/singer-[a-z-]+\.bin$/.test(name)) return bytes;
    return file(name).subarray(at, n ? at + n : undefined);
  };
  const { _s88_call: call, _s88_status: status } = m;
  m._s88_call = (cmd, args) => P.run(read, () => call(cmd, args));
  m._s88_status = tape => { const r = status(tape); P.feed(read); return r; }; // (a program change by MIDI)
  return P;
}
/** a take put in as the page's export puts one, a part at a time (S88Export.openEngine's engine; X: interleaved floats): its id */
export function take(eng, x, meta, part = 48000 * 8) {
  let id = 0;
  for (let at = 0; at < x.length || !at; at += part) {
    const p = x.subarray(at, at + part);
    id = eng.call('audioPut', id, { ...meta, ...(at ? { more: 1 } : {}), ...(at + part < x.length ? { open: 1 } : {}) }, Buffer.from(p.buffer, p.byteOffset, p.byteLength).toString('base64'));
    if (!(id > 0)) break;
  }
  return id;
}
