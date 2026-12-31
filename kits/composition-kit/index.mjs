import { transposeNotes } from '../music-kit/index.mjs';
import {
  assertDenseArray,
  assertNonEmptyString,
  assertSafeInteger as int,
  assertObject, ownProp, readFields,
} from '../shared/validate.mjs';
import { checkNotes } from '../shared/phrase.mjs';
import { readJson } from '../shared/assets.mjs';

/** Lay phrases end to end, leaving written rests intact. */
/** @type {typeof import('./index.d.ts').arrange} */
export const arrange = function (sections) {
  assertDenseArray(sections, 'sections', 'Sections');
  int(sections.length, 1, 1024, 'sections.length', 'Section count');
  let steps = 0;
  const notes = [];
  for (const section of sections) {
    assertObject(section, 'section', 'Section');
    const length = int(section.steps, 1, 65536, 'steps', 'Length');
    checkNotes(section.notes, length);
    const shift = int(section.transpose ?? 0, -127, 127, 'transpose', 'Transpose');
    for (const n of section.notes) int(n.n + shift, 0, 127, 'transpose', 'Transposed key');
    for (const note of transposeNotes(section.notes, shift)) notes.push({ ...note, s: steps + note.s });
    steps += length;
  }
  return { notes, steps };
};

/** Assemble a single-scene song. The engine and DAW fill omitted defaults. */
/** @type {typeof import('./index.d.ts').song} */
export const song = function (name, tracks, bpm = 120) {
  assertNonEmptyString(name, 'name', 'Title');
  int(bpm, 1, 400, 'bpm', 'Tempo');
  assertDenseArray(tracks, 'tracks', 'Tracks');
  int(tracks.length, 1, 16, 'tracks.length', 'Tracks');
  const parts = tracks.map((t) => {
    assertObject(t, 'track', 'Track');
    const len = int(t.steps, 1, 256, 'steps', 'Pattern length');
    checkNotes(t.notes, len);
    const title = assertNonEmptyString(t.name, 'name', 'Part name');
    return {
      name: title,
      mode: 0,
      level: int(t.level ?? 90, 0, 100, 'level', 'Level'),
      pan: 0,
      ...(t.patch ? { patch: structuredClone(t.patch) } : {}),
      patterns: [
        { name: title, len, notes: t.notes.map((n) => ({ p: 100, c: 0, r: 1, o: 0, v: 100, ...n })) },
      ],
      cur: 0,
    };
  });
  const bars = Math.ceil(Math.max(...tracks.map((t) => t.steps)) / 16);
  return {
    v: 5,
    name,
    bpm,
    tracks: parts,
    sections: [{ scene: 's1', bars }],
    scenes: [{ id: 's1', name: 'A', pats: parts.map(() => 0) }],
  };
};

/** Return an independent genre description from the composer's catalog. */
/** @type {typeof import('./index.d.ts').genre} */
export const genre = async function (name) {
  const key = assertNonEmptyString(name, 'name', 'Genre').trim().toUpperCase();
  const catalog = await readJson(new URL('../../ui/genres.json', import.meta.url));
  assertObject(catalog, 'catalog', 'Genre catalog');
  const genres = assertDenseArray(ownProp(catalog, 'genres'), 'genres', 'Genres');
  const entry = genres.find((g) => g && typeof g === 'object' && Reflect.get(g, 'name') === key);
  if (!entry) return null;
  const bpm = int(ownProp(entry, "bpm"), 1, 400, 'bpm', 'Tempo');
  const family = assertNonEmptyString(ownProp(entry, 'family'), 'family', 'Genre family');
  const who = assertDenseArray(ownProp(entry, 'who'), 'who', 'Players')
    .map(part => assertNonEmptyString(part, 'who', 'Player'));
  const drums = Object.fromEntries([...readFields(ownProp(entry, 'drums'), 'drums', 'Drums')]
    .map(([id, pattern]) => [id, assertNonEmptyString(pattern, 'drums', 'Drum pattern')]));
  return { name: key, bpm, family, who, drums };
};
export { ensemble } from './ensemble.mjs';
export * from './cycles.mjs';
export * from './maqam.mjs';
