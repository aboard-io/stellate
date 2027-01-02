// STELLATE 88 core: ROOM SESSION SHEET (docs/ONE-SONG.md). Commands to view sections in order,
// switch loops per player on the bar, add/copy/name/reorder sections, and prepare a section for a take.
// No drawing: ui/room/session.js draws the sheet in the Room.
(function () {
'use strict';
const { S88: M, S88App: A, S88C: C, S88Ops: O, S88Edits: E } = /** @type {any} */ (window);
const msg = /** @type {any} */ (window).S88L10n.t;
const icon = 'pSong';

C.engine.hold('session sheet', { get: () => !!A.roomUi?.session, put: (/** @type {any} */ v) => { if (A.roomUi) A.roomUi.session = v; }, passing: true });
// The transport owns the queue. Ignore its previous snapshot after
// remapping, undo or load until a fresh status arrives.
let obsolete, previous = M.song;
window.S88Doc.listeners.push((why,ops) => {
  const before = previous, s = previous = M.song;
  if ((why === 'undo' || why === 'redo') && before && A.playing() &&
      before.tracks.length === s.tracks.length && !ops.some(op => !op.path.length)) {
    const k = sectionAt(s);
    const old = E.sceneOf(before,k)?.pats, now = E.sceneOf(s,k)?.pats;
    const song = M.transport.mode === 'SONG';
    // queuePattern clamps a rest to pattern zero. Returning to the
    // arrangement at the next bar cancels the pending launch instead.
    if (song && now?.some((p,t) => p === -1 && old?.[t] !== p)) {
      M.flush();
      M.locate({bar:(Math.floor(M.heardSteps()/16)+1) % E.songBars(s)});
    } else s.tracks.forEach((tr,t) => {
      if (old?.[t] === now?.[t] && tr.cur === before.tracks[t].cur) return;
      const p = song ? now?.[t] ?? tr.cur : tr.cur;
      if (tr.patterns[p]) M.queuePattern(t,p);
    });
  }
  if (why === 'undo' || why === 'load' || why === 'redo' ||
      ops.some(op => !op.path.length || (op.path[0] === 'tracks' && op.path.length === 1)))
    obsolete = M.status;
});

const isPlayer = (/** @type {any} */ s, /** @type {number} */ t) => {
  const tr = s.tracks[t];
  return !!tr && tr.mode !== 4 && tr.host?.id !== 'tabletop';
};

/** Pure projection of the song for the Room Session Sheet.
 * @param {any} s @param {number} [posSteps] */
function sessionState(s, posSteps = 0) {
  const bar = Math.max(0, Math.floor((posSteps || 0) / 16));
  const live = s === M.song && A.playing() && M.status !== obsolete ? M.status : null;
  const sections = [];
  let at = 0;
  for (let k = 0; k < (s.sections || []).length; ++k) {
    const sec = s.sections[k], len = (sec.bars || 1) * (sec.repeat || 1);
    const sc = E.sceneOf(s, k);
    const playing = bar >= at && bar < at + len;
    sections.push({
      k, name: sc?.name || String(k + 1), bars: sec.bars || 1, repeat: sec.repeat || 1,
      from: at, to: at + len, playing, next: live?.scenePending >= 0 && s.scenes[live.scenePending] === sc, scene: sc,
    });
    at += len;
  }
  const activeSec = sections.find(q => q.playing) || sections[0] || null;
  const T = /** @type {any} */ (window).S88Tabletop;
  const tbl = s.tracks.find(tr => tr.host?.id === 'tabletop')?.host.state;
  const names = tbl && T.namesOf(tbl);
  const players = [];
  for (let t = 0; t < (s.tracks || []).length; ++t) {
    if (!isPlayer(s, t)) continue;
    const tr = s.tracks[t];
    const slot = T?.stands ? T.stands.slotAt(s, t) : -1;
    const body = names?.get(slot) || (tr.patch?.name && tr.patch.name !== 'INIT' ? tr.patch.name : '');
    const secPat = activeSec?.scene?.pats?.[t];
    const current = live?.cur?.[t], pending = live?.queued?.[t];
    const playingPat = live && live.playStep?.[t] >= 0 && tr.patterns[current]
      ? current : secPat ?? -1;
    const queuedPat = tr.patterns[pending] ? pending : -1;
    players.push({
      t, name: tr.name, body, slot, mute: !!tr.mute, solo: !!tr.solo,
      playingPat, queuedPat,
      patterns: (tr.patterns || []).map((/** @type {any} */ p, /** @type {number} */ i) => ({
        p: i, name: p.name || String.fromCharCode(65 + (i % 26)), len: p.len || 16, notes: (p.notes || []).length,
      })),
    });
  }
  return { bar, totalBars: at, activeK: activeSec ? activeSec.k : 0, sections, players };
}

/** Find the current section index at the playhead (or U.arrange.at / 0). @param {any} s @param {number} [k] */
const sectionAt = (s, k) => {
  if (k != null && s.sections[k]) return k;
  const pos = M.heardSteps ? M.heardSteps() : 0;
  const st = sessionState(s, pos);
  return st.activeK;
};

C.defs('session', [
  { id: 'session.open', args: { open: 'bool?' }, writes: [], icon,
    label: () => msg('session-open'), tip: () => msg('session-open-tip'), gen: () => ({ open: true }),
    run(_c, a) {
      const ui = A.roomUi ||= {}, open = a.open == null ? !ui.session : !!a.open;
      if (open === !!ui.session) return C.SAME;
      ui.session = open; return null;
    } },

  { id: 'session.name', args: { k: 'int', value: 'str' }, writes: ['scenes'], icon: 'rename',
    label: () => msg('session-name'), tip: () => msg('session-name-tip'),
    when: (c, a) => !!c.s.sections[a.k] && String(a.value || '').trim().length > 0,
    whyNot: () => msg('session-why-section'),
    gen: c => (c.s.sections.length ? { k: 0, value: 'CHORUS' } : null),
    run(c, a) {
      const sc = E.sceneOf(c.s, a.k);
      const si = sc ? c.s.scenes.indexOf(sc) : -1;
      if (si < 0) return null;
      return [O.set(['scenes', si, 'name'], String(a.value).trim().slice(0, 16))];
    } },

  { id: 'session.switch', args: { t: 'int', p: 'int', k: 'int?' }, writes: ['scenes', 'tracks'], icon,
    label: () => msg('session-switch'), tip: () => msg('session-switch-tip'),
    when: (c, a) => isPlayer(c.s, a.t) && !!c.s.tracks[a.t]?.patterns?.[a.p],
    whyNot: () => msg('session-why-loop'),
    gen: c => {
      const t = c.s.tracks.findIndex((_, i) => isPlayer(c.s, i));
      return t >= 0 ? { t, p: 0 } : null;
    },
    run(c, a) {
      const k = sectionAt(c.s, a.k), sc = E.sceneOf(c.s, k) || c.s.scenes[c.s.curScene]; // (a song with no order has the part that is open)
      const si = sc ? c.s.scenes.indexOf(sc) : -1;
      if (si < 0) return null;
      const ops = [];
      if (sc.pats[a.t] !== a.p) {
        const pats = sc.pats.slice();
        pats[a.t] = a.p;
        ops.push(O.set(['scenes', si, 'pats'], pats));
      }
      if (c.s.tracks[a.t].cur !== a.p) ops.push(O.set(['tracks', a.t, 'cur'], a.p));
      if (A.playing()) {
        const args = { t:a.t, value:a.p, light:true };
        if (!C.when('pattern.queue',args)) return false;
        if (ops.length && !window.S88Doc.dispatch(ops,{label:msg('session-switch')})) return false;
        return C.exec('pattern.queue',args);
      }
      return ops.length ? ops : C.SAME;
    } },

  { id: 'session.record', args: { t: 'int?', name: 'str?', bars: 'int?' }, writes: ['tracks', 'scenes', 'sections', 'automation'], icon: 'rec',
    label: () => msg('session-record'), tip: () => msg('session-record-tip'),
    when: (c, a) => {
      const t = a.t ?? c.t;
      return isPlayer(c.s, t) && c.s.tracks[t].patterns.length < E.PATTERNS_MAX && E.sceneRoom(c.s) && c.s.sections.length < 64;
    },
    whyNot: () => msg('session-why-record'),
    gen: c => {
      const t = c.s.tracks.findIndex((_, i) => isPlayer(c.s, i));
      return t >= 0 ? { t } : null;
    },
    run(c, a) {
      const s = c.s, t = a.t ?? c.t, tr = s.tracks[t];
      const baseK = sectionAt(s);
      const baseSec = s.sections[baseK] || s.sections[0];
      const baseSc = E.sceneOf(s, baseK) || s.scenes[0];
      const bars = Math.max(1, Math.min(16, a.bars || baseSec?.bars || 4));
      const spb = Math.round(16 / (M._internal.DIV_STEPS[tr.div ?? 1] || 1));
      const newPatIdx = tr.patterns.length;
      const newPat = E.newPattern(E.nextPatternName(tr), Math.min(256, bars * spb));
      const sceneId = E.newSceneId(s);
      const sceneName = String(a.name || ('TAKE ' + (s.sections.length + 1))).trim().slice(0, 16);
      const pats = (baseSc?.pats || s.tracks.map(() => 0)).slice();
      pats[t] = newPatIdx;
      const newScene = {
        ...(baseSc ? O.clone(baseSc) : { color: 't0' }),
        id: sceneId,
        name: sceneName,
        pats,
      };
      const newSec = { scene: sceneId, bars, repeat: 1 };
      const insertAt = Math.min(s.sections.length, baseK + 1);
      const ops = [
        O.insert(['tracks', t, 'patterns'], newPatIdx, newPat),
        O.set(['tracks', t, 'cur'], newPatIdx),
        O.insert(['scenes'], s.scenes.length, newScene),
        O.insert(['sections'], insertAt, newSec),
      ];
      // Preparation only. Leave transport, punch and selection alone.
      return ops;
    } },
]);

A.sessionState = sessionState;

})();
