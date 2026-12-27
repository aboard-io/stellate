// The presets of the Room (ui/spl/room) and its ready-made Tables, as takes to be listened to without knowing which is which: all equally loud,
// numbered in an order made from a seed. No page is loaded.
//   node tools/room_takes.mjs OUT [PART OF A NAME ...] [--seconds=8] [--starts] [--seed=88]
//   OUT/01.wav …      the takes
//   OUT/listen.md     to be filled in while listening. It has no names
//   OUT/key.json      which is which, how loud each was, and whether it contains recorded sound. For afterwards
//   --starts          the ready-made Tables and not the presets
import { mkdirSync, writeFileSync } from 'node:fs';
import { room, dice } from '../tests/room/machine.mjs';
import { begin, hear } from '../tests/room/open.mjs';
import { list } from '../tests/room/scripts.mjs';
const args = process.argv.slice(2), opt = (k, or) => +(args.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? or), [out, ...parts] = args.filter(a => !a.startsWith('--')); if (!out) throw new Error('where to?');
const RATE = 48000, secs = opt('seconds', 8), m = await room(), db = x => 20 * Math.log10(Math.max(x, 1e-9)), wants = id => !parts.length || parts.some(p => id.includes(p));
/** what in a song is a recording: a part of a sound that plays a sample, on a track whose own sound is heard; and a take, wherever it lies. The Room's things are all worked out */
const recorded = song => {
  const found = new Set(), look = (q, at) => { if (!q || typeof q !== 'object') return; if (q.media > 0) found.add(`${at}: a take`); for (const [k, v] of Object.entries(q)) look(v, Array.isArray(q) ? at : `${at} ${k}`); };
  song.tracks.forEach((t, i) => { look(t, `track ${i + 1}`); if (!t.host) for (const o of t.patch?.ops || []) if (o.type !== 'OFF' && o.sample) found.add(`track ${i + 1}: ${o.sample}`); }); look(song.tapeTable, 'the tape'); return [...found];
};
const all = args.includes('--starts') ? m.T.START.map(p => ({ id: p.id, title: p.name, about: '', make: () => begin(m, p) }))
  : list().map(p => ({ ...p, make: async () => { const r = await m.script(p.src); if (!r.ok) throw new Error(`${p.id} line ${r.line}: ${r.error}`); } }));
const r = dice(opt('seed', 88)), takes = []; for (const p of all.filter(q => wants(q.id))) { await p.make(); const q = await hear(m, secs); takes.push({ p, q, at: r(), recorded: recorded(m.M.song) }); }
takes.sort((a, b) => a.at - b.at); mkdirSync(out, { recursive: true });
// (-20 LUFS for all, or as near as the one with the highest peaks lets them come)
const loud = takes.filter(t => t.q.lufs > -70), to = Math.min(-20, ...loud.map(t => t.q.lufs - db(t.q.peak) - 0.2));
const wav = (L, R, gain) => { const b = Buffer.alloc(44 + L.length * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + L.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(L.length * 4, 40);
  for (let i = 0; i < L.length; ++i) { const g = Math.min(1, (L.length - i) / 4800) * gain * 32767; b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g / 32767)) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g / 32767)) * 32767), 46 + i * 4); } return b; };
const key = {}; takes.forEach((t, i) => { const n = String(i + 1).padStart(2, '0'), silent = t.q.lufs <= -70; writeFileSync(`${out}/${n}.wav`, wav(t.q.L, t.q.R, silent ? 1 : 10 ** ((to - t.q.lufs) / 20)));
  key[n] = { id: t.p.id, title: t.p.title, about: t.p.about, lufs: +t.q.lufs.toFixed(1), peak: +db(t.q.peak).toFixed(1), recorded: t.recorded, ...(silent ? { silent: true } : {}) }; console.log(n, t.recorded.length ? `recorded sound: ${t.recorded.join(', ')}` : 'no recorded sound', silent ? 'NEARLY SILENT' : ''); });
writeFileSync(`${out}/key.json`, JSON.stringify(key, null, 1) + '\n');
writeFileSync(`${out}/listen.md`, `# ${takes.length} takes of ${secs} seconds\n\nAll at ${to.toFixed(1)} LUFS. Which is which is in key.json: open it afterwards.\n\n| Take | Keep it? | What is it? | What is wrong with it? |\n|---|---|---|---|\n${Object.keys(key).sort().map(n => `| ${n} |  |  |  |`).join('\n')}\n`);
console.log(`${takes.length} takes at ${to.toFixed(1)} LUFS in ${out}`); process.exit(0);
