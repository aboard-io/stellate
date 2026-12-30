/** @param {number} x @param {number} [a] @param {number} [b] */
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** @typedef {{ hBandDb: Iterable<number>; nBandDb: Iterable<number>; amp: number; oddEven: number; aperiodicity: number }} DdspFrame */
/** @param {{ prog: number; fam: number; midi: number; body: number; frames: readonly DdspFrame[] }} note */
export function ddspSequence(note) {
  const {prog, fam, midi, body} = note;
  const sub = prog % 8, angle = Math.PI*sub/4;
  return note.frames.map((f, t) => {
    const x = [prog/127, fam/15, clamp((midi-24)/72),
      .85, t/150, 1, .5, .25, .5, .25];
    for (let i = 0; i < 16; i++) x.push(+(i === fam));
    x.push(Math.sin(angle), Math.cos(angle), Math.sin(2*angle), Math.cos(2*angle));
    return {x, y: [...f.hBandDb, ...f.nBandDb, f.amp, f.oddEven, f.aperiodicity, body]};
  });
}
