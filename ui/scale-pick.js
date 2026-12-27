// THE KEY AND THE SCALE of the song, picked in one place: the menu under the key in the bar at the top, and in the chord
// editor. A field takes any scale as it is written (os/music/scales.js: a name, notes, steps, degrees, ratios), and what is
// typed there also narrows the list under it, which holds the scales by family and those of the world by region.
(function (W) {
'use strict';
const { S88: M, S88C: C, S88Plain: P, S88Scale: R, S88World: World, S88App: A } = W, { h, menu, closeMenu } = P, msg = W.S88L10n.t;
const S = () => M.song, plain = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const FAMILY = W.S88L10n.table(() => ({
  modes: msg('scale-family-modes'), blues: msg('scale-family-blues'), melodic: msg('scale-family-melodic'), harmonic: msg('scale-family-harmonic'),
  'harmonic-major': msg('scale-family-harmonic-major'), double: msg('scale-family-double'), bebop: msg('scale-family-bebop'), symmetric: msg('scale-family-symmetric'),
  colour: msg('scale-family-colour'), thaat: msg('scale-family-thaat'), melakarta: msg('scale-family-melakarta'), more: msg('scale-family-more')
}));
const names = () => W.S88Chords.rootNames(S());

/** every scale there is a name for: [{ name, list: [{ label, text, about }] }] */
function families() {
  const own = Object.fromEntries(R.groups().map(g => [g.id, g.list])), world = World.all('scale').filter(x => x.steps && x.steps.length);
  const regions = [...new Set(world.map(x => x.region))].filter(Boolean).sort();
  const of = id => own[id] && { name: FAMILY[id], list: own[id].map((x, k) => ({ label: id === 'melakarta' ? k + 1 + ' ' + x.name : x.name, text: x.name, about: x.steps.join(' ') })) };
  const kin = r => ({ name: r, list: world.filter(x => x.region === r).map(x => ({ label: R.all().some(k => plain(k.name) === plain(x.name) && k.steps.join() !== x.steps.map(c => c / 100).join()) ? x.name + ' (' + r + ')' : x.name, text: x.id, about: x.steps.map(c => Math.round(c / 10) / 10).join(' ') })) });
  return [...['modes', 'blues', 'melodic', 'harmonic', 'harmonic-major', 'double', 'bebop', 'symmetric', 'colour'].map(of), ...regions.map(kin), ...['thaat', 'melakarta', 'more'].map(of)].filter(Boolean);
}

function open(el, more = []) {
  const now = () => R.name(S().scale, S()), all = families();
  const keys = h('div', { class: 'sc-keys', role: 'group', 'aria-label': msg('app-key') }, names().map((n, i) => h('button', { type: 'button', class: 'pl-b' + ((S().key || 0) === i ? ' on' : ' pl-q'), 'aria-pressed': String((S().key || 0) === i),
    onclick: () => { closeMenu(); C.exec('song.modulate', { key: i, scale: S().scale || 'MAJOR' }); } }, n)));
  const field = h('input', { class: 'pl-in', type: 'text', 'data-k': 'scale-text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': msg('scale-field'), placeholder: now(), 'aria-describedby': 'sc-says' });
  const says = h('p', { id: 'sc-says', class: 'sc-says', role: 'status' }, msg('scale-hint')), list = h('div', { class: 'sc-list' });
  const use = text => { const why = C.whyNot('scale.write', { text }); if (why) { says.textContent = why; field.focus(); return; } closeMenu(); C.exec('scale.write', { text }); };
  const draw = () => {
    const t = plain(field.value.trim()), here = now(), id = World.now(S()).scale?.id, on = x => id && !/^scale\/named\//.test(id) ? x.text === id : x.text === here;
    const seen = all.map(f => ({ ...f, list: !t || plain(f.name).includes(t) ? f.list : f.list.filter(x => plain(x.label).includes(t)) })).filter(f => f.list.length);
    list.replaceChildren(...seen.map(f => h('section', { 'aria-label': f.name }, h('h4', null, f.name), h('div', { class: 'sc-names' }, f.list.map(x =>
      h('button', { type: 'button', class: 'pl-b' + (on(x) ? ' on' : ' pl-q'), 'aria-pressed': String(on(x)), title: x.about, onclick: () => use(x.text) }, x.label))))));
    if (!t) { says.textContent = msg('scale-hint'); return; }
    const r = R.read(field.value, S()); says.textContent = r.error ? seen.length ? '' : r.error : r.name + ': ' + r.steps.map(v => Math.round(v * 100) / 100).join(' ');
  };
  field.oninput = draw; draw();
  menu(el, [{ head: msg('app-key') }, keys, ...W.S88TuningUi.section(el), { head: msg('app-scale') },
    h('form', { class: 'sc-form', onsubmit: e => { e.preventDefault(); if (field.value.trim()) use(field.value.trim()); } }, field, h('button', { class: 'pl-b' }, msg('scale-use'))), says, list, ...more], { label: msg('app-key-and-scale') });
  if (!World.all('scale').length && A.worldReady) A.worldReady().then(() => { all.splice(0, all.length, ...families()); draw(); });
}
W.S88ScalePick = { open, name: () => R.name(S().scale, S()) };
})(window);
