// STELLATE 88 core: ONE'S OWN THINGS BY NAME that no song holds: a grid of effects, the sound of a lab effect, a genre. Each is kept on this
// computer as one list (S88Host.keep), and goes out as a script of its own. No drawing.
//   A.shelf(name)      a list that is kept: { name, … }[]           A.shelve(name, list)   keep it; false when there is no room
//   A.gridSpl          { KEEP, write(grid), read(text) }           a grid as a script, and back (it throws for what is not one)
//   A.labSounds        { fields, write(x), read(type, text), list(type) }   a lab effect's sound in the same way
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, D = window.S88D, Host = window.S88Host, { t: msg } = window.S88L10n;
/** @typedef {{ name: string, value: string }} KeptLab */
A.shelf = name => {
  try { const l = JSON.parse(Host.kept(name) || '[]'); return Array.isArray(l) ? l.filter(x => typeof x?.name === 'string') : []; } catch (e) { return []; }
};
A.shelve = (name, list) => Host.keep(name, JSON.stringify(list));

// ======================================================================= a grid
const GRIDS = 's88.labgrids';
/** @param {readonly unknown[]} xs */
const rows = xs => xs.map(x => JSON.stringify(x)).join(',\n  ');
A.gridSpl = {
  KEEP: GRIDS,
  write: grid => '# Lab grid\ngrid.load track=0 data={"inserts":[\n  ' + rows(grid.inserts) + '\n], "joins":[\n  ' + rows(grid.joins) + '\n]}\n',
  // (read by hand: a file that is opened runs no other command)
  read: text => {
    const m = text.replace(/^\s*#.*$/gm, '').trim().match(/^grid\.load\s+(?:track|bus)=-?\d+\s+data=([\s\S]+)$/);
    if (!m || !m[1] || text.length > 262144) throw Error(msg('labgrid-invalid'));
    const grid = JSON.parse(m[1]), error = M.gridError(grid); if (error) throw Error(error);
    return grid;
  },
};
/** the strip that has the grid @param {CommandCtx} c @param {CommandArgs} a @returns {any} */
const stripOf = (c, a) => a.g === -1 ? c.s.mix : a.g != null ? c.s.buses?.[a.g] : a.pad != null ? c.s.tracks[a.t ?? c.t]?.kit?.[a.pad]?.strip : c.s.tracks[a.t ?? c.t];
const gridOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => M.gridOf(stripOf(c, a));
const noGrid = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => gridOf(c, a).inserts.some((/** @type {Insert} */ x) => x && x.type !== 'OFF') ? '' : 'There are no effects there to save';
const STRIP = { t: 'int?', g: 'int?', pad: 'int?' }, tidy = (/** @type {unknown} */ s, most = 40) => String(s || '').trim().slice(0, most);

// ======================================================================= the sound of a lab effect
const SHELF = 's88.labs.', decks = [0, 1, 2, 3], LOOP = decks.flatMap(i => [2, 3, 4, 5, 6, 7, 9, 10].map(j => i * 12 + j)).concat([48, 49, 50, 51]);
const head = (/** @type {string} */ type) => '# ' + type + (type === 'DELAYLAB' ? ' 2' : ' 1') + '\nlet sound = ';
A.labSounds = {
  fields: LOOP,
  // A bounded SPL data literal, with an optional recording name for Impulse.
  // A distinct header prevents clock values being mistaken for grain controls.
  write: x => head(x.type) + JSON.stringify(x.type === 'LOOPLAB' ? LOOP.map(k => x.p[k] ?? 0)
    : [x.mix, x.on, ...x.p, ...(x.labClock || []), ...(x.ir ? [x.ir] : []), ...(x.type === 'BEATLAB' ? [x.rows || []] : [])]) + '\n',
  read: (type, text) => {
    const top = head(type); if (text.length > 8192 || !text.startsWith(top)) throw Error(type);
    const a = JSON.parse(text.slice(top.length)); if (!Array.isArray(a)) throw Error(type);
    if (type === 'LOOPLAB') {
      const params = /** @type {any} */ (M.INSERT_TYPES.find(d => d.name === type)).params, values = /** @type {Record<number, number>} */ ({});
      if (a.length === 32) a.push(0, 0, 0, 0);
      if (a.length !== LOOP.length) throw Error(type);
      LOOP.forEach((k, i) => {
        const { min, max, list } = params[k];
        if (!Number.isFinite(a[i]) || a[i] < min || a[i] > max || (list && !Number.isInteger(a[i]))) throw Error(type);
        values[k] = a[i];
      });
      return { type, values };
    }
    const spec = /** @type {any} */ (M.LABS[type]), beats = type === 'BEATLAB' && Array.isArray(a.at(-1)) ? a.pop() : [];
    // Version 2 before per-tap color ended at Scatter, optionally followed by four clocks.
    if (type === 'DELAYLAB') {
      const end = spec.matrix + 103;
      if (a.length === end || a.length === end + 4) a.splice(end, 0, ...Array(spec.count).fill(0));
    }
    if (beats.length > 8 || !beats.every((/** @type {unknown} */ s) => typeof s === 'string' && s.length <= 480)) throw Error(type);
    const ir = type === 'VERBLAB' && typeof a.at(-1) === 'string' ? a.pop() : ''; if (ir.length > 64) throw Error(type);
    if (type !== 'DELAYLAB' && a.length === spec.matrix + 98) a.push(...spec.fields.slice(spec.matrix + 96).map((/** @type {any[]} */ q) => q[2]));
    const labClock = a.length === spec.fields.length + 6 ? a.splice(-4) : [0, 0, 0, 0];
    if (!labClock.every(v => Number.isInteger(v) && v >= 0 && v < 16384 && (v & 7) <= 4 && ((v >> 3) & 7) <= 4)) throw Error(type);
    if (a.length !== spec.fields.length + 2 || !a.every(v => Number.isFinite(v) && v >= 0 && v <= 100) || ![0, 1].includes(a[1])) throw Error(type);
    return { type, mix: a[0], on: a[1], p: a.slice(2), labClock, ...(type === 'BEATLAB' ? { rows: beats } : {}), ...(type === 'VERBLAB' ? { ir } : {}) };
  },
  list: type => /** @type {KeptLab[]} */ (A.shelf(SHELF + type)).filter(x => typeof x.value === 'string'),
};
const kindOf = (/** @type {unknown} */ x) => { const s = String(x || '').toUpperCase(); return M.LABS[s] || s === 'LOOPLAB' ? s : ''; };
/** the lab effect at a place @param {CommandCtx} c @param {CommandArgs} a @returns {Insert | null} */
const labAt = (c, a) => {
  const at = { ...a, ...(a.g == null && a.loss == null ? { t: a.t ?? c.t } : {}) }, x = A.insOwner(c, at) ? A.insList(c.s, at)[a.slot ?? (window.S88State.U.mix.slot || 0)] : null;
  return x && kindOf(x.type) ? x : null;
};
/** its sound as a script: the one given (a page's own, which may be in no song), or that of the effect at the place @param {CommandCtx} c @param {CommandArgs} a @returns {{ type: string, text: string } | null} */
const soundOf = (c, a) => {
  if (a.text) { const type = kindOf(/^# (\w+)/.exec(a.text)?.[1]); try { if (type) A.labSounds.read(type, a.text); return type ? { type, text: a.text } : null; } catch (e) { return null; } }
  const x = labAt(c, a); return x && { type: x.type, text: A.labSounds.write({ ...x, mix: x.mix ?? 100, on: x.on ?? 1, p: D.insertParams(x, c.s).map((q, k) => x.p?.[k] ?? q.def ?? 0) }) };
};
const noSound = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => soundOf(c, a) ? '' : a.text ? msg('labs-failed') : 'There is no lab effect in that place';
const mine = (/** @type {CommandArgs} */ a) => A.labSounds.list(kindOf(a.type)).find(x => x.name === a.name);
const notMine = (/** @type {CommandArgs} */ a) => !kindOf(a.type) ? 'Say which lab effect: type=FILTERLAB' : mine(a) ? '' : 'You have kept no ' + kindOf(a.type) + ' sound called ' + (a.name || 'that');
/** @param {string} type @param {KeptLab[]} list @param {string} said */
const putLab = (type, list, said) => { const ok = A.shelve(SHELF + type, list); Host.say(ok ? said : msg('labs-failed')); return ok; };
const PLACE = { slot: 'int?', t: 'int?', pad: 'int?', g: 'int?', loss: 'int?' }, KEPT = 'it keeps something on this computer';
const firstLab = (/** @type {CommandCtx} */ c) => { for (const [t, tr] of c.s.tracks.entries()) { const slot = A.inserts(tr).findIndex(x => x && kindOf(x.type)); if (slot >= 0) return { t, slot }; } return null; };

/** a text handed over as a file. Where nothing can take it, it says so @param {string} name @param {string} text @param {string} [mime] */
const gave = (name, text, mime) => Host.download(name, new TextEncoder().encode(text), mime || 'text/plain;charset=utf-8') || (Host.say('Nothing here can take a file'), false);
C.defs('global', [
  { id: 'text.copy', outside: 'it puts words on the clipboard', args: { text: 'str' }, writes: [], label: 'COPY THE WORDS', noIcon: 'its words say it', tip: 'Put a text on the clipboard: a script, a link, a list', examples: [{ say: 'copy this', args: { text: 'https://example.com/song' } }],
    when: (c, a) => !!a.text, whyNot: () => 'There are no words to copy', gen: () => ({ text: 'A SONG' }), run: (c, a) => Host.copy(a.text).then(ok => ok || (Host.say('Nothing here can copy for you: choose the words and copy them by hand'), false)) },
  { id: 'text.save', outside: 'it hands over a file', args: { name: 'str', text: 'str', mime: 'str?' }, writes: [], label: 'SAVE THE WORDS', icon: 'down', tip: 'Hand over a text as a file: a script, or what the script builder made', examples: [{ say: 'save it as tin-roof.spl', args: { name: 'tin-roof.spl', text: 'STUDIO "TIN ROOF"' } }],
    when: (c, a) => !!a.name && !!a.text, whyNot: (c, a) => a.name ? 'There are no words to save' : 'Give it a name', gen: () => ({ name: 'song.txt', text: 'A SONG' }), run: (c, a) => gave(a.name, a.text, a.mime) },
]);
C.defs('mix', [
  { id: 'grid.save', outside: KEPT, args: { ...STRIP, name: 'str' }, writes: [], words: ['keep', 'effects', 'chain'], label: 'SAVE THE GRID', icon: 'save', tip: 'Keep the effects of a strip and how they are joined, by name, for any song. One of that name is replaced', examples: [{ say: 'keep these effects as Wide hall', args: { name: 'Wide hall' } }],
    when: (c, a) => !!tidy(a.name) && !noGrid(c, a), whyNot: (c, a) => noGrid(c, a) || 'Give it a name', needs: () => ['insert.add', { type: 'FILTERLAB' }], gen: () => ({ name: 'MINE' }), next: (c, a) => [{ command: 'grid.load', args: { name: a.name }, why: 'Load it on another strip' }],
    run: (c, a) => { const name = tidy(a.name), ok = A.shelve(GRIDS, [...A.shelf(GRIDS).filter(x => x.name !== name), { name, grid: gridOf(c, a) }]); Host.say(ok ? 'Saved ' + name : msg('labs-failed')); return ok; } },
  { id: 'grid.forget', outside: KEPT, args: { name: 'str' }, writes: [], words: ['delete', 'remove'], confirm: { title: 'DELETE A SAVED GRID', text: (_c, a) => a.name + ' is thrown away for good. Songs that use it stay as they are', ok: 'DELETE' }, label: 'DELETE A SAVED GRID', icon: 'trash', tip: 'Throw away a grid that you saved. Songs that use it stay as they are', examples: [{ say: 'delete the grid Wide hall', args: { name: 'Wide hall' } }],
    when: (c, a) => A.shelf(GRIDS).some(x => x.name === a.name), whyNot: (c, a) => 'You have saved no grid called ' + (a.name || 'that'), needs: () => ['grid.save', { name: 'MINE' }], gen: () => { const x = A.shelf(GRIDS)[0]; return x ? { name: x.name } : null; },
    run: (c, a) => { const ok = A.shelve(GRIDS, A.shelf(GRIDS).filter(x => x.name !== a.name)); if (ok) Host.say('Deleted ' + a.name); return ok; } },
  { id: 'grid.export', outside: 'it hands over a file', args: STRIP, writes: [], words: ['share', 'download', 'file'], label: 'GRID AS A FILE', icon: 'down', tip: 'The effects of a strip and how they are joined as an .spl file, which grid.load reads', examples: [{ say: 'save these effects as a file', args: {} }], when: (c, a) => !noGrid(c, a), whyNot: noGrid,
    needs: () => ['insert.add', { type: 'FILTERLAB' }], gen: () => ({}), run: (c, a) => gave('grid.spl', A.gridSpl.write(gridOf(c, a))) },
]);
C.defs('lab', [
  { id: 'lab.save', outside: KEPT, args: { ...PLACE, name: 'str', text: 'str?' }, writes: [], words: ['keep', 'preset'], label: 'SAVE THE LAB SOUND', icon: 'save', tip: 'Keep the sound of a lab effect by name, for any song', examples: [{ say: 'keep this sound as Tin roof', args: { name: 'Tin roof' } }],
    when: (c, a) => !noSound(c, a) && !!tidy(a.name) && !mine({ type: soundOf(c, a)?.type, name: tidy(a.name, 28) }), whyNot: (c, a) => noSound(c, a) || (tidy(a.name) ? 'There is one of that name already' : 'Give it a name'),
    needs: () => ['lab.put', { type: 'FILTERLAB' }], gen: c => { const x = firstLab(c); return x && { ...x, name: 'MINE' }; },
    run: (c, a) => { const s = soundOf(c, a); if (!s) return false; const name = tidy(a.name, 28); return putLab(s.type, [...A.labSounds.list(s.type), { name, value: s.text }], 'Saved ' + name); } },
  { id: 'lab.load', args: { ...PLACE, name: 'str?', text: 'str?' }, writes: ['tracks', 'buses', 'mix', 'loss'], words: ['open', 'preset'], label: 'LOAD A LAB SOUND', icon: 'open', tip: 'Put a sound you kept, or one from a file (text), on the lab effect in this place', examples: [{ say: 'load my sound Tin roof', args: { name: 'Tin roof' } }],
    when: (c, a) => !loadNo(c, a), whyNot: (c, a) => loadNo(c, a), needs: (_c, a) => a.text || A.labSounds.list('FILTERLAB').some(x => x.name === a.name) ? ['lab.put', { type: 'FILTERLAB' }] : [['lab.put', { type: 'FILTERLAB' }], ['lab.save', { name: a.name || 'MINE' }]], gen: c => { const q = firstLab(c), x = q && labAt(c, q), k = x && A.labSounds.list(x.type)[0]; return q && k ? { ...q, name: k.name } : null; }, walk: 'a sound kept with lab.save',
    run: (c, a) => {
      const x = labAt(c, a); if (!x) return false; const s = A.labSounds.read(x.type, a.text || mine({ type: x.type, name: a.name })?.value || '');
      const { values, on, ...rest } = /** @type {any} */ (s), sound = { ...rest, ...(on == null ? {} : { on: !!on }) }, slot = a.slot ?? (window.S88State.U.mix.slot || 0), { t, g, pad, loss } = a, at = { ...(g == null && loss == null ? { t: t ?? c.t } : { g, loss }), ...(pad != null ? { pad } : {}) };
      return C.exec('insert.lab', { slot, ...Object.fromEntries(Object.entries(at).filter(([, v]) => v != null)), ...(values ? { type: x.type, p: D.insertParams(x, c.s).map((q, k) => values[k] ?? x.p?.[k] ?? q.def ?? 0) } : sound) });
    } },
  { id: 'lab.rename', outside: KEPT, args: { type: 'str', name: 'str', to: 'str' }, writes: [], label: 'RENAME A LAB SOUND', icon: 'rename', tip: 'Give a lab sound that you kept another name', examples: [{ say: 'call it Rain', args: { type: 'FILTERLAB', name: 'Tin roof', to: 'Rain' } }],
    when: (c, a) => !notMine(a) && !!tidy(a.to) && !mine({ type: a.type, name: tidy(a.to, 28) }), whyNot: (c, a) => notMine(a) || (tidy(a.to) ? 'There is one of that name already' : 'Give it a name'), gen: () => null, walk: 'a sound kept with lab.save',
    run: (c, a) => { const type = kindOf(a.type), name = tidy(a.to, 28), old = mine(a); return !!old && putLab(type, [...A.labSounds.list(type).filter(x => x.name !== a.name), { name, value: old.value }], 'Renamed ' + name); } },
  { id: 'lab.forget', outside: KEPT, args: { type: 'str', name: 'str' }, writes: [], words: ['delete', 'remove'], confirm: { title: 'DELETE A LAB SOUND', text: (_c, a) => a.name + ' is thrown away for good. Songs that use it stay as they are', ok: 'DELETE' }, label: 'DELETE A LAB SOUND', icon: 'trash', tip: 'Throw away a lab sound that you kept. Songs that use it stay as they are', examples: [{ say: 'delete my sound Tin roof', args: { type: 'FILTERLAB', name: 'Tin roof' } }],
    when: (c, a) => !notMine(a), whyNot: (c, a) => notMine(a), gen: () => null, walk: 'a sound kept with lab.save', run: (c, a) => putLab(kindOf(a.type), A.labSounds.list(kindOf(a.type)).filter(x => x.name !== a.name), 'Deleted ' + a.name) },
  { id: 'lab.export', outside: 'it hands over a file', args: { ...PLACE, text: 'str?' }, writes: [], words: ['share', 'download', 'file'], label: 'LAB SOUND AS A FILE', icon: 'down', tip: 'The sound of a lab effect as an .spl file, which lab.load reads', examples: [{ say: 'save this lab sound as a file', args: {} }], when: (c, a) => !noSound(c, a), whyNot: noSound, needs: () => ['lab.put', { type: 'FILTERLAB' }], gen: firstLab,
    run: (c, a) => { const s = soundOf(c, a); return !!s && gave(s.type.toLowerCase() + '.spl', s.text); } },
]);
// ======================================================================= a genre written as a script (ui/genre-book.js has the book)
const book = async () => { const B = await A.genreBook(); if (!B) throw Error('The genres are not here'); return B; };
C.defs('genre', [
  { id: 'genre.keep', outside: KEPT, args: { text: 'str', was: 'str?' }, writes: [], words: ['genre', 'save', 'write', 'script'], label: 'KEEP THE GENRE', icon: 'save', tip: 'Keep a genre written as a script: a new one, or a changed one in place of was. The band plays it from then on',
    examples: [{ say: 'a house of my own, slower', args: { text: 'let genre = {name: "MY HOUSE", from: "HOUSE", tempo: [110, 114]}' } }], noGen: 'the genres are not loaded before they are wanted (tested in commands/kept.js)',
    when: (c, a) => !!tidy(a.text), whyNot: 'Give the genre\'s script', next: () => [{ command: 'word.genre', args: { text: 'hear' }, why: 'Hear a song of it' }],
    run: async (c, a) => {
      const B = await book(), r = await B.save(a.was ? B.idOf(a.was) : '', a.text); if (r.error) throw Error(r.error);
      if (!r.kept) Host.say(B.told(r)); return r; } },
  { id: 'genre.back', outside: KEPT, args: { name: 'str' }, writes: [], words: ['genre', 'forget', 'delete', 'original'], label: 'THE GENRE AS IT CAME', icon: 'undo', tip: 'Forget what you wrote in a genre: one of ours is as it came, one of yours is gone', examples: [{ say: 'put House back as it was', args: { name: 'House' } }],
    noGen: 'the genres are not loaded before they are wanted (tested in commands/kept.js)', when: (c, a) => !!tidy(a.name), whyNot: 'Say which genre',
    run: async (c, a) => { const B = await book(); if (!B.drop(B.idOf(a.name))) throw Error(a.name + ' is as it came'); return true; } },
]);
/** why a sound cannot go on the effect there @param {CommandCtx} c @param {CommandArgs} a */
function loadNo(c, a) {
  const x = labAt(c, a); if (!x) return 'There is no lab effect in that place';
  if (!a.text) return notMine({ type: x.type, name: a.name });
  try { A.labSounds.read(x.type, a.text); return ''; } catch (e) { return msg('labs-failed'); }
}
})();
