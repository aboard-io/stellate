// STELLATE 88 page: NOTES (it was PATTERN). The piano roll, the drum grid with accents, and the STEPS view, with
// three tools:
//   DRAW (D): drag empty space to draw a note, click a note to remove it, drag a note to move it, its end to
//   lengthen it. Option-drag draws a selection box instead.
//   SELECT (S): click a note to select it, shift-click to add or take it away, drag empty space for a box; drag a
//   selected note to move them all (on the grid, in the scale when snap is on), its end to lengthen them all.
//   SUB (B): drag a box over notes to make a SUB (section 19), a part of the pattern that changes each time it loops;
//   its chain of variants is the strip under the grid. Over a SUB: drag its edges or corners to resize it, inside it to
//   move it. With any tool, its letter tag can be dragged to move it too.
// With a selection: arrows nudge (shift: an octave or a bar), Delete removes, Cmd-A all, Cmd-C, X, V copy, cut and
// paste (at the playhead, or after the selection when stopped), Cmd-D duplicates it after itself, and transpose,
// FLIPPED, BACKWARDS and quantise; the velocity lane sets the selected notes together. The selection is the store's
// (U.roll.sel: indexes into the pattern's notes); every edit is ops.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, L = window.S88L, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops, E = window.S88Edits;
const clamp = Host.clamp, DRUM_LABEL_WIDTH=166;
const { BLACK, audition, rnd, selKey, sel, SHAPES, ZX, ROWH, mangleDsts, dstLabel, laneName, onOp, ML, opOk, mlist, mmax, mmode, mselGet, mselSet, at0, ghostNotes, subsOf, subK, LETTER, subName, SUB_TIP, playingVar, topOf, GRIP, subWant, subGesture, grooveItems, boxStart, boxMove, selDrag, rowsOf, scrollRoll } = window.S88App.notesParts; // (os/app/notes.js)

V.add({ key: 'notes', name: 'NOTES', icon: 'pPattern', tip: 'Write a pattern: piano roll, drum grid or steps', draw });


 
 
 

// the grips of the SUBs on a grid (after its own region, so they take the pointer where they are)
/** @param {CommandCtx} c @param {HiSubGeo} geo */
function subGrips(c, geo) {
  const [cx, cy, cw, ch] = geo.clip, tool = U.roll.tool === 2;
  /** @param {number} x @param {number} y @param {number} w @param {number} h @returns {HiBox | null} */
  const cut = (x, y, w, h) => { const x0 = Math.max(cx, x), y0 = Math.max(cy, y), x1 = Math.min(cx + cw, x + w), y1 = Math.min(cy + ch, y + h); return x1 - x0 >= 2 && y1 - y0 >= 2 ? [x0, y0, x1 - x0, y1 - y0] : null; };
  subsOf(c).forEach((/** @type {Sub} */ u, /** @type {number} */ k) => {
    const b = geo.box(u); if (!b) return;
    const [x, y, w, h] = b.map(Math.round), name = subName(k), e = clamp(Math.floor(Math.min(w, h) / 4), 2, 4);
    /** @param {string} part @param {HiBox} rect @param {CursorName} cursor @param {string} tip @param {boolean} [float] */
    const grip = (part, rect, cursor, tip, float) => { const q = cut(...rect); if (!q) return;
      const moving = part === 'move' || part === 'tag';
      // a SUB over the whole grid in view (every step and row shown): its move grip is the grid's own rect, a control on
      // top of the grid by design (with the SUB tool a click there picks the SUB either way), not one hiding another
      if (part === 'move' && q.every((v, i) => Math.abs(v - geo.clip[i]) < 1)) float = true;
      K.region(...q, { id: 'sub.' + part + k, cursor, float, cmds: moving ? ['sub.move', 'sub.pick'] : ['sub.resize'], tip,
        down: () => { U.roll.sedit = null; },
        move: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag); if (!d.moved) return; const cc = C.ctx(), w2 = subWant(cc, k, part, d, mx, my, geo); U.roll.sedit = Object.assign(w2, { k, drop: moving || !w2.r ? 0 : E.subDrops(cc.pat, k, w2.r) }); /* (no box: nothing it drops) */ },
        up: (mx, my, d) => {
          const ed = U.roll.sedit, cc = C.ctx(), now = subsOf(cc)[k]; U.roll.sedit = null;
          if (!d || !d.moved) { C.exec('sub.pick', { k }); return; }
          if (!ed || !ed.r || !now) return;
          if (!E.sameRect(ed.r, ed.want)) { const w2 = ed.want, inside = w2.s >= 0 && w2.s + w2.len <= cc.pat.len && w2.lo >= 0 && w2.hi <= topOf(cc); Host.say(inside ? 'Stopped at the next SUB. SUBs cannot overlap' : 'Stopped at the edge of the pattern'); }
          if (E.sameRect(ed.r, now)) return;
          if (moving) C.exec('sub.move', { k, s: ed.r.s, lo: ed.r.lo }); else C.exec('sub.resize', Object.assign({ k }, ed.r));
        } }); };
    if (tool) {
      grip('move', [x, y, w, h], 'hand', 'Drag to move ' + name + '. Click to show its chain');
      grip('l', [x - e, y + e, 2 * e, h - 2 * e], 'ew', 'Drag to change where ' + name + ' starts', true);
      grip('r', [x + w - e, y + e, 2 * e, h - 2 * e], 'ew', 'Drag to change where ' + name + ' ends', true);
      if (geo.rows) {
        grip('t', [x + e, y - e, w - 2 * e, 2 * e], 'ns', 'Drag to change the rows ' + name + ' covers', true);
        grip('b', [x + e, y + h - e, w - 2 * e, 2 * e], 'ns', 'Drag to change the rows ' + name + ' covers', true);
        for (const [p, px, py] of /** @type {[string, number, number][]} */ ([['tl', x, y], ['tr', x + w, y], ['bl', x, y + h], ['br', x + w, y + h]])) grip(p, [px - e, py - e, 2 * e, 2 * e], 'cross', 'Drag to resize ' + name, true);
      }
    } else {
      const tw = Math.ceil(G.tw(LETTER(u.sel || 0), 'small')) + 6;
      if (w > tw + 2 && h > 10) grip('tag', [x + 1, y + 1, tw, 10], 'hand', 'Drag to move ' + name + '. Click to show its chain');
    }
  });
}
// a SUB's handles (on hover, with the SUB tool) and the box it is becoming (a drag), drawn on its grid
/** @param {CommandCtx} c @param {number} k @param {HiBox} b @param {boolean} rows */
function subHandles(c, k, b, rows) {
  const [x, y, w, h] = b.map(Math.round), dragging = K.drag && GRIP.test(K.drag.h.id);
  if (U.roll.tool === 2 && !dragging && K.over(x - 5, y - 5, w + 10, h + 10)) {
    const pts = rows ? [[x, y], [x + w / 2, y], [x + w, y], [x, y + h / 2], [x + w, y + h / 2], [x, y + h], [x + w / 2, y + h], [x + w, y + h]] : [[x, y + h / 2], [x + w, y + h / 2]];
    for (const [px, py] of pts) { G.fill(Math.round(px) - 3, Math.round(py) - 3, 6, 6, 'white'); G.frame(Math.round(px) - 3, Math.round(py) - 3, 6, 6, 'black'); }
  }
  if (K.isHover('sub.tag' + k)) G.frame(x + 1, y + 1, Math.ceil(G.tw(LETTER(subsOf(c)[k].sel || 0), 'small')) + 6, 10, 'white');
}
/** @param {CommandCtx} c @param {HiBoxOf} box */
function subPreview(c, box) {
  const ed = U.roll.sedit; if (!ed || !ed.r || !K.drag || !GRIP.test(K.drag.h.id)) return;
  const b = box(ed.r); if (!b) return;
  const [x, y, w, h] = b.map(Math.round); band(x, y, x + w - 1, y + h - 1);
  if (ed.drop) { const s = 'DROPS ' + ed.drop + (ed.drop > 1 ? ' NOTES' : ' NOTE'), tw = Math.ceil(G.tw(s, 'small')) + 6; G.fill(x + 1, y + h - 11, tw, 10, 'rec'); K.label('sub.drop', x + 2, y + h - 6, tw - 2, s, 'white', 'small'); }
}
// the SUBs on a grid: box(u) -> [x, y, w, h] or null (not in view). The one whose chain shows is framed in amber; the
// variant playing, when it is not the one shown, is drawn as outlines
/** @param {CommandCtx} c @param {HiBoxOf} box @param {((nt: HiNote) => HiBox | null) | null} noteBox @param {boolean} [rows] */
function drawSubs(c, box, noteBox, rows = true) {
  const kk = subK(c);
  subsOf(c).forEach((/** @type {Sub} */ u, /** @type {number} */ k) => {
    const b = box(u); if (!b) return;
    const [x, y, w, h] = b.map(Math.round), on = k === kk;
    G.alpha(on ? 0.14 : 0.07); G.fill(x, y, w, h, 'amber'); G.alpha(1);
    G.frame(x, y, w, h, on ? 'amber' : 'amberDk'); if (on) G.frame(x + 1, y + 1, w - 2, h - 2, 'amberDk');
    const tag = LETTER(u.sel || 0), tw = Math.ceil(G.tw(tag, 'small')) + 6;
    if (w > tw + 2 && h > 10) { G.fill(x + 1, y + 1, tw, 10, on ? 'amber' : 'amberDk'); K.label('sub.tag' + k, x + 2, y + 6, tw - 2, tag, 'ink', 'small', 'center'); }
    const pv = playingVar(c, k);
    if (pv != null && pv !== (u.sel || 0) && noteBox) for (const nt of /** @type {HiNote[]} */ (E.variantNotes(c.pat, k, pv))) { const nb = noteBox(nt); if (nb) G.frame(.../** @type {HiBox} */ (nb.map(Math.round)), 'amber'); }
    subHandles(c, k, b, rows);
  });
  subPreview(c, box);
}
// the strip under the grid: the SUBs, then the chain of the one picked (a cell a variant, as wide as its repeats, the
// shown one lit, the one playing marked), its repeats, add, copy, delete, plain notes
/** @param {CommandCtx} c @param {number} x0 @param {number} y0 @param {number} w */
function subStrip(c, x0, y0, w) {
  const k = subK(c); if (k < 0) return;
  const u = /** @type {Sub} */ (subsOf(c)[k]), sel0 = u.sel || 0, col = G.TRACK[U.track % 8];
  G.fill(x0, y0 - 2, w, 22, 'g11');
  const f = K.flow(x0, y0, 3);
  // Leave room for all sixteen letters even with eight boxes on the roll.
  const compact=subsOf(c).length>4, chip=compact?21:44;
  subsOf(c).forEach((q,j) => K.button('sub.k' + j, f.take(chip), y0, chip, 18, {
    cmd:'sub.pick',args:{k:j},label:compact?String(j+1):subName(j),font:'small',col:'amber',ink:'ink'
  }));
  const rw = (u.panel ? 25 : 0) + 96 + 3 + 22 * 3 + 3 * 3 + 90, cx = f.x + 4, cw = x0 + w - rw - cx - 6, tot = u.vars.reduce((a, v) => a + v.rep, 0);
  // the cells: as wide as their repeats when that fits, else all alike
  const unit = Math.min(24, (cw - 2 * u.vars.length) / tot), even = unit < 12, eachW = (cw - 2 * u.vars.length) / u.vars.length;
  const widths = u.vars.map(v => Math.floor(even ? eachW : v.rep * unit)), xs = /** @type {number[]} */ ([]);
  let x = cx; widths.forEach(ww => { xs.push(x); x += ww + 2; });
  const position = window.S88App.subPosition(c,k), pv = position?.index, drag = K.drag && K.drag.h && /^sub\.v/.test(K.drag.h.id) ? K.drag : null;
  const slotAt = (/** @type {number} */ mx) => { let to = u.vars.length - 1; for (let i = 0; i < xs.length; ++i) if (mx < xs[i] + widths[i]) { to = i; break; } return to; };
  u.vars.forEach((v, i) => {
    const vx = xs[i], ww = widths[i], id = 'sub.v' + i, shown = i === sel0;
    K.bevel3(vx, y0, ww, 18, K.isDrag(id), shown ? col + 'l' : pv === i ? 'play' : 'g12');
    if (position?.index === i) {
      G.fill(vx + 1,y0 + 12,ww - 2,5,'black');
      G.fill(vx + 1,y0 + 13,Math.ceil((ww - 2)*position.repeat/position.count),4,'play');
    }
    const lab = LETTER(i) + (v.rep > 1 && ww >= 30 ? ' x' + v.rep : '');
    K.label(id + '.l', vx + 2, y0 + 8, ww - 4, lab, 'ink', 'small', 'center');
    K.region(vx, y0, ww, 18, { id, cursor: 'finger', cmds: ['sub.show', 'sub.moveVar'], tip: C.tipOf('sub.show', { k, v: i }), down: () => {},
      up: (mx, my, d) => { if (!d || !d.moved) { C.exec('sub.show', { k, v: i }); return; } const to = slotAt(mx); if (to !== i) C.exec('sub.moveVar', { k, v: i, to }); } });
  });
  if (drag && drag.moved) { const i = +drag.h.id.slice(5), to = slotAt(K.mouse.x); if (to !== i && xs[to] != null) G.fill(to > i ? xs[to] + widths[to] : xs[to] - 2, y0 - 1, 2, 20, 'white'); }
  const g = K.flow(x0 + w - rw, y0, 3);
  if (u.panel) K.button('sub.source', g.take(22), y0, 22, 18, { cmd: 'spl.recall', args: { k }, label: '' });
  K.field('sub.rep', g.take(96), y0, 96, 18, Object.assign(C.bind('sub.rep', { k, v: sel0 }), { label: 'REPEATS', min: 1, max: E.REP_MAX, def: 1 }));
  K.button('sub.add', g.take(22), y0, 22, 18, { cmd: 'sub.addVar', args: { k }, label: '' });
  K.button('sub.dup', g.take(22), y0, 22, 18, { cmd: 'sub.dupVar', args: { k }, label: '' });
  K.button('sub.del', g.take(22), y0, 22, 18, { cmd: 'sub.delVar', args: { k, v: sel0 }, label: '' });
  K.button('sub.plain', g.take(90), y0, 90, 18, { cmd: 'sub.dissolve', args: { k }, font: 'small', label: C.labelOf('sub.dissolve',{k}) });
}

/** @param {Rect} r */
function draw(r) {
  const tr = V.tr(), p = /** @type {HiPattern} */ (V.pattern()), drum = V.drum(), mono = V.mono(), ctx = C.ctx();
  if (U.roll.selKey !== selKey(ctx)) { U.roll.sel = []; U.roll.selKey = selKey(ctx); }
  const panel = window.S88App.scriptPanel(), own = G.TRACK[U.track % 8];
  const app=window.S88App, t=U.track, pattern=ctx.p, places=app.patternPlaces(M.song,t,pattern);
  const {origin,copy,back}=app.patternFocus(places,t,pattern);
  const uses=places.length, title=uses ? uses+' USE'+(uses===1?'':'S') : 'PLACE…';
  const variation=origin && !copy ? app.variation(origin.k,t) : null;
  const chooseSection=(share=false)=>{
    const rows=share ? app.patternDestinations(M.song,t,pattern) : app.placeItems(places,t,true);
    const list=rows.map(it=>({...C.itemOpts(it.cmd,it.args),...it}));
    const items=/** @type {MenuItem[]} */ ([{sep:true,label:share?'SHARE NOTES WITH ONE SECTION':'COPY NOTES FOR ONE SECTION'},...list]);
    K.openMenu(share?'pat.share':'pat.copyFor',clamp(K.mouse.x-134,r.x+4,r.x+r.w-272),r.y+23,268,items,-1,i=>{
      const it=items[i]; if (it?.cmd) C.exec(it.cmd,it.args);
    },undefined,share?'cell.set':'cell.copyNotes');
  };
  // ---- the header: this track's patterns as its views; the section these notes came from, where they play, every
  // pattern, the script tools, new and copy; the rest (delete, clear) under MORE
  /** @type {any[]} */
  const actions = [
    back && { id: 'pat.arrange', ...back, font: 'small', w: 88 },
    copy ? { id: 'pat.copyHere', ...copy, font: 'small', w: 132 } : variation && { id: 'pat.vary', ...variation, font: 'small', w: 100 },
    { id: 'pat.uses', cmd: 'menu.places', label: title, font: 'small', menuW: 268, col: 'amber', ink: 'ink', on: uses > 1, w: 76, menu: () => {
      const items=/** @type {MenuItem[]} */ ([]);
      if (copy) items.push(copy);
      if (uses) items.push({label:'COPY NOTES FOR…',icon:'dup',act:()=>chooseSection(),tip:'Make a private pattern for one section'});
      if (uses<M.song.sections.length) items.push({label:'USE IN…',icon:'pPattern',act:()=>chooseSection(true),tip:'Share these notes with one more section. Later edits play in both.'});
      items.push({cmd:'section.add',label:'ADD SECTION',hint:'4 BARS · ALL UNMUTED'});
      const vary=app.variation(origin?.k ?? (uses===1 ? places[0].k : undefined),t);
      if (vary) items.push(vary);
      if (uses) items.push({sep:true,label:'SHOW IN ARRANGE'},...app.placeItems(places,t,false));
      else items.push({cmd:'go.arrange',label:'OPEN ARRANGE',hint:'NO USES'});
      return items;
    } },
    { id: 'pat.all', cmd: 'menu.patterns', label: '', icon: 'caret', menuW: 204, w: 24,
      menu: () => tr.patterns.map((q,i)=>({cmd:'pattern.launch',args:{i},label:(i+1)+'  '+q.name,hint:q.len+' STEPS',on:pattern===i})) },
    panel ? { id: 'pat.spl', cmd: 'spl.panel', label: 'CLOSE', icon: null, tip: 'Close without changing the notes', w: 54 }
      : { id: 'pat.spl', cmd: 'spl.tools', label: 'TOOLS', icon: null, menuW: 178, menu: app.panelItems, w: 54 },
    { id: 'pat.new', cmd: 'pattern.new', label: '', w: 26 },
    { id: 'pat.dup', cmd: 'pattern.dup', label: '', w: 26 },
    { id: 'pat.del', cmd: 'pattern.delete', label: '', w: 26 },
    { id: 'pat.init', cmd: 'pattern.clear', label: '', w: 26 },
  ].filter(Boolean);
  // the tabs that fit beside them, the selected one always among them (the caret lists every pattern)
  const shown = actions.slice(0, 5), room = r.w - 8 - (38 + Math.min(180, Math.ceil(G.tw('NOTES', 'title'))) + 12) - shown.reduce((n, a) => n + a.w + 4, 0) - (actions.length > shown.length ? 64 : 0) - 12;
  const tabWidth = (/** @type {number} */ i) => Math.max(34, Math.ceil(G.tw(tr.patterns[i].name)) + 16);
  let first = clamp(pattern, 0, tr.patterns.length - 1), spare = room - tabWidth(first);
  while (first > 0 && spare >= tabWidth(first - 1) + 2) { first--; spare -= tabWidth(first) + 2; }
  const views = [];
  for (let i = first, used = -2; i < tr.patterns.length; i++) {
    const w = tabWidth(i); if ((used += w + 2) > room) break;
    const queued = M.trackState && M.trackState[U.track] && M.trackState[U.track].queued === i;
    views.push({ id: 'pat.' + i, cmd: 'pattern.launch', args: { i }, w, on: pattern === i || !!(queued && Math.floor(K.now() / 200) % 2) });
  }
  const c = V.header(r, 'NOTES', 'pPattern', { col: G.tc(U.track, 'd'), views, viewCol: own, actions });
  K.owner(own); // (the page is this track's: what is lit is its colour)

  // ---- the one row of tools: DRAW, SELECT and SUB, the pattern's name, length and step, the view, the fold, snap;
  // from the right: MORE (the fold: the mangles, the track's feel, transpose, FOLLOW, the lane's tools) and the zoom
  const ty = c.y, f = K.flow(c.x + 6, ty, 5), H = K.H, more = K.isMore('notes.tools');
  K.button('roll.draw', f.take(54), ty, 54, H, { cmd: 'roll.draw' });
  K.button('roll.sel', f.take(70), ty, 70, H, { cmd: 'roll.select' });
  K.button('roll.sub', f.take(46), ty, 46, H, { cmd: 'roll.sub' });
  K.textField('pat.name', f.take(60), ty, 60, H, Object.assign(C.bind('pattern.name'), { max: 10, elide: true }));
  K.field('pat.len', f.take(76), ty, 76, H, C.bind('pattern.len'));
  K.pick('pat.div', f.take(80), ty, 80, H, /** @type {PickOpts} */ (Object.assign(C.bind('track.div'), { short: (/** @type {number} */ v) => D.DIVS[v].replace(' ', '') }))); // (its label: its short, STEP)
  if (!drum) {
    if (mono) { const vx = f.take(126); K.tabs('pat.view', vx, ty, 126, H, [0, 1].map(v => ({ id: 'pat.view.' + v, cmd: 'notes.view', args: { v } }))); }
    if (U.roll.view === 2) {
      K.button('pat.abc', f.take(56), ty, 56, H, { cmd: 'notes.abc', label: 'ABC', font: 'small' });
    } else if (!mono || U.roll.view === 0) {
      K.pick('pat.fold', f.take(94), ty, 94, H, Object.assign(C.bind('roll.fold'), { label: 'FOLD', menuW: 116, def: 0, short: (/** @type {number} */ v) => D.FOLDS[v].slice(0, 3) }));
      if (!mono) K.pick('pat.chord', f.take(94), ty, 94, H, C.bind('roll.chord',{}, {label:undefined,menuW:188,def:0}));
    }
    K.button('pat.snap', f.take(24), ty, 24, H, { cmd: 'track.snap', label: '' });
    K.button('pat.staff', f.take(24), ty, 24, H, { cmd: 'notes.view', args: { v: U.roll.view === 2 ? 0 : 2 }, label: '', icon: 'chord', on: U.roll.view === 2 });
  }
  let rx = c.x + c.w - 4 - 44;
  K.more('notes.tools', rx, ty + 2, 44, { tip: 'Show the mangles, the feel, transpose, FOLLOW and the lane tools' });
  const zf = K.flow(rx -= 4 * 21 + 3, ty, 1);
  K.button('roll.zxo', zf.take(20), ty, 20, H, { cmd: 'roll.zoom', label: '', args: { axis: 'x', d: -1 } });
  K.button('roll.zxi', zf.take(20), ty, 20, H, { cmd: 'roll.zoom', label: '', args: { axis: 'x', d: 1 } });
  K.button('roll.zyo', zf.take(20), ty, 20, H, { cmd: 'roll.zoom', label: '', args: { axis: 'y', d: -1 } });
  K.button('roll.zyi', zf.take(20), ty, 20, H, { cmd: 'roll.zoom', label: '', args: { axis: 'y', d: 1 } });

  // ---- a second row only when there is something on it: a script's scope, a singing track's WORDS (and the word
  // picked: its sounds, where they came from, how early, SAY IT AS), the pattern's mangles, or the fold, opened
  const sy = ty + 24, hasRow = !!panel || W.shows(tr) || !!p.mangles?.length || more;
  let strip = 0;
  if (panel) {
    const scope = panel.study ? 'Study' : panel.selection ? sel(ctx).length + ' selected' : 'Whole pattern';
    const choices=app.panelScope(panel);
    K.elide('pat.scope',c.x+6,sy+9,choices.length?114:c.w-250,choices.length?scope:scope+'   ·   Choose Close to return to the lanes.','ink','ui');
    choices.forEach((choice,i)=>{
      const id='pat.scope'+i, left=c.x+124+112*i;
      if (choice.cmd==='menu.places') K.menuButton(id,left,sy,110,H,{...choice,font:'small',menuW:268,items:app.panelPlaces});
      else K.button(id,left,sy,110,H,{...choice,font:'small'});
    });
  } else if (hasRow) {
    const feelW = more ? 82 * 2 + 70 + 70 + (drum ? 0 : 48 + 124) + 5 * 4 + 6 : 0, sw = c.w - feelW;
    const wbw = W.shows(tr) ? W.bar(c.x, sy, sw) : 0;
    if (wbw < sw) strip = mangleStrip(tr, p.mangles, c.x + wbw, sy, sw - wbw, {}, /** @type {any} */ ({ wide: c.w - wbw }));
    if (more) { // the track's feel (HUMAN and LATE: the engine's humanize and groove, and the grooves), and transpose
      const g = K.flow(c.x + sw + 6, sy, 4);
      K.control('pat.human', g.take(82), sy, 82, H, 'track.human');
      K.control('pat.late', g.take(82), sy, 82, H, 'track.groove');
      K.menuButton('pat.groove', g.take(70), sy, 70, H, { cmd: 'menu.groove', menuW: 200, items: () => grooveItems() });
      // the rhythm cube (docs/CUBE.md part two): its panel beside the notes (the row's place, every place its bar, the feel)
      K.button('pat.cube', g.take(70), sy, 70, H, { cmd: 'rhythm.show', icon: null });
      if (!drum) { K.button('pat.tdn', g.take(22), sy, 22, H, { cmd: 'notes.transpose', args: { d: -1 }, label: '' }); K.button('pat.tup', g.take(22), sy, 22, H, { cmd: 'notes.transpose', args: { d: 1 }, label: '' }); }
      // FOLLOW: amber when the chords move the notes; OFF in red (the menu has FOLLOW, KEEPING THE SOUND)
      if (!drum) { const fo = tr.follow || 'DEGREE', on = fo !== 'OFF';
        K.menuButton('pat.follow', g.take(120), sy, 120, H, { cmd: 'menu.follow', label: 'FOLLOW ' + V.FOLLOW_SHORT[Math.max(0, V.FOLLOWS.indexOf(fo))], icon: 'chord', on, col: 'amber', ink: 'ink', inkOff: 'recDk', font: 'small', menuW: 210,
          tip: tr.name + (on ? ' follows the chords: ' + fo : ' does not follow the chords'), items: () => V.followItems(U.track) }); }
    }
  }
  const gridSteps=E.gridLength(p,drum);
  const vis = Math.max(1, Math.ceil(gridSteps / ZX[U.roll.zx]));
  if (U.course.target?.pending) U.roll.xs = U.course.target.at - Math.floor(vis/2);
  if (U.help.tut) U.roll.xs=window.S88App.help.noteScroll(U.roll.xs,vis);
  U.roll.xs = clamp(U.roll.xs, 0, Math.max(0, gridSteps - vis));
  const subH = !panel && subsOf(ctx).length ? 24 : 0;
  const score = !panel && !U.course.lanes && window.S88App.courseScore();
  const rc = !panel && U.roll.rhythm ? Math.min(280, Math.round(c.w * 0.32)) : 0; // (the rhythm cube's panel, at the right)
  const gx = c.x, gy = hasRow ? sy + 24 + strip : sy, gw = c.w - (panel ? 236 : 0) - rc, lowerH = panel ? 0 : score ? 160 : [116, 156, 206][U.roll.lz] || 116, gh = c.h - (gy - c.y) - lowerH - 6 - subH, xs = U.roll.xs;
  // the scroll bars (the machine's, K.scrollbar): the piano roll's rows down its right (the lanes keep that width free,
  // so their steps stay under the roll's), the steps along the foot of the grid when they do not all show
  const isStaff = !drum && U.roll.view === 2;
  const SB = K.SB(), rows = !drum && !isStaff && !(mono && U.roll.view === 1), rr = rows ? SB + 2 : 0, hb = !isStaff && vis < gridSteps ? SB + 2 : 0;
  const steps = drum ? drumGrid(tr, p, gx, gy, gw - rr, gh - hb, xs, vis)
    : isStaff ? staffView(tr, p, gx, gy, gw, gh)
    : !rows ? stepView(tr, p, gx, gy, gw - rr, gh - hb, xs, vis)
    : roll(tr, p, gx, gy, gw - rr, gh - hb, xs, vis);
  if (hb) stepsBar = K.scrollbar('roll.sbx', steps.x, gy + gh - SB, steps.w, SB, { pos: xs, view: vis, total: gridSteps, cmd: 'roll.scrollx', area: { x: steps.x, y: gy, w: steps.w, h: c.y + c.h - gy }, // (the lanes under it go along)
    set: v => C.exec('roll.scrollx', { by: v - U.roll.xs }), tip: 'Scroll along the pattern' });
  else stepsBar = null;
  if (subH) subStrip(C.ctx(), gx, gy + gh + 6, gw);
  if (panel) V.scriptPreview(panel, c.x + c.w - 230, sy, 230, c.h - 28);
  else if (score) V.courseStaff(score,gx,gy+gh+6+subH,gw);
  else lower(tr, p, gx, gy + gh + 6 + subH, gw, lowerH, xs, vis, rr);
  K.owner(null);
  if (rc) { rhythmPanel(c.x + c.w - rc + 6, gy, rc - 6, c.y + c.h - gy - 4); K.owner(null); }
}

// ======================================================================= ABC 2.2 Engraved Staff View (Phase 5)
/** @param {Track} tr @param {Pattern} p @param {number} x @param {number} y @param {number} w @param {number} h */
function staffView(tr, p, x, y, w, h) {
  const Abc = /** @type {any} */ (window).S88Abc;
  const ctx = C.ctx();
  G.well(x, y, w, h, 'face');
  G.frame(x, y, w, h, 'bdr');
  if (!Abc) {
    K.label('staff.err', x + 12, y + 20, w - 24, 'ABC notation engine not loaded', 'inkDim', 'ui');
    return { x, w };
  }
  const playStep = V.playing() ? window.S88App.playStep(U.track) : -1;
  const selArr = sel(ctx);
  const eng = Abc.engrave(p, {
    width: Math.max(320, w - 8),
    height: Math.max(120, h - 8),
    bpm: M.song.bpm || 120,
    key: M.song.key || 0,
    minor: String(M.song.scale || '').toLowerCase().includes('min') || Number(M.song.scale) === 1,
    fg: 'ink',
    muted: 'inkDim',
    accent: 'amber',
    selected: selArr,
    playStep: playStep ?? -1,
  });
  G.clip(x + 2, y + 2, w - 4, h - 4);
  const ox = x + 4, oy = y + 4;
  // Live playhead cursor on active system
  if (playStep != null && playStep >= 0) {
    const pos = eng.stepToX(playStep);
    if (pos) {
      G.alpha(0.28); G.fill(Math.round(ox + pos.x - 5), Math.round(oy + pos.topY - 8), 10, Math.round(pos.botY - pos.topY + 16), 'amber'); G.alpha(1);
      G.fill(Math.round(ox + pos.x), Math.round(oy + pos.topY - 8), 2, Math.round(pos.botY - pos.topY + 16), 'amber');
    }
  }
  if (!/** @type {any} */ (window).abc2svg) window.S88Host.script('vendor/abc2svg-1.js'); // (the SVG button's engraver, brought in with the staff)
  G.scoreOps(ox, oy, eng.ops, { ink: 'ink', inkDim: 'inkDim', amber: 'amber' });
  // Header badge inside score card: key, clef & abc2svg classical SVG export
  K.label('staff.meta', x + w - 188, y + 13, 118, (eng.clef || 'treble').toUpperCase() + ' · KEY ' + (eng.keySig || 'C'), 'inkDim', 'small', 'right');
  K.button('staff.svg', x + w - 66, y + 4, 58, 18, { label: 'SVG', icon: null, font: 'small', tip: 'Export classical engraved SVG score via abc2svg',
    click: () => {
      const r = Abc.renderAbc2Svg(eng.abc, { width: 900 });
      const Host = window.S88Host;
      if (Host && Host.exportFile && r && r.svg) {
        const bytes = new TextEncoder().encode(r.svg);
        let b64 = '';
        for (let i = 0; i < bytes.length; ++i) b64 += String.fromCharCode(bytes[i]);
        Host.exportFile((p.name || 'score').replace(/[^a-z0-9_-]/gi, '_') + '.svg', typeof btoa === 'function' ? btoa(b64) : '', 'image/svg+xml');
        Host.say('EXPORTED ' + r.engine.toUpperCase() + ' SCORE SVG');
      }
    } });
  // Clickable noteheads: click to select & audition, vertical drag to change pitch (one undo)
  for (const hit of eng.hits) {
    const hx = Math.round(ox + hit.x), hy = Math.round(oy + hit.y), hw = Math.max(10, Math.round(hit.w)), hh = Math.max(10, Math.round(hit.h));
    if (hy + hh < y + 2 || hy > y + h - 2) continue;
    K.region(hx, hy, hw, hh, {
      id: 'staff.n.' + hit.idx,
      cursor: 'ns',
      tip: M.noteName(hit.pitch) + ' · Click to select & hear, drag up or down to change pitch',
      down: () => {
        U.roll.sel = [hit.idx];
        U.roll.selKey = selKey(ctx);
        audition(U.track, hit.pitch);
        if (K.drag) /** @type {any} */ (K.drag).staff = { startPitch: hit.pitch, lastPitch: hit.pitch, y0: K.mouse.y };
      },
      move: (_mx, my) => {
        const st = K.drag && /** @type {any} */ (K.drag).staff;
        if (!st) return;
        const delta = Math.round((st.y0 - my) / Math.max(4, hit.sp * 0.5));
        const np = clamp(st.startPitch + delta, 12, 115);
        if (np !== st.lastPitch) {
          st.lastPitch = np;
          C.exec('note.move', { idx: [hit.idx], ds: 0, dn: np - (p.notes[hit.idx] ? p.notes[hit.idx].n : hit.pitch) }, { merge: 'staff.drag.' + hit.idx });
          audition(U.track, np);
        }
      },
    });
  }
  G.unclip();
  return { x, w };
}
// ======================================================================= the rhythm cube's panel (docs/CUBE.md part two)
// The row's bar as a place in the rhythm cube: DENSITY across, SYNCOPATION up, TURN going back (wrapped), each place in
// FRAMES drawn as the bar it makes; the point where the row's bar stands; drag it and the bar is rewritten, one undo a
// drag. Its path is the row bar by bar (a place a bar): REC and a drag, or WANDER, a density sweep, lay one over the
// bars. Under it the feel: each step's timing (above the line late, under it early) and its level, the notes' own; a
// feel's curve over them while its button is under the mouse
const RS = { key: '', at: [0, 0, 0] }; // (the place last set: it stands while the row's bar is the one it made)
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function rhythmPanel(x, y, w, h) {
  const app = window.S88App, RH = window.S88Rhythm, c = C.ctx(), drum = V.drum(), rw = app.rhythmRow(c), key = rw.row + ':' + rw.n + ':' + rw.hits.join(',') + ':' + U.track + ':' + c.p;
  if (RS.key !== key) { RS.key = key; RS.at = app.rhythmPlace(c, {}).at.slice(); }
  const pad = drum ? { pad: rw.row } : { n: rw.row }, rowName = drum ? 'PAD ' + (rw.row + 1) : M.noteName(rw.row);
  const said = rowName + ' · ' + rw.hits.length + ' IN ' + rw.n, title = G.tw('RHYTHM · ' + said, 'ui') <= w - 96 ? 'RHYTHM · ' + said : said; // (RHYTHM goes first where the whole does not fit)
  const r = K.panel(x, y, w, h, title, { icon: 'steps', right: 66, own: G.TRACK[U.track % 8] }); // (the track's cube: its colour, HIG 13)
  K.menuButton('pat.rmenu', x + w - 64, y + 2, 62, 14, { cmd: 'menu.rhythm', label: 'MORE', icon: null, font: 'small', menuW: 230, flat: true,
    items: () => app.rhythmItems(C.ctx()).map(it => 'cmd' in it ? /** @type {MenuItem} */ (Object.assign(C.itemOpts(it.cmd, it.args), it, { icon: null })) : /** @type {MenuItem} */ ({ sep: true, label: it.head })) });
  const fh = Math.min(96, Math.round(r.h * 0.3)), ch = r.h - fh - 6, want = RS.at.slice();
  const put = (/** @type {number} */ a) => (/** @type {number} */ v, /** @type {string | undefined} */ mg) => { want[a] = v;
    C.exec('rhythm.make', Object.assign({ x: want[0], y: want[1], z: want[2] }, pad), mg ? { merge: mg } : {});
    const now = app.rhythmRow(C.ctx()); RS.key = now.row + ':' + now.n + ':' + now.hits.join(',') + ':' + U.track + ':' + c.p; RS.at = want.slice(); };
  const pb = (/** @type {number} */ a) => ({ get: () => RS.at[a], set: (/** @type {number} */ v) => put(a)(v, undefined), min: 0, max: 127, cmd: 'rhythm.make', args: Object.assign({ x: RS.at[0], y: RS.at[1], z: RS.at[2] }, pad), put: put(a) });
  // its path: the row bar by bar (A.rhythmPath), made by REC and a drag or WANDER (a density sweep); playing, the bar now
  const rp = app.rhythmPath(c), n0 = Math.max(1, rw.n), ps = rp && V.playing() ? app.playStep(U.track) : null, lv = rp && ps != null ? rp.places[Math.floor(ps / rp.bar) % rp.bars] : null;
  K.cube('pat.rc', r.x, r.y, r.w, ch, { dims: [5, 3, 4], wrap: [false, false, true], axes: ['HITS', 'SYNC', 'TURN'], view: 'frames', views: ['frames', 'wire', 'slices', 'ribbon'],
    fmt: [v => RH.density(v, n0) + ' OF ' + n0, v => Math.round(v / 127 * 100) + '%', v => RH.turnOf(v, n0) + (RH.turnOf(v, n0) === 1 ? ' STEP' : ' STEPS')],
    paths: rp ? [{ places: rp.places, loop: 0, name: 'BAR BY BAR', live: lv ? [lv.x, lv.y, lv.z] : null }] : [], record: { cmd: 'rhythm.path', args: pad }, wander: { cmd: 'rhythm.path', args: Object.assign({ sweep: true }, pad) },
    read: (px, py, pz) => { const b = app.rhythmBar(c, [px, py, pz]), set = new Set(b.hits), n = Math.max(1, b.n);
      return { label: b.hits.length + ' IN ' + n, wave: q => set.has(Math.min(n - 1, Math.floor(q * n))) && (q * n) % 1 < 0.55 ? 0.9 : -0.9 }; },
    point: [pb(0), pb(1), pb(2)] });
  feelCurve(c, rw, r.x, r.y + ch + 6, r.w, fh, RH);
}
/** the row's feel: each step's offset as a curve (late above the line), its level as a bar; a feel's under the mouse
 * @param {CommandCtx} c @param {{ row: number, hits: number[], n: number }} rw @param {number} x @param {number} y @param {number} w @param {number} h @param {S88RhythmApi} RH */
function feelCurve(c, rw, x, y, w, h, RH) {
  const n = Math.max(1, rw.n), bh = 14, gh = h - bh - 4, notes = c.pat.notes.filter(q => q.n === rw.row && q.s < n), mid = y + Math.round(gh / 2), sx = (/** @type {number} */ i) => x + 2 + (i + 0.5) * (w - 4) / n;
  G.well(x, y, w, gh, 'well'); G.fill(x + 1, mid, w - 2, 1, 'wellLine2');
  K.label('pat.rf.t', x + 4, y + 6, 60, 'FEEL', 'wellDim', 'small');
  const oy = (/** @type {number} */ o) => clamp(Math.round(mid - o / 50 * (gh / 2 - 3)), y + 2, y + gh - 2);
  for (const q of notes) { const i = Math.round(q.s), vh = Math.round((q.v != null ? q.v : 100) / 127 * (gh / 2 - 3)); G.alpha(0.45); G.fill(Math.round(sx(i)) - 1, y + gh - 1 - vh, 3, vh, 'wellText'); G.alpha(1); }
  const pts = notes.map(q => [sx(Math.round(q.s)), oy(q.o || 0)]).sort((a, b) => a[0] - b[0]);
  if (pts.length > 1) G.poly(pts, 'white', 1, false);
  pts.forEach(p => G.fill(Math.round(p[0]) - 1, Math.round(p[1]) - 1, 3, 3, 'white'));
  const hv = RH.FEELS.findIndex((/** @type {string} */ f, /** @type {number} */ i) => K.isHover('pat.rf' + i));
  if (hv >= 0) { const f = RH.feel(RH.FEELS[hv], RH.FEELS[hv], 0, n), fp = f.off.map((o, i) => [sx(i), oy(o)]); G.alpha(0.9); G.poly(fp, 'amber', 1, false); G.alpha(1); }
  K.region(x, y, w, gh, { id: 'pat.rf.c', cursor: 'arrow', tip: 'The row\'s feel: each note early or late (late above the line) and how loud. Hover a feel to see its curve' });
  const fw = (w - 4 * (RH.FEELS.length - 1)) / RH.FEELS.length;
  RH.FEELS.forEach((/** @type {string} */ f, /** @type {number} */ i) => K.button('pat.rf' + i, Math.round(x + i * (fw + 4)), y + gh + 4, Math.round(fw), bh, { cmd: 'rhythm.feel', args: { a: f }, label: G.tw(f, 'small') + 8 <= fw ? f : ({ STRAIGHT: 'EVEN', SWING: 'SWING', PUSH: 'PUSH', 'LAID BACK': 'LAID', ACCENT: 'ACC' })[f] || f, icon: null, font: 'small', flat: true, face: 'faceLo', inkOff: 'white' }));
}
V.rhythmPanel = rhythmPanel; // (the CUBES studio draws it big)
// the steps' bar drawn last (a trackpad's left and right, a pixel a pixel; before it is drawn, a step a gesture)
/** @type {ScrollbarHandle | null} */
let stepsBar = null;
const stepsWheel = (/** @type {number} */ px) => { if (stepsBar) stepsBar.hwheel(px); else C.exec('roll.scrollx', { by: px > 0 ? 1 : -1 }); };

// ======================================================================= the rubber band: a dashed box on the pixel grid
/** @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 */
function band(x0, y0, x1, y1) {
  const x = Math.round(Math.min(x0, x1)), y = Math.round(Math.min(y0, y1)), w = Math.round(Math.abs(x1 - x0)), h = Math.round(Math.abs(y1 - y0));
  for (let k = 0; k < w; k += 4) { G.fill(x + k, y, Math.min(2, w - k), 1, 'white'); G.fill(x + k, y + h, Math.min(2, w - k), 1, 'white'); }
  for (let k = 0; k < h; k += 4) { G.fill(x, y + k, 1, Math.min(2, h - k), 'white'); G.fill(x + w, y + k, 1, Math.min(2, h - k), 'white'); }
}
// a SUB being drawn: an amber box
/** @param {string} gridId */
function sband(gridId) { const b = U.roll.sband; if (!b || !K.drag || K.drag.h.id !== gridId) return; const x = Math.round(Math.min(b[0], b[2])), y = Math.round(Math.min(b[1], b[3])), w = Math.round(Math.abs(b[2] - b[0])), h = Math.round(Math.abs(b[3] - b[1])); G.frame(x, y, Math.max(2, w), Math.max(2, h), 'amber', 2); }
/** @param {KitDrag} d @param {(ax: number, ay: number, bx: number, by: number) => number[]} inside */
const boxEnd = (d, inside) => { const b = U.roll.band; U.roll.band = null; if (!b) return; C.exec('sel.set', { idxs: inside(Math.min(b[0], b[2]), Math.min(b[1], b[3]), Math.max(b[0], b[2]), Math.max(b[1], b[3])), add: K.mouse.shift }); };


// ======================================================================= the piano roll
// Centre a new study step in the part of the roll above the console. Once
// framed, leave the player free to scroll while exploring that step.
let framedStudy = '', framedNote = '';
// Keep the harmonic reading clear of the finger or pencil.
V.rollHint=(x,y,w,h,mx,my,pitches)=>{
  const text=window.S88App.notesParts.drawHint(pitches);
  const font=G.tw(text,'ui')<=w-20?'ui':'small';
  const width=Math.min(w-8,Math.ceil(G.tw(text,font))+12);
  const left=mx<x+w/2 ? x+w-width-4 : x+4, top=my<y+h/2 ? y+h-20 : y+4;
  G.fill(left,top,width,16,pitches.length?'amber':'paper');
  K.elide('roll.preview',left+6,top+8,width-12,text,'ink',font);
};
/** @param {Track} tr @param {HiPattern} p @param {number} x0 @param {number} y0 @param {number} w @param {number} h @param {number} xs @param {number} vis @returns {{ x: number, w: number }} */
function roll(tr, p, x0, y0, w, h, xs, vis) {
  const s = /** @type {HiSong} */ (M.song), labW = 38, gx0 = x0 + labW, gw = w - labW, sw = gw / vis, gx = gx0 - xs * sw, ctx = C.ctx(), selected = new Set(sel(ctx)), keys = new Set([...selected].map(i=>p.notes[i].n)), words = W.shows(tr);
  const guide=U.help.tut && window.S88App.help.noteGoal();
  const pitch=guide ? guide.pitch : undefined;
  if (pitch!=null && rowsOf(p)?.includes(pitch)===false) U.roll.fold=0;
  const target = U.course.target;
  if (target?.pending && rowsOf(p)?.includes(target.pitch) === false) U.roll.fold = 0;
  const folded = rowsOf(p);
  /** @type {number} */
  let rows;
  /** @type {(r: number) => number | undefined} */
  let noteOfRow;
  /** @type {(n: number) => number} */
  let rowOf;
  const vrows = folded ? Math.max(1, folded.length) : 127;
  const shown = Math.min(vrows, Math.floor(h / ROWH[U.roll.zy]));
  const rh = h / shown;
  const study=window.S88App.studyGuide();
  if (study) for (const pitch of study.keys) keys.add(pitch);
  const lesson = (U.console.open || study) && !folded ? window.S88App.lesson() : null;
  const frame = lesson ? [lesson.name, lesson.at, U.track, ctx.p].join('/') : '';
  if (frame && frame !== framedStudy && p.notes.length) {
    const visible = clamp(Math.floor(((V.consoleTop?.() ?? G.H) - y0) / rh), 1, shown);
    let low = 127, high = 0;
    for (const note of p.notes) { low = Math.min(low, note.n); high = Math.max(high, note.n); }
    U.roll.scroll = Math.round((low + high + visible - 1) / 2) - shown + 1;
  }
  framedStudy = frame;
  if (target?.pending) {
    const visible = clamp(Math.floor(((V.consoleTop?.() ?? G.H) - y0) / rh), 1, shown);
    if (folded) U.roll.fscroll = folded.indexOf(target.pitch) - Math.floor(visible/2);
    else U.roll.scroll = target.pitch + Math.floor(visible/2) - shown + 1;
    target.pending = false;
  }
  const cue=pitch==null?'':[U.help.tut,U.help.step,pitch,shown].join('/');
  if (!K.drag) {
    if (pitch!=null && cue!==framedNote) {
      if (folded) U.roll.fscroll=folded.indexOf(pitch)-Math.floor(shown/2);
      else if (pitch<U.roll.scroll || pitch>=U.roll.scroll+shown) U.roll.scroll=pitch-Math.floor(shown/2);
    }
    framedNote=cue;
  }
  if (folded) {
    U.roll.fscroll = clamp(U.roll.fscroll || 0, 0, Math.max(0, folded.length - shown));
    const off = U.roll.fscroll;
    rows = shown; noteOfRow = r => folded[r + off]; rowOf = (/** @type {number} */ n) => { const i = folded.indexOf(n); return i < 0 ? -1 : i - off; };
  } else {
    U.roll.scroll = clamp(U.roll.scroll, 0, 127 - shown);
    const top = U.roll.scroll + shown - 1;
    rows = shown; noteOfRow = r => top - r; rowOf = n => top - n;
  }
  if (U.help.tut) V.tutorialGrid={x:gx,step:sw,row:n=>y0+rowOf(n)*rh,height:rh};
  const at = (/** @type {number} */ mx, /** @type {number} */ my) => ({ s: clamp(Math.floor((mx - gx) / sw), 0, p.len - 1), r: clamp(Math.floor((my - y0) / rh), 0, rows - 1) });
  const noteAt = (/** @type {number} */ mx, /** @type {number} */ my) => { const { r } = at(mx, my), n = noteOfRow(r), fs = (mx - gx) / sw; return p.notes.findIndex(nt => nt.n === n && fs >= E.noteStart(nt) && fs < E.noteStart(nt) + nt.l); };
  const drawAt=(/** @type {number} */ n)=>window.S88App.notesParts.drawPitches(
    tr.snap && !K.mouse.shift ? M.snapToScale(n,s) : n,ctx.mono);
  const hover=U.roll.chord && !ctx.mono && !U.roll.tool && !K.mouse.alt && !K.drag && !K.menu && !K.dialog &&
    K.over(gx0,y0,gw,h) && noteAt(K.mouse.x,K.mouse.y)<0 ? at(K.mouse.x,K.mouse.y) : null;
  const rootPitch=hover && noteOfRow(hover.r);
  const preview=rootPitch==null ? [] : drawAt(rootPitch);
  for (const n of preview) keys.add(n);
  G.well(x0, y0, w, h, 'well');
  const col = G.TRACK[U.track % 8];
  const pcs = U.roll.fold===2 ? window.S88App.notesParts.chordRows() : null;
  // the scene's home chord (its sequence's first), marked at the left: what the notes follow from
  const pr=window.S88App.notesParts.rollProgression();
  const home=window.S88App.notesParts.chordRows(pr?.chords.slice(0,1) || []);
  const scroll = (/** @type {number} */ d, /** @type {boolean | undefined} */ sh) => C.exec('view.scroll') && scrollRoll(d, folded, shown);
  for (let r = 0; r < rows; ++r) {
    const n = noteOfRow(r), y = y0 + r * rh; if (n == null) continue;
    const inS = M.inScale(n, s), root = ((n - s.key) % 12 + 12) % 12 === 0;
    G.fill(gx0, y, gw, rh, root ? 'well2' : inS ? 'well' : 'black');
    if (pcs?.has(n % 12)) G.fill(gx0, y, 2, rh, 'amber');
    G.fill(gx0, y + rh - 1, gw, 1, n % 12 === 0 ? 'wellLine2' : 'wellLine');
    const blk = BLACK.includes(n % 12);
    G.fill(x0, y, labW - 1, rh, keys.has(n) ? 'amber' : blk ? 'g2' : 'g12'); G.fill(x0, y + rh - 1, labW - 1, 1, 'g6');
    if (home.has(n % 12)) G.fill(x0 + labW - 5, y + 1, 4, Math.max(1, rh - 2), 'amber');
    if (rh >= 9 && (folded || keys.has(n) || n % 12 === 0 || rh >= 12)) K.label('roll.lab' + r, x0 + 3, y + rh / 2, labW - 6, M.noteName(n), !keys.has(n) && blk ? 'white' : 'ink', rh >= 12 ? 'ui' : 'small');
    K.region(x0, y, labW - 1, rh, { id: 'roll.key' + r, cursor: 'finger', cmd: 'keys.play', tip: 'Play ' + M.noteName(n) + (home.has(n % 12) ? ' (in the home chord, ' + window.S88Chords.name(/** @type {Prog} */ (pr).chords[0], s) + ')' : ''),
      down: () => C.exec('keys.play', { n, vel: 100, on: true }), up: () => C.exec('keys.play', { n, on: false }), wheel: (d, sh) => { if (K.mouse.meta) return C.exec('roll.zoom', { axis: 'y', d }); scroll(d, sh); } });
  }
  if (folded && !folded.length) K.label('roll.empty', gx0 + 20, y0 + h / 2, gw - 40, U.roll.fold === 3 ? 'No notes yet: set FOLD to NONE to draw' : 'Nothing to show', 'wellText', 'ui', 'center');
  G.clip(gx0, y0, gw, h);
  for (let st = 0; st <= p.len; ++st) G.fill(gx + st * sw, y0, 1, h, st % 16 === 0 ? 'wellBar' : st % 4 === 0 ? 'wellLine2' : 'wellLine');
  const ps = V.playStep(U.track);
  if (ps != null) { G.alpha(0.35); G.fill(gx + ps * sw, y0, sw, h, 'play'); G.alpha(1); G.fill(gx + ps * sw, y0, 2, h, 'play'); }
  if (hover) for (const n of preview) {
    const r=rowOf(n);
    if (r>=0 && r<rows) G.frame(gx+hover.s*sw+1,y0+r*rh+1,Math.max(2,sw-2),rh-2,'amber');
  }
  // what the mangles make of it: ghost notes, outlined (the engine's own render when it has one)
  const panel = window.S88App.scriptPanel();
  const gn = panel ? panel.ghosts : p.mangles.some(m => m.on) ? ghostNotes(U.track, V.patternIndex(U.track)) : null, hide = (/** @type {Note} */ nt) => (p.subs || []).some(u => (u.sel || 0) !== 0 && E.subInside(u, nt)); // (the preview plays each SUB's first variant)
  if (gn) for (const nt of gn) { if (hide(nt)) continue; const r = rowOf(nt.n); if (r < 0 || r >= rows || nt.s >= p.len) continue; const x = Math.round(gx + E.noteStart(nt) * sw + 1), y = Math.round(y0 + r * rh + 2), nw = Math.max(3, Math.round(Math.min(nt.l || 1, p.len - E.noteStart(nt)) * sw - 2)); G.frame(x, y, nw, Math.max(2, Math.round(rh - 4)), panel ? 'amber' : col + 'l'); }
  // notes (inside the grid: a long note stops at its edge)
  p.notes.forEach((nt, i) => {
    const r = rowOf(nt.n); if (r < 0 || r >= rows) return;
    const x = gx + E.noteStart(nt) * sw + 1, y = y0 + r * rh + 1, nw = Math.max(3, Math.min(nt.l, p.len - E.noteStart(nt)) * sw - 2), nh = rh - 2, on = selected.has(i);
    G.fill(x, y, nw, nh, on ? col + 'l' : nt.v > 90 ? col : col + (nt.v > 55 ? '' : 'd'));
    if (!on && nt.v <= 90 && nt.v > 55) G.dither(x, y, nw, nh, col, col + 'd');
    G.fill(x, y, nw, 1, on ? 'white' : col + 'l');
    G.frame(x, y, nw, nh, on ? 'white' : 'black');
    if (on) G.frame(x - 1, y - 1, nw + 2, nh + 2, 'black');
    if (panel?.removed.has(i)) G.fill(x, y + Math.floor(nh / 2), nw, 2, 'rec');
    if (nt.g) G.fill(x - 3, y + nh / 2 - 1, 4, 2, 'glide');
    if (nt.a) G.fill(x + nw - 4, y + 1, 3, 3, 'accent');
    if (nt.r > 1) for (let k = 1; k < nt.r; ++k) G.fill(x + nw * k / nt.r, y + 1, 1, nh - 2, 'black');
    if (study?.targets.includes(i)) V.studyTarget(x-1,y-1,nw+2,nh+2,study.targets[0]===i);
    if (nt.p < 100) for (let k = 2; k < nw - 2; k += 4) G.fill(x + k, y + nh - 2, 2, 1, 'black');
  });
  // the SUBs: rows from the highest note to the lowest it holds
  /** @param {SubRect} u @returns {HiBox | null} */
  const subBox = u => { let r0, r1; if (folded) { const rs = /** @type {number[]} */ ([]); for (let r = 0; r < rows; ++r) { const n = noteOfRow(r); if (n != null && n >= u.lo && n <= u.hi) rs.push(r); } if (!rs.length) return null; r0 = rs[0]; r1 = rs[rs.length - 1]; } else { r0 = Math.max(0, rowOf(u.hi)); r1 = Math.min(rows - 1, rowOf(u.lo)); if (r1 < 0 || r0 >= rows) return null; }
    return [gx + u.s * sw, y0 + r0 * rh, u.len * sw, (r1 - r0 + 1) * rh]; };
  drawSubs(ctx, subBox, nt => { const r = rowOf(nt.n); return r < 0 || r >= rows ? null : [gx + E.noteStart(nt) * sw + 2, y0 + r * rh + 2, Math.max(3, Math.min(nt.l, p.len - E.noteStart(nt)) * sw - 4), Math.max(2, rh - 4)]; });
  if (U.roll.band && K.drag && K.drag.h.id === 'roll.grid') band(...U.roll.band);
  sband('roll.grid');
  if (V.rollOverlay) V.rollOverlay({ X: st => gx + st * sw, Y: n => { const r = rowOf(n); return r < 0 || r >= rows ? null : y0 + r * rh; }, rh, sw }); // (a course's other voice and marks: os/hires/course-card.js)
  if (hover && rootPitch!=null) V.rollHint(gx0,y0,gw,h,K.mouse.x,K.mouse.y,preview);
  G.unclip();
  /** @param {number} ax @param {number} ay @param {number} bx2 @param {number} by2 */
  const inside = (ax, ay, bx2, by2) => p.notes.map((nt, i) => { const r = rowOf(nt.n); if (r < 0 || r >= rows) return -1; const x = gx + E.noteStart(nt) * sw, y = y0 + r * rh, x2 = x + Math.min(nt.l, p.len - E.noteStart(nt)) * sw, y2 = y + rh; return x < bx2 && x2 > ax && y < by2 && y2 > ay ? i : -1; }).filter(i => i >= 0);
  const selecting = () => U.roll.tool === 1 || K.mouse.alt;
  K.region(gx0, y0, gw, h, { id: 'roll.grid', cursor: U.roll.tool ? 'arrow' : 'pencil', cmds: ['note.add', 'note.remove', 'note.edit', 'sel.set', 'sel.toggle', 'sel.move', 'sel.length', 'sub.add', 'sub.pick', 'words.edit'],
    tip: U.roll.tool === 2 ? SUB_TIP : U.roll.tool === 1 ? 'Select notes. Drag a box around them' : preview.length ? preview.map(n=>M.noteName(n)).join('  ') :
      rootPitch!=null ? window.S88App.notesParts.drawHint(preview) : 'Draw notes. Click a note to remove it',
    down: (mx, my) => {
      const d = /** @type {KitDrag} */ (K.drag), i = noteAt(mx, my), cx = C.ctx(); // (the kit sets K.drag before down)
      // a double click on a note of a singing track retypes its syllable (in DRAW the first click took it away: back first)
      const tp = U.roll.tap; U.roll.tap = null;
      if (tp && words && K.now() - tp.t < 400 && Math.abs(mx - tp.x) < 4 && Math.abs(my - tp.y) < 4) {
        if (tp.gone) C.exec('edit.undo');
        d.mode = 'none'; if (tp.i >= 0 && C.when('words.edit', { i: tp.i })) C.exec('words.edit', { i: tp.i }); return;
      }
      if (U.roll.tool === 2) { const a0 = at(mx, my); d.mode = 'sub'; d.s0 = a0.s; d.r0 = a0.r; U.roll.sband = [mx, my, mx, my]; return; }
      if (selecting()) {
        if (i < 0) { boxStart(d, mx, my); return; }
        if (K.mouse.shift) { C.exec('sel.toggle', { i }); d.mode = 'none'; return; }
        if (!sel(cx).includes(i)) C.exec('sel.set', { idxs: [i] });
        const nt = p.notes[i]; d.mode = mx > gx + (E.noteStart(nt) + nt.l) * sw - Math.min(6, sw / 3) ? 'slen' : 'smove'; d.r0 = at(mx, my).r; d.s0 = at(mx, my).s; d.h.cursorDrag = d.mode === 'slen' ? 'ew' : 'hand'; audition(nt.n, nt.v); return;
      }
      if (i >= 0) { const ex = p.notes[i]; d.note = i; d.mode = mx > gx + (E.noteStart(ex) + ex.l) * sw - Math.min(6, sw / 3) ? 'len' : 'move'; d.s0 = ex.s; d.n0 = ex.n; d.h.cursorDrag = d.mode === 'len' ? 'ew' : 'hand'; audition(ex.n, ex.v); return; }
      const { s: st, r } = at(mx, my); const n = noteOfRow(r); if (n == null) return;
      const notes = drawAt(n);
      if (!notes.length) { d.mode='none'; window.S88Host.say(window.S88App.notesParts.drawHint(notes)); return; }
      C.exec('note.add', { notes: notes.map(q => ({ s: st, n: q, l: 1 })), mono: V.mono() }, { merge: 'drag:' + d.t0 });
      const after = V.pattern().notes.length;
      d.made = Array.from({ length: notes.length }, (_, k) => after - notes.length + k);
      d.mode = 'paint'; d.s0 = st; d.h.cursorDrag = 'ew';
      notes.forEach(nn => audition(nn));
    },
    move: (mx, my) => {
      const d = /** @type {KitDrag} */ (K.drag); if (!d.moved) return;
      if (d.mode === 'band') { boxMove(d, mx, my); return; }
      if (d.mode === 'sub') { U.roll.sband = [d.x0, d.y0, mx, my]; return; }
      const { s: st, r } = at(mx, my), merge = { merge: 'drag:' + d.t0 };
      if (d.mode === 'paint') { const l = Math.max(1, st - d.s0 + 1); d.made.forEach((/** @type {number} */ i) => C.exec('note.edit', { i, l }, merge)); }
      else if (d.mode === 'len') C.exec('note.edit', { i: d.note, l: Math.max(1, Math.floor((mx - gx) / sw - E.noteStart(p.notes[d.note])) + 1) }, merge);
      else if (d.mode === 'move') { const ds = Math.round((mx - d.x0) / sw), nn = noteOfRow(r); const cur = V.pattern().notes[d.note]; if (nn != null && nn !== cur.n) audition(nn); C.exec('note.edit', { i: d.note, s: clamp(d.s0 + ds, 0, p.len - 1), n: nn != null ? nn : cur.n }, merge); }
      else if (d.mode === 'smove') { const ds = Math.round((mx - d.x0) / sw), dr = r - d.r0, n0 = noteOfRow(d.r0), n1 = noteOfRow(r); selDrag(d, ds, folded ? (n1 != null && n0 != null ? n1 - n0 : 0) : -dr); }
      else if (d.mode === 'slen') { const dl = st - d.s0; if (dl !== (d.dl || 0)) { C.exec('sel.length', { dl: dl - (d.dl || 0) }, merge); d.dl = dl; } }
    },
    up: (mx, my, d) => {
      if (!d) return;
      if (d.mode === 'band') { boxEnd(d, inside); return; }
      if (d.mode === 'sub') { U.roll.sband = null; const b = at(mx, my), n0 = noteOfRow(d.r0), n1 = noteOfRow(b.r); if (n0 != null && n1 != null) subGesture(C.ctx(), d.s0, b.s, n0, n1, d.moved); return; }
      if ((d.mode === 'move' || d.mode === 'len') && !d.moved) { if (words) U.roll.tap = { i: d.note, t: K.now(), x: mx, y: my, gone: 1 }; C.exec('note.remove', { i: d.note }); }
      else if (d.mode === 'smove' && !d.moved && words) U.roll.tap = { i: noteAt(mx, my), t: K.now(), x: mx, y: my, gone: 0 };
    },
    wheel: (d, sh) => { if (K.mouse.meta) return C.exec('roll.zoom', { axis: 'x', d }); scroll(d, sh); }, hwheel: stepsWheel });
  subGrips(ctx, { box: subBox, clip: [gx0, y0, gw, h], gx, sw, rows: { y0, rh, n: rows, note: noteOfRow, down: false } });
  // the words above the notes (spec 21.x): after the grid's region, so a click on a word types it
  V.rollVis = vis;
  if (words) { G.clip(gx0, y0, gw, h); W.rollWords(ctx, { gx, sw, y0, rh, rows, rowOf, len: p.len, x0: gx0, x1: gx0 + gw }); G.unclip(); }
  // the rows' bar, at the right (the top of it the highest notes)
  const all = folded ? folded.length : 127, maxS = Math.max(0, all - shown);
  K.scrollbar('roll.sby', x0 + w + 2, y0, K.SB(), h, { pos: folded ? U.roll.fscroll : maxS - U.roll.scroll, view: shown, total: all, notch: 2, area: { x: x0, y: y0, w, h }, tip: 'Scroll the notes',
    set: v => { C.exec('view.scroll'); if (folded) U.roll.fscroll = v; else U.roll.scroll = maxS - v; } });
  return { x: gx0, w: gw };
}

// ======================================================================= the drum grid
/** @param {Track} tr @param {HiPattern} p @param {number} x0 @param {number} y0 @param {number} w @param {number} h @param {number} xs @param {number} vis @returns {{ x: number, w: number }} */
function drumGrid(tr, p, x0, y0, w, h, xs, vis) {
  const span=E.gridLength(p,true), labW = DRUM_LABEL_WIDTH, gx0 = x0 + labW, gw = w - labW, sw = gw / vis, gx = gx0 - xs * sw, rows = 9, rh = h / rows, selected = new Set(sel(C.ctx()));
  G.well(x0, y0, w, h, 'well');
  const col = G.TRACK[U.track % 8];
  // each pad's row: its name (a press plays it), MUTE and SOLO (live: its name and hits grey while it is silent)
  const ms = 17, mh = Math.max(10, Math.min(16, Math.floor(rh) - 4)), nameW = labW - 39 - 2 * (ms + 1) - 2;
  for (let r = 0; r < 8; ++r) {
    const y = y0 + r * rh, isSel = U.pad === r, off = V.padOff(tr, r);
    G.fill(x0, y, labW - 1, rh, isSel ? 'g13' : r % 2 ? 'g11' : 'g12'); G.fill(x0, y + rh - 1, labW - 1, 1, 'g6');
    if (isSel) G.fill(x0, y, 3, rh, col);
    const face=V.drumFace(tr,r), icon=rh>=14 && face.icon, ink=off?'g7':'ink';
    const indent=icon?21:8, labelW=nameW-indent-2, mid=y+rh/2;
    if (icon) G.icon(icon,x0+6,mid-6,ink);
    if (icon && face.kit && rh>=25) {
      K.elide('dg.kit'+r,x0+indent,mid-6,labelW,face.kit,'g5','small');
      K.elide('dg.lab'+r,x0+indent,mid+5,labelW,face.role,ink);
    } else K.elide('dg.lab'+r,x0+indent,mid,labelW,icon?face.role:V.padName(tr,r),ink);
    K.region(x0, y, nameW, rh, { id: 'dg.pad' + r, cursor: 'finger', cmds: ['drum.pad', 'drum.sound'], tip: C.tipOf('drum.pad', { pad: r }),
      down: () => C.exec('drum.pad', { pad: r, on: true }), up: () => C.exec('drum.pad', { pad: r, on: false }), dbl: () => C.exec('drum.sound', { pad: r }) });
    const by = Math.round(y + (rh - mh) / 2);
    K.muteSolo(['dg.m'+r,'dg.s'+r],{t:U.track,pad:r},x0+nameW,by,ms,mh,{gap:1,iconSize:12});
    K.field('dg.length'+r,gx0-39,by,37,mh,{cmd:'drum.length',args:{pad:r},min:0,max:256,def:0,bare:true,
      get:()=>V.pattern().padSteps?.[r]||0,fmt:v=>v?String(v):'KIT',
      set:value=>C.exec('drum.length',{pad:r,value}),tip:V.padName(tr,r)+'. '+C.tipOf('drum.length',{pad:r})});
    G.fill(gx0, y + rh - 1, gw, 1, 'wellLine');
  }
  const ay = y0 + 8 * rh;
  G.fill(x0, ay, labW - 1, rh, 'g10'); G.icon('noteAccentAll', x0 + 6, ay + rh / 2 - 6, 'ink'); K.label('dg.acc', x0 + 22, ay + rh / 2, labW - 26, 'ACCENT', 'ink');
  K.region(x0, ay, labW - 1, rh, { id: 'dg.accl', tip: 'Accent row: an accented step hits every pad harder' });
  G.clip(gx0, y0, gw, h);
  for (let st = 0; st <= span; ++st) G.fill(gx + st * sw, y0, 1, h, st % 16 === 0 ? 'wellBar' : st % 4 === 0 ? 'wellLine2' : 'wellLine');
  const ps = V.playStep(U.track);
  for (let r=0;r<8;r++) {
    const length=E.padLength(p,r), y=y0+r*rh;
    if (length<span) G.fill(gx+length*sw,y,(span-length)*sw,rh-1,'wellLine2');
    if (ps==null) continue;
    const x=gx+(((M.status?.playPass?.[U.track]||0)*p.len+ps)%length)*sw;
    G.alpha(0.3); G.fill(x,y,sw,rh,'play'); G.alpha(1); G.fill(x,y,2,rh,'play');
  }
  const panel = window.S88App.scriptPanel();
  const gn = panel ? panel.ghosts : p.mangles.some(m => m.on) ? ghostNotes(U.track, V.patternIndex(U.track)) : null;
  if (gn) for (const nt of gn) { if (nt.n < 0 || nt.n > 7 || nt.s >= E.padLength(p,nt.n) || (p.subs || []).some(u => (u.sel || 0) !== 0 && E.subInside(u, nt))) continue; G.frame(Math.round(gx + nt.s * sw + 3), Math.round(y0 + nt.n * rh + 3), Math.max(2, Math.round(sw - 5)), Math.max(2, Math.round(rh - 6)), panel ? 'amber' : col + 'l'); }
  const targets=window.S88App.studyGuide()?.targets;
  p.notes.forEach((nt, i) => {
    const r = nt.n; if (r < 0 || r > 7 || nt.s >= E.padLength(p,nt.n)) return;
    const x = gx + nt.s * sw + 2, y = y0 + r * rh + 2, cw = sw - 3, ch = rh - 4, vv = nt.v / 127, on = selected.has(i);
    G.fill(x, y, cw, ch, on ? col + 'l' : V.padOff(tr, r) ? 'g7' : nt.a ? 'accent' : col + (vv > 0.6 ? '' : 'd')); // (a pad silent live: grey)
    G.fill(x, y, cw, 1, 'white'); G.frame(x, y, cw, ch, on ? 'white' : 'black'); if (on) G.frame(x - 1, y - 1, cw + 2, ch + 2, 'black');
    if (panel?.removed.has(i)) G.fill(x, y + Math.floor(ch / 2), cw, 2, 'rec');
    G.fill(x + 2, y + ch - 3, Math.max(1, (cw - 4) * vv), 2, 'black');
    if (targets?.includes(i)) V.studyTarget(x,y,cw,ch,false);
    if (nt.r > 1) for (let k = 1; k < nt.r; ++k) G.fill(x + cw * k / nt.r, y + 2, 1, ch - 4, 'black');
  });
  const guide=window.S88App.courseGuide();
  const goal=window.S88App.help.drumGoal();
  if (goal) {
    for (const step of [...goal.missing,...goal.extra]) {
      const x=gx+(step-1)*sw, y=y0+goal.pad*rh;
      const remove=goal.extra.includes(step), label=(remove?'X ':'')+step;
      G.frame(x+1,y+1,sw-2,rh-2,remove?'rec':'amber',2);
      const width=G.tw(label,'ui');
      if (sw>=width+6 && rh>=16) K.label('dg.goal.'+step,x,y+rh/2,sw,label,remove?'ink':'amber','ui','center');
    }
  }
  if (guide?.pad!=null) G.frame(gx+guide.at*sw,y0+guide.pad*rh,sw,rh,'amber',2);
  for (let st = 0; st < span; ++st) {
    const any = p.notes.filter(n => n.s === st && st<E.padLength(p,n.n)), acc = any.length && any.every(n => n.a);
    G.fill(gx + st * sw + 2, ay + 3, sw - 3, rh - 6, acc ? 'accent' : 'well2'); G.frame(gx + st * sw + 2, ay + 3, sw - 3, rh - 6, acc ? 'black' : 'wellLine2');
  }
  /** @param {SubRect} u @returns {HiBox | null} */
  const subBox = u => u.lo > 7 ? null : [gx + u.s * sw, y0 + u.lo * rh, u.len * sw, (Math.min(7, u.hi) - u.lo + 1) * rh];
  drawSubs(C.ctx(), subBox, nt => nt.n < 0 || nt.n > 7 ? null : [gx + nt.s * sw + 4, y0 + nt.n * rh + 4, Math.max(2, sw - 7), Math.max(2, rh - 8)]);
  if (U.roll.band && K.drag && K.drag.h.id === 'dg.grid') band(...U.roll.band);
  sband('dg.grid');
  G.unclip();
  K.region(gx0, ay, gw, rh, { id: 'dg.accrow', cursor: 'finger', cmd: 'drum.accentStep', tip: C.tipOf('drum.accentStep'),
    click: mx => { const st = clamp(Math.floor((mx - gx) / sw), 0, span - 1); if (!C.exec('drum.accentStep', { s: st })) Host.say('No hits on that step to accent'); } });
  /** @param {number} ax @param {number} ay2 @param {number} bx2 @param {number} by2 */
  const inside = (ax, ay2, bx2, by2) => p.notes.map((nt, i) => { const x = gx + nt.s * sw, y = y0 + nt.n * rh; return nt.s<E.padLength(p,nt.n) && x < bx2 && x + sw > ax && y < by2 && y + rh > ay2 ? i : -1; }).filter(i => i >= 0);
  K.region(gx0, y0, gw, rh * 8, { id: 'dg.grid', cursor: U.roll.tool ? 'arrow' : 'pencil', cmds: ['drum.hit', 'drum.accent', 'drum.velocity', 'sel.set', 'sel.toggle', 'sel.move', 'sub.add', 'sub.pick'],
    tip: U.roll.tool === 2 ? SUB_TIP : U.roll.tool === 1 ? 'Select hits. Drag a box around them' : 'Add or remove hits. Shift-click accents a hit',
    down: (mx, my) => {
      const d = /** @type {KitDrag} */ (K.drag), st = clamp(Math.floor((mx - gx) / sw), 0, span - 1), r = clamp(Math.floor((my - y0) / rh), 0, 7);
      if (st>=E.padLength(p,r) && !U.roll.tool) { d.mode='none'; return; }
      const ex = p.notes.findIndex(n => n.n === r && n.s === st);
      if (U.roll.tool === 2) { d.mode = 'sub'; d.s0 = st; d.r0 = r; U.roll.sband = [mx, my, mx, my]; return; }
      if (U.roll.tool === 1 || K.mouse.alt) {
        if (ex < 0) { boxStart(d, mx, my); return; }
        if (K.mouse.shift) { C.exec('sel.toggle', { i: ex }); d.mode = 'none'; return; }
        if (!sel().includes(ex)) C.exec('sel.set', { idxs: [ex] });
        d.mode = 'smove'; d.s0 = st; d.r0 = r; return;
      }
      V.selectPad(r);
      if (ex >= 0 && K.mouse.shift) { C.exec('drum.accent', { s: st, pad: r }); d.mode = 'none'; return; }
      if (ex >= 0) { d.mode = 'hit'; d.note = ex; d.v0 = p.notes[ex].v; return; }
      C.exec('drum.hit', { s: st, pad: r }, { merge: 'drag:' + d.t0 }); d.mode = 'paint'; d.row = r; d.seen = new Set([st]); M.liveNoteOn(U.track, 36 + r, 100); setTimeout(() => M.liveNoteOff(U.track, 36 + r), 120);
    },
    move: (mx, my) => {
      const d = /** @type {KitDrag} */ (K.drag);
      if (d.mode === 'band') { if (d.moved) boxMove(d, mx, my); return; }
      if (d.mode === 'sub') { if (d.moved) U.roll.sband = [d.x0, d.y0, mx, my]; return; }
      if (d.mode === 'smove' && d.moved) { const st = clamp(Math.floor((mx - gx) / sw), 0, span - 1), r = clamp(Math.floor((my - y0) / rh), 0, 7); selDrag(d, st - d.s0, r - d.r0); return; }
      if (d.mode === 'hit' && d.moved) { C.exec('drum.velocity', { i: d.note, v: d.v0 - (my - d.y0) * 1.2 }, { merge: 'drag:' + d.t0 }); d.velDrag = true; }
      if (d.mode === 'paint') { const st = clamp(Math.floor((mx - gx) / sw), 0, span - 1); if (!d.seen.has(st)) { d.seen.add(st); if (!V.pattern().notes.some(n => n.n === d.row && n.s === st)) C.exec('drum.hit', { s: st, pad: d.row }, { merge: 'drag:' + d.t0 }); } }
    },
    up: (mx, my, d) => { if (!d) return; if (d.mode === 'band') { boxEnd(d, inside); return; } if (d.mode === 'sub') { U.roll.sband = null; subGesture(C.ctx(), d.s0, clamp(Math.floor((mx - gx) / sw), 0, span - 1), d.r0, clamp(Math.floor((my - y0) / rh), 0, 7), d.moved); return; } if (d.mode === 'hit' && !d.velDrag) C.exec('drum.hit', { s: p.notes[d.note].s, pad: p.notes[d.note].n }); },
    wheel: d => { if (K.mouse.meta) C.exec('roll.zoom', { axis: 'x', d }); }, hwheel: stepsWheel });
  subGrips(C.ctx(), { box: subBox, clip: [gx0, y0, gw, rh * 8], gx, sw, rows: { y0, rh, n: 8, note: r => r, down: true } });
  return { x: gx0, w: gw };
}

// ======================================================================= the STEPS view
/** @param {Track} tr @param {HiPattern} p @param {number} x0 @param {number} y0 @param {number} w @param {number} h @param {number} xs @param {number} vis @returns {{ x: number, w: number }} */
function stepView(tr, p, x0, y0, w, h, xs, vis) {
  const s = /** @type {HiSong} */ (M.song), labW = 70, gx0 = x0 + labW, gw = w - labW, n = p.len, sw = gw / vis, gx = gx0 - xs * sw, selected = new Set(sel(C.ctx()));
  const rowsH = [h - 4 * 22, 22, 22, 22, 22], names = ['NOTE', 'GATE', 'TIE', 'SLIDE', 'ACCENT'];
  const cmds = ['step.pitch', 'step.gate', 'step.tie', 'step.slide', 'step.accent'];
  G.well(x0, y0, w, h, 'well');
  const col = G.TRACK[U.track % 8];
  const at = (/** @type {number} */ st) => p.notes.find(q => q.s === st);
  const lo0 = 24, hi = 84, ph = rowsH[0];
  // Keep both end notes and the octave labels inside the pitch row.
  const bottom = y0 + ph - 9, span = Math.max(1, ph - 18);
  const pitchY = (/** @type {number} */ m) => bottom - (clamp(m,lo0,hi) - lo0) / (hi - lo0) * span;
  let y = y0;
  names.forEach((nm, ri) => {
    const rh = rowsH[ri];
    G.fill(x0, y, labW - 1, rh, ri % 2 ? 'g11' : 'g12'); G.fill(x0, y + rh - 1, w, 1, 'wellLine2');
    const icon = C.iconOf(cmds[ri]);
    if (icon) G.icon(icon, x0 + 6, y + rh / 2 - 6, 'ink', 'glide');
    K.label('st.lab' + ri, x0 + 22, y + rh / 2, labW - 26, nm, 'ink', 'small');
    K.region(x0, y, labW - 1, rh, { id: 'st.l' + ri, tip: C.tipOf(cmds[ri]) });
    y += rh;
  });
  G.clip(gx0, y0, gw, h);
  for (let st = 0; st <= n; ++st) G.fill(gx + st * sw, y0, 1, h, st % 16 === 0 ? 'wellBar' : st % 4 === 0 ? 'wellLine2' : 'wellLine');
  const ps = V.playStep(U.track);
  if (ps != null) { G.alpha(0.3); G.fill(gx + ps * sw, y0, sw, h, 'play'); G.alpha(1); }
  // the selected steps
  p.notes.forEach((q, i) => { if (selected.has(i) && q.s < n) { G.alpha(0.25); G.fill(gx + q.s * sw, y0, sw, h, 'white'); G.alpha(1); } });
  for (let m = lo0; m <= hi; m += 12) { const yy = pitchY(m); G.fill(gx0, yy, gw, 1, 'wellLine2'); }
  /** @type {number[] | null} */
  let prev = null;
  const goal=window.S88App.help.stepGoal();
  V.stepPointer=undefined;
  for (let st = 0; st < n; ++st) {
    const nt = at(st), x = gx + st * sw;
    if (nt) {
      const yy = pitchY(nt.n);
      if (prev && nt.g) G.line(prev[0], prev[1], x + sw / 2, yy, 'glide', 2);
      G.fill(x + 2, yy - 4, sw - 3, 8, nt.a ? 'accent' : col); G.frame(x + 2, yy - 4, sw - 3, 8, 'black');
      if (sw >= 22) K.label('st.nn' + st, x + 1, yy + 20 > y0 + ph ? yy - 12 : yy + 12, sw - 2, M.noteName(nt.n), 'wellText', 'small', 'center');
      prev = [x + sw / 2, yy];
      if (nt.l > 1) G.fill(x + sw - 1, yy - 1, Math.min(nt.l - 1, n - st - 1) * sw, 2, col);
    } else prev = null;
    const cells = [!!nt, nt && nt.l > 1, nt && nt.g, nt && nt.a], cc = ['play', 'link', 'glide', 'accent'];
    let yy2 = y0 + ph;
    cells.forEach((on, k) => { G.fill(x + 3, yy2 + 4, sw - 5, 14, on ? cc[k] : 'well2'); G.frame(x + 3, yy2 + 4, sw - 5, 14, on ? 'black' : 'wellLine2'); yy2 += 22; });
    if (goal && !goal.count && goal.marks.includes(st)) {
      const pitch=goal.focus==='st.notes' && nt;
      const row=['st.gate','st.tie','st.slide','st.accent'].indexOf(goal.focus);
      if (!pitch && row<0) continue;
      const cy=pitch ? pitchY(pitch.n) : y0+ph+22*row+11, half=pitch ? 7 : 9;
      G.frame(x+1,cy-half,sw-2,half*2,pitch?'white':'amber',2);
      if (!pitch) G.fill(x+5,cy-5,sw-9,10,'amber');
      if (!V.stepPointer && x>=gx0 && x+sw<=gx0+gw) {
        V.stepPointer={x:x+sw/2,y:cy,dy:pitch ? (cy<y0+ph/2 ? 25 : -25) : 0};
      }
    }
  }
  /** @param {SubRect} u @returns {HiBox} */
  const subBox = u => [gx + u.s * sw, y0, u.len * sw, ph];
  drawSubs(C.ctx(), subBox, null, false);
  sband('st.notes');
  G.unclip();
  for (let m = lo0; m <= hi; m += 12) K.label('st.oct' + m, x0 + 40, pitchY(m), 28, 'C' + (m / 12 - 1), 'g5', 'small');
  const stepAt = (/** @type {number} */ mx) => clamp(Math.floor((mx - gx) / sw), 0, n - 1);
  const pitchAt = (/** @type {number} */ my) => { let v = Math.round(lo0 + (bottom - my) / span * (hi - lo0)); v = clamp(v, lo0, hi); if (tr.snap && !K.mouse.shift) v = M.snapToScale(v, s); return v; };
  K.region(gx0, y0, gw, ph, { id: 'st.notes', hwheel: stepsWheel, cursor: U.roll.tool ? 'arrow' : 'ns', cmds: ['step.pitch', 'sel.set', 'sub.add', 'sub.pick'], tip: U.roll.tool === 2 ? 'Drag across steps to make a SUB' : U.roll.tool === 1 ? 'Select steps' : C.tipOf('step.pitch'),
    up: (mx, my, d) => { if (d && d.mode === 'sub') { U.roll.sband = null; subGesture(C.ctx(), d.s0, stepAt(mx), 0, 127, d.moved); } },
    down: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag); if (U.roll.tool === 2) { d.mode = 'sub'; d.s0 = stepAt(mx); U.roll.sband = [mx, y0 + 1, mx, y0 + ph - 2]; return; } if (U.roll.tool === 1 || K.mouse.alt) { d.mode = 'range'; d.s0 = stepAt(mx); C.exec('sel.set', { idxs: p.notes.map((q, i) => q.s === d.s0 ? i : -1).filter(i => i >= 0), add: K.mouse.shift }); return; }
      d.step = stepAt(mx); const v = pitchAt(my); C.exec('step.pitch', { s: d.step, n: v }, { merge: 'drag:' + d.t0 }); audition(v); },
    move: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag); if (d.mode === 'sub') { U.roll.sband = [d.x0, y0 + 1, mx, y0 + ph - 2]; return; } if (d.mode === 'range') { const a = Math.min(d.s0, stepAt(mx)), b = Math.max(d.s0, stepAt(mx)); C.exec('sel.set', { idxs: V.pattern().notes.map((q, i) => q.s >= a && q.s <= b ? i : -1).filter(i => i >= 0), add: K.mouse.shift }); return; }
      if (d.step != null) { const v = pitchAt(my), nt = at(d.step); if (!nt || nt.n !== v) { C.exec('step.pitch', { s: d.step, n: v }, { merge: 'drag:' + d.t0 }); audition(v); } } } });
  subGrips(C.ctx(), { box: subBox, clip: [gx0, y0, gw, ph], gx, sw, rows: null });
  ['gate', 'tie', 'slide', 'accent'].forEach((k, i) => {
    const ry = y0 + ph + i * 22;
    K.region(gx0, ry, gw, 22, { id: 'st.' + k, cursor: 'finger', cmd: 'step.' + k, tip: C.tipOf('step.' + k), click: mx => C.exec('step.' + k, { s: stepAt(mx) }), hwheel: stepsWheel });
  });
  return { x: gx0, w: gw };
}


// ======================================================================= the mangle strip: the pattern's chain, above the notes
// list: the chain; at: where it is ({} the pattern's, { op: k } an operator's: SOUND draws it in the operator's MANGLE tab,
// opts.rows: the settings a row each, for a narrow panel). Returns the height it took past its first row
/** @param {Track} tr @param {Mangle[]} list @param {number} x0 @param {number} y0 @param {number} w @param {HiMangleAt} [at] @param {HiMangleStripOpts} [opts] @returns {number} */
function mangleStrip(tr, list, x0, y0, w, at = {}, opts = {}) {
  const f = K.flow(x0, y0, 4), op = onOp(at), pre = op ? 'op' + at.op + '.mg' : 'mg', A = (/** @type {CommandArgs} */ a) => Object.assign({}, at0(at), a), max = mmax(at);
  G.fill(x0, y0 - 2, w, 24, 'g11');
  const mode = op ? 0 : tr.mode, addW = op ? Math.min(74, w - 4) : 74;
  if (list.length < max) K.menuButton(pre + '.add', f.take(addW), y0, addW, 18, { cmd: 'menu.mangleAdd', primary: true, menuW: 300, items: () => { const defs = D.manglesFor(mode), mk = (/** @type {MangleUiDef} */ d) => ({ cmd: 'mangle.add', args: A({ type: d.type }) }); return /** @type {MenuItem[]} */ ([{ sep: true, label: 'GENERATORS' }]).concat(defs.filter(d => d.kind === 'gen').map(mk), [{ sep: true, label: 'REWRITERS' }], defs.filter(d => d.kind !== 'gen').map(mk)); } });
  K.menuButton(op ? pre + '.preset' : 'mg.preset', f.take(22), y0, 22, 18, { cmd: 'menu.manglePreset', label: '', menuW: 240, items: () => V.mangleSetItems(op ? { op: at.op } : {}) });
  list.forEach((m, i) => {
    const d = D.mangleDef(m.type) || { kind: 'rew' }, w2 = Math.min(Math.ceil(G.tw(m.type, 'small')) + 30, w - 4); if (f.x + w2 > x0 + w - 4) return;
    const x = f.take(w2);
    K.button(pre + '.chip' + i, x, y0, w2, 18, { cmd: 'mangle.select', args: A({ i }), font: 'small', col: d.kind === 'gen' ? 'plusDk' : undefined, face: m.on ? null : 'g9', inkOff: m.on ? 'ink' : 'g6', icon: d.kind === 'gen' ? 'plus' : 'pMangle' });
  });
  const i = mselGet(at), m = list[i];
  if (!m) return 0;
  // the selected mangle's settings, in a row under the strip (or a row each)
  const d = D.mangleDef(m.type) || { p: [] }, y = y0 + 24, g = K.flow(x0, y, 4), pp = m.p || {}, sw = opts.rows ? w : /** @type {any} */ (opts).wide || w; // (the settings' row may be wider than the chain's)
  G.fill(x0, y - 2, sw, 24, 'g12');
  K.button(pre + '.on', g.take(22), y, 22, 18, { cmd: 'mangle.bypass', args: A({ i }), label: '', col: 'play', ink: 'ink' });
  K.button(pre + '.l', g.take(20), y, 20, 18, { cmd: 'mangle.left', args: A({ i }), label: '' });
  K.button(pre + '.r', g.take(20), y, 20, 18, { cmd: 'mangle.right', args: A({ i }), label: '' });
  K.button(pre + '.del', g.take(22), y, 22, 18, { cmd: 'mangle.remove', args: A({ i }), label: '' });
  let ry = y;
  for (const [k, label, kind, a, b, def] of D.mangleParams(M.song, m)) {
    const lw = Math.ceil(G.tw(label, 'ui')) + 6;
    /** @type {number} */
    let x;
    /** @type {number} */
    let fw;
    if (opts.rows) { if (ry + 44 > (opts.bottom || 1e9)) break; ry += 22; x = x0; fw = w; }
    else { fw = kind === 't' ? 150 : kind === 'o' ? lw + 74 : lw + 46; if (g.x + fw > x0 + sw) break; x = g.take(fw); }
    const yy = opts.rows ? ry : y, args = A({ i, k }), get = () => pp[k] === undefined ? def : pp[k], set = (/** @type {unknown} */ v) => C.exec('mangle.param', Object.assign({ value: v }, args));
    const o = { cmd: 'mangle.param', args, get, set, tip: label + (kind === 'n' ? ' (' + a + ' to ' + b + ')' : ''), label, lw, lc: 'ink' };
    if (kind === 'n') K.field(pre + '.p.' + k, x, yy, fw, 18, Object.assign(o, { min: a, max: b, def }));
    else if (kind === 'o') { const opts2 = D.optsOf(a); K.pick(pre + '.p.' + k, x, yy, fw, 18, Object.assign(o, { opts: opts2, get: () => clamp(get() | 0, 0, opts2.length - 1), def, short: (/** @type {number} */ v) => String(opts2[v]).slice(0, opts.rows ? 12 : 4) })); }
    else K.textField(pre + '.p.' + k, x, yy, fw, 18, Object.assign(o, { upper: false, max: 48, label: undefined, elide: true }));
  }
  return 24 + (ry - y);
}
V.mangleStrip = mangleStrip; // (SOUND's MANGLE tab: the same strip on an operator's chain)

// a destination picked in two steps: the group (M.DEST_GROUPS, then the pattern's mangles), then the parameter
/** @param {CommandCtx} c @param {string} cmd @param {CommandArgs} args @returns {MenuItem[]} */
function destItems(c, cmd, args) {
  const groups = (M.DEST_GROUPS || []).filter(g => c.drum || g !== 'PADS').map(g => ({ label: (M.DEST_GROUP_NAMES || {})[g] || g, icon: 'folder', hint: String(M.destsIn(g).filter(x => window.S88App.destShown(x.id)).length), tip: 'What it moves in ' + g, list: M.destsIn(g).filter(x => window.S88App.destShown(x.id)).map(x => x.id) }));
  const mg = mangleDsts(c); if (mg.length) groups.push({ label: 'MANGLES', icon: 'pMangle', hint: String(mg.length), tip: 'Mangle parameters', list: mg });
  return groups.map(g => ({ label: g.label, icon: g.icon, hint: g.hint, tip: g.tip, act: () => {
    const items = g.list.map(dst => Object.assign(C.itemOpts(cmd, Object.assign({}, args, { dst })), { cmd, args: Object.assign({}, args, { dst }), label: V.destLabel != null && !/^MANGLE /.test(dst) ? V.destLabel(dst, c.t, true) : dstLabel(c, dst) }));
    K.openMenu('lane.dsts', K.mouse.x + 20, Math.max(70, K.mouse.y - 40), 230, items, -1, i => { if (items[i]) C.exec(items[i].cmd, items[i].args); }, items.length > 14 ? 2 : null, cmd);
  } }));
}
const W = V.W;
// ======================================================================= under the grid: velocity and the lanes
/** @param {Track} tr @param {HiPattern} p @param {number} x0 @param {number} y0 @param {number} w @param {number} h @param {number} xs @param {number} vis @param {number} [rr] */
function lower(tr, p, x0, y0, w, h, xs, vis, rr = 0) {
  const ctx = C.ctx(), selIdx = sel(ctx), first = selIdx.length ? p.notes[selIdx[0]] : null;
  U.roll.lane = U.roll.lane >= p.lanes.length || U.roll.lane < -2 ? -1 : U.roll.lane;
  const j = U.roll.lane, sideW = first && !V.drum() && j < 0 ? 300 : 0, lw = w - (sideW ? sideW + 8 : 0);
  const selecting=selIdx.length>0 && j<0;
  const toolsX=x0+w-300;
  const tabsEnd=selecting ? toolsX-6 : x0+lw-(U.roll.clip?.drum===V.drum()?28:0);
  // the tabs: velocity, then each lane, then + LANE
  const f = K.flow(x0, y0, 3);
  K.button('lane.t-1', f.take(70), y0, 70, 18, { cmd: 'lane.tab', args: { j: -1 }, font: 'small' });
  K.button('lane.t-2', f.take(88), y0, 88, 18, { cmd: 'lane.tab', args: { j: -2 }, font: 'small' }); // (how each key came up: spec 57.7)
  // Leave room for Add and both zoom buttons. If tabs spill over, list every
  // lane in one picker so a long name never hides a later lane.
  const lanes=p.lanes.map((l,k)=>{
    const name=laneName(ctx,k);
    return {name,width:Math.min(120,Math.ceil(G.tw(name,'small'))+14),off:l.on===0};
  });
  const space=tabsEnd-f.x-105-(j>=0?99:0);
  if (lanes.reduce((n,l)=>n+l.width+3,0)<=space) {
    lanes.forEach(({name,width,off},k)=>K.button('lane.t'+k,f.take(width),y0,width,18,{
      cmd:'lane.tab',args:{j:k},label:G.fit(name,width-8,'small'),font:'small',face:off?'g9':null
    }));
  } else if (lanes.length) {
    const width=Math.min(260,space-3);
    const opts=lanes.map(({name,off},k)=>({label:(k+1)+'  '+name,hint:off?'OFF':''}));
    K.pick('lane.all',f.take(width),y0,width,18,{cmd:'lane.tab',args:{j},menuW:278,cols:lanes.length>16?2:1,
      opts,none:lanes.length+' LANES',tip:'Choose a lane',get:()=>j<0?-1:j,
      short:k=>G.fit(opts[k]?.label || 'LANES',width-20,'small'),set:k=>C.exec('lane.tab',{j:k})});
  }
  if (j>=0) K.field('lane.length',f.take(96),y0,96,18,C.bind('lane.length',{j},{
    label:'STEPS',fmt:(/** @type {number} */ n)=>n?String(n):'PART'}));
  K.menuButton('lane.add', f.take(56), y0, 56, 18, { cmd: 'menu.laneAdd', menuW: 220, items: () => destItems(C.ctx(), 'lane.add', {}) });
  K.button('lane.zo', f.take(20), y0, 20, 18, { cmd: 'lane.zoom', label: '', args: { d: -1 } }); K.button('lane.zi', f.take(20), y0, 20, 18, { cmd: 'lane.zoom', label: '', args: { d: 1 } });
  // the tools for the tab, under the fold (MORE, in the row of tools): what a lane moves, how it plays, its shape,
  // LINE, and the ramps (GLIDE and ACCENT are the sound's: SOUND has them)
  const tools = K.isMore('notes.tools'), y1 = y0 + (tools ? 21 : 0), A = { j };
  if (tools) { const g = K.flow(x0, y1, 3);
  if (j >= 0) {
    { const lab = dstLabel(ctx, p.lanes[j].dst); K.menuButton('lane.dst', g.take(112), y1, 112, 18, { cmd: 'menu.laneDst', icon: null, label: G.fit(lab, 100, 'small'), font: 'small', menuW: 220, tip: 'This lane moves ' + lab, items: () => destItems(C.ctx(), 'lane.dst', { j }) }); }
    [0, 1, 2].forEach(v => K.button('lane.play' + v, g.take(v === 2 ? 74 : 46), y1, v === 2 ? 74 : 46, 18, { cmd: 'lane.play', args: { j, v }, font: 'small' }));
    K.button('lane.on', g.take(20), y1, 20, 18, { cmd: 'lane.on', args: A, label: '', col: 'play', ink: 'ink' });
    K.pick('lane.shape', g.take(58), y1, 58, 18, Object.assign(C.bind('lane.shape', A), { label: undefined, opts: window.S88App.laneShapeChoices, short: (/** @type {number} */ v) => SHAPES[v] }));
    K.field('lane.int', g.take(70), y1, 70, 18, Object.assign(C.bind('lane.intensity', A), { label: 'INT', fmt: K.pct, disabled: (p.lanes[j].shape || 'STEP') === 'STEP' }));
  }
  [0, 1].forEach(v => K.button('lane.tool' + v, g.take(40), y1, 40, 18, { cmd: 'lane.tool', args: { v }, font: 'small', icon: null }));
  for (const k of ['ramp', 'smooth', 'invert', 'randomize', 'humanize', 'clear']) { if (j < 0 && (k === 'ramp' || k === 'smooth' || k === 'invert')) continue; const bw = Math.ceil(G.tw(/** @type {string | undefined} */ (/** @type {CommandSpec} */ (C.get('lane.' + k)).short) || '', 'small')) + 12; /* (each a command with a short in words) */ K.button('lane.' + k, g.take(bw), y1, bw, 18, { cmd: 'lane.' + k, args: k === 'randomize' || k === 'humanize' ? Object.assign({ seed: 1 + Math.floor(K.now()) % 997 }, A) : A, font: 'small', icon: null }); }
  if (j >= 0) K.button('lane.del', g.take(22), y1, 22, 18, { cmd: 'lane.remove', args: A, label: '' });
  }
  if (selecting) {
    // A fixed position for clipboard, repeat/delete, mirrors/grid and split/join.
    const sf=K.flow(toolsX,y0,3);
    for (const [id,cmd] of [['copy','copy'],['cut','cut'],['paste','paste'],['dup','dup'],['del','delete'],
      ['flip','flip'],['rev','reverse'],['q','quantize'],['split','split'],['join','join']]) {
      if (id==='dup' || id==='flip' || id==='split') sf.take(1);
      K.button('sel.'+id,sf.take(26),y0,26,18,{cmd:'sel.'+cmd,label:''});
    }
  } else if (U.roll.clip && U.roll.clip.drum === V.drum()) K.button('sel.paste', x0 + lw - 24, y0, 22, 18, { cmd: 'sel.paste', label: '' });
  // the values
  const gy = y1 + 22, gh = y0 + h - gy, labW = V.drum() ? DRUM_LABEL_WIDTH : V.mono() && U.roll.view === 1 ? 70 : 38, gx0 = x0 + labW, gw = lw - labW - (sideW ? 0 : rr), sw = gw / (p.lanes[j]?.steps||vis), gx = gx0 - (p.lanes[j]?.steps?0:xs) * sw;
  G.well(x0, gy, lw, gh, 'well');
  K.label('lane.lab', x0 + 4, gy + gh / 2, labW - 8, j === -2 ? 'REL' : j < 0 ? 'VEL' : 'LANE', 'wellText', 'small');
  const col = G.TRACK[U.track % 8];
  const padLane=V.drum() && j<0;
  const laneLength=padLane?E.padLength(p,U.pad):p.lanes[j]?.vals.length||p.len;
  G.clip(gx0, gy, gw, gh);
  for (let st = 0; st <= laneLength; ++st) G.fill(gx + st * sw, gy, 1, gh, st % 4 === 0 ? 'wellLine2' : 'wellLine');
  let ps = window.S88App.laneStep(U.track,p.lanes[j]);
  if (ps!=null && padLane) ps=((M.status?.playPass?.[U.track]||0)*p.len+ps)%laneLength;
  const bar = (/** @type {number} */ st, /** @type {number} */ v, /** @type {Colour} */ c2) => G.fill(gx + st * sw + 2, Math.round(gy + gh - (gh - 4) * v / 127), Math.max(1, sw - 3), Math.round((gh - 4) * v / 127), c2);
  if (j < 0) { const chosen = new Set(selIdx), rel = j === -2; for (let st = 0; st < laneLength; ++st) { const ns = p.notes.filter((n, i) => n.s === st && (selIdx.length ? chosen.has(i) : !V.drum() || n.n === U.pad)); if (ns.length) bar(st, Math.max(...ns.map(n => rel ? (n.rv == null ? 64 : n.rv) : /** @type {number} */ (n.v))), rel ? (selIdx.length ? 't3' : 'g6') : selIdx.length ? col + 'l' : col); } }
  else {
    const l = p.lanes[j];
    l.vals.forEach((v, st) => { if (v >= 0) bar(st, v, l.on === 0 ? 'g6' : l.shape && l.shape!=='STEP' ? 't3d' : 't3'); });
    K.laneCurve(window.S88App.notesParts,l,gx,gy+2,sw,gh-2);
  }
  K.laneCursor(gx,gy,sw,gh,ps);
  if (U.roll.lline) { const [a, b, c2, d2] = U.roll.lline; G.line(a, b, c2, d2, 'white', 1); }
  G.unclip();
  const stepAt = (/** @type {number} */ mx) => clamp(Math.floor((mx - gx) / sw), 0, laneLength - 1), valAt = (/** @type {number} */ my) => clamp(Math.round((gy + gh - my) / gh * 127), 0, 127);
  K.region(gx0, gy, Math.max(0,Math.min(gw,gx+laneLength*sw-gx0)), gh, { id: j === -2 ? 'low.rvel' : j < 0 ? 'low.vel' : 'low.lane', cursor: 'pencil', cmds: ['lane.set', 'lane.line'], tip: (U.roll.ltool ? 'Draw a straight line' : j === -2 ? (selIdx.length ? 'Release velocity of the selected notes' : 'Draw release velocities') : j < 0 ? (selIdx.length ? 'Velocity of the selected notes' : 'Draw velocities') : 'Draw the lane'),
    down: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag); d.s0 = stepAt(mx); d.v0 = valAt(my); if (U.roll.ltool) return; C.exec('lane.set', { j, s: d.s0, v: d.v0 }, { merge: 'drag:' + d.t0 }); },
    move: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag); if (U.roll.ltool) { U.roll.lline = [gx + (d.s0 + 0.5) * sw, gy + gh - (gh - 4) * d.v0 / 127, mx, my]; return; } C.exec('lane.set', { j, s: stepAt(mx), v: valAt(my) }, { merge: 'drag:' + d.t0 }); },
    up: (mx, my, d) => { U.roll.lline = null; if (U.roll.ltool && d) { const s1 = stepAt(mx), v1 = valAt(my); C.exec('lane.line', s1 >= d.s0 ? { j, s0: d.s0, v0: d.v0, s1, v1 } : { j, s0: s1, v0: v1, s1: d.s0, v1: d.v0 }); } },
    dbl: mx => { if (j >= 0) C.exec('lane.set', { j, s: stepAt(/** @type {number} */ (mx)), v: -1 }); }, // (the kit gives it the point)
    hwheel: stepsWheel });
  if (sideW && first) { // the selected notes: their settings, together
    /** @template {object} X @param {'v' | 'p' | 'c' | 'r' | 'g' | 'a' | 'rv'} k @param {X} extra */
    const fb = (k, extra) => ({ cmd: 'sel.field', args: { k }, get: () => first[k] == null ? /** @type {Record<string, number>} */ ({ c: 0, r: 1, g: 0, a: 0, rv: 64 })[k] : first[k], set: (/** @type {number} */ v) => C.exec('sel.field', { k, value: v }), tip: C.tipOf('sel.field', { k }), ...extra });
    const sx = x0 + lw + 8;
    const y1 = y0 + 21; // (under the selection's tools, whether the lane's tools show or not)
    G.fill(sx, y1, sideW, y0 + h - y1, 'g12'); G.frame(sx, y1, sideW, y0 + h - y1, 'g6');
    const status=window.S88App.pasteStatus(ctx), room=sideW-12;
    const summary=selIdx.length>1 ? window.S88App.readSelection(ctx) : M.noteName(first.n)+' · STEP '+(first.s+1);
    K.elide('sel.t',sx+6,y1+9,room-G.tw(status,'small')-6,summary,'ink','small');
    if (status) K.label('sel.pasteAt',sx+6,y1+9,room,status,'ink','small','right');
    const g2 = K.grid(sx + 6, y1 + 20, sideW - 12, y0 + h - y1 - 26, 2, 4, 4);
    let cc = g2(0, 0); K.field('sel.v', cc.x, cc.y, cc.w, cc.h, fb('v', { label: 'VEL', min: 1, max: 127, def: 100 }));
    cc = g2(0, 3); K.field('sel.rv', cc.x, cc.y, cc.w, cc.h, fb('rv', { label: 'REL VEL', min: 0, max: 127, def: 64 })); // (its release velocity, spec 57.7)
    {
      const slot=g2(1,3), cells=K.cols(slot.x,slot.w,['*','*'],3);
      for (const [i,dn] of [-12,12].entries()) {
        const [x,w]=cells[i];
        K.button('sel.oct'+i,x,slot.y,w,slot.h,{cmd:'sel.nudge',args:{dn},label:'OCT',font:'small'});
      }
    }
    cc = g2(1, 0); K.field('sel.p', cc.x, cc.y, cc.w, cc.h, fb('p', { label: 'CHANCE', min: 0, max: 100, def: 100, fmt: K.pct }));
    cc = g2(0, 1); K.pick('sel.c', cc.x, cc.y, cc.w, cc.h, fb('c', { label: 'WHEN', opts: D.CONDS, def: 0 }));
    cc = g2(1, 1); K.field('sel.r', cc.x, cc.y, cc.w, cc.h, fb('r', { label: 'RATCHET', min: 1, max: 8, def: 1 }));
    cc = g2(0, 2); K.toggle('sel.g', cc.x, cc.y, cc.w, cc.h, fb('g', { icon: 'noteSlide', label: 'SLIDE', col: 'glide', ink: 'ink' }));
    cc = g2(1, 2); K.toggle('sel.a', cc.x, cc.y, cc.w, cc.h, fb('a', { icon: 'noteAccent', label: 'ACCENT', col: 'accent', ink: 'ink' }));
  }
}

/** Reusable SDK component: embed the live Piano Roll, Drum Grid, Step Sequencer, or ABC Staff in any rect
 * @param {Rect} r @param {{ view?: string, toolbar?: boolean, trackPick?: boolean, idPrefix?: string }} [opts] */
function noteEditor(r, opts = {}) {
  const tr = V.tr(), p = /** @type {HiPattern} */ (V.pattern()), drum = V.drum(), mono = V.mono(), ctx = C.ctx();
  if (!tr || !p || r.w < 40 || r.h < 36) return;
  if (U.roll.selKey !== selKey(ctx)) { U.roll.sel = []; U.roll.selKey = selKey(ctx); }
  const own = G.TRACK[U.track % 8], pfx = String(opts.idPrefix || 'sdk.ne');
  K.owner(own);
  let gy = r.y, gh = r.h;
  if (opts.toolbar !== false && r.h >= 72) {
    const H = K.H, f = K.flow(r.x + 2, r.y, 4);
    if (opts.trackPick !== false) {
      const names = M.song.tracks.map((t, i) => (i + 1) + ' ' + String(t.name || '').slice(0, 8));
      K.pick(pfx + '.tr', f.take(104), r.y, 104, H, {
        cmd: 'track.select', label: null, opts: names,
        get: () => U.track, set: v => C.exec('track.select', { t: v }),
        tip: 'Choose which track this note editor edits',
      });
    }
    K.button(pfx + '.draw', f.take(46), r.y, 46, H, { cmd: 'roll.draw', label: 'DRAW', icon: null, font: 'small' });
    K.button(pfx + '.sel', f.take(48), r.y, 48, H, { cmd: 'roll.select', label: 'SEL', icon: null, font: 'small' });
    if (!drum && r.w >= 300) {
      K.button(pfx + '.staff', f.take(48), r.y, 48, H, { cmd: 'notes.view', args: { v: U.roll.view === 2 ? 0 : 2 }, label: 'STAFF', icon: null, font: 'small', on: U.roll.view === 2 });
    }
    if (f.x + 56 <= r.x + r.w) K.button(pfx + '.clr', r.x + r.w - 52, r.y, 50, H, { cmd: 'pattern.clear', label: 'CLEAR', icon: null, font: 'small' });
    gy += H + 4; gh -= H + 4;
  }
  const gridSteps = E.gridLength(p, drum);
  const vis = Math.max(1, Math.min(gridSteps, Math.ceil(gridSteps / ZX[U.roll.zx])));
  U.roll.xs = clamp(U.roll.xs, 0, Math.max(0, gridSteps - vis));
  const want = String(opts.view || 'auto');
  const isStaff = !drum && (want === 'staff' || (want === 'auto' && U.roll.view === 2));
  const isSteps = !drum && !isStaff && (want === 'steps' || (want === 'auto' && mono && U.roll.view === 1));
  const SB = K.SB(), hasRows = !drum && !isStaff && !isSteps, rr = hasRows ? SB + 2 : 0, hb = !isStaff && vis < gridSteps ? SB + 2 : 0;
  const xs = U.roll.xs;
  const steps = drum ? drumGrid(tr, p, r.x, gy, r.w - rr, gh - hb, xs, vis)
    : isStaff ? staffView(tr, p, r.x, gy, r.w, gh)
    : isSteps ? stepView(tr, p, r.x, gy, r.w - rr, gh - hb, xs, vis)
    : roll(tr, p, r.x, gy, r.w - rr, gh - hb, xs, vis);
  if (hb) stepsBar = K.scrollbar(pfx + '.sbx', steps.x, gy + gh - SB, steps.w, SB, { pos: xs, view: vis, total: gridSteps, cmd: 'roll.scrollx', area: { x: steps.x, y: gy, w: steps.w, h: gh }, set: v => C.exec('roll.scrollx', { by: v - U.roll.xs }), tip: 'Scroll along the pattern' });
  else stepsBar = null;
  K.owner(null);
}
/** @type {any} */ (V).noteEditor = noteEditor;
})();
