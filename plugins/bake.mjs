// The Mac plug-ins' sounds, worked out before they are built: each preset of plugins/catalog.json as the song the engine plays, and
// each of its knobs as the numbers in that song the host's parameter moves (docs/TARGETS.md, The plug-ins).
//   node plugins/bake.mjs OUT [ID ...]     OUT/ID/plugin.json (what it is, its parameters, its presets' names) and
//                                          OUT/ID/bank.txt (one preset a line: {song, doc?, p: [where each parameter stands, 0..1]})
//                                          OUT/ID/settings.txt (every setting it has, and what each parameter covers: the test's)
// A parameter: { id, since (plugins/param-ids.json), name, short, group, unit, min, max, curve, names?, sets }: plugins/ui/moves.js says what each is.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { idOf, meaning, table, proposed } from './param-ids.mjs';
import { RACKS, PATCH, LFO, LOGS, DRONE_FIRST, FIRST, ON, west as WEST, leaves, covers } from './settings.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(HERE), UI = path.join(ROOT, 'ui');
const [out, ...only] = process.argv.slice(2); if (!out) { console.error('node plugins/bake.mjs OUT [ID ...]'); process.exit(2); }
const catalog = JSON.parse(fs.readFileSync(path.join(HERE, 'catalog.json'), 'utf8'));
const H = createRequire(import.meta.url)('../tests/headless.js').boot(); await H.ready;
const W = globalThis.window, M = W.S88, A = W.S88App, C = W.S88C, HS = W.S88Hosts, O = W.S88Ops, clone = x => JSON.parse(JSON.stringify(x));
const patches = new Map(JSON.parse(fs.readFileSync(path.join(UI, 'presets/patches.json'), 'utf8')).map(x => [x.name, x.patch])), kits = new Map(JSON.parse(fs.readFileSync(path.join(UI, 'presets/kits.json'), 'utf8')).map(x => [x.name, x]));
// Preserve the operators addressed by existing automation. The app now stores
// these sounds as instrument controls, with a different set of parameters.
// MIT, ui/presets/patches.json at 0f48fa405c140aa5173905d9ab3f17f79f0c0fa6.
const models = JSON.parse(fs.readFileSync(path.join(HERE, 'model-patches.json'), 'utf8'));
const at = (o, p) => p.reduce((q, k) => (q == null ? undefined : q[k]), o), nice = s => { s = String(s).replace(/_/g, ' ').trim(); return s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s; };

/** a song of one track, with nothing on the master but a limiter that catches what would clip */
function single(track, more = {}) {
  const s = M.initSong(1), tr = Object.assign(s.tracks[0], track); s.id = 'plugin'; s.name = 'PLUGIN'; delete s.host;
  tr.level = 80; tr.pan = 0; tr.color = 'RED'; tr.midiCh = 1; tr.cur = 0; delete tr.mute; delete tr.solo;
  tr.patterns = [Object.assign(clone(M.initSong(1).tracks[0].patterns[0]), { notes: [] })]; tr.inserts = (tr.inserts || []).filter(x => x && x.type !== 'OFF');
  Object.assign(s.mix, { comp: 0, glue: 0, tape: 0, monoBass: 0, limiter: 1, ceiling: -0.3, dither: 0 }); if (s.fx) s.fx = s.fx.map(f => Object.assign(f, { type: 'OFF', ret: 0 }));
  return Object.assign(s, more);
}
const V = createRequire(import.meta.url)('./ui/moves.js'), words = W.S88Settings.nice, SCHEMA = W.S88Schema, first = 'Main';
/** a place in a song made to say what it leaves to its default (a host's value is put only where there is one) */
const fill = (song, params) => { for (const q of params) for (const s of q.sets) if (s.or !== undefined && !s.sub) { const o = at(song, s.path.slice(0, -1)), k = s.path[s.path.length - 1]; if (o && o[k] === undefined) o[k] = s.or; } return song; };
const SHORT = { oscillator: 'Osc', envelope: 'Env', filter: 'Flt', second: '2nd', microphone: 'Mic', microphones: 'Mics', loudness: 'Amp', resonance: 'Res', attack: 'Atk', decay: 'Dec', sustain: 'Sus', release: 'Rel', voice: 'V', effect: 'Fx', feedback: 'Fb', route: 'Rt', amount: 'Amt', depth: 'Dpt', speed: 'Spd', triangle: 'Tri', setting: 'Set', stage: 'St', track: 'Trk', left: 'L', right: 'R', level: 'Lvl', width: 'Wid', 'and': '', the: '', of: '', to: '', takes: '', moves: '', at: '', each: '', on: 'On', from: 'From', frequency: 'Frq', cutoff: 'Cut', amplifier: 'Amp', mixer: 'Mix', channel: 'Ch', follows: 'Fol', keys: 'Keys' };
/** a name in eight letters or fewer, another for each: what is said of it from the shortest words up, numbers kept whole */
function shorts(list) {
  const used = new Set(); const cut = (name, spare) => { const w = name.replace(/[^\w# ]/g, ' ').split(/\s+/).filter(Boolean).map((x, i) => { const l = x.toLowerCase(); let y = SHORT[l] ?? (x.length > 4 ? x[0] + x.slice(1).replace(/[aeiou]/g, '') : x); if (i || /^[a-z]/.test(y)) y = y.slice(0, 1).toUpperCase() + y.slice(1); return y; }).filter(Boolean); const size = () => w.join('').length; while (size() > 8 - spare) { let k = -1; w.forEach((x, i) => { if (!/^\d+$/.test(x) && x.length > 1 && (k < 0 || x.length > w[k].length)) k = i; }); if (k < 0) { w.splice(-2, 1); continue; } w[k] = /\d$/.test(w[k]) && w[k].length > 2 ? w[k].slice(0, -2) + w[k].slice(-1) : w[k].slice(0, -1); } return w.join(''); };
  for (const p of list) { if (p.name.length <= 8 && !used.has(p.name)) { p.short = p.name; used.add(p.name); } }
  for (const p of list) { if (p.short) continue; let s = cut(p.name.replace(/ to$/, ' goal'), 0); for (let i = 2; used.has(s); ++i) s = cut(p.name, String(i).length) + i; p.short = s; used.add(s); }
}
// the first twelve or so are the ones that matter most: a host's own page, and many a controller, shows eight. The rest are by module, each
// module together. (before a preset says where each stands: that is by their order)
const order = params => { for (const p of params) if (!p.group) p.group = first; const seen = [...new Set(params.map(p => p.group))]; if (seen.includes(first)) seen.sort((a, z) => (z === first) - (a === first)); params.sort((a, z) => seen.indexOf(a.group) - seen.indexOf(z.group)); return params; };
const bank = (params, songs) => order(params) && songs.map(({ name, song, doc, map }) => { fill(song, params); return { name, line: { song, ...(doc ? { doc } : {}), ...(map ? { map } : {}), p: params.map(q => { const x = V.stands(q, song, ((map && map[q.key]) || q.sets)[0]); return x < 0 ? V.norm(q, q.sets[0].or ?? q.min) : Math.round(x * 1e6) / 1e6; }) } }; });

const KINDS = {
  track() {
    const params = M.TRACK_PARAMS.filter(p => p.at[0] === 'patch' || p.id === 'decay')
      .map(({ id, name, min, max, at, def }) => ({ key:id, name:nice(name), min, max,
        sets:[{ path:['tracks',0,...at], t:[min,max], or:def }] }));
    // The state map supplies the model's limits. The same public control
    // always has the same address, even on models with a different range.
    for (const key of [...new Set(Object.values(M.INSTRUMENTS).flatMap(x=>Object.keys(x.limits || {})))].sort())
      params.push({key:'model:'+key,name:'Model '+key,min:0,max:100,unit:'%',
        sets:[{path:['tracks',0,'patch','instrument','controls',key],t:[0,100]}]});
    const initial = single({patch:M.patch(clone(patches.get('Grand piano, model')))});
    return { params, all:params.map(p=>p.key), presets:bank(params,[{name:'Grand piano',song:initial},{name:'Upright piano',song:single({patch:M.patch(clone(patches.get('Upright piano, model')))})}]) };
  },
  effect(e) {
    // Use the same preset expander as the board, including the Loop palettes
    // and the additional Library folder. No user presets enter the bundle.
    const require = createRequire(import.meta.url);
    require('../ui/kit/fx-face.js');
    require('../ui/kit/fx-labs.js');
    const type = e.insert, x = M.insert({ type }), sheet = W.S88FxFace.sheetOf(x, M.initSong(1));
    const defs = W.S88D.insertParams(x), path = ['tracks', 0, 'inserts', 0];
    const loop = type === 'LOOPLAB', used = new Set(['Mix','On']);
    const params = defs.map((d,k) => {
      const q = sheet.params[k], min = d.min ?? 0, max = d.max ?? 100;
      const group = loop ? 'Deck ' + 'ABCD'[Math.floor(k/12)] : q.out ? first : q.group || first;
      let name = loop ? group + ' ' + q.label.replace(/^.[ ]· /, '') : q.label;
      if (/^Part /.test(group) && name !== group) name = name==='Part' ? group : group + ' ' + name.replace(/ \d+$/, '');
      const n = d.id.match(/\d+$/)?.[0];
      if (n && !loop && !/\d/.test(name)) name += ' ' + n;
      if (used.has(name)) name = group + ' ' + name;
      if (used.has(name)) name += ' ' + d.id;
      used.add(name);
      const scaled = ['linear','exp'].includes(q.scale) && q.high > q.low && !loop;
      const marks = q.scale==='switch' ? {0:'Off',100:'On'} : q.marks;
      return { name, group, key:'control.' + d.id, slot:k, ...(marks ? {marks} : {}),
        min:scaled?q.low:min, max:scaled?q.high:max, unit:scaled?q.unit:loop?q.unit:q.list?'':'%',
        ...(scaled && q.scale==='exp' && q.low>0 ? {curve:'log'} : {}),
        ...(q.list ? {names:q.list} : {}), sets:[{path:[...path,'p',k],t:[min,max]}] };
    });
    // Matrix codes are sparse. In the second bank 1.25 and 1 address
    // different controls. Never pass arbitrary fractions to the face.
    if (!loop) {
      const {matrix,fields,kind} = sheet.lab;
      const targets = new Map([[99,'Mix']]);
      for (const q of params) {
        const k = q.slot;
        if (k && fields[k][3]) continue;
        if (k < matrix) targets.set(k < 64 ? k : k-64+.25,q.name);
        else if (k < matrix+96) {
          if ((k-matrix)%3===2) targets.set(64+(k-matrix-2)/3,q.name);
        } else if (kind==='delay' && k>=matrix+98) targets.set(k-98-64+.25,q.name);
        else if (!['pitch','beat','delay'].includes(kind) && k>=matrix+97) targets.set(k-97,q.name);
      }
      const source = ['Off','Wave 1','Wave 2','Wave 3','Wave 4','Envelope 1','Envelope 2','Follower'];
      const sources = new Map([[0,'Off']]);
      for (let via=0;via<8;++via) for (let from=1;from<8;++from)
        sources.set(from+8*via,source[from]+(via?' via '+source[via]:''));
      for (let r=matrix;r<matrix+96;r+=3) for (const [j,list] of [sources,targets].entries()) {
        const q=params[r+j], codes=[...list.keys()].sort((a,b)=>a-b);
        q.names=codes.map(code=>list.get(code));
        q.min=0; q.max=codes.length-1;
        q.sets[0].t=codes;
      }
    }
    for (const key of ['mix','on']) {
      const max = key==='mix'?100:1;
      params.push({name:nice(key),key,min:0,max,unit:max===1?'':'%',...(max===1?{names:ON}:{}),sets:[{path:[...path,key],t:[0,max]}]});
    }
    // The face packs three independent settings into each wave clock.
    // Expose those settings separately, leaving the track-owner bits alone.
    if (!loop) for (let wave=0;wave<4;++wave) {
      for (const [field,shift] of [['Clock',0],['Turns',6],['Beats',10]]) {
        const key = 'wave'+(wave+1)+'.'+field.toLowerCase(), max = shift ? 15 : 4;
        params.push({name:'Wave '+(wave+1)+' '+field.toLowerCase(),group:'Timing',key,wave,shift,
          unit:'', min:shift?1:0, max:shift?16:4, ...(shift ? {steps:16} :
            {names:['Free','Division','Follow','Multiply','Restart']}),
          sets:[{path:['timing',key],t:[0,max]}]});
      }
    }
    const before = W.S88L;
    W.S88L = {presets:{inserts:require('../ui/presets/inserts.json')}};
    const sounds = W.S88Labs.library({sheet,x:()=>x,full:()=>x.p.slice()}).filter(p=>p.p);
    W.S88L = before;
    const names = new Set();
    const songs = sounds.map(p => {
      let name = p.label.replace(/leveller/g,'leveler');
      if (names.has(name)) name += ' (library)';
      names.add(name);
      const insert = {...x, p:p.p, mix:p.mix??x.mix, on:p.on??1, rows:p.rows||[], labClock:p.labClock||[0,0,0,0], gain:p.gain||0, ir:p.ir||''};
      const timing = Object.fromEntries(params.filter(q=>q.wave!=null).map(q=>
        [q.key,(insert.labClock[q.wave]>>q.shift)&(q.shift?15:7)]));
      return { name, song:{bpm:120,key:0,scale:'MAJOR',timing,tracks:[{mode:4,inserts:[insert]}]} };
    });
    return {params, sheet, all:params.map(p=>p.key), presets:bank(params,songs), keyed:!!W.S88D.insertDef(type).keyed};
  },

  west(e) {
    const D = W.S88WestDistributorDsp || (createRequire(import.meta.url)('../ui/west-distributor-dsp.js'), globalThis.S88WestDistributorDsp || W.S88WestDistributorDsp);
    const list = Object.values(D.PRESETS), P = [['Master', ['master']], ['Spring', ['spring']], ...[0, 1, 2, 3].map(c => ['Channel ' + (c + 1) + ' level', ['distLevel', c]]), ...[0, 1, 2, 3].map(c => ['Dial ' + (c + 1) + ' rate', ['rates', c]]), ['Fold', ['mixer', 0, 1]], ['FM', ['mixer', 0, 2]]];
    const params = [...P.map(([name, p]) => ({ name, unit: '%', min: 0, max: 100, sets: [{ path: p, t: [0, 1] }] })), ...WEST().map(([p, group, name, r, c]) => (typeof r[0] === 'string' ? { name, group, unit: '', min: 0, max: r.length - 1, names: c, sets: [{ path: p, words: r, t: [0, r.length - 1] }] }
      : c === 'keys' ? { name, group, unit: 'keys', min: r[0], max: r[1], steps: r[1] - r[0] + 1, sets: [{ path: p, t: r }] } : c ? { name, group, unit: '', min: 0, max: 1, names: c, sets: [{ path: p, t: r }] } : { name, group, unit: '%', min: r[0] * 100, max: 100, sets: [{ path: p, t: r }] }))];
    return { params, all: leaves({ ...D.createState('sf1966') }), presets: bank(params, list.map(p => { const s = D.createState(p.id); if (s.preset !== p.id) D.applyPreset(s, p.id); return { name: nice(p.name), song: Object.assign(clone(s), { power: false }) }; })) };
  },
  drone(e) {
    const D = W.S88DroneVoices, T = W.S88DroneTunings, box = ['tracks', 0, 'inserts', 0, 'drone'], logs = LOGS(D), DIVS = M.LFO_DIVS.map(x => words(x).replace('Dot', 'dot'));
    // Probe four continuous insert controls. Presets keep their own insert types.
    const whole = D.state({ inserts: Array.from({ length: D.INSERTS }, (_, i) => ({ id: i + 1, type: 'USER' })) }), first12 = new Map(DRONE_FIRST);
    /** the place a control sets, found by setting it */
    const place = id => { const a = clone(whole), b = clone(whole), ca = D.control(a, id), cb = D.control(b, id); if (!ca) return null; ca.set(ca.lo); cb.set(cb.hi); let to = null; const walk = (x, y, p) => { if (typeof y !== 'object' || !y) { if (x !== y) to = p; return; } for (const k of Object.keys(y)) walk(x[k], y[k], [...p, Array.isArray(y) ? (p.length === 1 && p[0] === 'inserts' ? { id: y[k].id } : +k) : k]); }; walk(a, b, []); return { c: ca, to }; };
    const insert = k => { const most = Object.fromEntries(M.INSERT_TYPES.filter(t => t.params[k] && t.params[k].list).map(t => [t.name, t.params[k].list.length - 1])); return i => ({ of: ['inserts', { id: i }, 'type'], most }); };
    const turn = (id, group) => { // (one that an LFO can move too: the lab says its range, its words and how it reads)
      const { c, to } = place(id), leaf = id.split('.').pop(), say = first12.get(id), l = logs[id] || logs[leaf], key = leaf === 'ratio', fx = /^i(\d+)\.p(\d)$/.exec(id), name = say || (fx ? `Effect ${fx[1]} setting ${fx[2]}` : /^i\d+\.mix/.test(id) ? `Effect ${id.slice(1).split('.')[0]} mix` : words(c.name).replace(/^(\d)/, 'Band $1')), q = { name: name === 'Low' ? 'Band low' : name, group: say ? first : group, unit: '%', min: c.lo, max: c.hi, sets: [{ path: box, sub: to, t: [c.lo, c.hi] }] };
      if (say) return { ...q, min: 0, max: 100 };
      if (key) return { ...q, name: q.name.replace('ratio', 'pitch in the tuning'), min: 0, max: 100, sets: [{ path: box, sub: to, t: [0, 60], by: { of: ['tuning'], most: Object.fromEntries(T.LIST.map(t => [t.id, t.pitches.length - 1])) } }] };
      if (fx) { const by = insert(+fx[2] - 1)(+fx[1]); return { ...q, min: 0, max: 100, sets: [{ path: box, sub: to, t: [0, 100], ...(Object.keys(by.most).length ? { by } : {}) }] }; }
      if (l) { const [unit, f] = l; if (Math.abs(Math.log(f((c.lo + c.hi) / 2) / Math.sqrt(f(c.lo) * f(c.hi)))) > 1e-6) throw new Error(id + ' is no longer by octaves'); return { ...q, unit, min: +f(c.lo).toPrecision(6), max: +f(c.hi).toPrecision(6), curve: 'log' }; }
      if (leaf === 'color') return { ...q, unit: '', min: 0, max: D.COLORS.length - 1, names: D.COLORS.map(words), between: 1 };
      if (leaf === 'holes') return { ...q, unit: '', steps: c.hi - c.lo + 1 };
      if (['x', 'y', 'z'].includes(leaf)) return { ...q, min: 0, max: 100 };
      return { ...q, unit: { fine: 'cents', tune: 'st', pan: 'pan', turn: '\u00b0', tilt: '\u00b0', phase: '\u00b0', start: '\u00b0' }[leaf] || '%' };
    };
    const pick = (group, name, sub, names, w) => ({ name, group, unit: '', min: 0, max: names.length - 1, names, sets: [{ path: box, sub, ...(w ? { words: w } : {}), t: [0, names.length - 1] }] }), n = (count, f) => Array.from({ length: count }, (_, i) => f(i + 1)).flat(), CUBES = D.CUBES, KINDS_ = D.MODULE_KINDS.map(k => k[0]);
    const params = [...['drive', 'space', 'level', 'feed'].map(id => turn(id)), ...['glide', 'spread'].map(k => ({ name: first12.get(k), group: first, unit: '%', min: 0, max: 100, sets: [{ path: box, sub: [k], t: [0, 100] }] })), ...n(4, i => [turn(`v${i}.level`)]), turn('orbit.speed'),
      { ...pick('Notes', 'Tuning', ['tuning'], T.LIST.map(t => words(t.name)), T.LIST.map(t => t.id)), sets: ['tuning', 'ratios'].map(k => ({ path: box, sub: [k], words: T.LIST.map(t => (k === 'tuning' ? t.id : JSON.parse(D.told(D.state({ ...whole, tuning: t.id }))[0][1]).ratios)), t: [0, T.LIST.length - 1] })) }, pick('Notes', 'Key', ['root'], D.NOTES), { name: 'Octave', group: 'Notes', unit: '', min: 0, max: 5, steps: 6, sets: [{ path: box, sub: ['oct'], t: [0, 5] }] },
      ...n(4, i => { const g = 'Voice ' + i, v = ['voices', i - 1]; return [turn(`v${i}.ratio`, g), turn(`v${i}.fine`, g), turn(`v${i}.pan`, g), turn(`v${i}.noise`, g), turn(`v${i}.color`, g), pick(g, g + ' cube', [...v, 'cube'], CUBES.map(words), CUBES), ...['x', 'y', 'z'].map(k => turn(`v${i}.${k}`, g)), pick(g, g + ' muted', [...v, 'mute'], ON), pick(g, g + ' alone', [...v, 'solo'], ON),
        pick(g, g + ' in orbit', [...v, 'orbit'], ON), ...['size', 'stretch', 'turn', 'tilt', 'period', 'start'].map(k => turn(`v${i}.${k}`, g)), pick(g, g + ' orbit held', [...v, 'still'], ON), pick(g, g + ' orbit backwards', [...v, 'back'], ON), turn(`v${i}.shut`, g), turn(`v${i}.fall`, g), turn(`v${i}.holes`, g), ...n(16, k => [turn(`v${i}.peg${k}`, g)])]; }),
      ...n(8, i => { const g = 'Feedback ' + i; return [pick(g, g + ' kind', ['modules', i - 1, 'kind'], KINDS_.map(words), KINDS_), ...['tune', 'tone', 'level'].map(k => turn(`f${i}.${k}`, g))]; }),
      ...n(D.BANDS.length, i => [turn('bank.' + i, 'Filter bank')]), ...['time', 'feedback', 'tone', 'mix'].map(k => turn('delay.' + k, 'Delay')), pick('Delay', 'Delay in time', ['delay', 'div'], DIVS.slice(0, D.DELAY_DIVS + 1)),
      pick('Orbit', 'Orbit for', ['orbit', 'for'], ['Headphones', 'Speakers'], ['PHONES', 'SPEAKERS']), turn('orbit.doppler', 'Orbit'), ...['rate', 'soft', 'swing'].map(k => turn('pulse.' + k, 'Pulse')), pick('Pulse', 'Pulse in time', ['pulse', 'div'], DIVS.slice(0, D.DELAY_DIVS + 1)),
      ...n(D.LFOS, i => { const g = 'LFO ' + i, l = ['lfos', i - 1]; return [turn(`lfo${i}.rate`, g), turn(`lfo${i}.depth`, g), pick(g, g + ' shape', [...l, 'shape'], M.LFO_SHAPES.map(words)), pick(g, g + ' in time', [...l, 'div'], DIVS), ...['phase', 'x', 'y', 'z'].map(k => turn(`lfo${i}.${k}`, g))]; }),
      ...n(D.INSERTS, i => { const g = 'Effect ' + i; return [pick(g, g + ' on', ['inserts', { id: i }, 'on'], ON), turn(`i${i}.mix`, g), ...n(7, k => [k > 4 ? { name: `${g} setting ${k}`, group: g, unit: '%', min: 0, max: 100, sets: [{ path: box, sub: ['inserts', { id: i }, 'p', k - 1], t: [0, 100], by: insert(k - 1)(i) }] } : turn(`i${i}.p${k}`, g)])]; })];
    // Keep the previous order for hosts that remember a knob by index.
    params.push(turn('pulse.follower', 'Pulse'), turn('pulse.bar', 'Pulse'));
    const all = leaves({ ...whole, inserts: Object.fromEntries(whole.inserts.map(x => [x.id, { ...x, p: Array(7).fill(0) }])) });
    return { params, all, presets: bank(params, e.drones.map(id => { const s = D.preset(id), song = D.song(s), p = D.PRESETS.find(x => x.id === id); song.id = 'plugin'; return { name: nice(p.name), song, doc: s }; })), root: D.root(D.preset(e.drones[0])) };
  },
  model(e) {
    const songs = e.presets.map(q => {
      const patch = clone(models[q.from] || patches.get(q.from) || (() => { throw new Error('No sound called ' + q.from); })()), full = M.patch(patch), { env, ...op } = q.op; Object.assign(full.ops[0], op); Object.assign(full.ops[0].env, env || {});
      full.name = q.name; full.filter = 1; full.cut = 127; full.res = 0; Object.assign(full, q.patch); return { name: q.name, song: single({ name: q.name.toUpperCase().slice(0, 14), mode: e.mono && !q.poly ? 1 : 0, patch: full }) };
    });
    // each number of the instrument has a name for what is played: one parameter for them all, called by each
    const wordsOf = new Map(); for (const { song } of songs) { const o = song.tracks[0].patch.ops[0]; for (const [k, label, , mask] of M.KINDS[o.type].fields) { if (mask && !(Math.floor(mask / 2 ** o.wave) % 2)) continue; if (!wordsOf.has(k)) wordsOf.set(k, new Set()); wordsOf.get(k).add(nice(label)); } }
    const op = ['tracks', 0, 'patch', 'ops', 0], top = k => (['pos', 'posY', 'posZ'].includes(k) ? 127 : 100), pct = { unit: '%', min: 0, max: 100 };
    const params = [...['pos', 'posY', 'posZ', 'damp', 'snap', 'cons', 'breath', 'dens', 'detune', 'sub'].filter(k => wordsOf.has(k)).map(k => ({ name: [...wordsOf.get(k)].slice(0, 3).join(' / '), field: k, ...pct, sets: [{ path: [...op, k], t: [0, top(k)] }] })),
      { name: 'Tone', ...pct, sets: [{ path: ['tracks', 0, 'patch', 'cut'], t: [30, 127] }] }, ...(e.mono || e.id === 'stellate-strings' ? [{ name: 'Attack', unit: 'ms', min: 0, max: 2000, curve: 'square', sets: [{ path: [...op, 'env', 'a'], t: Array.from({ length: 33 }, (_, i) => Math.round(2000 * (i / 32) ** 2)) }] }] : []),
      { name: 'Release', unit: 'ms', min: 0, max: 4000, curve: 'square', sets: [{ path: [...op, 'env', 'r'], t: Array.from({ length: 33 }, (_, i) => Math.round(4000 * (i / 32) ** 2)) }] }, { name: 'Play', unit: '', min: 0, max: 1, names: ['Chords', 'One note'], sets: [{ path: ['tracks', 0, 'mode'], t: [0, 1] }] }, { name: 'Level', ...pct, sets: [{ path: ['tracks', 0, 'level'], t: [0, 100] }] }].filter(p => !(e.without || []).includes(p.name));
    // and the rest of the sound: the schema says each one's range and its choices (ui/os/doc/schema.js, settings.js), settings.mjs what it is called here
    const S = W.S88Settings, node = p => p.split('.').reduce((x, k) => (/^\d+$/.test(k) ? x.item : x.fields[k]), SCHEMA.patch), have = () => new Set(params.map(p => p.sets[0].path.join('.')));
    const add = (p, group, name, o = {}) => { const s = node(p), d = S.how(s, p.split('.').pop()), path = ['tracks', 0, 'patch', ...p.split('.').map(k => (/^\d+$/.test(k) ? +k : k))], names = o.names || (d.choices && d.choices.map(x => (/^[\d./]+K$/.test(x) ? x : x))) || (d.control === 'switched' ? ON : null), lo = o.min ?? s.min, hi = o.max ?? s.max; if (have().has(path.join('.'))) return;
      const long = d.curve === 'cube'; params.push({ name, group, field: undefined, unit: names ? '' : o.unit || d.unit || '', min: names ? 0 : o.show ? o.show[0] : lo, max: names ? names.length - 1 : o.show ? o.show[1] : hi, ...(long ? { curve: 'cube' } : {}), ...(names ? { names } : s.t === 'int' && hi - lo <= 32 && !o.show ? { steps: hi - lo + 1 } : {}), ...(o.none ? { none: o.none } : {}), sets: [{ path, t: names ? [0, names.length - 1] : [lo, hi], ...(long ? { as: 1 } : {}), or: s.def }] }); };
    for (const [p, group, name, o] of PATCH) add(p, group, name, o);
    const routes = new Map(); for (const { song } of songs) song.tracks[0].patch.mod.forEach((m, k) => { if (m.amt) { if (!routes.has(k)) routes.set(k, new Set()); routes.get(k).add(m.src + ':' + m.dst); } }); // (what no preset joins moves nothing, so it is not offered)
    const lfo = { 2: 0, 3: 1, 12: 2, 13: 3 }, uses = new Set([...routes.values()].flatMap(s => [...s].map(x => lfo[+x.split(':')[0]]))), end = { 'TABLE X': 'pos', 'TABLE Y': 'posY', 'TABLE Z': 'posZ' };
    for (const i of [0, 1, 2, 3]) if (uses.has(i)) for (const [k, w, o = {}] of LFO) if (k === 'rate') { const hz = v => 0.02 * 2 ** (v * 12 / 127), { min, max } = node('lfo.0.rate'); params.push({ name: `LFO ${i + 1} ${w}`, group: 'LFO ' + (i + 1), unit: 'Hz', min: +hz(min).toPrecision(6), max: +hz(max).toPrecision(6), curve: 'log', sets: [{ path: ['tracks', 0, 'patch', 'lfo', i, 'rate'], t: [min, max] }] }); } else add(`lfo.${i}.${k}`, 'LFO ' + (i + 1), `LFO ${i + 1} ${w}`, o.names === 'divs' ? { names: M.LFO_DIVS.map(x => words(x).replace('Dot', 'dot')) } : k === 'shape' ? { names: M.LFO_SHAPES.map(words) } : o);
    for (const [k, s] of [...routes].sort((a, b) => a[0] - b[0])) { const [src, dst] = [...s][0].split(':'), what = end[dst] && [...(wordsOf.get(end[dst]) || [dst])].slice(0, 2).join(' or '); add(`mod.${k}.amt`, 'What moves what', s.size > 1 ? `Route ${k + 1}` : `${words(M.MOD_SRCS[src])} to ${(what || words(dst)).replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())}`, { unit: '%' }); }
    const patch = songs[0].song.tracks[0].patch, all = leaves({ ...patch, ops: Object.fromEntries(patch.ops.map((o, i) => [i, { ...Object.fromEntries([...['type', 'wave', 'level', 'vel', 'fine', 'keytrack', 'bend', ...wordsOf.keys()].map(k => [k, o[k]]), ['env', o.env]]) }])), lfo: Object.fromEntries((patch.lfo || []).filter((_, i) => uses.has(i)).map((l, _i, _a) => [(patch.lfo || []).indexOf(l), l])), mod: Object.fromEntries(patch.mod.map((m, k) => [k, m]).filter(([k]) => routes.has(k))) });
    return { params, all: [...all, 'mode', 'track level'], presets: bank(params, songs) };
  },
  async rack(e) {
    const ids = [...e.racks, ...fs.readdirSync(path.join(UI, 'spl/racks')).filter(f => f.startsWith(e.rackPrefix)).map(f => f.slice(0, -4)).sort()], songs = [], own = e.id.replace('-', ''), panel = new Map(); let params = null;
    for (const id of ids) {
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1); const r = await A.splRun(fs.readFileSync(path.join(UI, 'spl/racks', id + '.spl'), 'utf8')); H.frames(1); if (r && r.ok === false) throw new Error(id + ': ' + r.error);
      const whole = M.song, t = whole.tracks.findIndex((_, i) => HS.at(whole, i)), tr = clone(whole.tracks[t]); if (t < 0) throw new Error(id + ': no rack');
      let doc = single({ name: e.name.toUpperCase(), mode: tr.mode, patch: tr.patch, inserts: tr.inserts }, { tables: clone(whole.tables), micro: clone(whole.micro) });
      (e.assign || []).forEach((key, i) => { const q = HS.assignOps(doc, 0, key, i); if (q.error) throw new Error(id + ' ' + key + ': ' + q.error); doc = O.applyAll(doc, q.ops); });
      const mine = HS.panelParams(doc, 0); for (const p of mine) { const had = panel.get(p.key); if (!had) panel.set(p.key, { ...p }); else { had.min = Math.min(had.min, p.min); had.max = Math.max(had.max, p.max); } }
      if (!params) params = mine.filter(p => p.slot >= 0).sort((a, b) => a.slot - b.slot).map(p => { const said = (FIRST[own] || {})[p.slot] || (p.names && p.names.map(nice));
        return { name: e.names ? e.names[p.slot] : NAMES[p.label] || nice(p.label), key: p.key, unit: p.unit || '', min: p.min, max: p.max, ...(p.curve === 'log' ? { curve: 'log' } : {}), ...(said ? { names: said } : {}), sets: [{ path: ['tracks', 0, 'patch', 'rack', p.slot], t: [0, 100] }] }; });
      const song = V.played(HS, O, doc);
      const meta = A.splMetadata['racks/' + id] || {}, title = String(meta.title || id).replace(new RegExp('^' + e.name + '\\s*', 'i'), '') || e.name; songs.push({ name: nice(title), song, doc });
    }
    // every other knob and switch of its panel. A machine that is one unit has them in its net's text by name; a patch bay is worked out to
    // numbers, whose places are another preset's own (V.numbers)
    const net = songs[0].song.tracks[0].patch.ops[0].type === 'NET', units = net ? W.S88NetUnits.get(own).in : [], left = new Set([...panel.keys()].filter(k => !params.some(p => p.key === k)));
    for (const [input, group, name, choices] of RACKS[own]) {
      const key = net ? `${own}.i_${input}.v` : input, p = panel.get(key); if (!p) throw new Error(`${e.id}: no setting ${key}`); if (!left.delete(key)) continue;
      const u = units.find(x => x.name === input), scale = p.scale || 1, names = choices || (p.names && p.names.map(nice)), count = names ? names.length : key === '123sequencer.seq.count' ? 8 : 0;
      const at0 = names ? Math.round(p.min / scale) : 0; if (names && at0 + names.length - 1 !== Math.round(p.max / scale)) throw new Error(`${e.id}: ${name} goes from ${p.min / scale} to ${p.max / scale} and has ${names.length} names`);
      params.push({ name, group, key, unit: names ? '' : p.unit || '', min: names ? at0 : p.min, max: names ? at0 + names.length - 1 : p.max, ...(p.curve === 'log' ? { curve: 'log' } : {}), ...(names ? { names } : count ? { steps: count } : {}), ...(names && scale !== 1 ? { scale } : {}),
        sets: [net ? { path: ['tracks', 0, 'patch', 'ops', 0, 'net'], sub: ['slots', 1, 'set', input], t: names ? [at0, at0 + names.length - 1] : [p.min / scale, p.max / scale], ...(p.curve === 'log' ? { as: 1 } : {}), or: u.def } : { path: ['micro', 0, 'wave', key], t: [p.min, p.max] }] });
    }
    if (!net) {
      for (const s of songs) s.map = V.numbers(HS, O, s.doc, params); params = params.filter(p => p.sets[0].path[0] === 'tracks' || songs.some(s => s.map[p.key]));
      const map = songs[0].map; for (const p of params) if (p.sets[0].path[0] === 'micro') { if (!map[p.key]) throw new Error(e.id + ': ' + p.key + ' moves nothing in the first preset'); p.sets = map[p.key]; }
      for (const s of songs) if (JSON.stringify(s.map) === JSON.stringify(map)) delete s.map; // (a preset with its cords as the first has them needs none of its own)
    }
    return { params, ids, all: [...panel.keys()], presets: bank(params, songs) };
  },
  drums(e) {
    const DM = W.S88DrumMachines, songs = e.kits.map(([name, from]) => { const k = kits.get(from); if (!k) throw new Error('No kit called ' + from); let s = single({ name: e.name.toUpperCase().slice(0, 14), mode: 3, kit: clone(k.kit || k.pads || k.patches) }); for (const p of DM.params(s.tracks[0])) if (p.label === 'LEVEL' && p.pad >= 0) s = O.applyAll(s, DM.ops(s, 0, p.key, p.value).ops); return { name, song: s }; });
    const base = songs[0].song, inside = (a, b, p = []) => (b && typeof b === 'object' ? Object.keys(b).flatMap(k => inside(a && a[k], b[k], [...p, Array.isArray(b) ? +k : k])) : a === b ? [] : [[p, b]]);
    const params = DM.params(base.tracks[0]).filter(p => p.pad >= 0 || p.key === 'ACCENT.LEVEL').map(p => { const N = 40, sets = new Map(); for (let i = 0; i <= N; ++i) for (const o of DM.ops(base, 0, p.key, p.min + (p.max - p.min) * i / N).ops) for (const [q, v] of inside(null, o.value, o.path)) { if (typeof v !== 'number') continue; const k = q.join('.'); if (!sets.has(k)) sets.set(k, { path: q, t: [] }); sets.get(k).t[i] = v; }
      return { name: p.pad < 0 ? 'Accent' : nice(p.name), group: p.pad < 0 || p.label === 'LEVEL' ? 'Main' : nice(p.key.split('.')[0]), key: p.key, unit: '', min: 0, max: 10, sets: [...sets.values()].filter(s => new Set(s.t).size > 1) }; });
    return { params, all: DM.params(base.tracks[0]).map(p => p.key), presets: bank(params, songs) };
  },
};
const NAMES = { ENV2_RELEA: 'Release', ENV1_DECAY: 'Filter decay', LFO1_RATE: 'Slow rate', ENV_CUT: 'Contour', FM1_SH: 'Random pitch', VCF_ENV: 'Filter contour', VCF_SINE: 'Filter wobble', VOL1: 'Oscillator 1', VOL2: 'Oscillator 2', VOL3: 'Oscillator 3', FREQ1: 'Oscillator 1', FREQ2: 'Oscillator 2', FREQ3: 'Oscillator 3', FREQ_A: 'Frequency A', WIDTH_A: 'Width A', MIX_B: 'Oscillator B', ENV_AMOUNT: 'Contour', POLY_ENV: 'Envelope to pitch', POLY_B: 'B to pitch', LFO: 'Slow rate', FM: 'FM', ENV: 'Contour', WIDE: 'Width' };

const IDS = table();
for (const e of catalog.plugins) {
  if (only.length && !only.includes(e.id)) continue; const b = await KINDS[e.kind](e), dir = path.join(out, e.id); fs.mkdirSync(dir, { recursive: true });
  const names = new Set(); for (const p of b.params) { if (names.has(p.name)) throw new Error(e.id + ': two knobs called ' + p.name); names.add(p.name); } const { presets: _p, racks: _r, rackPrefix: _x, kits: _k, drones: _d, assign: _a, names: _n, without: _o, ...about } = e;
  for (const p of b.params) delete p.field; shorts(b.params);
  if (!process.env.S88_NEW_IDS) b.params = b.params.map(p => { const known = idOf(IDS, e.id, p) || (e.kind==='effect' && proposed(IDS,e.id,p)); if (!known) throw new Error(`${e.id}: ${p.name} has no id (${meaning(p)}). node plugins/param-ids.mjs gives it one`); return { ...known, ...p }; });
  const meta = JSON.stringify({ ...about, version: catalog.version, ...(b.sheet && { sheet: b.sheet, keyed:b.keyed }), ...(b.root == null ? {} : { root: b.root }), ...(b.ids ? { ids: b.ids } : {}), params: b.params, presets: b.presets.map(p => p.name) }), lines = b.presets.map(p => JSON.stringify(p.line)).join('\n') + '\n';
  const tell = JSON.stringify({ kind: e.kind, all: b.all, covers: Object.fromEntries(b.params.map(p => [p.name, covers(p)])), reads: b.params.map(p => [0, .25, .5, .8, 1].map(x => V.text(p, x))) }); // (for tests/plugin-settings.test.mjs and plugins/settings-check.cpp: not built in)
  for (const [f, t] of [['plugin.json', meta], ['bank.txt', lines], ['settings.txt', tell]]) { const to = path.join(dir, f); if (!fs.existsSync(to) || fs.readFileSync(to, 'utf8') !== t) fs.writeFileSync(to, t); }
  console.log(e.id.padEnd(18), String(b.params.length).padStart(3), 'knobs', String(b.presets.length).padStart(3), 'presets', String(Math.round(lines.length / 1024)).padStart(5), 'KB');
}
process.exit(0);
