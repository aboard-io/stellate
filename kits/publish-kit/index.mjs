import '../../ui/song-pack.js';
import '../../ui/os/doc/midi-file.js';
import '../../ui/export-core.js';
import {
  assertAcyclic,
  assertDenseArray,
  assertNonEmptyString,
  assertObject,
  assertSafeInteger as int,
} from '../shared/validate.mjs';
import { KitTypeError, KitSyntaxError } from '../shared/errors.mjs';
import { pcm, rate } from '../shared/pcm.mjs';
import { checkNotes } from '../shared/phrase.mjs';

/** Reject values JSON would silently discard before writing a project. */
/** @type {typeof import('./index.d.ts').pack} */
export const pack = function (app, state) {
  assertNonEmptyString(app, 'app', 'App ID');
  assertObject(state, 'state', 'State');
  assertAcyclic(state, 'state');
  return JSON.stringify({ version: 1, app, state }, function (key, value) {
    if (this[key] !== value)
      throw new KitTypeError('INVALID_TYPE', 'state', 'Project values must round-trip as JSON.');
    if (value === null || typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value))
      return value;
    if (Array.isArray(value)) return assertDenseArray(value, 'state', 'Project array');
    if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) return value;
    throw new KitTypeError('INVALID_TYPE', 'state', 'Use JSON values in app documents.');
  });
};
/** @type {typeof import('./index.d.ts').unpack} */
export const unpack = function (app, text) {
  assertNonEmptyString(app, 'app', 'App ID');
  assertNonEmptyString(text, 'text', 'Document');
  let value;
  try {
    value = JSON.parse(text);
  } catch (cause) {
    throw new KitSyntaxError('SYNTAX_ERROR', 'text', 'Could not read project.', { cause });
  }
  if (value?.version !== 1 || value.app !== app)
    throw new KitTypeError('INVALID_FORMAT', 'app', 'Wrong application or file version.');
  assertObject(value.state, 'state', 'Project state');
  return value.state;
};
/** @type {typeof import('./index.d.ts').studioLink} */
export const studioLink = async function (song, base = '/daw/') {
  assertObject(song, 'song', 'Song');
  assertDenseArray(song.tracks, 'tracks', 'Tracks');
  assertNonEmptyString(base, 'base', 'Studio address');
  return base.split('#')[0] + (await Reflect.get(globalThis, 'S88SongPack').encodeSongUrl(song, '')).hash;
};
/** @type {typeof import('./index.d.ts').readSong} */
export const readSong = async function (link) {
  assertNonEmptyString(link, 'link', 'Song link');
  try {
    const song = await Reflect.get(globalThis, 'S88SongPack').decodeSongHash(link.slice(link.indexOf('#')));
    if (!Array.isArray(song?.tracks)) throw new Error('Missing tracks');
    return song;
  } catch (cause) {
    throw new KitSyntaxError('INVALID_FORMAT', 'link', 'Invalid song link.', { cause });
  }
};
/** @type {typeof import('./index.d.ts').wave} */
export const wave = function (left, sampleRate, right = left) {
  pcm(left);
  pcm(right);
  rate(sampleRate);
  int(right.length, left.length, left.length, 'right', 'Stereo frame count');
  const options = { frames: left.length, bits: 16, rate: sampleRate, dither: false };
  const header = Reflect.get(globalThis, 'S88Export').wavHeader(options);
  const audio = Reflect.get(globalThis, 'S88Export').encoder(options).write(left, right);
  const out = new Uint8Array(header.length + audio.length);
  out.set(header);
  out.set(audio, header.length);
  return out;
};
/** @type {typeof import('./index.d.ts').midi} */
export const midi = function (notes, bpm = 120) {
  checkNotes(notes);
  int(bpm, 1, 400, 'bpm', 'Tempo');
  const end = notes.reduce((v, n) => Math.max(v, n.s + n.l), 0) / 4;
  const events = notes
    .map(({ n, s, l, v = 100 }) => ({ n, t: s / 4, d: l / 4, v }))
    .sort((a, b) => a.t - b.t);
  return Reflect.get(globalThis, 'S88MidiFile').write({
    name: 'Stellate',
    end,
    meters: [{ t: 0, num: 4, den: 4 }],
    keys: [],
    marks: [],
    tempos: [{ t: 0, bpm }],
    parts: [{ name: 'Keys', notes: events, program: 0, pedal: [], volume: 100, pan: 64 }],
  });
};
