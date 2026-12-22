#!/usr/bin/env node
// A fingerprint of every genre's songs, to show that a change to how the genres are kept changes none of them.
//   node tools/genre_fingerprint.mjs --write FILE     each genre's songs at three seeds, hashed
//   node tools/genre_fingerprint.mjs --check FILE     the same again, and which genres differ
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { band } from './genre_songs.mjs';

const [mode, file] = process.argv.slice(2), B = band(), out = {};
if (!['--write', '--check'].includes(mode) || !file) { console.error('--write FILE or --check FILE'); process.exit(2); }
for (const { name } of B.genres()) out[name] = [1, 7, 88].map(seed => createHash('sha1').update(JSON.stringify(B.build(null, { genre: name, seed }))).digest('hex').slice(0, 12)).join(' ');
if (mode === '--write') { writeFileSync(file, JSON.stringify(out, null, 0).replace(/","/g, '",\n"') + '\n'); console.log(Object.keys(out).length + ' genres written'); process.exit(0); }
const had = JSON.parse(readFileSync(file, 'utf8')), names = [...new Set([...Object.keys(had), ...Object.keys(out)])], moved = names.filter(n => had[n] !== out[n]);
console.log(moved.length ? moved.length + ' of ' + names.length + ' genres differ: ' + moved.slice(0, 40).join(', ') : 'all ' + names.length + ' genres make the same songs');
process.exit(moved.length ? 1 : 0);
