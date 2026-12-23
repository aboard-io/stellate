// A TRACK'S INSTRUMENT IN A WINDOW OF ITS OWN (docs/STUDIO-INSTRUMENTS.md): the rack or the studio a track plays, opened
// over the timeline as a plug-in's window is, while the song goes on. What is changed here is an edit of the song. The
// bar has its presets (scripts, as every sound is), what its keys play, and KNOBS: every knob it has, and the twelve that
// lanes, LFOs and a MIDI controller can move. The frame, its place and its size are ui/kit/window.js's.
// What an instrument is, and what the engine is given, is ui/os/core/hosts.js.
// Defines window.S88HostWindow.
(function (root) {
'use strict';
const H = () => root.S88Hosts, Doc = () => root.S88Doc, O = () => root.S88Ops, M = () => root.S88, HW = () => root.S88HwControls, song = () => M() && M().song;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clone = x => JSON.parse(JSON.stringify(x)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const W = { t: -1, el: null, kind: '', id: '', knobs: false, q: '', say: '', learn: '', script: false, wrote: '', racks: null, frame: 0, page: null, listening: false, held: new Map(), bar: null, title: '', seen: '' };
const ID = 'instrument';
const at = () => (H() && song() ? H().at(song(), W.t) : null);
const saved = () => H().saved();
const act = a => root.S88SplHome.act(a);
const dispatch = (ops, label, merge) => ops.length && Doc().dispatch(ops, { label, merge });
const say = (text, bad) => { W.say = text; const e = W.bar && W.bar.querySelector('.hw-say'); if (e) { e.textContent = text; e.classList.toggle('is-bad', !!bad); } };

// ======================================================================= the sound picker's part
const loadRacks = () => { if (!W.racks) { W.racks = []; root.fetch('spl/racks.json').then(r => r.json()).then(d => { W.racks = d.racks; }, () => { W.racks = null; }); } return W.racks || []; };
async function putRack(ti, id) { const RS = root.S88RackStudio; await RS.ready(); W.t = -1; RS.state.track = ti; await RS.mountRack(id, { track: ti }); const it = loadRacks().find(r => r.id === id), a = H().at(song(), ti); if (a) dispatch([O().set(['tracks', ti, 'name'], (it ? it.title : a.name).toUpperCase().slice(0, 24))], 'NAME'); act({ do: 'open_instrument', track: ti }); }
function putStudio(ti, id, state) { const ops = H().mountOps(song(), ti, id, state ? { state } : {}); if (dispatch(ops.concat([O().set(['tracks', ti, 'name'], H().get(id).title)]), H().get(id).title)) act({ do: 'open_instrument', track: ti }); }
/** the picker's first entries for track TI: what it has, open; the racks; the studios; the saved ones */
function items(ti) {
  if (!H()) return []; const now = H().at(song(), ti), out = [], cab = new Map();
  if (now) out.push({ label: 'Open ' + now.name, onSelect: () => act({ do: 'open_instrument', track: ti }) });
  for (const r of loadRacks()) { const k = r.cabinet || 'small'; if (!cab.has(k)) cab.set(k, []); cab.get(k).push(r); }
  const title = id => (id === 'small' ? 'Small racks' : ((W.racks || []).find(r => r.id === id) || {}).title || id);
  if (cab.size) out.push({ label: 'Racks', children: [...cab].map(([k, list]) => ({ label: title(k) + ' (' + list.length + ')', children: list.map(r => ({ label: r.title, radio: true, active: !!now && now.kind === 'rack' && now.name === r.design, onSelect: () => putRack(ti, r.id) })) })) });
  out.push({ label: 'Studios', children: H().defs().filter(d => d.build).map(d => ({ label: d.title, radio: true, active: !!now && now.id === d.id, onSelect: () => putStudio(ti, d.id) })) });
  const mine = saved(); if (mine.length) out.push({ label: 'Saved instruments (' + mine.length + ')', children: mine.map(p => ({ label: p.name, onSelect: () => load(p.src, ti).then(ok => ok && act({ do: 'open_instrument', track: ti })) })) });
  return out;
}
/** automation of its knobs, for the timeline's own menu */
function laneItems(ti) {
  const a = H() && H().at(song(), ti); if (!a) return []; const list = H().params(song(), ti).filter(p => !p.why), by = new Map(), root1 = p => (a.kind === 'rack' ? p.module : p.name.split(' ').slice(0, p.name.startsWith('VOICE') ? 2 : 1).join(' '));
  for (const p of list) { const k = root1(p); if (!by.has(k)) by.set(k, []); by.get(k).push({ label: p.label || p.name, onSelect: () => addLane(ti, p.key) }); }
  return by.size ? [{ label: a.name, children: [...by].map(([label, children]) => ({ label, children })) }] : [];
}
function addLane(ti, key) {
  let p = H().params(song(), ti).find(x => x.key === key); if (!p) return;
  if (H().at(song(), ti).kind === 'rack' && p.slot < 0) { const r = H().assignOps(song(), ti, key); if (r.error) return say(r.error, true), root.S88SplHome.toast && root.S88SplHome.toast(r.error); dispatch(r.ops, 'AUTOMATE ' + p.name); }
  act({ do: 'add_auto_lane', track: ti, param: 'host:' + key, host: { id: 'host:' + key, label: p.label || p.name, lo: p.min, hi: p.max } });
}
const applied = new Map();
/** one point of an automation lane on the timeline, NORM 0..1 */
function automate(lane, norm) {
  const t = lane.target.track | 0, key = String(lane.target.param).slice(5), now = root.performance.now(), was = applied.get(lane.id) || {}, still = was.last === norm; was.last = norm; applied.set(lane.id, was);
  // (as fine as it is drawn, and no oftener than the engine is told of an edit: 20 times a second)
  if (norm === was.at || now - (was.when || 0) < 50 || (was.at != null && !still && Math.abs(norm - was.at) < H().LANE_STEP)) return; was.at = norm; was.when = now;
  const p = H().params(song(), t).find(x => x.key === key); if (!p) return;
  const r = H().setOps(song(), t, key, H().fromNorm(p, norm)); if (r.ops.length) root.S88SplHome.quiet(r.ops, { label: 'AUTO ' + p.name, merge: 'auto:' + lane.id });
}
const isLog = p => p.curve === 'log' && p.min > 0, fromNorm = (p, x) => H().fromNorm(p, x);

// ======================================================================= presets
async function load(src, ti = W.t) {
  const d = await H().read(src); if (d.error) return say(d.error, true), false;
  const r = H().presetOps(song(), ti, d.data); if (r.error) return say(r.error, true), false;
  dispatch(r.ops, 'INSTRUMENT ' + (d.data.name || '')); return true;
}
function save(name, t = W.t) { const no = H().save(song(), t, name); say(no || name + ' saved', !!no); }
function presetList() {
  const a = at(); if (!a) return []; const mine = saved().filter(p => p.id === a.id).map(p => ({ group: 'Saved', name: p.name, go: () => load(p.src) }));
  if (a.kind === 'rack') { const RS = root.S88RackStudio, it = (RS.state.data ? RS.state.data.racks : loadRacks()).find(r => r.design === a.name), set = it ? loadRacks().filter(r => r.cabinet === it.cabinet) : []; return set.map(r => ({ group: 'Patches', name: r.title, on: r === it || r.design === a.name, go: () => RS.mountRack(r.id, { track: W.t }) })).concat(mine); }
  if (a.kind === 'drums') return root.S88SoundKinds.machineKits(a.machine).map(p => ({ group: 'Kits', name: p.name, on: p.name === song().tracks[W.t].name, go: () => dispatch([O().set(['tracks', W.t, 'kit'], clone(p.kit)), O().set(['tracks', W.t, 'name'], p.name.slice(0, 24))], p.name) })).concat(mine);
  return a.def.presets().map(p => ({ group: 'Presets', name: p.name, go: () => { const s = clone(p.state); if (a.id === 's85') { const now = clone(at().host.state); s.piece.tracks.forEach((x, i) => { if (H().get('s85') && root.S88S85.TRACKS[i].name === p.state.part) now.piece.tracks[i].code = x.code; }); now.part = p.state.part; dispatch(H().stateOps(song(), W.t, now), 'PRESET ' + p.name); } else dispatch(H().stateOps(song(), W.t, s), 'PRESET ' + p.name); refresh(true); } })).concat(mine);
}

// ======================================================================= MIDI: a controller learned, and a studio's keys
const ccOf = t => { const h = song().tracks[t].host; return (h && h.cc) || {}; };
function bind(t, cc, key) {
  const h = song().tracks[t].host, map = Object.fromEntries(Object.entries(ccOf(t)).filter(([k, v]) => v !== key && k !== String(cc))); if (cc >= 0) map[cc] = key;
  dispatch([O().set(['tracks', t, 'host'], h ? { ...clone(h), cc: map } : { id: 'rack', v: 1, name: '', notes: 'KEYS', cc: map })], 'MIDI KNOB');
}
function midi(st, d1, d2) {
  const kind = st & 0xf0, s = song(); if (!s || !H()) return false;
  if (kind === 0xb0) {
    if (W.learn && W.t >= 0) { const key = W.learn; W.learn = ''; const a = at(); if (a.kind === 'rack' && H().params(s, W.t).find(p => p.key === key).slot < 0) { const r = H().assignOps(s, W.t, key); if (r.error) { say(r.error, true); return true; } dispatch(r.ops, 'AUTOMATE'); } bind(W.t, d1, key); say('Controller ' + d1 + ' moves it'); knobs(); return true; }
    let took = false; s.tracks.forEach((tr, t) => { const key = tr.host && tr.host.cc && tr.host.cc[d1]; if (!key) return; const p = H().params(s, t).find(x => x.key === key); if (!p) return; took = true;
      const r = H().setOps(s, t, key, fromNorm(p, d2 / 127)); if (r.ops.length) Doc().dispatch(r.ops, { label: 'MIDI ' + p.name, merge: 'cc ' + t + ' ' + d1 }); }); return took;
  }
  if (kind === 0x90 || kind === 0x80) { const t = root.S88SplHome.ui.active_track; if (!s.tracks[t] || (H().at(s, t) || {}).kind !== 'studio') return false; M().keyIn(t, d1, kind === 0x90 ? d2 : 0); return true; } // (every part takes the key)
  return false;
}

// ======================================================================= the window
const faces = {
  rack: el => root.S88RackStudio.mountTrack(el, W.t, { changed: () => {} }),
  drums: el => root.S88ClassicDrums.mount(el, W.t),
  drone: el => { root.S88DroneLab.stop(); root.S88DroneLab.mount(el, { hosted: { state: () => clone(at().host.state), changed: s => write(s, 'DRONE'), status: () => { const st = M().status, i = H().partOf(W.t, 0); return st && i >= 0 ? { meters: st.meters, drone: st.drone && st.drone[i] } : null; } } }); },
  s85: el => { root.S88Stellate85.mount(el, { stopPlayback: () => M().call('stop'), hosted: { state: () => at().host.state.piece, changed: (p, label, merge) => write({ ...clone(at().host.state), piece: p }, label, merge || '') } }); },
  frame: el => framed(el),
};
function write(state, label, merge = 'drag') { const text = JSON.stringify(state), a = at(); if (!a || a.kind !== 'studio' || text === JSON.stringify(a.host.state)) return; W.wrote = text; dispatch(H().stateOps(song(), W.t, state), label, merge ? 'host ' + W.t + ' ' + merge : undefined); clearTimeout(W.seal); W.seal = setTimeout(() => Doc().seal && Doc().seal(), 600); }
/** a studio with a song of its own: its page in the Studio (ui/studio-runner.js), on a kernel; the song read from the state, and
 * written back to it. One put together from parts (surface "sdk") is drawn on whatever song it is given: a kernel is opened for it */
async function framed(el) {
  const a = at(), my = ++W.frame, t = W.t, R = root.S88StudioRunner, id = a.def.frame.id, here = () => W.frame === my && W.t === t; let timer = 0, own = null, w = null;
  const page = W.page = { get kernel() { return w; }, close: () => { w = null; R.stopAll(el); if (own) own.close(); own = null; } };
  const copy = () => { timer = 0; const now = at(); if (!here() || !w || !now || now.id !== a.id) return; const s = clone(w.S88.song), was = now.host.state; delete s.s85; write({ ...clone(was), song: s }, a.def.title, 'song'); bar(); };
  const ready = k => { if (!here() || !k) return; w = k; const st = at().host.state; if (st.song) w.S88Doc.load(clone(st.song)); else copy(); w.S88Doc.listeners.push(() => { clearTimeout(timer); timer = setTimeout(copy, 250); }); };
  /** @type {any} */ const host = { window: true, draft: false, taken: () => { if (timer) { clearTimeout(timer); copy(); } w = null; if (own) own.close(); own = null; }, again: () => framed(el) };
  try {
    const src = await root.fetch('spl/studios/' + id + '.spl').then(r => r.text()); if (!here()) return;
    if (/surface: *"sdk"/.test(src)) {
      el.innerHTML = '<p class="hw-none" role="status">Getting the instruments ready</p>'; const k = own = root.S88Kernel.open({ sound: true }), n = await k.ready; if (own !== k) return;
      await n.S88C.exec('room.open', { name: id }); if (own !== k) return; const P = n.S88App.sdk; ready(n);
      Object.assign(host, { getSong: () => n.S88.song, playNote: (t, m, ms) => P.playNote(t, m, 100, ms), setTrackParam: (track, param, v) => P.paramSet({ track, param }, v),
        togglePlay: () => { const on = !n.S88App.playing(); if (on) n.S88.start(); n.S88C.exec(on ? 'transport.play' : 'transport.stop'); return on; } });
      await R.mountRoom(el, { id, title: a.def.title }, host);
    } else { await R.mountRoom(el, { id, title: a.def.title }, host); if (page === W.page && here()) ready((a.def.frame.kind === 'studio' ? root.S88LoopStudio : root.S88LessonRoom).kernel); }
  } catch (e) { if (here()) el.innerHTML = '<p class="hw-none" role="alert">It did not open: ' + esc(e && e.message || e) + '</p>'; }
}
const PIANO = 25;
function keysHtml() { const black = [1, 3, 6, 8, 10], white = []; let html = ''; for (let i = 0; i < PIANO; ++i) if (!black.includes(i % 12)) white.push(i);
  white.forEach(i => { html += `<button type="button" class="rk-w" data-hw-key="${36 + i}" aria-label="Note ${36 + i}"></button>`; }); for (let i = 0; i < PIANO; ++i) if (black.includes(i % 12)) html += `<button type="button" class="rk-b" style="--x:${white.filter(w => w < i).length}" data-hw-key="${36 + i}" aria-label="Note ${36 + i}"></button>`;
  return `<div class="hw-keys rk-kbd" style="--n:${white.length}">${html}</div>`; }
function bar() {
  const e = W.bar, a = at(); if (!e || !a) return;
  const list = presetList(), groups = [...new Set(list.map(p => p.group))], note = H().noteOf(W.t); W.presets = list;
  const sel = (label, key, opts, now) => `<label>${label} <select class="p-field" data-hw-sel="${key}">${opts.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(now) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  let own = ''; if (a.kind === 'studio') { const st = a.host.state; own += sel('Notes', 'notes', [['KEYS', 'This track\'s'], ['OWN', a.id === 'drone' ? 'Held' : 'Its own']], a.host.notes);
    for (const [k, label, opts] of a.def.choices || []) if (a.host.notes !== 'OWN') own += sel(label[0] + label.slice(1).toLowerCase(), 'state.' + k, opts.map(x => [x, x]), st[k]);
    if (a.def.face === 'frame' && st.song && a.host.notes !== 'OWN') own += sel('Keys play', 'state#play', st.song.tracks.map((t, i) => [i, (i + 1) + ' ' + t.name]).filter(([i]) => [0, 1].includes(st.song.tracks[i].mode)), st.play); }
  e.innerHTML = '<button type="button" class="p-btn" data-hw-act="play" title="Play or stop the song" aria-label="Play or stop the song">▶</button>' + (list.length ? `<label>${a.kind === 'rack' ? 'Patch' : 'Preset'} <select class="p-field" data-hw-sel="preset"><option value="">Choose</option>${groups.map(g => `<optgroup label="${g}">${list.map((p, i) => (p.group === g ? `<option value="${i}"${p.on ? ' selected' : ''}>${esc(p.name)}</option>` : '')).join('')}</optgroup>`).join('')}</select></label>` : '') + own
    + `<button type="button" class="p-btn" data-hw-act="save">SAVE</button><button type="button" class="p-btn${W.script ? ' active' : ''}" data-hw-act="script" aria-pressed="${W.script}">SPL</button><button type="button" class="p-btn${W.knobs ? ' active' : ''}" data-hw-act="knobs" aria-pressed="${W.knobs}">KNOBS</button><button type="button" class="p-btn" data-hw-act="undo">UNDO</button><span class="hw-say" role="status">${esc(note || W.say)}</span>`;
}
const reading = (v, p) => { if (p.names) return p.names[clamp(Math.round(v), 0, p.names.length - 1)]; const a = Math.abs(v), k = p.unit === 'Hz' && a >= 1000 ? 1000 : 1, x = v / k; return Number(x.toFixed(Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 1 : 2)) + (p.unit ? (p.unit === '%' ? '' : ' ') + (k > 1 ? 'k' : '') + p.unit : ''); };
function knobs() {
  const e = W.el && W.el.querySelector('.hw-side'); if (!e) return; e.hidden = !W.knobs && !W.script; if (e.hidden) { e.innerHTML = ''; return; }
  if (W.script) { e.innerHTML = `<textarea class="hw-src" spellcheck="false" aria-label="The instrument as a script">${esc(H().write(song(), W.t))}</textarea><div class="hw-row"><button type="button" data-hw-act="copy">Copy</button><button type="button" data-hw-act="run">Use this script</button></div>`; return; }
  const a = at(), list = H().params(song(), W.t), cc = ccOf(W.t), q = W.q.toLowerCase(), names = H().slotNames(song(), W.t), scroll = e.scrollTop, focus = document.activeElement && document.activeElement.classList.contains('hw-find');
  const ccFor = key => (Object.entries(cc).find(([, v]) => v === key) || [''])[0], shown = list.filter(p => !q || p.name.toLowerCase().includes(q));
  const row = p => { const on = p.slot >= 0, live = a.kind !== 'rack' || on, learned = ccFor(p.key);
    return `<div class="hw-row${on ? ' is-on' : ''}" title="${esc(p.why || p.name)}"><span class="hw-name">${esc(p.name)}</span>${live ? `<input type="range" min="0" max="1000" value="${Math.round((isLog(p) ? Math.log(p.value / p.min) / Math.log(p.max / p.min) : (p.value - p.min) / (p.max - p.min || 1)) * 1000)}" data-hw-knob="${esc(p.key)}" aria-label="${esc(p.name)}">` : ''}<output>${esc(reading(p.value, p))}</output>${
      p.why ? '' : (live ? `<button type="button" data-hw-learn="${esc(p.key)}" aria-pressed="${W.learn === p.key}" title="${learned ? 'Controller ' + learned + '. Press to take it off' : 'Press, then move a knob of your controller'}">${learned ? 'CC ' + learned : W.learn === p.key ? 'Move it' : 'MIDI'}</button>` : '') + `<button type="button" data-hw-lane="${esc(p.key)}" title="A lane on the timeline">Lane</button>` + (a.kind === 'rack' ? `<button type="button" data-hw-${on ? 'free' : 'take'}="${esc(p.key)}" title="${on ? 'RACK ' + (p.slot + 1) + '. Take it off' : 'Make it one of the twelve an LFO, a lane or a controller can move'}">${on ? 'RACK ' + (p.slot + 1) : 'Move'}</button>` : '')}</div>`; };
  const twelve = a.kind === 'studio' ? `<p class="hw-twelve">${names.map((n, i) => (n ? `<span>RACK ${i + 1} ${esc(n)}</span>` : '')).join('')}</p>` : '';
  e.innerHTML = `<input class="hw-find" type="search" placeholder="Find a knob" value="${esc(W.q)}" aria-label="Find a knob">${twelve}${shown.filter(p => p.slot >= 0).map(row).join('')}${shown.filter(p => p.slot < 0).map(row).join('') || (list.length ? '' : '<p class="hw-none">This studio has no knobs to move from the song. Its CUTOFF and PITCH take lanes.</p>')}`;
  e.scrollTop = scroll; if (focus) { const i = e.querySelector('.hw-find'); i.focus(); i.setSelectionRange(W.q.length, W.q.length); }
}
const ICONS = { rack: 'studioCabinet', drone: 'studioOsc', s85: 'studioPulse', acid: 'studioAcid' }, icon = a => ICONS[a && a.id] || ICONS[a && a.kind] || 'studioEast';
const names = a => { if (W.title === a.name) return; W.title = a.name; root.S88Window.open({ id: ID, title: a.name, icon: icon(a), track: W.t, focus: false }); };
function face() {
  const a = at(), body = W.el.querySelector('.hw-body'); if (!a) { body.innerHTML = '<p class="hw-none">This track has no instrument with a page of its own.</p>'; return; }
  leave(); W.kind = a.kind; W.id = a.id; W.name = a.name; W.wrote = a.kind === 'studio' ? JSON.stringify(a.host.state) : ''; body.innerHTML = ''; body.className = 'hw-body is-' + a.def.face; names(a);
  W.el.querySelector('.hw-foot').innerHTML = a.def.face === 'rack' || a.def.face === 'drums' ? '' : keysHtml(); const stage = document.createElement('div'); stage.className = 'hw-stage'; body.append(stage); faces[a.def.face](stage);
}
function leave() { W.frame++; if (W.kind) { if (W.id === 'drone') root.S88DroneLab.stop(); if (W.id === 's85') root.S88Stellate85.stop(); if (W.kind === 'rack' && root.S88RackStudio) root.S88RackStudio.stopAll(); if (W.page) { W.page.close(); W.page = null; } } W.kind = ''; for (const [, n] of W.held) M().noteOff(W.t, n); W.held.clear(); }
/** the song moved: an undo, another instrument put on the track, the track gone */
function refresh(force) {
  if (W.t < 0 || !W.el) return; const a = at(); if (!a) return close();
  if (a.kind !== W.kind || a.id !== W.id || (a.kind === 'drums' && W.name !== a.name)) { face(); bar(); knobs(); return; }
  names(a);
  if (a.kind === 'studio') { const text = JSON.stringify(a.host.state); if (force || text !== W.wrote) { W.wrote = text; if (a.id === 'drone') root.S88DroneLab.refresh(); else if (a.def.face === 'frame') { const w = W.page && W.page.kernel; if (w && w.S88Doc && a.host.state.song && JSON.stringify(w.S88.song) !== JSON.stringify(a.host.state.song)) w.S88Doc.load(clone(a.host.state.song)); } bar(); } }
  if (W.knobs && !(document.activeElement && document.activeElement.type === 'range')) knobs();
}
function open(t) {
  if (!song() || !song().tracks[t]) return; if (W.t === t && W.el) return refresh(); if (W.el) close();
  W.t = t; W.say = ''; W.learn = ''; const a = at(); W.title = a ? a.name : song().tracks[t].name;
  root.S88Window.open({ id: ID, title: W.title, icon: icon(a), track: t, alone: true, bar: e => { W.bar = e; e.classList.add('hw-bar'); hands(e); }, mount: body => {
    const el = W.el = document.createElement('section'); el.className = 'hw-win'; el.innerHTML = '<div class="hw-main"><div class="hw-body"></div><aside class="hw-side" hidden></aside></div><footer class="hw-foot"></footer>';
    body.append(el); hands(el); face(); bar(); knobs(); return { close: gone };
  } });
  if (!W.listening) { W.listening = true; Doc().listeners.push(() => Promise.resolve().then(() => refresh())); M().onMidiIn = midi; }
}
const close = () => { if (W.el) root.S88Window.close(ID); };
/** the window closed, by whatever closed it: the address goes with it */
function gone() { leave(); W.el = W.bar = null; W.t = -1; W.learn = ''; if (root.S88SplHome) root.S88SplHome.render(); }
function hands(el) {
  const press = (id, n) => { if (M().start) M().start(); W.held.set(id, n); M().noteOn(W.t, n, 100); show(); }, lift = id => { if (!W.held.has(id)) return; M().noteOff(W.t, W.held.get(id)); W.held.delete(id); show(); };
  const show = () => { const on = [...W.held.values()]; if (W.el) W.el.querySelectorAll('[data-hw-key]').forEach(b => b.classList.toggle('is-down', on.includes(+b.dataset.hwKey))); };
  el.addEventListener('pointerdown', ev => {
    const k = ev.target.closest('[data-hw-key]');
    if (k) { ev.preventDefault(); press(ev.pointerId, +k.dataset.hwKey); const up = e => { if (e.pointerId === ev.pointerId) { lift(e.pointerId); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); } }; document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up); }
  });
  el.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset, s = song();
    if (d.hwKey && ev.detail === 0) { press('key', +d.hwKey); setTimeout(() => lift('key'), 400); return; }
    if (d.hwLearn) { const had = Object.entries(ccOf(W.t)).find(([, v]) => v === d.hwLearn); if (had) bind(W.t, -1, d.hwLearn); else W.learn = W.learn === d.hwLearn ? '' : d.hwLearn; knobs(); }
    else if (d.hwLane) { addLane(W.t, d.hwLane); knobs(); say('A lane was added under the track'); }
    else if (d.hwTake) { const r = H().assignOps(s, W.t, d.hwTake); if (r.error) say(r.error, true); else dispatch(r.ops, 'MOVE A KNOB'); knobs(); }
    else if (d.hwFree) { dispatch(H().releaseOps(s, W.t, d.hwFree).ops, 'LEAVE A KNOB'); knobs(); }
    else switch (d.hwAct) {
      case 'play': act({ do: 'toggle_play' }); break;
      case 'undo': if (Doc().canUndo()) Doc().undo(); break;
      case 'knobs': W.knobs = !W.knobs; W.script = false; bar(); knobs(); break;
      case 'script': W.script = !W.script; W.knobs = false; bar(); knobs(); break;
      case 'copy': try { await navigator.clipboard.writeText(W.el.querySelector('.hw-src').value); say('Copied'); } catch (e) { W.el.querySelector('.hw-src').select(); } break;
      case 'run': if (await load(W.el.querySelector('.hw-src').value)) { say('In place'); refresh(true); } break;
      case 'save': { const f = document.createElement('form'); f.className = 'hw-savebox'; f.innerHTML = `<input class="p-field" aria-label="Name" maxlength="24" value="${esc(at().name)}"><button class="p-btn">SAVE</button>`; b.replaceWith(f); const i = f.querySelector('input'); i.select(); f.addEventListener('submit', x => { x.preventDefault(); const name = i.value.trim(); save(name); const was = W.say; bar(); say(was); }); break; }
      default:
    }
  });
  el.addEventListener('change', ev => { const q = ev.target.dataset.hwSel; if (!q) return; const v = ev.target.value, a = at();
    if (q === 'preset') { const p = W.presets[+v]; if (p && v !== '') Promise.resolve(p.go()).then(() => refresh()); }
    else if (q === 'notes') dispatch([O().set(['tracks', W.t, 'host', 'notes'], v)], 'NOTES ' + v);
    else { const [, , key] = /^state([.#])(\w+)$/.exec(q); dispatch(H().stateOps(song(), W.t, { ...clone(a.host.state), [key]: q.includes('#') ? +v : v }), 'KEYS PLAY'); W.wrote = JSON.stringify(at().host.state); }
    bar(); });
  el.addEventListener('input', ev => {
    if (ev.target.classList.contains('hw-find')) { W.q = ev.target.value; knobs(); return; }
    const key = ev.target.dataset.hwKnob; if (!key) return; const p = H().params(song(), W.t).find(x => x.key === key), v = fromNorm(p, ev.target.value / 1000), r = H().setOps(song(), W.t, key, v);
    dispatch(r.ops, p.name, 'host knob ' + W.t + ' ' + key); ev.target.parentElement.querySelector('output').textContent = reading(v, p); if (W.id === 'drone') { W.wrote = JSON.stringify(at().host.state); root.S88DroneLab.refresh(); }
  });
  el.addEventListener('keydown', ev => { if (ev.key === 'Escape' && W.learn) { ev.preventDefault(); ev.stopPropagation(); W.learn = ''; knobs(); } });
}
/** the name of what track T plays, if it is one ('' when it is an ordinary sound) */
const nameOn = t => { const a = H() && song() && H().at(song(), t); return a ? a.name : ''; };
root.S88HostWindow = { open, close, items, racks: loadRacks, laneItems, automate, midi, nameOn, load, save, saved, putRack, putStudio, get track() { return W.t; }, state: W };
// (a controller learned in a song that was saved works before a window is opened)
const arm = setInterval(() => { if (M() && M().song && !M().onMidiIn) M().onMidiIn = midi; if (M() && M().onMidiIn) clearInterval(arm); }, 500);
})(window);
