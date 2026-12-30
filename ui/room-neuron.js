// Neural 9 authoring room retired (SDK piece 10).
// Keeps #room:neuron routing intact by directing users to the standardized editors.
(function () {
'use strict';
const M = window.S88, P = window.S88Plain, { h } = P, msg = window.S88L10n.t;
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
      actions.push(go(msg('neuron-open-recording'), 'recording', 'room:recording'));
    } else if (host && host.kind !== 'drums') {
      actions.push(go(msg('neuron-open-face'), 'face', 'room:face'));
    } else {
      actions.push(go(msg('neuron-open-model'), 'model', 'room:model'));
    }
    body.replaceChildren(
      h('h2', null, msg('neuron-retired-title')),
      h('p', null, msg('neuron-retired-body')),
      ...actions,
    );
  }

  paint();
  return { paint, close: () => {}, keys: () => false };
};
})();
