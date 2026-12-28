// STELLATE 88 core: the commands of LIMITS (os/doc/limits.js has the logic)
(function () {
'use strict';
const M = window.S88, C = window.S88C, L = window.S88Limits, Host = window.S88Host;
const field = (/** @type {CommandArgs} */ a) => L.FIELDS.find(f => f.key === a.key);
C.defs('global', [
  { id: 'limits.set', args: { key: 'str', value: 'num' }, label: (c, a) => S88L10n.t('command-limits-set-label', { name: String((field(a) || { name: 'A' }).name) }), copyKeys: 's', noIcon: 'a number', when: (c, a) => !!field(a) && Number.isFinite(a.value), whyNot: () => S88L10n.t('command-limits-set-why-1', { value: String(L.FIELDS.map(f => f.key).join(', ')) }),
    tip: (c, a) => S88L10n.t('command-limits-set-tip', { tip: String((field(a) || { tip: S88L10n.t('ui-limits-what-the-song-may-use-tip') }).tip) }), get: (c, a) => /** @type {any} */ (L.of(c.s))[a.key] || 0,
    gen: (c, r) => { const f = L.FIELDS[Math.floor(r() * L.FIELDS.length)]; return { key: f.key, value: r() < 0.5 ? 0 : Math.round(f.lo + r() * (Math.min(f.hi, 48000) - f.lo)) }; },
    run: (c, a) => L.set(c.s, a.key, a.value) },
  { id: 'limits.converter', args: { value: 'str' }, copyKeys: 'lst', noIcon: 'a choice', when: (c, a) => L.CONVERTERS.includes(a.value), whyNot: () => S88L10n.t('command-limits-converter-why-1', { value: String(L.CONVERTERS.join(', ')) }),
    on: (c, a) => (L.of(c.s).converter || 'SONG') === a.value, gen: (c, r) => ({ value: L.CONVERTERS[Math.floor(r() * 4)] }),
    run: (c, a) => L.set(c.s, 'converter', a.value === 'SONG' ? '' : a.value) },
  { id: 'limits.preset', args: { name: 'str' }, label: (c, a) => a.name || S88L10n.t('command-limits-preset-label'), copyKeys: 's', noIcon: 'its label', when: (c, a) => L.PRESETS.some(p => p.name === a.name), whyNot: () => S88L10n.t('command-limits-preset-why-1', { value: String(L.PRESETS.map(p => p.name).join(', ')) }),
    tip: (c, a) => (L.PRESETS.find(p => p.name === a.name) || { about: S88L10n.t('ui-limits-what-the-song-may-use-of-about') }).about, on: (c, a) => L.presetOf(c.s) === a.name, gen: (c, r) => ({ name: L.PRESETS[Math.floor(r() * L.PRESETS.length)].name }),
    run: (c, a) => { const ops = L.preset(c.s, a.name), p = L.PRESETS.find(q => q.name === a.name); if (p && ops.length) Host.say(p.name + ': ' + p.about); return ops; } },
]);
})();
