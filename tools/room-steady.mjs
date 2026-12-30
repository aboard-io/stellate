// S88_ENGINE_DIR=build/engine node tools/room-steady.mjs [firstGM pastGM | songs]
import { createHash } from 'node:crypto';
import { room } from '../tests/room/machine.mjs';
import { measure, seat, songs } from '../tests/room/steady.mjs';
const m = await room();
const [lo, hi] = process.argv.slice(2);
/** @type {Array<string | number>} */
const cases = lo === 'songs' ? [...songs] : Array.from({length: Number(hi ?? 128) - Number(lo ?? 0)}, (_, i) => i + Number(lo || 0));
if (!lo) cases.push(...songs);
/** @param {{ L: Float32Array | null; R: Float32Array | null }} a */
const hash = a => {
  const h = createHash('sha256');
  if (a.L) h.update(new Uint8Array(a.L.buffer, a.L.byteOffset, a.L.byteLength));
  if (a.R) h.update(new Uint8Array(a.R.buffer, a.R.byteOffset, a.R.byteLength));
  return h.digest('hex');
};
let failed = 0;
for (const id of cases) {
  const q = await seat(m,id);
  for (const level of typeof id === 'number' ? [80,40] : [null]) {
    if (level && q.arrange.tracks[1] && q.seated.tracks[1]) q.arrange.tracks[1].level = q.seated.tracks[1].level = level;
    const a = await measure(m,q.arrange,q), b = await measure(m,q.seated,q);
    const delta = b.lufs-a.lufs, peak = b.peak-a.peak;
    const listen = await m.did('room.listen',{ direct:true });
    if (!listen.ok) throw Error(listen.why || listen.threw);
    const dry = JSON.parse(m.song());
    if (level) dry.tracks[1].level = level;
    const direct = hash(await measure(m,dry,q)) === hash(a);
    m.Doc.undo();
    const ok = Math.abs(delta)<=1 && peak<=1 && direct;
    if (!ok) ++failed;
    console.log(JSON.stringify({id,level,lufs:a.lufs,delta,peak,direct,ms:b.ms,hash:hash(a),ok}));
  }
}
process.exit(failed ? 1 : 0);
