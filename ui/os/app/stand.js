// The song keeps its instruments. A seat (stands) sends sound and keys to a body.
// A player created for a Room piece (host stand) supplies keys alone.
(function () {
'use strict';
const { S88: M, S88C: C, S88App: A, S88Ops: O, S88Edits: E } = /** @type {any} */ (window), T = /** @type {any} */ (window).S88Tabletop;
const msg = /** @type {any} */ (window).S88L10n.t, ID = 'stand', icon = 'fx:MODLAB';

/** what can be played by a track's notes, in the order it is offered */
const PLAYED = [...new Set(['piano', 'clavinet', 'trumpet', 'flugelhorn', 'cornett', 'trombone', 'horn', 'tuba', 'bagpipe-trumpet', 'clarinet', 'saxophone', 'cello', 'guitar', 'snare', 'kick', 'marimba', 'vibraphone', 'harp', 'gong', 'chimes', 'tongues', 'springdrum', 'pipes', 'plate', 'ball', 'airbed', 'pane', 'prism', 'lens', 'mirror', 'glasswheel', 'kaleidoscope', 'automaton', 'robot', ...T.THINGS.filter((/** @type {any} */ k) => k.keys).map((/** @type {any} */ k) => k.id)])], SYNTH = 'synth', SPEAKER = 'speaker';
/** a track is put at the thing its name, its sound or its kit is most like */
const LIKE = /** @type {[RegExp, string][]} */ ([[/TROMB|BRASS/, 'trombone'], [/BAGPIPE/, 'bagpipe-trumpet'], [/TRUMP/, 'trumpet'], [/FLUGEL/, 'flugelhorn'], [/CORNET/, 'cornett'], [/TUBA/, 'tuba'], [/HORN/, 'horn'], [/SAX/, 'saxophone'], [/CLARI|OBOE|FLUTE|REED|WOODW/, 'clarinet'], [/CLAV|HARPSI/, 'clavinet'], [/VIBR|VIBES/, 'vibraphone'], [/MARIM|XYLO|KALIM|MALLET/, 'marimba'],
  [/CELLO|VIOL|BASS|STRING|BOW/, 'cello'], [/GUIT|LUTE|BANJO|UKU/, 'guitar'], [/HARP/, 'harp'], [/GONG|TAM/, 'gong'], [/CHIME|BELL/, 'chimes'], [/SNARE|DRUM|KIT|BEAT/, 'snare']]);
/** all 128 General MIDI programs -> their Room body (ui/table/gm-room.json) */
const GM_ROOM = ['piano','upright-piano','electric-grand','upright-piano','tine-piano','synth','harpsichord','clav',
  'celesta','glockenspiel','music-box','concert-vibraphone','marimba','xylophone','tubular-bells','dulcimer',
  'tonewheel-organ','tonewheel-organ','tonewheel-organ','pipe-organ','harmonium','accordion','harmonica','bandoneon',
  'nylon-guitar','steel-guitar','electric-guitar','electric-guitar','electric-guitar','overdriven-guitar','overdriven-guitar','electric-guitar',
  'upright-bass','finger-bass','finger-bass','fretless-bass','finger-bass','finger-bass','synth','synth',
  'violin','viola','cello','double-bass','violin','violin','pedal-harp','kettle',
  'violin','violin','synth','synth','choristers','choristers','synth','orchestra-box',
  'trumpet','trombone','tuba','muted-trumpet','horn','trumpet','synth','synth',
  'soprano-sax','saxophone','tenor-sax','baritone-sax','oboe','english-horn','bassoon','clarinet',
  'piccolo','flute','recorder','pan-pipes','blown-bottle','shakuhachi','whistle','ocarina',
  'synth','synth','synth','synth','synth','synth','synth','synth',
  'synth','synth','synth','synth','synth','synth','synth','synth',
  'synth','synth','synth','synth','synth','synth','synth','synth',
  'sitar','banjo','shamisen','koto','kalimba','bagpipe','fiddle','shehnai',
  'crotales','agogo','steel-pan','woodblock','taiko','melodic-tom','synth','crash',
  'fret-hand','breath-mouth','conch','bird','telephone','helicopter','applause-hands','blast-barrel'];
const OPTICAL = new Set(['pane','prism','lens','mirror','glasswheel','kaleidoscope','screen','monitor','videosynth']);
// Check all sounding layers before using a GM name. Edited tracks can retain the old name.
const programs = new Map(T.THINGS.filter((/** @type {any} */ k) => k.gm).map((/** @type {any} */ k) => [k.gm[0], k]));
/** an instrument of the kit that stands in the Room under another name (docs/INSTRUMENT-COVERAGE.md); the others have their own */
const NAMED = /** @type {Record<string, string>} */ ({ 'alto-sax': 'saxophone', 'brass-section': 'trumpet', 'clav-keys': 'clav', 'concert-grand': 'piano', 'distortion-guitar': 'overdriven-guitar',
  'drawbar-organ': 'tonewheel-organ', 'french-horn': 'horn', 'guitar-harmonics': 'electric-guitar', 'honky-tonk-piano': 'upright-piano', 'kettle-drum': 'kettle', 'muted-guitar': 'electric-guitar',
  'percussion-organ': 'tonewheel-organ', 'picked-bass': 'finger-bass', 'popped-bass': 'finger-bass', 'rock-organ': 'tonewheel-organ', 'slap-bass': 'finger-bass' });
const programBody = (/** @type {any} */ tr) => {
  if (!tr || tr.mode === 3 || (tr.host && tr.host.id !== ID) || !tr.patch) return;
  const prog = window.S88GmTable?.programOf(tr.patch), its = tr.patch.instrument?.id;
  if (its) { const k = programs.get(prog)?.id || NAMED[its] || its; if (T.kind(k)?.id === k) return k; }
  if (prog == null || prog < 0 || prog >= 128) return;
  const layers = M.layers(tr.patch).filter((/** @type {any} */ o) => o && o.type !== 'OFF' && o.level > 0);
  if (!layers.length) return;
  const k = programs.get(prog);
  if (k) {
    if (layers.map((/** @type {any} */ o) => o.type + ':' + o.wave).join('+') === k.gm[1]) return k.id;
    if (layers.length === 1 && (layers[0].type === 'BUILT' || layers[0].type === 'SAMPLE')) return k.id;
    return;
  }
  const fromModel = BODY[modelOf(tr)];
  if (fromModel) return fromModel;
  const id = GM_ROOM[prog];
  if (id && id !== SYNTH && T.kind(id) && !layers.every((/** @type {any} */ o) => o.type === 'OSC')) return id;
};
const likeOf = (/** @type {any} */ tr) => { if (!tr) return 'piano'; if (tr.mode === 3) return 'snare'; const body = patchBody(tr); if (body) return body; for (const w of [tr.name, tr.patch?.name]) { const x = LIKE.find(q => q[0].test(String(w || '').toUpperCase())); if (x) return x[1]; } return 'piano'; };

const room = (/** @type {any} */ s) => s.tracks.findIndex((/** @type {any} */ x) => x.host?.id === T.ID);
const read = (/** @type {any} */ s) => { const t = room(s); return t < 0 ? null : T.state(s.tracks[t].host.state, T.loop(s)); };
const slotAt = (/** @type {any} */ s, /** @type {number} */ t) => (s.tracks[t]?.host?.id === ID ? s.tracks[t].host.state?.slot ?? -1 : s.tracks[t]?.stands ?? -1);
const { away, disconnect, roomBus } = E;
/** @param {any} s @param {number} k */
const leave = (s,k) => [away(s,k),...disconnect(s,k),O.set(['tracks',k,'detached'],1)];
/** the tracks that play what is at a slot @param {any} s @param {number} slot @returns {number[]} */
const at = (s, slot) => s.tracks.map((/** @type {any} */ _, /** @type {number} */ k) => k).filter((/** @type {number} */ k) => slotAt(s, k) === slot);
const stands = (/** @type {number} */ slot, /** @type {any} */ name, start = '') => ({ id: ID, v: 1, name: String(name).slice(0, 24), notes: 'KEYS', state: { slot, body: true, ...(start ? { start } : {}) } });
/** @param {Song} s @param {number} t @param {number} slot @param {TableState | null} table */
function seatTrack(s,t,slot,table) {
  const path = ['tracks',t], tr = s.tracks[t];
  const x = table && T.at(table,slot);
  if (x && (['robot','automaton'].includes(x.kind) || OPTICAL.has(x.kind) ||
      table.strings.some((/** @type {TableString} */ cord) => (cord[0] === slot && T.at(table,cord[2])?.kind !== 'out') || cord[2] === slot)))
    return [...((tr?.stands ?? -1) >= 0 ? [away(s,t)] : []), O.set([...path,'host'], stands(slot,T.called(table,x)))];
  return [...(tr?.host?.id === ID ? [O.set([...path,'host'], null)] : []),
    O.set([...path,'stands'], slot)];
}
/** @param {string} kind */
function unity(kind) {
  /** @type {Record<string,number>} */
  const set = {};
  for (const d of T.kind(kind).dials)
    if (['LOUD','LEVEL'].includes(d.id) && d.rest !== 50) set[d.id] = 50;
  return set;
}
/** the tracks that stand where there is nothing any more play their own sound again. next: the Table as it will be, or null @param {any} s @param {any} next @returns {any[]} */
const left = (s,next) => next ? s.tracks.flatMap((/** @type {any} */ _, /** @type {number} */ k) => {
  const q = slotAt(s,k);
  return q >= 0 && !T.at(next,q) ? leave(s,k) : [];
}) : E.leaveRoom(s);

/** Aim a vocal section towards the centre of the overview @param {number} x @param {number} y */
const towardsListener = (/** @type {number} */ x, /** @type {number} */ y) => Math.round(Math.atan2(850-y,-x)*180/Math.PI);
/** @param {number} x @param {number} y */
const toEars = (x, y) => Math.round(Math.atan2(230 - y, -x) * 180 / Math.PI);
// ---- a synth: how large its rack is, so that a song says the same with a page or without one. The body is ui/room/synth-look.js's, and fitted to it
/** an instrument in one piece: its case in cm, as its body is made. `node tests/table/synth-size.test.mjs --write` writes it; one that is not here yet goes by its page */
const WIDE = /** @type {Record<string, number>} */ ({ cabinet: 134, hundred: 145 });
const SIZE = /** @type {Record<string, number[]>} */ ({basement:[66.6,42.8,13], bellwether:[66,42.4,14.4], brigade:[66,42.4,14.4], chandelier:[118.7,74.5,37.8], cricket:[118.7,74.3,38.3], dronelab:[73.7,70.1,21.7], fieldcase:[126.8,71.7,35.6], machinebuilder:[66,49.7,16.7], walnut:[89,66.2,36.8], orrery:[129.5,88.5,48.1], promenade:[118.7,74.5,37.9], quintet:[129.5,64.6,36], roundelay:[66,42.4,14.4], k5:[41.2,38.3,17.7], cz101:[41.2,38.3,17.7], dx7:[41.2,38.3,17.8], solina:[41.2,38.3,17.5], juno60:[41.2,38.3,17.5], mellotron:[41.2,38.3,17.7], ondes:[43.3,40.7,19.1], ppg:[41.2,38.3,17.8], radiophonic:[41.2,38.3,18.3], sampler:[66,49.6,16.8], system55:[41.2,38.3,18], theremin:[44.8,40.7,18.9], tonewheel:[41.2,38.3,17.6], vcs3:[41.2,38.3,17.7], prophetvs:[41.2,38.3,17.8], sextant:[66,42.4,14.9], silverfish:[40.7,26.2,10.7], snapper:[66,42.4,14.7], spindrift:[66,42.4,14.4], eightyfive:[56.1,55.4,18.1], tandem:[118.7,74.3,37.4], taproot:[118.7,74.3,38.1], triphammer:[118.7,74.3,37.7], turnstile:[118.7,74.5,37.9], vespers:[118.7,74.5,37.9], wavecube:[55.6,40.5,14.7], west:[64.9,49.7,16.5], boom:[67.1,48.4,17.3], club:[67.1,49.4,17.7], mayfly:[67.7,55.4,17.4], sideboard:[67.1,54.5,18.8], jacquard:[67.1,47.1,18.1], glass:[67.1,54.5,18.8], cascade:[67.1,54.5,19.9]});
/** the case of a rack that is no such thing: modules in rows, on a slope that is the steeper the higher it is @param {any} g @returns {number[]} */
const caseOfModules = g => {
  const kind = String(g.nodes.find((/** @type {any} */ n) => n.face)?.face || '').split(':')[0], all = A.rackOf(g).modules, rows = 1 + Math.max(0, ...all.map((/** @type {any} */ m) => m.row | 0)), keys = all.some((/** @type {any} */ m) => /\bKEYBOARD\b/.test(m.name));
  // (a module of a cabinet or of the hundred is about as wide as the next; one of the others, as what is on it)
  const px = g.case ? 14.55 * g.case.hp : g.matrix ? 1370 : Math.max(...Array.from({ length: rows }, (_, k) => all.filter((/** @type {any} */ m) => (m.row | 0) === k).reduce((/** @type {number} */ w, /** @type {any} */ m) => w + (WIDE[kind] || (kind === 'west' ? 34 + 5.8 * (m.knobs.length + m.jacks.length) : 30 + 14 * m.knobs.length + 5 * m.jacks.length)), 0)));
  const cm = g.case ? 0.508 / 14.55 : 0.052, wide = px * cm, tall = (g.matrix ? 379 * rows - 12 : 384 * rows - 14) * cm, a = Math.min(1.28, 0.46 + tall * 0.013), long = tall + Math.min(5.8, wide * 0.13) + (keys ? 3.2 : 0.65), cheek = wide > 38 ? 1.55 : 0.55;
  return [wide + 2 * cheek, (keys ? 15.4 : 4.7) + long * Math.cos(a) + 6, (keys ? 5.65 : 4.6) + long * Math.sin(a) + 1.5];
};
const W = () => /** @type {any} */ (window).S88Wholes, HO = () => /** @type {any} */ (window).S88Hosts;
/** the instrument of track t that can stand there as itself: { graph } its rack, { machine } its drum machine, or null @param {any} s @param {number} t */
const rackAt = (s, t) => {
  const a = s.tracks[t] && s.tracks[t].host?.id !== ID ? HO()?.at(s, t) : null; if (!a) return null;
  if (a.kind === 'drums') { const machine = W().ALL.find((/** @type {any} */ w) => w.machine === a.machine.id); return machine ? { machine } : null; }
  const graph = a.kind === 'rack' && s.micro?.[a.design]?.graph; return graph ? { design: a.design, graph } : null;
};
/** its case: [wide, deep, high] in cm @param {any} s @param {number} t */
const caseOf = (s, t) => {
  const r = rackAt(s, t); if (!r) return null; const own = r.machine ? [{ whole: r.machine }] : r.graph.case || r.graph.matrix ? [] : W().list(r.graph), w = own.length === 1 ? own[0].whole : null;
  return (w ? SIZE[w.id] || [w.w * 0.055 + 3, w.h * 0.055 + 8, 17] : caseOfModules(r.graph)).map((/** @type {number} */ v) => Math.round(v * 10) / 10);
};

// ---- where a band stands: the piano behind, the rest before it, the pair of microphones in front of all
const ROOM = { w: 800, d: 600, h: 300, walls: 'WOOD', mix: 50 }, MICS = [[-34, 230, 150], [34, 230, 150]];
const SPOTS = /** @type {Record<string, number[]>} */ ({ piano: [40, -130], clavinet: [-200, -120], trombone: [-190, 40], trumpet: [-150, 100], flugelhorn: [-150, 160], cornett: [-210, 160], horn: [-260, -10], tuba: [-270, 90], clarinet: [-90, 110], cello: [-60, 40], guitar: [100, 120], snare: [200, 60], marimba: [220, -150], vibraphone: [230, 150] });
/** a table with nothing on it, and the room about it */
const empty = () => T.state({ from: 'KEYS', things: [], strings: [], mics: MICS, chosen: -1, room: ROOM });
/** what answers keys only when a switch of its own is on has it on when somebody plays it: pipes burn by themselves until then @param {any} q @param {number} slot */
const answers = (q, slot) => { const x = T.at(q, slot), d = T.kind(x.kind).dials.find((/** @type {any} */ o) => o.id === 'KEYS' && o.curve === 'switch'); return d && !(T.value(x, 'KEYS') > 0) ? /** @type {any} */ (T.acts.set(q, { slot, key: 'KEYS', value: 100 })) : q; };
/** the knob of a synth that a rod turns, if nobody has said another: how open its filter is @param {any} s @param {number} t */
const knobOf = (s, t) => (rackAt(s, t)?.graph && HO().params(s, t).find((/** @type {any} */ p) => !p.main && p.node && /CUTOFF/i.test(p.name))?.key) || '';
/** kind stood in the room: { next, slot } or { why } @param {any} s @param {string} kind @param {any} a @param {any} [more] what a synth has of its own: its case, a knob */
const stood = (s, kind, a, more) => {
  const spot = SPOTS[kind] || [0, 60], was = s || empty(), next = T.acts.add(was.room ? was : { ...was, room: ROOM }, { kind, x: a.x ?? spot[0], y: a.y ?? spot[1], turn: a.turn ?? (kind === SPEAKER ? toEars(a.x ?? spot[0], a.y ?? spot[1]) : PIPES.has(kind) ? towardsListener(a.x ?? spot[0],a.y ?? spot[1]) : undefined), ...more }, []);
  if (typeof next === 'string') return { why: next };
  const slot = next.things.at(-1).slot;
  // (untied: what a string leads to the song no microphone hears. And what the Table's own track plays, it still plays)
  return { slot, next: T.state({ ...answers(next, slot), strings: next.strings.filter((/** @type {any} */ q) => q[0] !== slot && q[2] !== slot), chosen: s && s.chosen >= 0 ? s.chosen : slot }) };
};
/** the Table's state set, on its track or on a new one that is the room's @param {any} s @param {any} next @returns {any[]} */
const kept = (s, next) => {
  const t = room(s); if (t >= 0) return [O.set(['tracks', t, 'host', 'state'], next)];
  return E.addTrack(s, { name: msg('stand-room').slice(0, 24), mode: 0, patterns: [E.newPattern('A', 16)], host: { id: T.ID, v: next.v, name: msg('stand-room').slice(0, 24), notes: 'KEYS', state: next } });
};
const full = (/** @type {any} */ s, /** @type {number} */ more) => s.tracks.length + more > A.maxTracks() ? msg('tabletop-why-tracks') : '';
/** why track t can play nothing in the room, '' if it can @param {any} s @param {number} t */
const cannot = (s, t) => {
  const x = s.tracks[t]; if (!x) return msg('tabletop-why-no-track');
  if (x.host?.id === T.ID) return msg('stand-why-room'); if (x.mode === 4) return msg('stand-why-audio'); if (x.freeze) return msg('print-frozen');
  return (x.playsInto ?? -1) >= 0 ? msg('stand-why-into') : '';
};

// ---- the whole arrangement, seated (docs/ROOM.md, "The arrangement in the room"). Like sits with like, in an arc, or in rows from the back to the front
/** the models that have a body in the room which sounds as they do, by the operator's kind and its wave */
const BODY = /** @type {Record<string, string>} */ ({ ...Object.fromEntries(T.THINGS.filter((/** @type {any} */ k) => k.sounds).map((/** @type {any} */ k) => [k.sounds, k.id])),
  'PIANO:0': 'piano', 'STRUCK:3': 'clavinet', 'STRUCK:6': 'marimba', 'BRASS:0': 'trumpet', 'BRASS:1': 'flugelhorn', 'BRASS:2': 'trombone', 'BRASS:3': 'horn', 'BRASS:4': 'tuba', 'BRASS:5': 'cornett', 'WIND:1': 'saxophone', 'WIND:8': 'clarinet', 'GUITAR:0': 'guitar', 'PHYS:11': 'cello' }); // (the harp of the Room is a wind harp, its chimes hang in the wind, and its vibraphone has six bars)
/** @type {[string, RegExp][]} */
const FAMILIES = [ // from the back to the front, and what a track in it is called. The machines are low, and in front their knobs are at hand
  ['drums', /DRUM|KIT|BEAT|PERC|SNARE|KICK|HAT|CYMB|CLAP|TOM\b|CONGA|BONGO|TABLA|SHAK|TAMB|TIMP/], ['mallets', /VIB|MARIM|XYLO|GLOCK|CELEST|BELL|CHIME|KALIM|GONG|MUSIC BOX/],
  ['brass', /BRASS|TRUMP|TROMB|HORN|TUBA|CORNET|FLUGEL/], ['winds', /FLUTE|OBOE|CLARI|SAX|BASSO|REED|WIND|PIPE|RECORDER|WHISTL/], ['keys', /PIANO|KEYS|ORGAN|CLAV|HARPSI|RHODES|TINE|ACCORD/],
  ['guitars', /GUIT|LUTE|BANJO|UKU|SITAR|OUD|KOTO|HARP|BASS|MANDO/], ['strings', /VIOL|CELLO|STRING|ARCO|FIDDLE|PIZZ/], ['voices', /VOICE|VOX|SING|CHOIR|SOPRAN|TENOR|ALTO|BARITONE|MEZZO|CONTRALTO|CHORUS/], ['machines', /$^/] ];
const KIN = /** @type {Record<string, string>} */ ({ PIANO: 'keys', BRASS: 'brass', WIND: 'winds', GUITAR: 'guitars', VOICE: 'voices', DRUM: 'drums', HAND: 'drums' }), GAP = 45, DEEPER = 60;
/** the one modelled sound a track plays, as KIND:WAVE, or '' @param {any} tr */
const modelOf = tr => { const on = M.layers(tr?.patch).filter((/** @type {any} */ o) => o && o.type !== 'OFF' && o.level > 0); return tr && tr.mode !== 3 && (!tr.host || tr.host.id === ID) && on.length === 1 ? on[0].type + ':' + (on[0].wave | 0) : ''; };
// The suggested seat and stand.all use the same match, including hand-built bodies.
/** The loudest layer decides who stands here. A soft tone can sit under a choir.
 * @param {Track} tr */
const lead = tr => {
  let best;
  for (const o of M.layers(tr.patch))
    if (o && o.type !== 'OFF' && o.level > (best?.level ?? 0)) best = o;
  return best;
};
/** @param {number} slot */
const figure = slot => {
  const track = M.song?.tracks.find((/** @type {Track} */ tr) => tr.stands === slot);
  const o = track && lead(track);
  if (o?.type !== 'VOICE') return;
  if (o.voiceType === 4) return 6; // the vocoder
  return o.engine === 6 && M.SINGERS[o.singer] ? o.singer : [5,3,2,0][o.voiceType] ?? (M.singsLow(o) ? 4 : 0);
};
/** @param {number} slot */
const chorus = slot => {
  const tr = M.song?.tracks.find((/** @type {Track} */ t) => t.stands === slot);
  const o = tr && lead(tr);
  if (o?.type === 'SAMPLE') return [7,7,7];
  if (!o || o.type !== 'VOICE' || o.mixed) return [2,3,0];
  const id = figure(slot);
  if (id === 6) return [6,6,6];
  if (id == null) return [2,3,0];
  const section = id >= 3 ? [3,4,5] : [0,1,2];
  return [section[(id+2)%3],id,section[(id+1)%3]];
};
/** A singing track keeps its acoustic shell when the range changes. @param {Track | null | undefined} tr */
const singerBody = tr => {
  if (!tr?.patch || tr.mode === 3 || (tr.host && tr.host.id !== ID)) return;
  const o = lead(tr);
  if (o?.type === 'SAMPLE' && /^(CHOIR AAH|VOICE OOH)/i.test(o.sample)) return 'choristers';
  if (o?.type !== 'VOICE') return;
  if (o.choir > 1) return 'choristers';
  return M.singsLow(o) ? 'baritone' : 'singer';
};
const patchBody = (/** @type {any} */ tr) => programBody(tr) || singerBody(tr) || BODY[modelOf(tr)];
const bodyOf = (/** @type {any} */ s, /** @type {number} */ t) => rackAt(s, t) ? SYNTH : patchBody(s.tracks[t]) || SPEAKER;
const familyOf = (/** @type {any} */ s, /** @type {number} */ t) => {
  const tr = s.tracks[t], named = String(tr.name || '').toUpperCase(), said = String(tr.patch?.name || '').toUpperCase(), kin = KIN[modelOf(tr).split(':')[0]];
  if (rackAt(s, t)) return tr.mode === 3 ? 'drums' : 'machines'; if (tr.mode === 3) return 'drums';
  if (kin === 'voices' || singerBody(tr)) return 'voices';
  return (FAMILIES.find(q => q[1].test(named)) || FAMILIES.find(q => q[1].test(said)))?.[0] || kin || 'machines';
};
// A second sequencer hand plays another body through its cable.
const autoHands = (/** @type {any} */ table) => new Set(table?.things
  .filter((/** @type {any} */ o) => o.seq?.auto).map((/** @type {any} */ o) => o.seq.track));
/** where every track that has no place yet will stand: [{ t, kind, family, x, y, w, d }]. All in one shallow arc where six metres hold them;
 *  or else in rows as long as one another, each behind the gaps of the one before it @param {any} s */
const seats = s => {
  const table = s.tracks[room(s)]?.host.state;
  const hands = autoHands(table);
  const order = FAMILIES.map(q => q[0]), free = s.tracks.map((/** @type {any} */ _, /** @type {number} */ t) => t).filter((/** @type {number} */ t) => !hands.has(t) && !s.tracks[t].detached && !cannot(s, t) && slotAt(s, t) < 0 && (s.tracks[t].level ?? 80) > 0); // (one whose fader is shut is heard from its own place when it is opened)
  const all = free.map((/** @type {number} */ t) => {
    const kind = bodyOf(s, t), k = T.kind(kind), [a, b] = kind === SYNTH ? caseOf(s, t) || k.size : k.size, side = k.faces === 90 || k.faces === 270;
    return { t, kind, family: familyOf(s, t), w: (side ? b : a) + (kind === SYNTH ? 46 : 0), d: side ? a : b, x: 0, y: 0 };
  }).sort((/** @type {any} */ a, /** @type {any} */ b) => order.indexOf(a.family) - order.indexOf(b.family) || a.t - b.t);
  const long = all.reduce((/** @type {number} */ n, /** @type {any} */ q) => n + q.w + GAP, 0), many = Math.max(1, Math.ceil(long / 640)), rows = /** @type {any[][]} */ (Array.from({ length: many }, () => []));
  let far = 0; for (const q of all) { rows[Math.min(many - 1, Math.floor((far + q.w / 2) / long * many))].push(q); far += q.w + GAP; }
  // Keep a vocal section together across the stage. In particular, a
  // wide choir in front can hide a soloist in the next row.
  const voices = all.filter((/** @type {{ kind: string; w: number }} */ q) => PIPES.has(q.kind));
  if (many > 1 && voices.length && voices.reduce((/** @type {number} */ n, /** @type {{w:number}} */ q) => n+q.w+GAP,0) <= 1120) {
    const others = rows.map(row => row.filter(q => !PIPES.has(q.kind))).filter(row => row.length);
    rows.splice(0, rows.length, ...others, voices);
  }
  let y = table ? -220 : 60; // (its front edge. Beside a room that is there already: behind it)
  for (const [i, row] of [...rows.entries()].reverse()) {
    if (!row.length) continue; const wide = row.reduce((a, q) => a + q.w + GAP, -GAP), deep = Math.max(...row.map(q => q.d)), off = (rows.length - 1 - i) % 2 ? (row[0].w + GAP) / 2 : 0; let x = off - wide / 2, back = 0;
    for (const q of row) { q.x = Math.round(x + q.w / 2); const bow = 70 * (1 - (2 * (q.x - off) / Math.max(wide, 400)) ** 2); back = Math.max(back, bow); q.y = Math.round(y - deep / 2 - bow); x += q.w + GAP; }
    // The broad foot and the raised instrument occupy different parts of
    // the view. Stagger the row where the instruments clear the one ahead.
    const front = rows[i+1];
    if (front?.length && [...row,...front].some(q => T.kind(q.kind).holder)) {
      const profile = (/** @type {any} */ q) => {
        const k = T.kind(q.kind), h = k.size[2];
        const middle = k.holder ? k.near.at[1] : h/2;
        // The same 23° view, 8.5 m back, as tools/holder-proof.mjs.
        const scale = 850/(850-.92*(q.y+145)-.39*(middle-80));
        return { x:q.x*scale, y:(middle-.42*(q.y+145)-80)*scale, scale,
          w:(q.w+5)*scale, h:(k.holder ? k.near.high : h)*scale };
      };
      const ahead = front.map(profile), behind = row.map(profile);
      const offset = (/** @type {number} */ j, dx=0, gap=0) => Math.round(dx+gap*(j-(row.length-1)/2));
      const overlap = (dx=0, gap=0) => {
        let area = 0;
        for (const [j,b] of behind.entries()) {
          const d = offset(j,dx,gap);
          area += .04*d*d;
          for (const a of ahead) {
            const w = (a.w+b.w)/2-Math.abs(a.x-b.x-d*b.scale);
            const h = (a.h+b.h)/2-Math.abs(a.y-b.y);
            if (w>0 && h>0) area += Math.min(w,a.w,b.w)*Math.min(h,a.h,b.h);
          }
        }
        return area;
      };
      let shift = 0, extra = 0, best = overlap();
      for (let gap=0; gap<=40 && best>0; gap+=5) for (let dx=-80; dx<=80; dx+=5) {
        const score = overlap(dx,gap);
        if (score < best) { shift = dx; extra = gap; best = score; }
      }
      for (const [j,q] of row.entries()) q.x += offset(j,shift,extra);
    }
    y -= deep + back + DEEPER + 62;
  }
  return rows.flat();
};
/** the room made as large as they need, with floor enough before them to stand back and see them all @param {any[]} plan @param {any} was */
const roomFor = (plan, was) => {
  const wide = 2 * Math.max(...plan.map(p => Math.abs(p.x) + p.w / 2)), back = Math.max(...plan.map(p => p.d / 2 - p.y)), front = Math.max(...plan.map(p => p.d / 2 + p.y));
  return { ...was, w: Math.round(Math.min(4000, Math.max(was.w, wide + 160))), d: Math.round(Math.min(4000, Math.max(was.d, 2 * back + 140, 2 * (front + 0.62 * wide)))) };
};
// A machine follows a mixer socket, including the lab type so a replacement
// of a different kind cannot inherit the old face.
// Signal-flow bus ordering: a bus feeding another bus (via out or sends) comes before it.
/** @param {Song} s @returns {number[]} */
function busOrder(s) {
  const buses = s.buses || [], n = buses.length;
  /** @type {number[]} */
  const order = [];
  const done = new Set(), seen = new Set();
  const visit = (/** @type {number} */ g) => {
    if (done.has(g) || seen.has(g) || g < 0 || g >= n) return;
    seen.add(g);
    for (let k = 0; k < n; ++k) {
      if (k === g || done.has(k)) continue;
      const b = buses[k];
      if (!b) continue;
      if ((b.out || 0) === g + 1 || (b.sends?.[g] || 0) > 0) visit(k);
    }
    seen.delete(g);
    done.add(g);
    order.push(g);
  };
  for (let g = 0; g < n; ++g) visit(g);
  return order;
}
/** Labs ordered by flow of sound (pads -> track chain -> buses in signal flow order -> master chain). @param {any} s */
const labs = s => {
  const found = /** @type {any[]} */ ([]);
  const row = (/** @type {any} */ q, /** @type {any} */ at, /** @type {string} */ id) => {
    for (const [slot, x] of (q?.inserts || []).entries()) {
      const lab = M.LABS[x?.type];
      if (lab) found.push({ insert: id + '.' + slot + '.' + x.type, x,
        args: { ...at, slot }, name: at.pad == null ? q.name || msg('daw-master')
          : s.tracks[at.t].name + ' · ' + A.padName(s.tracks[at.t], at.pad), order: found.length });
    }
  };
  s.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ t) => {
    tr.kit?.forEach((/** @type {any} */ drum, /** @type {number} */ pad) =>
      row(drum?.strip, { t, pad }, 't' + t + 'p' + pad));
    row(tr, { t }, 't' + t);
  });
  for (const g of busOrder(s)) row(s.buses[g], { g }, 'g' + g);
  row(s.mix, { g: -1 }, 'master');
  return found;
};
/** Sort key for an insert address string (`t0p1.0.FUZZLAB`, `t0.1.DELAYLAB`, `g0.0.VERBLAB`, `master.0.LIMITLAB`) in signal-flow order.
 * @param {Song} _s @param {string | undefined} insert @param {Map<number, number>} busRank @returns {[number, number, number, number]} */
function chainKey(_s, insert, busRank) {
  const m = /^(?:t(\d+)(?:p(\d+))?|g(\d+)|(master))\.(\d+)\./.exec(String(insert || ''));
  if (!m) return [9, 0, 0, 0];
  const slot = +(m[5] ?? 0);
  if (m[4]) return [3, 0, 0, slot]; // master last
  if (m[3] != null) return [2, busRank.get(+m[3]) ?? +m[3], 0, slot]; // buses in flow order
  const t = +(m[1] ?? 0);
  if (m[2] != null) return [0, t, +m[2], slot]; // pads before track
  return [1, t, 0, slot];
}
/** @param {[number, number, number, number]} a @param {[number, number, number, number]} b */
function compareKeys(a, b) {
  for (let i = 0; i < 4; ++i) if (a[i] !== b[i]) return (a[i] ?? 0) - (b[i] ?? 0);
  return 0;
}
/** Place newly added Lab machines in a tidy console-height rack/desk beside the console
 *  in signal-flow chain order without ever moving existing hand-placed Labs.
 *  @param {Song} s @param {TableState | null | undefined} table @param {Set<number> | number[] | null} [onlySlots] */
function arrangeLabs(s, table, onlySlots = null) {
  if (!table?.things) return table;
  const allow = onlySlots ? (onlySlots instanceof Set ? onlySlots : new Set(onlySlots)) : null;
  if (allow && !allow.size) return table;
  const machines = table.things.filter((/** @type {TableThing} */ q) => q.kind === 'machine' && (!allow || allow.has(q.slot)));
  if (!machines.length) return table;
  const rank = new Map(busOrder(s).map((g, i) => [g, i]));
  const ordered = machines.slice().sort((/** @type {TableThing} */ a, /** @type {TableThing} */ b) =>
    compareKeys(chainKey(s, typeof a.insert === 'string' ? a.insert : '', rank), chainKey(s, typeof b.insert === 'string' ? b.insert : '', rank)) || a.slot - b.slot);
  const desk = table.things.find((/** @type {TableThing} */ q) => q.kind === 'desk');
  const pitch = 70, rowDepth = 82; // 66 cm panel + 4 cm walnut seam
  const bankY = desk ? desk.y : 186;
  const bankTurn = desk ? desk.turn : 0;
  // Sit beside the console on its left (clear of stereo mics at x=-34..+34, y=230), flowing left-to-right into the desk.
  const rightEdge = desk ? Math.min(desk.x - deskWidth(s) / 2 - 14, -76) : Math.round(ordered.length * pitch / 2);
  const perRow = Math.min(ordered.length, ordered.length <= 5 ? ordered.length : Math.ceil(ordered.length / 2));
  const moveIds = new Set(ordered.map((/** @type {TableThing} */ m) => 'g' + m.slot));
  const occupied = T.bodies(table, T.loop(s)).filter((/** @type {TableBody} */ b) => !moveIds.has(b.id));
  const Solid = typeof S88TableSolid !== 'undefined' ? S88TableSolid : undefined;
  /** @type {Map<number, { x: number; y: number; turn: number }>} */
  const spots = new Map();
  let minX = Infinity, maxY = -Infinity;

  // Build candidate slots in signal-flow left-to-right order; skip any slot occupied by existing/hand-placed things.
  const rowsToTry = Math.max(4, Math.ceil(ordered.length / Math.max(1, perRow)) + 2);
  const colsToTry = Math.max(perRow, 8);
  const tryCols = ordered.length <= 5 ? ordered.length : perRow;
  // First try the canonical compact block (same coordinates as fresh stand.all)
  /** @type {Array<[number, number]>} */
  const canonical = [];
  for (let idx = 0; idx < ordered.length; ++idx) {
    const r = Math.floor(idx / tryCols);
    const inRow = Math.min(tryCols, ordered.length - r * tryCols);
    const col = idx - r * tryCols;
    canonical.push([Math.round(rightEdge - 33 - (inRow - 1 - col) * pitch), Math.round(bankY - r * rowDepth)]);
  }
  const candFits = (/** @type {TableThing} */ m, /** @type {number} */ x, /** @type {number} */ y, /** @type {TableBody[]} */ against) =>
    !Solid || Solid.clear({ id: 'g' + m.slot, x, y, turn: bankTurn, solids: T.solidsOf(m) }, against);
  const canUseCanonical = ordered.every((/** @type {TableThing} */ m, idx) => {
    const pt = canonical[idx];
    return pt ? candFits(m, pt[0], pt[1], occupied) : false;
  });

  if (canUseCanonical) {
    ordered.forEach((/** @type {TableThing} */ m, idx) => {
      const pt = canonical[idx];
      if (!pt) return;
      const [x, y] = pt;
      minX = Math.min(minX, x - 35);
      maxY = Math.max(maxY, y);
      spots.set(m.slot, { x, y, turn: bankTurn });
    });
  } else {
    // Expand outward row by row from the console's left edge, picking the first free spot for each new Lab.
    /** @type {Array<[number, number]>} */
    const grid = [];
    for (let r = 0; r < rowsToTry; ++r) {
      const y = Math.round(bankY - r * rowDepth);
      for (let col = 0; col < colsToTry; ++col) {
        grid.push([Math.round(rightEdge - 33 - col * pitch), y]);
      }
    }
    /** @type {TableBody[]} */
    const taken = occupied.slice();
    for (const m of ordered) {
      /** @type {[number, number] | null} */
      let chosen = null;
      for (const [x, y] of grid) {
        if (candFits(m, x, y, taken)) { chosen = [x, y]; break; }
      }
      if (!chosen && Solid) {
        chosen = Solid.near({ id: 'g' + m.slot, x: Math.round(rightEdge - 33), y: Math.round(bankY), turn: bankTurn, solids: T.solidsOf(m) }, taken, [], 4);
      }
      const [x, y] = chosen || [m.x, m.y];
      minX = Math.min(minX, x - 35);
      maxY = Math.max(maxY, y);
      spots.set(m.slot, { x, y, turn: bankTurn });
      taken.push({ id: 'g' + m.slot, x, y, turn: bankTurn, solids: T.solidsOf(m) });
    }
  }
  let changed = false;
  const things = table.things.map((/** @type {TableThing} */ q) => {
    const at_ = spots.get(q.slot);
    if (!at_) return q;
    if (q.x === at_.x && q.y === at_.y && q.turn === at_.turn) return q;
    changed = true;
    return { ...q, x: at_.x, y: at_.y, turn: at_.turn };
  });
  let roomBox = table.room;
  if (roomBox && Number.isFinite(minX)) {
    const needW = Math.round(Math.min(4000, Math.max(roomBox.w, (-minX + 68) * 2)));
    const needD = Math.round(Math.min(4000, Math.max(roomBox.d, (Math.max(bankY, maxY) + 150) * 2)));
    if (needW > roomBox.w || needD > roomBox.d) { roomBox = { ...roomBox, w: needW, d: needD }; changed = true; }
  }
  return changed ? T.state({ ...table, room: roomBox, things }, T.loop(s)) : table;
}
/** Reorder only the Labs already standing in the console bank row when insert order changes;
 *  hand-placed Labs elsewhere in the room stay exactly where they were put. @param {Song} s @param {TableState | null | undefined} table */
function reorderBankLabs(s, table) {
  if (!table?.things) return table;
  const desk = table.things.find((/** @type {TableThing} */ q) => q.kind === 'desk');
  const bankY = desk ? desk.y : 186;
  const bankTurn = desk ? desk.turn : 0;
  const rightEdge = desk ? Math.min(desk.x - deskWidth(s) / 2 - 14, -76) : 350;
  const bankLabs = table.things.filter((/** @type {TableThing} */ q) =>
    q.kind === 'machine' && q.turn === bankTurn && q.x <= rightEdge &&
    q.y <= bankY + 1 && Math.abs(((bankY - q.y) % 82 + 82) % 82) < 1.5);
  if (bankLabs.length < 2) return table;
  const rank = new Map(busOrder(s).map((g, i) => [g, i]));
  const ordered = bankLabs.slice().sort((/** @type {TableThing} */ a, /** @type {TableThing} */ b) =>
    compareKeys(chainKey(s, typeof a.insert === 'string' ? a.insert : '', rank), chainKey(s, typeof b.insert === 'string' ? b.insert : '', rank)) || a.slot - b.slot);
  const coords = bankLabs.map((/** @type {TableThing} */ m) => ({ x: m.x, y: m.y, turn: m.turn }))
    .sort((a, b) => (b.y - a.y) || (a.x - b.x));
  /** @type {Map<number, { x: number; y: number; turn: number }>} */
  const spots = new Map();
  ordered.forEach((/** @type {TableThing} */ m, i) => { const c = coords[i]; if (c) spots.set(m.slot, c); });
  let changed = false;
  const things = table.things.map((/** @type {TableThing} */ q) => {
    const at_ = spots.get(q.slot);
    if (!at_ || (q.x === at_.x && q.y === at_.y)) return q;
    changed = true;
    return { ...q, x: at_.x, y: at_.y };
  });
  return changed ? T.state({ ...table, things }, T.loop(s)) : table;
}
// Use the same address maps as lanes and controllers, before indices
// change. Both edits belong to the command that moved or removed the lab.
/** @param {any} s @param {(a:any) => any} map @returns {Op[]} */
function followLabs(s, map) {
  const t = room(s), state = s.tracks[t]?.host?.state;
  if (!state?.things?.some((/** @type {any} */ q) => q.insert)) return [];
  const sockets = new Map(labs(s).map(l => [l.insert,l]));
  let next = state;
  for (const q of state.things) {
    const lab = sockets.get(q.insert);
    if (!lab) continue;
    const a = map(lab.args);
    if (!a || a.slot < 0 || a.t < 0) {
      next = T.acts.take(next,q);
      continue;
    }
    const id = a.t != null ? 't'+a.t+(a.pad == null ? '' : 'p'+a.pad)
      : a.g < 0 ? 'master' : 'g'+a.g;
    const insert = id+'.'+a.slot+'.'+lab.x.type;
    if (insert !== q.insert) next = { ...next, things:next.things.map((/** @type {any} */ o) =>
      o.slot === q.slot ? { ...o,insert } : o) };
  }
  if (next !== state) next = reorderBankLabs(s, next);
  return next === state ? [] : kept(s,next);
}
/** @param {any} s */
const deskWidth = s => 24 + 32 * Math.min(6, Math.max(3,
  Math.ceil((s.tracks.length + (s.buses?.length || 0)) / 8)));
/** @param {any} s @param {any} table */
const unplaced = (s, table) => labs(s).filter(l =>
  !table.things.some((/** @type {any} */ o) => o.insert === l.insert));
// The microphones and each close pickup have their own strip. Put their
// outputs in series. A parallel send back into the same bus doubles the sound.
/** @param {any} s @param {number} t @param {number} g @returns {Op[]} */
function through(s,t,g) {
  const tr = s.tracks[t], path = ['tracks',t];
  const ops = tr.out === g+1 ? [] : [
    O.set([...path,'roomOut'],tr.out || 0), O.set([...path,'out'],g+1)
  ];
  /** @param {any} strip @param {Path} at */
  function clear(strip,at) {
    strip?.sends?.forEach((/** @type {number} */ v, /** @type {number} */ k) => {
      if (v && A.busReaches(s,k,g)) ops.push(O.set([...at,'sends',k],0));
    });
  }
  clear(tr,path);
  tr.kit?.forEach((/** @type {any} */ drum, /** @type {number} */ p) =>
    clear(drum?.strip,[...path,'kit',p,'strip']));
  return ops;
}
/** Also connect players seated after the machines. @param {any} s @param {number} t */
function connect(s,t) {
  const g = roomBus(s);
  const ops = g >= 0 && s.tracks[room(s)]?.out === g+1 ? through(s,t,g) : [];
  if (s.tracks[t].detached) ops.push(O.set(['tracks',t,'detached'],undefined));
  return ops;
}
/** Plan the socket before placing the case. No edits on a failed placement.
 * @param {any} s @param {number} t @param {string} type */
function patchLab(s,t,type) {
  if (!Object.hasOwn(M.LABS,type)) return { why:msg('desk-why-unknown') };
  const buses = s.buses || [], found = roomBus(s);
  if (found < 0 && buses.length >= M.MAX_BUSES) return { why:msg('desk-why-buses') };
  const fx = M.insert({ type }), { load,cap } = M.dspLoad(s);
  if (load + M.insertCost(s,fx) > cap) return { why:msg('desk-why-inserts') };
  const g = found < 0 ? buses.length : found;
  const bus = buses[g] || M.newBus(g,{ name:'Room', room:1 });
  const chain = bus.inserts || [], insert = 'g'+g+'.'+chain.length+'.'+type;
  const out = s.tracks[t]?.out || 0;
  if (out && out !== g+1 && A.busReaches(s,out-1,g)) return { why:msg('desk-why-loop') };
  // (the grid finds it a cell after the last one, and joins the two)
  const next = { ...bus, ...M.gridOf(bus,[...chain,fx]) };
  if (found < 0) next.out = out;
  const ops = [found < 0 ? O.set(['buses'],[...buses,next]) : O.set(['buses',g],next)];
  for (let i = 0; i < s.tracks.length; i++)
    if (i === t || slotAt(s,i) >= 0) ops.push(...through(s,i,g));
  if (t === s.tracks.length) ops.push(O.set(['tracks',t,'out'],g+1));
  return { insert,ops };
}
/** @param {any} s @param {any} table */
function furnish(s, table) {
  let next = table;
  const desk = next.things.find((/** @type {any} */ o) => o.kind === 'desk');
  if (!desk && next.things.length < T.MOST) {
    // Leave the centre line of sight and the stereo pair clear.
    const x = deskWidth(s)/2 + 72;
    const q = stood(next, 'desk', { x, y: 186 });
    if (q.next) next = q.next;
  }
  const at = desk || next.things.at(-1);
  if (at?.kind !== 'desk') return next;
  const list = unplaced(s, next).slice(0, T.MOST - next.things.length);
  const addedSlots = new Set();
  for (const lab of list) {
    const q = stood(next, 'machine', { x: -110, y: 186 }, { insert: lab.insert });
    if (q.next) {
      next = q.next;
      if (q.slot != null) addedSlots.add(q.slot);
    }
  }
  if (addedSlots.size) next = arrangeLabs(s, next, addedSlots);
  return T.seq.seat(s,next);
}
const NAMES = (/** @type {any} */ s, /** @type {any} */ v) => { const q = read(s); return q == null ? null : typeof v === 'string' ? T.slotFor(q, v) : v; };

/** what each does: { ops } or { why } */
const DOES = {
  /** track a.t's instrument into the room, its notes and effects as they are */
  put(/** @type {any} */ c, /** @type {any} */ a) {
    const s = c.s, t = a.t ?? c.t, no = cannot(s, t) || (room(s) < 0 ? full(s, 1) : ''); if (no) return { why: no };
    if (a.kind === SYNTH) return DOES.synth(s, t, a);
    if (a.kind === SPEAKER) return DOES.speak(s, t, a);
    if (cast[a.kind]) return DOES.singer(s, t, a);
    if (a.kind != null && !PLAYED.includes(a.kind)) return { why: msg('tabletop-why-no-thing') };
    const kind = a.kind || likeOf(s.tracks[t]), here = read(s), idle = a.x == null && here?.things.find((/** @type {any} */ x) => x.kind === kind && !at(s, x.slot).length);
    if (idle) return DOES.by(c, { slot: idle.slot, track: t }); // (one stands there that nobody plays)
    const q = stood(here, kind, a, { set:unity(kind) }); if (q.why) return q;
    return { ops: [...kept(s, q.next), ...connect(s,t), ...seatTrack(s,t,q.slot,q.next)] };
  },
  /** track t's own rack or drum machine into the room, as itself */
  synth(/** @type {any} */ s, /** @type {number} */ t, /** @type {any} */ a, fresh = false) {
    const box = caseOf(s, t), here = read(s), was = slotAt(s, t); if (!box) return { why: msg('stand-why-no-rack') };
    if (was >= 0 && here && T.at(here, was)?.kind === SYNTH) return { why: msg('stand-why-there') };
    const horn = Array.isArray(a.horn) && a.horn.length >= 2 ? a.horn : undefined;
    const q = stood(here, SYNTH, a, { box, knob: knobOf(s, t), ...(horn ? { horn } : {}) }); if (q.why) return q;
    const ops = [...kept(s, q.next), ...connect(s,t), ...seatTrack(s,t,q.slot,q.next)];
    const machine = /** @type {any} */ (window).S88DrumMachines.of(s.tracks[t]);
    const patterns = s.tracks[t].patterns;
    if (machine && patterns.length === 1) {
      const bank = A.drumSteps.starters(machine);
      // Only replace the freshly allocated blank of room.add. A song's
      // first pattern retains its index, length, lanes and scene references.
      if (!fresh) bank.unshift(patterns[0]);
      ops.push(O.set(['tracks', t, 'patterns'], bank));
    }
    return { ops };
  },
  /** track t's own sound into the room, from a loudspeaker on a stand */
  speak(/** @type {any} */ s, /** @type {number} */ t, /** @type {any} */ a) {
    const q = stood(read(s), SPEAKER, a); if (q.why) return q;
    return { ops: [...kept(s, q.next), ...connect(s,t), ...seatTrack(s,t,q.slot,q.next)] };
  },
  /** track t stands at a singer body in the room, keeping its own voice patch */
  singer(/** @type {any} */ s, /** @type {number} */ t, /** @type {any} */ a) {
    const q = stood(read(s), a.kind, a); if (q.why) return q;
    return { ops: [...kept(s, q.next), ...connect(s,t), ...seatTrack(s,t,q.slot,q.next)] };
  },
  /** every track that has no place yet gets one: the arrangement is played in the room */
  all(/** @type {any} */ c) {
    const plan = seats(c.s), here = read(c.s);
    if (plan.length + (here?.things.length || 0) > T.MOST)
      return { why: msg('tabletop-why-full',{most:T.MOST}) };
    if (!plan.length) {
      const table = here, next = table && furnish(c.s, table);
      return next && next !== table ? { ops: kept(c.s, next) } : { why: msg('stand-why-all') };
    }
    const no = room(c.s) < 0 ? full(c.s, 1) : ''; if (no) return { why: no };
    // Batch all seated things in one pass so a 24-track song opens the Room without stalling.
    const size = roomFor(plan, here?.room || ROOM), start = here || empty();
    const things = start.things.slice(), used = new Set(things.map((/** @type {any} */ x) => x.slot));
    const freeSlot = () => { let k = 0; while (used.has(k)) ++k; used.add(k); return k; };
    const trackOps = /** @type {any[]} */ ([]), bound = /** @type {{ t: number, kind: string, slot: number }[]} */ ([]);
    for (const p of plan) {
      const isSynth = p.kind === SYNTH, isSpeaker = p.kind === SPEAKER;
      const slot = freeSlot(), set = unity(p.kind);
      const kdef = T.kind(p.kind), keysDial = kdef.dials.find((/** @type {any} */ o) => o.id === 'KEYS' && o.curve === 'switch');
      if (keysDial) set.KEYS = 100;
      const item = {
        slot, kind: p.kind, x: p.x, y: p.y, turn: isSpeaker ? toEars(p.x, p.y) : PIPES.has(p.kind) ? towardsListener(p.x,p.y) : kdef.faces ?? 0, set,
        ...(isSynth ? { box: caseOf(c.s, p.t), knob: knobOf(c.s, p.t) } : {}),
      };
      things.push(item);
      bound.push({ t: p.t, kind: p.kind, slot });
    }
    let tableState = T.state({ ...start, room: size, things, chosen: start.chosen >= 0 ? start.chosen : (bound[0]?.slot ?? -1) }, T.loop(c.s));
    for (const b of bound) {
      const tr = c.s.tracks[b.t];
      trackOps.push(...seatTrack(c.s,b.t,b.slot,tableState));
      if (b.kind === SYNTH) {
        const machine = /** @type {any} */ (window).S88DrumMachines?.of(tr);
        if (machine && tr.patterns.length === 1)
          trackOps.push(O.set(['tracks', b.t, 'patterns'], [tr.patterns[0], ...A.drumSteps.starters(machine)]));
      }
      trackOps.push(...connect(c.s, b.t));
    }
    const baseOps = kept(c.s, tableState), withTracks = [...baseOps, ...trackOps];
    const now = O.applyAll(c.s, withTracks), furnished = furnish(now, read(now));
    return { ops: furnished === read(now) ? withTracks : [...withTracks, ...kept(now, furnished)] };
  },
  /** another instrument, and a track to play it */
  add(/** @type {any} */ c, /** @type {any} */ a) {
    const s = c.s, no = full(s, room(s) < 0 ? 2 : 1); if (no) return { why: no };
    if (!PLAYED.includes(a.kind)) return { why: msg('tabletop-why-no-thing') };
    const q = stood(read(s), a.kind, a); if (q.why) return q;
    const name = T.called(q.next, T.at(q.next, q.slot)), ops = kept(s, q.next);
    const now = O.applyAll(s,ops);
    const more = E.addTrack(now,{ name:name.slice(0,24), mode:0,
      patterns:[E.newPattern('A',16)], host:stands(q.slot,name) });
    return { ops:[...ops,...more,...connect(O.applyAll(now,more),now.tracks.length)] };
  },
  /** who plays a thing: a track, in place of whoever did, or nobody */
  by(/** @type {any} */ c, /** @type {any} */ a) {
    if (a.fresh) { // (a track is made, and then it is as any other)
      const no = full(c.s, 1), q = read(c.s), x = q && T.at(q, NAMES(c.s, a.slot)); if (no) return { why: no };
      const made = E.addTrack(c.s, { name: String(x ? T.called(q, x) : '').slice(0, 24), mode: 0, patterns: [E.newPattern('A', 16)] }), s = O.applyAll(c.s, made), r = DOES.by({ ...c, s }, { slot: a.slot, track: c.s.tracks.length, body:true });
      return 'why' in r && r.why ? r : { ops: [...made, ...('ops' in r && r.ops ? r.ops : [])] };
    }
    const s = c.s, q = read(s), slot = NAMES(s, a.slot), x = q && T.at(q, slot); if (!q) return { why: msg('tabletop-why-no-table') };
    if (x?.kind === SYNTH) return DOES.at(s, q, x, a);
    if (x?.kind === SPEAKER) {
      const none = a.track == null || a.track < 0, no = none ? '' : cannot(s, a.track); if (no) return { why: no };
      const ops = at(s, slot).filter(k => k !== a.track).flatMap(k => leave(s,k)); if (none || slotAt(s, a.track) === slot) return { ops };
      return { ops: [...ops, ...connect(s,a.track), ...seatTrack(s,a.track,slot,q)] };
    }
    if (!x || !PLAYED.includes(x.kind)) return { why: msg(x ? 'stand-why-not-played' : 'tabletop-why-not-there') };
    const none = a.track == null || a.track < 0, no = none ? '' : cannot(s, a.track); if (no) return { why: no };
    const ops = at(s, slot).filter(k => k !== a.track).flatMap(k => leave(s,k)); if (none) return { ops };
    if (slotAt(s, a.track) !== slot) ops.push(...connect(s,a.track), ...(a.body
      ? [O.set(['tracks', a.track, 'host'], stands(slot, T.called(q, x)))]
      : seatTrack(s,a.track,slot,q)));
    // (a string would take it from the microphones; and there is a room as soon as somebody stands in it)
    const out = q.things.find((/** @type {any} */ o) => o.kind === 'out')?.slot, strings = q.strings.filter((/** @type {any} */ o) => !(o[0] === slot && o[2] === out));
    let next = answers(q,slot);
    if (!a.body) for (const [key,value] of Object.entries(unity(x.kind)))
      if (x.set[key] == null) next = T.acts.set(next,{slot,key,value});
    if (strings.length !== q.strings.length || !q.room || next !== q)
      ops.unshift(O.set(['tracks',room(s),'host','state'],T.state({ ...next, strings, room:q.room || ROOM },T.loop(s))));
    return { ops };
  },
  /** a synth shows the rack of whoever stands at it, so its case is as large as that */
  at(/** @type {any} */ s, /** @type {any} */ q, /** @type {any} */ x, /** @type {any} */ a) {
    const who = at(s, x.slot), none = a.track == null || a.track < 0, ops = who.filter(k => k !== a.track).flatMap(k => leave(s,k)); if (none) return { ops };
    const no = cannot(s, a.track), box = no ? null : caseOf(s, a.track); if (!box) return { why: no || msg('stand-why-no-rack') }; if (who.includes(a.track)) return { ops };
    return { ops: [...ops, ...connect(s,a.track), ...seatTrack(s,a.track,x.slot,q), O.set(['tracks', room(s), 'host', 'state'], T.state({ ...q, things: q.things.map((/** @type {any} */ o) => (o === x ? { ...x, box, horn: null, knob: knobOf(s, a.track) } : o)) }, T.loop(s)))] };
  },
  /** track a.t plays its own sound again. What it stood at stays, and listens */
  leave(/** @type {any} */ c, /** @type {any} */ a) { const t = a.t ?? c.t; return slotAt(c.s, t) < 0 ? { why: msg('stand-why-not-in') } : { ops: leave(c.s,t) }; },
  /** which knob of a synth a machine's rod turns. Without one, the rod moves how loud its loudspeaker is */
  knob(/** @type {any} */ c, /** @type {any} */ a) {
    const s = c.s, q = read(s), slot = NAMES(s, a.slot), x = q && T.at(q, slot), t = x ? at(s, slot)[0] : null; if (!x || x.kind !== SYNTH || t == null || !rackAt(s, t)?.graph) return { why: msg('stand-why-no-knobs') };
    const p = a.key ? HO().params(s, t).find((/** @type {any} */ o) => !o.main && o.node && (o.key === a.key || o.name === a.key)) : null; if (a.key && !p) return { why: msg('stand-why-no-such-knob') };
    return { ops: [O.set(['tracks', room(s), 'host', 'state'], T.state({ ...q, things: q.things.map((/** @type {any} */ o) => (o === x ? { ...x, knob: p ? p.key : '' } : o)) }, T.loop(s)))] };
  },
  /** what the room's microphones hear, into the synth's own input, or not. An input that is shut is opened half */
  hear(/** @type {any} */ c, /** @type {any} */ a) {
    const s = c.s, q = read(s), slot = NAMES(s, a.slot), x = q && T.at(q, slot), t = x ? at(s, slot)[0] : null, g = t == null ? null : rackAt(s, t)?.graph; if (!g || !(x.hears || W().earOf(g))) return { why: msg('stand-why-no-ear') };
    const on = a.on !== false, shut = on && HO().params(s, t).find((/** @type {any} */ p) => p.node && /^EXT/i.test(p.label || p.name) && p.value === p.min);
    return { ops: [...(shut ? HO().setOps(s, t, shut.key, (shut.min + shut.max) / 2).ops : []), O.set(['tracks', room(s), 'host', 'state'], T.state({ ...q, things: q.things.map((/** @type {any} */ o) => (o === x ? { ...x, hears: on ? 1 : 0 } : o)) }, T.loop(s)))] };
  },
  /** a synth's loudspeaker put somewhere else in the room, or turned */
  speaker(/** @type {any} */ c, /** @type {any} */ a) {
    const s = c.s, q = read(s), slot = NAMES(s, a.slot), x = q && T.at(q, slot); if (!x || x.kind !== SYNTH) return { why: msg('stand-why-no-speaker') };
    const h = x.horn, w = x.turn * Math.PI / 180, X = (a.x ?? x.x + h[0] * Math.cos(w) - h[1] * Math.sin(w)) - x.x, Y = (a.y ?? x.y + h[0] * Math.sin(w) + h[1] * Math.cos(w)) - x.y;
    const horn = [X * Math.cos(w) + Y * Math.sin(w), Y * Math.cos(w) - X * Math.sin(w), a.turn == null ? h[2] : ((a.turn - x.turn + 540) % 360 + 360) % 360 - 180];
    return { ops: [O.set(['tracks', room(s), 'host', 'state'], T.state({ ...q, things: q.things.map((/** @type {any} */ o) => (o === x ? { ...x, horn } : o)) }, T.loop(s)))] };
  },
};
const does = (/** @type {'put' | 'add' | 'by' | 'leave' | 'speaker' | 'knob' | 'hear' | 'all'} */ name, /** @type {any} */ args, /** @type {any} */ more) => ({
  id: 'stand.' + name, args, writes: ['tracks', 'scenes', 'micro', 'tables'], icon, label: () => msg('stand-' + name), tip: () => msg('stand-' + name + '-tip'),
  when: (/** @type {any} */ c, /** @type {any} */ a) => Object.keys(args).some(k => !args[k].endsWith('?') && a[k] == null) || !/** @type {any} */ (DOES[name](c, a)).why,
  whyNot: (/** @type {any} */ c, /** @type {any} */ a) => /** @type {any} */ (DOES[name](c, a)).why || '',
  run: (/** @type {any} */ c, /** @type {any} */ a) => { const ops = /** @type {any} */ (DOES[name](c, a)).ops; return ops && ops.length ? ops : null; }, ...more });
const kinds = () => [...PLAYED, SYNTH, SPEAKER].map(k => ({ label: T.kind(k).title, value: k })), some = (/** @type {any} */ c) => { const q = read(c.s); return q?.things.find((/** @type {any} */ x) => PLAYED.includes(x.kind))?.slot; };
const SPOT = { x: 'num?', y: 'num?', turn: 'num?' }, WHO = { tip: 'The track, from 0. Without it, nobody' };
C.about({ 'stand.put.kind': { tip: 'What it stands at: trombone. Without it, what is most like its sound' }, 'stand.speaker.slot': { tip: 'A synth by its name on the table: Synth, or its number' }, 'stand.speaker.x': { tip: 'Where in the room, in centimetres' }, 'stand.speaker.turn': { tip: 'Which way it faces, in degrees. 0 is the front of the room' }, 'stand.hear.slot': { tip: 'A synth by its name on the table: Synth, or its number' }, 'stand.hear.on': { tip: 'False: it hears the room no more' }, 'stand.knob.slot': { tip: 'A synth by its name on the table: Synth, or its number' }, 'stand.knob.key': { tip: 'The knob, by its name on the panel. Without it, the rod moves how loud its loudspeaker is' }, 'stand.add.kind': { tip: 'What it is: trombone' }, 'stand.by.track': WHO, 'stand.by.fresh': { tip: 'True: a new track plays it' }, 'stand.by.slot': { tip: 'A thing by its name on the table: Trombone, or its number' } });
/** what a synth's own commands ask for first: a synth in the room. It can only be one the song has @param {any} c */
const aSynth = c => { if (read(c.s)?.things.some((/** @type {any} */ x) => x.kind === SYNTH)) return null; const t = c.s.tracks.findIndex((/** @type {any} */ _, /** @type {number} */ k) => rackAt(c.s, k) && !cannot(c.s, k)); return t < 0 ? null : ['stand.put', { t, kind: SYNTH }]; };
C.defs('stand', [
  does('put', { t: 'int?', kind: 'str?', ...SPOT }, { opts: kinds, gen: (/** @type {any} */ c) => { const t = c.s.tracks.findIndex((/** @type {any} */ _, /** @type {number} */ k) => !cannot(c.s, k)); return t < 0 ? null : { t }; } }),
  does('all', {}, { gen: () => ({}), examples: [{ say: 'the whole song played in the room', args: {} }] }),
  does('add', { kind: 'str', ...SPOT }, { opts: () => kinds().filter(k => PLAYED.includes(k.value)), gen: () => ({ kind: 'trombone' }), examples: [{ say: 'a trombone in the room', args: { kind: 'trombone' } }] }),
  does('by', { slot: 'int|str', track: 'int?', fresh: 'bool?' }, { needs: (/** @type {any} */ c) => (some(c) == null ? ['stand.add', { kind: 'trombone' }] : null), gen: (/** @type {any} */ c) => { const slot = some(c); return slot == null ? null : { slot }; } }),
  does('leave', { t: 'int?' }, { needs: (/** @type {any} */ c) => (c.s.tracks.some((/** @type {any} */ _, /** @type {number} */ k) => slotAt(c.s, k) >= 0) ? null : ['stand.add', { kind: 'trombone' }]), gen: (/** @type {any} */ c) => { const t = c.s.tracks.findIndex((/** @type {any} */ _, /** @type {number} */ k) => slotAt(c.s, k) >= 0); return t < 0 ? null : { t }; } }),
  does('speaker', { slot: 'int|str', ...SPOT }, { needs: aSynth, gen: (/** @type {any} */ c) => { const x = read(c.s)?.things.find((/** @type {any} */ o) => o.kind === SYNTH); return x ? { slot: x.slot, x: x.x + 90 } : null; } }),
  does('hear', { slot: 'int|str', on: 'bool?' }, { needs: aSynth, gen: (/** @type {any} */ c) => { const x = read(c.s)?.things.find((/** @type {any} */ o) => o.kind === SYNTH && !DOES.hear(c, { slot: o.slot }).why); return x ? { slot: x.slot } : null; } }),
  does('knob', { slot: 'int|str', key: 'str?' }, { needs: aSynth, gen: (/** @type {any} */ c) => { const x = read(c.s)?.things.find((/** @type {any} */ o) => o.kind === SYNTH && o.knob); return x ? { slot: x.slot } : null; } }),
]);

// A singer keeps the rack, just like a synth. Only its dry output moves.
const cast = /** @type {Record<string, number[]>} */ ({
  singer: [6, 2, 60], baritone: [6, 1, 48], choristers: [6, 2, 60],
  giant: [5, 9, 36], kettle: [5, 10, 72],
});
/** the new body looks where the old one looked @param {TableThing} was @param {string} kind */
const faceOn = (was, kind) => {
  const front = was.kind === SPEAKER ? toEars(was.x, was.y) : T.kind(was.kind).faces ?? 0;
  const next = kind === SPEAKER ? toEars(was.x, was.y) : T.kind(kind).faces ?? 0;
  return (((was.turn ?? front) - front + next) % 360 + 360) % 360;
};
const PIPES = new Set(['singer', 'baritone', 'choristers']);
/** A singer's track is called by the voice that sings, any other by its thing.
 * @param {string} kind @param {number} [singer] */
const calledAs = (kind, singer = kind === 'baritone' ? 4 : 0) => (cast[kind]?.[0] === 6 && kind !== 'choristers'
  ? msg(singer === 2 ? 'vocal-character-2' : 'vocal-' + (M.SINGERS[singer]?.name ?? '').toLowerCase()) : T.kind(kind).title).slice(0, 24);
/** @param {string} kind @param {string} [choice] @param {number} [singer] */
const voice = (kind, choice = '', singer = kind === 'baritone' ? 4 : 0) => {
  const [engine = 6, type = 2] = cast[kind] || [], low = choice === 'Low voices';
  return M.patch({
    name: calledAs(kind, singer), filter: 0, cut: 127, res: 0, level: 80,
    speech: { rate: 100, size: choice === 'Deeper' ? 115 : 100, vib: 0, glide: 0 },
    ops: [M.op({
      type: 'VOICE', engine,
      ...(engine === 6 ? { singer: low ? 4 : singer } : {
        voiceType: low ? 1 : type, cons: 50, breath: 50, singRing: 100, phrasing: 50
      }),
      choir: kind === 'choristers' ? 8 : choice === 'Twins' ? 2 : 1,
      phraseAs: choice === 'Folk' ? 1 : 0,
      env: { a: 1, d: 0, s: 100, r: 50 },
    })],
  });
};
/** The voice presets belong only to this body. @param {any} s @param {any} x @param {string} name */
const changeVoice = (s, x, name) => {
  // The common chest settings leave the track alone.
  if (!cast[x?.kind] || ['Whole', 'Resonant', 'Sturdy'].includes(name)) return [];
  return at(s, x.slot).map((/** @type {number} */ k) => {
    const singer = M.singerOf(s.tracks[k].patch)?.singer;
    return O.set(['tracks', k, 'patch'], voice(x.kind, name, singer));
  });
};
/** @param {any} s @param {any} x */
const sing = (s, x, singer = undefined) => {
  const pitch = singer == null ? cast[x.kind][2] : M.SINGERS[singer].low + 5;
  const notes = [0, 2, 4, 0, 4, 5, 7].map((n, i) => [4*i, pitch+n, i===6 ? 7 : 4, 88]);
  const words = ['are', 'you', 'sleep-', 'ing', 'bro-', 'ther', 'john'];
  return players(s, { things: [x], steps: 32, players: [{ slot: x.slot, notes, words, singer }] });
};
const steps = (/** @type {any} */ p) => p.steps || 16 * (p.brings?.bars || 4), noted = (/** @type {any} */ q) => q.notes.map((/** @type {number[]} */ n, /** @type {number} */ i) => M.note({ s: Math.floor(n[0]), o: Math.round((n[0] % 1) * 100), n: n[1], l: n[2], v: n[3], ...(q.words?.[i] ? { w: q.words[i] } : {}) }));
/** a long part in patterns, one for each scene; null when it is all one @param {any} p @param {any} q */
const partsOf = (p, q) => p.parts ? p.parts.map((/** @type {number} */ bars, /** @type {number} */ k) => { const from = 16 * p.parts.slice(0, k).reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0), to = from + 16 * bars; return { ...E.newPattern('ABCDEFGH'[k], 16 * bars), notes: noted({ notes: q.notes.filter((/** @type {number[]} */ n) => n[0] >= from && n[0] < to).map((/** @type {number[]} */ n) => [n[0] - from, ...n.slice(1)]) }) }; }) 
  : null;
/** the tracks that a start brought and nobody has written on since: they go with it when another is begun @param {any} s @returns {number[]} */
const brought = s => s.tracks.map((/** @type {any} */ _, /** @type {number} */ k) => k).filter((/** @type {number} */ k) => {
  const tr = s.tracks[k], start = tr.host?.id === ID ? tr.host.state?.start : tr.singingStart;
  const p = start && T.START.find((/** @type {any} */ x) => x.id === start);
  const q = p && p.players?.find((/** @type {any} */ x) => x.slot === slotAt(s, k));
  if (!q) return false;
  // (a level or a pan is no work of its own; a sound, an effect, a curve, words or a recording are)
  if (tr.clips?.length || tr.inserts?.length || tr.lyric) return false;
  const singer = cast[p.things.find((/** @type {any} */ x) => x.slot === q.slot)?.kind];
  const first = M.newTrack(0, singer ? { patch: voice(p.things.find((/** @type {any} */ x) => x.slot === q.slot).kind) } : {});
  if (!O.equal(M.patch(O.clone(tr.patch)), M.patch(O.clone(first.patch)))) return false;
  const drawn = (/** @type {any} */ x) => x.lanes?.length || 0, due = partsOf(p, q) || [{ notes: noted(q), lanes: q.lanes }];
  return tr.patterns.length === due.length && tr.patterns.every((/** @type {any} */ x, /** @type {number} */ k) => O.equal(x.notes, due[k].notes) && drawn(x) === drawn(due[k]));
});
/** the scenes that a piece in parts made go with it, once nothing is written in the song @param {any} s @returns {any[]} */
const cleared = s => {
  const first = s.scenes[0], own = (/** @type {any} */ x) => x !== first;
  // (only while the arrangement is still exactly the one that a piece made)
  const made = s.scenes.length > 1 && s.sections.length === s.scenes.length
    && s.sections.every((/** @type {any} */ x, /** @type {number} */ k) => x.scene === (k ? first.id + '-' + (k + 1) : first.id))
    && T.START.some((/** @type {any} */ p) => p.parts && O.equal(p.parts, s.sections.map((/** @type {any} */ x) => x.bars)));
  if (!made || s.tracks.some((/** @type {any} */ t) => t.patterns?.some((/** @type {any} */ q) => q.notes?.length))) return [];
  return [
    O.set(['sections'], [{ ...s.sections[0], scene: first.id }]),
    ...s.scenes.map((/** @type {any} */ x, /** @type {number} */ k) => (own(x) ? O.remove(['scenes'], k) : null)).filter(Boolean).reverse(),
  ];
};
/** a start with players: their tracks, after the Room is on track t of s @param {any} s @param {any} p @param {boolean} [alone] nothing else is in the song @returns {any[]} */
const players = (s, p, alone = false) => {
  let now = s; const ops = /** @type {any[]} */ ([]);
  for (const q of p.players || []) {
    const x = p.things.find((/** @type {any} */ o) => o.slot === q.slot), long = steps(p);
    const title = calledAs(x.kind, q.singer);
    const lanes = (q.lanes || []).map((/** @type {any} */ l) => ({ play: 'LOOP', on: 1, shape: 'GLIDE', ...l }));
    // (a long one is in parts, a scene for each: a pattern holds sixteen bars at most)
    const parts = partsOf(p, q);
    const part = cast[x.kind]
      ? { stands: q.slot, patch: voice(x.kind,'',q.singer), mode: 1, ...(p.id ? { singingStart: p.id } : {}) }
      : { host: stands(q.slot, title, p.id), mode: 0 };
    const more = E.addTrack(now, { name: title, ...part, div: q.div ?? 1, patterns: parts || [{ ...E.newPattern('A', long), lanes, notes: noted(q) }], ...(q.level != null ? { level: q.level } : {}), ...(q.pan != null ? { pan: q.pan } : {}) });
    now = O.applyAll(now, more); ops.push(...more,...connect(now,now.tracks.length-1));
  }
  if (p.parts && alone) { // (the song is this piece: a scene for each of its parts, one after another)
    const first = now.scenes[0], rest = p.parts.slice(1).map((/** @type {number} */ _, /** @type {number} */ k) => ({ ...first, id: first.id + '-' + (k + 2), name: 'ABCDEFGH'[k + 1], color: 't' + (k + 1), pats: first.pats.map((/** @type {number} */ v, /** @type {number} */ t) => (now.tracks[t].patterns.length === p.parts.length ? k + 1 : v)) }));
    const more = [...rest.map((/** @type {any} */ sc, /** @type {number} */ k) => O.insert(['scenes'], now.scenes.length + k, sc)), O.set(['sections'], p.parts.map((/** @type {number} */ bars, /** @type {number} */ k) => ({ ...now.sections[0], scene: k ? rest[k - 1].id : first.id, bars })))];
    ops.push(...more);
  }
  return ops;
};
/** look up a drawn synth or drum machine by id, rack id, or title @param {any} id */
const faceOf = id => {
  if (typeof id !== 'string' || !id) return null;
  const low = id.toLowerCase();
  return W()?.ALL?.find((/** @type {any} */ w) => w.id === low || w.rack === low || w.title.toLowerCase() === low) || null;
};
/** why `room.add { kind: 'synth', face }` cannot run, or '' if it can @param {any} s @param {any} a */
const faceWhy = (s, a) => {
  if (a.kind !== SYNTH) return msg('tabletop-why-no-thing');
  if (!faceOf(a.face)) return msg('rack-preset-gone', { name: String(a.face) });
  const need = room(s) < 0 ? 2 : 1, no = full(s, need); if (no) return no;
  const here = read(s); if (here && here.things.length >= T.MOST) return msg('tabletop-why-full',{most:T.MOST});
  return '';
};
/** build a drawn synth track + stand it in the room in one atomic ops array (one undo step) @param {any} _c @param {any} a */
async function addFace(_c, a) {
  const w = faceOf(a.face); if (!w) return null;
  const P = /** @type {any} */ (window).S88RackPresets, L = /** @type {any} */ (window).S88L, R = /** @type {any} */ (window).S88Racks;
  const song0 = M.song.id;
  let built = null, kit = null;
  if (w.kit) {
    await L.presetsReady?.('kits');
    kit = L.presetNamed?.('kits', w.kit);
    if (!kit) return null;
  } else {
    await P?.ready?.();
    built = await A.builtRack(w.rack);
    if (typeof built === 'string' || !built) return null;
  }
  if (M.song.id !== song0) return null;
  const s0 = M.song;
  if (faceWhy(s0, a)) return null;
  const t = s0.tracks.length;
  const addOps = E.addTrack(s0, { name: w.title.toUpperCase().slice(0, 24), mode: w.kit ? 3 : 0,
    ...(w.kit ? { patterns: [E.newPattern('A', 16)] } : {}) });
  if (!addOps.length) return null;
  let cur = O.applyAll(s0, addOps);
  const instOps = w.kit
    ? (HO().presetOps(cur, t, { id: 'drums', kit: kit.kit }).ops || [])
    : (R.mountOps(cur, t, built, { notes: false }) || []);
  if (!instOps.length) return null;
  cur = O.applyAll(cur, instOps);
  const presetId = w.kit ? 'kit:' + w.kit : 'rack:' + w.rack;
  const ofKey = w.kit ? w.id : (P?.keyOf?.(w.rack) || w.id);
  const nameOp = [O.set(['tracks', t, 'name'], w.title.toUpperCase().slice(0, 24))];
  const presetMark = P?.mark ? [O.set(['tracks', t, 'preset'], P.mark(cur, t, ofKey, presetId, w.title))] : [];
  cur = O.applyAll(cur, [...nameOp, ...presetMark]);
  const placed = DOES.synth(cur, t, a, true);
  if (placed.why || !placed.ops?.length) return null;
  return [...addOps, ...instOps, ...nameOp, ...presetMark, ...placed.ops];
}
/** centimetre case dimensions for a drawn synth face @param {string} id */
const faceSize = id => { const w = faceOf(id); return (w && SIZE[w.id]) || [60, 38, 14]; };
/** HER VOICES as it is read: Her voices @param {any} name */
const named = name => { const n = String(name || ''); return /[a-z]/.test(n) ? n : n.charAt(0) + n.slice(1).toLowerCase(); };
/** whether adding this Room thing creates a musical track in Arrange @param {string} kind */
const makesSound = kind => (PLAYED.includes(kind) && !OPTICAL.has(kind)) || !!cast[kind] || kind === SPEAKER;
/** whether a Room thing is a player body owned by its standing track @param {string} kind */
const isPlayerBody = kind => PLAYED.includes(kind) || kind === SYNTH || kind === SPEAKER || !!cast[kind];
/** track index map from `was.tracks` to `song.tracks` after `ops` @param {any} was @param {any} song @param {any[]} ops */
function trackMap(was, song, ops) {
  let order = was.tracks.map((/** @type {any} */ _, /** @type {number} */ i) => i);
  const removed = /** @type {number[]} */ ([]);
  for (const op of ops || []) {
    if (!op || op.path?.length !== 1 || op.path[0] !== 'tracks') continue;
    if (op.op === 'move') order.splice(op.to, 0, ...order.splice(op.at, op.n));
    else if (op.op === 'splice') {
      const gone = order.splice(op.at, op.n || 0, ...(op.items || []).map(() => -1));
      for (const g of gone) if (g >= 0) removed.push(g);
    }
  }
  if (order.length !== song.tracks.length) order = song.tracks.map((/** @type {any} */ _, /** @type {number} */ i) => (i < was.tracks.length ? i : -1));
  return { fromWas: order, removed };
}
/** Bidirectional sync rule (active only when a `tabletop` track exists in the song).
 * Keeps Arrange tracks and Room bodies in lockstep within the same undo step.
 * @param {any} was @param {any} song @param {any[]} [ops] */
A.standSyncRule = (was, song, ops) => {
  if (!was || !Array.isArray(ops) || !ops.length) return null;
  const rt = room(song), wasRt = room(was);
  if (rt < 0 || wasRt < 0) return null;
  if (ops.some(op => !op.path?.length)) return null;
  if (ops.every(op => op.path[0] === 'tracks' && op.path.length >= 3 &&
      ['mute','solo','patterns','cur','chalk','pan'].includes(op.path[2]))) return null;
  // A replacement Room owns its slots. Removing players from the old
  // preset must not take an instrument at the same slot in the new one.
  if (ops.some(op => op.path[2] === 'host' && op.value?.id === 'tabletop')) return null;
  const { fromWas, removed } = trackMap(was, song, ops);
  const wasTable = was.tracks[wasRt].host.state;
  let next = song.tracks[rt].host.state, changedTable = false;
  // Direct placement already chose the bindings. Deletion still has to
  // clean up after cable and sequencer indices have been remapped.
  if (next !== wasTable && !removed.length && !fromWas.includes(-1)) {
    return song.tracks.flatMap((/** @type {Track} */ tr, /** @type {number} */ t) => {
      const x = (tr.stands ?? -1) >= 0 && T.at(next, tr.stands ?? -1), prev = x && T.at(wasTable, x.slot);
      if (!prev || prev.kind !== x.kind || ![SPEAKER,SYNTH].includes(x.kind) || T.value(prev,'LEVEL') === T.value(x,'LEVEL')) return [];
      return [O.set(['tracks',t,'level'],Math.min(100,T.value(x,'LEVEL') * 2))];
    });
  }
  const counts = new Map(), occupied = new Set();
  for (let i = 0; i < was.tracks.length; ++i) {
    const slot = slotAt(was,i);
    if (slot >= 0) counts.set(slot,(counts.get(slot) || 0) + 1);
  }
  for (const [t,wt] of fromWas.entries()) if (wt >= 0) occupied.add(slotAt(song,t));
  /** @type {any[]} */ const extraOps = [];
  // 1. Removed tracks -> remove their exclusive Room bodies.
  for (const wt of removed) {
    const sl = slotAt(was, wt);
    if (sl < 0 || occupied.has(sl)) continue;
    const o = T.at(next, sl);
    if (!o || !isPlayerBody(o.kind)) continue;
    const taken = T.acts.take(next, { slot: sl }, T.loop(song));
    if (typeof taken !== 'string') { next = taken; changedTable = true; }
  }

  const hands = autoHands(next);
  // New tracks, copies and returning players. A deliberate Leave does
  // not count as an eligibility change.
  for (let t = 0; t < song.tracks.length; ++t) {
    const wt = fromWas[t], tr = song.tracks[t], old = was.tracks[wt];
    if (t === rt || old === tr || hands.has(t)) continue;
    const sl = slotAt(song,t), prior = slotAt(was,wt);
    const split = prior >= 0 && counts.get(prior) > 1 &&
      (old.patch !== tr.patch || old.mode !== tr.mode || old.kit !== tr.kit);
    const returning = old && !old.detached && prior < 0 && sl < 0 &&
      (old.mode === 4 || (old.freeze && !tr.freeze) || (old.level === 0 && tr.level > 0) || (old.playsInto ?? -1) >= 0);
    const copy = !old && sl >= 0 && occupied.has(sl);
    if (old ? !returning && !split : sl >= 0 && !copy) continue;
    if (cannot(song,t) && !(copy && tr.freeze)) continue;
    if (next.things.length >= T.MOST || tr.detached || tr.level === 0) {
      if (copy || split) extraOps.push(away(song,t),...disconnect(song,t));
      if (tr.host?.id === 'builder' && copy)
        extraOps.push(O.set(['tracks',t,'host','state','roomSlot'],undefined));
      continue;
    }
    const origThing = copy ? T.at(wasTable, sl) : null;
    const kind = origThing?.kind || bodyOf(song, t);
    const isSynth = kind === SYNTH;
    const spot = origThing ? [origThing.x + 65, origThing.y] : (SPOTS[kind] || [0, 60]);
    const more = isSynth ? { box: caseOf(song, t), knob: knobOf(song, t) } : { set:unity(kind) };
    const q = stood(next, kind, { x: spot[0], y: spot[1], turn:origThing?.turn }, more);
    if (q.why || !q.next) return { no: q.why || msg('tabletop-why-full',{most:T.MOST}) };
    next = q.next;
    if (origThing) {
      const { patched, seq, insert, ...body } = origThing;
      const things = next.things.map((/** @type {any} */ o) => o.slot === q.slot
        ? { ...body, slot:q.slot, x:o.x, y:o.y } : o);
      next = T.state({ ...next,things },T.loop(song));
    }
    const placed = T.at(next, q.slot);
    if (placed && next.room) {
      const z = T.sizeOf(placed), needW = Math.ceil(2 * (Math.abs(placed.x) + z[0] / 2) + 120), needD = Math.ceil(2 * (Math.abs(placed.y) + z[1] / 2) + 120);
      if (needW > next.room.w || needD > next.room.d)
        next = T.state({ ...next, room: { ...next.room, w: Math.min(4000, Math.max(next.room.w, needW)), d: Math.min(4000, Math.max(next.room.d, needD)) } }, T.loop(song));
    }
    changedTable = true;
    if (!copy || tr.host?.id !== ID) {
      if (tr.host?.id === ID) extraOps.push(O.set(['tracks', t, 'host'], null));
      extraOps.push(O.set(['tracks', t, 'stands'], q.slot));
      if (tr.host?.id === 'builder')
        extraOps.push(O.set(['tracks',t,'host','state','roomSlot'],q.slot));
    } else {
      if (tr.stands != null) extraOps.push(O.set(['tracks', t, 'stands'], undefined));
      extraOps.push(O.set(['tracks', t, 'host'], stands(q.slot, T.called(next, T.at(next, q.slot)))));
    }
    extraOps.push(...connect(song, t));
  }

  // 3. Standing track whose instrument, model, rack, mode, or level changed -> update in place.
  for (let t = 0; t < song.tracks.length; ++t) {
    const wt = fromWas[t];
    if (wt < 0 || t === rt) continue;
    const wasSlot = slotAt(was, wt);
    if (wasSlot < 0) continue;
    const wasTr = was.tracks[wt], tr = song.tracks[t];
    if (wasTr === tr && was.micro === song.micro) continue;
    if (counts.get(wasSlot) > 1) {
      if (tr.mode === 4 || (tr.playsInto ?? -1) >= 0 ||
          (tr.host && tr.host.id !== ID && tr.host !== wasTr.host))
        extraOps.push(away(song,t),...disconnect(song,t));
      continue;
    }
    const curThing = T.at(next, wasSlot);
    if (!curThing || next !== wasTable && !changedTable) continue;
    // Intentional stand.leave / stand.by detaches the track without changing its instrument.
    if (((wasTr.host?.id === ID && !tr.host) || (wasTr.stands != null && tr.stands == null && !tr.host)) &&
        wasTr.patch === tr.patch && wasTr.kit === tr.kit && wasTr.mode === tr.mode && was.micro === song.micro) continue;
    const wasRack = rackAt(was, wt), curRack = rackAt(song, t);
    const hostSwapped = wasTr.host !== tr.host && !(wasTr.host?.id === ID && !tr.host) && tr.host?.id !== ID;
    const instChanged = wasTr.patch !== tr.patch || wasTr.kit !== tr.kit || wasTr.mode !== tr.mode ||
      wasTr.playsInto !== tr.playsInto || hostSwapped ||
      wasRack?.design !== curRack?.design ||
      wasRack?.graph !== curRack?.graph ||
      wasRack?.machine?.id !== curRack?.machine?.id ||
      (!!curRack?.graph && curRack.design != null && was.micro?.[curRack.design]?.graph !== song.micro?.[curRack.design]?.graph);
    if (instChanged) {
      if (cannot(song, t) && !tr.freeze) {
        extraOps.push(...disconnect(song,t));
        const taken = T.acts.take(next, { slot: wasSlot }, T.loop(song));
        if (typeof taken !== 'string') { next = taken; changedTable = true; }
        if (tr.stands != null) extraOps.push(O.set(['tracks', t, 'stands'], undefined));
        if (tr.host?.id === ID) extraOps.push(O.set(['tracks', t, 'host'], null));
        continue;
      }
      const wasBody = bodyOf(was, wt), newKind = bodyOf(song, t);
      const boxChanged = newKind === SYNTH && JSON.stringify(caseOf(song, t)) !== JSON.stringify(curThing.box);
      const detached = slotAt(song, t) !== wasSlot;
      // A giant or a kettle that sings stays one when its voice is changed.
      const keepsBody = PIPES.has(newKind) && !!cast[curThing.kind] && !PIPES.has(curThing.kind);
      const shouldReplace = (!keepsBody && newKind !== curThing.kind && (newKind !== wasBody || detached || wasRack?.design !== curRack?.design || wasTr.mode !== tr.mode)) || boxChanged;
      if (shouldReplace) {
        const repl = {
          slot: wasSlot, kind: newKind, x: curThing.x, y: curThing.y,
          turn: faceOn(curThing, newKind),
          set: unity(newKind),
          ...(newKind === SYNTH ? { box: caseOf(song, t), knob: knobOf(song, t) } : {}),
        };
        next = answers(T.state({ ...next, things: next.things.map((/** @type {any} */ o) => (o.slot === wasSlot ? repl : o)) }, T.loop(song)), wasSlot);
        changedTable = true;
      }
      if (detached || tr.host?.id === ID) extraOps.push(...seatTrack(song,t,wasSlot,next));
    } else if ([SPEAKER,SYNTH].includes(curThing.kind) && wasTr.level !== tr.level && tr.stands === wasSlot) {
      next = T.acts.set(next,{slot:wasSlot,key:'LEVEL',value:tr.level / 2},T.loop(song));
      changedTable = true;
    }
  }
  if (!changedTable && !extraOps.length) return null;
  return [...(changedTable ? [O.set(['tracks', rt, 'host', 'state'], next)] : []), ...extraOps];
};

T.stands = { figure, chorus, calledAs, patchLab, roomBus, disconnect, followLabs, arrangeLabs, stood, read, room, labs, unplaced, deskWidth, kept, empty, seats, named, SPEAKER, sing, changeVoice, faceOf, faceWhy, addFace, faceSize, SYNTH, rackAt, caseOf, left, players, brought, cleared, at, slotAt, cannot, PLAYED, ID, GM_ROOM, bodyOf, makesSound, stands, connect, answers, ROOM };
/** who plays what is at a slot, and what a track stands at: { slot, name } or null */
A.standBy = (/** @type {number} */ slot) => at(M.song, slot);
A.standOf = (/** @type {number} */ t) => {
  const slot = slotAt(M.song,t);
  if (slot < 0) return null;
  const q = M.song.tracks[room(M.song)]?.host.state;
  const name = q && T.namesOf(q).get(slot);
  return name ? {slot,name} : null;
};
A.standKinds = kinds; A.standLike = (/** @type {number} */ t) => likeOf(M.song.tracks[t]);
})();
