// STELLATE 88: LO-RES MIX (spec 13.6, 13.7; 14.2's MIX without knobs). STRIP: one track's strip, its bars played as
// PERFORM plays them (with RECORD GESTURES on, written into the pattern as lanes): LEVEL and PAN, the strip EQ, the
// three sends; its role. INSERTS: the track's three slots (a type each, on or bypassed, moved or
// copied to another strip), the one chosen opened: its mix, its settings, a trance gate's steps, presets. EFFECTS: the
// DSP-88's chain (3.1): the three effects in the chain's order, each feeding the next, moved left and right, REVERB LAST,
// the revision; the one chosen opened. MASTER: SMART MIX, the master level, the MXA-88's settings and what it measures.
// STRIP ends with THE STAGE: where the track sits (PLACE's cube), the track the point, one at a time.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, V = window.S88V, U = V.U, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo);
const clamp = Host.clamp;
const SEND_COL = ['t3', 't5', 't6'];
const ML = () => window.S88App.mixLo; // (os/app/mix.js: the latency readouts, section 69)
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
/** @param {string} cmd @param {CommandArgs} args */
const sendSwitch = (cmd, args) => {
  const o = C.buttonOpts(cmd, args);
  return B(cmd, args, o.on ? 'PRE' : 'POST', o.icon, { col: 'amber', ink: 'ink', w: 60 });
};
const perf = (/** @type {number} */ t, /** @type {string} */ k, /** @type {string} */ label, /** @type {Colour} */ col) => ({ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.perfBar('lo.mx.' + k + '.' + t, t, k, x, y, w, h, { label, col }) });
C.defs('lores', [
  { id: 'lo.fx', args: { k: 'int' }, label: (c, a) => 'EFFECT ' + 'ABC'[a.k] , noIcon: 'its letter', on: (c, a) => (U.lo.fx | 0) === a.k, when: (c, a) => a.k >= 0 && a.k < 3, tip: (c, a) => 'Effect ' + 'ABC'[a.k] + ': ' + ((M.song.fx[a.k] || {}).type || 'OFF'), gen: (c, r) => ({ k: Math.floor(r() * 3) }), run: (c, a) => { U.lo.fx = a.k; } },
]);
/** @param {Rect} r @param {LoPage} p @param {string} [title] */
const head = (r, p, title) => { const b = LO.header(r, p); return b; };

// THE STAGE (docs/HIG.md 13): where the track sits, at the strip's foot: PLACE's cube (V.placeCube, LO.cube), the track
// the point (a drag one undo step), the other tracks named in it, AHEAD, LEFT, RIGHT and BEHIND a tap away, REC and
// WANDER its motion. One track at a time, as the strip: the arrows over it choose another
/** @param {number} h the form's height: the cube fits in it whole @returns {LoRow[]} */
const stageRows = h => { const P = window.S88App.placeAxes, q = window.S88App.placeOf(V.tr()), y = P.y(q.dist), z = P.z(q.el);
  return [{ head: 'THE STAGE' }, ...LO.cube('lo.mx.k', V.placeCube(), { h: Math.min(96, h - 2 * LO.GAP), places: [['AHEAD', 0], ['LEFT', -90], ['RIGHT', 90], ['BEHIND', 180]].map(([name, az]) => ({ name: String(name), at: [P.x(+az), y, z] })) })]; };

// ======================================================================= STRIP
/** @param {Rect} r @param {LoPage} p */
function strip(r, p) {
  const b = head(r, p), t = U.track, tr = M.song.tracks[t], col = G.TRACK[t % 8], eqOn = (tr.eq || {}).on !== 0, roles = LO.optsOf('track.role', { t });
  LO.trackHeader(b.x + 2, b.y, b.w - 4, 26);
  LO.form('lo.mx.st', { x: b.x + 2, y: b.y + 28, w: b.w - 4, h: b.h - 28 }, [
    { row: [perf(t, 'LEVEL', 'LEVEL', col), perf(t, 'PAN', 'PAN', 'g3')] },
    { row: [B('track.eqOn', { t }, 'EQ', null, { col: 'select', w: 40 }), perf(t, 'EQLO', 'EQ LOW', eqOn ? col : 'g6')].map((/** @type {LoCell} */ c) => c.btn && c.btn.w ? Object.assign({ w: c.btn.w }, c) : c) },
    perf(t, 'EQMID', 'EQ MID', eqOn ? col : 'g6'), perf(t, 'EQMIDF', 'MID FREQ', eqOn ? col : 'g6'), perf(t, 'EQHI', 'EQ HIGH', eqOn ? col : 'g6'),
    { bar: 'track.eqCut', args: { t }, label: 'LOW CUT', col: eqOn ? col : 'g6', o: { min: 0, max: 127, def: 0, step: 1, fmt: V.cutText } },
    ...[0, 1, 2].map(k => ({ row: [perf(t, 'SEND' + 'ABC'[k], 'SEND ' + 'ABC'[k] + ' ' + ((M.song.fx[k] || {}).type || 'OFF'), SEND_COL[k]), sendSwitch('track.sendPre', { t, k })].map(wd) })),
    { bar: 'track.width', args: { t }, label: 'WIDTH', col: 'g3' },
    { pick: 'track.role', args: { t }, label: 'ROLE', opts: roles },
    // the MXA-88 desk (section 35): where it goes, its polarity
    { row: [{ pick: 'track.out', args: { t }, label: 'OUT', w: '2fr' }, B('track.phase', { t }, 'INVERT', 'mixPolarity', { col: 'amber', ink: 'ink' })] },
    ...(ML().latOf(t) > 0 ? [{ text: 'LATENCY ' + ML().latMs(ML().latOf(t)) + (M.pdc !== false ? '' : ', PDC OFF'), col: 'g4' }] : []), // (section 69: when its inserts make it late)
    ...stageRows(b.h - 28),
  ]);
}
const wd = (/** @type {LoCell} */ c) => c && c.btn && c.btn.w ? Object.assign({ w: c.btn.w }, c) : c;

// ======================================================================= INSERTS
const insArgs = (/** @type {number} */ slot) => Object.assign({ slot }, V.deskSel());
// Edit the installed block in place. Script's draft and the mixer scroll
// position stay where the player left them.
/** @param {Rect} r @param {LoPage} p */
function source(r,p) {
  const app = window.S88App, owner = V.deskSel();
  const it = V.insList(M.song,owner)[U.mix.slot];
  const program = app.designProg(M.song);
  if (!program?.spl || program.graph || it?.type !== 'USER' || it.prog !== U.design.prog) return inserts(r,p);
  const saved = app.designText(program), {field,face} = V.designField(program,saved);
  const x = r.x+2, y = r.y+1, right = r.x+r.w-2, edited = field.src !== saved;
  LO.btn('lo.mx.back',x,y,28,26,{cmd:'lo.view',args:{page:'mix',v:'inserts'},label:'',icon:'left',tip:'Back to the insert controls'});
  const count = app.effectTargets().list.length, shared = count > 1;
  const full = (M.song.micro?.length || 0) >= 64;
  const left = right-(shared ? 182 : 138);
  K.elide('lo.mx.program',x+33,y+13,left-x-36,program.name,'ink','small');
  LO.btn('lo.mx.revert',left,y,shared?30:72,26,{cmd:'design.textRevert',label:shared?'':'REVERT',icon:shared?'undo':null,disabled:U.design.text==null && !edited});
  if (shared) LO.btn('lo.mx.only',left+32,y,84,26,{cmd:'design.text',args:{value:field.src,only:true},label:'THIS ONE',icon:null,disabled:!edited || full});
  LO.btn('lo.mx.apply',right-64,y,64,26,{cmd:'design.text',args:{value:field.src},label:shared?'ALL '+count:'APPLY',icon:null,primary:true,disabled:!edited});
  const notice = field.message || face?.warning || (shared && full ? 'Design bank full. Only shared edits available.' : '');
  const lines = notice ? G.wrap(notice,r.w-8,'small').slice(0,2) :
    [V.insName(M.song,owner)+'  ·  INSERT '+(U.mix.slot+1)+(edited ? '  ·  DRAFT' : '')];
  field.draw(x,y+28,r.w-4,r.h-31-12*lines.length);
  lines.forEach((s,i)=>K.elide('lo.mx.status'+i,x+2,r.y+r.h-7-12*(lines.length-i-1),r.w-8,s,field.message?'recDk':'ink','small'));
}
/** @param {Rect} r @param {LoPage} p */
function inserts(r, p) {
  const b = head(r, p), t = U.track, sel = V.deskSel(), list = V.insList(M.song, sel), col = sel.g != null ? V.GROUP_COL[sel.g % 2] : G.TRACK[t % 8];
  const slot=U.mix.slot=clamp(U.mix.slot,0,Math.max(0,list.length-1)), it=list[slot];
  const badge=it && V.insertBadge(it);
  LO.trackHeader(b.x+2,b.y,b.w-4,26,{
    owner:sel,col,icon:badge?.glyph || (sel.g!=null?'mixRoute':sel.pad!=null?V.drumFace(M.song.tracks[t],sel.pad).icon || 'mDRUMS':undefined),
    line:badge?(it.on===0?'OFF  ':'')+(slot+1)+'  '+badge.name:'',
    extra:it?[{id:'lo.mx.bypass',w:30,o:{cmd:'insert.bypass',args:insArgs(slot),label:'',col:'play',ink:'ink'}}]:[]
  });
  /** @type {LoRow[]} */ const rows = [];
  const track=sel.g==null && sel.pad==null;
  // Move and Copy address track slots. Pads and groups have their own
  // Remove button and must never open the underlying track's slot menu.
  const menu=(/** @type {number} */ slot)=>B('lo.sheet',{kind:'slot',slot},'','more16',{w:30,tip:'Move, copy or remove insert '+(slot+1)});
  const guide=badge?.program && window.S88App.studioGuide(insArgs(slot));
  const duration=window.S88App.tapeDuration(insArgs(slot));
  if (duration!==null) rows.push({pick:'insert.duration',args:insArgs(slot),label:'LOOP'});
  if (guide?.choices.length) rows.push(
    {row:guide.choices.map(({args,label,...opts})=>B('insert.param',args,label,null,opts))},
    {text:guide.hint,col:'ink'});
  if (list.length>1) list.forEach((x,s)=>{
    const args=insArgs(s), {name,glyph}=V.insertBadge(x);
    const row=[B('mix.slot',args,(s+1)+' '+name,glyph,{on:slot===s,col:'select',w:'2fr',tip:'Open '+name}),
      B('insert.bypass',args,x.on===0?'OFF':'ON',C.iconOf('insert.bypass',args),{col:'play',ink:'ink'})];
    if (track) row.push(menu(s));
    rows.push({row});
  });
  // (no insert yet: the one button that adds the first. With one open, ADD is a small button of its row: its settings come first)
  const room = list.length < V.insMax(sel);
  if (room && !(it && badge)) rows.push({ row: [B('lo.sheet', { kind: 'insertAdd' }, 'ADD AN INSERT', 'plus', { primary: true })] });
  if (it && badge) {
    const A = insArgs(slot), ps = D.insertParams(it, M.song);
    const { program, face } = badge;
    /** @type {LoCell[]} */
    const type=[{pick:'insert.type',args:A,label:'TYPE'}];
    if (track) {
      type.push(B('lo.sheet',{kind:'insertPresets',slot},'PRESETS','star'));
      if (list.length===1) type.push(menu(slot));
      else for (const d of [-1,1]) type.push(B('insert.move',{...A,to:slot+d},'',d<0?'up':'down',{w:30}));
    } else type.push(B('insert.remove',A,'','trash',{w:30}));
    if (room) type.push(B('lo.sheet',{kind:'insertAdd'},'','plus',{w:30,tip:'Add an insert'}));
    rows.push({row:type});
    if (it.type === 'USER') {
      if (program?.spl && !program.graph) {
        const args = { page:'mix',v:'source' };
        rows.push({row:[{pick:'insert.prog',args:A,label:'DESIGN'},
          B('lo.view',args,'','pencil',{w:30,tip:'Edit the SPL effect shared by all copies',click:()=>{
            C.exec('design.prog',{value:it.prog}); C.exec('lo.view',args);
          }})]});
      }
      else if (LO.optsOf('insert.prog', A).length > 1) rows.push({ pick: 'insert.prog', args: A, label: 'DESIGN' });
      else rows.push({ text: 'OPEN AN EFFECT IN SCRIPT AND RUN IT.', col: 'ink' },
        B('lo.card', {card: 'script'}, 'OPEN SCRIPT', 'shText'));
    }
    // (its SETTING cube, under its program: the face, its three settings a point, REC and WANDER its automation; the rest under it)
    // (an effect with a picture: the picture its face, its handles a finger's size, EXPAND beside it laying the cube over
    // the screen, REC and WANDER there; docs/HIG.md 14. The settings its handles move are not bars under it)
    const fc = V.fxCube(A), pic = V.fxPicture(A, 'lo.mx.ic', { touch: LO.MIN });
    const cubeK = new Set(pic ? (pic.handles || []).map(q => /** @type {number} */ ((q.args || {}).k)) : fc ? (window.S88App.fxAxes(M.song, it, face, A) || []).map(ax => ax.k) : []);
    if (pic) rows.push({ h: 96, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
      const side = fc ? 76 : 0, pw = w - (side ? side + LO.GAP : 0);
      if (fc && U.cubeFocus === 'lo.mx.ic') K.cube('lo.mx.ic', x, y, pw, h, Object.assign({}, fc, { bare: true, touch: LO.MIN, views: /** @type {CubeViewName[]} */ (['slices']) })); // (laid over the screen: here only its place)
      else K.picture('lo.mx.ic', x, y, pw, h, pic);
      if (fc) LO.btn('lo.mx.ic.t0', x + w - side, y, side, LO.ROW, { cmd: 'cube.focus', args: { id: 'lo.mx.ic' }, label: 'EXPAND', icon: 'full', tip: 'The effect\'s cube on the whole screen, its picture beside it' });
      if (fc && C.can('insert.wander', A)) LO.btn('lo.mx.ic.t1', x + w - side, y + LO.ROW + LO.GAP, side, LO.ROW, { cmd: 'insert.wander', args: A, label: 'WANDER', icon: 'random' }); } }); // (under it, its automation at a touch: REC is a gesture, in the cube)
    else if (fc) rows.push(...LO.cube('lo.mx.ic', fc, { h: 96, places: [] }));
    if (V.hasKey(it)) rows.push({pick:'insert.key',args:A,label:window.S88App.keyCaption(M.song,it),showIcon:true});
    if (V.keyed(it)) {
      rows.push({ bar: 'insert.keyHp', args: A, label: 'SIDECHAIN LOW CUT', col: 'g3', o: { min: 0, max: 127, def: 0, step: 1, fmt: V.cutText } });
    }
    rows.push({ bar: 'insert.mix', args: A, label: 'MIX', col, wide: true, o: { min: 0, max: 100, def: 100, step: 1, fmt: K.pct } });
    { const ms = window.S88App.insModes(it.type); if (ms.length) rows.push({ pick: 'insert.mode', args: A, label: 'MODE', opts: ms }); }
    if (face) {
      for (const { k, heading } of V.faceRows(face.controls, face.controls.map((_, i) => i).filter(i => !cubeK.has(i)))) {
        if (heading) rows.push({ head: heading });
        if (k===0 && duration) continue;
        const initial = program?.defaults?.[k] ?? 50;
        rows.push(LO.faceRow(face.controls[k], 'insert.param', { ...A, k }, 100, initial, col));
      }
    } else if (it.type !== 'USER' || program) ps.forEach((q, k) => { if (cubeK.has(k)) return; const a = Object.assign({ k }, A), get = () => it.p && it.p[k] != null ? it.p[k] : q.def != null ? q.def : 50;
      if (q.list) rows.push({ pick: 'insert.param', args: a, label: q.label, opts: q.list });
      else rows.push({ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.bar('lo.mx.ip' + k, x, y, w, h, { cmd: 'insert.param', args: a, get, set: v => C.exec('insert.param', Object.assign({ value: v }, a)), min: q.min != null ? q.min : 0, max: q.max != null ? q.max : 100, def: q.def != null ? q.def : 50, step: 1, tip: C.tipOf('insert.param', a), dest: V.destFor ? V.destFor('insert.param', a) : null }, program?.knobs?.[k] || q.label, col) }); });
    if (it.type === 'TRANCE GATE') { rows.push({ head: 'GATE' }); const ps2 = V.playStep(t);
      for (let h = 0; h < 2; ++h) rows.push({ row: Array.from({ length: 8 }, (_, j) => { const k = h * 8 + j; return B('insert.gate', Object.assign({ k }, A), String(k + 1), null, { col: ps2 != null && ps2 % 16 === k ? 'play' : col, ink: 'ink' }); }) }); }
    if (it.type === 'FIR ECHO') { rows.push({ head: 'TAPS' }); // (section 62: the echo's eight taps; moving one makes them OWN)
      for (let k = 0; k < 8; ++k) { const a = Object.assign({ k }, A);
        rows.push({ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.bar('lo.mx.fir' + k, x, y, w, h, { cmd: 'insert.fir', args: a, get: () => M.firTaps(it)[k], set: v => C.exec('insert.fir', Object.assign({ value: v }, a)), min: -128, max: 127, def: k ? 0 : 127, step: 1, tip: C.tipOf('insert.fir', a) }, 'TAP ' + (k + 1), col) }); } }
  }
  LO.form('lo.mx.in', { x: b.x + 2, y: b.y + 28, w: b.w - 4, h: b.h - 28 }, rows.concat(LO.audRows()).map(rw => rw.row ? Object.assign(rw, { row: rw.row.map(c => c && c.btn && c.btn.w ? Object.assign({ w: c.btn.w }, c) : c) }) : rw));
}
LO.opts['insert.key']=args=>window.S88App.keyOptions(M.song,args);
LO.opts['insert.type'] = args => window.S88App.effectOptions(D.INSERTS, args.pad != null);
LO.opts['fx.type'] = () => window.S88App.effectOptions(D.FX_TYPES);
// The insert editor can address a different strip from the Notes track.
// Use the same owner address as the desktop mixer when changing strips.
LO.SHEETS.insertOwners=()=>{
  const s=M.song, sel=V.deskSel();
  /** @type {LoItem[]} */
  const items=[];
  /** @param {InsWhere} owner @param {string} icon @param {Colour} col */
  function add(owner,icon,col) {
    const list=V.insList(s,owner);
    const on=owner.g===sel.g && owner.t===sel.t && owner.pad===sel.pad;
    items.push({label:V.insName(s,owner),icon,col,on,cmd:'mix.slot',args:{...owner,slot:on?U.mix.slot:0},
      hint:list.length?list.map(it=>V.insertBadge(it).name).join(' · '):''});
  }
  items.push({head:'TRACKS'});
  s.tracks.forEach((tr,t)=>add({t},D.MODE_ICON[tr.mode] || 'mPOLY',G.TRACK[t%8]));
  if (s.groups?.length) {
    items.push({head:'GROUPS'});
    s.groups.forEach((_,g)=>add({g},'mixRoute',V.GROUP_COL[g%2]));
  }
  s.tracks.forEach((tr,t)=>{
    if (tr.mode!==3 || !tr.kit) return;
    items.push({head:tr.name+' · PADS'});
    tr.kit.slice(0,8).forEach((_,pad)=>add({t,pad},'mDRUMS',G.TRACK[t%8]));
  });
  return {title:'INSERTS',items,per:1};
};
LO.SHEETS.insertAdd = () => {
  const sel = V.deskSel();
  const opts = window.S88App.effectOptions(D.INSERTS, sel.pad != null).filter(o => o.label !== 'OFF' && !o.disabled);
  const rows = K.groupRows(opts)?.rows || opts;
  return { title: 'ADD AN INSERT', items: rows.map((/** @type {MenuItem} */ row) => {
    const type = row.label || '';
    if (row.sep) return { head: type };
    return { label: type, icon: row.icon, tip: row.tip, cmd: 'insert.add', args: { type, ...sel }, leads: type === 'TRANCE GATE' ? ['insert.gate'] : null,
      act: () => {
        const n = V.insList(M.song, sel).length;
        C.exec('insert.add', { type, ...sel });
        if (V.insList(M.song, sel).length > n) U.mix.slot = n;
      } };
  }) };
};

// ======================================================================= PADS: a DRUMS track's pad strips (section 35), one at a time
const EQB = () => V.EQ_BANDS || [];
/** @param {Rect} r @param {LoPage} p */
function pads(r, p) {
  const b = head(r, p), t = U.track, tr = M.song.tracks[t], col = G.TRACK[t % 8];
  LO.trackHeader(b.x + 2, b.y, b.w - 4, 26);
  const box = { x: b.x + 2, y: b.y + 28, w: b.w - 4, h: b.h - 28 };
  if (!tr || tr.mode !== 3 || !Array.isArray(tr.kit)) { LO.form('lo.mx.pd', box, [{ text: 'A DRUMS TRACK HAS A STRIP FOR EACH PAD', col: 'g4' }]); return; }
  const pd = U.pad, A = { t, pad: pd }, st = V.padStrip(tr, pd), eqOn = (st.eq || {}).on !== 0, it = st.insert && st.insert.type !== 'OFF' ? st.insert : null;
  const padBtn = (/** @type {number} */ k) => {
    const {icon,status,off}=V.padMix(tr,k), face=V.drumFace(tr,k);
    return B('pad.select', { t, pad: k }, face.label, icon || face.icon, { on:k===pd, col:'select', inkOff:off?'g5':'ink',
      tip:[V.padName(tr,k),status,V.padSplit(tr,k)?'On its own strip':''].filter(Boolean).join('. ') });
  };
  const rows = [
    { row: [0, 1, 2, 3].map(padBtn) }, { row: [4, 5, 6, 7].map(padBtn) },
    { row: [B('pad.eqOn', A, 'EQ', 'eqBands', { col: 'select' }), B('pad.mute', A, 'MUTE', 'mixMute', { col: 'g4', ink: 'white' }), B('pad.solo', A, 'SOLO', 'mixSolo', { col: 'amber', ink: 'ink' }), B('pad.reset', A, '', 'init', { w: 30 })].map(wd) },
    { head: V.padName(tr, pd) + (V.padSplit(tr, pd) ? ' · ITS OWN STRIP' : ' · AS IT CAME') },
    { bar: 'pad.level', args: A, label: 'LEVEL', col, o: { min: 0, max: 127, def: 100, step: 1 } },
    { bar: 'pad.pan', args: A, label: 'PAN', col: 'g3', o: { min: -100, max: 100, def: 0, step: 1, fmt: K.pan } },
    ...[0, 1, 2].map(k => ({ row: [{ bar: 'pad.send', args: Object.assign({ k }, A), label: 'SEND ' + 'ABC'[k] + ' ' + ((M.song.fx[k] || {}).type || 'OFF'), col: SEND_COL[k], o: { min: 0, max: 100, def: 0, step: 1 } }, sendSwitch('pad.sendPre', Object.assign({ k }, A))].map(wd) })),
    ...EQB().map(([k, l, nm]) => ({ bar: 'pad.eq', args: Object.assign({ band: k }, A), label: nm, col: eqOn ? col : 'g6', o: { min: 0, max: 127, def: k === 'cut' ? 0 : k === 'midF' ? 55 : 64, step: 1 } })),
    it ? insertRow(it,{...A,slot:0})
      : { row: [B('insert.add', Object.assign({ type: 'TRANSIENT' }, A), 'ADD A TRANSIENT', 'plus', { primary: true }), B('insert.add', Object.assign({ type: 'NOISE GATE' }, A), 'A NOISE GATE', 'plus', { primary: true })] },
  ];
  LO.form('lo.mx.pd', box, rows);
}

/** @param {Insert} it @param {CommandArgs} args */
function insertRow(it,args) {
  const {name,glyph:icon}=V.insertBadge(it);
  return {row:[B('mix.slot',args,(args.slot+1)+' '+name,icon,{w:'2fr',tip:'Edit '+name,click:()=>{
    C.exec('mix.slot',args); C.exec('lo.view',{page:'mix',v:'inserts'});
  }}),B('insert.bypass',args,it.on===0?'OFF':'ON',C.iconOf('insert.bypass',args),{col:'play',ink:'ink'})].map(wd)};
}
LO.SHEETS.groupInputs=sh=>({per:1,title:'BUS '+(sh.i+1)+' · '+(M.song.groups?.[sh.i]?.name || 'TRACKS'),
  items:window.S88App.deskLo.groupInputs(M.song,sh.i)});

// ======================================================================= GROUPS: the two group buses (section 35)
/** @param {Rect} r @param {LoPage} p */
function groupsView(r, p) {
  const b = head(r, p), gs = M.song.groups || [];
  if (!gs.length) { LO.form('lo.mx.gr', b, [{ text: 'Use one fader for several tracks.', col: 'g4' }, { row: [B('group.add', {}, 'ADD A GROUP', 'plus', { primary: true })] }]); return; }
  const g = U.mix.sel && U.mix.sel.g != null && gs[U.mix.sel.g] ? U.mix.sel.g : 0, gr = gs[g], A = { g }, col = V.GROUP_COL[g % 2], eqOn = (gr.eq || {}).on !== 0, n = M.song.tracks.filter(t => (/** @type {number} */ (t.out) | 0) === g + 1).length;
  const tabs = gs.map((x, i) => B('group.select', { g: i }, x.name, null, { on: i === g, col: 'select' }));
  if (gs.length < (M.MAX_GROUPS || 2)) tabs.push(B('group.add', {}, '', 'plus', { w: 34, primary: true }));
  const rows = [
    { row: tabs.map(wd) },
    { row: [B('lo.sheet',{kind:'groupInputs',i:g},n?n+(n===1?' TRACK':' TRACKS')+' IN BUS '+(g+1):'ADD TRACKS TO BUS '+(g+1),'mixRoute',
      {leads:['track.out'],tip:'Choose tracks for '+gr.name})] },
    { row: [B('group.rename', A, 'RENAME', 'rename'), B('group.mute', A, 'MUTE', 'mixMute', { col: 'g4', ink: 'white' }), B('group.solo', A, 'SOLO', 'mixSolo', { col: 'amber', ink: 'ink' }), B('group.remove', A, '', 'trash', { w: 30 })].map(wd) },
    { bar: 'group.level', args: A, label: 'LEVEL', col },
    { bar: 'group.pan', args: A, label: 'PAN', col: 'g3' },
    ...[0, 1, 2].map(k => ({ row: [{ bar: 'group.send', args: Object.assign({ k }, A), label: 'SEND ' + 'ABC'[k] + ' ' + ((M.song.fx[k] || {}).type || 'OFF'), col: SEND_COL[k] }, sendSwitch('group.sendPre', Object.assign({ k }, A))].map(wd) })),
    { row: [B('group.eqOn', A, 'EQ', null, { col: 'select' }), /** @type {any} */ ({ art: D.eqArt(gr.eq) })] },
    ...EQB().map(([k, l, nm]) => ({ bar: 'group.eq', args: Object.assign({ band: k }, A), label: nm, col: eqOn ? col : 'g6', o: { min: 0, max: 127, def: k === 'cut' ? 0 : k === 'midF' ? 55 : 64, step: 1 } })),
    { head: 'GROUP INSERTS' },
    ...(gr.inserts || []).map((/** @type {Insert} */ it, /** @type {number} */ slot) => insertRow(it,{g,slot})),
    (gr.inserts || []).length < 3 ? { row:[B('lo.sheet',{kind:'insertAdd'},'ADD AN INSERT','plus',{primary:true,click:()=>{
      C.exec('group.select',A); C.exec('lo.sheet',{kind:'insertAdd'});
    }})] } : null,
  ];
  LO.form('lo.mx.gr', b, rows);
}
LO.SHEETS.insertPresets = sh => { const pk = V.presetPicker({ for: 'insert', slot: sh.slot }); return { title: 'INSERT PRESETS', items: pk.items.map(it => ({ label: it.name, hint: it.cat, cmd: 'preset.load', args: { for: 'insert', slot: sh.slot, name: it.name } })) }; };

// ======================================================================= EFFECTS: A, B and C
// a send slot's setting that is a list (the effects pack's): its options and its index
const fxDef = (/** @type {{ k: number, j: number }} */ a) => ((M.FX_PARAM_DEFS || {})[(M.song.fx[a.k] || {}).type] || [])[a.j];
/** @param {Rect} r @param {LoPage} p */
function effects(r, p) {
  const b = head(r, p), k = clamp(U.lo.fx | 0, 0, 2), fx = M.song.fx[k] || {}, A = { k }, s = M.song, order = M.fxOrderOf(s), d = M.dspLoad(s);
  // the chain in one row (each effect in its place, the open one lit; EARLIER and LATER move it), what each feeds under it
  const at = order.indexOf(k), sm = (/** @type {LoCell & { btn: ButtonOpts }} */ c) => Object.assign({ w: c.btn.w }, c);
  // Keep the send letter above its name so ENSEMBLE fits at 320 pixels.
  /** @param {number} j @returns {LoCell} */
  const slot = j => ({ draw(x,y,w,h) {
    const id = 'lo.mx.fx.slot' + j, type = s.fx[j]?.type || 'OFF', mid = x + Math.floor(w/2);
    LO.btn(id,x,y,w,h,{cmd:'lo.fx',args:{k:j},label:'',icon:null,col:SEND_COL[j]});
    G.icon(G.fxIcon(type),mid-12,y+2,'ink');
    K.label(id+'.letter',mid+3,y+8,10,'ABC'[j],'ink','small');
    K.elide(id+'.name',x+2,y+h-7,w-4,type,'ink','small','center');
  } });
  const chain = [
    { row: [...order.map(slot), sm(B('fx.order', { from: at, to: at - 1 }, '', 'left', { w: 30, disabled: at === 0 })), sm(B('fx.order', { from: at, to: at + 1 }, '', 'right', { w: 30, disabled: at === 2 }))] },
  ];
  const route=ML().fxRoute(s,k);
  const rows = [
    ...chain,
    route.to>=0 ? {bar:'fx.feed',args:A,label:route.label,col:'amber'} : {text:route.label+(route.feed?' · FEED '+route.feed+'% IDLE':''),col:'g4'},
    { row: [{ pick: 'fx.type', args: A, label: 'TYPE', w: '2fr' }, B('lo.sheet', { kind: 'fxPresets', k }, 'PRESETS', 'star'), B('fx.init', A, '', 'init', { w: 30 })].map((/** @type {LoCell} */ c) => c.btn && c.btn.w ? Object.assign({ w: c.btn.w }, c) : c) },
    { bar: 'fx.ret', args: A, label: 'TO MIX', col: SEND_COL[k] },
    D.FX_SYNC[fx.type] ? { row: [B('fx.sync', A, 'SYNC', 'metro', { col: 'select' }), fx.sync ? { pick: 'fx.div', args: A, label: 'TIME', w: '2fr' } : { label: 'FREE TIME', col: 'g5', w: '2fr' }] } : null,
    ...(D.FX_PARAMS[fx.type] || []).slice(0, 4).map((nm, j) => fxDef({ k, j }) && fxDef({ k, j }).list ? { pick: 'fx.param', args: { k, j }, label: nm } : { bar: 'fx.param', args: { k, j }, label: nm, col: SEND_COL[k] }),
    { head: 'THE CHAIN' },
    { row: [B('fx.reverbLast', {}, 'REVERB LAST', 'mixReverbLast', { col: 'select', w: '2fr' }), B('machine.dsp', {}, 'REV C', null, { col: 'select' })] },
    { text: 'DSP-88 ' + Math.round(d.load / M.DSP_CAPACITY * 100) + '%' + (d.bypassed ? ' · ' + d.bypassed + ' INSERT' + (d.bypassed > 1 ? 'S' : '') + ' OFF' : ''), col: d.bypassed ? 'rec' : 'g4' },
  ];
  LO.form('lo.mx.fx', b, rows);
}
LO.SHEETS.fxPresets = sh => { const pk = V.presetPicker({ for: 'fx', slot: sh.k }); return { title: 'EFFECT ' + 'ABC'[sh.k] + ' PRESETS', items: pk.items.map(it => ({ label: it.name, hint: it.cat, cmd: 'preset.load', args: { for: 'fx', slot: sh.k, name: it.name } })) }; };

// ======================================================================= MASTER
// SMART MIX's report: a track a line (its level), then each change of its EQ and inserts with its reason
/** @param {NonNullable<UiState['mix']['smart']> | null} S */
function smartRows(S) {
  if (!S || !S.report) return [];
  const out = /** @type {any[]} */ ([{ head: 'WHAT SMART MIX DID' }]);
  S.report.forEach((/** @type {SmartRow} */ q) => {
    const t = M.song.tracks[q.t] || {}, items = V.smartItems ? V.smartItems(q) : [];
    if (q.before === q.after && !items.length) return;
    out.push({ text: (t.name || '?') + ' · ' + (q.role || '') + ' · ' + (q.before === q.after ? 'LEVEL ' + q.after : 'LEVEL ' + q.before + ' > ' + q.after), col: 'ink' });
    items.forEach(it => out.push({ text: '  ' + it.text + ' · ' + it.tip, col: 'g3' }));
  });
  if (out.length === 1) out.push({ text: 'NOTHING TO CHANGE', col: 'g4' });
  return out;
}
/** @param {Rect} r @param {LoPage} p */
function master(r, p) {
  const b = head(r, p), m = M.status && M.status.mix, f1 = (/** @type {number | null | undefined} */ v) => v == null ? '—' : v.toFixed(1), S = U.mix.smart;
  const smart = S ? [B('mix.smartUndo', {}, 'UNDO SMART MIX', 'undo'), B('mix.smartClose', {}, 'KEEP IT', 'windowClose')] : [B('mix.smart', {}, U.mix.busy ? 'MIXING…' : 'SMART MIX', U.mix.busy ? null : 'smartmix', { face: U.mix.busy ? 'amber' : 'plus', inkOff: 'white' }), B('mix.flat', {}, 'FLAT MIX', 'init')];
  /** @param {string} cmd @param {string} bar @returns {LoCell[]} */
  const pair = (cmd,bar) => {
    const o=C.buttonOpts(cmd,{});
    const label=cmd==='mix.dither'?'DITHER <16':o.label;
    return [{btn:{cmd,icon:o.icon,label:label+(o.on?' ON':' OFF'),col:'select'},w:136},{bar,col:'g3'}];
  };
  LO.form('lo.mx.ms', b, [
    { row: smart },
    { text: S ? S.n + ' CHANGE' + (S.n === 1 ? '' : 'S') + (S.stub ? ', LEVELS ONLY' : '') + '' : 'LUFS ' + f1(m && m.lufsS) + ' · TRUE PEAK ' + f1(m && m.truePeak) + ' DB' + (m && m.limiter ? ' · LIMITING ' + f1(m.limiter) : ''), col: 'g4' },
    ...smartRows(S),
    { bar: 'song.master', label: 'MASTER', col: 'g3' },
    ...[0, 1, 2].map(k => ({ bar: 'fx.ret', args: { k }, label: 'RETURN ' + 'ABC'[k] + ' ' + ((M.song.fx[k] || {}).type || 'OFF'), col: SEND_COL[k] })),
    /** @type {any} */ ({ fold: 'lo.master', head: 'MASTER OUTPUT' }), // (set once a song: behind MORE)
    { row: pair('mix.comp','mix.gain') },
    { row: pair('mix.monoBass','mix.monoHz') },
    { bar:'mix.glue',col:'g3' },
    { row: pair('mix.limiter','mix.ceiling') },
    { bar:'mix.tape',col:'g3' },
    { row: pair('mix.dither','mix.bits') },
    // the desk (section 35): the master EQ, MONO, A/B, the phase meter
    { head: 'THE MASTER EQ' },
    { row: [B('mix.eqOn', {}, 'EQ', 'eqBands', { col: 'select' }), /** @type {any} */ ({ art: D.eqArt((M.song.mix || {}).eq ? M.song.mix.eq : { on: 0 }) })] }, // (its curve beside its switch)
    ...EQB().map(([k, l, nm]) => ({ bar: 'mix.eq', args: { band: k }, label: nm, col: 'g3', o: { min: 0, max: 127, def: k === 'cut' ? 0 : k === 'midF' ? 55 : 64, step: 1 } })),
    { head: 'LISTEN' },
    { row: [B('mix.mono', {}, 'MONO', 'mixMono', { col: 'amber', ink: 'ink' }), B('mix.ab', { v: 0 }, 'MIX A', null, { col: 'select' }), B('mix.ab', { v: 1 }, 'MIX B', null, { col: 'select' }), B('mix.abForget', {}, 'KEEP', 'check', { w: 60 })].map(wd) },
    // (section 69) the delay compensation, and the output's latency
    { row: [B('mix.pdc', {}, 'PDC', 'mixAlign', { col: 'select', w: 78 }), { label: 'LATENCY ' + ML().latMs(ML().latTotal()), col: 'g4', w: '3fr' }].map(wd) },
    { h: 42, draw: V.stereoMeter },
  ]);
}

LO.add({ key: 'mix', name: 'MIX', icon: 'pMix', tab: 'mix', hi: 'mix', covers: ['lo.track', 'track.mute', 'track.solo', 'track.select', 'lo.sheet'],
  views: [{ key: 'strip', name: 'STRIP', covers: ['cube.focus', 'perform.gesture', 'track.eqOn', 'track.eqCut', 'track.role', 'track.width', 'track.out', 'track.phase', 'track.sendPre', 'place.value', 'place.orbit', 'place.path', 'cube.rec'] },
    { key: 'inserts', name: 'INSERTS', covers: ['mix.slot', 'insert.*', 'preset.load'] },
    { key: 'source', name: 'EFFECT SOURCE', linked:true, parent:'inserts', covers:['design.prog','design.textDraft','design.text','design.textRevert'] },
    { key: 'pads', name: 'PADS', covers: ['pad.level', 'pad.pan', 'pad.send', 'pad.sendPre', 'pad.eq', 'pad.eqOn', 'pad.select', 'pad.reset', 'pad.mute', 'pad.solo'] },
    { key: 'groups', name: 'GROUPS', covers: ['group.*'] },
    { key: 'fx', name: 'EFFECTS', covers: ['lo.fx', 'fx.*', 'preset.load', 'machine.dsp'] },
    { key: 'master', name: 'MASTER', covers: ['mix.*', 'song.master', 'fx.ret'] }],
  draw(r, p) { const v = LO.viewOf('mix'); if (v === 'source') source(r,p); else if (v === 'inserts') inserts(r, p); else if (v === 'pads') pads(r, p); else if (v === 'groups') groupsView(r, p); else if (v === 'fx') effects(r, p); else if (v === 'master') master(r, p); else strip(r, p); } });
})();
