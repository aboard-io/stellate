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
/** how much louder each sound is than its notes say: measured (tools/heard_lab.mjs) @type {any} */ let heard = null;
// SMART MIX's report on a song, the last one kept: turning the amount asks nothing more of the engine
/** @type {{ of: string, rep: any }} */ let last = { of: '', rep: null };
const reportOn = async (/** @type {any} */ song) => {
  heard = heard || await L.fetchJSON('presets/heard.json'); const of = JSON.stringify(song); if (last.of === of) return last.rep;
  let rep = null; try { const r = /** @type {any} */ (M.call ? await M.call('smartMix', { song: of }) : null); rep = r && r.report && r.report.tracks && r.report.tracks.length ? r.report : null; } catch (e) { rep = null; }
  last = { of, rep }; return rep;
};
const named = (/** @type {string} */ kind, /** @type {any} */ name) => /** @type {any} */ ((L.loadPresets(kind) || []).find((/** @type {any} */ k) => k.name.toLowerCase() === String(name || '').toLowerCase())) || null;
/** the microphones, the masters by era and what a song can be heard on */
A.mics = () => /** @type {any[]} */ (L.loadPresets('mics') || []); A.eras = () => /** @type {any[]} */ (L.loadPresets('masters') || []); A.speakers = () => /** @type {any[]} */ (L.loadPresets('speakers') || []);
A.eraNow = (/** @type {any} */ s = M.song) => (s && s.console && s.console.era && named('masters', s.console.era)) || null;
/** the console a genre's songs start through: the one it names, else the one that names it, else the one for its family */
A.consoleFor = (/** @type {string} */ genre) => {
  const B = /** @type {any} */ (M.band), g = B && B.genre && B.genre(genre); return g ? P.forGenre(A.consoles(), g) : null;
};
// your habits, one record for each song they were learnt from; they stay on this machine
const learnt = () => (L.user.habits || []).flatMap((/** @type {any} */ u) => { try { return [typeof u.json === 'string' ? JSON.parse(u.json) : u.json]; } catch (e) { return []; } });
A.habit = () => /** @type {any} */ (P.habit(learnt())); A.habitSongs = () => learnt().length;
const roles = () => ((last.rep && last.rep.tracks) || []).reduce((/** @type {string[]} */ a, /** @type {any} */ r) => { a[r.t] = r.role; return a; }, /** @type {string[]} */ ([]));
/** what you changed since the console went on, by role, or null */
A.mixChanges = () => { if (!A.consoleNow()) return null; const c = P.changes(M.song, roles()), h = (/** @type {any} */ (M.song).console.habit) || {}; return c && Object.keys(c).some(k => Math.abs(c[k].level - ((h[k] || {}).level || 0)) >= 1 || Math.abs(c[k].room - ((h[k] || {}).room || 0)) >= 1.5) ? c : null; };
const ready = () => Promise.all(['consoles', 'mics', 'masters', 'habits'].map(k => L.presetsReady(k)));
const more = (/** @type {any} */ s, /** @type {any} */ o = {}) => ({ mics: A.mics(), era: 'era' in o ? o.era : A.eraNow(s), habit: 'habit' in o ? o.habit : (s.console && s.console.habit) || null });
/** What SMART MIX's ears aim a song with a console at, so that they and the console never pull against each other: the
 * loudness of its master (its era's, or its console's), and where the console puts each part, in dB against each other. The
 * tone and the tools of every part are the console's too, and what is within 2 dB of right is left alone. No console: null @returns {Promise<{ target?: number, places: number[], near: number, eq: 0, inserts: 0 } | null>} */
A.consoleAim = async (/** @type {any} */ s = M.song) => {
  const K = A.consoleNow(s); if (!K) return null;
  await ready(); const under = clone(P.before(s)), rep = await reportOn(under);
  const places = P.plan(under, under, K, s.console.amount ?? 100, rep, heard, more(s)).rows.map((/** @type {any} */ r) => r.place);
  const target = (A.eraNow(s)?.master || {}).loudness ?? K.master?.loudness;
  return { ...(target == null ? {} : { target }), places, near: 2, eq: 0, inserts: 0 };
};
/** a song through a console, for a song not on the screen yet (BUILD) */
A.throughConsole = async (/** @type {any} */ song, /** @type {string} */ name, amount = 100) => { await ready(); const K = A.consoleNamed(name); if (!K) return song; const rep = await reportOn(song); return window.S88Ops.applyAll(song, P.plan(song, song, K, amount, rep, heard, more(song, { habit: A.habit() })).ops); };
/** the song's console at another amount, at once, by the last report @returns {Op[]} */
A.consoleAt = (/** @type {number} */ amount) => { const K = A.consoleNow(); return K ? P.plan(M.song, P.before(M.song), K, amount, last.rep, heard, more(M.song)).ops : []; };
/** ready to turn: the report on the song as it was */
A.consoleReady = async () => { const s = clone(P.before(M.song)); await reportOn(s); };
/** what its console does to each part, in words: {name, amount, rows, whole, about}, or null */
A.consoleSays = () => { const K = A.consoleNow(); if (!K) return null; const s = P.before(M.song), p = P.plan(s, s, K, 100, last.rep, heard, more(M.song)); return { ...K, amount: /** @type {any} */ (M.song).console.amount, rows: p.rows, whole: p.whole }; };
/** the song mixed again from what was under its console: K none keeps its microphones and its era @returns {Promise<Op[]>} */
const put = async (/** @type {any} */ K, /** @type {number} */ amount, /** @type {any} */ o = {}, /** @type {any} */ now = M.song) => { await ready(); const under = P.before(now), song = clone(under), x = more(now, o), rep = await reportOn(song); const p = P.plan(now, under, K || P.BARE, K ? amount : 100, rep, heard, K ? x : { ...x, habit: null }); if (K) Host.say(K.name + ': ' + p.whole.slice(0, 2).join(', ')); return p.ops; };
/** the song's console, put on what has come since (a part added) @returns {Promise<Op[]>} */
A.consoleAgain = async () => (A.consoleNow() ? put(A.consoleNow(), amountNow()) : []);
const amountNow = () => (/** @type {any} */ (M.song).console || {}).amount ?? 100, any = (/** @type {any[]} */ l, /** @type {() => number} */ r) => l.length ? { value: l[Math.floor(r() * l.length)].name } : null;
/** what the song is being heard on (never part of the song, or of what is exported) */
A.listening = '';
C.defs('mix', [
  { id: 'mix.console', args: { value: 'str' }, label: (c, a) => S88L10n.t('command-mix-console-label', { value: String(a.value) }), copyKeys: 'sw', noIcon: 'a choice', tip: (c, a) => (A.consoleNamed(a.value) || {}).about || S88L10n.t('command-mix-console-tip'), on: (c, a) => { const k = A.consoleNow(c.s); return !!k && k.name === a.value; },
    when: (c, a) => !!A.consoleNamed(a.value), gen: (c, r) => any(A.consoles(), r), run: (c, a) => put(A.consoleNamed(a.value), 100, { habit: A.habit() }) },
  { id: 'mix.consoleAmount', args: { value: 'num' }, copyKeys: 'lstw', noIcon: 'a number', when: c => !!A.consoleNow(c.s) && /** @type {any} */ (c.s).console.amount != null, needs: c => (A.consoleNow(c.s) || !A.consoles().length ? null : ['mix.console', { value: A.consoles()[0].name }]),
    gen: (c, r) => ({ value: 1 + Math.floor(r() * 100) }), run: (c, a) => { const v = Host.clamp(+a.value || 0, 1, 100); return put(A.consoleNow(), v); } },
  { id: 'mix.consoleOff', args: {}, copyKeys: 'lstw', noIcon: 'a choice', when: c => !!A.consoleNow(c.s), needs: c => (A.consoleNow(c.s) || !A.consoles().length ? null : ['mix.console', { value: A.consoles()[0].name }]), gen: () => ({}), run: () => put(null, 100) },
  { id: 'mix.era', args: { value: 'str' }, label: (c, a) => S88L10n.t('command-mix-era-label', { value: String(a.value) }), copyKeys: 'sw', noIcon: 'a choice', tip: (c, a) => (named('masters', a.value) || {}).about || S88L10n.t('command-mix-era-tip'), on: (c, a) => { const e = A.eraNow(c.s); return !!e && e.name === a.value; },
    when: (c, a) => /^off$/i.test(String(a.value)) || !!named('masters', a.value), gen: (c, r) => any(A.eras(), r), run: (c, a) => put(A.consoleNow(), amountNow(), { era: named('masters', a.value) }) },
  { id: 'mix.learn', args: {}, gen: () => ({}), copyKeys: 'lstw', noIcon: 'words', when: () => !!A.mixChanges(), run: async () => { const c = P.changes(M.song, roles()); if (c) { await L.saveUser('habits', String(M.song.name || 'SONG').slice(0, 40), c); Host.say(S88L10n.t('ui-consoles-learnt-from-value-value2-yes-song-notice', { value: String(A.habitSongs()), value2: (A.habitSongs() === 1) ? 'yes' : 'no' })); } return null; } },
  { id: 'mix.forget', args: {}, gen: () => ({}), copyKeys: 'lstw', noIcon: 'words', when: () => A.habitSongs() > 0, run: async () => { for (const u of (L.user.habits || []).slice()) await L.api('deletePreset', 'habits', u.name); await L.refreshUser('habits'); Host.say(S88L10n.t('ui-consoles-forgotten-notice')); return null; } },
  { id: 'mix.listen', args: { value: 'str' }, label: (c, a) => S88L10n.t('command-mix-listen-label', { value: String(a.value) }), copyKeys: 'sw', noIcon: 'a choice', tip: (c, a) => (named('speakers', a.value) || {}).about || S88L10n.t('command-mix-listen-tip'), on: (c, a) => A.listening === a.value,
    when: (c, a) => /^off$/i.test(String(a.value)) || !!named('speakers', a.value), gen: (c, r) => any(A.speakers(), r), run: (c, a) => { const x = named('speakers', a.value); A.listening = x ? x.name : ''; if (/** @type {any} */ (M).listenOn) /** @type {any} */ (M).listenOn(x); return null; } },
]);
C.defs('track', [
  { id: 'track.mic', args: { value: 'str', near: 'num?', t: 'int?' }, label: (c, a) => S88L10n.t('command-track-mic-label', { value: String(a.value) }), copyKeys: 'sw', noIcon: 'a choice', tip: (c, a) => (named('mics', a.value) || {}).about || S88L10n.t('command-track-mic-tip'), on: (c, a) => ((/** @type {any} */ (c.s.tracks[a.t ?? c.t] || {}).mic || {}).name || 'OFF') === a.value,
    when: (c, a) => !!c.s.tracks[a.t ?? c.t] && (/^off$/i.test(String(a.value)) || !!named('mics', a.value)), gen: (c, r) => any(A.mics(), r), run: async (c, a) => {
      const m = named('mics', a.value), t = a.t ?? c.t, path = ['tracks', t, 'mic'], value = m ? { name: m.name, near: Host.clamp(a.near ?? m.near, 0, 30) } : null, op = /** @type {any} */ ({ op: 'set', path, value });
      return [op].concat(await put(A.consoleNow(), amountNow(), {}, window.S88Ops.applyAll(M.song, [op]))); } },
]);
})();
