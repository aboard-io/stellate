// RULES OF A COMMAND AS IT IS WRITTEN: what each must say of itself, so that a person, a page, a help, a menu, a script and a
// port to another machine can use it without its source. C.engine.lint() asks them. See tests/rules/song.js for how one is written.
'use strict';
/** @typedef {import('../../ui/lib/command-graph/index.js').Rule} Rule */
/** @typedef {{ C: any, icons: Record<string, unknown>, placeOk(w: string): boolean }} Env */

/** one name, one meaning: what these arguments are wherever they are taken */
const MEANS = { t: 'int', track: 'int', operator: 'int', bus: 'int', pad: 'int', name: 'str', text: 'str', seed: 'int', bpm: 'num', notes: 'list', on: 'bool', amount: 'num', kind: 'str', x: 'num', y: 'num', z: 'num', bars: 'num' };

/** @param {Env} env @returns {Rule[]} */
module.exports = ({ C, icons, placeOk }) => {
  /** a command as somebody might write it @param {object} o */
  const entry = o => /** @type {any} */ ({ id: 'x.y', owner: 'x', name: 'y', keys: [], page: '', command: { own: { id: 'x.y', args: {}, label: 'DO IT', tip: 'Does what it is for', gen: () => ({}), ...o } } });
  const bad = (/** @type {object[]} */ ...l) => l.map(o => ({ entry: entry(o) }));
  /** @param {string} id @param {string} says @param {(c: any, e: any) => boolean | string | undefined} f @param {object[]} breaks @param {object[]} [fits] @returns {Rule} */
  const rule = (id, says, f, breaks, fits = [{}]) => ({ id, says, written: e => { const r = f(e.command.own, e); return r === undefined ? true : r; }, breaks: bad(...breaks), fits: bad(...fits) });
  const safe = (/** @type {() => any} */ f) => { try { return f(); } catch { return undefined; } };
  const words = (/** @type {any} */ c, /** @type {string} */ k) => { const v = c[k]; return typeof v !== 'function' ? v : safe(() => v(C.ctx(), safe(() => C.info(c.id, undefined, { now: false }).example) || {})); };
  const args = (/** @type {any} */ c) => Object.entries(/** @type {Record<string, string>} */ (c.args || {}));
  const needed = (/** @type {any} */ c) => args(c).filter(([, t]) => !t.endsWith('?')).map(([k]) => k);
  const LOSES = /\.(remove|delete|clear|forget|erase|drop|wipe|reset|discard)[A-Z]?\w*$|\.(remove|delete|clear|forget|erase|wipe|discard)$/;
  const there = (/** @type {string} */ id) => !!C.get(id);

  return [
    // ---- it can be found and read
    rule('named-by-its-family', 'A command is named family.act, in letters and digits', c => /^[a-z][a-zA-Z0-9]*(\.[a-zA-Z0-9]+)+$/.test(c.id), [{ id: 'doit' }, { id: 'Track.Do it' }]),
    rule('says-what-it-does', 'A command says what it does, in a sentence of its own and not its label again', c => { const t = String(words(c, 'tip') ?? ''); return t.trim().length >= 8 && t.toLowerCase() !== String(words(c, 'label') ?? '').toLowerCase() || `it says "${t}"`; }, [{ tip: '' }, { tip: 'DO IT' }, { tip: 'Do.' }]),
    rule('says-it-briefly', 'What a command says of itself fits under a pointer: 240 letters', c => { const t = String(words(c, 'tip') ?? ''); return t.length <= 240 || `${t.length} letters`; }, [{ tip: 'x'.repeat(300) }]),
    rule('a-label-is-a-label', 'A label is a few words: one to 40 letters, with no full stop', c => { const l = String(words(c, 'label') ?? ''); return l.trim().length > 0 && l.length <= 40 && !/[^.]\.$/.test(l) || `its label is "${l}"`; }, [{ label: '' }, { label: 'x'.repeat(60) }, { label: 'Do it.' }]),
    rule('words-are-for-people', 'No label or tip shows the machine: undefined, NaN, an object, or a name of a command', c => { const t = `${words(c, 'label')} ${words(c, 'tip')}`; const m = /\b(undefined|NaN)\b|\[object|\b[a-z]{3,}\.[a-z]+[A-Z]\w*/.exec(t); return !m || `it says "${m[0]}"`; }, [{ tip: 'Sets undefined to nothing' }, { tip: 'As track.wordsFrom does it' }]),
    rule('a-picture-or-why-not', 'A command has a picture that there is, or says why it has none', c => { const i = words(c, 'icon'); return c.noIcon ? String(c.noIcon).length > 3 : typeof c.icon === 'function' || !!i && i in icons || `its picture is ${i}`; }, [{}, { icon: 'no-such-picture' }], [{ noIcon: 'a number' }]),

    // ---- it can be used without reading its source
    rule('can-be-tried', 'A command gives a case of itself (gen or examples), or says why it has none', c => !!(c.gen || c.examples?.length || c.noGen || !needed(c).length), [{ gen: undefined, args: { a: 'int' } }], [{ gen: undefined }, { gen: undefined, args: { a: 'int' }, examples: [{ say: 'one', args: { a: 1 } }] }]),
    rule('arguments-have-kinds', 'Every argument says what kind it is', c => args(c).find(([, t]) => !t.replace(/\?$/, '').split('|').every(k => k in C.TYPES))?.[0] ?? true, [{ args: { a: 'integer' } }], [{ args: { a: 'int?', b: 'str|int' } }]),
    rule('says-what-each-argument-is', 'Every argument says what it is, in words: what it counts, from where, and how far', (c, e) => { const k = args(c).map(([k]) => k).find(k => !(e.told ? e.told[k] : String(words({ v: C.aboutArg(c.id, k)?.tip }, 'v') || '').trim())); return !k || `it does not say what ${k} is`; },
      [{ args: { nobodyKnows: 'int' } }], [{ args: { t: 'int' } }]),
    rule('arguments-are-data', 'An argument is data, so that a command can be kept, sent and run again', c => { const f = args(c).find(([, t]) => /\bfn\b/.test(t)); return !f || `${f[0]} is a function`; }, [{ args: { then: 'fn' } }], [{ args: { a: 'obj' } }]),
    rule('not-a-form-to-fill', 'A command needs at most five things. The rest can be left out', c => needed(c).length <= 5 || `it needs ${needed(c).length}: ${needed(c).join(', ')}`, [{ args: { a: 'int', b: 'int', c: 'int', d: 'int', e: 'int', f: 'int' } }], [{ args: { a: 'int', b: 'int?' } }]),
    rule('one-word-one-meaning', 'A word for an argument is the same kind of thing in every command (the word that a person and a script say: ui/os/core/arg-words.js)', c => { const f = args(c).map(([k, t]) => /** @type {const} */ ([C.get(c.id) ? C.wordOf(c.id, k) : k, /^int/.test(t) && C.aboutArg(c.id, k)?.choices ? t.replace('int', 'int|str') : t])).find(([k, t]) => MEANS[/** @type {keyof typeof MEANS} */ (k)] && !t.replace(/\?$/, '').split('|').some(x => { const m = MEANS[/** @type {keyof typeof MEANS} */ (k)]; return x === m || x === 'any' || m === 'num' && x === 'int'; })); return !f || `${f[0]} is ${f[1]}, and ${MEANS[/** @type {keyof typeof MEANS} */ (f[0])]} elsewhere`; }, [{ args: { t: 'str' } }, { args: { on: 'int' } }], [{ args: { t: 'int' } }]),
    rule('a-no-is-explained', 'A command that can be refused says why', c => !c.when || !!c.whyNot || !!c.requires, [{ when: () => false }], [{ when: () => false, whyNot: 'Choose a note first' }]),
    rule('examples-are-right', 'An example says what it is for, and is what the command takes', c => { for (const x of c.examples || []) { if (!x.say?.trim()) return 'an example does not say what it is for'; for (const k of Object.keys(x.args || {})) if (!(k in (c.args || {})) && k !== 'value') return `an example gives ${k}`; for (const k of needed(c)) if (!(k in (x.args || {}))) return `an example leaves out ${k}`; } return true; },
      [{ examples: [{ say: '', args: {} }] }, { examples: [{ say: 'x', args: { q: 1 } }] }, { args: { a: 'int' }, examples: [{ say: 'x', args: {} }] }], [{ args: { a: 'int' }, examples: [{ say: 'x', args: { a: 1 } }] }]),
    rule('a-value-has-its-range', 'A number that is set says its least and its most', c => { const v = c.value; if (!v || v.opts || v.choices || v.unshow || v.map) return; const min = typeof v.min === 'function' ? 0 : v.min, max = typeof v.max === 'function' ? 1 : v.max; return min === undefined && max === undefined || min < max || `from ${min} to ${max}`; }, [{ value: { path: () => [], min: 3, max: 1 } }], [{ value: { path: () => [], min: 0, max: 1 } }]),

    // ---- it says what it touches
    rule('writes-what-there-is', 'The places that a command says it writes are places of a song', c => { const w = (c.writes || []).find((/** @type {string} */ p) => !placeOk(p)); return !w || `there is no ${w}`; }, [{ writes: ['tracks.*.nothing'] }], [{ writes: ['tracks.*.level'] }, { writes: [] }]),
    rule('says-what-it-reaches', 'What a command reaches outside the song is told in words', c => c.outside === undefined || String(c.outside).split(' ').length >= 3 || `it says only "${c.outside}"`, [{ outside: 'yes' }], [{ outside: 'it writes a file' }]),
    rule('a-screen-is-the-exception', 'A command that needs a page says why it cannot do without', c => c.screen === undefined || String(c.screen).length > 10, [{ screen: 'yes' }], [{ screen: 'it draws on the picture that is open' }]),
    rule('nothing-lost-unasked', 'What is thrown away and cannot be undone is asked about first', c => !(LOSES.test(c.id) && c.outside) || !!c.confirm || (c.loses || '').length > 10 || 'it throws something away for good, and does not ask', [{ id: 'library.forget', outside: 'it writes the library' }], [{ id: 'library.forget', outside: 'it writes the library', confirm: { title: 'x', text: 'y' } }, { id: 'track.remove' }]),
    rule('a-question-says-what-is-lost', 'A question names what will happen, in its title and in a sentence', c => { const q = c.confirm; if (!q) return; return String(words(q, 'title') ?? 'x').length > 3 && String(words(q, 'text') ?? 'xxxxxxxxxxx').length > 10; }, [{ confirm: { title: '?', text: 'Sure?' } }], [{ confirm: { title: 'FORGET THE SOUND', text: 'It is taken out of the library.' } }]),

    // ---- it knows the others
    rule('names-others-that-are-there', 'The commands that a command names (needs, next, spares) are there', c => { const l = [...(c.spares || []), ...[safe(() => c.needs?.(C.ctx(), {}))].flat().filter(x => typeof x === 'string' && /\./.test(x)), ...(safe(() => c.next?.(C.ctx(), {})) || []).map((/** @type {any} */ n) => n?.id ?? n?.[0]).filter((/** @type {any} */ x) => typeof x === 'string')]; const no = l.find(x => !there(x)); return !no || `there is no ${no}`; },
      [{ spares: ['no.such'] }, { needs: () => ['no.such', {}] }], [{ spares: ['track.add'] }]),
    rule('a-key-is-not-a-trap', 'A key that throws something away is not one that is pressed by itself by chance', c => !(c.keys || []).some((/** @type {string} */ k) => /^[a-z0-9]$/i.test(k)) || !LOSES.test(c.id) || `the key ${c.keys.join(', ')}`, [{ id: 'track.remove', keys: ['r'] }], [{ id: 'track.remove', keys: ['backspace'] }]),
  ];
};

/** RULES OF THE WHOLE LIST: what is so of all the commands together. Each gives what is wrong as [which, why]
 * @param {Env} env @returns {{ id: string, says: string, whole(l: any[]): [string, string][], breaks: any[][] }[]} */
module.exports.whole = ({ C }) => {
  const label = (/** @type {any} */ c) => { const l = typeof c.label === 'function' ? (() => { try { return c.label(C.ctx(), {}); } catch { return ''; } })() : c.label; return String(l || '').toUpperCase(); };
  const by = (/** @type {any[]} */ l, /** @type {(c: any) => string} */ f) => { /** @type {Map<string, string[]>} */ const m = new Map(); for (const c of l) { const k = f(c); if (k) m.set(k, [...m.get(k) || [], c.id]); } return [...m].filter(([, ids]) => ids.length > 1); };
  const family = (/** @type {any} */ c) => c.id.split('.')[0];
  return [
    { id: 'one-command-for-one-place', says: 'One place of the song is set by one command', whole: l => by(l.filter(c => c.place && !c.toggles), c => [c.place].flat().join('|')).map(([k, ids]) => [ids[0], `${ids.join(', ')} all set ${k}`]), breaks: [[{ id: 'a.b', place: 'bpm' }, { id: 'c.d', place: 'bpm' }]] },
    { id: 'no-two-look-the-same', says: 'No two commands of a family have the same words: nobody could choose', whole: l => by(l, c => typeof c.tip === 'string' ? `${family(c)}: ${label(c)}: ${c.tip}` : '').map(([, ids]) => [ids[0], `${ids.join(' and ')} say the same`]), breaks: [[{ id: 'a.b', label: 'X', tip: 'Y' }, { id: 'a.c', label: 'X', tip: 'Y' }]] },
  ];
};
