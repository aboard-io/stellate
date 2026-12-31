// Each kind of room brings what it is drawn with (ui/room-parts.js), and no script is in two groups. What a group's scripts name (S88...)
// and another group makes is among those it needs, or is asked for when it is wanted: that is said here, with why.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const UI = new URL('../ui/', import.meta.url), read = f => fs.readFileSync(new URL(f, UI), 'utf8');
createRequire(import.meta.url)('../ui/room-parts.js');
const parts = globalThis.S88RoomParts;
const { GROUPS, STYLES, VIDEO, of, whole } = parts;
const LATER = {
  'studio > songs': 'Study and DSP rooms ask for the song runner at mount',
  'base > songs': 'Only a DSP room installs its script through the host',
  'table > videoPanel': 'Open panel loads this group for a video synth or monitor',
  'base > lesson': 'the lesson that is open, if one is', 'base > labs': 'as the room says', 'base > rack': 'as the room says', 'base > studio': 'as the room says', 'base > track': 'as the room says',
  'studio > lesson': 'asked for when the script is a lesson', 'studio > loop': 'asked for when the script is a loop', 'studio > rack': 'of() says when it is a rack', 'lesson > rack': 'asked for by a lesson on a rack',
  'light > rack': 'only a handle or a cap with a word on it, and that room has the rack',
  'paper > rack': 'only a drawing that plays, and that room has the rack', 'previews > lesson': 'the genres to begin with, if it is there',
  'track > lesson': 'its studio brings it', 'track > loop': 'its studio brings it', 'track > drone': 'of() says which', 'track > builder': 'of() says which', 'track > eightyfive': 'of() says which',
};
const code = Object.fromEntries(Object.entries(GROUPS).map(([g, l]) => [g, l.map(read).join('\n').replace(/^\s*\/\/.*$/gm, '')])), at = new Map(), made = new Map();
code.table = fs.readdirSync(new URL('table/', UI), { recursive: true }).filter(f => /\.js$/.test(f)).map(f => read('table/' + f)).join('\n'); // (its things are files of their own)
for (const [g, l] of Object.entries(GROUPS)) for (const f of l) { assert.ok(!at.has(f), f + ' is in ' + at.get(f) + ' and in ' + g); at.set(f, g); }
for (const [g, js] of Object.entries(code)) for (const [, n] of js.matchAll(/\b(?:root|window|W|self)\.(S88\w+) *=(?![=>])/g)) made.set(n, g);
const lost = [];
for (const [g, js] of Object.entries(code)) for (const n of new Set(js.match(/\bS88\w+/g))) {
  const from = made.get(n); if (!from || whole([g]).includes(from) || LATER[g + ' > ' + from] || g === 'labs') continue; // (the list of the labs names each: of() says which is brought)
  lost.push(`${g} uses ${n}, which ${from} makes`);
}
assert.deepEqual(lost, []);
for (const l of Object.values(STYLES)) for (const f of l) read(f);
for (const id of VIDEO) assert.ok(of('lab:' + id).length > 1, id);
// (what a script gives by a hook has no name to look for: the commands of the labs that print have the film from ui/videotape.js; the Visual Lab puts a thing in it, and prints nothing)
for (const id of VIDEO.filter(x => x !== 'visuals')) assert.ok(whole(of('lab:' + id)).includes('print'), id + ' has no film to print on');
assert.ok(!whole(of('lab:shapes')).includes('songs'));
const size = id => whole(of(id)).flatMap(g => GROUPS[g]).reduce((n, f) => n + read(f).length, 0);
for (const [id, most] of Object.entries({ 'rack:acid-box': 1_320_000, 'studio:mix': 400_000, 'lab:drone': 700_000, 'lab:motion': 430_000 })) assert.ok(size(id) <= most, `${id} brings ${size(id)} characters of scripts, more than ${most}`);
// Racks can change after opening. A second drawing must reuse its first panel.
/** @type {string[]} */
const files = [];
Reflect.set(globalThis,'document',{createElement:()=>({}),head:{append(/** @type {{onload():void}} */ el){el.onload();}}});
parts.load = async (/** @type {string} */ f) => { files.push(f); };
await parts.need(...of('rack:acid-box'));
assert.equal(parts.rackFaces([]), null);
for (const [face,script] of /** @type {const} */ ([
  [{lab:'drone'},'drone-machine.js'], [{lab:'builder'},'machine-builder.js'],
  [{lab:'s85'},'stellate-85.js'], [{lab:'sextant'},'sextant.js'],
  [{page:'west-distributor'},'west-distributor.js']
])) {
  assert.ok(!files.includes(script));
  await parts.rackFaces([{whole:face}]);
  assert.ok(files.includes(script));
  assert.equal(parts.rackFaces([{whole:face}]),null);
}
assert.equal(files.length,new Set(files).size);
Reflect.deleteProperty(globalThis,'document');
console.log('room-parts: ok');
