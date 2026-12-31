// The Synth Book sketches diagrams and uses shared portraits for instruments.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.window = globalThis;
const ui = (/** @type {string} */ f) => new URL('../ui/' + f, import.meta.url);
await import(ui('lib/l10n/index.js').href); globalThis.S88L10n ||= (await import(ui('lib/l10n/index.js').href)).default;
for (const f of ['kit/sketch-paper.js', 'kit/sketch-scene.js', 'kit/model-shapes.js', 'kit/model-pictures.js', 'instrument-photos.js']) await import(ui(f).href);
const S = window.S88SketchScene, sizes = [[220, 124], [350, 300], [560, 320]], bad = [];
const look = (name, scene) => { for (const plain of [false, true]) {
  window.S88Sketch.plain = plain; const t = S.svg(scene, { label: name }), n = (t.match(/<(path|circle|rect|text)\b/g) || []).length;
  if (!t.startsWith('<svg') || n < 2 || /NaN|undefined|Infinity/.test(t)) bad.push([name, plain, n]);
  const out = scene.parts.flatMap(p => p.line || []).filter(([x, y]) => x < -2 || y < -2 || x > scene.w + 2 || y > scene.h + 2); if (out.length) bad.push([name + ' sticks out', out.length, out[0]]);
} };
for (const b of Object.keys(S.BLOCKS)) for (const [w] of sizes) for (const v of [0, 0.5, 1]) for (const now of [null, { t: 1.7, on: true, vu: 0.8 }]) look(`${b} ${w} ${v}`, S.blocks([[b, v, v, v]], w, () => v, now));
const models = JSON.parse(readFileSync(new URL('../kits/instrument-kit/instruments.json', import.meta.url), 'utf8'));
const photos = Reflect.get(window, 'S88InstrumentPhotos');
assert.ok(Array.isArray(photos));
// a page of the Synth Book that a thing of the Room leads has a picture: a photograph, its outline or a drawing of its own
const read = (/** @type {string} */ f) => JSON.parse(readFileSync(ui('synthbook/pages/' + f + '.json'), 'utf8'));
const outlines = readFileSync(ui('synthbook/leaf.js'), 'utf8').split('const outlines = {')[1]?.split('\n};')[0] || '';
/** @type {string[]} */
const things = [];
for (const section of read('index')) for (const [id, , sound] of section.pages) {
  if (!sound.startsWith('thing:')) continue;
  const thing = sound.slice(6), page = read(section.id)[id], shown = page.photo || thing;
  assert.ok(photos.includes(shown) || page.draw || new RegExp(`['"]?${thing}['"]?:`).test(outlines), id + ' has no picture');
  if (photos.includes(shown)) things.push(shown);
}
assert.ok(things.length, 'no page is led by a thing with a photograph');
const subjects = [...models, ...things];
Object.assign(window, { S88InstrumentPhotos: subjects });
for (const instrument of subjects) for (const [w,h] of sizes) {
  const body = S.svg(S.model({ instrument }, null, w, h));
  assert.ok(body.includes('href="kit/shelf/inst-' + instrument + '.webp"'), instrument);
  assert.doesNotMatch(body, /<path|undefined|NaN/);
}
assert.doesNotMatch(S.svg(S.model({ instrument:'missing' }, null, 300, 200)), /<image/);
assert.deepEqual(bad.slice(0, 12), [], bad.length + ' are broken');
console.log(`ok   ${Object.keys(S.BLOCKS).length} blocks and ${subjects.length} shared portraits`);

// Raw mechanisms without a named panel use an existing shelf subject.
Object.assign(window,{ S88InstrumentPhotos: photos });
for (const wave of [0,1,2,3,4,5,6,7,8,10,11,12,13,14]) {
  assert.match(S.svg(S.model({type:'BUILT',wave},null,320,200)), /<image/, 'BUILT '+wave);
}
for (const wave of [0,2,8,18,20]) {
  assert.match(S.svg(S.model({type:'PHYS',wave},null,320,200)), /<image/, 'PHYS '+wave);
}
await import(ui('synthbook/leaf.js').href);
const patch = {ops:[{type:'PHYS',wave:2}]};
Object.assign(window, {S88InstrumentPhotos:[], S88:{layers:()=>patch.ops},
  S88SynthbookPlay:{pageOf:()=>null,song:()=>({tracks:[{patch}]})}});
const fallback = await Reflect.get(window,'S88SynthbookLeaf').picture({sound:'op:PHYS.BOWED',title:'Bow'});
assert.match(fallback, /<(path|circle|rect|text)\b/);
