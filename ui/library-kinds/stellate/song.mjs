// Songs and scores, written as data or built a track at a time. Show each pattern once. MIT
import { script } from './spl.mjs';
import { args, count, join, json, list, sheet, table, word } from './common.mjs';

const keys = 'C C# D Eb E F F# G Ab A Bb B'.split(' ');
const pads = ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN HAT', 'TOM', 'RIM', 'BELL'];

/** The pitch and pad spelling of os/doc/song-spl.js. @param {any} value @param {boolean} drums */
function pitch(value, drums) {
  if (Number.isInteger(value)) return value;
  if (typeof value !== 'string') return -1;
  if (drums) return pads.indexOf(value.trim().toUpperCase());
  const m = /^([a-gA-G])([#sb]?)(-?\d+)$/.exec(value.trim());
  if (!m) return -1;
  const offset = m[2] === 'b' ? -1 : m[2] ? 1 : 0;
  return keys.indexOf(m[1].toUpperCase()) + offset + 12 * (1 + Number(m[3]));
}

/** @param {any} row @param {boolean} drums @param {number} start */
function note(row, drums, start) {
  if (row?.call === 'n' || row?.call === 'slide') row = args(row);
  const [at, key, duration] = Array.isArray(row) ? row : [row?.s, row?.n, row?.l];
  const n = pitch(key, drums);
  const length = duration === undefined || (duration && typeof duration === 'object'
    && !duration.says && !duration.call) ? 1 : duration;
  if (Number.isFinite(at) && at >= 0 && n >= 0 && n <= 127 && Number.isFinite(length) && length > 0
    && Number.isFinite(start + at + length)) return [start + at, n, length];
}

/** @param {any} track */
function roll(track) {
  const notes = [];
  let start = 0;
  const drums = track.mode === 3 || word(track.mode).toUpperCase() === 'DRUMS';
  for (const p of list(track.patterns)) {
    let rows = list(p?.notes);
    if (p?.notes?.call === 'drum_grid') {
      const [lines, feel, offset] = args(p.notes);
      if (Number.isInteger(offset) && !feel?.steps) rows = beat(lines, 0, feel, offset);
    }
    for (const row of rows) {
      const point = note(row, drums, start);
      if (point) notes.push(point);
    }
    if (p?.call || p?.says) break;
    const length = p?.len ?? 16;
    if (!Number.isFinite(length) || length <= 0) break;
    start += length;
  }
  return notes;
}

/** @param {any} data */
function keyOf(data) {
  const root = Number.isInteger(data.key) ? keys[data.key] : word(data.key);
  return join([root, data.scale], ' ');
}

/** Repertoire bars count sixteenths from zero on each staff (tools/genres.js). @param {any} study */
function repertoire(study) {
  const m = /^(\d+)([48])$/.exec(word(study.meter));
  if (!m || !Array.isArray(study.bars)) return null;
  const length = Number(m[1]) * 16 / Number(m[2]);
  const scale = study.mode === 'ION' ? 'major' : study.mode === 'AEO' ? 'minor' : study.mode;
  const staves = new Map();
  for (const [i, rows] of study.bars.entries()) {
    for (const row of list(rows)) {
      const staff = row?.[3];
      const point = note(row, false, i * length);
      if (!point || !Number.isInteger(staff) || staff < 0 || staff > 127) continue;
      if (!staves.has(staff)) staves.set(staff, []);
      staves.get(staff).push(point);
    }
  }
  const sections = list(study.order).map(k => [k, typeof k === 'string' && study.sections?.[k]]);
  return sheet(study.title || study.name, study.listen, [
    ['By', study.author], ['Tempo', count(study.bpm, 'bpm')], ['Key', keyOf({key: study.key, scale})],
    ['Meter', m[1] + '/' + m[2]], ['Sound', study.instrument], ['Edition', study.edition]
  ], [
    table('Sections', ['Part', 'Bars'], sections, [1]),
    ...Array.from(staves.keys()).sort((a, b) => a - b).map(k =>
      ({ name: 'Staff ' + (k + 1), notes: staves.get(k) })),
    word(study.question) && word(study.answer)
      ? {name: word(study.question), text: word(study.answer)} : null
  ]);
}

/** Collect only the named fields the song writer splits out across the file.
 * @param {Record<string, any>} lets */
function written(lets) {
  const data = { name: 'UNTITLED', bpm: 120, key: 0, scale: 'MINOR', ...lets.data };
  data.sections = lets['data.sections'] ?? data.sections;
  data.scenes = lets['data.scenes'] ?? data.scenes;
  let budget = 64000;
  data.tracks = list(lets['data.tracks'] ?? data.tracks).map(ref => {
    const id = ref?.says;
    if (typeof id !== 'string') return ref;
    const track = lets[id];
    if (!track || budget <= 0) return null;
    const patterns = list(lets[id + '.patterns'] ?? track.patterns);
    const kit = lets[id + '.kit'] ?? track.kit;
    budget -= patterns.length + list(kit).length + list(track.inserts).length + 1;
    for (const p of patterns) budget -= list(p?.notes).length;
    return {...track, patterns, kit, patch: lets[id + '.patch'] ?? track.patch};
  });
  return data;
}

/** The fixed pad rows of beat and kit in libraries/songs.spl. @param {any} lines @param {number} bar */
function beat(lines, bar, feel = /** @type {any} */ ({x: 1, X: 1}), offset = 0) {
  /** @type {number[][]} */
  const notes = [];
  if (!Number.isInteger(bar)) return notes;
  for (const [pad, key] of [...'KSCHOTRB'].entries()) {
    const line = typeof lines?.[key] === 'string' ? lines[key].replaceAll('|', '') : '';
    for (let i = 0; i < line.length; ++i) {
      if (feel && Object.hasOwn(feel, line[i])) notes.push([offset + bar * 16 + i, pad]);
    }
  }
  return notes;
}

/** A single line of pitches and rests. As in os/music/phrase.js, weights divide one bar.
 * @param {string} text */
function phrase(text) {
  const notes = [];
  for (const [bar, line] of text.split('|').entries()) {
    const items = [];
    let total = 0;
    for (const token of line.trim().split(/\s+/)) {
      const match = /^([a-gA-G][#b]?-?\d|[.~])(?:@(\d{1,3}))?$/.exec(token);
      if (!match) return [];
      const weight = Number(match[2] || 1);
      if (!weight) return [];
      items.push({key: match[1], weight});
      total += weight;
    }
    let at = 0;
    for (const item of items) {
      const start = Math.round(16 * at / total);
      at += item.weight;
      const length = Math.max(1, Math.round(16 * at / total) - start);
      if (start < 16) notes.push([bar * 16 + start, item.key, length]);
    }
  }
  return notes;
}

/** @param {import('./spl.mjs').Script} source */
function built(source) {
  const tracks = new Map();
  const sections = new Map();
  const fx = [];
  /** @type {Record<string,any>} */
  const data = {};
  let current;
  /** @type {any} */
  let pattern;
  // A table of players feeding track.rename and preset.load in the same loop.
  const loop = source.commands.find(c => c.word === 'for' && c.args[2] === 'voices');
  const variable = word(loop?.args[0]);
  const loads = source.commands.some(c => c.deep && c.word === 'preset.load' &&
    c.sets.for === 'patch' && c.sets.track?.says === variable + '[0]' && c.sets.name?.says === variable + '[1]');
  const renames = source.commands.some(c => c.deep && c.word === 'track.rename' &&
    c.sets.track?.says === variable + '[0]' && c.sets.value?.says === variable + '[2]');
  if (variable && loads && renames) {
    for (const row of list(source.lets.voices).filter(Array.isArray)) {
      const [index, sound, name] = row;
      if (Number.isInteger(index)) tracks.set(index, {name, sound, patterns: [], inserts: []});
    }
  }
  const wheels = [];
  // Reusing the same list many times must not expand a short script without bound.
  let budget = 64000;
  const rowsOf = (/** @type {any} */ key) => {
    const rows = list(source.lets[key]);
    const take = Math.min(rows.length, budget);
    budget -= take;
    return rows.slice(0, take);
  };
  for (const c of source.commands) {
    if (c.deep) continue;
    const { word: id, sets: s, args: a } = c;
    const field = ['song.name','song.bpm','song.key','song.scale','band.seed','band.lyric'];
    if (field.includes(id) && !a.length) {
      data[id.split('.')[1]] = s.value;
    }
    if (id === 'band.newSong') data.genre = s.genre;
    if (id === 'part') sections.set(a[0], {name: a[1], bars: a[2]});
    if (id === 'wheel') wheels.push([a[0], a[2], a[1], a[3]]);
    if (id === 'again') sections.set(a[0], {name: sections.get(a[1])?.name, bars: a[2]});
    if (id === 'track.select') {
      current = tracks.get(s.t);
      pattern = null;
    }
    if (id === 'phrase.put' && typeof s.text === 'string' && !s.style) {
      const target = tracks.get(s.t);
      const notes = phrase(s.text);
      if (target && notes.length) target.patterns.push({notes, len: s.text.split('|').length * 16});
    }
    if (id === 'preset.load') {
      if (s.for === 'fx') fx.push({type: s.name, slot: s.slot});
      const target = s.t === undefined ? current : tracks.get(s.t);
      if (target && ['patch', 'kit'].includes(s.for)) target.sound = s.name;
      if (target && s.for === 'insert') target.inserts.push({type: s.name});
    }
    const machine = a[0]?.call === 'machine';
    const values = machine ? args(a[0]) : a;
    if (['setup','voice','drums','singer','one','cabinet'].includes(id) || machine || id === 'track.rename') {
      const index = id === 'track.rename' ? s.t : values[0];
      if (!Number.isInteger(index)) continue;
      const at = typeof values[1] === 'string' ? 1 : 2;
      const name = id === 'track.rename' ? s.value : values[at];
      const sound = id === 'cabinet' ? 'Rack' : id === 'singer' ? 'Lead singer, sung' : machine ? id :
        ['drums','voice','one'].includes(id) ? values[at + 1] : '';
      current = {name, sound, patterns: [], inserts: []};
      tracks.set(index, current);
      pattern = null;
    }
    if (!current) continue;
    if (id === 'pattern.new') pattern = null;
    if (['pattern.name','pattern.len','note.add'].includes(id)) {
      if (!pattern) {
        pattern = {notes: []};
        current.patterns.push(pattern);
      }
      if (id === 'pattern.name') pattern.name = s.value;
      if (id === 'pattern.len') pattern.len = s.value;
      if (id === 'note.add') {
        const ref = s.notes?.says;
        const notes = typeof ref === 'string' ? rowsOf(ref) : s.notes;
        for (const row of list(notes)) pattern.notes.push(row);
      }
    }
    if (id === 'beat') current.patterns.push({name: a[0], len: 16, notes: beat(a[1], 0)});
    if (id === 'bars') current.patterns.push({name: a[0]});
    if (id === 'pattern') {
      let notes = a[2];
      if (typeof notes?.says === 'string') {
        notes = rowsOf(notes.says);
      }
      if (notes?.call === 'kit') notes = beat(args(notes)[1], args(notes)[0]);
      if (notes?.call === 'line') notes = args(notes)[0];
      current.patterns.push({name: a[0], len: a[1], notes});
      pattern = null;
    }
  }
  if (source.uses.includes('euclid')) {
    for (const [id, ring] of Object.entries(source.lets.rings || {})) {
      if (Array.isArray(ring)) wheels.push([id, ring[1], ring[0], ring[2]]);
    }
  }
  return { ...data, wheels, tracks: [...tracks.values()], sections: [...sections.values()], fx };
}

/** @param {any} track */
function sound(track) {
  if (track.mode === 'AUDIO' || track.mode === 4) {
    const clips = list(track.clips).map(c => c?.recording || c?.name);
    return join([...new Set(clips)]) || 'Audio';
  }
  if (word(track.sound)) return track.sound;
  if (list(track.kit).length) return join(track.kit.map((/** @type {any} */ pad) => pad?.name));
  const ops = list(track.patch?.ops).filter(op => op?.type && op.type !== 'OFF');
  return track.patch?.name || join(ops.map(op => op.sample || op.table || op.type), ' + ');
}

/** @param {import('./common.mjs').File} file */
export function read({text, name, path}) {
  const source = name.endsWith('.spl') ? script(text) : null;
  if (source?.lets.study) return repertoire(source.lets.study);
  const writtenSong = source?.lets.data;
  const data = !source ? json(text) : writtenSong ? written(source.lets) : built(source);
  if (!word(data?.name) || !(list(data.tracks).some(t => t && typeof t === 'object') ||
    word(data.genre))) return null;
  const scenes = new Map(list(data.scenes).map(s => [s?.id, s?.name]));
  const sections = list(data.sections).map(s =>
    [s?.name || scenes.get(s?.scene) || s?.scene, s?.bars, s?.repeat]);
  const effects = list(data.fx).map((f, i) => {
    const slot = Number.isInteger(f?.slot) ? f.slot : i;
    return ['Send ' + ('ABC'[slot] || ''), f?.type];
  });
  const tracks = list(data.tracks);
  /** @type {{name:string, notes:number[][]}[]} */
  const rolls = [];
  const players = tracks.map((t, i) => {
    if (!t || typeof t !== 'object') return [];
    const label = word(t.name) || 'Track ' + (i + 1);
    for (const f of list(t.inserts)) {
      if (f?.on !== 0) effects.push([label, f?.type]);
    }
    const notes = roll(t);
    if (notes.length) rolls.push({name: label + ' patterns', notes});
    const to = t.playsInto;
    const target = Number.isInteger(to) ? tracks[to]?.name : to;
    return [label, target ? 'Via ' + word(target) : sound(t), list(t.patterns).length || ''];
  });
  const meter = data.meter;
  const score = path.includes('/scores/');
  const lines = source?.notes || [];
  const end = lines.findIndex(t => t.startsWith('Change anything'));
  const start = score ? lines.findIndex(t => t.includes(' BPM,')) + 1 : 0;
  const about = end > start ? join(lines.slice(start, end), ' ') : '';
  return sheet(score && source?.title || data.name, about, [
    ['Tempo', count(data.bpm, 'bpm')], ['Key', keyOf(data)],
    ['Meter', meter?.den ? join([meter.num, meter.den], '/') : meter],
    ['By', score && lines[0]], ['Genre', data.genre], ['Seed', data.seed], ['Lyric', data.lyric]
  ], [
    table('Tracks', ['Part', 'Sound', 'Patterns'], players, [2]),
    table('Sections', ['Scene', 'Bars', 'Times'], sections, [1, 2]),
    table('Rhythms', ['Part', 'Hits', 'Steps', 'Turn'], list(data.wheels).filter(Array.isArray), [1, 2, 3]),
    ...rolls,
    table('Effects', ['On', 'Effect'], effects.filter(([, type]) => word(type) && type !== 'OFF'))
  ]);
}
