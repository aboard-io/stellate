// Studios, from a drum grid or a lesson room to a tape study or its wired tools. MIT
import { script } from './spl.mjs';
import { args, command, count, join, list, names, range, sheet, table, title, word } from './common.mjs';
import { dsp } from './graph.mjs';

const promptAt = new Map([
  ['step', 2], ['mixstep', 4], ['djstep', 4], ['tapestep', 4], ['tapelisten', 4], ['tapehear', 4],
  ['cubestep', 3], ['earstep', 1], ['chordstep', 1], ['formstep', 1], ['tunestep', 1], ['tunehear', 1],
  ['sdk_step', 1]
]);

/** @param {any} item */
function task(item) {
  if (['onpart', 'onview'].includes(item?.call)) item = args(item)[1];
  const a = args(item);
  if (item?.call === 'phasestep') return [a[1], a[2]];
  if (item?.call === 'writestep') return [a[2], a[3]];
  const at = promptAt.get(item?.call);
  return at ? [a[0], a[at]] : [item?.goal, item?.ask];
}

/** @param {any} layout */
function desk(layout) {
  const panels = new Set();
  const pads = new Set();
  const tools = new Set();
  const padAt = new Map([['pad_rect', 4], ['pad_circle', 3], ['pad_tri', 6], ['pad_toggle', 4]]);
  const toolAt = new Map([['track_knob', 2], ['song_knob', 1], ['action_btn', 1], ['action_btn_args', 2]]);
  /** @param {any} node */
  function walk(node) {
    if (Array.isArray(node)) return node.forEach(walk);
    const a = args(node);
    const id = node?.call;
    if (['panel', 'panel_col', 'tab', 'canvas_view'].includes(id)) panels.add(a[0]);
    const pad = padAt.get(id);
    const tool = toolAt.get(id);
    if (pad) pads.add(a[pad]);
    if (tool) tools.add(a[tool]);
    if (['note_editor','chord_editor','mixer_strip','xy_pad','play_keys','rack_view'].includes(id)) {
      tools.add(title(id));
    }
    a.forEach(walk);
  }
  walk(layout);
  return [names('Panels', [...panels]), names('Pads', [...pads]), names('Tools', [...tools])];
}

/** @param {import('./spl.mjs').Script} source */
function study(source) {
  const parts = new Map();
  const tools = [];
  const scores = [];
  let track;
  for (const {word: id, sets, args: a} of source.commands) {
    if (id === 'track.select') track = sets.track;
    if (id === 'track.rename') parts.set(sets.track, [sets.value]);
    if (id === 'recording') parts.set(a[0], [a[1], a[2]]);
    if (id === 'keyboard') parts.set(a[0], [parts.get(a[0])?.[0] || a[1], a[2], a[1]]);
    if (id === 'tool') tools.push([a[1], parts.get(a[0])?.[0], join(list(a[2]))]);
    if (id === 'score') scores.push([a[0], a[1], parts.get(track)?.[0]]);
  }
  return sheet(command(source, 'song.name')?.sets.value, source.meta.about, [
    ['Tempo', count(command(source, 'song.bpm')?.sets.value, 'bpm')],
    ['Length', count(command(source, 'stage')?.args[1], 'bars')]
  ], [
    table('Parts', ['Part', 'Recording', 'Keys'], [...parts.values()]),
    table('Tools', ['Tool', 'Part', 'Knobs'], tools),
    table('Patterns', ['Name', 'Steps', 'Part'], scores, [1])
  ]);
}

/** @param {import('./common.mjs').File} file */
export function read({text}) {
  const s = script(text);
  const patch = command(s, 'design.dsp')?.sets;
  if (patch) return sheet(s.meta.title || patch.name, s.meta.about, [], dsp(patch));
  const room = s.lets.studio || s.lets.room;
  if (!room) return study(s);
  const path = word(room.setup);
  const labels = (/** @type {any} */ items) => list(items).map(item => args(item)[1]);
  const knobs = list(room.knobs).map(item => {
    const [part, key, label, low, high] = args(item);
    return [label, part, key, range(low, high)];
  });
  return sheet(s.meta.title || room.title, s.meta.about, [
    ['Studio', room.kind || room.surface], ['Voice', room.voice], ['Kit', room.kit],
    ['Tempo', count(room.tempo, 'bpm')], ['Tuning', room.tuning],
    ['Rack', title(path.split('/').pop()), path && 'ui/spl/' + path + '.spl'],
    ['Steps', join(list(room.stepLengths)) || (room.steps === true ? '16' : '')],
    ['Bars', join(list(room.sectionBars))]
  ], [
    names('Parts', labels(room.parts)), names('Pads', labels(room.pads || room.drums)),
    names('Tools', labels(room.tools)), ...desk(room.layout),
    table('Knobs', ['Name', 'Module', 'Dial', 'Range'], knobs),
    names('Sliders', labels(room.sliders)), names('Drum moves', labels(room.drumMangles)),
    names('Bass moves', labels(room.bassMangles)), names('Sends', labels(room.sends)),
    table('Lesson', ['Goal', 'Try'], list(room.lesson).map(task))
  ]);
}
