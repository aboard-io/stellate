// What the manual has to cover, taken from the program and from nowhere else: every command, SPL word, library function,
// effect, insert, filter, operator, wave, mangle, transition, tuning, destination, lane, table and page. ref.mjs prints
// it, coverage.mjs counts it.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { machine } from './machine.mjs';
import { splFile, splNames, splRead } from '../spl_files.mjs';

export const root = fileURLToPath(new URL('../..', import.meta.url));
export const json = f => JSON.parse(readFileSync(join(root, f), 'utf8'));
const lower = s => String(s).toLowerCase();

/** the command pages: a page's name, its title and the starts of the ids on it (the longest start that fits wins) */
export const COMMAND_PAGES = [
  ['song', 'Song and file commands', ['song', 'file', 'files', 'disk', 'init', 'memory', 'limits', 'edit', 'tempo', 'io']],
  ['view', 'View and page commands', ['view', 'go', 'app', 'dialog', 'list', 'machine', 'library', 'icon', 'text', 'patch']],
  ['transport', 'Transport and performance commands', ['transport', 'perform', 'play', 'keys', 'jam', 'follow', 'groove']],
  ['pattern', 'Pattern and note commands', ['pattern', 'note', 'notes', 'roll', 'step', 'phrase', 'rhythm', 'cell']],
  ['select', 'Selection commands', ['sel', 'sub']],
  ['mangle', 'Mangle commands', ['mangle', 'sdk']],
  ['track', 'Track, group and zone commands', ['track', 'group', 'zone', 'midi', 'tuning', 'plugin']],
  ['sound', 'Sound commands', ['sound', 'preset', 'presets', 'solid', 'morph']],
  ['op', 'Operator commands', ['op', 'fm', 'cube']],
  ['table', 'Wavetable commands', ['table']],
  ['modulation', 'Envelope, LFO and modulation commands', ['env', 'lfo', 'mod', 'filter']],
  ['paths', 'Path commands', ['path', 'paths']],
  ['drum', 'Drum and pad commands', ['drum', 'pad', 'dnb']],
  ['chip', 'Chip and driver commands', ['chip', 'drv']],
  ['voice', 'Voice commands', ['voice']],
  ['words', 'Lyric commands', ['words']],
  ['sample', 'Sample commands', ['sample']],
  ['audio', 'Audio track commands', ['audio', 'aud', 'clip', 'comp', 'free']],
  ['chord', 'Chord and progression commands', ['chord', 'chords', 'prog', 'pop']],
  ['arrange', 'Arrangement commands', ['arrange', 'scene', 'section', 'form', 'place', 'remix', 'marker']],
  ['automation', 'Automation commands', ['auto', 'lane']],
  ['mix', 'Mixer commands', ['mix', 'fx']],
  ['insert', 'Insert commands', ['insert']],
  ['loop', 'Looper, tape and deck commands', ['loop', 'tape', 'tapeTable', 'loss', 'dj']],
  ['labs', 'Lab commands', ['drone', 'west', 'videotape', 'filmLab', 'glitchLab', 'newSchool', 'synthbook', 'radiophonic', 'chordHarp', 'graphical', 'life']],
  ['band', 'Band and composer commands', ['band']],
  ['design', 'Design commands', ['design']],
  ['design-genre', 'Genre design commands', ['design.genre']],
  ['video', 'Video commands', ['vid', 'film']],
  ['motion', 'Motion commands', ['motion']],
  ['paint', 'Paint commands', ['paint']],
  ['room', 'Room and studio commands', ['room', 'studio', 'setup']],
  ['lesson', 'Lesson commands', ['course', 'tutorial']],
];
export const pageOfCommand = id => { let best = null; for (const [name, , starts] of COMMAND_PAGES) for (const s of starts) if ((id === s || id.startsWith(s + '.')) && (!best || s.length > best[1])) best = [name, s.length]; return best && best[0]; };

/** commands that are still in the program and change only what one of those screens showed. The Studio shows none of it */
const SHOWN = new Set(('arrange.view arrange.zoom arrange.follow arrange.picture auto.show lane.tab lane.tool lane.zoom band.any band.search band.sort band.toArrange chip.mac '
  + 'presets.feel presets.search presets.cat presets.pick preset.hear sample.clearSearch op.morphAxis op.morphDepth paint.exchange paint.pickup paint.step '
  + 'vid.previewLoop vid.previewMix chords.view chords.inspect chords.pick chord.select chord.close pop.open pop.close design.newMenu design.openMenu '
  + 'design.addMenu design.view design.rackZoom design.rackFit design.rackWide design.rackLook design.rackTake design.rackFindMenu design.rackFind '
  + 'design.listen design.code design.path design.studioMenu loss.view loss.lfo loss.deck mangle.select mix.view mix.scroll mix.pads mix.slot motion.tool '
  + 'op.toTable op.rack fm.wide cube.view cube.focus paint.focus rhythm.show room.tab room.melody.half sample.search sample.cat file.new file.open '
  + 'files.tab memory.view sound.toDriver sound.toChip presets.kind table.view table.page table.back midi.tab perform.expand perform.hold perform.play '
  + 'perform.record perform.set perform.slide perform.smooth perform.stop vid.timeMenu vid.scenes vid.more vid.view vid.wipePage vid.boxPage library.open '
  + 'view.more voice.wide course.show icon.edit ').trim().split(' '));
/** commands that the manual leaves out, being taken out of the program: machine.expanded (song.limits is in its place), and those of the
 *  old canvas screens (machine.html), which go with them. A name here that the program no longer has can be struck out. */
const LEAVING = new Set(('machine.expanded view.lores app.about op.morphMode file.save file.saveAs file.import vid.snapshot vid.blocksAir arrange.scroll scene.color scene.capture '
  + 'sample.import sample.next sample.prev perform.gesture perform.master remix.pad studio.open studio.leave studio.keep studio.fresh').split(' ')), WAYS = new Set('go.to go.map go.song go.back go.all go.zoom go.places go.where'.split(' ')) /* (the ways round the page. The other go.* open an old screen) */, leaving = id => !WAYS.has(id) && (LEAVING.has(id) || SHOWN.has(id) || /^(go|lo|setup|icon)\./.test(id));

let made = null;
export const facts = () => made || (made = collect());
async function collect() {
  const { w, A, C, Spl } = await machine(), M = w.S88, D = w.S88D, F = { w, A, C, Spl, M, D };
  // ---- commands
  F.commands = C.all().filter(c => !leaving(c.id)).map(c => { const spl = A.splHost.has(c.id), ctx = C.ctx(); let label = '', tip = ''; try { label = C.labelOf(c.id, {}); tip = C.tipOf(c.id, {}); } catch (e) { /* it needs its arguments */ }
    const range = (() => { try { return c.value ? C.range(c.id, {}) : null; } catch (e) { return null; } })(); void ctx;
    return { id: c.id, page: pageOfCommand(c.id), spl, label: /undefined|NaN/.test(label) ? '' : label, tip: /undefined|NaN/.test(tip) ? '' : tip, args: spl ? A.splArgs(c.id) : Object.entries(c.args || {}), scope: c.scope || '', keys: c.keys || null, range, value: c.value || null, confirm: !!c.confirm, needs: !!c.needs }; });
  // ---- the language
  F.keywords = Spl.KEYWORDS; F.functions = Spl.FUNCS;
  // ---- the libraries: each function with its inputs and the comment above it
  F.libraries = {};
  for (const n of splNames('libraries').sort()) { const src = splRead('libraries', n), p = Spl.parse(src), lines = src.split('\n'), head = []; for (const l of lines) { if (l[0] !== '#') break; head.push(l.replace(/^# ?/, '')); }
    const funcs = {}; for (const [f, d] of Object.entries(p.defs || {})) { const at = lines.findIndex(l => new RegExp('^def\\s+' + f + '\\s*\\(').test(l)), about = []; for (let i = at - 1; i >= 0 && /^#/.test(lines[i]); --i) about.unshift(lines[i].replace(/^# ?/, '')); const tag = /^@module ([A-Z][A-Z0-9 ]*?)((?: -?[0-9.]+)*)\s*$/.exec(about[0] || ''); if (tag) about.shift(); let end = at; while (end < lines.length && !/^end\b/.test(lines[end])) ++end; const source = lines.slice(at, end + 1).join('\n'); funcs[f] = { params: d.ps, comment: about.join(' '), source, module: tag && { title: tag[1], args: tag[2].trim() ? tag[2].trim().split(' ') : [], group: (/\bunit\(r, name, "([^"]+)"/.exec(source) || /\brole\(r, "([^"]+)"/.exec(source) || [])[1] || '' } /* (one that ADD MODULE offers) */ }; }
    F.libraries[n] = { uses: p.uses || [], comment: head.join('\n'), funcs, modular: /\/modular\//.test(splFile('libraries', n)), screen: n.startsWith('ui-') || n === 'faces' /* (a panel of the old screens) */ }; }
  F.fields = Object.fromEntries(Object.entries(A.splLibraries || {}).map(([n, l]) => [n, l.fields || {}]));

  // ---- the tables: a chapter each, its items by name
  const T = F.tables = {}, table = (name, title, part, items, more = {}) => { T[name] = { name, title, part, items, ...more }; };
  const P = q => ({ id: q.id, label: q.label, min: q.min, max: q.max, def: q.def, list: q.list || null, tip: q.help || '' });
  table('operators', 'Operators', 'sound', D.OPTYPES.filter(n => n !== 'OFF').map(n => { const k = M.KINDS[n]; return { name: n, tip: D.OPTYPE_TIP[n] || (k && k.tip) || '', group: k ? 'Modelled and complex sources' : 'Basic sources', models: k ? k.models : (M.WAVE_NAMES[n] || null), cost: k && k.cost, params: k ? dedupe(k.fields).map(([id, label, tip, bits]) => ({ id: label + (bits ? ' ' + modelsOf(bits, k.models) : ''), key: id, label, tip, models: bits ? modelsOf(bits, k.models, true) : null })) : [] }; }));
  table('waves', 'Oscillator waves', 'sound', M.WAVES.map((n, i) => ({ name: n, tip: D.WAVE_TIP[i] || '' })), { flat: true });
  table('algorithms', 'Operator algorithms', 'sound', M.ALGOS.map((a, i) => ({ name: a.name, tip: D.ALGO_TIP[i] || '', algo: a })), { flat: true });
  table('filters', 'Filters', 'sound', M.FILTER_LIB.map(([name, group, slots, shape, tip]) => ({ name, group: cap(group), tip, cost: slots, shape })), { flat: true, grouped: true });
  table('voices', 'Singing voices', 'sound', D.VOICE_TYPES.map(n => ({ name: n, tip: '' })), { flat: true });
  table('drums', 'Drum models', 'sound', M.DRUM_MODELS.map(n => ({ name: n, tip: '' })), { flat: true });
  table('lfo', 'LFO shapes and rates', 'modulation', M.LFO_SHAPES.map((n, i) => ({ name: n, tip: M.LFO_SHAPE_TIPS[i] || '' })), { flat: true, extra: [['Divisions of an LFO', M.LFO_DIVS]] });
  table('sources', 'Modulation sources', 'modulation', M.MOD_SRCS.filter(n => n !== 'OFF').map(n => ({ name: n, tip: '' })), { flat: true });
  table('destinations', 'Modulation destinations', 'modulation', groupsOf(M.DESTS), {});
  table('lanes', 'Automation lanes', 'modulation', M.LANES.map(l => ({ name: l.id || l, tip: '' })), { flat: true });
  table('articulations', 'Articulations', 'modulation', M.ARTICULATIONS.map(a => ({ name: a.id, tip: '', group: cap(a.family || '') })), { flat: true, grouped: true });
  table('effects', 'Send effects', 'mixing', M.FX_TYPES.filter(n => n !== 'OFF').map(n => ({ name: n, tip: (M.PACK[n] || {}).help || D.INSERT_TIP[n] || '', params: M.FX_PARAM_DEFS[n] ? M.FX_PARAM_DEFS[n].map(P) : (M.FX_PARAMS[n] || []).filter(Boolean).map((l, i) => ({ id: l, label: l, min: 0, max: D.FX_SYNC && 0 || 100, def: null, tip: '', slot: i })) })));
  table('inserts', 'Insert effects', 'mixing', M.INSERT_TYPES.filter(t => t.name !== 'OFF').map(t => ({ name: t.name, tip: t.help || D.INSERT_TIP[t.name] || '', modes: t.modes || null, side: !!t.key, steps: !!t.steps, cost: M.INS_COST && M.INS_COST[t.name], params: (t.params || []).map(P) })));
  table('mangles', 'Mangles', 'writing', M.MANGLES.map(m => ({ name: m.name, tip: m.help || '', kind: m.kind, modes: m.modes, text: m.text, params: (m.params || []).map(P) })));
  table('scales', 'Scales', 'writing', Object.entries(M.SCALES).map(([n, s]) => ({ name: n, tip: '', steps: s })), { flat: true });
  table('chords', 'Chord qualities', 'writing', M.CHORD_QUALITIES.map(n => ({ name: n, tip: '', sign: M.CHORD_QUALITY_NAMES[n], tones: chordTones(M, n) })), { flat: true });
  table('tunings', 'Tunings', 'writing', D.TUNINGS.map(t => ({ name: t.name, tip: t.tip || '', scale: t.t && t.t.scale })), { flat: true });
  table('transitions', 'Section transitions', 'arranging', M.TRANSITIONS.map(t => ({ name: t.name, tip: t.tip || '' })), { flat: true });
  const nodes = (N, name, title) => table(name, title, 'words', Object.entries(N.NODES).map(([n, d]) => ({ name: n, group: cap(d.group || ''), tip: d.about || '', ins: d.ins || [], outs: d.outs || [], params: (d.params || []).map(([id, def, min, max]) => ({ id, label: id, min, max, def, tip: '', plain: true })) })), { words: true });
  nodes(w.S88Micro, 'dsp', 'Sound program nodes'); nodes(w.S88Pix, 'pixel', 'Picture program nodes'); nodes(w.S88Note, 'note', 'Note program nodes');
  table('effect-words', 'Words in an effect block', 'words', Object.entries({ ...w.S88Effect.signatures, ...Object.fromEntries(Object.entries(w.S88Effect.FNS).map(([k, v]) => [k, w.S88Effect.signatures[k] || v])) }).map(([n, s]) => ({ name: n, tip: '', takes: Array.isArray(s) ? s : [] })), { words: true, flat: true });
  table('mangle-words', 'Words in a mangle block', 'words', [...Object.keys(w.S88Mangle.READS).map(n => ({ name: n, group: 'Reads', tip: '' })), ...w.S88Mangle.ENDS.map(n => ({ name: 'set ' + n, group: 'Results', tip: '' })), ...Object.keys(w.S88Mangle.FNS).map(n => ({ name: n + '()', group: 'Functions', tip: '' }))], { words: true, flat: true, grouped: true });
  // the wave sets and the recorded sounds: by family, since a list of names is what a reader looks for
  table('wavetables', 'Wave sets', 'sound', byKey(M.TABLE_ROM, t => cap(t.cat || 'Other')).map(([g, l]) => ({ name: g, tip: '', names: l.map(t => [t.name, (t.dims || []).filter(x => x > 1).join(' x ') || '1']) })));
  let bank = []; try { const s = json('ui/samples/index.json'); bank = Array.isArray(s) ? s : s.samples || s.list || Object.values(s)[0]; } catch (e) { bank = []; } F.bank = bank;
  // ---- the REPL's words and the keys
  const R = w.S88Repl || replOf(); F.repl = (R && R.CMD_SPECS) || [];
  F.genres = genresOf(w);
  F.schema = w.S88Schema;
  return F;
}
const cap = s => (/^[^a-z]*$/.test(s) ? (s.length <= 3 ? s : s[0] + lower(s.slice(1))) : s);
const byKey = (l, f) => { const m = new Map(); for (const x of l) { const k = f(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return [...m]; };
const groupsOf = l => byKey(l, x => x.group).map(([g, xs]) => ({ name: g, tip: '', params: xs.map(x => ({ id: x.id, label: x.id, min: x.min, max: x.max, def: null, tip: '', curve: x.curve, whole: !!x.int, scope: x.scope, need: x.need })) }));
const modelsOf = (bits, models, all) => { const l = models.filter((_, i) => Math.floor(bits / 2 ** i) % 2); return all ? l : '(' + (l.length > 3 ? l.slice(0, 3).join(', ') + ' ...' : l.join(', ')) + ')'; };
const dedupe = f => f;
const chordTones = (M, q) => { try { return (M.CHORD_TONES || M.QUALITY || {})[q] || null; } catch (e) { return null; } };
const replOf = () => { try { globalThis.window.eval ? 0 : 0; const src = readFileSync(join(root, 'ui/repl-engine.js'), 'utf8'), i = src.indexOf('const CMD_SPECS = ['), j = src.indexOf('\n];', i); return { CMD_SPECS: new Function('return ' + src.slice(i + 18, j + 2))() }; } catch (e) { return null; } };
const genresOf = w => { const G = w.S88Genres || w.S88Band || null; return G ? Object.keys(G) : []; };
