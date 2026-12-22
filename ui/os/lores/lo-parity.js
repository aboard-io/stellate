// STELLATE 88: keeping two screens (spec 13.7). Every command has a way in on LO-RES (a LO-RES page that covers it,
// LO.add's covers) or a reason here why it has none; every HI-RES page has a LO-RES page that stands for it.
// tests/ui/lores.js fails when a command is in neither, when a reason names a command that no longer exists, and when
// the touch walk (tests/ui/walk.js) cannot reach a covered command by tapping and dragging. Loaded after the pages.
(function () {
'use strict';
const V = window.S88V, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo);

// the frame's own (every LO-RES page has them): the transport, undo, the tempo, the tabs, the lists, the long press
// (and the fold, view.more: a form's caption with MORE, LO.form's { fold })
LO.FRAME = ['transport.play', 'transport.loop', 'transport.stop', 'transport.rec', 'edit.undo', 'song.bpm', 'lo.tab', 'lo.card', 'lo.view', 'lo.explain', 'lo.tipClose',
  'lo.sheet', 'lo.sheetClose', 'view.more', 'view.scroll', 'text.type', 'menu.choose', 'dialog.answer'];

// what LO-RES leaves out, and why (an id, or 'prefix.*')
// HI-RES pages LO-RES has no page for yet, and why
/** @type {Record<string, string>} */
const LATER_PAGES = { design: "DESIGN, the patch editor: HI-RES's for now (LO-RES's own is with LO-RES, at the roadmap's end)" };
LO.EXCLUDE = Object.assign(LO.EXCLUDE || {}, { // (a page's file may add its own: LO.EXCLUDE[id] = 'why')
  'voice.vibDelay': "STYLE took its place on the singer's card on both screens. It stays a mod destination and a script's key",
  'chords.view': 'The small display has its own CHORDS views (LO.viewOf): SEQUENCE, CHORD and FIFTHS',
  'morph.move': "a leg's end dragged in the cube (K.cube) on HI-RES CUBE; LO-RES CUBE draws the legs, MORPH sets a leg's numbers (morph.point)",
  'rhythm.show': "HI-RES NOTES's switch for its rhythm cube panel; LO-RES PATTERN always leads with the cube (LO.cube)",
  'loss.lfo': 'The small display keeps LOOP LFO in the scrolling machine controls.',
  'loss.deck': 'The small display keeps TRACK SENDS below the machine controls.',
  'song.put': "a script's (SPL): the whole song at once, what a song saved as SPL runs; opening one from the disk box does it by touch",
  'notes.svg': "HI-RES NOTES's SAVE SVG: a score to print, drawn wide; the small staff is for reading",
  'console.open': "HI-RES's ` key; LO-RES opens THE CONSOLE as a card of MORE (lo.card)",
  'spl.applyVoice': 'Use Run followed by Use to put the voice on an operator in the small editor.',
  'spl.applyEffect': 'Use Run followed by Use to put the effect on a track in the small editor.',
  'spl.example': 'Open examples/first from the EXAMPLES folder in SCRIPT',
  ...Object.fromEntries(['panel', 'action', 'control', 'compare', 'recall', 'tool', 'tools', 'update'].map(k => ['spl.' + k, 'Note tool previews and selection controls use the large piano roll'])),
  'track.eq': "a script's (SPL): an EQ band to a tenth, the corners and the mid's width that no knob has; the strip's knobs are PERFORM's EQ LOW ... on both",
  'design.*': "DESIGN, the patch editor: HI-RES's for now (with LO-RES, at the roadmap's end)",
  'design.instrument': "an instrument's SPL script runs it (ui/spl/instruments): the small editor's Run does, the BUILT card picks the shipped ones",
  'design.genre.*': "GENRE DESIGN's CAST, FEEL, CODE, the library and the typed fields are HI-RES's; LO-RES GENRES (lo-genre.js) has the sketch, the rules and ABOUT",
  'design.genre.sec.parts': "a script's (SPL sectionplays): the parts a section plays by name; LO-RES SKETCH gives a section its parts from lists (sec.prog, sec.tune, sec.beat)",
  'design.genre.sec.move': "HI-RES's arrows: LO-RES SKETCH drags a section along the form (sec.to)",
  'design.genre.sec.bars': "HI-RES's list of lengths: LO-RES SKETCH sets a section's bars on a number (sec.size)",
  'go.design': "DESIGN: HI-RES's for now (with LO-RES, at the roadmap's end)",
  'vid.showMusic': "The small display edits cues as a list. MUSIC overlays track rows on the large timeline.",
  'vid.prog': "a USER source's design: LO-RES picks it on the source page once the song has one, made on HI-RES's DESIGN (with DESIGN on LO-RES, at the roadmap's end)",
  'vid.fx': "a channel's effect design: LO-RES picks it on the source page once the song has one, made on HI-RES's DESIGN",
  'vid.wprog': "a channel's own wipe design: LO-RES picks it on the source page once the song has one, made on HI-RES's DESIGN",
  'tuning.set': 'run by the Scala import (tuning.import), which LO-RES has on SETUP',
  'limits.*': 'LIMITS has no page yet, on either screen: a script or the console sets them (docs/ENGINE-MODERN.md)',
  'midi.mpe': 'MPE has no control on a page yet, on either screen: a script, the console or the controller itself sets it',
  'midi.mpeBend': 'the bend range that goes with midi.mpe, and with it has no control on a page yet',
  'memory.view': "HI-RES's MEMORY, CPU and SYSTEM switch: LO-RES has them as views of its own (lo.view)",
  'transport.toggle': 'the space bar: PLAY and STOP are on the transport',
  'list.choose': "HI-RES's list rows: each row of LO-RES's lists names the command it runs",
  'keys.note': "the computer keyboard's piano (A to K): KEYS plays the same notes with a finger",
  'paths.fromMorph': "HI-RES CUBE's KEEP on the cube's strip (an older automorph into the song's PATHS); LO-RES MORPH edits the automorph's legs as they are",
  'filter.*': "the filter's envelope edited on its cube, a library path laid on it and EXPAND are HI-RES SOUND's; LO-RES VOICE's filter is the same cube (LO.cube), with REC and WANDER (filter.record, filter.wander)",
  'aud.stop': 'Escape: LOOP again, or STOP, stops it with a finger',
  'menu.*': 'a HI-RES pop-up: LO-RES lists the same items on its pages, each its own command',
  'go.*': "HI-RES's page tabs: LO-RES's tabs and MORE's cards open the same pages (lo.tab, lo.card)",
  'pop.open': "SOUND's HI-RES pop-overs: LO-RES shows the choices as lists",
  'pop.close': "SOUND's HI-RES pop-overs: LO-RES shows the choices as lists",
  'arrange.picture': 'The small display opens the video cues from VID. The combined timeline needs the large display.',
  'arrange.view': "PLAY and ARRANGE are LO-RES's two tabs; HI-RES ARRANGE's views (ARRANGE, PERFORM, FORM) are LO-RES ARRANGE's own (lo.view): SONG, SECTION, SCENES, FORM",
  'mix.view': "HI-RES MIX's STAGE view, every track a point: LO-RES MIX shows one strip at a time, its pan and level as bars",
  'mix.path': "HI-RES MIX's STAGE, a gesture of a track's point as its PAN, LEVEL and SEND A lanes: LO-RES records them as moves on PLAY (perform.record)",
  'mix.wander': "HI-RES MIX's STAGE, a drift of a track's point made its PAN, LEVEL and SEND A lanes: LO-RES records moves on PLAY (perform.record)",
  'dj.blendWander': "HI-RES DJ's BLEND cube, its move made: LO-RES DJ mixes with the crossfader and each deck's EQ, a finger at a time",
  'dj.blendPath': "HI-RES DJ's BLEND cube, a drag of its point recorded as the move: LO-RES DJ mixes with the crossfader and EQ",
  'dj.blendGo': "HI-RES DJ's BLEND move played again: LO-RES DJ has no BLEND cube to make one on",
  'form.go': "HI-RES PERFORM's map of scenes (a tap on a scene's place): LO-RES goes to a scene from SCENES (scene.launch)",
  'form.take': "HI-RES PERFORM's map of scenes, a take of the scenes gone to: LO-RES orders the song's sections on SONG (section.move)",
  'prog.wander': "the harmony cube's (V.harmonyDesc: CUBE's GALLERY and the rooms): LO-RES CHORD walks a move at a time (chord.walk, its WALK row)",
  'prog.record': "the harmony cube's (V.harmonyDesc), a drag of its point recorded as the chords: LO-RES CHORD walks a move at a time (chord.walk, its WALK row)",
  'prog.keep': "the song's PATHS library is HI-RES's (as paths.*): a sequence kept as a path is laid on a cube there",
  'prog.lay': "the song's PATHS library is HI-RES's (as paths.*): a path dropped on the harmony cube (V.harmonyDesc)",
  'arrange.zoom': "the HI-RES timeline's zoom: LO-RES lists the sections a row each",
  'arrange.scroll': "the HI-RES timeline's scroll: LO-RES's list scrolls under a finger",
  'arrange.follow': "the HI-RES timeline turning its page: LO-RES lights the section playing",
  'arrange.locate': "the HI-RES timeline's ruler: LO-RES plays the song from a section, a tap on it",
  'perform.set': "the HI-RES PERFORM rows' sets: PLAY has its own (lo.set)",
  'perform.slide': "the HI-RES PERFORM rows' sets: PLAY has its own (lo.set)",
  'perform.expand': "a HI-RES PERFORM row opened to every control: PLAY's sets and MIX show them",
  'mix.scroll': "the HI-RES strips' scroll: LO-RES shows one strip at a time",
  'mix.pads': "the HI-RES strips opened to a kit's pads: LO-RES's PADS shows one pad's strip at a time",
  'roll.zoom': "the HI-RES piano roll's zoom: NOTES has its own (lo.zoom)",
  'roll.scrollx': "the HI-RES piano roll's scroll: NOTES scrolls by a finger and by its arrows (lo.scroll)",
  'lane.zoom': "the HI-RES lanes' height: LO-RES shows one lane at a time, as tall as it can",
  'notes.view': "HI-RES NOTES's two views: LO-RES's NOTES has its own (lo.view)",
  'track.level': "no control on either screen: the strips play LEVEL as PERFORM does (perform.gesture)",
  'track.pan': "no control on either screen: the strips play PAN as PERFORM does (perform.gesture)",
  'track.send': "no control on either screen: the strips play the sends as PERFORM does (perform.gesture)",
  'table.put': "a whole set from a script (the SPL cube library): no control on either display; TABLE draws a set a frame at a time",
  'mod.wire': "a route from a script (the SPL cube library's drive): no control on either display; MOD adds a route and sets it a field at a time",
  'prog.path': "a sequence from a path through the harmony cube (docs/CUBE.md part two): a list of places a script (SPL) writes; CHORD's WALK steps on the lattice by touch",
  'path.*': "a sound's paths (docs/CUBE.md part two) are drawn through the cube (K.cube) on both; LO-RES CUBE begins one (cube.path, WANDER, RETRACE, REC) and walks it, a script (SPL) or the console edits its places; PATH n X Y Z are on LO-RES MOD's sources",
  'paths.place': "HI-RES MOD's path graph, a place dragged: LO-RES makes a path on the cube (WANDER, REC, a hold on a place) and keeps it on MOD's PATHS",
  'paths.addPlace': "HI-RES MOD's path graph, a click on the line: LO-RES adds a place by holding the cube's point",
  'paths.delPlace': "HI-RES MOD's path graph, a double-click on a place: LO-RES makes the path again on the cube",
  'paths.point': "HI-RES MOD's path graph, where the path loops and waits: LO-RES has no graph of a path to mark them on",
  'paths.edit': "HI-RES MOD's path graph opened: LO-RES has no graph of a path, its paths are made on the cube",
  'studio.open': "HI-RES's studio screens of their own (v-studio-tools.js): LO-RES opens every studio as a room, room.open",
  'studio.leave': "HI-RES's studio screens of their own: LO-RES leaves a studio with room.leave",
  'studio.keep': "HI-RES's studio screens of their own: LO-RES keeps a studio's song with room.edit",
  'studio.fresh': "HI-RES's studio screens of their own: LO-RES starts a studio again with room.fresh",
  'paths.save': "a script's (SPL save_path): a whole path kept by name at once; LO-RES makes a path on the cube (WANDER, RETRACE, REC, a hold on a place) and keeps it on MOD's PATHS",
  'chip.unplace': "HI-RES CHIP's cube, a place taken off its path; on LO-RES a tick comes off each cube register's bars (chip.tick)",
  'cube.try': "the GALLERY's cubes, tried with a click: HI-RES CUBE's GALLERY view; LO-RES CUBE's FRAMES chooses a set (table.set) and plays it (table.use)",
  'cube.make': "the GALLERY's script-made cubes, made with a click: HI-RES CUBE's GALLERY; on LO-RES, the script runs in SCRIPT",
});

// what a HI-RES page shows that is not a command (a picture, a reading), and where LO-RES shows it: a page key, or a
// reason it does not
LO.FEATURES = Object.assign(LO.FEATURES || {}, {
  arrange: { 'the timeline': 'arrange', 'the playhead': 'arrange', 'the chord lane': 'chords', 'the meters': 'play' },
  notes: { 'the piano roll': 'notes', 'the drum grid': 'notes', 'the playhead': 'notes', 'the lanes': 'notes', 'the mangles': 'notes' },
  mix: { 'the meters': 'mix', 'LUFS and true peak': 'mix', 'the strip EQ': 'mix', "SMART MIX's report": 'mix', 'the phase meter': 'mix', 'the pad strips': 'mix', 'the GROUP strips': 'mix' },
});

// ======================================================================= the routes
const match = (/** @type {string} */ pat, /** @type {string} */ id) => pat.endsWith('.*') ? id.startsWith(pat.slice(0, -1)) : pat === id;
// where each command is reached: id -> [{page, view}] (page '' is the frame)
LO.routes = () => {
  const out = /** @type {Map<string, LoRoute[]>} */ (new Map()), add = (/** @type {string} */ id, /** @type {LoRoute} */ r) => { if (!out.has(id)) out.set(id, []); /** @type {LoRoute[]} */ (out.get(id)).push(r); };
  const all = C.all().map(c => c.id);
  const take = (/** @type {string[] | undefined} */ pats, /** @type {LoRoute} */ r) => (pats || []).forEach(p => all.filter(id => match(p, id)).forEach(id => add(id, r)));
  take(LO.FRAME, { page: '', view: null });
  LO.pages.forEach(p => { take(p.covers, { page: p.key, view: null }); (p.views || []).forEach(v => take(v.covers, { page: p.key, view: v.key })); });
  return out;
};
LO.excluded = id => Object.keys(LO.EXCLUDE).some(p => match(p, id));
// the parity report: commands with no way in and no reason; reasons and covers that name nothing; HI-RES pages with no
// LO-RES page; features whose page does not exist
LO.parity = () => {
  const ids = C.all().map(c => c.id), routes = LO.routes();
  const missing = ids.filter(id => !routes.has(id) && !LO.excluded(id));
  const stale = Object.keys(LO.EXCLUDE).filter(p => !ids.some(id => match(p, id)));
  const nothing = /** @type {string[]} */ ([]); LO.pages.forEach(p => /** @type {{ key: string, covers?: string[] }[]} */ ([{ key: '', covers: p.covers }]).concat(p.views || []).forEach(v => (v.covers || []).forEach(pat => { if (!ids.some(id => match(pat, id))) nothing.push(p.key + (v.key ? '/' + v.key : '') + ': ' + pat); })));
  const pages = V.pages.filter(p => !LO.pages.some(q => q.hi === p.key) && !LATER_PAGES[p.key]).map(p => p.key);
  const features = /** @type {any[]} */ ([]); Object.entries(LO.FEATURES).forEach(([hi, f]) => Object.entries(f).forEach(([name, where]) => { if (!LO.page(where) && !/ /.test(where)) features.push(hi + ': ' + name + ' -> ' + where); }));
  return { missing, stale, nothing, pages, features, routes };
};
// how to get to a page by touch: the commands a finger runs, in order (the touch walk follows them)
LO.navTo = (key, view) => {
  const p = LO.page(key); if (!p) return [];
  // (MORE's own list is no card of it, lo.card '': its rows, ABOUT and the start-up setting, are under the cards)
  const steps = /** @type {LoStep[]} */ (p.tab === 'more' ? [['lo.tab', { tab: 'more' }], ['lo.card', { card: key === 'more' ? '' : key }]] : [['lo.tab', { tab: key }]]);
  const vw = view && p.views ? p.views.find(v => v.key === view) : null;
  // (a linked view is reached from a button of its parent view: the parent first, unless the finger is there already)
  if (vw && vw.linked && vw.parent && LO.viewOf(key) !== view) steps.push(['lo.view', { page: key, v: vw.parent }]);
  if (view && p.views && p.views.length > 1) steps.push(['lo.view', { page: key, v: view }]);
  return steps;
};

// what a finger does before a command can run (a tool chosen, a thing made first): a path of [id, args], in order. The
// touch walk follows it for a command it has not reached by itself
const TABLE = [['op.kind', { type: 'TABLE' }], ['table.newCube', {}], ['table.use', {}]], LEG = TABLE.concat([['morph.aimPoint', {}]]);
const CHORD = [['chord.add', {}], ['chord.select', {}]]; // (a chord to open)
const DRUM = { track: 'drum' }, MONO = { track: 'mono' }, PITCHED = { track: 'pitched' }; // (the third: the kind of track it is done on)
const RESYNTH = [['op.select', { k: 0 }, PITCHED], ['op.kind', { k: 0, type: 'ADD' }, PITCHED], ['op.value', { k: 0, key: 'wave', value: 1 }, PITCHED]];
const ALL = [['roll.draw', {}, PITCHED], ['note.add', {}, PITCHED], ['sel.all', {}, PITCHED]], SUB = [['roll.sub', {}, PITCHED], ['sub.add', {}, PITCHED]], REC = [['perform.record', {}], ['perform.gesture', {}]];
LO.PATHS = Object.assign(LO.PATHS || {}, {
  'tutorial.start': [['help.chapter', {ch:'tutorials'}]],
  'tutorial.stop': [['tutorial.start', {key:'return'}]],
  'tutorial.skip': [['tutorial.start', {key:'return'}], ['help.chapter', {ch:'tutorials'}]],
  'cube.wander': TABLE, 'cube.path': TABLE, 'cube.rec': TABLE, 'paths.record': TABLE.concat([['op.value', { key: 'pos', value: 100 }]]), // (RETRACE: the point moved first)
  'morph.aimPoint': TABLE, 'morph.from': TABLE, 'morph.point': LEG, 'morph.leg': LEG, 'morph.time': LEG, 'morph.sync': LEG, 'morph.delLeg': LEG,
  'perform.clearLane': REC, 'perform.clearTrack': REC, 'insert.gate': [['insert.remove', {}], ['insert.add', { type: 'TRANCE GATE' }]], 'mix.smartClose': [['mix.smart', {}]], 'insert.remove': [['insert.add', {}]], 'follow.adopt': [['track.follow', { value: 0 }, PITCHED]], 'mix.smartUndo': [['mix.smart', {}]], 'band.pick': [['band.search', { value: '' }]], 'band.mixIn': [['band.search', { value: '' }]], 'band.play': [['band.search', { value: '' }]], 'band.undo': [['band.search', { value: '' }], ['band.newSong', {}]],
  'pad.mute': [['lo.tool', { value: 5 }, DRUM]], 'pad.solo': [['lo.tool', { value: 6 }, DRUM]],
  'preset.delete': [['sound.keep', {}], ['presets.kind', { v: 0 }]], 'edit.redo': [['edit.undo', {}]], 'drv.preset': [['drv.remove', {}]], 'drum.sound': [['lo.view', { page: 'notes', v: 'track' }, DRUM]],
  'chord.dup': CHORD, 'chord.remove': CHORD, 'chord.voicing': CHORD, 'chord.addBass': CHORD, 'chord.pedal': CHORD, 'chord.semitone': CHORD, 'chord.fifth': CHORD, 'chord.suggest': CHORD, 'chord.close': CHORD, 'chord.deg': CHORD, 'chord.root': CHORD, 'chord.q': CHORD, 'chord.inv': CHORD, 'chord.bass': CHORD, 'chord.beats': CHORD,
  'note.remove': [['roll.draw', {}, PITCHED], ['note.add', {}, PITCHED]], 'sound.edit': [['sound.add', {}]], 'sound.remove': [['sound.add', {}]], 'section.pc': [['sound.add', {}]],
  'cell.pad': [['track.remove', {}], ['track.add', { mode: 3 }]], // (a drum track's: the TRACK view on one)
  'step.tie': [['lo.tool', { value: 0 }, MONO]], 'step.slide': [['lo.tool', { value: 1 }, MONO]], 'step.accent': [['lo.tool', { value: 2 }, MONO]], 'step.pitch': [['lo.view', { page: 'notes', v: 'steps' }, MONO]], 'step.gate': [['lo.view', { page: 'notes', v: 'steps' }, MONO]],
  'drum.accent': [['lo.tool', { value: 0 }, DRUM], ['drum.hit', {}, DRUM], ['lo.tool', { value: 1 }, DRUM]], 'drum.accentStep': [['lo.tool', { value: 0 }, DRUM], ['drum.hit', {}, DRUM], ['lo.tool', { value: 2 }, DRUM]], 'drum.velocity': [['lo.tool', { value: 0 }, DRUM], ['drum.hit', {}, DRUM], ['lo.tool', { value: 3 }, DRUM]],
  'sel.toggle': [['roll.draw', {}, PITCHED], ['note.add', {}, PITCHED], ['roll.select', {}, PITCHED]], 'sub.add': [['roll.sub', {}, PITCHED]],
  'sample.use': [['sample.audition', {}]], 'sample.play': [['sample.audition', {}]], 'sample.chop': [['sample.audition', {}]], 'sample.toKit': [['sample.audition', {}]],
  'track.add': [['track.remove', {}]], 'track.addPreset': [['track.remove', {}]], 'track.dup': [['track.remove', {}]], // (a full song takes none: one away first)
  'table.delFrame': [['op.kind', { type: 'TABLE' }], ['table.new', {}], ['table.addFrame', {}]], 'table.dupFrame': [['op.kind', { type: 'TABLE' }], ['table.new', {}]], 'table.open': [['op.kind', { type: 'TABLE' }, PITCHED], ['op.kind', { type: 'SAMPLE' }, DRUM], ['lo.card', { card: 'table' }, DRUM]], // (a track with no wavetable: TABLE offers the ones that have one)
  'mod.src': [['mod.add', {}]], 'mod.dst': [['mod.add', {}]], 'mod.group': [['mod.add', {}]], 'mod.amt': [['mod.add', {}]], 'mod.remove': [['mod.add', {}]],
  'mix.slot': [['insert.add', {}]], 'insert.bypass': [['insert.add', {}]], 'insert.copy': [['insert.add', {}]], 'insert.move': [['insert.add', {}], ['insert.add', {}]], 'insert.type': [['insert.add', {}]],
  'fx.div': [['lo.fx', { k: 0 }], ['fx.type', { k: 0, value: 5 }], ['fx.sync', { k: 0 }]], 'table.moveFrame': [['op.kind', { type: 'TABLE' }], ['table.new', {}], ['table.addFrame', {}], ['table.frame', { f: 0 }]],
  'insert.prog': [['studio.put', { card: 0, tool: 0 }]],
  'insert.mix': [['insert.add', {}]], 'insert.mode': [['insert.remove', {}], ['insert.add', { type: 'MULTIMODE' }]],
  // the vintage sample path (section 62): a SAMPLE operator first; FIR ECHO's taps
  'insert.fir': [['insert.remove', {}], ['insert.add', { type: 'FIR ECHO' }]], 'sample.era': [['op.kind', { type: 'SAMPLE' }]], 'sample.interp': [['op.kind', { type: 'SAMPLE' }]],
  'sample.codec': [['op.kind', { type: 'SAMPLE' }]], 'sample.loopFind': [['sample.audition', {}]], 'sample.loopNext': [['sample.audition', {}], ['sample.loopFind', {}]],
  // the MXA-88 desk (section 35): a GROUP made first; a keyed insert; a pad's strip on a drum track; a mix kept as A
  'group.remove': [['group.add', {}]], 'group.rename': [['group.add', {}]], 'group.select': [['group.add', {}]], 'group.level': [['group.add', {}]], 'group.pan': [['group.add', {}]],
  'group.send': [['group.add', {}]], 'group.sendPre': [['group.add', {}]], 'group.mute': [['group.add', {}]], 'group.solo': [['group.add', {}]], 'group.eqOn': [['group.add', {}]], 'group.eq': [['group.add', {}]],
  'insert.key': [['insert.add', { type: 'COMPRESSOR' }]], 'insert.keyHp': [['insert.add', { type: 'COMPRESSOR' }]],
  'pad.level': [['track.select', {}, DRUM]], 'pad.pan': [['track.select', {}, DRUM]], 'pad.send': [['track.select', {}, DRUM]], 'pad.sendPre': [['track.select', {}, DRUM]], 'pad.eq': [['track.select', {}, DRUM]],
  'pad.eqOn': [['track.select', {}, DRUM]], 'pad.select': [['track.select', {}, DRUM]], 'pad.reset': [['track.select', {}, DRUM], ['pad.level', {}, DRUM]],
  'mix.abForget': [['mix.ab', { v: 1 }]], 'insert.param': [['insert.add', {}]], 'op.sample': [['op.kind', { type: 'SAMPLE' }]], 'op.table': [['op.kind', { type: 'TABLE' }]], 'op.morph': [['op.kind', { type: 'TABLE' }]],
  'op.morphMode': [['op.kind', { type: 'TABLE' }]], 'op.morphDepth': [['op.kind', { type: 'TABLE' }], ['op.morphMode', { value: 1 }]], 'op.morphAxis': [['op.kind', { type: 'TABLE' }], ['op.morphMode', { value: 1 }]], 'op.toTable': [['op.kind', { type: 'TABLE' }]],
  'table.morphTo': [['op.kind', { type: 'TABLE' }]], 'table.playFrom': [['op.kind', { type: 'TABLE' }]], 'table.drawFrame': [['op.kind', { type: 'TABLE' }]], 'table.aimAt': [['op.kind', { type: 'TABLE' }], ['table.aim', {}]],
  'lane.set': [['lane.tool', { v: 0 }]], 'lane.line': [['lane.tool', { v: 1 }]],
  // section 31: a drawn LFO's steps and its glide; ADDITIVE's partials (an OSC playing it first)
  'lfo.step': [['lfo.shape', { value: 11 }]], 'lfo.steps': [['lfo.shape', { value: 11 }]], 'lfo.glide': [['lfo.shape', { value: 12 }]],
  'op.partial': [['op.kind', { type: 'OSC' }], ['op.value', { key: 'wave', value: 28 }]],
  // (57.1) CHORUS tunes a unison: an operator that has one (FM) on a pitched track; (58) a GM program a pitched track's (its PRESETS list puts THE GM CARD in)
  'op.chorus': [['op.kind', { type: 'FM' }, PITCHED]], 'sound.gm': [['lo.view', { page: 'sound', v: 'main' }, PITCHED]],
  // (57.8) ADD on RESYNTH with a sample (which it analyses as it is given), then its partials kept
  // (all on operator A, so the operator shown is the one made ADD on RESYNTH; a sung sample, which it analyses as given)
  'op.resynth': RESYNTH, 'op.rsPartial': [...RESYNTH, ['op.sample', { k: 0, group: 'CHOIR AAH' }, PITCHED]],
  'lane.dst': [['lane.add', {}]], 'lane.on': [['lane.add', {}]], 'lane.play': [['lane.add', {}]], 'lane.remove': [['lane.add', {}]],
  'words.pron': [['words.edit', {}]], 'words.unpron': [['words.edit', {}], ['words.pron', {}]], 'note.lead': [['words.edit', {}]], 'note.word': [['words.edit', {}]], 'words.pick': [['words.edit', {}]], // (VOICE WORDS: a note picked, then its word)
});
['sel.delete', 'sel.copy', 'sel.cut', 'sel.dup', 'sel.flip', 'sel.reverse', 'sel.quantize', 'sel.split', 'sel.join', 'sel.velocity', 'sel.field', 'sel.nudge', 'sel.length', 'sel.move', 'sel.paste', 'sel.none'].forEach(id => { LO.PATHS[id] = LO.PATHS[id] || ALL; });
['sub.pick', 'sub.show', 'sub.addVar', 'sub.dupVar', 'sub.rep', 'sub.dissolve', 'sub.resize', 'sub.move'].forEach(id => { LO.PATHS[id] = LO.PATHS[id] || SUB; });
['sub.delVar', 'sub.moveVar'].forEach(id => { LO.PATHS[id] = LO.PATHS[id] || SUB.concat([['sub.addVar', {}]]); });
['mangle.select', 'mangle.bypass', 'mangle.left', 'mangle.right', 'mangle.remove', 'mangle.param', 'mangle.saveSet'].forEach(id => { LO.PATHS[id] = LO.PATHS[id] || [['mangle.add', {}], ['mangle.add', {}]]; });
// (an AUDIO track's edits want a take: one imported; an operator's tabs a pitched track's operator that sounds; the CUBE a
// pitched track)
const TAKE = [['track.mode', { v: 3 }], ['audio.import', {}]];
['audio.select', 'audio.selectAll', 'audio.edit', 'audio.trim', 'audio.cube'].forEach(id => { LO.PATHS[id] = LO.PATHS[id] || TAKE; });
LO.PATHS['audio.selectNone'] = TAKE.concat([['audio.selectAll', {}]]);
LO.PATHS['audio.untrim'] = TAKE.concat([['audio.selectAll', {}], ['audio.trim', {}]]);
LO.PATHS['audio.effect'] = TAKE.concat([['audio.fx', { value: 3 }]]);
LO.PATHS['op.tab'] = LO.PATHS['op.tab'] || [['op.kind', { type: 'SAMPLE' }, PITCHED]];
LO.PATHS['table.cube'] = LO.PATHS['table.cube'] || [['lo.view', { page: 'table', v: 'frames' }, PITCHED]];
LO.PATHS['table.back'] = LO.PATHS['table.back'] || [['lo.view', { page: 'table', v: 'frames' }, PITCHED]];
// a set of the song's own to delete: the first there is, chosen; else a new one (with 64 sets, no room for one)
Object.defineProperty(LO.PATHS, 'table.delete', { enumerable: true, configurable: true, get: () => { const sets = window.S88D.tableSets(window.S88.song), u = sets.findIndex(x => !x.rom);
  return /** @type {LoStep[]} */ (u >= 0 ? [['table.set', { value: u }]] : [['table.new', {}]]); } });
LO.pathOf = id => LO.PATHS[id] || null;
})();
