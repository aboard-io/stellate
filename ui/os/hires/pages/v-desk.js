// STELLATE 88: the MXA-88 desk (docs/STELLATE88.md section 35), for MIX (v-mix.js draws the page) and LO-RES's MIX.
// What a 1988 console and its rack had that the mixer lacked: a KEY on the COMPRESSOR and the NOISE GATE (another
// track, a kit's pad, a high-pass), sends taken before the fader, the polarity, two GROUP buses, a DRUMS track's
// pads each on a strip of its own (the drum track is the kit's bus), the master EQ, MONO, a phase meter, and an A/B of
// two mixes. The commands are here, and the pad and GROUP strips; the strips' own additions are drawn by v-mix.js.
// Every edit is a song edit (one undo step); MONO is a listen (the engine's, not the song's); A/B keeps two mixes in
// the screen's state and puts one back with one undo step.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops;
const clamp = Host.clamp;
const App = window.S88App, { SEND_COL, GROUP_COL, EQ_DEF, groupOf, SENDK, EQ_ORDER, eqFmt, bindRun } = App.deskLo; // (os/app/desk.js)
// ======================================================================= drawing: the strips
const short = (/** @type {unknown} */ s) => String(s || '');
// a send bar with its PRE switch (lit: before the fader)
/** @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {SliderOpts} bind @param {string} preCmd
 *  @param {CommandArgs} preArgs @param {Colour} col */
V.sendRow = (id, x, y, w, h, bind, preCmd, preArgs, col) => {
  K.slider(id, x, y, w - 13, h, Object.assign(bind, { inside: true, col }));
  K.button(id + 'p', x + w - 12, y, 12, h, { cmd: preCmd, args: preArgs, label: '', flat: true, iconSize: 12, col: 'amber', ink: 'ink' });
};
// a pad's strip: the pad (a click picks it for the insert panel), its insert, EQ, sends, pan, level, meter, M and S
/** @param {number} t @param {number} p @param {number} x @param {number} y @param {number} w @param {number} h */
V.padStripDraw = (t, p, x, y, w, h) => {
  const tr = M.song.tracks[t], st = V.padStrip(tr, p), col = G.TRACK[t % 8], sel = U.mix.sel && U.mix.sel.t === t && U.mix.sel.pad === p && U.track === t, A = { t, pad: p }, split = V.padSplit(tr, p);
  const off = V.padOff(tr, p);
  G.bevel(x, y, w, h, true, sel ? 'g13' : 'g11'); G.frame(x - 1, y - 1, w + 2, h + 2, sel ? 'ink' : 'g6');
  G.fill(x + 1, y + 1, w - 2, 16, col + 'd'); G.fill(x + 1, y + 1, 3, 16, col);
  K.elide('mx.pn' + t + '.' + p, x + 6, y + 9, w - 9, V.padShort(tr, p), off ? 'g6' : 'ink', 'small');
  K.region(x, y, w, 18, { id: 'mx.psel' + t + '.' + p, cursor: 'finger', cmd: 'pad.select', tip: V.padName(tr, p) + ' of ' + tr.name + (split ? ', on a strip of its own' : ', as it plays into the kit') + '. Click to edit its insert', click: () => C.exec('pad.select', A) });
  // its one insert, where a track's inserts are; the EQ, the level and the sends row for row with a track's (v-mix.js)
  const L = V.MIX_STRIP, stage = V.mixStage, bx = x + 2, bw = w - 4, eqOn = (st.eq || EQ_DEF()).on !== 0;
  let yy = y + L.TOP;
  stage('mx.pst.ins' + t + '.' + p, x + 1, yy, w - 2, 'INSERT'); yy += (L.compact ? 1 : 2) * L.CAP;
  const it = st.insert && st.insert.type !== 'OFF' ? st.insert : null, iy = yy;
  if (it) {
    G.fill(x + 2, iy, w - 4, 15, it.on === 0 ? 'g10' : V.insCol(it.type)); G.frame(x + 2, iy, w - 4, 15, sel ? 'white' : 'black');
    if (it.on===0) G.icon('mixBypass',x+3,iy+1,'ink');
    K.elide('mx.pil' + t + '.' + p, x + (it.on===0?17:5), iy + 8, w - (it.on===0?22:10), V.insShort(it.type, w - (it.on===0?22:10)), it.on === 0 ? 'g4' : 'ink', 'small');
    K.region(x + 2, iy, w - 4, 15, { id: 'mx.pins' + t + '.' + p, cursor: 'finger', cmd: 'pad.select', tip: (it.on===0?'Bypassed · ':'') + (D.INSERT_TIP[it.type] || it.type) + (V.keyed(it) && it.key >= 0 ? ', keyed by ' + V.keyText(M.song, it) : ''), click: () => C.exec('pad.select', A) });
  } else {
    const id = 'mx.pins' + t + '.' + p, hv = K.isHover(id);
    G.fill(x + 2, iy, w - 4, 15, hv ? 'plus' : 'g11'); G.icon('plus', x + w / 2 - 6, iy + 1, hv ? 'white' : 'g6');
    K.region(x + 2, iy, w - 4, 15, { id, cursor: 'finger', cmd: 'insert.add', tip: 'Add an insert to ' + V.padName(tr, p), click: () => { C.exec('pad.select', A); C.exec('insert.add', Object.assign({ type: 'TRANSIENT' }, A)); } });
  }
  yy += 3 * 17;
  stage('mx.pst.eq' + t + '.' + p, x + 1, yy, w - 2, 'EQ'); yy += L.CAP;
  K.button('mx.peq' + t + '.' + p, bx, yy, bw, L.BAR, { cmd: 'pad.eqOn', args: A, font: 'small', col: 'select', icon: null, label: 'EQ' }); yy += L.ROW;
  EQ_ORDER.forEach(([b, l]) => { K.slider('mx.pe' + b + t + '.' + p, bx, b === 'cut' ? yy - 1 : yy, bw, b === 'cut' ? L.BAR + 2 : L.BAR, bindRun('pad.eq', Object.assign({ band: b }, A), { label: l, inside: true, min: 0, max: 127, def: b === 'cut' ? 0 : EQ_DEF()[/** @type {keyof FullEq} */ (b)], fmt: eqFmt(b), col: eqOn ? col : 'g6' })); yy += L.ROW; });
  yy += L.CAP + (L.compact ? 12 : 20) + V.BAR_GAP; // (a pad has no trim of its own: the kit's, on the drum track's strip)
  stage('mx.pst.lev' + t + '.' + p, x + 1, yy, w - 2, 'LEVEL'); yy += L.CAP;
  K.slider('mx.ppan' + t + '.' + p, bx, yy, bw, L.BAR, bindRun('pad.pan', A, { label: 'PAN', inside: true, min: -100, max: 100, def: 0, fmt: K.pan, col: 'g3' })); yy += L.ROW;
  K.slider('mx.plev' + t + '.' + p, bx, yy, bw, L.BAR, bindRun('pad.level', A, { label: 'LEV', inside: true, min: 0, max: 127, def: 100, col })); yy += L.ROW;
  K.meter(bx, yy, bw, 5, ((M.status && M.status.mix && M.status.mix.pads && M.status.mix.pads[t]) || [])[p] || 0, { segs: 12 }); yy += 5 + V.BAR_GAP;
  stage('mx.pst.snd' + t + '.' + p, x + 1, yy, w - 2, 'SENDS'); yy += L.CAP;
  for (let k = 0; k < 3; ++k) { V.sendRow('mx.ps' + k + '.' + t + '.' + p, bx, yy, bw, L.BAR, bindRun('pad.send', Object.assign({ k }, A), { label: SENDK(k), min: 0, max: 100, def: 0 }), 'pad.sendPre', Object.assign({ k }, A), SEND_COL[k]); yy += L.ROW; }
  const hb = (w - 9) / 2, my = y + h - 22 - L.CAP;
  K.button('mx.pm' + t + '.' + p, x + 3, my, hb, 18, { cmd: 'pad.mute', args: A, label: '', col: 'g4', ink: 'white', acc: 'rec' });
  K.button('mx.ps' + t + '.' + p, x + 6 + hb, my, hb, 18, { cmd: 'pad.solo', args: A, label: '', col: 'amber', ink: 'ink' });
  stage('mx.pst.out' + t + '.' + p, x + 1, y + h - L.CAP - 2, w - 2, w >= 70 ? 'TO ' + tr.name : tr.name);
};
// a GROUP's strip: its name (double-click renames), remove, its three inserts, EQ, sends, pan, level, meter, M and S
/** @param {number} g @param {number} x @param {number} y @param {number} w @param {number} h */
V.groupStripDraw = (g, x, y, w, h) => {
  const s = M.song, gr = /** @type {Group & { name: string }} */ (groupOf(s, g)), col = GROUP_COL[g % 2], sel = !!U.mix.sel && U.mix.sel.g === g, A = { g };
  G.bevel(x, y, w, h, true, sel ? 'g13' : 'face'); G.frame(x - 1, y - 1, w + 2, h + 2, sel ? 'ink' : 'g5');
  G.fill(x + 1, y + 1, w - 2, 16, col);
  // Keep the bus number visible when both groups share a narrow desk.
  const font=w>=70?'ui':'small', name=gr.name || 'GROUP '+(g+1);
  const title=G.tw(name,font)<=w-22 ? name : /^GROUP [12]$/.test(name) ? 'BUS '+name.slice(-1) : (g+1)+' '+name;
  K.elide('mx.gn' + g, x + 4, y + 9, w - 22, title, 'ink', font);
  K.region(x, y, w - 16, 18, { id: 'mx.gsel' + g, cursor: 'finger', cmds: ['group.select', 'group.rename'], tip: gr.name + ', a group bus. Click to edit it, double-click to rename it', click: () => C.exec('group.select', A), dbl: () => C.exec('group.rename', A) });
  K.button('mx.grm' + g, x + w - 15, y + 3, 12, 12, { cmd: 'group.remove', args: A, label: '', icon: 'del', flat: true, face: col, iconSize: 12 });
  const n = s.tracks.filter(t => ((t.out || 0) | 0) === g + 1).length;
  G.fill(x + 2, y + 19, w - 4, 14, 'g11');
  K.elide('mx.gin' + g, x + 4, y + 26, w - 8, n ? n + ' TRACK' + (n > 1 ? 'S' : '') : 'EMPTY', n ? 'g3' : 'g6', 'small');
  K.region(x + 2, y + 19, w - 4, 14, { id: 'mx.gint' + g, tip: n ? s.tracks.filter(t => ((t.out || 0) | 0) === g + 1).map(t => t.name).join(', ') + ' go to ' + gr.name : 'Send a track here with OUT on its strip' });
  // the inserts, the EQ, its dynamics where a track's trim is, the level and the sends: row for row with a track's
  const L = V.MIX_STRIP, stage = V.mixStage, bx = x + 2, bw = w - 4, eqOn = (gr.eq || {}).on !== 0;
  let yy = y + L.TOP;
  const glat = App.mixLo.latGroup(g); // (section 69: its latency, when its tracks or inserts make it late)
  stage('mx.gst.ins' + g, x + 1, yy, w - 2, 'INSERTS', glat > 0 ? App.mixLo.latMs(glat) : undefined);
  if (glat > 0) K.region(x + 1, yy, w - 2, L.CAP, { id: 'mx.glat' + g, tip: 'Latency ' + App.mixLo.latMs(glat) + ': its tracks\' and its inserts\'' });
  yy += (L.compact ? 1 : 2) * L.CAP;
  const list = gr.inserts || [], iy = yy;
  for (let k = 0; k < 3; ++k) {
    const it = list[k], sy = iy + k * 17, id = 'mx.gins' + g + '.' + k, on = sel && U.mix.slot === k;
    if (it) {
      G.fill(x + 2, sy, w - 4, 15, it.on === 0 ? 'g10' : V.insCol(it.type)); G.frame(x + 2, sy, w - 4, 15, on ? 'white' : 'black');
      if (it.on===0) G.icon('mixBypass',x+3,sy+1,'ink');
      K.elide(id + 'l', x + (it.on===0?17:5), sy + 8, w - (it.on===0?22:10), V.insShort(it.type, w - (it.on===0?22:10)), it.on === 0 ? 'g4' : 'ink', 'small');
      K.region(x + 2, sy, w - 4, 15, { id, cursor: 'finger', cmd: 'mix.slot', tip: (it.on===0?'Bypassed · ':'') + (D.INSERT_TIP[it.type] || it.type) + (V.keyed(it) && it.key >= 0 ? ', keyed by ' + V.keyText(s, it) : ''), click: () => C.exec('mix.slot', { g, slot: k }) });
    } else if (k === list.length) {
      const hv = K.isHover(id);
      G.fill(x + 2, sy, w - 4, 15, hv ? 'plus' : 'g11'); G.icon('plus', x + w / 2 - 6, sy + 1, hv ? 'white' : 'g6');
      K.region(x + 2, sy, w - 4, 15, { id, cursor: 'finger', cmd: 'insert.add', tip: 'Add an insert to ' + gr.name, click: () => { C.exec('group.select', A); C.exec('insert.add', { g, type: 'COMPRESSOR' }); } });
    } else G.fill(x + 2, sy, w - 4, 15, 'g12');
  }
  yy += 3 * 17;
  stage('mx.gst.eq' + g, x + 1, yy, w - 2, 'EQ'); yy += L.CAP;
  K.button('mx.geq' + g, bx, yy, bw, L.BAR, { cmd: 'group.eqOn', args: A, font: 'small', col: 'select', icon: null, label: 'EQ' }); yy += L.ROW;
  EQ_ORDER.forEach(([b, l]) => { K.slider('mx.ge' + b + g, bx, b === 'cut' ? yy - 1 : yy, bw, b === 'cut' ? L.BAR + 2 : L.BAR, bindRun('group.eq', Object.assign({ band: b }, A), { label: l, inside: true, min: 0, max: 127, def: b === 'cut' ? 0 : EQ_DEF()[/** @type {keyof FullEq} */ (b)], fmt: eqFmt(b), col: eqOn ? col : 'g6' })); yy += L.ROW; });
  // its dynamics now (a bus compressor's reduction)
  const gs = ((M.status && M.status.mix && M.status.mix.groups) || [])[g] || {};
  stage('mx.gst.dyn' + g, x + 1, yy, w - 2, 'DYNAMICS'); yy += L.CAP;
  const dh = L.compact ? 12 : 20;
  G.well(bx, yy, bw, dh, 'well');
  if (gs.dyn > 0.05) G.fill(bx + 1, yy + 1, (bw - 2) * clamp(gs.dyn / 12, 0, 1), 2, 'amber');
  K.label('mx.gdy' + g, bx + 2, yy + dh / 2 + 1, bw - 4, gs.dyn > 0.05 ? '-' + gs.dyn.toFixed(1) + ' DB' : 'BUS', 'wellText', 'small');
  K.region(bx, yy, bw, dh, { id: 'mx.gdyn' + g, tip: 'What its dynamics take off now' }); yy += dh + V.BAR_GAP;
  stage('mx.gst.lev' + g, x + 1, yy, w - 2, 'LEVEL'); yy += L.CAP;
  K.slider('mx.gpan' + g, bx, yy, bw, L.BAR, C.bind('group.pan', A, { label: 'PAN', inside: true, col: 'g3' })); yy += L.ROW;
  K.slider('mx.glev' + g, bx, yy, bw, L.BAR, C.bind('group.level', A, { label: 'LEV', inside: true, col })); yy += L.ROW;
  K.meter(bx, yy, bw, 5, gs.peak || 0, { segs: 12 }); yy += 5 + V.BAR_GAP;
  stage('mx.gst.snd' + g, x + 1, yy, w - 2, 'SENDS'); yy += L.CAP;
  for (let k = 0; k < 3; ++k) { V.sendRow('mx.gs' + k + '.' + g, bx, yy, bw, L.BAR, C.bind('group.send', Object.assign({ k }, A), { label: SENDK(k) }), 'group.sendPre', Object.assign({ k }, A), SEND_COL[k]); yy += L.ROW; }
  const hb = (w - 9) / 2, my = y + h - 22 - L.CAP;
  K.button('mx.gm' + g, x + 3, my, hb, 18, { cmd: 'group.mute', args: A, label: '', col: 'g4', ink: 'white', acc: 'rec' });
  K.button('mx.gso' + g, x + 6 + hb, my, hb, 18, { cmd: 'group.solo', args: A, label: '', col: 'amber', ink: 'ink' });
  stage('mx.gst.out' + g, x + 1, y + h - L.CAP - 2, w - 2, w >= 70 ? 'TO MASTER' : 'MASTER');
};
// the KEY row of a keyed insert's editor: what it listens to, and the key's high-pass
/** @param {CommandArgs} A @param {Insert} it @param {number} x @param {number} y @param {number} w */
V.keyRow = (A, it, x, y, w) => {
  const ch = V.keyChoices(M.song, A);
  if (!V.keyed(it)) { K.pick('mx.ikey', x, y, w, 16, Object.assign(bindRun('insert.key', A, { label: 'KEY', lw: 76, opts: ch.map((/** @type {{ label: string }} */ q) => q.label), def: 0, menuW: 210 }), { short: (/** @type {number} */ v) => (ch[v] || ch[0]).label })); return; } // (a VOCODER's)
  const half = Math.floor((w - 4) / 2);
  K.pick('mx.ikey', x, y, half, 16, Object.assign(bindRun('insert.key', A, { label: 'KEY', lw: 34, opts: ch.map((/** @type {{ label: string }} */ q) => q.label), def: 0, menuW: 210 }), { short: (/** @type {number} */ v) => (ch[v] || ch[0]).label }));
  K.slider('mx.ikhp', x + half + 4, y, w - half - 4, 16, bindRun('insert.keyHp', A, { label: 'KEY HP', lw: 50, vw: 46, min: 0, max: 127, def: 0, fmt: (/** @type {number} */ v) => v > 0 ? Math.round(M.eqCutHz(v)) + ' HZ' : 'OFF', col: 'g3' }));
};
// the master's rows: its EQ, MONO, A/B, and the phase meter (the correlation, the mid and the side)
/** @param {number} x @param {number} y @param {number} w */
V.masterDesk = (x, y, w) => {
  const m = (M.song.mix || {}), on = !!m.eq && m.eq.on !== 0, bw = Math.floor((w - 34 - 4 * 3) / 4);
  K.button('mx.meq', x, y, 30, 16, { cmd: 'mix.eqOn', font: 'small', col: 'select', icon: null, label: 'EQ' });
  [['low', 'LO'], ['mid', 'MID'], ['high', 'HI'], ['cut', 'LC']].forEach(([b, l], j) => K.slider('mx.me' + b, x + 34 + j * (bw + 3), y, bw, 16, bindRun('mix.eq', { band: b }, { label: l, inside: true, min: 0, max: 127, def: b === 'cut' ? 0 : EQ_DEF()[/** @type {keyof FullEq} */ (b)], fmt: b === 'cut' ? eqFmt(b) : (/** @type {number} */ v) => { const d = Math.round(M.eqDb(v)); return (d > 0 ? '+' : '') + d; }, col: on ? 'g3' : 'g6' }))); // (whole dB: four bars in a row)
  const y2 = y + 20;
  K.button('mx.monoL', x, y2, 64, 18, { cmd: 'mix.mono', font: 'small', col: 'amber', ink: 'ink', label: 'MONO' });
  K.button('mx.abA', x + 68, y2, 54, 18, { cmd: 'mix.ab', args: { v: 0 }, font: 'small', col: 'select', icon: null, label: 'MIX A' });
  K.button('mx.abB', x + 124, y2, 54, 18, { cmd: 'mix.ab', args: { v: 1 }, font: 'small', col: 'select', icon: null, label: 'MIX B' });
  K.button('mx.keep',x+182,y2,w-182,18,{cmd:'mix.abForget',label:'KEEP',icon:'check',font:'small'});
  V.stereoMeter(x,y2+23,w);
};
// The engine reports +1 for an empty buffer. With both levels at the
// measurement floor there is no signal to compare, so park the needle.
/** @param {number} x @param {number} y @param {number} w */
V.stereoMeter = (x,y,w) => {
  const st=M.status?.mix, mid=st?.mid, side=st?.side;
  const active=mid>-100 || side>-100;
  const c=active && st && Number.isFinite(st.corr) ? clamp(st.corr,-1,1) : null;
  const col=c==null?'lcdText':c<0?'rec':c<0.3?'amber':'lcdText';
  const value=c==null?'--':(c>=0?'+':'')+c.toFixed(2);
  const left=x+112, width=w-133;
  G.well(x,y,w,42,'lcd');
  K.label('mx.corrL',x+6,y+11,91,'PHASE '+value,col,'small');
  K.label('mx.minus',left-18,y+11,16,'-1','lcdText','small');
  K.label('mx.plus',left+width+4,y+11,16,'+1','lcdText','small');
  G.fill(left,y+10,width,1,'lcdDim');
  for (const frac of [0,0.25,0.5,0.75,1]) {
    const h=frac===0.5?7:3;
    G.fill(left+Math.round((width-1)*frac),y+10-h,1,2*h+1,'lcdDim');
  }
  if (c!=null) G.fill(left+Math.round((width-3)*(c+1)/2),y+4,3,13,col);
  K.region(x,y,w,20,{id:'mx.corr',tip:'Left and right correlation '+value+'. Below zero, listen in mono for parts that fade.'});
  const half=Math.floor(w/2);
  const level=(/** @type {number} */ db)=>db>-100?Math.round(db)+' DB':'--';
  K.label('mx.mid',x+6,y+31,half-8,'MID  '+level(mid),'lcdText','small');
  K.label('mx.side',x+half+4,y+31,half-8,'SIDE  '+level(side),'lcdText','small');
  K.region(x,y+21,w,21,{id:'mx.ms',tip:'Mid is what you hear in mono. Side is the difference between left and right.'});
};
})();
