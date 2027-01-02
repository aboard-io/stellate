// STELLATE 88: AN INSTRUMENT AS A PLUG-IN (docs/RACKS.md, A rack as an instrument): any rack, drawn synth or drum machine put on a
// track in one go, and its presets: the next one, one of your own kept, renamed, sent out as a script and read in again. What a preset
// is, and which a track began from: ui/os/core/rack-presets.js. A preset is named by its id in the library: 'rack:orrery-abacus',
// 'kit:NAME', 'mine:instruments/NAME'. T: the track, or the one in front.
(function () {
'use strict';
const A = window.S88App, C = window.S88C, M = window.S88, O = window.S88Ops, L = window.S88L, Host = window.S88Host;
const P = () => window.S88RackPresets, H = () => /** @type {any} */ (window).S88Hosts, R = () => window.S88Racks;
const msg = /** @type {any} */ (window).S88L10n.t;
const refuse = (/** @type {string} */ why) => { A.rackError = why; Host.say(why); return false; };
const at = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (a.t ?? c.t) | 0;
const now = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => P().of(c.s, at(c, a));
const NEEDS = { needs: () => null, writes: ['tracks', 'micro', 'tables'] };
const HAS = { when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!now(c, a), whyNot: () => msg('rack-preset-none') };
const OWN = 'mine:instruments/';
const kept = (/** @type {string} */ id) => (String(id).startsWith(OWN) ? H().kept(id.slice(OWN.length)) : null);
/** an instrument by its id, made: { name, of, machine, ops(song, t) => { ops, error } }, or why not @param {string} id @returns {Promise<any>} */
const made = async id => {
  await P().ready(); const [kind, ...rest] = String(id).split(':'), ref = rest.join(':');
  if (kind === 'rack') {
    const e = P().entry(ref); if (!e) return msg('rack-preset-gone', { name: ref }); const b = await A.builtRack(ref); if (typeof b === 'string') return b;
    return { name: e.title, of: P().keyOf(ref), ops: (/** @type {any} */ s, /** @type {number} */ t) => ({ ops: R().mountOps(s, t, b, { notes: false }), error: '' }) };
  }
  if (kind === 'kit') {
    const k = L.presetNamed('kits', ref); if (!k) return msg('rack-preset-gone', { name: ref });
    return { name: ref, of: window.S88DrumMachines.of(/** @type {any} */ ({ mode: 3, kit: k.kit }))?.id || '', machine: true, ops: (/** @type {any} */ s, /** @type {number} */ t) => H().presetOps(s, t, { id: 'drums', kit: k.kit }) };
  }
  const item = kept(id); if (!item) return msg('rack-preset-gone', { name: ref.replace(/^.*\//, '') });
  const { data, error } = await H().read(item.src); return error || of(item, data);
};
/** one of your own, read: DATA of ITEM */
const of = (/** @type {any} */ item, /** @type {any} */ data) => ({ name: item.name, of: item.of || '', machine: data.id === 'drums', ops: (/** @type {any} */ s, /** @type {number} */ t) => {
  const { inserts, beat, ...rest } = data;
  const r = H().presetOps(s, t, { ...rest, inserts: (inserts || []).filter(H().brought), joins: undefined });
  if (r.error) return r;
  const last = O.applyAll(s, r.ops).tracks[t];
  // (a drum machine's beat is part of what was kept, for a clip that has none yet)
  const k = last.cur || 0, p = last.patterns[k]; if (beat && p && !p.notes.length) r.ops.push(O.set(['tracks', t, 'patterns', k, 'len'], beat.len), O.set(['tracks', t, 'patterns', k, 'notes'], beat.notes));
  return r; } });
const drums = (/** @type {any} */ tr) => tr.mode === 3 || tr.mode === 4;
/** X put on track T of SONG, which then says which it is; its name too when it is another synth: ops, or why not @returns {any[] | string} */
const put = (/** @type {any} */ song, /** @type {number} */ t, /** @type {string} */ id, /** @type {any} */ x) => {
  const tr = song.tracks[t], was = P().of(song, t), r = x.ops(song, t); if (r.error || !r.ops.length) return r.error || msg('rack-preset-room');
  // (what a MIDI controller moves goes on moving it, from one preset of a synth to the next)
  const held = was && was.of === x.of && tr.host?.id === 'rack', ops = r.ops.filter((/** @type {any} */ o) => !(held && o.path[2] === 'host'));
  if (!was || was.of !== x.of) ops.push(O.set(['tracks', t, 'name'], (P().titleOf(x.of) || x.name).toUpperCase().slice(0, 24)));
  const next = O.applyAll(song, ops); return ops.concat([O.set(['tracks', t, 'preset'], P().mark(next, t, x.of || P().of(next, t)?.of || '', id, x.name))]);
};
let turn = 0; /** (the one being made, so that a second press goes on from it) @type {{ t: number, id: string } | null} */ let coming = null;
/** instrument ID put on the track that WHERE says of the song as it is by then @param {string} id @param {(song: any) => { t: number, ops: any[] } | null} where @param {string} label @param {number} t */
const load = async (id, where, label, t) => {
  const kit = window.S88InstrumentKit;
  if (Object.hasOwn(kit.instrumentRegistry,id)) {
    ++turn;
    const w = where(M.song);
    if (!w) return refuse(msg('rack-preset-no-track'));
    const base = O.applyAll(M.song,w.ops);
    const entry = kit.instrumentRegistry[id];
    if (!entry) return false;
    const instrument = kit.createInstrument(entry.spec);
    const ops = window.S88Hosts.soundOps(base,w.t,{patch:{instrument}});
    return ops.length ? window.S88Doc.dispatch([...w.ops,...ops],{label}) : refuse(msg('rack-preset-room'));
  }
  const my = ++turn, song = M.song.id; coming = { t, id }; A.rackError = '';
  try {
    const x = await made(id); if (my !== turn || M.song.id !== song) return false; if (typeof x === 'string') return refuse(x);
    const w = where(M.song); if (!w) return refuse(msg('rack-preset-no-track')); const base = O.applyAll(M.song, w.ops); if (x.machine ? base.tracks[w.t].mode !== 3 && !w.ops.length : drums(base.tracks[w.t]) && !w.ops.length) return refuse(msg(x.machine ? 'rack-preset-on-drums' : 'rack-preset-on-keys', { name: x.name }));
    const ops = put(base, w.t, id, x); if (typeof ops === 'string') return refuse(ops);
    if (!window.S88Doc.dispatch(w.ops.concat(ops), { label })) return false; if (w.ops.length) A.selectTrack(w.t); return true;
  } finally { if (my === turn) coming = null; }
};
const nameOf = (/** @type {string} */ id) => kept(id)?.name || (P().entry(String(id).replace(/^rack:/, ''))?.title) || String(id).replace(/^\w+:/, '');
const near = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const q = now(c, a), l = q ? P().list(q.of) : [], t = at(c, a), id = coming && coming.t === t ? coming.id : q?.id, i = l.findIndex((/** @type {any} */ x) => x.id === id); return l.length > 1 || l.length && i < 0 ? l[i < 0 ? (a.by < 0 ? l.length - 1 : 0) : (i + (a.by < 0 ? -1 : 1) + l.length) % l.length] : null; };
/** what track T plays, as NAME of the library: { item } or { error } */
const itemOf = (/** @type {any} */ s, /** @type {number} */ t, /** @type {string} */ name, /** @type {string} */ whose) => H().itemOf(s, t, name, { of: whose }, (/** @type {any} */ d) => {
  d.of = whose; if (d.inserts) { d.inserts = d.inserts.filter(H().brought); delete d.joins; }
  const p = d.id === 'drums' && (s.tracks[t].patterns[s.tracks[t].cur || 0] || null); if (p && p.notes.length) d.beat = { len: p.len, notes: O.clone(p.notes) };
});
/** the track said to be ID now, as it stands */
const marked = (/** @type {any} */ s, /** @type {number} */ t, /** @type {string} */ whose, /** @type {string} */ name) => { const next = P().mark(s, t, whose, OWN + name, name); return O.equal(next, s.tracks[t].preset) ? [] : [O.set(['tracks', t, 'preset'], next)]; };
const tidy = (/** @type {any} */ s) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, 24).trim();
const free = (/** @type {string} */ name) => { let n = name, k = 1; while (H().kept(n)) n = name.slice(0, 20).trim() + ' ' + ++k; return n; };
/** kept as NAME @param {CommandCtx} c @param {CommandArgs} a @param {string} name @param {any} options */
const keep = (c, a, name, options) => {
  const t = at(c, a), q = now(c, a), { item, error } = itemOf(c.s, t, name, q.of); if (error) return refuse(error); const before = H().kept(name) || null;
  if (!A.keepWith(marked(c.s, t, q.of, item.name), [{ before, item }], { ...options, label: msg('rack-preset-save') + ' ' + item.name })) return false; Host.say(msg('rack-preset-saved', { name: item.name, synth: q.title })); return true;
};
const songIs = (/** @type {any} */ s, /** @type {string} */ from, /** @type {string} */ to) => s.tracks.flatMap((/** @type {any} */ tr, /** @type {number} */ t) => (tr.preset && tr.preset.id === OWN + from ? [O.set(['tracks', t, 'preset'], { ...tr.preset, id: OWN + to, name: to })] : []));
C.defs('modular', [
  { id: 'instrument.load', ...NEEDS, args: { id: 'str', t: 'int?' }, label: (c, a) => msg('rack-preset-load', { name: a.id ? nameOf(a.id) : 'AN INSTRUMENT' }), noIcon: 'its picture', tip: () => msg('rack-preset-load-tip'), when: (c, a) => !!a.id && !!c.s.tracks[at(c, a)], whyNot: 'No track', gen: () => null,
    run: (c, a) => { const t = at(c, a); return load(a.id, s => (s.tracks[t] ? { t, ops: [] } : null), C.labelOf('instrument.load', a), t); } },
  { id: 'instrument.add', args: { id: 'str' }, writes: ['tracks', 'scenes', 'micro', 'tables'], label: (c, a) => msg('rack-preset-add', { name: a.id ? nameOf(a.id) : 'AN INSTRUMENT' }), icon: 'plus', tip: () => msg('rack-preset-add-tip'), requires: ['tracks.room'], when: (c, a) => !!a.id, whyNot: () => msg('rack-preset-full', { count: A.maxTracks() }), gen: () => null,
    run: (c, a) => load(a.id, s => { const machine = /^kit:/.test(a.id) || kept(a.id)?.id === 'drums', t = s.tracks.length, ops = window.S88Edits.addTrack(s, { name: '', mode: machine ? 3 : 0 }); return ops.length ? { t, ops } : null; }, C.labelOf('instrument.add', a), c.s.tracks.length) },
  { id: 'instrument.step', ...NEEDS, args: { by: 'int', t: 'int?' }, label: (c, a) => msg(a.by < 0 ? 'rack-preset-before' : 'rack-preset-next'), icon: (c, a) => (a.by < 0 ? 'left' : 'right'), tip: () => msg('rack-preset-step-tip'), when: (c, a) => !!near(c, a), whyNot: (c, a) => msg(now(c, a) ? 'rack-preset-one' : 'rack-preset-none'), gen: () => null,
    run: (c, a) => { const x = near(c, a), t = at(c, a); return load(x.id, s => (s.tracks[t] ? { t, ops: [] } : null), msg('rack-preset-load', { name: x.name }), t); } },
  { id: 'instrument.save', ...HAS, needs: () => null, writes: ['tracks'], args: { t: 'int?' }, label: () => msg('rack-preset-save'), icon: 'save', tip: () => msg('rack-preset-save-tip'), when: (c, a) => !!now(c, a)?.mine, whyNot: (c, a) => msg(now(c, a) ? 'rack-preset-theirs' : 'rack-preset-none'), gen: () => null,
    run: (c, a, o) => keep(c, a, now(c, a).name, o) },
  { id: 'instrument.saveAs', when: (c, a) => HAS.when(c, a) && (!!tidy(a.name || a.value)), whyNot: (c, a) => HAS.when(c, a) ? msg('rack-preset-needs-name') : HAS.whyNot(), needs: () => null, writes: ['tracks'], args: { name: 'str?', t: 'int?', replace: 'bool?' }, label: () => msg('rack-preset-save-as'), icon: 'save', tip: () => msg('rack-preset-save-as-tip'), gen: () => null,
    run: (c, a, o) => { const name = tidy(a.name || a.value); if (!name) return refuse(msg('rack-preset-needs-name')); if (H().kept(name) && !a.replace) return refuse(msg('rack-make-taken')); return keep(c, a, name, o); } },
  { id: 'instrument.rename', needs: () => null, writes: ['tracks'], args: { name: 'str', to: 'str' }, label: () => msg('rack-preset-rename'), icon: 'rename', tip: () => msg('rack-preset-rename-tip'), when: (c, a) => !!H().kept(a.name || ''), whyNot: () => msg('rack-preset-only-yours'), gen: () => null,
    run: async (c, a, o) => {
      const before = H().kept(a.name), to = tidy(a.to); if (!to) return refuse(msg('rack-preset-needs-name')); if (to === before.name) return true; const other = H().kept(to); if (other && other.name !== before.name) return refuse(msg('rack-make-taken'));
      const { data, error } = await H().read(before.src); if (error) return refuse(error); const item = { ...before, name: to, src: H().script({ ...data, name: to }) };
      return A.keepWith(songIs(M.song, before.name, to), [{ before, item: null }, { before: null, item }], { ...o, label: msg('rack-preset-rename') }); } },
  { id: 'instrument.export', outside: 'it hands over a file', ...HAS, needs: () => null, writes: [], args: { t: 'int?' }, label: () => msg('rack-preset-export'), icon: 'down', tip: () => msg('rack-preset-export-tip'), gen: () => null,
    run: (c, a) => { const q = now(c, a), { item, error } = itemOf(c.s, at(c, a), tidy(q.name), q.of); if (error) return refuse(error); if (!A.give(item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.spl', new TextEncoder().encode(item.src), 'text/plain')) return false; Host.say(msg('rack-preset-exported', { name: item.name })); return true; } },
  { id: 'instrument.import', ...NEEDS, args: { src: 'str', t: 'int?', fresh: 'bool?' }, label: () => msg('rack-preset-import'), icon: 'up', tip: () => msg('rack-preset-import-tip'), when: (c, a) => !!a.src, whyNot: () => msg('rack-preset-no-script'), gen: () => null,
    run: async (c, a, o) => {
      await P().ready(); const t0 = at(c, a), { data, error } = await H().read(a.src); if (error) return refuse(error); const s = M.song, name = free(tidy(data.name) || msg('rack-preset-mine')); if (data.id !== 'drums') data.name = name;
      const machine = data.id === 'drums', fresh = a.fresh || !s.tracks[t0] || (machine ? s.tracks[t0].mode !== 3 : drums(s.tracks[t0])), t = fresh ? s.tracks.length : t0, first = fresh ? window.S88Edits.addTrack(s, { name: '', mode: machine ? 3 : 0 }) : []; if (fresh && !first.length) return refuse(msg('rack-preset-full', { count: A.maxTracks() }));
      const base = O.applyAll(s, first), draft = of({ name, of: P().titleOf(data.of || '') ? data.of : '' }, data), ops = put(base, t, OWN + name, draft); if (typeof ops === 'string') return refuse(ops);
      const next = O.applyAll(base, ops), whose = next.tracks[t].preset?.of || '', item = { name, id: data.id, ...(data.graph?.instrument?.family ? { family: data.graph.instrument.family } : {}), of: whose, src: H().script(data) };
      if (!A.keepWith(first.concat(ops), [{ before: null, item }], { ...o, label: msg('rack-preset-import') + ' ' + name })) return false; if (fresh) A.selectTrack(t); return true; } },
]);
})();
