// STELLATE 88 core: SPL's tests on the machine (docs/SPL-TESTS.md). The language and its judge are
// ui/os/core/spl-test.js; this gives a test a song, an engine and the machine's own scripts and presets to
// look at, and puts the song you had back when they are done. spl.test runs them by name; the console, the
// Studio's prompt and tools/spl-test.mjs all come through here, so a test is the same test wherever it is
// run.
(function () {
  'use strict';
  const T = window.S88SplTest,
    P = window.S88Spl;
  const A = window.S88App,
    C = window.S88C,
    Doc = window.S88Doc,
    M = window.S88,
    L = window.S88L;
  const State = window.S88State,
    U = State.U;
  const RATE = 48000,
    BLOCK = 128;
  const { native, stop } = T;

  // ---------------------------------------------------------------- the song a case starts from
  /** the song is an empty one no command has touched; ready: this case has been given its own */
  let blank = false,
    ready = false;
  /** what a test says is on the screen, over what is there @type {Record<string, any>} */
  let shown = {};
  const empty = () => {
    if (ready) return;
    ready = true;
    if (blank) return;
    C.exec('song.init', {}, { confirmed: true });
    Doc.clearHistory();
    // (and what is chosen, the composer's seed among it, as when the machine is turned on)
    const transport = U.transport;
    State.reset();
    U.transport = transport;
    blank = true;
  };
  const base = A.splHost;
  // (a test that never asks for the song never pays for one: most tests of a library)
  /** @type {SplHost} */
  const host = {
    ...base,
    song: () => {
      empty();
      return M.song;
    },
    here: () => {
      empty();
      return { ...(base.here ? base.here() : {}), ...shown };
    },
    check: (id, args) => {
      empty();
      return base.check(id, args);
    },
    whyNot: (id, args) => base.whyNot(id, args),
    exec: (id, args) => {
      empty();
      blank = false;
      // (what a command names is looked at by the test that runs it)
      if (id === 'preset.load') env.touch?.('preset:' + args.for + '/' + args.name);
      if (id === 'band.newSong') env.touch?.('genre:' + args.genre);
      return base.exec(id, args);
    },
    past: {
      mark: () => Doc.history.length,
      back: to => {
        while (Doc.history.length > to && Doc.undo() != null);
      },
      forward: n => {
        for (let i = 0; i < n; ++i) Doc.redo();
      },
    },
  };

  // ---------------------------------------------------------------- hearing
  /**
   * the engine a test listens with: one, kept, since starting one costs more than most tests
   * @type {Promise<any> | null}
   */
  let engine = null;
  const listen = () => {
    const make = M.offline || window.S88Web?.offline;
    if (!make) throw new Error(S88L10n.t('ui-spl-test-this-machine-has-no-engine-to-error'));
    return (
      engine ||
      (engine = Promise.resolve(make(RATE)).then(
        e => {
          settle(e);
          return e;
        },
        x => {
          engine = null;
          throw x;
        },
      ))
    );
  };
  /**
   * a second let go by, so that the tempo has stopped gliding, and then what is left of the sound before, a
   * long hall's
   * tail, until a quarter of a second is silent (or 20 seconds: a drone that never ends) @param {any} e */
  const settle = e => {
    const second = Math.ceil(RATE / BLOCK),
      blocks = second * 20;
    for (let i = 0, still = 0; i < blocks && (i < second || still < second / 4); ++i) {
      const [l, r] = e.process(BLOCK);
      still = l.some(heard) || r.some(heard) ? 0 : still + 1;
    }
  };
  const heard = (/** @type {number} */ x) => Math.abs(x) > 1e-4;
  /**
   * the song with only these notes on the part in front
   * @param {any} song @param {any[]} notes @param {number} t @param {number} steps
   */
  const only = (song, notes, t, steps) => {
    const k = A.patternIndex(t);
    song.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ i) => {
      for (const p of tr.patterns || []) p.notes = [];
      if (i === t && tr.patterns[k]) Object.assign(tr.patterns[k], { len: Math.max(16, steps), notes });
    });
  };
  const PITCHES = /** @type {Record<string, number>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
  /** @param {number} line @param {any} x */
  const pitch = (line, x) => {
    if (typeof x === 'number') return x;
    const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(String(x));
    if (!m) return stop(line, S88L10n.t('ui-spl-test-no-pitch-value-error', { value: String(P.show(x)) }));
    return (
      PITCHES[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (Number(m[3]) + 1)
    );
  };
  /** the song played off line, BARS bars and TAIL seconds more, and what came out measured
   * @param {number} line @param {any} bars @param {any} notes @param {any} tail */
  async function sound(line, bars, notes, tail) {
    empty();
    const n = bars == null ? 1 : bars,
      more = tail == null ? 1 : tail;
    if (!(n > 0 && n <= 64)) return stop(line, S88L10n.t('ui-spl-test-sound-wants-1-to-64-bars-error'));
    if (!(more >= 0 && more <= 30)) return stop(line, S88L10n.t('ui-spl-test-sound-wants-a-tail-of-0-error'));
    const e = await listen(),
      { song, media } = await L.songWithMedia(M.songForEngine());
    for (const m of media) for (const [meta, pcm] of M.mediaPuts(m)) e.call('audioPut', m.id, meta, pcm);
    if (notes) {
      const rows = notes.map((/** @type {any} */ x) =>
        Array.isArray(x)
          ? { s: x[0], n: pitch(line, x[1]), l: x[2] ?? 4, v: x[3] ?? 100, p: 100, c: 0, r: 1, o: 0 }
          : x,
      );
      only(song, rows, U.track, n * 16);
    }
    e.call('stop');
    if (e.call('setSong', JSON.stringify(song)) !== true)
      return stop(line, S88L10n.t('ui-spl-test-the-engine-would-not-take-the-error'));
    settle(e);
    const laid = !notes && (song.sections || []).length > 0;
    e.call('transport', { mode: laid ? 'SONG' : 'PATTERN', rec: false, metro: false });
    e.call('locate', 0);
    e.call('play');
    const played = Math.round(((n * 240) / (song.bpm || 120)) * RATE),
      all = played + Math.round(more * RATE);
    const left = new Float32Array(all),
      right = new Float32Array(all);
    for (let at = 0, on = true; at < all; at += BLOCK) {
      if (on && at >= played) {
        e.call('stop');
        on = false;
      }
      const [l, r] = e.process(BLOCK),
        m = Math.min(BLOCK, all - at);
      left.set(l.subarray(0, m), at);
      right.set(r.subarray(0, m), at);
    }
    e.call('stop');
    return T.measure(left, right, RATE);
  }

  // ---------------------------------------------------------------- the machine's own scripts and presets
  const SCRIPTS = () => /** @type {Record<string, string[]>} */ (A.splFiles);
  /** the kinds of script whose index is a file @param {string} kind @returns {Promise<string[] | null>} */
  const listed = async kind => {
    if (kind === 'genres') return JSON.parse(String(await L.fetchText('spl/genres/index.json'))).genres;
    if (kind === 'scores')
      return JSON.parse(String(await L.fetchText('spl/scores/index.json'))).map(
        (/** @type {any} */ x) => x.id,
      );
    return SCRIPTS()[kind] || null;
  };
  /** the text of a script by its place, effects/wah @param {number} line @param {any} name */
  const text = async (line, name) => {
    const path = /** @type {Record<string, string>} */ (A.splPaths)[name] || name;
    const got = await L.fetchText('spl/' + path + '.spl');
    if (typeof got !== 'string') return stop(line, S88L10n.t('ui-spl-test-no-script-name-error', { name: String(name) }));
    env.touch?.('script:' + name);
    return got;
  };
  /**
   * the libraries a script uses, and those they use: an effect's reader wants them at once
   * @param {string} src
   */
  const libraries = async src => {
    /** @type {Map<string, string>} */ const got = new Map();
    const more = async (/** @type {string} */ s) => {
      for (const [, n] of s.matchAll(/^\s*use\s+"([^"]+)"/gm)) {
        if (got.has(n)) continue;
        const t = base.lib ? await base.lib(n) : null;
        if (t == null) continue;
        got.set(n, t);
        await more(t);
      }
    };
    await more(src);
    return got;
  };
  /**
   * a library's functions in an effect are compiled into it, never called: what its body names, and what
   * those name
   * @param {string} src @param {Record<string, any>} defs */
  const touchDefs = (src, defs) => {
    const seen = new Set(),
      visit = (/** @type {string} */ f, /** @type {Record<string, any>} */ from) => {
        const d = Object.hasOwn(from, f) || f in from ? from[f] : null;
        if (!d || seen.has(d)) return;
        seen.add(d);
        if (d.lib) env.touch?.(d.lib + '::' + f);
        JSON.stringify(d.body, (k, v) => {
          if (v && v.k === 'call') visit(v.f, d.env || from);
          return v;
        });
      };
    for (const f of new Set(src.match(/[A-Za-z_]\w*/g))) visit(f, defs);
  };
  /** an effect block's program @param {string} src */
  const effectOf = async src => {
    const libs = await libraries(src),
      made = window.S88Effect.from(src, false, { lib: n => libs.get(n) ?? null });
    if (made) touchDefs(src, made.tree.defs);
    // (a library's DSP blocks are copied in where they are named, and leave no function behind)
    if (made)
      for (const [lib, body] of libs) {
        for (const f of Object.keys(P.parse(body).dsps || {}))
          if (new RegExp('\\b' + f + '\\s*\\(').test(src)) env.touch?.(lib + '::' + f);
      }
    return made?.prog;
  };
  /**
   * the program of an effect patched from blocks: its script puts it together in DESIGN
   * @param {number} line @param {string} name
   */
  const patchedOf = async (line, name) => {
    await natives.run_script.run(null, line, name);
    return A.designProg(M.song);
  };
  /** the preset names a picker offers here @param {any} kind */
  const names = kind => {
    empty();
    return A.presetPicker({ for: kind }).items.map((/** @type {any} */ p) => p.name);
  };

  const natives = {
    // what the song sounds like: sound(4), or a few notes on the part in front: sound(1, [[0, "C4", 8]])
    sound: native('bars= notes= tail=', sound, true),
    // the machine's scripts of a kind ("effects", "racks", "genres"), one's text, and one run on this test's
    // song
    scripts: native(
      'kind',
      async (line, kind) => (await listed(String(kind))) || stop(line, S88L10n.t('ui-spl-test-no-kind-of-script-kind-error', { kind: String(kind) })),
      true,
    ),
    script: native('name', text, true),
    run_script: native(
      'name',
      async (line, name) => {
        // (a name, or a script's own text, as song_script() gives it)
        const src = /\n/.test(String(name)) ? String(name) : await text(line, name);
        empty();
        blank = false;
        const sess = {
          vars: new Map(),
          defs: Object.create(null),
          loaded: new Set(),
          rng: 88,
          strict: true,
        };
        // (nobody undoes it, and keeping what each of a rack's thousand commands changed takes half the
        // time)
        const exec = (/** @type {string} */ id, /** @type {any} */ args) =>
          base.exec(id, args, { history: false });
        const r = await P.run(
          src,
          { ...base, exec, here: host.here, file: String(name), touch: f => env.touch?.(f) },
          sess,
        );
        if (!r.ok) return stop(line, S88L10n.t('ui-spl-test-name-line-line-error-error', { name: String(name), line: String(r.line), error: String(r.error) }));
        return { commands: r.cmds, said: r.out, made: Object.fromEntries(sess.vars) };
      },
      true,
    ),
    presets: native('kind', (_line, kind) => names(kind)),
    // the effect a script holds (its name, or its text), heard on four plucked notes (the test sound of
    // DESIGN), all its knobs where they start
    effect_sound: native(
      'name knobs=',
      async (line, name, knobs) => {
        const src = /\n/.test(String(name)) ? String(name) : await text(line, name);
        const prog = /^\s*effect\s/m.test(src) ? await effectOf(src) : await patchedOf(line, String(name));
        if (!prog) return stop(line, S88L10n.t('ui-spl-test-no-effect-in-name-error', { name: String(name) }));
        const x = window.S88Micro.testSound(RATE);
        const at = Array.from(
          { length: 16 },
          (_, k) => knobs?.[k] ?? /** @type {any} */ (prog).defaults?.[k] ?? 50,
        );
        const r = window.S88Micro.machine(prog, RATE).run(x, x, at, 120, 0, 0);
        return T.measure(r.L, r.R, RATE);
      },
      true,
    ),
    // a script laid out as the formatter would, and the open song as the script that makes it again
    tidied: native('text', (_line, s) => window.S88SplFmt.format(String(s))),
    // what a script says, however it is laid out: two texts with one meaning are one program
    meaning: native('text', (line, s) => {
      const p = P.parse(String(s));
      if (!p.ok) return stop(line, S88L10n.t('ui-spl-test-line-line-error-error-2', { line: String(p.line), error: String(p.error) }));
      // (a block keeps the text it was made from too, laid out as it was)
      const laid = new Set(['line', 'from', 'end', 'spl', 'src']);
      return JSON.stringify([p.prog, p.defs, p.dsps], (k, v) => (laid.has(k) ? undefined : v));
    }),
    song_script: native('', () => {
      empty();
      return window.S88SongSpl.write(M.song);
    }),
    // what HERE holds for the rest of the test: the values of a panel's controls, the notes it was given
    here_is: native('fields', (line, fields) => {
      if (!fields || typeof fields !== 'object' || Array.isArray(fields))
        return stop(line, S88L10n.t('ui-spl-test-here-is-wants-a-map-error'));
      shown = { ...shown, ...fields };
      return null;
    }),
    // the genre in the making (what GENRE DESIGN's commands write), and one of the catalogue as its lessons
    // read it
    genre_draft: native('', () => JSON.parse(JSON.stringify(U.design.g || null))),
    genre_record: native(
      'name',
      (line, name) => A.genreForRoom(String(name)) || stop(line, S88L10n.t('ui-spl-test-no-genre-name-error', { name: String(name) })),
    ),
    // what a studio's script declares: its surface, its controls, its lesson
    room: native(
      'name genre= form=',
      async (line, name, genre, form) => {
        const src = await text(line, 'studios/' + name);
        try {
          return await A.readRoom(src, genre || undefined, form || undefined, f => env.touch?.(f));
        } catch (e) {
          const x = /** @type {any} */ (e);
          return stop(line, S88L10n.t('ui-spl-test-name-line-line-message-error', { name: String(name), line: String(x.line), message: String(x.message) }));
        }
      },
      true,
    ),
    // a library's functions and what each takes, for what holds for all of them: call_with(f.name, values)
    // runs one
    functions: native(
      'library',
      async (line, name) => {
        const t = base.lib ? await base.lib(String(name)) : null,
          p = t == null ? null : P.parse(t);
        if (!p?.ok) return stop(line, S88L10n.t('ui-spl-test-no-library-name-error', { name: String(name) }));
        return Object.entries(p.defs || {})
          .filter(([f, d]) => (p.hasExport ? d.exported : !f.startsWith('_')))
          .map(([f, d]) => ({ name: f, takes: d.ps }));
      },
      true,
    ),
    // a script read, not run: none where it reads, or what is wrong with it
    reads: native('text', (_line, s) => {
      const p = P.parse(String(s), base.inspect);
      return p.ok ? null : 'line ' + p.line + ': ' + p.error;
    }),
  };

  // ---------------------------------------------------------------- the environment, and the song put back
  // after
  /** @type {{ song: any, history: any[], future: any[], state: () => void } | null} */
  let kept = null;
  /** @type {SplTestEnv} */
  const env = {
    host,
    natives,
    now: () => (window.performance || Date).now(),
    begin() {
      ready = false;
      shown = {};
    },
    end() {
      const k = kept;
      kept = null;
      blank = ready = false;
      Doc.end();
      if (!k) return;
      Doc.load(k.song, { keepHistory: true });
      Doc.history.splice(0, Doc.history.length, ...k.history);
      Doc.future.splice(0, Doc.future.length, ...k.future);
      k.state();
    },
  };
  /** the environment, the song you had set by first: env.end() brings it back */
  A.splTestEnv = () => {
    if (!kept) {
      Doc.lookDone();
      Doc.sync();
      kept = {
        song: JSON.parse(JSON.stringify(M.song)),
        history: Doc.history.slice(),
        future: Doc.future.slice(),
        state: State.keep(),
      };
      Doc.begin();
      blank = false;
    }
    return env;
  };
  T.use(async () => A.splTestEnv());

  // ---------------------------------------------------------------- the machine's own tests, by name
  /**
   * the test files that hold a name: a file's, or a test's own
   * @type {Promise<Record<string, string[]>> | null}
   */
  let index = null;
  const files = () =>
    index || (index = L.fetchText('spl/tests.json').then(s => JSON.parse(String(s || '{}'))));
  /**
   * Run the tests a name finds: a library ("theory"), a test file ("tests/effects"), or words of a test's
   * own name.
   * Resolves to what each came to. say: told each as it ends.
   * @param {string} name @param {(line: string) => void} [say] @returns {Promise<SplTestResult[]>}
   */
  A.splTest = async (name, say) => {
    const all = await files(),
      want = String(name || '')
        .toLowerCase()
        .replace(/\.test$/, '');
    const file = Object.keys(all).filter(f => {
      const plain = f.replace(/\.test$/, '');
      return !want || plain === want || plain.endsWith('/' + want);
    });
    const found = file.length
      ? file
      : Object.keys(all).filter(f =>
          all[f].some((/** @type {string} */ t) => t.toLowerCase().includes(want)),
        );
    /** @type {SplTestResult[]} */ const out = [];
    const here = A.splTestEnv();
    try {
      for (const f of found) {
        const path = 'spl/' + f + '.spl',
          src = String(await L.fetchText(path)),
          read = T.read(src);
        if (read.error) throw new Error(S88L10n.t('ui-spl-test-path-line-line-error-error', { path: String(path), line: String(read.error.line), error: String(read.error.error) }));
        for (const t of read.tests) {
          if (!file.length && !t.name.toLowerCase().includes(want)) continue;
          const r = await T.run(read, t, here, { file: 'ui/' + path });
          out.push(r);
          for (const l of T.say(r, 'ui/' + path)) say?.(l);
        }
      }
    } finally {
      env.end?.();
    }
    return out;
  };
  /**
   * TEST and what comes after it, asked for in a console: the tests typed there that have these words in their names,
   * or else the machine's own. Resolves to what to say last, and whether all is well.
   * @param {{ test(words: string): Promise<{ count: number, bad: number, out: string[] }> }} session
   * @param {string} words @param {(line: string) => void} say
   */
  A.splTestAsk = async (session, words, say) => {
    const want = words.trim().replace(/^"(.*)"$/, '$1'), mine = await session.test(want);
    for (const l of mine.out) say(l);
    if (!mine.count && !want) return { ok: true, said: S88L10n.t('ui-spl-test-no-tests-yet-write-one-test-said') };
    const theirs = mine.count ? [] : await A.splTest(want, say);
    const count = mine.count || theirs.length, bad = mine.bad || theirs.filter(r => !r.ok).length;
    if (!count) return { ok: false, said: S88L10n.t('ui-spl-test-no-test-is-called-want-said', { want: String(want) }) };
    return { ok: !bad, said: bad ? S88L10n.t('ui-spl-test-bad-of-count-failed-said', { bad: String(bad), count: String(count) }) : count === 1 ? S88L10n.t('ui-spl-test-it-passed-said') : S88L10n.t('ui-spl-test-all-count-passed-said', { count: String(count) }) };
  };
  /**
   * the tests in a script's own text
   * @param {string} src @param {string} [file] @returns {Promise<SplTestResult[]>}
   */
  A.splTestText = async (src, file) => {
    const read = T.read(src),
      here = A.splTestEnv(),
      out = /** @type {SplTestResult[]} */ ([]);
    try {
      if (read.error) throw new Error(S88L10n.t('ui-spl-test-line-line-error-error', { line: String(read.error.line), error: String(read.error.error) }));
      for (const t of read.tests) out.push(await T.run(read, t, here, { file }));
    } finally {
      env.end?.();
    }
    return out;
  };
  /** the same, as what to print: each test's lines, how many there are and how many failed @param {string} src */
  A.splTestLines = async src => {
    const done = await A.splTestText(src), bad = done.filter(r => !r.ok).length;
    return { ok: !bad, count: done.length, bad, out: done.flatMap(r => T.say(r)) };
  };
  /**
   * a script that has run, and now the tests in it, on what it made
   * @param {string} src @param {SplHost} on @param {SplSession} sess @param {SplResult} r
   */
  A.splTyped = async (src, on, sess, r) => (P.parse(src).tests?.length ? T.typed(src, on, sess, r) : r);
  const Host = window.S88Host;
  C.defs('global', [
    {
      id: 'spl.test',
      args: { name: 'str?' },
      copyKeys: 'lw',
      icon: 'check',
      when: (_c, a) => !!a.name || /^\s*test\s+"/m.test(U.spl.src || ''),

      tip: (_c, a) =>
        a.name
          ? S88L10n.t('command-spl-test-tip', { name: String(a.name) })
          : S88L10n.t('command-spl-test-tip-2'),
      gen: () => null,
      run: async (_c, a) => {
        const lines = /** @type {string[]} */ ([]);
        const done = a.name
          ? await A.splTest(String(a.name), l => lines.push(l))
          : await A.splTestText(U.spl.src);
        if (!a.name) for (const r of done) lines.push(...T.say(r));
        const bad = done.filter(r => !r.ok);
        U.spl.out = lines.slice(-200);
        U.spl.err = bad.length && !a.name ? bad[0].name : '';
        Host.say(
          !done.length
            ? S88L10n.t('ui-spl-test-no-test-is-called-name-notice', { name: String(a.name) })
            : bad.length
              ? S88L10n.t('ui-spl-test-length-of-length2-tests-failed-notice', { length: String(bad.length), length2: String(done.length) })
              : done.length === 1
                ? S88L10n.t('ui-spl-test-the-test-passed-notice')
                : S88L10n.t('ui-spl-test-all-length-tests-passed-notice', { length: String(done.length) }),
        );
        return null;
      },
    },
  ]);
})();
