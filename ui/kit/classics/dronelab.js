// THE DRONE LAB's panel (ui/kit/classic-panel.js): the machine of its own page, wheels, tubes, room and all (ui/drone-machine.js), whole,
// under a strip with its name, where it started from, its tuning and what the hand is on. Each in a rack is a machine of its own. What
// the hand does to it is one turn of its face, made of the lab's own acts (ui/os/core/rack-lab.js); what moves is what its unit says.
(function (root) {
'use strict';
const W = 1320, TOP = 46, H = TOP + 1108, INK = '#111', NAME = 'drone';
const M = () => root.S88, L = () => root.S88RackLabs, D = () => root.S88DroneVoices, WH = () => root.S88Wholes, RS = () => root.S88RackStudio, msg = (id, o) => root.S88L10n.t(id, o), esc = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
/** the parts of the plate that a phone brings near, each as wide as the page: x, y, w, h */
const NEAR = [[240, 218, 610, 364], [244, 4, 626, 214], [0, 0, 240, 526], [0, 526, 240, 582], [240, 582, 620, 278], [860, 0, 460, 214], [860, 214, 460, 430], [240, 860, 540, 248], [780, 860, 540, 248]];

/** how it looks at rest, for the module list and the library */
const drawn = new Map();
function still(face) {
  if (!root.S88DroneMachine || !L()) return ''; const s = L().drone.state(face), key = D().spec(s); let url = drawn.get(key);
  if (!url) { try { url = root.S88DroneMachine.make().picture(s, 660); } catch { return ''; } if (drawn.size > 11) drawn.delete(drawn.keys().next().value); drawn.set(key, url); }
  return `<img class="dm-still" alt="" src="${url}">`;
}
const chooser = face => L().drone.menu(face).map(q => `<select data-dm-menu="${q.key}" aria-label="${esc(face.name + ' ' + msg(q.say))}" title="${esc(msg(q.say))}">${q.choices.some(c => c[0] === q.value) ? '' : '<option value="" selected></option>'}${q.choices.map(([v, t]) => `<option value="${esc(v)}"${v === q.value ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`).join('');

/** the machines there are, by track and name: one drawn again goes on from where its wheels stand */
const made = new Map();
function live(box, track, face, hand) {
  if (!hand || !root.S88DroneMachine) return () => {};
  const id = track + ' ' + face.name; if (!made.has(id)) made.set(id, root.S88DroneMachine.make()); const X = made.get(id), m = X.state, Store = root.S88LabStore, T = root.S88True;
  const here = () => { const at = root.S88Hosts.at(M().song, track), e = at && (M().song.micro || [])[at.design]; return e && e.graph ? WH().at(e.graph, face.name) || face : face; };
  // OWN is the copy that the hand changes; WAS, how it stood when the hand took hold. Both are the song's again when the turn is over
  let config = null, was = null, own = null, dirty = false;
  const st = () => { const x = here(), c = x.node.config; if (!own || !m.drag && !RS().state.turn && (dirty || c !== config)) { was = L().drone.state(x); own = Store.clone(was); config = x.node.config; dirty = false; } return own; };
  const said = T.units(() => ({ t: track })); let heard = null, at = null, moved = null;
  const now = () => { const f = said.said(face.name); if (f !== heard) { heard = f; at = f && L().drone.told(f); } return at; };
  const progress = () => { const t = st().travel, n = now(); if (!t) { moved = null; return 1; } if (n) moved = { n: t.n, x: n.moved >= 0 ? n.moved : 1 }; return moved && moved.n === t.n ? moved.x : 0; };
  const tell = text => { if (m.said) m.said.textContent = text; }, inside = (run, args, label) => { if (RS().state.turn) hand.done(); const ok = root.S88C.exec('rack.inside', { name: face.name, run: NAME + '.' + run, args: args || {} }, { label: label || face.name }); if (ok === false) tell(root.S88App.rackError || ''); return ok !== false; };
  let on = null, n = 0, when = 0;
  const draw = X.mount(box, { st, now, progress, tell, bpm: () => M().song.bpm || 120, voice: () => {}, add: () => {}, again: () => {}, run: inside, bands: () => { const q = now(); return q && q.bands; },
    shown: () => { const s = st(), x = progress(); if (!s.travel || x >= 1) return s; const t = root.performance.now(); if (!on || n !== s.travel.n || t - when > 90) { on = D().here(s, x); n = s.travel.n; when = t; } return on; },
    push: () => { dirty = true; hand.turn(face.name, { acts: Store.acts(NAME, was, own) }, 'drone', !!m.drag); }, done: () => { if (RS().state.turn) hand.done(); } });
  const pic = box.querySelector('.dm-still'); if (pic) pic.remove();
  box.addEventListener('change', ev => { const s = ev.target.closest('select[data-dm-menu]'); if (!s || !s.value) return; ev.stopPropagation(); RS().faceSet(face.name, { [s.dataset.dmMenu]: s.value }, s.getAttribute('aria-label')); });
  // an effect to put in, at each tube's plus: the page's own list, on it but not seen
  const over = box.querySelector('.dm-keys'); for (const old of over.querySelectorAll('.dm-add')) old.remove();
  const F = root.S88Icons.FAMILIES, all = D().EFFECTS(), family = e => (root.S88Icons.effect(e) || {}).family, groups = [...Object.keys(F).map(k => [F[k].word, all.filter(e => family(e) === k)]), [msg('app-more'), all.filter(e => !F[family(e)])]].filter(q => q[1].length), nice = t => (root.S88MusicLabels ? root.S88MusicLabels.sentence(t) : t);
  const adds = [0, 1, 2, 3, 4].map(i => { const s = document.createElement('select'), what = i < 4 ? msg('rack-drone-add-voice', { n: i + 1 }) : msg('rack-drone-add-all'); s.className = 'dm-add'; s.setAttribute('aria-label', what); s.title = what; s.innerHTML = `<option value="">${esc(what)}</option>` + groups.map(([g, l]) => `<optgroup label="${esc(nice(g))}">${l.map(e => `<option value="${esc(e)}">${esc(nice(e))}</option>`).join('')}</optgroup>`).join('');
    s.addEventListener('change', ev => { ev.stopPropagation(); const type = s.value; s.value = ''; if (type) inside('insert', i < 4 ? { type, v: i + 1 } : { type }, what); }); over.append(s); return s; });
  const pace = T.pace(box), see = () => {
    const t = root.performance.now(); if (!pace.due(t, !!m.drag)) return; draw(t); if (!m.adds || !m.L) return;
    const s = st(); adds.forEach((e, i) => { const p = m.adds[i]; if (!p) return; const x = (p[0] / m.L.W * 100).toFixed(2) + '%', y = (p[1] / m.L.H * 100).toFixed(2) + '%'; if (e.style.left !== x) e.style.left = x; if (e.style.top !== y) e.style.top = y; const full = s.inserts.filter(q => D().tray(q.id) === (i < 4 ? 1 : 2)).length >= D().TRAY; if (e.disabled !== full) e.disabled = full; });
  };
  see.pause = () => said.stop(); return see;
}
root.S88Classics.define('dronelab', { face: 'geo', w: W, h: H, ink: INK, controls: [], tick: live,
  body: (P, face) => P.plate(0, 0, W, H, '#ffffff', 'satin', 6, 'cl-body') + still(face) + `<div class="dm-top">${chooser(face)}</div>` + NEAR.map(([x, y, w, h]) => `<i class="dm-region" data-near aria-hidden="true" style="left:${x}px;top:${y + TOP}px;width:${w}px;height:${h}px"></i>`).join(''),
  print: P => P.word('DRONE LAB', 22, 30, { size: 10, track: 0.24, wide: 1.05, pen: 1.8, anchor: 'start' }) });
})(typeof window !== 'undefined' ? window : globalThis);
