// STELLATE 88 core: the commands of LIMITS (os/doc/limits.js has the logic), and a song put back on the rules before them
(function () {
'use strict';
const M = window.S88, C = window.S88C, A = window.S88App, O = window.S88Ops, L = window.S88Limits, Host = window.S88Host;
/** the song put back on the rules before limits, for a script written under them (not a step to undo) */
A.limitsAsBefore = () => { if (M.song && M.song.limits) window.S88Doc.load(Object.assign(O.clone(M.song), { limits: null })); };
const field = (/** @type {CommandArgs} */ a) => L.FIELDS.find(f => f.key === a.key);
C.defs('global', [
  { id: 'limits.set', args: { key: 'str', value: 'num' }, label: (c, a) => (field(a) || { name: 'A' }).name + ' LIMIT', short: 'LIMIT', noIcon: 'a number', when: (c, a) => !!field(a) && Number.isFinite(a.value), whyNot: () => 'A limit is one of ' + L.FIELDS.map(f => f.key).join(', '),
    tip: (c, a) => (field(a) || { tip: 'What the song may use' }).tip + '. 0 is free', get: (c, a) => /** @type {any} */ (L.of(c.s))[a.key] || 0,
    gen: (c, r) => { const f = L.FIELDS[Math.floor(r() * L.FIELDS.length)]; return { key: f.key, value: r() < 0.5 ? 0 : Math.round(f.lo + r() * (Math.min(f.hi, 48000) - f.lo)) }; },
    run: (c, a) => L.set(c.s, a.key, a.value) },
  { id: 'limits.converter', args: { value: 'str' }, label: 'LIMIT THE CONVERTER', short: 'CONVERTER', noIcon: 'a choice', when: (c, a) => L.CONVERTERS.includes(a.value), whyNot: () => 'A converter is one of ' + L.CONVERTERS.join(', '),
    tip: 'Every track through this converter, unless it has its own', on: (c, a) => (L.of(c.s).converter || 'SONG') === a.value, gen: (c, r) => ({ value: L.CONVERTERS[Math.floor(r() * 4)] }),
    run: (c, a) => L.set(c.s, 'converter', a.value === 'SONG' ? '' : a.value) },
  { id: 'limits.preset', args: { name: 'str' }, label: (c, a) => a.name || 'LIMITS', short: 'LIMITS', noIcon: 'its label', when: (c, a) => L.PRESETS.some(p => p.name === a.name), whyNot: () => 'Limits start from ' + L.PRESETS.map(p => p.name).join(', '),
    tip: (c, a) => (L.PRESETS.find(p => p.name === a.name) || { about: 'What the song may use of the engine' }).about, on: (c, a) => L.presetOf(c.s) === a.name, gen: (c, r) => ({ name: L.PRESETS[Math.floor(r() * L.PRESETS.length)].name }),
    run: (c, a) => { const ops = L.preset(c.s, a.name), p = L.PRESETS.find(q => q.name === a.name); if (p && ops.length) Host.say(p.name + ': ' + p.about); return ops; } },
]);
})();
