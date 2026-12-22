// The VSE-88's clip library (spec 43.16): a loop of each film in tools/clips.json, cut from archive.org's Prelinger
// Archives. Each is 64 frames at 12 a second (5.3 s), 160 x 100 (the chip doubles it to 320 x 200), as one PNG of 255
// colours with the frames in an 8 x 8 grid: ui/clips/<id>.png. ui/clips/index.json lists them with where each came
// from (the item, its catalogue number on the screen; its page, kept, not shown: 1988 had no URLs; the second it starts at), its title, year and licence, and a note on what it is.
// ffmpeg reads only the part of each film it needs, over HTTP.
//   node tools/make_clips.mjs [id ...]          (all of them, or the ones named)
import { readFileSync, writeFileSync, mkdirSync, statSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'ui', 'clips');
mkdirSync(out, { recursive: true });
const list = JSON.parse(readFileSync(join(root, 'tools', 'clips.json'), 'utf8'));
const want = process.argv.slice(2), FRAMES = 64, FPS = 12;
for (const c of list) {
  if (want.length && !want.includes(c.id)) continue;
  const url = 'https://archive.org/download/' + c.item + '/' + c.file;
  execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-ss', String(c.at), '-i', url, '-t', String(FRAMES / FPS + 0.2),
    '-vf', `fps=${FPS},${c.crop ? 'crop=' + c.crop + ',' : ''}scale=160:100:force_original_aspect_ratio=increase,crop=160:100,hqdn3d=3:3:4:4,tile=8x8,split[a][b];[a]palettegen=max_colors=255:stats_mode=full[p];[b][p]paletteuse=dither=none`,
    '-frames:v', '1', join(out, c.id + '.png')]);
  console.log(c.id, Math.round(statSync(join(out, c.id + '.png')).size / 1024) + ' KB');
}
const index = list.map(c => ({ id: c.id, name: c.name, frames: FRAMES, fps: FPS, file: c.id + '.png', title: c.title, year: c.year, licence: c.licence,
  item: c.item, url: 'https://archive.org/details/' + c.item, source: 'Prelinger Archives, archive.org', at: c.at, note: c.note }));
// (the machine's own clips, tools/make_factory_clips.mjs, kept at the head)
const own = existsSync(join(out, 'index.json')) ? JSON.parse(readFileSync(join(out, 'index.json'), 'utf8')).filter(c => c.source === 'STELLATE 88') : [];
writeFileSync(join(out, 'index.json'), JSON.stringify(own.concat(index), null, 1) + '\n');
