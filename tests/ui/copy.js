// The copy lint, on the running screen: every tooltip and status line the tests and the walk see (and every
// command's tooltip, every page's) is a short plain phrase: no selling words, no emoji, no eyebrows, no stacked
// colons, semicolons, dash asides or filler. The rules are in tools/check_copy.js; its static pass runs here too.
'use strict';
const Copy = require('../../tools/check_copy');
module.exports = (H, assert) => {
  const { K, V, U } = H;
  const C = window.S88C;
  // collect over the whole run: what the toasts said, the tooltips of the controls drawn, the text drawn
  const says = new Map(), tips = new Map(), drawn = new Map();
  const say0 = K.say; K.say = s => { if (typeof s === 'string' && !says.has(s)) says.set(s, U.page); return say0(s); };
  const frames0 = H.frames;
  H.frames = (n) => { frames0(n); const where = U.lo && U.lo.on ? 'LO ' + U.lo.tab : U.page; for (const h of K.hits) if (h.tip && !tips.has(h.tip)) tips.set(h.tip, where + ' ' + h.id); // (what is typed in a text box, an SPL program's source above all, is the person's own text, not the system's copy)
    const boxes = K.hits.filter(h => h.kind === 'text'), typed = t => boxes.some(b => t.x >= b.x && t.x < b.x + b.w && t.y >= b.y && t.y < b.y + b.h);
    for (const t of H.texts) if (!drawn.has(t.s) && !typed(t)) drawn.set(t.s, where); };
  const prng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const T = {};
  T['copy: the strings in the code: no selling words, emoji or eyebrows (tools/check_copy.js)'] = () => {
    const bad = Copy.scan();
    assert.deepStrictEqual(bad, [], bad.join('\n'));
  };
  T['copy: tooltips and status lines are short plain phrases'] = async () => {
    // every page drawn, in both modes, so its controls' tooltips are seen even when run alone
    for (const p of V.pages) { V.go(p.key); H.frames(2); }
    // LO-RES: every page and view, on a drum, a poly and a mono track, and every sheet (a long press shows the tips)
    const LO = V.lo;
    if (LO && LO.pages) {
      U.lo.on = 1; H.frames(1);
      const of = m => Math.max(0, H.M.song.tracks.findIndex(t => (t.mode === 2 ? 1 : t.mode) === m));
      for (const m of [3, 0, 1]) { V.selectTrack(of(m)); for (const p of LO.pages) {
        if (p.tab === 'more') C.exec('lo.card', { card: p.key }); else C.exec('lo.tab', { tab: p.key });
        for (const v of (LO.viewsOk ? LO.viewsOk(p) : []).concat([{ key: null }])) { if (v.key) U.lo.view[p.key] = v.key; H.frames(1); } } }
      for (const kind of Object.keys(LO.SHEETS || {})) { try { C.exec('lo.sheet', { kind, slot: 0, mode: 'move', page: 'notes', k: 0, t: 0, i: 0, cmd: 'song.scale', args: {} }); H.frames(1); } catch (e) { /* a sheet that needs more */ } C.exec('lo.sheetClose'); }
      U.lo.on = 0; V.go('notes'); H.frames(1);
    }
    // every command's tooltip, with the arguments its gen draws
    const r = prng(88), ctx = C.ctx();
    for (const c of C.all()) for (let k = 0; k < 6; ++k) {
      let a = {}; try { a = c.gen ? c.gen(ctx, r) || {} : {}; } catch (e) { a = {}; }
      const t = C.tipOf(c.id, a); if (t && !tips.has(t)) tips.set(t, 'command ' + c.id);
    }
    for (const p of V.pages) if (p.tip && !tips.has(p.tip)) tips.set(p.tip, 'page ' + p.key);
    const bad = [];
    for (const [s, where] of tips) for (const why of Copy.tipFaults(s)) bad.push(where + ': ' + why + ': "' + s + '"');
    for (const [s, where] of says) for (const why of Copy.tipFaults(s, { status: true })) bad.push('status on ' + where + ': ' + why + ': "' + s + '"');
    for (const [s, where] of drawn) for (const why of Copy.faults(s)) bad.push('drawn on ' + where + ': ' + why + ': "' + s + '"');
    if (process.env.COPY_DUMP) require('fs').writeFileSync(process.env.COPY_DUMP, JSON.stringify({ tips: [...tips], says: [...says], drawn: [...drawn] }, null, 1));
    assert.deepStrictEqual(bad, [], bad.length + ' copy faults:\n' + bad.join('\n'));
  };
  return T;
};
