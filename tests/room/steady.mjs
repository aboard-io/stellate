// The same performances for the short test and the full Room sweep.
import { readFileSync } from 'node:fs';
import { playing, db } from './sound.mjs';
import { loudness } from './open.mjs';

const read = name => readFileSync(new URL('../../ui/' + name, import.meta.url), 'utf8');
const patches = JSON.parse(read('presets/patches.json'));
export const songs = JSON.parse(read('songs/index.json')).map(s => s.file);
export async function seat(m, id) {
  const gm = typeof id === 'number';
  m.load(gm ? m.blank : read('songs/' + id));
  if (gm) {
    const { S88Ops: O, S88GmTable: G } = m.w;
    const key = (id >= 32 && id < 40) || id === 43 || id === 58 ? 40 : id >= 72 && id < 80 ? 76 : 60;
    m.Doc.dispatch([O.set(['tracks',1,'patch'], G.patch(id,{ patches })), O.set(['tracks',1,'mode'],1),
      O.set(['tracks',0,'patterns',0,'notes'],[]),
      O.set(['tracks',1,'patterns',0,'notes'],[0,4,8,12].map(s => ({ s,n:key+s/4,l:4,v:100 })))]);
  }
  const arrange = JSON.parse(m.song());
  const r = await m.did('stand.all');
  if (!r.ok) throw Error(id + ' ' + (r.why || r.threw));
  return { arrange, seated:JSON.parse(m.song()), from:gm ? 0 : 4, seconds:gm ? 3 : 6,
    libraries:gm ? undefined : ['samples','tables','gm'] };
}
export async function measure(m, song, { from, seconds, libraries }) {
  const a = (await playing(m,{ song, from, libraries })).render(seconds,true);
  return { lufs:loudness(a.L,a.R), peak:db(a.peak), ms:a.ms, L:a.L, R:a.R };
}
