// Study notes read in place. Only averaged measurements enter the picker.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import notes from '../../ui/fit-notes.js';
import features from '../../ui/fit-guess.js';

const O = 'ordinario', V = '-vcsl';
/** @type {ReadonlyArray<readonly [string, string, string, RegExp?]>} */
export const LEARN = [
  ['Grand piano', 'salamander', 'keys/grand-salamander/Samples', /v(4|8|12|16)\.flac$/i], ['Grand piano', 'kawai', 'keys/grand-vcsl-kawai/Sustains'], ['Grand piano', 'iowa', 'piano-iowa'],
  ['Electric grand', 'cp80', 'epianos/gregsullivan/CP80/Samples'],
  ['Upright piano', 'freepats', 'keys/upright-freepats-kw'], ['Upright piano', 'knight', 'keys/upright-vcsl-knight/Sustains'], ['Upright piano', 'yamaha', 'keys/upright-vcsl-yamaha/Sustains'],
  ['Upright piano', 'vsco2', 'keys/upright-vsco2-nr1'], ['Upright piano', 'player', 'keys/upright-vsco2-player'],
  ['Tine piano', 'jrhodes', 'epianos/rhodes-jrhodes3d'], ['Reed piano', 'ep200', 'epianos/gregsullivan/Wurlitzer EP200/Samples'], ['Pluck-reed piano', 'pianet', 'epianos/gregsullivan/Pianet T/Samples', /_(FF|P)\./],
  ['Harpsichord', 'english', 'keys/harpsichord-vcsl-english/Sustains'], ['Harpsichord', 'flemish', 'keys/harpsichord-vcsl-flemish/Sustains'], ['Harpsichord', 'french', 'keys/harpsichord-vcsl-french/Sustains'],
  ['Harpsichord', 'italian', 'keys/harpsichord-vcsl-italian/Sustains'], ['Harpsichord', 'unknown', 'keys/harpsichord-vcsl-unk/Sustains'],
  ['Pipe organ', 'vcsl', 'organs/pipeorgan-vcsl'], ['Pipe organ', 'renaissance', 'organs/renaissance-organ-vcsl'], ['Accordion', 'tinysol', 'organs/accordion-tinysol'], ['Accordion', 'freepats', 'organs/accordion-freepats-hn', /HN [A-G]#?\d\.flac$/],
  ['Harmonica', 'special-c', 'organs/harmonica-hohner-special20-c-vcsl/Sustains'], ['Harmonica', 'special-f', 'organs/harmonica-hohner-special20-f-vcsl/Sustains'], ['Harmonica', 'super64', 'organs/harmonica-hohner-super64-vcsl/Sustains'],
  ['Harmonium', 'euterpea', 'organs/harmonium-euterpea'],
  ['Nylon guitar', 'iowa', 'guitars/classical-iowa/dynamics'], ['Nylon guitar', 'freepats', 'guitars/classical-freepats'], ['Steel guitar', 'martin', 'guitars/steel-discordgm-martin'],
  ['Electric guitar', 'egfxset', 'guitars/electric-egfxset-clean'], ['Electric guitar', 'freepats', 'guitars/electric-freepats-fsbs-direct'], ['Electric guitar', 'emily', 'guitars/electric-karoryfer-emily/notes'],
  ['Electric guitar', 'black-green', 'guitars/electric-karoryfer-black-green/Samples', /\/ord\//], ['Electric guitar', 'shiny', 'guitars/archtop-karoryfer-shiny/Samples/electric', /_vl/],
  ['Ukulele', 'freepats', 'guitars/ukulele-freepats', /flac$/i], ['Banjo', 'ganjo', 'guitars/ganjo/Common'], ['Sitar', 'discordgm', 'guitars/sitar-discordgm', /Str\d/], ['Koto', 'dantranh', 'guitars/dantranh-vcsl', /Normal|Vibrato/],
  ['Harp', 'concert', 'guitars/harp-vcsl-concert'], ['Harp', 'folk', 'guitars/harp-vcsl-folk', /Normal/],
  ['Upright bass', 'dsmolken', 'guitars/upright-dsmolken/pizz', /pizz_[a-g]/], ['Upright bass', 'meatbass', 'guitars/upright-karoryfer-meatbass/Samples/pizz'], ['Upright bass', 'iowa', 'strings/doublebass-iowa', /pizz/i], ['Upright bass', 'vsco2', 'strings/doublebass-vsco2/Pizz'],
  ['Finger bass', 'freepats', 'guitars/bass-freepats-yr-finger'], ['Finger bass', 'darkblack', 'guitars/bass-karoryfer-darkblack/Samples/darkblack/reg'], ['Picked bass', 'freepats', 'guitars/bass-freepats-yr-picked'],
  ['Violin', 'iowa', 'strings/violin-iowa', /arco/i], ['Violin', 'tinysol', 'strings/tinysol/Strings/Violin/' + O], ['Viola', 'iowa', 'strings/viola-iowa', /arco/i], ['Viola', 'tinysol', 'strings/tinysol/Strings/Viola/' + O],
  ['Cello', 'iowa', 'strings/cello-iowa', /arco/i], ['Cello', 'tinysol', 'strings/tinysol/Strings/Violoncello/' + O], ['Cello', 'bigcat', 'strings/cello-karoryfer-bigcat/Samples/sus'],
  ['Double bass', 'iowa', 'strings/doublebass-iowa', /arco/i], ['Double bass', 'tinysol', 'strings/tinysol/Strings/Contrabass/' + O], ['Double bass', 'vsco2', 'strings/doublebass-vsco2', /Sus/], ['Double bass', 'meatbass', 'strings/doublebass-karoryfer-meatbass/Samples/arco'],
  ['Trumpet', 'iowa', 'winds-iowa', /Trumpet/], ['Trombone', 'iowa', 'winds-iowa', /Trombone/], ['French horn', 'iowa', 'winds-iowa', /\/Horn/], ['Tuba', 'iowa', 'winds-iowa', /Tuba/],
  ['Flute', 'iowa', 'flutes-reeds/flute-iowa'], ['Flute', 'iowa', 'flutes-reeds/altoflute-iowa'], ['Flute', 'iowa', 'flutes-reeds/bassflute-iowa'], ['Piccolo', 'vsco2', 'flutes-reeds/piccolo-vsco2'],
  ['Recorder', 'alto', `flutes-reeds/baroque-alto-recorder${V}`], ['Recorder', 'bass', `flutes-reeds/baroque-bass-recorder${V}`], ['Recorder', 'soprano', `flutes-reeds/baroque-soprano-recorder${V}`], ['Recorder', 'tenor', `flutes-reeds/baroque-tenor-recorder${V}`],
  ['Ocarina', 'small', 'flutes-reeds/ocarina-small-vcsl'], ['Ocarina', 'typical', 'flutes-reeds/ocarina-typical-vcsl/Sustains'],
  ['Clarinet', 'iowa', 'flutes-reeds/clarinet-bb-iowa'], ['Clarinet', 'iowa', 'flutes-reeds/clarinet-eb-iowa'], ['Bass clarinet', 'iowa', 'flutes-reeds/clarinet-bass-iowa'], ['Oboe', 'iowa', 'flutes-reeds/oboe-iowa'], ['Bassoon', 'iowa', 'flutes-reeds/bassoon-iowa'],
  ['Soprano sax', 'iowa', 'winds-iowa', /SopSax/], ['Alto sax', 'iowa', 'winds-iowa', /AltoSax/], ['Tenor sax', 'vcsl', 'flutes-reeds/tenorsax-vcsl'], ['Tenor sax', 'mtg', 'flutes-reeds/saxes-mtg', /ten_/], ['Baritone sax', 'mtg', 'flutes-reeds/saxes-mtg', /bar_/],
  ['Marimba', 'iowa', 'mallets/marimba-iowa'], ['Marimba', 'vcsl', 'mallets/marimba-vcsl'], ['Vibraphone', 'iowa', 'mallets/vibraphone-iowa', /^(?!.*bow)/i], ['Vibraphone', 'vcsl', 'mallets/vibraphone-vcsl', /Mallets/],
  ['Xylophone', 'iowa', 'mallets/xylophone-iowa'], ['Xylophone', 'vcsl', 'mallets/xylophone-vcsl'], ['Glockenspiel', 'iowa', 'mallets/bells-iowa'], ['Glockenspiel', 'vcsl', 'mallets/glockenspiel-vcsl'], ['Steel pan', 'jlearman', 'drums/steelpan-jlearman'],
  ['Crotales', 'iowa', 'mallets/crotales-iowa', /^(?!.*bow)/i], ['Tubular bells', 'one', 'mallets/tubular-bells-1-vcsl'], ['Tubular bells', 'two', 'mallets/tubular-bells-2-vcsl'], ['Celesta', 'bickford', 'mallets/celesta-bickford'],
  ['Kalimba', 'freepats', 'drums/kalimba-freepats'], ['Kalimba', 'kenya', 'drums/vcsl/kalimba-kenya'], ['Kalimba', 'tanzania', 'drums/vcsl/kalimba-tanzania']
];

const root = process.env.STELLATE_REF || new URL('../../../stellate-ref/', import.meta.url).pathname;
/** @type {{ performanceProfiles: string[]; factoryVariants: Record<string, {pos:number, posZ:number, damp:number, cons:number}[]>; sources: ReadonlyArray<{ id: string; file?: string; sha256?: string }>; profiles: ReadonlyArray<{ name: string; path: string; source: string; index: number | null }> }} */
export const manifest = JSON.parse(readFileSync(new URL('./guess-sources.json', import.meta.url), 'utf8'));

// Check the actual local editions before measuring. Some older copies
// of the same instruments have different redistribution terms.
/** @param {string} [dir] */
export function verifyStudy(dir = root) {
  for (const { file, sha256 } of manifest.sources) {
    if (file && createHash('sha256').update(readFileSync(join(dir, file))).digest('hex') !== sha256)
      throw Error('Review changed study license in ' + file);
  }
  for (const [i, [name,, path]] of LEARN.entries()) {
    const p = manifest.profiles[i];
    if (p?.name !== name || p.path !== path || !manifest.sources.some(s => s.id === p.source))
      throw Error('Missing study provenance for ' + path);
  }
}
/** @param {string} dir @returns {string[]} */
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const path = join(dir, e.name);
    return e.isDirectory() ? walk(path) : [path];
  });
}
/** @param {readonly [string, string, string, RegExp?]} spec */
export function measure([name, library, folder, which]) {
  const files = walk(join(root, folder)).filter(f => /\.(wav|aiff?|flac)$/i.test(f) && (!which || which.test(f)) && statSync(f).size > 0).sort();
  const count = Math.min(files.length, 24);
  /** @type {number[][]} */
  const rows = [];
  for (let i = 0; i < count; i++) {
    const f = files[Math.floor((i + .5) * files.length / count)];
    if (!f) continue;
    const b = execFileSync('ffmpeg', ['-v', 'error', '-threads', '1', '-i', f, '-t', '5', '-ac', '1', '-ar', '48000', '-f', 'f32le', '-']);
    const x = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
    const note = notes.find(x, 48000).find(n => !n.why);
    const row = note && features.hear(x, 48000, note);
    if (row) rows.push([...row]);
  }
  if (!count) throw Error('Missing ' + name + ' from ' + library);
  return rows;
}
