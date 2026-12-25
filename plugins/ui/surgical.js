// The song's insert and the plug-in have the same parameter order and face.
// The shell owns the preset bank and the host routes the optional second input.
(function (root) {
'use strict';
let pane, rate;
Object.assign(root.S88Face, {
  mount(el, page) {
    const { sheet } = page.about;
    const mix = sheet.params.length, on = mix + 1;
    Object.assign(root.S88, {
      SCALES: { MAJOR: [0, 2, 4, 5, 7, 9, 11] },
      sampleRate: () => rate,
      call: (cmd, t, slot, place, mode) => page.ask(cmd, mode)
    });
    const host = {
      single: true, id: 'eq', at: { t: 0, slot: 0 }, color: page.about.accent,
      sheet: { ...sheet, params: sheet.params.map(q =>
        ({ ...q, min: 0, max: 100, movable: false })) },
      song: () => page.song,
      get: () => ({
        type: page.about.face, p: page.p.slice(0, mix).map(x => x * 100),
        mix: page.p[mix] * 100, on: Math.round(page.p[on])
      }),
      dest: () => null, nice: s => s, paint() {},
      run(cmd, args) {
        if (cmd === 'insert.bypass') page.turn(on, 1 - page.p[on]);
        else page.turn(cmd === 'insert.mix' ? mix : args.k, args.value / 100);
      }
    };
    el.classList.add('pl');
    el.style.overflow = 'auto';
    pane = root.S88FxFace.face(host, { inline: true });
    el.append(pane);
  },
  moved() { pane?.show(); },
  opened() { pane?.show(); },
  measured(o) {
    rate = o.rate;
    // Settings, then eight movements and eight detector levels.
    const row = o.row;
    const complete = row?.length === 3 + pane.sheet.params.length + 16;
    root.S88.status = { mix: { insertNow: complete ? [row] : [] } };
    pane?.show();
  }
});
})(window);
