// Routing and extra controls are needed only when someone uses the card.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C;
const msg = window.S88L10n.t, Units = window.S88Units, { h } = window.S88Plain;

window.S88DawLoopEdit = (g, t, choices) => {
  // Changing the sends to record this track is one undo step.
  function listen(k, fresh) {
    const merge = 'loop+' + performance.now();
    const send = (id, args) => {
      if (C.exec(id, { k, ...args }, { merge }) !== false) return true;
      // Disabled commands with a reason already tell the player.
      if (!C.whyNot?.(id, { k, ...args })) g.say(msg('daw-that-can-t-be-done-here'));
      return false;
    };
    if (choices.src === 'mic') {
      if (M.song.loss?.[k]?.on && !send('loss.source')) return false;
      return !fresh || send('loop.length', { value: choices.bars * 16 });
    }
    const track = M.song.tracks[t];
    if (!track || (track.mode === 4 && !track.clips?.length)) {
      g.say(track ? msg('surface-track-said-empty', { name: track.name, index: t + 1 }) : msg('alike-no-track'));
      return false;
    }
    if (track.mute || track.level === 0) {
      g.say(msg('browse-will-not-play', { name: track.name }) + ' · ' +
        (track.mute ? msg('daw-mute') : msg('track-volume') + ' 0'));
      return false;
    }
    // Raise this send first. The command also connects the internal input.
    if (track.lossSends?.[k] !== 100 && !send('loss.send', { t, value: 100 })) return false;
    if (!M.song.loss?.[k]?.on && !send('loss.source')) return false;
    for (const [index, other] of M.song.tracks.entries()) {
      if (index !== t && other.lossSends?.[k] && !send('loss.send', { t: index, value: 0 })) return false;
    }
    return !fresh || send('loss.length', { value: Math.max(1, choices.bars) * 16, tracks: 1 });
  }
  function press(k) {
    const { state } = A.loopOf(k);
    if (M.looper.sel !== k) C.exec('loop.pick', { k });
    if (state === 'EMPTY' || state === 'PLAY') {
      const fresh = state === 'EMPTY';
      if (listen(k, fresh)) {
        if (choices.src === 'sound' && !g.playing()) g.play();
        C.exec(fresh ? 'loop.rec' : 'loop.dub', { k });
      }
    } else if (state === 'ARMED') C.exec('loop.clear', { k });
    else C.exec('loop.play', { k });
    g.paint();
  }
  function more() {
    const k = M.looper.sel | 0, loop = A.loopOf(k), knob = window.S88Controls.control;
    const common = { min: 0, def: 100, shape: 'cap', color: g.color(t), format: v => Units.percent(v), done: g.paint };
    const action = id => ({
      'data-k': id, disabled: !C.when(id, { k }),
      onclick: () => { C.exec(id, { k }); g.paint(); }
    });
    return [{ name: msg('playing-loop', { index: k + 1 }), off: !loop.frames, list: [
      knob({ ...common, id: 'lpl', label: msg('playing-level'), max: 200, value: loop.level ?? 100,
        hue: 'level', set: value => C.exec('loop.level', { k, value }) }),
      knob({ ...common, id: 'lpf', label: msg('playing-keeps'), max: 100, value: loop.fade ?? 100,
        hue: 'time', about: msg('playing-how-much-of-what-is-there'), set: value => C.exec('loop.fade', { k, value }) }),
      h('div', { class: 'g-list' },
        h('button', { type: 'button', class: 'pl-b', ...action('loop.half') }, msg('playing-control-half-as-long')),
        h('button', { type: 'button', class: 'pl-b', ...action('loop.double') }, msg('playing-control-twice-as-long')),
        g.Z.lamp(msg('playing-backwards'), !!loop.rev, g.Z.LIGHT.solo, action('loop.reverse')))
    ] }];
  }
  return { press, more };
};
})();
