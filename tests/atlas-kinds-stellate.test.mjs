// Check what the Stellate readers take from small, hand-written examples. MIT
import { read as song } from '../ui/lib/atlas/kinds/stellate/song.mjs';
import { read as rack } from '../ui/lib/atlas/kinds/stellate/rack.mjs';
import { read as effect } from '../ui/lib/atlas/kinds/stellate/effect.mjs';
import { read as studio } from '../ui/lib/atlas/kinds/stellate/studio.mjs';
import { read as picture } from '../ui/lib/atlas/kinds/stellate/picture.mjs';
import { read as instrument } from '../ui/lib/atlas/kinds/stellate/instrument.mjs';
import { read as library } from '../ui/lib/atlas/kinds/stellate/library.mjs';
import { read as genre } from '../ui/lib/atlas/kinds/stellate/genre.mjs';
import { read as preset } from '../ui/lib/atlas/kinds/stellate/preset.mjs';

/** @param {string} folder @param {string} text @param {string} [name] */
function file(folder, text, name = 'test.spl') {
  return {name, text, path: 'ui/spl/' + folder + '/' + name};
}

/** @param {any} actual @param {any} expected */
function same(actual, expected) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw Error('Expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
  }
}

/** @param {any} sheet @param {string} name */
function part(sheet, name) {
  return sheet.parts.find((/** @type {any} */ p) => p.name === name);
}

const score = song(file('songs', `
let data = {name: "Check", bpm: 96, key: 5, fx: [{type: "OFF"}, {type: "ROOM"}]}
data.scenes = [{id: "s1", name: "Test"}]
data.sections = [{scene: "s1", bars: 2}]
let hand = {name: "Hand"}
hand.patterns = [{len: 8, notes: [[0, "C4"]]}, {len: 8, notes: [[0, "C4", 2]]}]
hand.patch = {name: "Reed"}
data.tracks = [hand, {name: "Drums", mode: "DRUMS", patterns: [{notes: [[4, "HAT"]]}]}]
song.put value=data
`));
same(score?.facts, [['Tempo', '96 bpm'], ['Key', 'F MINOR']]);
same(part(score, 'Tracks').table.rows[0], ['Hand', 'Reed', '2']);
same(part(score, 'Sections').table.rows, [['Test', '2']]);
same(part(score, 'Hand patterns').notes, [[0, 60, 1], [8, 60, 2]]);
same(part(score, 'Drums patterns').notes, [[4, 3, 1]]);
same(part(score, 'Effects').table.rows, [['Send B', 'ROOM']]);

const live = song(file('songs', `
song.name value="Study"
setup(0, 0, "Solo", 80, [0, 0, 0])
pattern("Seed", 16, [n(0, 60, 2, 90)])
pattern("Answer", 16, answer(song.key))
`));
same(part(live, 'Solo patterns').notes, [[0, 60, 2]]);

const patch = rack(file('racks', `
use "east"
let r = rack("Pulse")
let src = oscillator(r, "Source", 1)
patch(src.pulse, r.out)
`));
same(part(patch, 'Cables').table.rows, [['Source · pulse', 'Rack · out']]);

const fx = effect(file('effects', `
effect WARM
  knob CUT = 50
  knob MIX = 75
  control CUT "Tone" exp 100 10000 "Hz" "Lower to soften."
  control MIX "Blend" linear 0 100 "%" "Add the warm sound."
end
`));
same(part(fx, 'Knobs').bars, [['Blend', 0.75, '75%'], ['Tone', 0.5, '1000 Hz']]);
same(part(fx, 'Controls').table.rows[0], ['Tone', 'Lower to soften.']);

const panel = studio(file('studios', `
let studio = {title: "Hits", kind: "loop", stepLengths: [8, 16], pads: [padbutton(0, "Kick")]}
`));
same(part(panel, 'Pads').list, ['Kick']);
same(panel?.facts.at(-1), ['Steps', '8, 16']);

const art = picture(file('pictures', `
# @title Ink
motion.new bars=2 palette=[[1, 0, 10, 15], [2, 12, 3, 18]]
motion.add kind="BOX" col=1
`));
same(part(art, 'Colors').colors, [['1', '#00aaff']]);
same(part(art, 'Drawing').list, ['BOX']);

const model = instrument(file('instruments', `{
  "instrument":"Pair", "parts":[{"id":"bow","kind":"bow"},{"id":"body","kind":"bar"}],
  "joins":[{"excite":"bow","on":"body"}]
}`, 'pair.json'));
same(part(model, 'Connections').table.rows, [['bow', 'Drives', 'body']]);

const patches = preset(file('presets/patches', `
let presets = []
push(presets, patch({name: "Hum", about: "A plain hum.", patch: {ops: [{type: "OSC"}]}}))
`));
same(part(patches, 'Presets').table.rows, [['Hum', 'A plain hum.', 'OSC']]);

const lib = library(file('libraries', `
# Take the last item.
def last_item(items)
  return items[len(items) - 1]
end
`));
same(part(lib, 'Functions').table.rows, [['last_item', 'items', 'Take the last item.']]);
same(genre(file('genres', 'let genre = {name: "OK", from: "", tempo: {}, harmony: {verse: "x"}}')), null);
same(studio(file('studios', 'let studio = {title: "Open", pads: [')), null);
same(song(file('songs', 'let data = ' + '['.repeat(50000))), null);
same(instrument(file('instruments', '{"instrument":"Cut"', 'bad.json')), null);
console.log('Stellate sheet contents passed');
