// One of the factory's sounds in a phrase, to a WAV (docs/WILD.md). Needs build/s88wild.
//   node tools/wild/hear.mjs "Preset name" out.wav [secs] [notes "step:note:length[:velocity] ..."] [bpm]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
export const hear = (name, out, secs = 4, notes = '0:55:16', bpm = 120) => {
  const p = JSON.parse(readFileSync('ui/presets/patches.json', 'utf8')).find(q => q.name === name);
  if (!p) throw new Error('no preset ' + name);
  const n = notes.trim().split(/\s+/).map(s => { const [a, b, l, v] = s.split(':').map(Number); return { s: a, n: b, l, v: v || 100 }; });
  const len = 64, off = { type: 'OFF', ret: 0 };
  const song = { v: 3, name: 'HEAR', bpm, key: 0, scale: 'MINOR', master: 80, machine: { dac: 'CLEAN' }, fx: [off, off, off], sections: [{ scene: 's1', bars: 4 }], scenes: [{ id: 's1', pats: [0] }],
    tracks: [{ name: 'A', mode: 0, level: 80, pan: 0, sends: [0, 0, 0], follow: 'OFF', patch: p.patch, patterns: [{ name: 'A', len, notes: n }] }] };
  const f = join(mkdtempSync(join(tmpdir(), 's88hear-')), 's.json');
  writeFileSync(f, JSON.stringify(song));
  return execFileSync('build/s88wild', ['song', f, out, String(secs)]).toString().trim();
};
if (process.argv[2]) { const [, , name, out, secs, notes, bpm] = process.argv; console.log(name, hear(name, out, +(secs || 4), notes || undefined, +(bpm || 120))); }
