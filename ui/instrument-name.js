// Only the name travels with the instrument. The sheet and its pictures wait for the first press.
(function (W) {
'use strict';
const P = W.S88Plain, { h, icon } = P;
/** @type {PickerPage | undefined} */ let page;
/** @type {(() => void) | undefined} */ let dismiss;
/** @type {string | undefined} */ let returning;
let turn = 0, active = false;

/** @param {number} t @param {HTMLElement | null} [origin] @param {string} [address] */
async function open(t, origin = null, address = '') {
  const { instruments } = P, catalog = instruments?.catalog;
  if (!catalog || !page || !W.S88Rooms || !instruments?.model.song.tracks[t]) return;
  dismiss?.();
  const mine = ++turn;
  active = true;
  try {
    await Promise.all([catalog.ready(), W.S88Rooms.need('instrument-picker.css', 'instrument-picker.js')]);
    if (turn !== mine) return;
    if (!W.S88InstrumentPicker) throw Error();
    dismiss = W.S88InstrumentPicker(page, catalog, t, origin, address, returnTo => {
      returning = returnTo;
      active = false;
      dismiss = undefined;
    });
  } catch {
    if (mine === turn) {
      active = false;
      page.say(W.S88L10n.t('instruments-load'));
    }
  }
}

W.S88InstrumentName = {
  connect(g) { page = g; },
  get active() { return active || returning !== undefined; },
  open,
  route(hash) {
    const back = returning;
    returning = undefined;
    if (back === hash) return true;
    if (/^instruments(@|$)/.test(hash) && page && P.instruments?.catalog) {
      void open(page.U.t, null, hash);
      return true;
    }
    if (!active) return false;
    ++turn;
    dismiss?.();
    active = false;
    return true;
  },
  button(t, name, symbol = 'keys') {
    const { instruments } = P, catalog = instruments?.catalog, track = instruments?.model?.song?.tracks[t];
    if (!catalog || !track || track.mode === 4) return null;
    // A command can load the catalog before the picker opens. Leave a deferred script asleep.
    const match = W.S88Later && !W.S88Later.ran('instrument-tree.js') ? null : catalog.of(track);
    if (match) {
      const sound = match.entry.sounds[match.sound];
      name = sound?.for.startsWith('family:') ? sound.name : match.entry.name;
    }
    name = name.replace(/, model$/i, '');
    const picture = match?.entry.picture;
    const label = W.S88L10n.t('instruments-choose');
    const button = h('button', { type: 'button', class: 'pl-b instrument-name', 'data-k': 'instrument.pick.' + t,
      title: label, 'aria-haspopup': 'dialog', 'aria-label': W.S88L10n.t('instruments-button', { name }),
      onclick: () => open(t, button) },
      picture ? h('img', { src: picture, alt: '', width: 30, height: 30 }) : icon(symbol, 24),
      h('span', { class: 'instrument-label' }, name), icon('down', 18));
    return button;
  }
};
})(window);
