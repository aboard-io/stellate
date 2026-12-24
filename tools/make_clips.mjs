// The clip library's films (spec 43.16): a shot of each film in tools/clips.json, cut from archive.org's Prelinger
// Archives: ui/clips/<id>.mp4, with its sound, and its poster, <id>.jpg. ui/clips/index.json lists them with where each
// came from (the item, its page, the second it starts at), its title, year and licence, and a note on what it is.
// Each is cut from the item's own 640 x 480 file, at the film's own speed. ffmpeg reads only the part it needs, over HTTP.
//   node tools/make_clips.mjs [id ...]          (all of them, or the ones named)
//   FILMS=folder node tools/make_clips.mjs      (from <folder>/<id>.mkv where there is one: the same parts, kept)
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cards, encode, isOwn, writeCards } from './clip-encode.mjs';

/** @type {any[]} */
const list = JSON.parse(readFileSync(new URL('./clips.json', import.meta.url), 'utf8'));
const want = process.argv.slice(2);
const kept = process.env.FILMS || '';
const was = cards();

/** where a film is read from: its page's file, or the part of it kept here @param {any} c */
function source(c) {
  const near = kept && join(kept, c.id + '.mkv');
  if (near && existsSync(near)) return ['-i', near, '-t', String(c.secs)];
  return ['-ss', String(c.at), '-i', `https://archive.org/download/${c.item}/${c.file}`, '-t', String(c.secs)];
}

const films = list.map(c => {
  const old = was.find(x => x.id === c.id);
  let facts = old;
  if (!old || !old.secs || !want.length || want.includes(c.id)) {
    // (old prints are full of grain, which costs more than the picture does: a little of it is taken off)
    facts = encode(c.id, source(c), { filter: c.crop + ',setsar=1,hqdn3d=3:2:5:4', crf: 29, sound: true, poster: c.poster || 0.6 });
  }
  const { file, poster, bytes, w, h, fps, frames, secs, sound } = facts;
  return { id: c.id, name: c.name, file, poster, bytes, w, h, fps, frames, secs, sound, title: c.title, year: c.year,
    licence: c.licence, item: c.item, url: 'https://archive.org/details/' + c.item,
    source: 'Prelinger Archives, archive.org', at: c.at, note: c.note };
});
writeCards(was.filter(isOwn), films);
