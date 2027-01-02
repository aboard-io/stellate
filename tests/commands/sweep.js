// THE SWEEP: every command of the song, asked from each of five songs (tests/command-walk.js) with its own examples and its own
// gen. One that cannot run says why. One that can does run: nothing throws, nothing is refused by the song, and it does not
// answer no in silence. What each does to the song is the walk's to check. (command-graph's sweep does this for the kits' parts,
// whose state it can copy: kits/verify-kit. The song is one for the whole page, so here it is put back after each.)
//   SWEEP=op,env node tools/test.mjs "/^sweep:/"   commands of these families only
'use strict';
/** @typedef {{ id: string, scope?: string, screen?: unknown, args?: { [name: string]: string }, examples?: { args?: object }[], gen?: (c: object, r: () => number) => object | null }} Spec
 * @typedef {{ all(): Spec[], ctx(): object, when(id: string, a: object): boolean, whyNot(id: string, a: object): string, needsOf(id: string): string[], exec(id: string, a: object, o: object): unknown }} Commands
 * @typedef {{ song: object, transport?: { playing?: boolean }, stop(): void }} Model
 * @typedef {{ M: Model, errors: unknown[], until(f: () => boolean, ms?: number): Promise<unknown> }} Host */
module.exports = (/** @type {Host} */ H, /** @type {{ deepStrictEqual(a: unknown, b: unknown, why?: string): void }} */ assert) => {
  const W = require('../command-walk')(H), { M } = H;
  for (const part of ['clip-analysis', 'third-copy-dsp', 'advance-notice-dsp', 'sheets-work']) require('../../ui/' + part + '.js');
  /** @type {{ printTake: () => Promise<unknown>, sheets: { save(name: string, sound: object): Promise<unknown> } }} */ const A = Reflect.get(globalThis, 'S88App');
  /** @type {Commands} */ const C = Reflect.get(globalThis, 'S88C');
  /** @type {{ say(s: string): void }} */ const Host = Reflect.get(globalThis, 'S88Host');
  /** @type {{ history: unknown[], undo(): boolean }} */ const Doc = Reflect.get(globalThis, 'S88Doc');
  /** @type {{ equal(a: unknown, b: unknown): boolean }} */ const O = Reflect.get(globalThis, 'S88Ops');
  // (these open, save or play something else, or are typed at the console)
  const AWAY = /^(song\.(load|export|exportStop|init|put)|transport\.|disk\.|jam\.|feedback\.|file\.|spl\.|sdk\.|console\.|pointer\.|edit\.(undo|redo)|dj\.|play\.)/;
  const only = process.env.SWEEP ? process.env.SWEEP.split(',') : null;
  const dice = (/** @type {number} */ seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const words = (/** @type {unknown} */ e) => String(e instanceof Error ? e.message : e).split('\n')[0]?.slice(0, 160) || '';

  /** what is wrong with the commands from one song @param {string} name */
  const sweep = async name => {
    /** @type {string[]} */ const wrong = [];
    const song = W.SONGS[name]?.(); let asked = 0;
    // (a print plays the whole song through: a quarter of a second of a tone stands in for it)
    const print = A.printTake, tone = Float32Array.from({ length: 3000 }, (_, i) => 0.1 * Math.sin(i * 0.03));
    A.printTake = async () => A.sheets.save('print', { left: tone, right: tone.slice(), rate: 48000, bpm: 120 });
    // (how a sheet sounds is its own test's: here it comes back as it went)
    const sheets = Reflect.get(globalThis, 'S88SheetsWork'); if (!only) Reflect.set(globalThis, 'S88SheetsWork', (/** @type {any} */ job) => sheets({ ...job, tool: 'look' }));
    W.start(song);
    for (const c of C.all()) {
      if (!only && !!c.outside !== (name === 'wired')) continue; // (what reaches outside does the same from any song: once. The rest is done on this song by 'rules: every command keeps them')
      if (AWAY.test(c.id) || (only && !only.includes(c.id.split('.')[0] || ''))) continue;
      /** @type {object[]} */ const tries = (c.examples || []).map(e => e.args || {});
      for (const seed of [977, 1954]) { const a = c.gen?.(C.ctx(), dice(seed)); if (a) tries.push(a); }
      if (Object.values(c.args || {}).every(t => t.endsWith('?'))) tries.push({});
      for (const a of tries) {
        asked++;
        const say = (/** @type {string} */ what) => { const line = c.id + ' ' + what; if (!wrong.some(w => w.startsWith(line))) wrong.push(line + '  ' + JSON.stringify(a).slice(0, 120)); };
        if (!C.when(c.id, a)) { if (!C.whyNot(c.id, a) && !C.needsOf(c.id).some(n => !/a test of its own/.test(n))) say('cannot, and does not say why'); continue; }
        if (c.screen || c.scope === 'ui') continue;
        const t0 = Date.now(), steps = Doc.history.length, before = M.song, errors = H.errors.length, was = Host.say; let said = 0; /** @type {unknown} */ let did;
        Host.say = s => { said++; was(s); };
        try {
          did = C.exec(c.id, JSON.parse(JSON.stringify(a)), { confirmed: true });
          if (did instanceof Promise) { let done = false; did.then(x => { did = x; }, e => { if (process.env.SLOW && e instanceof Error) process.stderr.write('stack ' + e.stack + '\n'); if (!(c.outside && e instanceof Error && e.constructor === Error && e.message.split(' ').length > 2)) say('throws: ' + words(e)); else said++; }).finally(() => { done = true; }); await H.until(() => done, 2000); }
        } catch (e) { say('throws: ' + words(e)); }
        Host.say = was;
        const fell = H.errors.slice(errors).map(words).find(e => !/Warning:/.test(e));
        if (fell) say('fails: ' + fell); else if (did === false && !said) say('says it can, then does not, in silence');
        if (process.env.SLOW && Date.now() - t0 > 400) process.stderr.write(`slow ${c.id} ${Date.now() - t0}\n`);
        if (M.transport?.playing) M.stop();
        // (undone, which is quick, and the song opened again only where a step cannot be taken back)
        while (Doc.history.length > steps && Doc.undo()) { /* each step */ }
        if (M.song !== before && !O.equal(M.song, before)) W.start(song);
      }
    }
    A.printTake = print; Reflect.set(globalThis, 'S88SheetsWork', sheets);
    return { wrong, asked };
  };
  /** @type {{ [name: string]: () => Promise<void> }} */ const T = {};
  for (const name of ['empty', 'wired', 'kit', 'audio', 'racks'])
    T['sweep: ' + name + ', each command runs, or says why it cannot'] = async () => {
      const { wrong, asked } = await sweep(name);
      assert.deepStrictEqual(wrong, [], wrong.length + ' of ' + asked + ':\n' + wrong.join('\n'));
    };
  return T;
};
