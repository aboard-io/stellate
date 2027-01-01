// A SCALE AS IT IS WRITTEN: a field that takes any (os/music/scales.js: a name, notes, steps, degrees, ratios), with the scales that
// have those letters in their name under it. It opens from the menu of the key, which has them by family and by region
// (ui/os/app/menus.js).
(function (W) {
'use strict';
const { S88: M, S88C: C, S88Plain: P, S88Scale: R, S88Menus: Menus } = W, { h, menu, closeMenu } = P, msg = W.S88L10n.t;
const FEW = 24, S = () => M.song, plain = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** a field, and under it the scales that have what is typed in their name */
function open(el) {
  const all = [...Menus.scales(false), ...Menus.scales(true)].flatMap(f => f.list), here = R.name(S().scale, S());
  const field = h('input', { class: 'pl-in', type: 'text', 'data-k': 'scale-text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': msg('scale-field'), placeholder: here, 'aria-describedby': 'sc-says' });
  const says = h('p', { id: 'sc-says', class: 'sc-says', role: 'status' }), list = h('div', { class: 'sc-list' });
  const use = text => { const why = C.whyNot('scale.write', { text }); if (why) { says.textContent = why; field.focus(); return; } closeMenu(); C.exec('scale.write', { text }); };
  const draw = () => {
    const t = plain(field.value.trim()), seen = t ? all.filter(x => plain(x.name).includes(t)).slice(0, FEW) : [];
    list.replaceChildren(h('div', { class: 'sc-names' }, seen.map(x => h('button', { type: 'button', class: 'pl-b' + (x.text === here ? ' on' : ' pl-q'), 'aria-pressed': String(x.text === here), onclick: () => use(x.text) }, x.name))));
    if (!t) { says.textContent = ''; return; }
    const r = R.read(field.value, S()); says.textContent = r.error ? seen.length ? '' : r.error : r.name + ': ' + r.steps.map(v => Math.round(v * 100) / 100).join(' ');
  };
  field.oninput = draw;
  menu(el, [h('form', { class: 'sc-form', onsubmit: e => { e.preventDefault(); if (field.value.trim()) use(field.value.trim()); } }, field, h('button', { class: 'pl-b' }, msg('scale-use'))), says, list], { label: msg('scale-written') });
  field.focus();
}
W.S88ScalePick = { open, name: () => R.name(S().scale, S()) };
})(window);
