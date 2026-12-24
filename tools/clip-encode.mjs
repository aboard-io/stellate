// How the library's clips are coded (tools/make_clips.mjs, tools/make_factory_clips.mjs): one kind of file for all of them.
// H.264 in MP4 is what Safari, Chrome, Firefox and the apps' web views all play, by WebCodecs and in a <video>. A key
// frame every eight, and no frame that leans on a later one, so any frame is at most eight small ones away: that is what
// a scrub, a reverse and a cut on the beat need. Each has a poster, its first good frame, to stand for it in a list.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** where they go */
export const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'ui', 'clips');
mkdirSync(OUT, { recursive: true });

const QUIET = ['-nostdin', '-loglevel', 'error', '-y'];
const COLOUR = ['-colorspace', 'smpte170m', '-color_primaries', 'smpte170m', '-color_trc', 'smpte170m'];
const PICTURE = [
  '-c:v',
  'libx264',
  '-preset',
  'veryslow',
  '-pix_fmt',
  'yuv420p',
  '-bf',
  '0',
  '-g',
  '8',
  '-keyint_min',
  '8',
  '-sc_threshold',
  '0',
  ...COLOUR,
];

/** ffmpeg, saying only what went wrong @param {string[]} args @param {Uint8Array} [input] */
export const ffmpeg = (args, input) =>
  execFileSync('ffmpeg', [...QUIET, ...args], { input, maxBuffer: 1 << 28 });

/** what the file says of itself @param {string} file */
export function measure(file) {
  const said = execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-count_packets',
      '-show_entries',
      'stream=codec_type,width,height,avg_frame_rate,nb_read_packets',
      '-of',
      'json',
      file,
    ],
    { encoding: 'utf8' }
  );
  const streams = JSON.parse(said).streams;
  const v = streams.find((/** @type {any} */ s) => s.codec_type === 'video');
  const [n, d] = v.avg_frame_rate.split('/').map(Number);
  const frames = Number(v.nb_read_packets);
  const fps = Math.round((n / d) * 1000) / 1000;
  const sound = streams.some((/** @type {any} */ s) => s.codec_type === 'audio');
  return {
    w: v.width,
    h: v.height,
    fps,
    frames,
    secs: Math.round((frames / (n / d)) * 1000) / 1000,
    sound,
  };
}

/** a clip and its poster, from what ffmpeg is given to read. Its facts, for the list
 * @param {string} id @param {string[]} from @param {{ filter: string, crf: number, sound?: boolean, poster?: number }} o
 * @param {Uint8Array} [input] */
export function encode(id, from, o, input) {
  const file = join(OUT, id + '.mp4');
  const poster = join(OUT, id + '.jpg');
  const sound = o.sound ? ['-c:a', 'aac', '-ac', '1', '-b:a', '48k'] : ['-an'];
  ffmpeg(
    [
      ...from,
      '-vf',
      o.filter,
      ...PICTURE,
      '-crf',
      String(o.crf),
      ...sound,
      '-map_metadata',
      '-1',
      '-movflags',
      '+faststart',
      file,
    ],
    input
  );
  ffmpeg([
    '-ss',
    String(o.poster || 0),
    '-i',
    file,
    '-frames:v',
    '1',
    '-vf',
    'scale=192:-2',
    '-q:v',
    '6',
    poster,
  ]);
  const size = statSync(file).size;
  console.log(id.padEnd(12), Math.round(size / 1024) + ' KB');
  return { file: id + '.mp4', poster: id + '.jpg', bytes: size, ...measure(file) };
}

const INDEX = join(OUT, 'index.json');
/** the list as it is @returns {any[]} */
export function cards() {
  try {
    return JSON.parse(readFileSync(INDEX, 'utf8'));
  } catch {
    return [];
  }
}
/** the list, the machine's own first @param {any[]} own @param {any[]} films */
export const writeCards = (own, films) =>
  writeFileSync(INDEX, JSON.stringify([...own, ...films], null, 1) + '\n');
/** whether a card is one of the machine's own @param {any} c */
export const isOwn = c => c.source === 'STELLATE 88';
