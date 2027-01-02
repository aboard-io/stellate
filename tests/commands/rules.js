// THE RULES (tests/rules): every command of the song held against every one of them. Each is tried aside (C.engine.trial): done,
// undone, done again by redo, done twice, done on a fresh copy. One that cannot be done is tried where what it says it needs was done.
//   RULES=op,env node tools/test.mjs "/^rules:/"      commands of these families only
//   RULES_SONG=kit node tools/test.mjs "/^rules:/"    another song to stand on (a name of SONGS, tests/command-walk.js)
'use strict';
const PARTS = 8;
/** what some commands are given here, which make no case of their own that reaches the machine @type {Record<string, object[]>} */
const GIVEN = { 'song.export': [{ midi: true }, { musicxml: true }], 'notes.abc': [{}], 'notes.svg': [{}], 'studio.floppy': [{}], 'instrument.export': [{ t: 0 }], 'fm.exportBank': [{ k: 0 }], 'macro.export': [{ name: 'a', text: 'say "a"' }], 'sdk.shareUrl': [{}], 'sdk.exportApp': [{}], 'glitches.copy': [{}], 'faults.copy': [{}], 'weather.save': [{}] };
module.exports = (/** @type {any} */ H, /** @type {any} */ assert) => {
  const W = require('../command-walk')(H), C = Reflect.get(globalThis, 'S88C'), O = Reflect.get(globalThis, 'S88Ops'), Doc = Reflect.get(globalThis, 'S88Doc'), { M } = H;
  /** @type {Promise<{ R: any, g: any }> | undefined} */ let rules;
  const all = () => rules ||= import('../../ui/lib/command-graph/index.js').then(g => ({ g, R: require('../rules')(H, W, g) }));
  const only = process.env.RULES?.split(','), name = process.env.RULES_SONG || 'wired';
  const list = (/** @type {{ id: string, why: string, of: string }[]} */ l) => l.map(x => `${x.of} breaks ${x.id}: ${x.why}`);
  /** @type {{ [name: string]: () => Promise<void> }} */ const T = {
    'rules: each one sees what it is for, and lets be what is right': async () => {
      const { R, g } = await all();
      assert.deepStrictEqual(g.idle(R.all), []);
      for (const r of R.whole) for (const l of r.breaks) assert.ok(r.whole(l).length, r.id + ' finds nothing wrong with its case');
    },
    'rules: every command is written as they say': async () => {
      const { R } = await all(), was = C.rules.length;
      C.rules.push(...R.commands);
      const wrong = C.engine.lint().map((/** @type {any} */ f) => ({ of: f.at, id: f.code, why: f.found })); C.rules.length = was;
      for (const r of R.whole) for (const [of, why] of r.whole(C.all())) wrong.push({ of, id: r.id, why });
      const l = list(wrong); assert.deepStrictEqual(l, [], `${l.length} wrong:\n${l.join('\n')}`);
    },
    // what a page or a script asks for may be gone by then: the ninth scene of three, a track that was removed
    'rules: what is not there is refused, in words': async () => {
      const { R } = await all(), song = W.SONGS[name]();
      /** @type {string[]} */ const wrong = []; let tried = 0;
      W.start(song);
      for (const c of C.all()) {
        if (only && !only.includes(c.id.split('.')[0])) continue;
        const a = R.cases(c).find((/** @type {any} */ x) => C.when(c.id, x)); if (!a) continue;
        for (const x of C.argsOf(c.id, a)) {
          // (an index into a list that is there now: the numbers that say what they count)
          if (!x.of || typeof x.max !== 'number' || !/int|num/.test(x.type)) continue;
          const far = { ...a, [x.name]: x.max + 500 }; tried++;
          const line = (/** @type {string} */ what) => wrong.push(`${c.id} ${x.name}: ${what}`);
          try {
            if (!C.when(c.id, far)) { if (!String(C.whyNot(c.id, far) || '').trim()) line('refused, and it does not say why'); continue; }
            if (c.outside || c.screen) { line(`takes ${x.of} ${far[x.name]}`); continue; }
            const s = C.engine.trial(c.id, far); if (s?.ok && s.gave !== false && !s.said) line(`takes ${x.of} ${far[x.name]}${O.equal(s.before.song, s.after.song) ? ', and does nothing' : ''}`);
          } catch (e) { line('throws: ' + String(/** @type {any} */ (e)?.message || e).slice(0, 90)); }
        }
      }
      H.errors.length = 0;
      assert.ok(only || tried > 300, `only ${tried} tried`);
      assert.deepStrictEqual(wrong, [], `${wrong.length} of ${tried}:\n${wrong.join('\n')}`);
    },
    // a copy, a file and what is kept need a hand of the machine, and it may not be there: a person is never told it was done then
    // (only a command that says it reaches outside may ask for one: 'every command keeps them' sees to that)
    'rules: nothing is said to be saved or copied when no hand took it': async () => {
      const { R } = await all(), Host = Reflect.get(globalThis, 'S88Host'), song = W.SONGS[name]();
      /** @type {string[]} */ const wrong = [], tried = new Set(), real = { download: Host.download, copy: Host.copy, keep: Host.keep, say: Host.say }; /** @type {string[]} */ let asked = [], told = [];
      const no = (/** @type {string} */ k, /** @type {any} */ gives) => () => { asked.push(k); return gives; };
      Object.assign(Host, { download: no('download', false), copy: no('copy', Promise.resolve(false)), keep: no('keep', false), say: (/** @type {string} */ s) => { told.push(s); } });
      try {
        W.start(song);
        for (const c of C.all()) {
          if (!c.outside || (only && !only.includes(c.id.split('.')[0]))) continue;
          for (const a of [...GIVEN[c.id] || [], ...R.cases(c)]) {
            if (!C.when(c.id, a)) continue;
            asked = []; told = []; /** @type {any} */ let did, threw = '', done = false;
            try { did = C.exec(c.id, JSON.parse(JSON.stringify(a)), { confirmed: true }); if (did instanceof Promise) { did.then(x => { did = x; done = true; }, e => { threw = String(e?.message || e); done = true; }); await H.until(() => done, 2000); } } catch (e) { threw = String(/** @type {any} */ (e)?.message || e); }
            if (M.transport?.playing) M.stop();
            for (let n = Doc.history.length; n-- && Doc.undo();) { /* each step: quicker than the song opened again */ }
            if (M.song !== song && !O.equal(M.song, song)) W.start(song);
            if (!asked.length) continue;
            tried.add(c.id);
            const owns = /nothing here|could not|couldn|cannot|can.t|would not|no room|not (be )?(kept|saved|copied)|not enough room/i.test(told.join(' ') + threw);
            if (!owns) wrong.push(`${c.id} asked for ${asked[0]}, had none, and ${told.length ? `said "${told.at(-1)}"` : `gave ${JSON.stringify(did)} in silence`}`);
            break;
          }
        }
      } finally { Object.assign(Host, real); for (const id of ['playground.close', 'studio.leave']) if (C.when(id, {})) C.exec(id, {}); H.errors.length = 0; }
      assert.ok(only || tried.size >= 8, `only ${[...tried]} asked for a hand`);
      assert.deepStrictEqual(wrong, [], `${wrong.length} of ${tried.size}:\n${wrong.join('\n')}`);
    },
  };
  for (let part = 0; part < PARTS; part++) T[`rules: every command keeps them, ${part + 1} of ${PARTS}`] = async () => {
    const { R } = await all(), song = W.SONGS[name]();
    /** @type {string[]} */ const wrong = []; let tried = 0;
    const Host = Reflect.get(globalThis, 'S88Host'), real = { download: Host.download, copy: Host.copy, keep: Host.keep }; /** @type {string[]} */ const asked = [];
    for (const k of ['download', 'copy', 'keep']) Host[k] = () => { asked.push(k); return k === 'copy' ? Promise.resolve(false) : false; };
    W.start(song);
    try { for (const [i, c] of C.all().entries()) {
      if (i % PARTS !== part || c.outside || (only && !only.includes(c.id.split('.')[0]))) continue;
      for (const a of R.cases(c)) {
        const r = R.held(c.id, a); if (!r) continue; tried++;
        for (const b of r.broken) { const line = `${c.id} breaks ${b.id}: `; if (!wrong.some(w => w.startsWith(line))) wrong.push(`${line}${b.why}  ${JSON.stringify(a).slice(0, 120)}`); }
      }
      if (asked.length) { wrong.push(`${c.id} asks the machine to ${asked[0]}, and does not say that it reaches outside`); asked.length = 0; }
      H.errors.length = 0; C.argErrors.length = 0; C.writeErrors.length = 0;
    } } finally { Object.assign(Host, real); }
    assert.deepStrictEqual(wrong, [], `${wrong.length} of ${tried}:\n${wrong.join('\n')}`);
  };
  return T;
};
