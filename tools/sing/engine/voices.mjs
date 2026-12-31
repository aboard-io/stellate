// ENGINE=build/engine node tools/sing/engine/voices.mjs [soprano tenor ...]
import { start, songOf, wav } from './hear.mjs';
import { mkdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const names = ['soprano', 'mezzo-soprano', 'contralto', 'tenor', 'baritone', 'bass'];
const patches = JSON.parse(readFileSync('ui/presets/patches.json'));
const out = process.env.OUT || 'build/out';
mkdirSync(out, { recursive: true });
for (const name of process.argv.length > 2 ? process.argv.slice(2) : names) {
  const singer = names.indexOf(name), low = [55, 53, 50, 48, 43, 38][singer];
  const patch = patches.find(p => p.name.toLowerCase() === name + ', sung').patch;
  for (const kind of ['AH', 'OO', 'EE', 'words', 'swell']) {
    const { song } = songOf('slow');
    const t = song.tracks[0], p = t.patterns[0];
    t.patch = patch;
    if (kind === 'words') {
      for (const n of p.notes) n.n += low + 4 - 57;
    } else {
      const steps = kind === 'swell' ? [10] : [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21];
      if (name === 'bass' && kind !== 'swell') steps.push(22);
      p.notes = steps.map((k, i) => ({ s: 4 + 4 * i, n: low + k, l: kind === 'swell' ? 22 : 4, v: 100,
        w: i ? '-' : 'ah', ...(!i ? { ph: ({ OO: 'UW', EE: 'IY' }[kind] || 'AA') + '1' } : {}) }));
    }
    const end = p.notes.at(-1).s + p.notes.at(-1).l;
    p.len = Math.ceil((end + 4) / 16) * 16;
    const e = await start({ cards: [process.env.OLD || 'singer-' + name] });
    e.call('setSong', JSON.stringify(song), 1);
    if (!process.env.OLD) assert.deepEqual(e.call('singer').singers, [[singer]]);
    e.process(4800); e.call('play');
    const from = Math.round((p.notes[0].s / 4 - .35) * e.rate);
    const x = e.process(Math.ceil((end / 4 + .55) * e.rate)).map(c => c.slice(from));
    assert.ok(x[0].some(s => Math.abs(s) > .005) && x[0].every(Number.isFinite));
    wav(out + '/' + name + '-' + kind + '.wav', x, e.rate);
  }
  console.log(name);
}
