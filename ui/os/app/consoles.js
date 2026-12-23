// STELLATE 88 core: CONSOLES (docs/CONSOLES.md): the song mixed the way a kind of record is, from ui/presets/consoles.json
// and any saved here. ui/consoles.js works out the ops; this asks SMART MIX how loud each part is and makes one undo step.
(function () {
'use strict';
const Host = window.S88Host, M = window.S88, A = window.S88App, C = window.S88C, L = window.S88L, Doc = window.S88Doc, W = /** @type {any} */ (window), P = W.S88Consoles;
const clone = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
/** every console: the ones that come with it, and the user's own */
A.consoles = () => /** @type {any[]} */ ((L.loadPresets('consoles') || []).concat((L.user.consoles || []).map((/** @type {any} */ u) => { try { return JSON.parse(u.json); } catch (e) { return null; } }).filter((/** @type {any} */ k) => k && !P.wrong(k).length)));
A.consoleNamed = (/** @type {string} */ name) => A.consoles().find((/** @type {any} */ k) => k.name.toLowerCase() === String(name || '').toLowerCase()) || null;
A.consoleNow = (/** @type {any} */ s = M.song) => (s && s.console && A.consoleNamed(s.console.name)) || null;
/** how much louder each sound is than its notes say: measured (tools/console_lab.mjs) @type {any} */ let heard = null;
// SMART MIX's report on a song, the last one kept: turning the amount asks nothing more of the engine
/** @type {{ of: string, rep: any }} */ let last = { of: '', rep: null };
const reportOn = async (/** @type {any} */ song) => {
  heard = heard || await L.fetchJSON('presets/heard.json'); const of = JSON.stringify(song); if (last.of === of) return last.rep;
  let rep = null; try { const r = /** @type {any} */ (M.call ? await M.call('smartMix', { song: of }) : null); rep = r && r.report && r.report.tracks && r.report.tracks.length ? r.report : null; } catch (e) { rep = null; }
  last = { of, rep }; return rep;
};
/** a song through a console, for a song not on the screen yet (BUILD) */
A.throughConsole = async (/** @type {any} */ song, /** @type {string} */ name, amount = 100) => { await L.presetsReady('consoles'); const K = A.consoleNamed(name); if (!K) return song; const rep = await reportOn(song); return window.S88Ops.applyAll(song, P.plan(song, song, K, amount, rep, heard).ops); };
/** the song's console at another amount, at once, by the last report @returns {Op[]} */
A.consoleAt = (/** @type {number} */ amount) => { const K = A.consoleNow(); return K ? P.plan(M.song, P.before(M.song), K, amount, last.rep, heard).ops : []; };
/** ready to turn: the report on the song as it was */
A.consoleReady = async () => { const s = clone(P.before(M.song)); await reportOn(s); };
/** what its console does to each part, in words: {name, amount, rows, whole, about}, or null */
A.consoleSays = () => { const K = A.consoleNow(); if (!K) return null; const s = P.before(M.song), p = P.plan(s, s, K, 100, last.rep, heard); return { ...K, amount: /** @type {any} */ (M.song).console.amount, rows: p.rows, whole: p.whole }; };
const put = async (/** @type {any} */ K, /** @type {number} */ amount) => { const song = clone(P.before(M.song)), rep = await reportOn(song); const p = P.plan(M.song, P.before(M.song), K, amount, rep, heard); Host.say(K.name + ': ' + p.whole.slice(0, 2).join(', ')); return p.ops; };
C.defs('mix', [
  { id: 'mix.console', args: { value: 'str' }, label: (c, a) => 'CONSOLE: ' + a.value, short: 'CONSOLE', noIcon: 'a choice', tip: (c, a) => (A.consoleNamed(a.value) || {}).about || 'Mix the song the way a kind of record is mixed', on: (c, a) => { const k = A.consoleNow(c.s); return !!k && k.name === a.value; },
    when: (c, a) => !!A.consoleNamed(a.value), whyNot: 'No console has that name', gen: (c, r) => { const l = A.consoles(); return l.length ? { value: l[Math.floor(r() * l.length)].name } : null; }, run: (c, a) => put(A.consoleNamed(a.value), 100) },
  { id: 'mix.consoleAmount', args: { value: 'num' }, label: 'CONSOLE AMOUNT', short: 'AMOUNT', noIcon: 'a number', tip: 'How far the song goes to its console: 0 as it was, 100 all the way', when: c => !!A.consoleNow(c.s) && /** @type {any} */ (c.s).console.amount != null, whyNot: 'Choose a console first', needs: c => (A.consoleNow(c.s) || !A.consoles().length ? null : ['mix.console', { value: A.consoles()[0].name }]),
    gen: (c, r) => ({ value: 1 + Math.floor(r() * 100) }), run: (c, a) => { const v = Host.clamp(+a.value || 0, 1, 100); return put(A.consoleNow(), v); } },
  { id: 'mix.consoleOff', args: {}, label: 'NO CONSOLE', short: 'NONE', noIcon: 'a choice', tip: 'Take the console off. What you changed since stays', when: c => !!(/** @type {any} */ (c.s).console || c.s.tracks.some(t => /** @type {any} */ (t).mixWas)), whyNot: 'The song has no console', needs: c => (/** @type {any} */ (c.s).console || !A.consoles().length ? null : ['mix.console', { value: A.consoles()[0].name }]), gen: () => ({}), run: () => P.off(M.song) },
]);
})();
