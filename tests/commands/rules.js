// THE RULES (tests/rules): every command of the song held against every one of them. Each is tried aside (C.engine.trial): done,
// undone, done again by redo, done twice, done on a fresh copy. One that cannot be done is tried where what it says it needs was done.
//   RULES=op,env node tools/test.mjs "/^rules:/"      commands of these families only
//   RULES_SONG=kit node tools/test.mjs "/^rules:/"    another song to stand on (a name of SONGS, tests/command-walk.js)
'use strict';
const PARTS = 8;
module.exports = (/** @type {any} */ H, /** @type {any} */ assert) => {
  const W = require('../command-walk')(H), C = Reflect.get(globalThis, 'S88C');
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
  };
  for (let part = 0; part < PARTS; part++) T[`rules: every command keeps them, ${part + 1} of ${PARTS}`] = async () => {
    const { R } = await all(), song = W.SONGS[name]();
    /** @type {string[]} */ const wrong = []; let tried = 0;
    W.start(song);
    for (const [i, c] of C.all().entries()) {
      if (i % PARTS !== part || c.outside || (only && !only.includes(c.id.split('.')[0]))) continue;
      for (const a of R.cases(c)) {
        const r = R.held(c.id, a); if (!r) continue; tried++;
        for (const b of r.broken) { const line = `${c.id} breaks ${b.id}: `; if (!wrong.some(w => w.startsWith(line))) wrong.push(`${line}${b.why}  ${JSON.stringify(a).slice(0, 120)}`); }
      }
      H.errors.length = 0; C.argErrors.length = 0; C.writeErrors.length = 0;
    }
    assert.deepStrictEqual(wrong, [], `${wrong.length} of ${tried}:\n${wrong.join('\n')}`);
  };
  return T;
};
