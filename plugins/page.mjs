// The Mac plug-ins' pages: for each plug-in, the files its page is made of and nothing else, side by side in OUT/ID/page.
//   node plugins/page.mjs OUT [ID ...]       (after plugins/bake.mjs OUT: a page has the plug-in's own plugin.json in it)
//   node plugins/page.mjs --check [ID ...]  (check the script and sheet lists without baking)
// A folder is in a file's name ("kit/parts.css" is "kit__parts.css"), and the shell serves it by its path.
// page.js holds the product data. The remaining scripts load in the order below.
import { hosts, missingParts } from './page-parts.mjs';
import { splitPages, gridAddress } from './shared.mjs';
import { minifySync } from 'rolldown/utils';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), UI = path.join(path.dirname(HERE), 'ui');
const [out, ...only] = process.argv.slice(2); if (!out) { console.error('node plugins/page.mjs OUT [ID ...]'); process.exit(2); }
const dependencies = new Set();
/** @type {{plugins:PageEntry[]}} */
const catalog = JSON.parse(fs.readFileSync(path.join(HERE, 'catalog.json'), 'utf8')), read = (/** @type {string} */ f) => {
  const file = f.startsWith('@') ? path.join(HERE, 'ui', f.slice(1)) : path.join(UI, f);
  dependencies.add(file);
  return fs.readFileSync(file, 'utf8');
};

// The words a page says: Fluent, and of the English messages those that its scripts name (or the start of, as 'weather-' + id), with what those are made of. English alone, so a page
// never turns to a language it has no words in.
const LANG = ['lib/l10n/fluent.js', 'lib/l10n/index.js', 'music-labels.js'], words = new Map(), folder = path.join(UI, 'locales/en');
for (const f of fs.readdirSync(folder).filter((/** @type {string} */ f) => f.endsWith('.ftl')).sort()) for (const m of read('locales/en/' + f).replace(/^#.*\n/gm, '').split(/^(?=-?[a-zA-Z][\w-]* *=)/m)) { const id = /^(-?[a-zA-Z][\w-]*) *=/.exec(m); if (id) words.set(id[1], m.trimEnd()); }
const said = (/** @type {string} */ text) => { const out = new Set(), take = (/** @type {string|undefined} */ id) => { if (!id || out.has(id) || !words.has(id)) return; out.add(id); for (const m of words.get(id).matchAll(/\{ *(-?[a-zA-Z][\w-]*)/g)) take(m[1]); }; for (const m of text.matchAll(/(['"`])([a-z][\w-]*)\1/g)) take(m[2]); for (const m of text.matchAll(/\b(?:t|msg)\((['"`])([a-z][\w-]*-)\1 *\+/g)) for (const id of words.keys()) if (id.startsWith(m[2] || '')) take(id); if (text.includes('M.labMessage')) for (const id of words.keys()) if (id.startsWith('labs-')) take(id); return [...out].map((/** @type {string|undefined} */ id) => words.get(id)).join('\n'); };
const { files: _, ...english } = JSON.parse(read('locales/en/manifest.json'));

const SONG = ['model.js', 'os/doc/ops.js'], PLAIN = { css: ['kit/plain.css', '@shell.css'], js: ['kit/frames.js', 'kit/keybed.js', 'kit/typed.js', 'kit/plain.js', 'kit/synth-icons.js', 'kit/controls.js', '@shell.js'] };
const PARTS = { css: ['room.css', 'hw-controls.css', 'kit/kit.css', 'kit/parts.css', 'kit/classic-panel.css'], js: ['kit/icons.js', 'kit/kit.js', 'kit/true-lamps.js', 'kit/lettering.js', 'kit/parts.js', 'hw-controls.js', 'kit/hold.js', 'kit/classic-line.js', 'kit/classic-pegs.js', 'kit/classic-panel.js'] };
// The rack can change its controls at run time. Keep the common parts,
// then only the extra sets its renderer can request.
const parts = (/** @type {string|undefined} */ id) => fs.readdirSync(path.join(UI, 'kit/parts'))
  .filter((/** @type {string} */ f) => f.endsWith('.webp') && !f.startsWith('dp-') &&
    (!f.startsWith('hundred-') || id === 'hundred') &&
    (!f.startsWith('cl-') || id !== 'drone-lab')).map((/** @type {string} */ f) => 'kit/parts/' + f);
const rack = (/** @type {PageEntry} */ e) => ({ css: [...PARTS.css, 'rack-studio.css', 'rack-matrix.css', 'rack-case.css', 'rack-cube.css', 'rack-whole.css', 'kit/hundred-panel.css', 'kit/rack.css'],
  js: [...SONG, 'os/core/defs.js', 'os/core/micro.js', 'os/core/net-units.js', 'os/core/racks.js', 'os/core/rack-passes.js', 'os/core/rack-fx.js', 'os/core/rack-net.js', 'os/core/rack-whole.js', 'os/core/rack-tracks.js', 'os/core/rack-cube.js', 'os/core/rack-matrix.js', 'os/core/rack-case.js', 'os/core/drum-machines.js', 'os/core/hosts.js', '@song.js', 'os/app/modular.js',
    ...PARTS.js, 'kit/picker.js', 'kit/rack-signals.js', 'kit/rack-looks.js', 'kit/lamp-places.js', 'kit/rack-faces.js', 'kit/switchback-art.js', 'kit/rack-dress.js', 'kit/hundred-panel.js', 'kit/rack-adapters.js', 'kit/keep.js', 'kit/classic-drums.js', ...(e.id === 'hundred' ? [] : ['kit/classics/' + e.id.replace('-', '') + '.js']), 'kit/rack-lamps.js', 'kit/rack.js', 'kit/zoom.js', 'kit/rack-panel.js', 'rack-whole.js', 'rack-matrix.js', 'rack-case.js', 'rack-cube.js', 'rack-studio.js', '@rack.js'],
  data: () => { const d = JSON.parse(read('spl/racks.json')); return { 'spl/racks.json': JSON.stringify({ ...d, racks: d.racks.filter((/** @type {{id:string}} */ r) => e.racks.includes(r.id) || r.id.startsWith(e.rackPrefix)), modules: [], libs: {} }) }; }, files: parts(e.id) });
/** @typedef {PluginEntry & {racks:string[],rackPrefix:string}} PageEntry */
// The machine on its table, in the Room's own 3D (ui/room-parts.js has the whole list): what draws a room with no tape in it, and the
// things that the presets stand there. A preset with another thing stops the build and says which.
const STOOD = ['cam', 'comb', 'flywheel', 'foot', 'geneva', 'gong', 'kick', 'mainspring', 'mallets', 'marbles', 'marimba', 'mirror', 'pegwheel', 'pendulum', 'quills', 'snare', 'sticks', 'vibraphone'];
const BANKS = ['samples.json', 'samples.wav', 'tables.json', 'tables.wav', ...['soprano', 'mezzo-soprano', 'contralto', 'tenor', 'baritone', 'bass'].map(name => 'cards/singer-' + name + '.bin')];
const clockwork = () => ({ files: BANKS, css: ['@clockwork.css'], js: ['os/core/tape-path.js', 'os/core/tape-heads.js', 'table/solid.js', 'table/things.js', 'os/core/tabletop.js',
  'room/camera-safe.js', 'tape-studio.js', 'tape-stuffs.js', 'tape-materials.js', 'tape-batch.js', 'tape-room.js', 'kit/lettering.js', 'table/throw.js', 'table/play-map.js', 'table/stand.js', 'table/throw-hand.js',
  'room/optics-kit.js', 'room/optics.js', 'table/works.js', ...STOOD.map(id => 'table/things/' + id + '/look.js'), '@clockwork.js'] });
/** @param {string} id @param {string} bank */
function stood(id, bank) {
  for (const line of bank.trim().split('\n')) for (const x of JSON.parse(line).song.tracks.flatMap((/** @type {{inserts:{tabletop?:string}[]}} */ t) => t.inserts || []))
    for (const {kind} of x?.tabletop ? JSON.parse(x.tabletop).things : []) if (!STOOD.includes(kind)) throw Error(id + ': its page has no picture of ' + kind);
}
/** the catalogue of things with these alone, and no tables to start from @param {string} text */
function thingsOf(text) {
  const lines = text.split('\n'), from = lines.findIndex(l => l.startsWith('root.S88TableThings')), end = lines.findIndex((l, i) => i > from && l.startsWith(']')), start = lines.findIndex(l => l.startsWith('root.S88TableStarts')), last = lines.findIndex((l, i) => i > start && l.startsWith(']'));
  const kept = lines.slice(from + 1, end).filter(l => STOOD.includes(/^ *\{"id":"([^"]+)"/.exec(l)?.[1] || ''));
  if (from < 0 || start < end || last < 0 || kept.length !== STOOD.length) throw Error('ui/table/things.js is written another way');
  return [...lines.slice(0, from + 1), ...kept, ...lines.slice(end, start + 1), ...lines.slice(last)].join('\n');
}
/** @type {Record<PluginEntry['kind'],(entry:PageEntry)=>{css:string[],js:string[],after?:string[],files?:string[],data?:()=>object}>} */
const PAGES = {
  effect: e => {
    const grid=e.id==='effects-grid';
    return {
      css: ['kit/hint.css','kit/fx-face.css','kit/fx-pictures.css',...(grid ? ['kit/lfo-shape.css','mod-bar.css','daw-effects.css','@grid.css'] : [])],
      js: [...SONG,'os/core/defs.js','os/core/micro-note.js','kit/icons.js','kit/hold.js','kit/hint.js',
        'kit/fx-shapes.js','kit/fx-pictures.js','kit/widgets.js','kit/fx-labs.js','kit/fx-face.js','kit/fx-compare.js','@insert.js',
        ...(grid ? ['@grid.js'] : ['@lab.js'])],
      // (the board draws a join's own movement as a wave, and takes hold of the pieces above as it starts)
      after: grid ? ['kit/lfo-shape.js','mod-bar.js','mod-drag.js','daw-effects.js'] : ['mod-drag.js']
    };
  },
  west: () => ({ css: ['room.css', 'west-distributor.css'], js: ['model.js', 'kit/true-lamps.js', 'kit/sketch-paper.js', 'west-distributor-dsp.js', 'os/core/lab-store.js', 'os/core/lab-west.js', 'west-distributor.js', '@west.js'] }),
  drone: () => ({
    css: ['room.css', 'kit/kit.css', 'kit/parts.css', 'hw-controls.css', 'kit/labs.css', 'drone-machine.css'],
    js: [...SONG, 'kit/icons.js', 'kit/kit.js', 'kit/true-lamps.js', 'kit/parts.js', 'kit/cube.js',
      'hw-controls.js', 'scope-engine.js', 'kit/labs.js', 'library.js', 'drone-tunings.js',
      'drone-kinds.js', 'drone-voices.js', 'os/core/lab-store.js', 'os/core/drone-player.js', 'os/core/lab-drone.js',
      'drone-tubes.js', 'drone-desk.js', 'drone-machine.js', 'drone-lab.js', '@drone.js'],
    // (its voices read the wave cubes: without them each plays one plain wave, and none once its cube is turned)
    files: ['tables.json','tables.wav', ...parts('drone-lab')] }),
  track: e => e.id === 'clockwork' ? clockwork() : ({ files:['samples.json','samples.wav','tables.json','tables.wav',
    ...['soprano','mezzo-soprano','contralto','tenor','baritone','bass'].map(name=>'cards/singer-'+name+'.bin')], css: ['kit/model-pictures.css'], js: [...SONG, 'os/core/defs.js', 'kit/instrument-specs.js', 'kit/cube.js', ...(e.id==='model'?['kit/hold.js','instrument-photos.js']:[]), 'kit/model-shapes.js', 'kit/model-pictures.js', '@track.js'], after:['surface-pictures.js'] }),
  model: () => ({ css: ['kit/model-pictures.css'], js: [...SONG, 'instrument-photos.js', 'kit/model-shapes.js', 'kit/model-pictures.js', '@model.js'] }),
  rack, drums: (/** @type {PageEntry} */ e) => ({ ...rack({ ...e, racks: [], rackPrefix: '-' }), js: rack(e).js.filter((/** @type {string} */ f) => !/classics\//.test(f)).flatMap((/** @type {string} */ f) => (f === 'kit/classic-drums.js' ? [f, 'kit/classics/' + e.id.replace('-machine', '') + '.js'] : [f])) }),
};

// Every page is asked, as it is made, whether what its scripts call is there: a file left out of the lists above, or a member that the app's
// scripts now ask of a stand-in (plugins/ui/song.js), draws an empty window and says nothing. A script that looks first (`X && X.f()`,
// `X?.f()`) may do without. A whole file is missed only in a rack's page and a drum machine's, which are most of the app; the others are small,
// and their scripts have halves that only the app comes to. SPARE is what is called on ways that no plug-in takes: other instruments' faces, a mixer's EQ, a song given whole to an engine.
/** @type {Record<string,string[]>} */
const SPARE = { 'os/core/hosts.js': ['S88Chalk', 'S88.editsBetween', 'S88.songForEngine', 'S88SongSpl', 'S88Spl'], 'rack-whole.js': ['S88WestLab', 'S88Sheet', 'S88SynthbookLab', 'S88WestDistributor'],
  'os/core/rack-whole.js': ['S88Library.waveGroup'], 'kit/classic-drums.js': ['S88DrumBench.steps'],
  'kit/controls.js': ['S88Library.waveGroup', 'S88ShapeBox.headed', 'S88Cube'], 'rack-studio.js': ['S88SynthbookLab', 'S88FxFace.open', 'S88RackLabFace'], 'os/core/rack-tracks.js': ['S88Lab85'], 'kit/fx-face.js': ['S88App.destFor', 'S88App.routesTo', 'S88App.reachOf', 'S88App.keyChoices', 'S88App.keyIndex', 'S88App.insOps', 'S88App.editBy', 'S88Icons.getAttribute', 'S88.call', 'S88.insertUses'], 'kit/fx-compare.js': ['S88.mediaPuts', 'S88.songForEngine'],
  'table/stand.js': ['S88TableThrow.flying'] /* (ui/table/throw-hand.js gives it to what ui/table/throw.js made) */ };
const bare = (/** @type {string} */ t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
/** @param {string} id @param {string[]} js */
function wants(id, js) {
  const files = new Map([...LANG, ...js].map((/** @type {string} */ f) => [f, bare(read(f))])), made = new Map(), all = [...files.values()].join('\n'), bad = new Set(), word = (/** @type {string|undefined} */ w, /** @type {string} */ t) => w === 'push' || new RegExp('(?<![.\\w$])' + w + '\\b').test(t);
  for (const t of files.values()) for (const m of t.matchAll(/\b\w+\.(S88\w*)\s*=(?!=)/g)) made.set(m[1], (made.get(m[1]) || '') + t);
  for (const [f, t] of files) {
    const names = new Map(); for (const m of t.matchAll(/\b(\w+) = (\(\) => )?root\.(S88\w*)(?=[,;])/g)) { const by = m[1] + (m[2] ? '\\(\\)' : ''); names.set(by, names.has(by) && names.get(by) !== m[3] ? '' : m[3]); } /* (two things by one letter: not told apart) */ for (const m of t.matchAll(/\broot\.(S88\w*)/g)) names.set('root\\.' + m[1], m[1]);
    for (const [by, name] of names) if (name) for (const m of t.matchAll(new RegExp('(?<![.\\w$])' + by + '\\.(\\w+)\\(', 'g'))) {
      const it = name + '.' + m[1], looks = (/** @type {string} */ more) => new RegExp('(?<![.\\w$])' + by + more + '(\\?\\.| && | \\?|\\))').test(t); if (looks('\\.' + m[1]) || (SPARE[f] || []).some(s => s === name || s === it)) continue;
      if (!made.has(name)) { if (js.includes('@song.js') && !looks('')) bad.add(`${f} calls ${it}, and no file of the page makes ${name}`); } else if (!word(m[1], made.get(name)) && !new RegExp('\\.' + m[1] + '\\s*=(?!=)').test(all)) bad.add(`${f} calls ${it}, which is not there`);
    }
  }
  return [...bad, ...missingParts(id, [...files.keys()])];
}
const compacted = new Map();
/** @param {string} name @param {string} text */
function compact(name, text) {
  if (name !== 'page.js' && compacted.has(name)) return compacted.get(name);
  const result = minifySync(name, text, { compress: false, mangle: false });
  if (result.errors.length) throw Error(result.errors.join('\n'));
  compacted.set(name, result.code);
  return result.code;
}
// The 32 rows use the very same source and destination menus. Store each
// table once per product. Keep the full bake for the settings and ID checks.
/** @param {string} out @param {string} id @param {string} about */
function compactLab(out, id, about) {
  const data = JSON.parse(about), tables = new Map();
  data.params.forEach((/** @type {{names?:string[],sets:[{t?:number[]}],choices?:number}} */ q,/** @type {number} */ i) => {
    if (!q.names || !q.sets[0].t || q.sets[0].t.length<=2) return;
    const key=JSON.stringify([q.names,q.sets[0].t]);
    if (!tables.has(key)) { tables.set(key,i); return; }
    q.choices = tables.get(key);
    delete q.names;
    delete q.sets[0].t;
  });
  const {sheet, ...native} = data;
  // (only the controls that the host has an address for: the board sends the others with the song)
  if (sheet.effects) native.effects=sheet.effects=Object.fromEntries(Object.entries(sheet.effects).map(([type,qs])=>
    [type,qs.filter((/** @type {PlugParam} */ q)=>gridAddress(type,q.slot))]));
  const dir=path.join(out,id,'host'), file=path.join(dir,'plugin.json'), text=JSON.stringify(native);
  fs.mkdirSync(dir,{recursive:true});
  if (!fs.existsSync(file) || fs.readFileSync(file,'utf8')!==text) fs.writeFileSync(file,text);
  return JSON.stringify(data);
}
// Check the entire selection before writing a page or reading the banks.
const entries = catalog.plugins.filter(e => !only.length || only.includes(e.id));
if (!entries.length || (only.length && entries.length !== new Set(only).size)) throw Error('Unknown page in ' + only);
const pages = entries.map(e => {
  const p = PAGES[e.kind](e), css = [...p.css, ...PLAIN.css];
  const before = p.js.filter(f => !f.startsWith('@') || f === '@song.js');
  const faces = p.js.filter(f => f.startsWith('@') && f !== '@song.js');
  const after = p.after || [];
  const js = ['faults.js', 'kit/sizes.js', '@moves.js', ...before, ...PLAIN.js,
    ...hosts(e.id, [...p.js, ...after]), ...after, ...faces];
  const later = js.indexOf('os/app/modular.js'); if (later >= 0) { js.splice(later, 1); js.splice(js.indexOf('@song.js') + 1, 0, 'os/app/modular.js'); }
  // (a script with a sheet of its own name is drawn by it)
  const sheets = js.map((/** @type {string} */ f) => f.replace(/\.js$/, '.css')).filter((/** @type {string} */ f) => !css.includes(f) && f !== 'kit/picker.css' /* (nothing is picked in a plug-in's window) */ && fs.existsSync(f.startsWith('@') ? path.join(HERE, 'ui', f.slice(1)) : path.join(UI, f))).map((/** @type {string} */ f) => `${f} is not among its sheets`);
  const errors = [...wants(e.id, js), ...sheets];
  for (const problem of errors) console.error(e.id + ': ' + problem);
  return {e, p, css, js, errors};
});
if (pages.some(page => page.errors.length)) process.exit(1);
if (out === '--check') {
  console.log(pages.length, 'pages have their required parts and sheets');
  process.exit(0);
}
const flat = (/** @type {string} */ f) => f.replace('@', 'plug__').replaceAll('/', '__');
for (const {e, p, css, js} of pages) {
  const dir = path.join(out, e.id, 'page'), files = new Map();
  const about = fs.readFileSync(path.join(out, e.id, 'plugin.json'), 'utf8');
  if (js.includes('@clockwork.js')) stood(e.id, fs.readFileSync(path.join(out, e.id, 'bank.txt'), 'utf8'));
  /** @type {Set<string>} */
  const photos=new Set();
  for (const {picture,body} of JSON.parse(about).info) {
    if (picture) photos.add(picture);
    if (body) photos.add('kit/shelf/inst-'+body+'.webp');
  }
  for (const f of css) files.set(flat(f), read(f));
  // Include coordinates only for files this bank uses.
  function photoIndex() {
    const ids=[...photos].map(f=>/^kit\/shelf\/inst-(.+)\.webp$/.exec(f)?.[1]).filter(x=>x!==undefined);
    const points=JSON.parse(read('instrument-photos.js').match(/S88InstrumentPoints = (.*);/)?.[1] || '{}');
    return 'window.S88InstrumentPhotos='+JSON.stringify(ids)+';window.S88InstrumentPoints='+
      JSON.stringify(Object.fromEntries(ids.map(id=>[id,points[id]])))+';';
  }
  // Inline the icon module at build time. The page never evaluates fetched text.
  const script = (/** @type {string} */ f) => f === 'instrument-photos.js' ? photoIndex() : f === 'table/things.js' ? thingsOf(read(f)) : f === 'kit/icons.js' ? read(f).replace("fetch('kit/iconsvg.js').then(r => (r.ok ? r.text() : ''))","Promise.resolve()").replace("if (t) new Function('window', t)(box);",
    () => '(function(window){\n' + read('kit/iconsvg.js') + '\n})(box);') : (f === 'faults.js' || f === 'kit/fx-pictures.js')
      ? read(f).replaceAll('root.__S88_APP__','root.S88Plugin') : read(f);
  const scripts = js.map((/** @type {string} */ f) => '// ' + f + '\n' + script(f)).join('\n;\n'), talk = LANG.map(read);
  files.set('page.js', `window.S88Catalog=${JSON.stringify({ en: { ...english, words: true } })};window.S88Words={en:[${JSON.stringify(said(talk.slice(2) + scripts + (e.kind === 'effect' ? [...words.keys()].filter(k => /^(fxface|labs|looplab|\w+lab-title|fx-time)/.test(k)).map(k => JSON.stringify(k)).join(' ') : '')))}]};\nwindow.S88Plugin=${e.kind==='effect' ? compactLab(out,e.id,about) : about.trim()};window.S88PluginFiles=${JSON.stringify({ 'faults.json': '{}', ...(js.includes('kit/icons.js') ? { 'kit/iconsvg.js': '' } : {}), ...(js.includes('model.js') ? { 'tables.json': '[]', 'tables.wav': '' } : {}), ...(p.data ? p.data() : {}) })};\n`);
  if (scripts.includes("new Function(")) throw Error(e.id + ': dynamic page code');
  // Families share their vocabulary independently of preset and parameter data.
  const [language, data] = files.get('page.js').split('window.S88Plugin=');
  files.set('words.js', compact(e.id+'-words.js', language));
  files.set('page.js', compact('page.js','window.S88Plugin='+data));
  const modules = [...LANG, ...js];
  if (new Set(modules.map(flat)).size !== modules.length) throw Error(e.id + ': duplicate module name');
  for (const f of modules) files.set(flat(f), compact(flat(f), script(f)));
  const tags = modules.map((/** @type {string} */ f) => `<script src="${flat(f)}"></script>`).join('');
  files.set('plugin.html', read('@plugin.html').replace('<script src="page.js">', '<script src="words.js"></script><script src="page.js">').replace('</body>', tags + '</body>').replace('<!--css-->', css.map((/** @type {string} */ f) => `<link rel="stylesheet" href="${f.replace('@', 'plug__')}">`).join('')).replaceAll('{{kind}}', e.kind).replaceAll('{{name}}', e.name));
  for (const f of [...(p.files || []),...photos]) {
    dependencies.add(path.join(UI, f));
    files.set(flat(f), fs.readFileSync(path.join(UI, f)));
  }
  fs.mkdirSync(dir, { recursive: true }); for (const f of fs.readdirSync(dir)) if (!files.has(f)) fs.rmSync(path.join(dir, f));
  let size = 0; for (const [f, d] of files) { const to = path.join(dir, f), b = Buffer.from(d); size += b.length; if (!fs.existsSync(to) || !fs.readFileSync(to).equals(b)) fs.writeFileSync(to, b); }
  console.log(e.id.padEnd(18), String(files.size).padStart(3), 'files', String(Math.round(size / 1024)).padStart(5), 'KB');
}
splitPages(out, entries.map(e => e.id));
fs.writeFileSync(path.join(out, 'page-inputs.txt'), [...dependencies].join('\n') + '\n');
