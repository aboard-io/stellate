// Full-song companion to the short canvas-bend regression. Run explicitly
// with S88_ENGINE_DIR=build/next node tests/canvas-song-hashes.mjs [song ...]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { engine, M, rms, SR } from './hosts-kit.mjs';

// Each song was rendered from the pre-Canvas-fix engine at 48 kHz.
const before = {
  'acid-jam': '1bdc5f53ed5f86589fd08132769778c69e389ec26f44c6f822b814067684fba5',
  'acid-line': '169582b39191eb990db9923c8596ba0a0e161e9ab3bc2fbc95ba0505ad0f9a90',
  'band-acid-house': '1be5df792ae6f78a488ca1f81abf7eb9476d3de03e16d3275b26c2254de64f0b',
  'band-afrobeat': '72e5402f76fea469bea1b314f4fd4da438740646d299496be5eae104b33f02eb',
  'band-bossa': '56b1970974a53135d23c7d319b034d8a0775a25aa47a65765652677bf2cf90e4',
  'band-jazz': '1bfbf55f5236006e76077e48f17c1a06efd6efafbc59eca88b92692b73eb16a7',
  'band-river-road': '42507f08c11e3f8ee4125dcb72e48a9acdab46d7de6c31aed8e37182e7b7b0b3',
  'channel-88': '36eb629e39bdffe3d85daa8712c972b850fa41abea7e02e95b53aa146fe1841e',
  'chant-beat': '88695b463af042995d3d600c5b4d37ebd0f9dc826a23f6f83485a4247d7a8258',
  'choir': '32ecd14594fb92fa3fc27d06ef931aecda5c4e7462261f314465ca285f4c1171',
  'euclid': '4677c0427c71b7a2a8ceffe9220b8c951a728de873a2b0c86ebd1a5da85b0c0a',
  'first-light': '56083d8233ae327e005158ee949d6a8a1b408f1f233bc643525523ace210b979',
};
const names = process.argv.slice(2);
for (const name of names.length ? names : Object.keys(before)) {
  assert(Object.hasOwn(before, name), name);
  const song = JSON.parse(readFileSync(new URL('../ui/songs/' + name + '.json', import.meta.url)));
  const bars = song.sections.reduce((n, q) => n + q.bars * (q.repeat || 1), 0);
  const seconds = M.tempoMap(song)?.secs || bars * 240 / song.bpm;
  const e = await engine(song);
  e.call('transport', { mode: 'SONG' });
  e.call('play');
  const blocks = Math.ceil(seconds * (SR / 128));
  const { l, r } = e.stereo(blocks * 128 / SR);
  assert(rms(l) > 1e-6, name);
  const hash = createHash('sha256').update(l).update(r).digest('hex');
  console.log(name, bars, l.length, hash);
  assert.equal(hash, before[name], name);
}
