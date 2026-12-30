// The same performances for the short test and the full Room sweep.
import { readFileSync } from 'node:fs';
import { playing, db } from './sound.mjs';
import { loudness } from './open.mjs';

/**
 * @typedef {Awaited<ReturnType<typeof import('./machine.mjs').room>>} RoomMachine
 * @typedef {{ slot?: number, seq?: { follow?: unknown } }} TabletopThing
 * @typedef {{ id: string, v?: number, name?: string, notes?: string, state?: { slot?: number, things?: TabletopThing[] } }} TrackHost
 * @typedef {{ lanes?: Array<{ dst: string, on: number, play: string, vals: number[] }> }} TrackPattern
 * @typedef {{ stands?: number, host?: TrackHost, pan?: number, level?: number, solo?: number, mute?: number, inserts?: unknown[], patterns?: TrackPattern[] }} SongTrack
 * @typedef {{ tracks: SongTrack[] }} SongData
 */

/** @param {string} name */
const read = name => readFileSync(new URL('../../ui/' + name, import.meta.url), 'utf8');
/** @type {unknown} */
const patches = JSON.parse(read('presets/patches.json'));
/** @type {Array<{ file: string }>} */
const songIndex = JSON.parse(read('songs/index.json'));
export const songs = songIndex.map(s => s.file);
/** @param {RoomMachine} m @param {number | string} id */
export async function seat(m, id) {
  const gm = typeof id === 'number';
  m.load(gm ? m.blank : read('songs/' + id));
  if (gm) {
    const { S88Ops: O, S88GmTable: G } = m.w;
    const key = (id >= 32 && id < 40) || id === 43 || id === 58 ? 40 : id >= 72 && id < 80 ? 76 : 60;
    const loaded = m.Doc.dispatch([O.replaceSound(['tracks',1,'patch'], G.patch(id,{ patches })), O.set(['tracks',1,'mode'],1),
      O.set(['tracks',0,'patterns',0,'notes'],[]),
      O.set(['tracks',1,'patterns',0,'notes'],[0,4,8,12].map(s => ({ s,n:key+s/4,l:4,v:100 })))]);
    if (!loaded) throw Error('Could not load GM program ' + id);
  }
  /** @type {SongData} */
  const arrange = JSON.parse(m.song());
  const r = await m.did('stand.all');
  if (!r.ok) throw Error(id + ' ' + (r.why || r.threw));
  /** @type {SongData} */
  const seated = JSON.parse(m.song());
  return { arrange, seated, from:gm ? 0 : 4, seconds:gm ? 3 : 6,
    libraries:gm ? undefined : ['samples','tables','gm'] };
}
/** @param {RoomMachine} m @param {SongData} song @param {{ from: number, seconds: number, libraries?: string[] | undefined }} opts */
export async function measure(m, song, { from, seconds, libraries }) {
  const opts = { song, from, libraries };
  const a = (await playing(m, opts)).render(seconds,true);
  if (!a.L || !a.R) throw new Error('expected stereo render');
  return { lufs:loudness(a.L,a.R), peak:db(a.peak), ms:a.ms, L:a.L, R:a.R };
}
