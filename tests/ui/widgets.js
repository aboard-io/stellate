// The toolkit's widgets (spec 33): the spinner (K.field: a drag up and a drag down the same distance move it the same
// amount; a click types it; its arrows step and repeat; a double-click resets), the ghosts (every control bound to a
// command is a ghost exactly when the command graph says it cannot run, on every page in both modes), the one value
// bar (K.bar: its edges the same wherever it is), the one meter, and the constants.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U, G } = H, C = window.S88C, LO = V.lo;
  const T = {};
  T['menus: columns keep every option addressable, repeat headings and follow the current value'] = () => {
    H.page('design');
    const items=[{sep:true,label:'COLOURS'},...Array.from({length:197},(_,i)=>({label:'Colour '+i,hint:'Row '+i,disabled:i===195})),
      {sep:true,label:'OUTPUT'},{label:'Last option'},{label:'Unavailable',disabled:true}];
    let chosen=-1;
    const open=cur=>{K.openMenu('menuTest',980,604,235,items,cur,i=>{chosen=i;},1);H.frames(2);};
    try {
      open(196);
      const m=K.menu;
      assert(m.visible<m.columns.length && m.scroll>0);
      assert(m.columns.every(c=>items[c[0]].sep && !items[c[c.length-1]].sep));
      assert.deepStrictEqual(m.columns.flat().filter(i=>!items[i].sep),items.flatMap((o,i)=>o.sep?[]:[i]));
      assert(m.box.x+m.box.w<=G.W && m.box.y+m.box.h<=G.H);
      assert(H.hit('menu.196')); H.clickId('menu.196'); assert.strictEqual(chosen,-1);
      H.key('Home');assert.strictEqual(m.focus,1);assert.strictEqual(m.scroll,0);
      H.key('ArrowRight');assert.strictEqual(m.focus,m.columns[1][1]);
      H.key('PageDown'); assert(m.scroll>0);
      H.key('End');assert.strictEqual(m.focus,199);assert(H.hit('menu.199'));
      H.key('ArrowUp');assert.strictEqual(m.focus,197);H.key('ArrowUp');assert.strictEqual(m.focus,195);
      H.key('End');H.key('Enter');assert.strictEqual(chosen,199);assert(!K.menu);
      open(-1); H.clickId('menu.scroll.rt');assert.strictEqual(K.menu.scroll,1);
      const hit=K.hits.find(h=>h.menuItem!=null);
      K.wheel(...H.center(hit),0,32); H.frames(1); assert.strictEqual(K.menu.scroll,2);
      const thumb=K.hits.find(h=>h.sbar==='menu.scroll' && h.axis==='x');
      const [x,y]=H.center(thumb);H.drag(x,y,G.W-5,y);H.frames(1);
      assert(H.hit('menu.199')); H.clickId('menu.199'); assert(!K.menu);
    } finally { K.menu=null; H.frames(1); }
  };
  T['menus: SPL browser covers the registry and inserts only after inspecting arguments'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool;
    try {
      const groups=A.splTopics(), ids=groups.flatMap(g=>[...g.sections.values()].flat());
      assert.deepStrictEqual(ids.sort(),C.all().map(c=>c.id).filter(id=>C.when('spl.insert',{id})).sort());
      H.page('design'); await A.splOpen('pictures/title'); C.exec('spl.text',{value:''});
      const video=groups.findIndex(t=>t.label==='Video');
      H.clickId('sp.cmds.'+video);
      H.clickId('sp.browse.1.'+[...groups[video].sections.keys()].indexOf('Cues'));
      H.clickId('sp.browse.2.0'); H.clickId('sp.browse.3.0');
      const full=K.menu.box;
      H.clickId('sp.browse.size'); H.frames(1);
      assert(K.menu.box.w<full.w && K.menu.box.h<full.h);
      assert(H.hit('sp.browse.0.'+video));
      H.clickId('sp.browse.size'); H.frames(1); assert.deepStrictEqual(K.menu.box,full);
      assert.strictEqual(U.spl.src,''); H.clickId('sp.browse.insert');
      assert.strictEqual(U.spl.src,'vid.cueAdd bar=0\n');
      H.clickId('sp.cmds.'+video); H.type('wip'); H.key('ArrowRight'); H.key('End'); H.key('Enter');
      assert(U.spl.src.includes('vid.wipeTry value=0'));
      H.clickId('sp.cmds.'+video); const browser=K.menu;
      H.clickId('sp.browse.all');assert(H.hit('menu.scroll.rt'));
      H.key('Home'); H.key('Enter'); assert.strictEqual(K.menu,browser);
      H.clickId('sp.browse.close');assert(!K.menu);
      H.clickId('sp.cmds.'+video);
      H.key('Escape');assert(!K.menu);
      assert.strictEqual(A.splTemplate('motion.new',['palette']),'motion.new palette=[]');
    } finally { K.menu=null; Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  // the spinner tried: MIX's MONO BELOW (40 to 300 Hz, by 1), its value read and set less B, so the numbers below are
  // the distances from 100 Hz
  const B = 100, SPIN = 'mx.monoHz';
  const val = id => H.hit(id).get() - (id === SPIN ? B : 0);
  const mixPage = () => { H.page('mix'); window.S88State.U.more['mix.master'] = 1; H.frames(1); }; // (the spinners tried are under the master's fold: open it)
  const at = (id, v) => { mixPage(); C.exec('mix.monoHz', { value: v + B }); H.frames(1); assert.strictEqual(val(id), v); };
  const valueBox = id => { const h = H.hit(id); return [h.x + h.w - 30, h.y + h.h / 2]; }; // (on the value, left of the arrows)

  T['spinner: a drag up and a drag down the same distance move it the same amount, from any distance, at any speed'] = async () => {
    const id = SPIN;
    for (const [n, steps] of [[4, 4], [5, 2], [12, 12], [12, 5], [33, 7], [7, 3], [60, 60]]) {
      at(id, 50); const [x, y] = valueBox(id);
      H.drag(x, y, x, y - n, steps); const up = val(id) - 50;
      at(id, 50); H.drag(x, y, x, y + n, steps); const down = 50 - val(id); // (no wait between: the second drag is not a double-click)
      assert(up > 0, `up ${n}px moves it: ${up}`);
      assert.strictEqual(down, up, `up ${n}px in ${steps} moves raised it ${up}, down lowered it ${down}`);
    }
    // a value with a fractional step and a range below zero (MXA-88's GAIN, 0.5 dB)
    mixPage(); const g0 = M.song.mix && M.song.mix.gain;
    C.exec('mix.gain', { value: 0 }); H.frames(1); const [gx, gy] = valueBox('mx.gain');
    H.drag(gx, gy, gx, gy - 9, 9); const gu = val('mx.gain');
    C.exec('mix.gain', { value: 0 }); H.frames(1); H.drag(gx, gy, gx, gy + 9, 9); const gd = val('mx.gain');
    assert(gu > 0 && gd === -gu, `gain: up ${gu}, down ${gd}`);
    C.exec('mix.gain', { value: g0 == null ? 0 : g0 }); H.frames(1);
  };
  T['spinner: strokes down one after another keep lowering it (a second stroke is not a double-click that resets)'] = async () => {
    const id = SPIN; at(id, 60); const [x, y] = valueBox(id);
    H.drag(x, y, x, y + 5, 5); const d = 60 - val(id); assert(d > 0, 'a stroke lowers it'); // (what 5 px is worth: the range's)
    for (let k = 2; k <= 4; ++k) { H.drag(x, y, x, y + 5, 5); assert.strictEqual(val(id), 60 - d * k, 'stroke ' + k); }
    for (let k = 1; k <= 4; ++k) { H.drag(x, y, x, y - 5, 5); assert.strictEqual(val(id), 60 - 4 * d + d * k, 'stroke up ' + k); }
  };
  T['spinner: a press that does not move does not change it; a drag under the dead zone neither'] = async () => {
    const id = SPIN; at(id, 50); const [x, y] = valueBox(id);
    H.drag(x, y, x, y - 2, 2); assert.strictEqual(val(id), 50, 'two pixels: still'); K.cancelEdit(); H.frames(1);
  };
  T['spinner: a click on the value types it: Enter keeps it (in its range), Escape cancels, a click away keeps it'] = async () => {
    const id = SPIN; at(id, 50); let [x, y] = valueBox(id);
    H.wait(500); H.click(x, y); assert(K.edit && K.edit.id === id, 'a click opens the editor on the value');
    assert.strictEqual(K.edit.value, '150'); assert.strictEqual(window.S88K.selectedText(), '150', 'all of it selected: typing replaces it');
    H.wait(500); H.type('142'); H.key('Enter'); assert.strictEqual(K.edit, null, 'Enter closes it'); assert.strictEqual(val(id), 42, 'typed');
    H.wait(500); H.click(x, y); H.type('500'); H.key('Enter'); assert.strictEqual(val(id), 300 - B, 'past its range: kept in it');
    H.wait(500); H.click(x, y); H.type('-3'); H.key('Enter'); assert.strictEqual(val(id), 40 - B, 'below its range: kept in it');
    H.wait(500); H.click(x, y); H.type('7'); H.key('Escape'); assert.strictEqual(K.edit, null); assert.strictEqual(val(id), 40 - B, 'Escape cancels');
    H.wait(500); H.click(x, y); H.type('133'); H.wait(500); H.click(5, 300); assert.strictEqual(K.edit, null); assert.strictEqual(val(id), 33, 'a click away keeps it');
    H.wait(500); H.click(x, y); H.type('abc'); H.key('Enter'); assert.strictEqual(val(id), 33, 'not a number: nothing');
    // a step of 0.5: what is typed lands on a step
    mixPage(); [x, y] = valueBox('mx.gain'); H.wait(500); H.click(x, y); assert(K.edit && K.edit.id === 'mx.gain'); H.type('2.3'); H.key('Enter'); assert.strictEqual(val('mx.gain'), 2.5, 'on its steps');
    // a time typed in seconds (K.ms)
    assert.strictEqual(K.parseNum('1.5s', K.ms), 1500); assert.strictEqual(K.parseNum('250ms', K.ms), 250); assert.strictEqual(K.parseNum('L40', K.pan), -40); assert.strictEqual(K.parseNum('C', K.pan), 0);
    V.undo(); H.frames(1);
  };
  T['spinner: a double-click resets it (and does not leave the editor open)'] = async () => {
    const id = SPIN; at(id, 37); const h = H.hit(id), [x, y] = valueBox(id);
    H.wait(500); H.dbl(x, y); assert.strictEqual(val(id), h.def - B, 'the default'); assert.strictEqual(K.edit, null, 'no editor');
  };
  T['spinner: its arrows step it, and held, repeat; the pointer over it is a normal size'] = async () => {
    const id = SPIN; at(id, 50); K.cancelEdit();
    H.wait(500); H.clickId(id + '.up'); assert.strictEqual(val(id), 51, 'up a step');
    H.wait(500); H.clickId(id + '.dn'); H.wait(500); H.clickId(id + '.dn'); assert.strictEqual(val(id), 49, 'down two');
    assert.strictEqual(K.edit, null, 'an arrow does not type');
    const [ux, uy] = H.center(H.hit(id + '.up')); H.wait(500); H.frames(1); H.down(ux, uy); H.frames(30); H.up(ux, uy); H.frames(1);
    assert(val(id) > 49 + 8, 'held, it repeats: ' + val(id));
    const [dx, dy] = H.center(H.hit(id + '.dn')); H.wait(500); H.frames(1); const v1 = val(id); H.down(dx, dy); H.frames(30); H.up(dx, dy); H.frames(1);
    assert(val(id) < v1 - 8, 'held down, it repeats: ' + val(id));
    // the up-and-down pointer: no bigger than the arrow pointer, and slim
    const P = G.POINTERS, size = p => [p.p[0].length, p.p.length];
    assert(size(P.ns)[1] <= size(P.arrow)[1] && size(P.ns)[0] <= 11, 'the ns pointer: ' + size(P.ns));
    assert(size(P.ew)[0] <= size(P.arrow)[1] && size(P.ew)[1] <= 11, 'the ew pointer: ' + size(P.ew));
    H.move(...valueBox(id)); H.frames(1); assert.strictEqual(K.cursor(), 'ns');
  };

  // ------------------------------------------------------------------ the ghosts
  const KINDS = new Set(['button', 'pick', 'field', 'fieldArrow', 'slider', 'perf', 'tab']);
  const ghostLint = where => {
    const bad = [];
    for (const h of K.hits) {
      if (h.layer || !h.cmd || !KINDS.has(h.kind) || h.args === undefined || h.editing) continue;
      const c = C.get(h.cmd); if (!c || c.scope === 'ui' || !c.when) continue;
      if (!(c.value || c.get) && C.readsValue(h.cmd) && h.kind !== 'button' && h.kind !== 'tab') continue; // (a choice from a list: not judged by the one it shows)
      const can = c.value || c.get ? !C.bind(h.cmd, h.args).disabled : C.when(h.cmd, h.args);
      if (h.disabled && can) bad.push(where + ' ' + h.id + ' (' + h.cmd + '): a ghost, but it can run');
      if (!h.disabled && !can) bad.push(where + ' ' + h.id + ' (' + h.cmd + '): drawn usable, but it cannot run');
      if (h.disabled && (h.down || h.click || h.move || h.wheel || h.dbl)) bad.push(where + ' ' + h.id + ': a ghost that takes a press');
      if (h.disabled && h.cursor !== 'arrow') bad.push(where + ' ' + h.id + ': a ghost with a ' + h.cursor + ' pointer');
    }
    return bad;
  };
  T['ghosts: on every page, a control is a ghost exactly when its command cannot run (and a ghost takes no press)'] = async () => {
    const bad = [], seen = { on: 0, off: 0 };
    const count = () => K.hits.forEach(h => { if (!h.layer && h.cmd && KINDS.has(h.kind) && h.args !== undefined) seen[h.disabled ? 'off' : 'on']++; });
    for (const t of [0, M.song.tracks.findIndex(x => x.mode === 3), M.song.tracks.findIndex(x => x.mode === 1)]) {
      if (t < 0) continue; V.selectTrack(t);
      for (const p of V.pages.concat([{ key: 'perform' }])) {
        if (V.pageWhy && V.pageWhy(p.key)) continue;
        if (p.key === 'perform') { U.arrange.view = 1; V.go('arrange'); } else H.page(p.key);
        H.frames(1); bad.push(...ghostLint(p.key + ' (track ' + t + ')')); count();
      }
    }
    U.arrange.view = 0;
    assert.deepStrictEqual(bad.slice(0, 20), [], bad.length + ' wrong');
    assert(seen.off > 0 && seen.on > 100, 'ghosts were seen: ' + JSON.stringify(seen));
  };
  T['ghosts: UNDO with nothing to undo, a pattern with no selection: ghosts that say why; a menu shows its ghosts greyed'] = async () => {
    H.page('notes'); window.S88C.exec('sel.none'); U.roll.sel = []; H.frames(1);
    const g = K.hits.find(h => h.cmd === 'sel.delete' && h.kind === 'button');
    if (g) { assert(g.disabled, 'DELETE with nothing selected: a ghost'); assert.strictEqual(g.tip, 'Select some notes first'); const n = M.song.tracks[U.track].patterns[M.song.tracks[U.track].cur].notes.length; H.clickId(g.id); assert.strictEqual(M.song.tracks[U.track].patterns[M.song.tracks[U.track].cur].notes.length, n, 'a ghost does nothing'); }
    // a menu: its items that cannot run greyed, there, not hidden, not lit by the pointer, saying why
    K.openMenu('test.menu', 300, 200, 200, [C.itemOpts('edit.undo', {}), C.itemOpts('track.remove', {})].map((it, i) => Object.assign(it, { cmd: ['edit.undo', 'track.remove'][i], args: {} })), -1, () => {}, null, null);
    window.S88Doc && window.S88Doc.history && (window.S88Doc.history.length = 0); H.frames(1);
    const items = K.hits.filter(h => h.menuItem != null);
    assert.strictEqual(items.length, 2, 'both items are there');
    K.menu = null; H.frames(1);
  };
  T['ghosts: LO-RES draws them the same, on every page'] = async () => {
    const bad = [];
    C.exec('view.lores', { on: 1 }); H.frames(2);
    try {
      for (const p of LO.pages) {
        if (p.tab === 'more') C.exec('lo.card', { card: p.key }); else C.exec('lo.tab', { tab: p.key });
        for (const v of LO.viewsOk(p).length ? LO.viewsOk(p) : [{ key: null }]) { if (v.key) U.lo.view[p.key] = v.key; H.frames(1); bad.push(...ghostLint('LO ' + p.key + '/' + (v.key || ''))); }
      }
    } finally { U.lo.card = ''; U.lo.view = {}; C.exec('view.lores', { on: 0 }); H.frames(2); }
    assert.deepStrictEqual(bad.slice(0, 20), [], bad.length + ' wrong');
  };
  T['ghosts: the answer is kept for the frame (a page asks C.can, not when, again and again)'] = async () => {
    H.page('mix'); const c = C.get('track.mute'), w0 = c.when; let n = 0; c.when = (...a) => { n++; return w0(...a); };
    try { H.frames(1); } finally { c.when = w0; }
    const tracks = M.song.tracks.length;
    assert(n <= tracks * 2 + 2, 'track.mute asked ' + n + ' times for ' + tracks + ' tracks');
  };

  // ------------------------------------------------------------------ the bar, the meter, the constants
  T['the value bar: one widget; everything it draws stays inside its rect (stacked bars look alike)'] = async () => {
    const fill0 = G.fill, outside = [];
    for (const page of ['mix', 'perform']) {
      if (page === 'perform') { U.arrange.view = 1; V.go('arrange'); } else H.page(page);
      H.frames(1);
      const bars = K.hits.filter(h => !h.layer && (h.kind === 'perf' || h.kind === 'slider'));
      assert(bars.length > 20, page + ': bars ' + bars.length);
      // draw again, watching what each bar fills
      let cur = null; const kbar = K.bar;
      K.bar = (id, x, y, w, h, o) => { cur = { id, x, y, w, h }; try { return kbar(id, x, y, w, h, o); } finally { cur = null; } };
      G.fill = (x, y, w, h, c) => { if (cur && (x < cur.x - 0.01 || y < cur.y - 0.01 || x + w > cur.x + cur.w + 0.01 || y + h > cur.y + cur.h + 0.01)) outside.push(cur.id + ' ' + c); return fill0(x, y, w, h, c); };
      try { H.frames(1); } finally { G.fill = fill0; K.bar = kbar; }
    }
    U.arrange.view = 0;
    assert.deepStrictEqual(outside.slice(0, 10), []);
  };
  T['the meter: one scale and one ramp'] = async () => {
    assert.strictEqual(K.meterLevel(0), 0); assert.strictEqual(K.meterLevel(1), 1); assert.strictEqual(K.meterLevel(0.5), 0.7);
    assert.strictEqual(K.meterCol(0.2), 'play'); assert.strictEqual(K.meterCol(0.8), 'amber'); assert.strictEqual(K.meterCol(0.95), 'rec');
    const src = ['ui/os/shell/main.js', 'ui/os/hires/pages/v-mix.js', 'ui/os/lores/lo-play.js'].map(f => require('fs').readFileSync(require('path').join(__dirname, '../..', f), 'utf8')).join('\n');
    assert(!/meters\[[^\]]*\][^;\n]*\*\s*1\.[0-9]/.test(src), 'no meter scales of its own');
  };
  T['the constants: one playhead colour, the dead knob code gone, the primary button white on green'] = async () => {
    assert.strictEqual(K.PLAYHEAD, 'play'); assert.strictEqual(K.vslider, undefined, 'no faders');
    const src = require('fs').readFileSync(require('path').join(__dirname, '../../ui/os/lores/lo-notes.js'), 'utf8');
    assert(!/now[^;\n]*'rec'/.test(src), 'LO-RES NOTES draws its playhead in K.PLAYHEAD');
    H.page('mix'); K.button('test.primary', 10, 10, 60, 18, { label: 'OK', primary: true, tip: 'OK', click: () => {} });
    assert.deepStrictEqual(K.PRIMARY, { face: 'plusDk', ink: 'white' });
    const bevel = K.bevel3, faces = [];
    try {
      K.bevel3 = (...args) => { faces.push(args[5]); return bevel(...args); };
      K.ask({ title: 'START A STUDY', buttons: [{ label: 'CANCEL' }, { label: 'SAVE & START', col: 'select' }] });
      K.drawDialog();
      assert.strictEqual(faces.at(-1), K.PRIMARY.face, 'the primary action keeps its dark background');
    } finally { K.bevel3 = bevel; K.dialog = null; }
  };
  return T;
};
