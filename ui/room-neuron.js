// Neural 9 authoring room retired (SDK piece 10).
// Keeps #room:neuron routing intact by directing users to the standardized editors.
(function () {
'use strict';
const M = window.S88, P = window.S88Plain, { h } = P;
const S = () => M.song;

window.S88Rooms.made.neuron = async (el, g) => {
  const body = h('div', { class: 'rnone', role: 'status' });
  el.replaceChildren(body);

  function paint() {
    const tr = S()?.tracks?.[g.U?.t];
    const host = tr && window.S88Hosts && window.S88Hosts.at(S(), g.U.t);
    const go = (label, key, target) => h('button', {
      type: 'button',
      class: 'pl-b',
      'data-k': key,
      onclick: () => g.enter(target),
    }, label);
    const actions = [];
    if (tr?.mode === 4) {
      actions.push(go('Open recording editor', 'recording', 'room:recording'));
    } else if (host && host.kind !== 'drums') {
      actions.push(go('Open instrument face', 'face', 'room:face'));
    } else {
      actions.push(go('Open Model Lab', 'model', 'room:model'));
    }
    body.replaceChildren(
      h('h2', null, 'Neural 9 editor retired'),
      h('p', null, 'Saved Neural 9 songs still play back, but new authoring uses the standardized six instrument families and Model Lab.'),
      ...actions,
    );
  }

  paint();
  return { paint, close: () => {}, keys: () => false };
};
})();
