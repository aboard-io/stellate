// Native playback needs the same expanded rack graphs the bridge sends to the engine.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import headless from './headless.js';

const source = process.env.S88_SONGS_DIR || fileURLToPath(new URL('../ui/songs/', import.meta.url));
const songs = mkdtempSync('s88test-songs-');
try {
  await headless.boot().ready;
  for (const name of readdirSync(source).filter(f => f.endsWith('.json'))) {
    const text = readFileSync(join(source, name), 'utf8');
    const song = JSON.parse(text);
    const expanded = song.micro?.length && song.tracks ? JSON.stringify(window.S88Hosts.expand(song)) : text;
    writeFileSync(join(songs, name), expanded);
  }
  execFileSync(process.argv[2], ['noscenes'], { stdio: 'inherit', env: { ...process.env, S88_SONGS_DIR: songs } });
} finally {
  rmSync(songs, { recursive: true });
}
