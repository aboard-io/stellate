// The controls that the rooms of Third Copy and Advance Notice share. Defines S88SheetsPanel:
//   amount({ ns, key, store, run, format })   a slider for one setting. Enter types the number. show() brings it up to date
//   source({ ns, now, pick })                 the track and the bar the sound is taken from. now(): { t, bar }
//   button(key, label, go), write(el, text)
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const { S88: M, S88Plain: P } = root;
const { h } = P;
const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const button = (key, label, onclick, more = {}) => h('button', { class: 'pl-b', type: 'button', 'data-k': key, onclick, ...more }, label);

function amount({ ns, key, store, run, format }) {
  const q = store.table[key], name = msg(ns + '-' + key), about = msg(ns + '-' + key + '-help');
  const label = h('span', { 'aria-hidden': 'true' });
  const set = (value, drag) => run(ns + '.set', { key, value: +value.toFixed(4) }, ns + '.' + key + drag);
  const e = P.slider({ id: key, label: name, about, min: q.lo, max: q.hi, step: q.step, def: q.def, value: q.def, format, set });
  e.setAttribute('aria-description', about);
  e.append(label);
  e.show = () => {
    const v = store.read(M.song)[key];
    e.sees(v);
    write(label, name + ' ' + format(v));
    e.classList.toggle('moved', store.moved(M.song, key));
  };
  e.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter') return;
    ev.preventDefault();
    const field = h('input', { class: 'pl-in', type: 'number', min: q.lo, max: q.hi, step: 'any', 'aria-label': name,
      value: String(store.read(M.song)[key]) });
    field.addEventListener('keydown', k => {
      if (k.key !== 'Enter') return;
      const v = Number(field.value);
      P.closeMenu();
      if (field.value !== '' && Number.isFinite(v)) set(Math.max(q.lo, Math.min(q.hi, v)), 'typed' + Date.now());
      e.focus();
    });
    P.menu(e, [field], { label: name });
    field.select();
  });
  return e;
}

function source({ ns, now, pick }) {
  const bars = () => (M.song.sections || []).reduce((n, s) => n + (s.bars || 1) * (s.repeat || 1), 0);
  const words = h('span'), number = h('span', { class: 'sp-bar' });
  const track = button('track', [words, P.icon('down', 14)], () => {
    P.menu(track, M.song.tracks.map((tr, t) => ({ label: tr.name, on: t === now().t, go() { pick({ t, bar: now().bar }); track.focus(); } })),
      { label: msg(ns + '-choose-track') });
  }, { 'aria-haspopup': 'menu', title: msg(ns + '-choose-track') });
  // (a hand that goes through ten bars wants the tenth)
  let wanted = 0, timer = 0;
  const step = by => {
    wanted = Math.max(1, Math.min(bars(), (wanted || now().bar) + by));
    show();
    clearTimeout(timer);
    timer = setTimeout(() => { const bar = wanted; wanted = 0; pick({ t: Math.max(0, now().t), bar }); }, 380);
  };
  const box = h('div', { class: 'sp-from', role: 'group', 'aria-label': msg(ns + '-choose-bar') }, track,
    button('earlier', P.icon('back1', 16), () => step(-1), { 'aria-label': msg('sheets-bar-before') }), number,
    button('later', P.icon('fwd', 16), () => step(1), { 'aria-label': msg('sheets-bar-after') }));
  function show() {
    const { t, bar, name } = now();
    write(words, M.song.tracks[t]?.name || name || msg(ns + '-choose-track'));
    write(number, msg(ns + '-bar', { bar: wanted || bar }));
  }
  box.show = show;
  box.stop = () => clearTimeout(timer);
  return box;
}
root.S88SheetsPanel = { amount, source, button, write };
})(window);
