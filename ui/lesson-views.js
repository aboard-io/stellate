// The instruments of the lessons (ui/lesson-room.js draws the lesson round them): the mix, the chords and the form. The
// others are in files of their own, ui/lesson-views-*.js. Each reads the lesson's state from the commands (c.A) every
// frame and draws what changed.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const views = root.S88LessonRoom.views;
const title = (/** @type {string} */ s) => { const t = String(s || '').toLowerCase(); return t[0] ? t[0].toUpperCase() + t.slice(1) : ''; };

// ---- mix: the four tracks as faders; the one the step is about is lit and yours to move
views.mix = c => {
  const { h, A, live, ex } = c, el = h('div.lv-mix', null); /** @type {any} */ let faders = [];
  const spec = (/** @type {any} */ k, /** @type {number} */ t) => {
    const on = t === k.t, pan = on && k.what === 'pan', v = Math.round(on ? k.get() : k.levels[t]);
    return { control: 'slider', lbl: title(k.names[t]), lo: pan ? -100 : 0, hi: 100, step: 1, val: v, def: pan ? 0 : 80,
      txt: pan ? (v ? Math.abs(v) + (v < 0 ? ' left' : ' right') : 'middle') : (on && k.what === 'send' ? 'reverb ' : '') + v, opts: { skin: 'master', vertical: !pan, length: pan ? 420 : 240 } };
  };
  return { el, paint() {
    const k = A.roomMixControl(); el.hidden = !k; if (!k) return;
    live(el, k.t + k.what, () => {
      faders = (k.what === 'pan' ? [k.t] : [0, 1, 2, 3]).map(t => {
        const f = h('div.lv-fader' + (t === k.t ? '.is-on' : ''), t === k.t ? null : { inert: true });
        root.S88HwControls.attachControl(f, spec(k, t), { update: (/** @type {number} */ v) => ex('room.mix.set', { value: v }) });
        return { f, t };
      });
      el.classList.toggle('is-pan', k.what === 'pan'); el.replaceChildren(...faders.map((/** @type {any} */ x) => x.f));
    });
    const busy = c.U.room.phase === 'show';
    for (const { f, t } of faders) { const s = spec(k, t); live(f, s.val + s.txt, () => f.updateInfoSpec(s)); if (t === k.t && f.inert !== busy) f.inert = busy; }
  } };
};

// ---- chords: four places, and the key's seven chords to put in them
views.chords = c => {
  const { h, A, U, live, ex } = c, places = h('div.lv-places', { role: 'group', 'aria-label': msg('lesson-views-your-chords') }), all = h('div.lv-chords', { role: 'group', 'aria-label': msg('lesson-views-the-key-s-chords') });
  return { el: h('div.lv-stack', null, places, all), play: 'room.chords.play', playing: () => !!A.roomChords().busy, paint() {
    const q = A.roomChords(), s = c.step(), want = (s && s.check && s.check.chords) || [];
    live(all, q.names.join(), () => all.replaceChildren(...q.nums.map((/** @type {string} */ n, /** @type {number} */ d) => h('button.lv-chord', { type: 'button', 'data-chord': n, onclick: () => ex('room.chord', { d }) }, h('b', null, n), h('span', null, q.names[d])))));
    live(places, [q.slots, U.room.step, U.room.phase, q.names].join('|'), () => places.replaceChildren(...q.slots.map((/** @type {number} */ d, /** @type {number} */ i) => {
      const right = d >= 0 && i < want.length && (!want[i] || q.nums[d] === want[i]);
      return h('button.lv-place' + (d < 0 ? '.is-empty' : right ? '.is-right' : ''), { type: 'button', disabled: d < 0 || U.room.phase === 'show', title: d < 0 ? msg('lesson-views-empty') : msg('lesson-views-take-this-chord-out'), 'aria-label': (d < 0 ? msg('lesson-views-place-empty', { index: i + 1 }) : msg('lesson-views-place', { index: i + 1, numeral: q.nums[d], chord: q.names[d] })), onclick: () => ex('room.chord.clear', { i }) },
        h('b', null, d < 0 ? String(i + 1) : q.nums[d]), h('span', null, d < 0 ? '' : q.names[d]));
    })));
    [...places.children].forEach((p, i) => { if (p.classList.contains('is-now') !== (i === q.at)) p.classList.toggle('is-now', i === q.at); });
  } };
};

// ---- form: the song as a row of sections, and the sections there are to add
const HUE = /** @type {Record<string, string>} */ ({ VERSE: 'blue', CHORUS: 'orange', BRIDGE: 'violet', SOLO: 'green', DROP: 'orange', HEAD: 'orange', BUILD: 'green' });
views.form = c => {
  const { h, A, U, live, ex } = c, song = h('div.lv-song', { role: 'group', 'aria-label': msg('lesson-views-your-song') }), add = h('div.lv-blocks', { role: 'group', 'aria-label': msg('lesson-views-sections-to-add') }), todo = h('p.lv-note', null);
  const col = (/** @type {string} */ k) => ({ style: '--lv: var(--' + (HUE[k] || 'mut') + ')' });
  return { el: h('div.lv-stack', null, h('h4.lv-lbl', null, msg('lesson-views-your-song')), song, todo, h('h4.lv-lbl', null, msg('lesson-views-add-a-section')), add), play: 'room.form.play', paint() {
    const f = A.roomBlocks(), busy = U.room.phase === 'show';
    live(add, f.blocks.join(), () => add.replaceChildren(...f.blocks.map((/** @type {string} */ k) => h('button.lv-block', { type: 'button', ...col(k), onclick: () => ex('room.block', { name: k }) }, title(k)))));
    live(song, f.order.join() + busy, () => song.replaceChildren(...(f.order.length ? f.order.map((/** @type {string} */ k, /** @type {number} */ i) => h('button.lv-block.is-placed', { type: 'button', disabled: busy, title: msg('lesson-views-take-this-section-out'), ...col(k), onclick: () => ex('room.block.take', { i }) }, title(k))) : [h('span.lv-note', null, msg('lesson-views-nothing-yet-add-a-section-below'))])));
    live(todo, f.missing + busy + U.room.finished, () => { todo.textContent = f.missing && !busy && !U.room.finished ? msg('lesson-views-still-to-do', { missing: String(f.missing).toLowerCase() }) : ''; });
  } };
};
})(window);
