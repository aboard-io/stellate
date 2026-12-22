// The command graph, walked: a model-based fuzz of the screen against the real bridge and the fake plugin backend
// (after Tiny Little Office's walks and Stellate's panel fuzzer). The model: from a state (the page, the transport's
// state) a person can run the commands in force there (the page's and the everywhere ones whose `when` holds), with
// arguments the command's own gen() draws. The walk prefers a command never reached, then an edge (state, command)
// never taken, else any. After every step it checks the invariants:
//   nothing threw; the kernel refused no op; the song passes the schema; nothing changed the song in place (outside
//   ops); the engine was sent the song and could read it; undo then redo is the identity; the layout lint holds (no
//   text overflows, every clickable thing names a command, every control has a tooltip); the state store keeps its
//   shape.
// A failure is shrunk (chunks of the steps taken away while it still fails) to a replay: a list of commands with their
// arguments. Every registered command must be reached (tests/ui/commands-covered.json); the graph of states and the
// commands that move between them is tests/ui/commands.dot. A fixed seed by default; FUZZ=2000 for a long walk,
// SEED=n for another. FIRST=file writes the step each command was first reached at (HI-RES): one reached late on some
// seed, or not at all, is reached by luck, and wants a way in (its `needs`).
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const { M, K, V, U } = H;
  const O = window.S88Ops, S = window.S88Schema, Doc = window.S88Doc, C = window.S88C, St = window.S88State, X = window.S88Transport;
  const T = {};
  // QUICK=1 (a merge's check): shorter walks, the invariants still after every step, but not every command need be
  // reached and the coverage files are left as they are. The full walk (the default) is the one before a push.
  const QUICK = !!+(process.env.QUICK || 0);
  const STEPS = +(process.env.FUZZ || (QUICK ? 400 : 2000)), SEED = +(process.env.SEED || 1988), EXPLORE = +(process.env.FUZZ_LO || (QUICK ? 600 : 2500)), PLATEAU = +(process.env.PLATEAU_LO || (QUICK ? 150 : 300));
  const write = (f, text) => { if (!QUICK) fs.writeFileSync(f, text); };
  // every command declares what it takes (args); what its own gen draws, and what its keys give it, keeps to that
  T['commands: what each gen draws and each key gives keeps to the command\'s declared arguments'] = async () => {
    let x = 7; const r = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648;
    const bad = new Set(), ctx = C.ctx();
    for (const c of C.all()) {
      for (let i = 0; i < 40 && c.gen; ++i) { let a; try { a = c.gen(ctx, r); } catch (e) { a = null; } if (a) for (const e of C.checkArgs(c.id, a)) bad.add('gen ' + e); }
      if (c.keyArgs) for (const k of c.keys || []) { let a; try { a = c.keyArgs(ctx, k, { key: k }); } catch (e) { a = null; } if (a) for (const e of C.checkArgs(c.id, a)) bad.add('key ' + k + ' ' + e); }
    }
    assert.deepStrictEqual([...bad], [], 'declare these in the command\'s args');
    assert.deepStrictEqual(C.argErrors, [], 'commands run with arguments they do not declare');
  };
  const allReached = (never, msg) => { if (QUICK) { if (never.length) console.log(`     (QUICK: ${never.length} not reached, not checked)`); } else assert.deepStrictEqual(never, [], msg); };
  const prng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  // two walks: HI-RES (the pages) and LO-RES (spec 13.6: its own commands, scope 'lores', and the everywhere ones; the
  // HI-RES pages' are not in force there). The mode stays put in a walk (view.lores is the LO-RES walk's to cover)
  let LORES = false;
  const isLo = c => c.scope === 'lores' || !!c.lores;
  const node = () => (LORES ? 'LO ' + U.lo.tab + (U.lo.sheet ? ' sheet' : '') : U.page) + ' / ' + V.chart().state;
  // (in LO-RES, the commands of the HI-RES page a LO-RES page stands for are in force too: PLAY and SCENES are
  // ARRANGE's, NOTES and MIX theirs; their buttons run them)
  const loHi = () => { const t = V.lo.TABS.find(x => x.key === U.lo.tab); return t && t.hi && !U.lo.sheet ? t.hi : null; };
  const BROWSER = [{ id: 'go.zones', args: {} }, { id: 'midi.web', args: {} }, { id: 'midi.tab', args: { v: 1 } }, { id: 'midi.port', args: { p: 0, value: 0 } }, { id: 'midi.tab', args: { v: 2 } }, { id: 'midi.clockIn', args: { value: 0 } }, { id: 'midi.tab', args: { v: 0 } }]; // (a browser's own: the walks' last steps, as a browser)
  const inForce = c => LORES ? (c.scope === 'lores' || c.scope === loHi() || ((c.scope === 'global' || c.scope === 'ui') && !c.lores)) : !isLo(c) && (c.scope === 'global' || c.scope === 'ui' || c.scope === U.page);
  const settle = async () => { for (let k = 0; k < 4; ++k) await H.tick(1); H.frames(1); };
  // (on the virtual clock: a promise that waits on the screen's timers gets them; the wall clock only guards a hang)
  // (a song with a cube saves 512 KB through a compression stream, which works on another thread while this one
  // turns: a fraction of a real second, but how many turns is the machine's to say (under 6,000 on the Mac this was
  // written on, 24,000 on a Linux one, where ten times the virtual wait ran out first). So no bound on the virtual
  // clock here, only the wall clock's)
  const withTimeout = async (p, ms) => { let done = false, v; p.then(x => { done = true; v = x; }); return (await H.until(() => done, Infinity, 4 * ms)) ? v : 'timeout'; };

  // the invariants after a step: a list of what broke
  async function check(step, edited = true) { // (edited false: the gesture made no undo step, so undo then redo has nothing new to try)
    const bad = [];
    if (H.errors.length) bad.push('an error: ' + H.errors.slice(0, 2).join(' | '));
    if (V.errors.length) bad.push('a page threw: ' + V.errors.slice(0, 1).join(' | ').slice(0, 300));
    if (Doc.errors.length) bad.push('the kernel refused an op: ' + Doc.errors.slice(0, 2).join(' | '));
    const v = S.validate(M.song); if (v.length) bad.push('the song is not valid: ' + v.slice(0, 4).join('; '));
    if (!Doc.shadowEquals()) bad.push('the song changed in place, outside ops: ' + O.diff(Doc._shadow ? Doc._shadow() : {}, M.song).slice(0, 3).map(O.describe).join('; '));
    if (M.flush) M.flush(); await H.tick(1); if (M.flush) M.flush(); // (again: an async open, a fetch, may land during the tick)
    const sent = H.calls.filter(c => c[0] === 'setSong' || c[0] === 'replaceSong').pop();
    if (sent) { try { const s = JSON.parse(sent[1]); if (!s.tracks || s.tracks.length !== M.song.tracks.length) bad.push('the engine has another song'); } catch (e) { bad.push('the engine could not read the song: ' + e.message); } }
    if (edited && Doc.canUndo()) { const j = JSON.stringify(M.song); V.undo(); V.redo(); if (JSON.stringify(M.song) !== j) bad.push('undo then redo is not the identity (' + step + ')'); }
    H.frames(1);
    if (K.lint.size) bad.push('text overflows: ' + [...K.lint.values()].slice(0, 3).map(l => l.id + ' "' + l.text + '"').join(', '));
    if (K.cmdless.size) bad.push('clickable without a command: ' + [...K.cmdless].slice(0, 4).join(', '));
    if (K.tipless.size) bad.push('without a tooltip: ' + [...K.tipless].slice(0, 4).join(', '));
    if (K.rowLint.size) { bad.push('a list row crosses its well: ' + [...K.rowLint.values()].slice(0, 2).map(l => l.id + ' ' + JSON.stringify(l.rect) + ' in ' + JSON.stringify(l.well)).join(', ')); K.rowLint.clear(); }
    K.bounds.clear(); if (K.boundsCheck().size) bad.push('off the screen or past its panel: ' + [...K.bounds].slice(0, 3).join(', ') + ' (on ' + U.page + ')');
    K.overlaps.clear(); if (K.overlapCheck().size) bad.push('controls overlap: ' + [...K.overlaps].slice(0, 4).join(', ') + ' (on ' + U.page + ')');
    const st = St.check(); if (st.length) bad.push('the state store drifted: ' + st.slice(0, 3).join(', '));
    return bad;
  }
  // KEEP=1: a fault of the drawing (or a transport started) is written down and the walk goes on, so one walk lists them
  // all; the list fails it at the end. A thrown error, a song that is wrong or an undo that is not still stops it
  const KEEP = !!process.env.KEEP, kept = new Map(), SOFT = /^(text overflows|clickable without|without a tooltip|a list row crosses|off the screen|controls overlap|the transport left)/;
  function keep(why, said) {
    if (!KEEP || !why.every(w => SOFT.test(w) || /^after /.test(w))) return false;
    for (const w of why) if (SOFT.test(w)) for (const one of w.replace(/^([^:]+): /, '$1\u0000').split('\u0000').slice(1).join('').split(/, (?=[a-z][\w.]*[ .×])/)) { const k = w.split(':')[0] + ': ' + one.replace(/\d+(\.\d+)?/g, '#').slice(0, 80); if (!kept.has(k)) kept.set(k, w.split(':')[0] + ': ' + one.slice(0, 160) + '   [' + said + ']'); }
    for (const l of [K.lint, K.cmdless, K.tipless, K.rowLint, K.bounds, K.overlaps]) l.clear();
    if (V.playing()) M.stop();
    return true;
  }
  const keptList = () => { const l = [...kept.values()].sort(); kept.clear(); return l; };
  // back to the start: the song, the store, the transport
  let start = null;
  const BOOT = O.clone(M.song); // (the song as the screen booted: the LO-RES walk starts from it, whatever ran before)
  async function reset() {
    K.menu = null; K.dialog = null; K.edit = null; K.drag = null;
    if (V.playing()) { M.stop(); await H.tick(2); }
    St.reset(); U.transport = X.initial(); Doc.load(O.clone(start)); Doc.errors.length = 0; V.errors.length = 0; H.errors.length = 0; K.lint.clear(); K.cmdless.clear(); K.tipless.clear();
    V.go('notes'); U.lo.on = LORES ? 1 : 0; await settle();
  }
  // the commands that may start the transport: a person pressing PLAY, LOOP SCENE, the space bar or RECORD (and RESAMPLE,
  // which plays the song to record it). Nothing else (a rename, a scene launched while stopped, a page, a preset, a
  // build made to look at) may: Paul's "out of nowhere the river song just starts playing". A click on a section or on
  // the ruler is the PLAY he asked for there: "Clicking a bar above the patterns should move to the beginning of that
  // section and start playing". COMPOSE's NEW SONG, ANOTHER, MIX IN and a double-click on a genre play what they make
  // (Paul: to hear it at once, docs/STELLATE88.md 34); VID's SIGN ON puts the cable channel on the air (43.12); GENRE DESIGN's
  // HEAR IT and MAKE THE SONG are COMPOSE's NEW SONG in the genre being designed (49) COURSES' HEAR plays the example or the line through the transport (spec 54)
  const STARTS = new Set(['jam.syncPlay', 'course.hear', 'vid.cable', 'vid.blocksAir', 'vid.cuePlay', 'transport.toggle', 'transport.play', 'transport.loop', 'transport.rec', 'sample.resample', 'section.launch', 'arrange.locate', 'band.newSong', 'band.hand', 'band.another', 'band.mixIn', 'band.play', 'design.genre.hear', 'design.genre.make', 'design.genre.reseed']);
  { const has = STARTS.has.bind(STARTS); STARTS.has = id => /^room\.|^go\.studios$/.test(id) || has(id); } // (a studio's music goes round while it is open: keepPlaying, rooms.js)
  async function run(step) {
    const c = C.get(step.id); if (!c || !inForce(c) || !C.when(step.id, step.args)) return 'skip';
    const stopped = V.chart().state === 'STOPPED' && !V.playing(), n0 = H.calls.length;
    const r0 = await run1(step);
    if (r0 !== 'ok' || !stopped || STARTS.has(step.id)) return r0;
    const sent = H.calls.slice(n0).map(x => x[0]);
    if (sent.includes('play') || V.playing() || V.chart().state !== 'STOPPED') return 'the transport left STOPPED without a PLAY, LOOP, TOGGLE or REC: ' + step.id + ' (' + V.chart().state + ', sent ' + sent.filter(x => /play|scene|locate|resample/i.test(x)).join(' ') + ')';
    return r0;
  }
  async function run1(step) {
    let r; try { r = C.exec(step.id, O.clone(step.args), { confirmed: true }); } catch (e) { return 'threw: ' + (e && e.stack || e); }
    if (r && typeof r.then === 'function') { const x = await withTimeout(r.then(() => 'ok', e => 'rejected: ' + (e && e.stack || e)), 3000); if (x !== 'ok') return x; }
    K.menu = null; K.dialog = null; K.edit = null;
    await settle();
    return 'ok';
  }
  // replays a list of steps from the start; the first failure, or null
  async function replay(steps) {
    await reset();
    for (let i = 0; i < steps.length; ++i) { const r = await run(steps[i]); if (r !== 'ok' && r !== 'skip') return { at: i, why: [r] }; if (r === 'ok') { const bad = await check(i); if (bad.length) return { at: i, why: bad }; } }
    return null;
  }
  // shrink: take chunks away while it still fails (delta debugging), then single steps
  async function shrink(steps) {
    let cur = steps.slice(), n = 2;
    while (cur.length >= 2) {
      const size = Math.ceil(cur.length / n); let reduced = false;
      for (let i = 0; i < cur.length; i += size) { const cand = cur.slice(0, i).concat(cur.slice(i + size)); const f = await replay(cand); if (f) { cur = cand.slice(0, f.at + 1); n = Math.max(n - 1, 2); reduced = true; break; } }
      if (!reduced) { if (size === 1) break; n = Math.min(cur.length, n * 2); }
    }
    return cur;
  }

  // the walk, in a mode: the commands of that mode reached, written to tests/ui/<file>.json and .dot
  async function walk(lores, steps, file) {
    LORES = lores;
    start = start || O.clone(M.song);
    C.reached.clear(); const r = prng(SEED), taken = [], edges = new Map(), seenEdge = new Set(), first = {};
    await reset();
    let failure = null, then = null;
    for (let i = 0; i < steps && !failure; ++i) {
      const ctx = C.ctx(), from = node();
      const cands = [];
      for (const c of C.all()) { if (!inForce(c) || !c.gen) continue; let a; try { a = c.gen(ctx, r); } catch (e) { a = null; } if (a == null || !C.when(c.id, a, ctx)) continue; cands.push([c.id, a]); }
      if (!cands.length) continue;
      const fresh = cands.filter(([id]) => !C.reached.has(id)), unseen = cands.filter(([id]) => !seenEdge.has(from + '|' + id));
      // a command never reached that says what it needs first (TABLE, a TABLE operator, a cube): that step
      // (always, so a command with a way in is reached on every walk, not on some; a step on another page: that page first)
      // (and once there, the step itself: it is remembered as the page's next)
      // (the commands of other pages too, when nothing new is in force here: MORE FRAMES was reached by luck, then missed
      // when the VID page's commands moved the walk)
      if (!fresh.length && then && C.get(then[0]) && inForce(C.get(then[0])) && C.when(then[0], then[1], ctx)) fresh.push(then);
      then = null;
      if (!fresh.length) { const nd = C.all().filter(c => !C.reached.has(c.id) && (inForce(c) || (!LORES && !isLo(c) && C.get('go.' + c.scope))) && c.needs).map(c => { try { return c.needs(ctx); } catch (e) { return null; } }).map(x => x && C.get(x[0]) && !inForce(C.get(x[0])) && C.get('go.' + C.get(x[0]).scope) ? Object.assign(['go.' + C.get(x[0]).scope, {}], { then: x }) : x).filter(x => x && C.get(x[0]) && inForce(C.get(x[0])) && C.when(x[0], x[1], ctx)); if (nd.length) fresh.push(nd[Math.floor(r() * nd.length)]); }
      // a command never reached that cannot run yet: one of its family that can (lane.add before lane.dst ...)
      if (!fresh.length && r() < 0.5) { const want = new Set(C.all().filter(c => !C.reached.has(c.id) && inForce(c)).map(c => c.id.split('.')[0])); const kin = cands.filter(([id]) => want.has(id.split('.')[0]) || (want.has('roll') && id === 'roll.zoom')); if (kin.length) fresh.push(kin[Math.floor(r() * kin.length)]); }
      // nothing new here: go to a page that still has commands never reached (a person looking around)
      if (!fresh.length && r() < 0.5 && !LORES) { const pages = new Set(C.all().filter(c => !C.reached.has(c.id) && c.scope !== 'global' && c.scope !== 'ui' && !isLo(c)).map(c => c.scope)); const go = [...pages].filter(p => p !== U.page && C.get('go.' + p)).map(p => ['go.' + p, {}]); if (go.length) fresh.push(go[Math.floor(r() * go.length)]); }
      const pool = fresh.length && r() < 0.85 ? fresh : unseen.length && r() < 0.6 ? unseen : cands;
      const pick = pool[Math.floor(r() * pool.length)], [id, args] = pick; then = pick.then || null;
      const step = { id, args: Object.assign({}, args, { open: undefined }) };
      taken.push(step);
      const res = await run(step);
      if (V.vid && V.vid.cartIn && !V.vid.cartIn()) V.vid.setCart(true); // (the cartridge back in: it is the machine's, kept between tests)
      if (V.channel && V.channel.on()) V.channel.stop(); // (VID's SIGN ON: the cable channel signed off at once, or its songs would come in on their own)
      if (res === 'skip') continue;
      for (const k of C.reached.keys()) if (!(k in first)) first[k] = i;
      seenEdge.add(from + '|' + id);
      const to = node(), e = from + '\u0000' + to; if (!edges.has(e)) edges.set(e, new Set()); edges.get(e).add(id);
      const bad = res === 'ok' ? await check(i) : [res];
      if (bad.length && !keep(bad, to + ' after ' + id + ' ' + JSON.stringify(step.args).slice(0, 90))) failure = { at: i, why: bad };
      else if (bad.length && V.playing()) await settle();
    }
    // FULL SCREEN and back, the HI-RES walk's last steps. It does not take them on its way (vid.full's gen draws nothing:
    // the screen it leaves is the picture alone, with no other command of the page in force), so it takes them here, the
    // invariants checked after each as after any step
    if (!lores) for (const step of [{ id: 'go.vid', args: {} }, { id: 'vid.full', args: {} }, { id: 'vid.fullOff', args: {} }]) {
      if (failure || !C.get(step.id)) break;
      taken.push(step);
      const res = await run(step);
      const bad = res === 'ok' ? await check(taken.length - 1) : [res === 'skip' ? step.id + ' could not run at the end of the walk' : res];
      if (bad.length) failure = { at: taken.length - 1, why: bad };
    }
    // and a browser's own, last (WEB MIDI, a port's device, the clock's input): the harness is the plugin, whose host
    // routes the MIDI, so they are taken as a browser would, the plugin's flag off for them alone
    if (!lores && !failure) { const plug = M.plugin; M.plugin = false;
      try { for (const step of BROWSER) { if (failure || !C.get(step.id)) break; taken.push(step); const res = await run(step);
        const bad = res === 'ok' ? await check(taken.length - 1) : [res === 'skip' ? step.id + ' could not run as a browser' : res]; if (bad.length) failure = { at: taken.length - 1, why: bad }; } }
      finally { M.plugin = plug; } }
    // the coverage and the graph: HI-RES every command but LO-RES's; LO-RES its own (and the everywhere ones it reached)
    const mine = C.all().filter(c => lores ? c.scope === 'lores' : !isLo(c));
    const never = mine.filter(c => !C.reached.has(c.id)).map(c => c.id).sort();
    const covered = { seed: SEED, steps, commands: mine.length, reached: mine.length - never.length, never, counts: Object.fromEntries([...C.reached.entries()].sort()) };
    if (process.env.FIRST && !lores) fs.writeFileSync(process.env.FIRST, JSON.stringify({ seed: SEED, steps, never, first }, null, 1) + '\n');
    write(path.join(__dirname, file + '.json'), JSON.stringify(covered, null, 1) + '\n');
    const nodes = new Set(); for (const e of edges.keys()) e.split('\u0000').forEach(n => nodes.add(n));
    const q = s => '"' + s.replace(/"/g, '\\"') + '"';
    const dot = ['digraph commands {', '  rankdir=LR; node [shape=box, fontname="Helvetica"]; edge [fontsize=9, fontname="Helvetica"];']
      .concat([...nodes].sort().map(n => '  ' + q(n) + ';'))
      .concat([...edges.entries()].map(([e, ids]) => { const [a, b] = e.split('\u0000'); const list = [...ids].sort(); return '  ' + q(a) + ' -> ' + q(b) + ' [label=' + q(a === b ? list.length + ' commands' : list.join('\\n')) + (a === b ? ', tooltip=' + q(list.join(' ')) : '') + '];'; }))
      .concat(['}']);
    write(path.join(__dirname, file.replace('commands-covered', 'commands') + '.dot'), dot.join('\n') + '\n');
    console.log(`     walked ${taken.length} steps (seed ${SEED}${lores ? ', LO-RES' : ''}): ${covered.reached} of ${covered.commands} ${lores ? 'LO-RES ' : ''}commands reached, ${nodes.size} states, ${edges.size} edges`);
    if (failure) {
      const steps = taken.slice(0, failure.at + 1), small = await shrink(steps), again = await replay(small);
      await reset();
      assert.fail('step ' + failure.at + ': ' + failure.why.join('\n') + '\nshrunk from ' + steps.length + ' to ' + small.length + ' steps; the replay:\n' + small.map(s => '  ' + s.id + ' ' + JSON.stringify(s.args)).join('\n') + (again ? '\nwhich fails with: ' + again.why.join(' | ') : '\n(the replay alone passes: the failure needs the steps before)'));
    }
    await reset();
    if (KEEP) { const l = keptList(); assert(!l.length, l.length + ' faults of the drawing:\n' + l.join('\n')); return; }
    allReached(never, 'every registered command is reached');
  }
  // ======================================================================= LO-RES, by touch (spec 13.7)
  // The LO-RES walk is a finger on the glass: each step taps, drags or holds a control on the screen (touch events, not
  // commands), and what it ran is what is reached. It prefers a control that runs a command never reached, then one
  // that leads to one (a sheet, a view, a page whose commands have not run), then it goes where an unreached command
  // lives (LO.routes: the tab, the card, the view; a kind of track when the view wants one), else anything on the
  // screen. Every command LO-RES says it reaches (LO.add's covers, less LO.EXCLUDE) must be reached; the invariants are
  // the HI-RES walk's, after every gesture.
  const LO = V.lo, touch = { pointerType: 'touch', pointerId: 2, isPrimary: true };
  const acts = h => !!(h.down || h.click || h.move || h.dbl);
  const cmdsOf = h => h.cmds || (h.cmd ? [h.cmd] : []);
  const argsMatch = (h, a) => { const ha = h.args || {}; return Object.keys(a).every(k => ha[k] === a[k]); };
  // the commands a control leads to: its own; a sheet's rows; a view's, a card's or a tab's commands
  function leads(h, routes) {
    const out = new Set(cmdsOf(h).concat(h.leads || [], ...cmdsOf(h).map(c => MODES[c] || []))), a = h.args || {};
    const page = (pk, vk) => { for (const [id, rs] of routes) if (rs.some(r => r.page === pk && (vk == null || r.view == null || r.view === vk))) out.add(id); };
    try {
      const sheet = (sa, deep) => { const d = LO.sheetDef(Object.assign({}, sa)); (d && d.items || []).forEach(it => { if (!it.cmd) return; out.add(it.cmd); if (deep && it.cmd === 'lo.sheet' && it.args) sheet(it.args, false); }); };
      if (cmdsOf(h).includes('lo.sheet') && a.kind) { sheet(a, true); if (a.kind === 'views') page(a.page); }
      if (h.cmd === 'lo.view') page(a.page, a.v);
      if (h.cmd === 'lo.card' && a.card) page(a.card);
      if (h.cmd === 'lo.tab') { if (a.tab === 'more') LO.cards().forEach(p => page(p.key)); else page(a.tab); }
    } catch (e) { /* a sheet that cannot be built here */ }
    return out;
  }
  // modes: a command that turns on a tool or chooses things, and what a finger can then do (a gesture on the notes ...)
  const MODES = { 'edit.undo': ['edit.redo'], 'op.kind': ['op.sample', 'op.morph', 'op.toTable', 'op.table'], 'band.newSong': ['band.undo', 'band.another'], 'band.mixIn': ['band.undo'], 'drum.hit': ['drum.accentStep', 'drum.accent', 'drum.velocity'], 'morph.on': ['morph.from', 'morph.point', 'morph.aimPoint', 'morph.time', 'morph.leg'], 'morph.aimPoint': ['morph.point', 'morph.time', 'morph.leg', 'morph.sync', 'morph.delLeg'], 'table.use': ['morph.aimPoint', 'morph.from', 'morph.on', 'morph.point'], 'table.new': ['table.moveFrame', 'table.addFrame'], 'table.copy': ['table.moveFrame'], 'table.addFrame': ['table.moveFrame'], 'table.frame': ['table.moveFrame'], 'presets.pick': ['preset.delete'],
    'course.card': ['course.back', 'course.next', 'course.skip', 'course.stop', 'course.check', 'course.mend', 'course.cantus', 'course.hear', 'course.show'], 'presets.kind': ['preset.delete'], 'sound.keep': ['preset.delete'], 'table.newCube': ['morph.point', 'morph.aimPoint', 'morph.from'], 'table.aim': ['morph.aimPoint', 'table.aimAt'], 'roll.sub': ['sub.add', 'sub.pick'], 'roll.select': ['sel.toggle', 'sel.set', 'sel.move'], 'sub.addVar': ['sub.delVar', 'sub.moveVar'], 'sub.dupVar': ['sub.delVar', 'sub.moveVar'],
    'lane.tool': ['lane.line', 'lane.set'], 'sel.all': ['sel.delete', 'sel.copy', 'sel.cut', 'sel.dup', 'sel.flip', 'sel.reverse', 'sel.quantize', 'sel.split', 'sel.join', 'sel.velocity', 'sel.field', 'sel.nudge', 'sel.length', 'sel.move', 'sel.none'],
    'sub.add': ['sub.pick', 'sub.show', 'sub.addVar', 'sub.dupVar', 'sub.delVar', 'sub.moveVar', 'sub.rep', 'sub.dissolve'], 'lane.add': ['lane.dst', 'lane.on', 'lane.play', 'lane.remove'], 'mangle.add': ['mangle.select', 'mangle.bypass', 'mangle.left', 'mangle.right', 'mangle.remove', 'mangle.param'] };
  // a point on the control that is the control (not one drawn over it)
  function spot(h, r) { for (let k = 0; k < 12; ++k) { const x = h.x + 1 + r() * Math.max(0, h.w - 2), y = h.y + 1 + r() * Math.max(0, h.h - 2); if (K.find(x, y) === h) return [x, y]; } return null; }
  // a finger: a tap, a drag along the control (or any way, for a handle or a grid), or a long press
  function gesture(h, r) {
    const p = spot(h, r); if (!p) return false;
    const [x, y] = p, drag = (h.move || (h.up && h.down)) && (h.axis || h.kind === 'slider' || h.kind === 'perf' || h.kind === 'field' || r() < 0.5);
    if (r() < 0.04 && h.set && !h.layer) { H.frames(1); H.down(x, y, touch); H.wait(700); H.frames(1); H.up(x, y, touch); H.frames(1); return 'hold'; }
    if (drag) {
      const horiz = h.axis === 'x' || (!h.axis && r() < 0.5), x1 = horiz ? h.x + 1 + r() * Math.max(0, h.w - 2) : x + (r() - 0.5) * 20, y1 = horiz ? y + (r() - 0.5) * 4 : h.h < 40 ? Math.max(30, Math.min(LO.TABY - 2, y + (r() - 0.5) * 120)) : h.y + 1 + r() * Math.max(0, h.h - 2);
      H.drag(x, y, x1, y1, 5, touch); return 'drag';
    }
    H.frames(1); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); return 'tap';
  }
  async function touchWalk(file) {
    LORES = true; start = start || O.clone(M.song);
    // the same start every time, whatever ran before: the song as the screen booted, no presets or songs of the user's,
    // the store and the transport new, Math.random seeded (BAND's ANY and its seeds, REMIX's dice, a noise wave)
    const random0 = Math.random; Math.random = prng(SEED ^ 0x5eed);
    H.saved.songs.clear(); Object.keys(H.saved.presets).forEach(k => delete H.saved.presets[k]); Object.keys(window.S88L.user).forEach(k => { window.S88L.user[k] = []; });
    // (and no course under way or kept, no cube still being made: what the HI-RES walk left)
    const A = window.S88App; if (A.course && A.course()) C.exec('course.stop', {});
    for (const n of A.courses ? A.courses() : []) if (A.courseProgress(n).kept) C.exec('course.forget', { name: n }, { confirmed: true });
    await H.until(() => !(M.cubeJob && M.cubeJob.state === 1) && !A.cubeBusy, Infinity, 20000);
    const start0 = start, exec0 = C.exec; start = BOOT; if (process.env.LO_W || process.env.LO_H) V.lo.grid = { w: +(process.env.LO_W || 0), h: +(process.env.LO_H || 0), d: 2 }; // (LO_W=433, or LO_H=560 held upright: the walk at another size; check.sh full walks three each way)
    C.exec = (id, args, o) => { execd.push([id, args || {}]); return exec0(id, args, o); }; // (what a gesture ran, with what)
    try { await walkLO(file); } finally { Math.random = random0; start = start0; C.exec = exec0; V.lo.grid = null; }
  }
  let execd = [];
  async function walkLO(file) {
    C.reached.clear(); const r = prng(SEED), pressed = new Map(); let failure = null, n = 0;
    await reset();
    const routes = LO.routes(), want = [...routes.keys()].filter(id => !LO.excluded(id)), wantSet = new Set(want);
    const unreached = () => want.filter(id => !C.reached.has(id));
    const log = [], trail = {}, key = h => h.id + (h.args ? JSON.stringify(h.args) : '');
    const screen = () => { H.frames(1); if (!U.lo.on) { C.exec('view.lores', { on: 1 }); H.frames(2); } const strip = h => (U.course && !U.course.open ? /^course\./ : /^course\.s[A-Z]/).test(h.id), top = Math.max(0, ...K.hits.filter(h => !strip(h)).map(h => h.layer || 0)); const over = K.hits.reduce((k, h, i) => h.modal && (h.layer || 0) === top ? i : k, -1); return { top, hs: K.hits.filter((h, i) => ((h.layer || 0) === top || strip(h)) && i > over && acts(h) && h.w >= 1 && h.h >= 1) }; }; // (a course tucked away, its strip at the foot: over the page, not in its way; what a modal thing covers, as a cube on the whole screen, no finger reaches)
    // one gesture on a control, then the invariants; what it ran
    async function act(pick, how) {
      execd = [];
      const stopped = V.chart().state === 'STOPPED' && !V.playing(), was = new Map(C.reached), top0 = Doc.history[Doc.history.length - 1], len0 = Doc.history.length;
      let g; try { g = how ? how(pick) : gesture(pick, r); } catch (e) { failure = { why: ['threw: ' + (e && e.stack || e)] }; return []; }
      if (!g) return [];
      n++; log.push(g + ' ' + pick.id); if (log.length > 40) log.shift(); pressed.set(key(pick), (pressed.get(key(pick)) || 0) + 1);
      await settle();
      if (V.channel && V.channel.on()) V.channel.stop(); // (VID's ON THE AIR, or a song that signs on: signed off at once, as the HI-RES walk does, or its songs would come in on their own)
      cmdsOf(pick).forEach(id => { const c = C.get(id); if (c && c.scope === 'ui') C.reached.set(id, (C.reached.get(id) || 0) + 1); });
      const ran = [...C.reached.entries()].filter(([id, k]) => k !== (was.get(id) || 0)).map(([id]) => id);
      if (stopped && !ran.some(id => STARTS.has(id)) && (V.playing() || V.chart().state !== 'STOPPED')) failure = { why: ['the transport left STOPPED without a PLAY, LOOP or REC: ' + ran.join(' ')] };
      else { const bad = await check(n, Doc.history.length !== len0 || Doc.history[Doc.history.length - 1] !== top0); if (bad.length) failure = { why: bad.concat(['after ' + g + ' on ' + pick.id + ' (ran ' + ran.join(' ') + ')']) }; }
      if (failure && keep(failure.why, node() + ' after ' + g + ' on ' + pick.id)) failure = null;
      if (n % 200 === 0) H.calls.length = 0; // (what was sent to the engine: whole songs, and nobody reads them here)
      if (n % 1500 === 0) Doc.clearHistory(); // (the undo history grows with every gesture: let it go now and then)
      return ran;
    }
    // ---- the first part: a finger looking around, drawn to what is new, until nothing new comes for a while
    let last = 0;
    for (let i = 0; i < EXPLORE && !failure && unreached().length && n - last < PLATEAU; ++i) {
      const { top, hs } = screen(); if (!hs.length) continue;
      const un = new Set(unreached()), ok = h => (pressed.get(key(h)) || 0) < (h.w * h.h > 3000 ? 12 : 3);
      const fresh = hs.filter(h => ok(h) && cmdsOf(h).some(c => un.has(c))), near = hs.filter(h => ok(h) && [...leads(h, routes)].some(c => un.has(c)));
      let pick = null;
      if (top >= 2 && r() < 0.5) pick = hs.find(h => /^lo\.kb\.ok$|^lo\.np\.OK$|^dlg\.b1$/.test(h.id)) || null;
      if (!pick && U.lo.explain) pick = hs.find(h => h.id === 'lo.info') || null; // (the info mode only explains: out of it)
      if (!pick && fresh.length && r() < 0.85) pick = fresh[Math.floor(r() * fresh.length)];
      if (!pick && near.length && r() < 0.6) pick = near[Math.floor(r() * near.length)];
      if (!pick) { const calm = hs.filter(h => !(h.id === 'lo.info' && C.reached.has('lo.explain')) && h.id !== 'lo.hires'); pick = calm[Math.floor(r() * calm.length)] || hs[0]; }
      const before = unreached().length; await act(pick); if (unreached().length < before) last = n;
    }
    const explored = n;
    // ---- then each command left, in order: where it lives, what a finger does first (LO.PATHS, its needs), then it
    const at = (id, a) => id === 'lo.tab' ? U.lo.tab === a.tab && !U.lo.sheet : id === 'lo.card' ? U.lo.tab === 'more' && U.lo.card === a.card && !U.lo.sheet : id === 'lo.view' ? LO.viewOf(a.page) === a.v && !U.lo.sheet : false;
    const kindOf = t => t.mode === 3 ? 'drum' : t.mode === 4 ? 'audio' : t.mode === 1 || t.mode === 2 ? 'mono' : 'poly'; // (an AUDIO track plays takes, no sound: pitched it is not)
    const kindFits = (want, t) => !want || (want === 'pitched' ? kindOf(t) === 'poly' || kindOf(t) === 'mono' : want === kindOf(t));
    const closer = hs => hs.find(h => /^lo\.(sh|mn)\.x$|^lo\.np\.CANCEL$|^lo\.kb\.cancel$|^dlg\.b0$|^lo\.tip$|^vid\.fullPic$|^course\.tuck$/.test(h.id)); // (VID's FULL SCREEN: a tap leaves; a course's card tucked away)
    // a drag across a control the way it moves (a bar sideways, a handle up and down), or a tap
    const firm = h => { const [x, y] = H.center(h); if (!(h.move || (h.up && h.down))) { H.frames(1); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); return 'tap'; }
      if (h.axis === 'x' || h.kind === 'slider' || h.kind === 'perf' || h.kind === 'field' || h.w > 2 * h.h) { H.drag(h.x + h.w * 0.3, y, h.x + h.w * 0.7, y, 5, touch); return 'drag'; }
      H.drag(x, y, x + 6, Math.min(LO.TABY - 2, y + 40), 5, touch); return 'drag'; };
    async function reach(id, args, budget, opt = {}) { // a finger until `id` runs (with these args, if any), at most budget gestures (opt.track: on a kind of track)
      const rs = routes.get(id) || [{ page: '', view: null }]; let tries = 0, scrolls = 0, typed = false, sweepPhase = 'up'; const local = new Map(); // (what it pressed on this way: each thing a few times at most)
      for (let g = 0; g < budget && !failure; ++g) {
        const { top, hs } = screen(); if (!hs.length) return false;
        const rt = rs[Math.floor(g / Math.max(8, budget / rs.length)) % rs.length], p = LO.page(rt.page), v = rt.view && p && p.views ? p.views.find(q => q.key === rt.view) : null;
        const mine = hs.filter(h => cmdsOf(h).includes(id) && argsMatch(h, args) && (local.get('reach:' + key(h)) || 0) < (h.w * h.h > 3000 ? 16 : 3));
        const c = C.get(id), need = (() => { try { const x = c.needs && c.needs(C.ctx()); return x && routes.has(x[0]) && C.when(x[0], x[1]) ? x[0] : null; } catch (e) { return null; } })();
        const tapIt = h => { const [x, y] = H.center(h); H.frames(1); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); return 'tap'; }, again = pick0 => (local.get('reach:' + key(pick0)) || 0);
        let pick = mine[0] || null, how = !pick ? firm : again(pick) === 0 ? firm : pick.click && again(pick) === 1 ? tapIt : pick.w * pick.h > 3000 ? null : firm; // (first its own gesture, then a tap, then a big one anywhere)
        // (in the way of where it lives: a cube on the whole screen, BACK; a guided lesson, whose strip lies over the tabs: its CARD, then STOP)
        if (!pick && top < 2 && !U.lo.sheet) {
          if (U.cubeFocus) pick = hs.find(h => /\.fx\.back$/.test(h.id)) || null;
          else if (!/^tutorial\./.test(id) && hs.some(h => h.id === 'lo.t.end') && !hs.some(h => h.cmd === 'lo.tab')) pick = hs.find(h => h.id === 'lo.t.end'); // (a tutorial playing has its steps where the tabs are: END)
          else if (U.course && U.course.shown && U.lo.tab === 'notes' && rt.page && !/^course\./.test(id)) { const nx0 = LO.navTo(rt.page, null)[0]; if (nx0 && nx0[1].tab !== 'notes') pick = hs.find(h => h.id === 'course.stop') || hs.find(h => h.id === 'course.sCard') || null; }
        }
        // (a region that says where its things are, as the roll its notes: a finger on one of them, in turn)
        if (pick && pick.spots && again(pick) >= 1) { const sp = (pick.spots() || []).filter(([sx, sy]) => sx >= pick.x && sy >= pick.y && sx < pick.x + pick.w && sy < pick.y + pick.h); if (sp.length) { const [sx, sy] = sp[(again(pick) - 1) % sp.length]; how = () => { H.frames(1); H.down(sx, sy, touch); H.up(sx, sy, touch); H.frames(1); return 'tap'; }; } }
        if (pick) local.set('reach:' + key(pick), (local.get('reach:' + key(pick)) || 0) + 1);
        if (!pick && top >= 2 && K.edit && typeof args.value === 'string' && !typed) { const want = args.value; typed = true; pick = hs.find(h => h.id === 'lo.kb.ok') || null; // (a value to type: the field emptied, then the letters, then OK)
          how = () => { const tapId = kid => { const h = K.hits.find(q => q.id === kid) || K.hits.find(q => q.tip === kid); if (!h) return; const [x, y] = H.center(h); H.frames(1); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); };
            for (let k = 0, n = (K.edit ? K.edit.value.length : 0); k < n; ++k) tapId('lo.kb.del'); for (const ch of want.toUpperCase()) tapId(ch === ' ' ? 'lo.kb.space' : 'Type ' + ch); tapId('lo.kb.ok'); return 'type'; }; }
        if (!pick && top >= 2 && K.edit && !typed) { pick = hs.find(h => h.id === 'lo.kb.1.0') || null; typed = true; } // (a letter, so the name changes, then OK)
        if (!pick && top >= 2 && U.lo.numpad && !typed) { pick = hs.find(h => h.id === 'lo.np.7') || null; typed = true; }
        if (!pick && top >= 2) { pick = hs.find(h => /^lo\.kb\.ok$|^lo\.np\.OK$|^dlg\.b1$/.test(h.id)) || closer(hs) || null; typed = false; } // (finish what was asked)
        if (!pick && top === 1) pick = hs.find(h => (local.get('lead:' + key(h)) || 0) < 2 && (([...leads(h, routes)].includes(id) && (!cmdsOf(h).includes(id) || argsMatch(h, args))) || (need && cmdsOf(h).includes(need)))) || closer(hs) || null; // (a lead twice at most: a card's background leads to its buttons, and a tap on it may land on what is drawn over it)
        // a view that wants another kind of track (a drum's, a mono's): that track first, from any track header's list
        const wantTrack = opt.track || (v && v.track), wrongTrack = wantTrack && !kindFits(wantTrack, M.song.tracks[U.track] || {});
        if (!pick && wrongTrack && !top) {
          if (U.lo.sheet && U.lo.sheet.kind === 'tracks') pick = hs.find(h => h.cmd === 'track.select' && kindFits(wantTrack, M.song.tracks[(h.args || {}).t] || {})) || null;
          else if (U.lo.sheet) pick = hs.find(h => h.id === 'lo.sh.x') || null;
          else { const nb = LO.navTo('play', 'bars').find(([nid, a]) => !at(nid, a)); // (the track's list: on PLAY's BARS)
            pick = hs.find(h => h.id === 'lo.trk') || (nb ? hs.find(h => h.cmd === nb[0] && argsMatch(h, nb[1])) || (nb[0] === 'lo.view' ? hs.find(h => h.cmd === 'lo.sheet' && (h.args || {}).kind === 'views' && h.args.page === 'play') : null) : null) || null; }
        }
        let nx = null; // (the way there, a row of a list: further down it, when it is not in sight)
        if (!pick && U.lo.sheet && rt.page) { nx = LO.navTo(rt.page, rt.view).find(([nid, a]) => !(nid === 'lo.tab' ? U.lo.tab === a.tab : nid === 'lo.card' ? U.lo.card === a.card : LO.viewOf(a.page) === a.v)); if (nx && !wrongTrack) pick = hs.find(h => /^lo\.sh\.\d+$/.test(h.id) && h.cmd === nx[0] && argsMatch(h, nx[1])) || null; } // (the way there: a row of the views)
        if (!pick && U.lo.sheet) { pick = hs.find(h => /^lo\.sh\.\d+$/.test(h.id) && (local.get('lead:' + key(h)) || 0) < 2 && (([...leads(h, routes)].includes(id) && (!cmdsOf(h).includes(id) || argsMatch(h, args))) || (need && cmdsOf(h).includes(need)))) || null;
          if (!pick) { const items = (() => { try { return (LO.sheetDef(U.lo.sheet) || {}).items || []; } catch (e) { return []; } })(), sc = hs.find(h => h.id === 'lo.sh' && h.cmd === 'view.scroll'), sst = U.lo.sheet.sc || {};
            if (sc && items.some(it => (it.cmd === id && argsMatch({ args: it.args }, args)) || (nx && it.cmd === nx[0] && argsMatch({ args: it.args }, nx[1])) || (need && it.cmd === need)) && sst.y < (sst.max || 0) - 1 && (local.get('sheetscroll') || 0) < 40) { local.set('sheetscroll', (local.get('sheetscroll') || 0) + 1); pick = sc; how = h => { const x = h.x + h.w / 2, y0 = h.y + h.h * 0.8; H.frames(1); H.down(x, y0, touch);
                if ((sst.max || 0) - sst.y > 4 * h.h) { for (let k = 1; k <= 4; ++k) { H.wait(16); H.move(x, y0 - h.h * 0.6 * k / 4, touch); } H.up(x, y0 - h.h * 0.6, touch); for (let f = 0; f < 60; ++f) { H.wait(16); H.frames(1); } return 'fling'; } // (a long way down, as a finger goes: flung, and let glide)
                for (let k = 1; k <= 8; ++k) { H.wait(40); H.move(x, y0 - h.h * 0.4 * k / 8, touch); } H.wait(120); H.up(x, y0 - h.h * 0.4, touch); H.frames(2); return 'scroll'; }; } // (what it wants is further down the list)
            else pick = hs.find(h => h.id === 'lo.sh.x') || null; } }
        if (!pick && rt.page) { const next = LO.navTo(rt.page, rt.view).find(([nid, a]) => !at(nid, a));
          if (next) pick = hs.find(h => h.cmd === next[0] && argsMatch(h, next[1])) || (next[0] === 'lo.view' ? hs.find(h => h.cmd === 'lo.sheet' && (h.args || {}).kind === 'views' && h.args.page === next[1].page) : null) || (() => { const t0 = LO.navTo(rt.page, null)[0]; return t0 && (U.lo.tab !== t0[1].tab || (t0[1].tab === 'more' && U.lo.card)) ? hs.find(h => h.cmd === 'lo.tab' && argsMatch(h, t0[1])) : null; })() || null; // (its tab, unless on it: then the card is further down MORE)
}
        // (a choice that opens its list (kind pick) leads to every value; the control itself before a tab or a card that leads there)
        const leadOk = h => (local.get('lead:' + key(h)) || 0) < 2 && (([...leads(h, routes)].includes(id) && (!cmdsOf(h).includes(id) || argsMatch(h, args) || h.kind === 'pick')) || (need && cmdsOf(h).includes(need)));
        if (!pick) pick = (Object.keys(args).length ? hs.find(h => leadOk(h) && h.kind === 'pick' && cmdsOf(h).includes(id) && !argsMatch(h, args)) : null) || hs.find(leadOk) || null;
        if (pick && !mine.includes(pick) && ([...leads(pick, routes)].includes(id) || (need && cmdsOf(pick).includes(need)))) local.set('lead:' + key(pick), (local.get('lead:' + key(pick)) || 0) + 1); // (what it needs first, too: done twice, the rest is further down)
        if (!pick) { // below the fold: the lists to the top, then down a half page at a time looking, then a tap on each thing on the page
          const sc = hs.filter(h => h.cmd === 'view.scroll'), st = h => U.lo.scr[h.id] || (U.lo.sheet && U.lo.sheet.sc) || (K.menu && K.menu.sc) || { y: 0, max: 0 };
          // (a place on the list a finger can scroll it from: the list itself, or a control on it that lets go of an up and down drag)
          const grip = (h, down) => { for (const fy of down ? [0.8, 0.6, 0.4] : [0.2, 0.4, 0.6]) for (const fx of [0.5, 0.15, 0.85, 0.3, 0.7]) { const x = h.x + h.w * fx, y = h.y + h.h * fy, o = K.find(x, y); if (o === h || (o && o.pass === h && (!o.move || o.axis === 'x'))) return [x, y]; } return null; };
          const roll = (h, down) => { const gp = grip(h, down) || [h.x + h.w / 2, h.y + h.h / 2], x = gp[0], y0 = gp[1], dy = (down ? -1 : 1) * h.h * 0.35;
            const far = (t => down ? (t.max || 0) - t.y : t.y)(st(h)), d = far > 6 * h.h ? dy * 2.4 : dy; // (a long list: most of a page at a time, still slowly, so nothing on it goes by unseen)
            H.frames(1); H.down(x, y0, touch); for (let k = 1; k <= 8; ++k) { H.wait(40); H.move(x, y0 + d * k / 8, touch); } H.wait(120); H.move(x, y0 + d, touch); H.up(x, y0 + d, touch); H.frames(2); return 'scroll'; };
          if (sweepPhase === 'up') { const up = sc.find(h => st(h).y > 1 && grip(h, false)); if (up && scrolls++ < 40 && local.get('upY:' + up.id) !== st(up).y) { local.set('upY:' + up.id, st(up).y); pick = up; how = h => roll(h, false); } else { sweepPhase = 'down'; scrolls = 0; } }
          if (!pick && sweepPhase === 'down') { const dn = sc.find(h => st(h).y < (st(h).max || 0) - 27 && grip(h, true)); if (dn && scrolls++ < 40 && local.get('dnY:' + dn.id) !== st(dn).y) { local.set('dnY:' + dn.id, st(dn).y); pick = dn; how = h => roll(h, true); } else { sweepPhase = 'page'; tries = 0; } }
          if (!pick) { const pg = hs.filter(h => !h.layer && h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h && h.cmd !== 'view.scroll' && h.cmd !== 'lo.view' && !(h.cmd === 'lo.sheet' && (h.args || {}).kind === 'views') && !/^lo\.(tab|card|back|hires)/.test(h.id));
            pick = pg[tries++ % Math.max(1, pg.length)] || null; how = null; if (tries >= pg.length) { sweepPhase = 'up'; scrolls = 0; } } }
        if (!pick) pick = closer(hs) || null; // (FULL SCREEN, a tip: out of it)
        if (!pick) return false;
        { const line = g + ': ' + pick.id + ' ' + JSON.stringify(pick.args || {}) + ' on ' + U.lo.tab + '/' + U.lo.card + ' ' + JSON.stringify(U.lo.view) + (U.lo.sheet ? ' sheet ' + U.lo.sheet.kind : '') + ' top ' + top;
          (trail[id] = trail[id] || []).push(line); if (trail[id].length > 12) trail[id].shift(); // (what it tried last: in the coverage file when it is never reached)
          if (process.env.TRACE && new RegExp(process.env.TRACE).test(id)) console.log('     ' + id + ' ' + line); }
        await act(pick, how);
        if (execd.some(([eid, ea]) => eid === id && C.reached.has(id) && Object.keys(args).every(k => ea[k] === args[k]))) return true;
      }
      return false;
    }
    for (const id of unreached()) {
      if (failure || (QUICK && n >= 1200)) break; // (QUICK: the commands left get a few hundred gestures, not all they need)
      if (C.reached.has(id)) continue;
      const plug = M.plugin; if (BROWSER.some(b => b.id === id && b.id !== 'go.zones' && b.id !== 'midi.tab')) M.plugin = false; // (a browser's own: as a browser, as in the HI-RES walk)
      try {
        for (let attempt = 0; attempt < 2 && !C.reached.has(id) && !failure; ++attempt) {
          const path = LO.pathOf(id) || [], kind = (path.find(x => x[2] && x[2].track) || [])[2];
          // (a kind of track the song has none of: one added first, and if the song is full one taken away before)
          const kinds = new Set(path.concat([[id, {}, kind]]).map(x => x[2] && x[2].track).filter(Boolean)), has = k => M.song.tracks.some(t => kindFits(k, t));
          for (const k of kinds) if (!has(k)) { if (!C.when('track.add', { mode: 0 })) await reach('track.remove', {}, 50, {}); await reach('track.add', { mode: k === 'drum' ? 3 : k === 'mono' ? 1 : 0 }, 50, {}); }
          for (const [pid, pargs, popt] of path) { if (failure) break; await reach(pid, pargs, 50, popt || {}); }
          await reach(id, {}, 80, kind || {});
        }
      } finally { M.plugin = plug; }
    }
    const never = unreached().filter(id => !(H.touched && H.touched.has(id))).sort(); // (a scripted touch test, tests/ui/lores.js, may have reached it with a finger)
    const covered = { seed: SEED, gestures: n, explored, commands: want.length, reached: want.length - never.length, never, byTouchTests: unreached().filter(id => H.touched && H.touched.has(id)).sort(), tried: Object.fromEntries(never.map(id => [id, [].concat(...(LO.pathOf(id) || []).map(x => trail[x[0]] ? ['(' + x[0] + ')'].concat(trail[x[0]].slice(-4)) : []), trail[id] || [])])), counts: Object.fromEntries([...C.reached.entries()].filter(([id]) => wantSet.has(id)).sort()) };
    if (!process.env.LO_W && !process.env.LO_H) write(path.join(__dirname, file + '.json'), JSON.stringify(covered, null, 1) + '\n'); // (the file is the usual size's)
    console.log(`     walked ${n} gestures by touch (seed ${SEED}, LO-RES; ${explored} looking around, then each one left): ${covered.reached} of ${covered.commands} LO-RES routes reached`);
    await reset(); if (V.vid && V.vid.cartIn && !V.vid.cartIn()) V.vid.setCart(true); // (the cartridge back in, as the HI-RES walk leaves it)
    if (failure) assert.fail('gesture ' + n + ': ' + failure.why.join('\n') + '\nthe last gestures:\n  ' + log.slice(-15).join('\n  '));
    allReached(never, 'every command LO-RES reaches (LO.add covers, less LO.EXCLUDE) is reached by a finger, in the walk or in a touch test');
  }
  // (IMPORT AUDIO, the one that asks for m4a, picks a file: here a half-second WAV, so the walk has a take, and the AUDIO commands something to work on;
  // the harness has no input to record)
  const wav = (() => { const n = 22050, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
    b.writeUInt32LE(44100, 24); b.writeUInt32LE(44100 * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
    for (let i = 0; i < n; ++i) { const v = Math.round(Math.sin(i * 2 * Math.PI * 220 / 44100) * 8000 * (1 - i / n)); b.writeInt16LE(v, 44 + i * 4); b.writeInt16LE(v, 46 + i * 4); }
    return { name: 'WALK.wav', base64: b.toString('base64') }; })();
  // (and the recorder as the engine's status would say it: the harness runs no audio, so a recording never starts there)
  // (and THE GM CARD as the engine would put it in, section 58: its programs and kit, without fetching its samples, so
  // GM SOUND has a card to play from once the song asks for it)
  const GM = (() => { const g = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'ui', 'cards', 'gm.json'), 'utf8')); return { name: g.name, programs: g.programs, drums: g.drums, samples: g.samples.length, bytes: g.data.bytes }; })();
  let gmIn = false;
  // (and ANALYSE, 57.8: the browser's engine with the ROM's samples answers resynthOf, as the worklet does; the harness's
  // engine has no samples to analyse, so A PARTIAL FOUND would have nothing kept to draw on)
  let rsCall = null;
  const rsEngine = async () => { if (rsCall) return;
    const root = path.join(__dirname, '..', '..', 'ui'), m = await require(path.join(root, 's88engine.js'))({ wasmBinary: fs.readFileSync(path.join(root, 's88engine.wasm')), print() {}, printErr() {} });
    m._s88_init(48000, 128);
    const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
    const lib = fs.readFileSync(path.join(root, 'samples.wav')), pb = m._malloc(lib.length); m.HEAPU8.set(lib, pb); m._s88_load_library(str(fs.readFileSync(path.join(root, 'samples.json'), 'utf8')), pb, lib.length);
    rsCall = args => { const a = str('resynthOf'), b = str(JSON.stringify(args)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); } }; };
  const gmInfo = () => ({ GM: Object.assign({}, GM, { in: gmIn, samples: gmIn ? GM.samples : 0, bytes: gmIn ? GM.bytes : 0 }) });
  const fake = (cmd, args) => {
    if (cmd === 'card' && args[0] === 'GM') { gmIn = !!args[1]; return gmInfo().GM; }
    if (cmd === 'cards') return gmInfo();
    if (cmd === 'resynthOf' && rsCall) return rsCall(args);
    if (cmd === 'importFile' && Array.isArray(args[0]) && args[0].includes('m4a')) return wav;
    if (cmd === 'audioRecord') { Object.assign(M.audioRec, { state: 2, track: args[0] | 0, in: args[1] | 0, frames: 0 }); return true; }
    if (cmd === 'audioRecStop') { Object.assign(M.audioRec, { state: 0, track: -1 }); return true; }
    return undefined;
  };
  const back = async f => { await rsEngine(); const ro = H.replyOverride; H.replyOverride = (cmd, args) => { const v = fake(cmd, args); return v !== undefined ? v : ro ? ro(cmd, args) : undefined; };
    try { await f(); } finally { H.replyOverride = ro; Object.assign(M.audioRec, { state: 0, track: -1 }); LORES = false; U.lo.on = 0; gmIn = false; if (M.cards) delete M.cards.GM; H.frames(1); } };
  T['the command graph, walked: every command reached, the invariants after every step'] = () => back(() => walk(false, STEPS, 'commands-covered'));
  // LO-RES (13.6): the same invariants, and LO-RES's own lints (a target at least 26 px on its short side, nothing off
  // its page) in K.lint, after every step; view.lores, which leaves the mode, is reached by the tests (tests/ui/lores.js)
  T['the LO-RES walk, by touch: every command LO-RES reaches is reached with a finger, the invariants (and the finger-sized lint) after every gesture'] = () => back(() => touchWalk('commands-covered-lores'));
  // roadmap 6: a command that declares its effects (writes: the places in the song it changes) gave no op outside them,
  // over both walks and every test before them
  T['commands: every op a command gave is within the places its writes declare'] = () => {
    assert.deepStrictEqual(C.writeErrors, [], 'an op outside a command\'s writes: declare the place, or the command changes more than it should');
  };
  return T;
};
