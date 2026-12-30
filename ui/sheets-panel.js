// The controls that the rooms of Third Copy and Advance Notice share. Defines S88SheetsPanel:
//   amount({ ns, key, store, run, format })   a range for one setting. show() brings it up to date
//   source({ ns, now, pick })                 the track and the bar the sound is taken from. now(): { t, bar }
//   button(key, label, go), write(el, text)
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const { S88: M, S88Plain: P } = root;
const { h } = P;
const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const button = (key, label, onclick, more = {}) => h('button', { class: 'pl-b', type: 'button', 'data-k': key, onclick, ...more }, label);

/** @type {Record<string, string>} */
const SETTING_NAME = {
  'copier-size': 'copier-size', 'copier-contrast': 'copier-contrast', 'copier-crooked': 'copier-crooked',
  'copier-wear': 'copier-wear', 'copier-dirt': 'copier-dirt', 'copier-line': 'copier-line',
  'copier-jam': 'copier-jam', 'copier-jamAt': 'copier-jamAt', 'copier-seed': 'copier-seed',
  'notice-early': 'notice-early', 'notice-damage': 'notice-damage', 'notice-water': 'notice-water',
  'notice-tone': 'notice-tone', 'notice-soft': 'notice-soft', 'notice-level': 'notice-level',
};
/** @type {Record<string, string>} */
const SETTING_HELP = {
  'copier-size': 'copier-size-help', 'copier-contrast': 'copier-contrast-help', 'copier-crooked': 'copier-crooked-help',
  'copier-wear': 'copier-wear-help', 'copier-dirt': 'copier-dirt-help', 'copier-line': 'copier-line-help',
  'copier-jam': 'copier-jam-help', 'copier-jamAt': 'copier-jamAt-help', 'copier-seed': 'copier-seed-help',
  'notice-early': 'notice-early-help', 'notice-damage': 'notice-damage-help', 'notice-water': 'notice-water-help',
  'notice-tone': 'notice-tone-help', 'notice-soft': 'notice-soft-help', 'notice-level': 'notice-level-help',
};

function amount({ ns, key, store, run, format }) {
  const k = ns + '-' + key, q = store.table[key];
  const nk = Object.hasOwn(SETTING_NAME, k) ? SETTING_NAME[k] : '';
  const hk = Object.hasOwn(SETTING_HELP, k) ? SETTING_HELP[k] : '';
  const name = nk ? msg(nk) : key, about = hk ? msg(hk) : '';
  const set = (value, drag) => run(ns + '.set', { key, value: +value.toFixed(4) }, ns + '.' + key + drag);
  const e = P.range({ id: key, label: name, about, min: q.lo, max: q.hi, step: q.step, def: q.def, value: q.def, format, set });
  e.setAttribute('aria-description', about);
  e.show = () => {
    const v = store.read(M.song)[key];
    e.sees(v);
    e.classList.toggle('moved', store.moved(M.song, key));
  };
  return e;
}

function source({ ns, now, pick }) {
  const bars = () => (M.song.sections || []).reduce((n, s) => n + (s.bars || 1) * (s.repeat || 1), 0);
  const words = h('span'), number = h('span', { class: 'sp-bar' });
  const track = button('track', [words, P.icon('down', 14)], () => {
    P.menu(track, M.song.tracks.map((tr, t) => ({ label: tr.name, on: t === now().t, go() { pick({ t, bar: now().bar }); track.focus(); } })),
      { label: msg(ns === 'notice' ? 'notice-choose-track' : 'copier-choose-track') });
  }, { 'aria-haspopup': 'menu', title: msg(ns === 'notice' ? 'notice-choose-track' : 'copier-choose-track') });
  // (a hand that goes through ten bars wants the tenth)
  let wanted = 0, timer = 0;
  const step = by => {
    wanted = Math.max(1, Math.min(bars(), (wanted || now().bar) + by));
    show();
    clearTimeout(timer);
    timer = setTimeout(() => { const bar = wanted; wanted = 0; pick({ t: Math.max(0, now().t), bar }); }, 380);
  };
  const box = h('div', { class: 'sp-from', role: 'group', 'aria-label': msg(ns === 'notice' ? 'notice-choose-bar' : 'copier-choose-bar') }, track,
    button('earlier', P.icon('back1', 16), () => step(-1), { 'aria-label': msg('sheets-bar-before') }), number,
    button('later', P.icon('fwd', 16), () => step(1), { 'aria-label': msg('sheets-bar-after') }));
  function show() {
    const { t, bar, name } = now();
    write(words, M.song.tracks[t]?.name || name || msg(ns === 'notice' ? 'notice-choose-track' : 'copier-choose-track'));
    write(number, msg(ns === 'notice' ? 'notice-bar' : 'copier-bar', { bar: wanted || bar }));
  }
  box.show = show;
  box.stop = () => clearTimeout(timer);
  return box;
}
root.S88SheetsPanel = { amount, source, button, write };
})(window);
