// STELLATE 88 page: DESIGN (docs/STELLATE88.md section 49), the design tools. The tools are the header's views, a
// design's own commands its actions. Down the left, the song's designs when it has any (GENRE DESIGN: the genres, and
// its own page, v-design-genre.js); in the middle the patch, in the machine's manner: boxes for the nodes, cables
// between their sockets (a signal's amber, a control's blue), the track in at the left and out at the right; on the
// right, only when there is something for it, the node picked (its settings) and, under the patch's MORE, the knobs as
// the design names them, its price in the DSP-88's cycles and the program it compiles to, listed. The logic and the
// commands: the core's, os/app/design.js.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C, MC = window.S88Micro, A = window.S88App;
const U = V.U;
const clamp = Host.clamp;
const KIT = () => A.designKit(); // (the tool's node kinds: the DSP-88's, or the VSE-88's pixel ones, 43.20)
const pic = () => A.designTool() !== 'MUSIC EFFECT' && A.designTool() !== 'MANGLER' && A.designTool() !== 'VOICE';
const voc = () => A.designTool() === 'VOICE'; // (VOICE DESIGN: a wave, section 49)
const mang = () => A.designTool() === 'MANGLER'; // (MANGLER DESIGN: notes, section 49)
V.add({ key: 'design', name: 'DESIGN', icon: 'pencil', tip: 'Effects, mangles, voices, scripts', draw });

const LEFT = 138, RIGHT = 236, NW = 96, TH = 14, ROW = 12; // the columns; a node's width, its title, a socket's row
const AUDIO = 'amber', CTRL = 't4', SPEC = 't5', BANDS = 't2'; // (49.6: a spectrum's cable; spec 73: a bank's)
const kindCol = (/** @type {string} */ k) => k === 'a' ? AUDIO : k === 's' ? SPEC : k === 'v' ? BANDS : CTRL;
const pan = { prog: -1, x: 0, y: 0 }; // (the board's view: where it is panned to, for the design shown)
/** a node's box at the patch's origin: its height from its sockets
 * @param {MicroNode} n */
const nodeH = n => { const T = KIT().NODES[n.type]; return TH + 4 + Math.max(1, T.ins.length, T.outs.length) * ROW; };
/** @param {MicroNode} n @param {number} i @param {boolean} out @param {number} ox @param {number} oy */
const sock = (n, i, out, ox, oy) => ({ x: ox + (n.x || 0) + (out ? NW : 0), y: oy + (n.y || 0) + TH + 4 + i * ROW + ROW / 2 });

/** @param {EffectTarget[]} list @param {EffectTarget | undefined} active @param {number} x @param {number} y @param {number} w */
function targetPicker(list, active, x, y, w) {
  K.panels.push({ stop:true, at:K.hits.length });
  K.pick('dz.target', x, y, w, 18, {
    cmd:'mix.slot', args:active?.where, label:'ON', lw:28, menuW:260,
    tip:'Choose the insert to adjust. Each copy keeps its own settings. Choose This insert to give it its own program.',
    opts:list.map(q=>({label:q.label, icon:q.where.g != null ? 'pMix' : q.where.pad != null ? 'mDRUMS' : 'link'})),
    get:()=>active ? list.indexOf(active) : -1, none:'PICK INSERT',
    short:i=>G.fit(list[i]?.label || 'PICK INSERT', w-64, 'small'),
    set:i=>{
      if (!list[i] || list[i] === active) return;
      if (A.aud.on) C.exec('aud.stop');
      C.exec('mix.slot',list[i].where);
    }
  });
}

/** @param {EffectTarget} target @param {number} x @param {number} y @param {number} w */
function routedPreview(target,x,y,w) {
  const a = target.where, group = a.g != null, pad = a.pad != null;
  const owner = group ? 'group' : pad ? 'pad' : 'track';
  const r = K.panel(x,y,w,94,'IN THE MIX   ' + G.fit(target.label,w-160,'ui'),{icon:'pMix'});
  const inputs = group ? M.song.tracks.filter(t=>t.out === Number(a.g)+1).map(t=>t.name) : [];
  const line = group ? (inputs.length ? 'FROM   ' + inputs.join('  +  ') : 'No tracks yet. Set OUT on a track in Mix to this group.')
    : pad ? 'Play the song to hear this pad in the kit.' : 'Play the song to hear the recording through this insert.';
  K.elide('dz.route.from',r.x,r.y+9,r.w,line,'ink','ui');
  const cells = K.grid(r.x,r.y+28,r.w,24,4,1);
  ['transport.play',owner+'.mute',owner+'.solo','go.mix'].forEach((cmd,i)=>{
    const cell=cells(i,0);
    K.button('dz.route.'+i,cell.x,cell.y,cell.w,cell.h,{cmd,args:i===1 || i===2 ? a : {},
      label:['PLAY','MUTE','SOLO','MIX'][i],col:['play','rec','amber','select'][i],ink:'ink'});
  });
}

// What is set less often, folded (HIG 6): the names of a design's knobs and the microcode it compiles to. The fold is
// MORE in the patch's title (K.more).
const MORE = 'design';
/** the node picked, when it has something to set (else nothing is drawn for it: HIG 8)
 * @param {MicroProg | null} p */
function nodeNow(p) {
  const g = p && p.graph, n = g ? g.nodes.find(q => q.id === U.design.sel) : null, T = n ? KIT().NODES[n.type] : null;
  if (!n || !T) return null;
  const rows = Math.min(6, T.params.length), yours = n.type === 'BLOCK' && !!n.block && A.designBlocks().some(b => b.name === n.block.name);
  const extra = n.type === 'EXPR' ? 24 : yours ? 22 : 0, rename = voc() && n.type === 'KNOB';
  return rows || extra || rename ? { n, T, rows, extra, yours, rename } : null;
}
/** whether there is anything for the column beside the patch; when not, the patch has the space
 * @param {MicroProg | null} p @param {EffectTarget | undefined} active @param {boolean} picker */
function sideHas(p, active, picker) {
  if (!p) return false;
  if (picker || pic() || mang() || voc() || U.design.view === 2) return true;
  if (!p.graph) return !!p.spl;
  return !!nodeNow(p) || K.isMore(MORE) || !!(active && p.graph.controls && V.effectFace(p));
}

/** @param {Rect} r */
function draw(r) {
  const made = U.design.tool !== 0 && U.design.tool !== SCRIPT; // (a tool whose designs are patches)
  const c = V.header(r, 'DESIGN', 'pencil', {
    views: A.DESIGN_TOOLS.map((t, i) => ({ id: 'dz.tool' + i, cmd: 'design.tool', args: { value: i }, label: t.name.replace(/ DESIGN$/, '').replace(' EFFECT', ' FX'), on: U.design.tool === i })),
    actions: made ? designActions() : [] });
  // Leave the rack its full height so the bottom row of jacks stays reachable.
  const p = A.designProg(M.song);
  const voice = p && voc() ? [U.op, 0, 1, 2, 3].find(k => A.liveDesignOf(k) === p) : undefined;
  const wideRack = !!U.design.rackWide && U.design.view === 1 && KIT() === MC && !!p && !!p.graph; // (a big cabinet given the page: design.rackWide)
  const besideRack = voice != null && U.design.view === 1 && !wideRack;
  const here = made ? A.designsHere(M.song) : [], left = !wideRack && (!made || here.length) ? LEFT : 0; // (no designs yet: no list)
  const lx = c.x + 6, lw = LEFT - 10, mx = c.x + (left || 6), all = c.x + c.w - 6 - mx;
  if (U.design.tool === 0) { V.designGenre.list(lx, c.y, lw, c.h - 6); V.designGenre.draw(mx, c.y, all, c.h - 6); return; } // GENRE DESIGN: v-design-genre.js
  if (U.design.tool === SCRIPT) { // SCRIPT (53): the commands to insert, the script, what it makes
    scriptList(lx, c.y, lw, c.h - 6);
    const field = script(mx, c.y, all - RIGHT, c.h - 6); scriptSide(mx + all - RIGHT + 6, c.y, RIGHT - 6, c.h - 6, field); return;
  }
  if (left) designs(lx, c.y, lw, c.h - 6 - (besideRack ? 123 : 0), here);
  const effect = p && A.designTool() === 'MUSIC EFFECT';
  const targets = effect ? A.effectTargets() : null, active = targets?.active;
  const routed = active && (active.where.g != null || active.where.pad != null || M.song.tracks[U.track]?.mode === 4);
  const testable=effect && p.spl && !p.graph;
  const standalone=testable && (!active || U.design.test===p);
  const preview = !standalone && !wideRack && ((voice != null && !besideRack) || effect && (p.spl || U.design.view === 2) && (routed || M.song.tracks[U.track]?.mode !== 4));
  const height = c.h - 6, dy = targets?.list.length ? 24 : 0;
  const mw = !wideRack && sideHas(p, active, !!dy) ? all - RIGHT : all;
  draft = null;
  trace = null;
  effectField = null;
  patch(p, mx, c.y, mw, height - (preview ? 100 : 0));
  if (besideRack) instrumentPreview(lx, c.y + height - 117, lw, voice);
  else if (preview && routed) routedPreview(active,mx,c.y+height-94,mw);
  else if (preview) instrumentPreview(mx, c.y + height - 94, mw, voice, active);
  if (mw === all) return;
  const sx = mx + mw + 6, sw = RIGHT - 6;
  if (targets && dy) {
    const toggle=testable && active;
    targetPicker(targets.list,active,sx,c.y,sw-(toggle?66:0));
    if (toggle) K.button('dz.listen',sx+sw-62,c.y,62,18,{cmd:'design.listen',label:standalone?'LIVE':'TEST',icon:null,primary:true});
  }
  if (p && U.design.path && effectField) { pathPanel(p, effectField, sx, c.y + dy, sw, height - dy); return; }
  // Only line links require matching instructions from a saved program.
  const source=/** @type {SplField|null} */ (effectField);
  if (p && source && standalone) {
    const d=A.designPreview(p,source.src);
    if (d && d.src!==source.src) return heldEffect(d,sx,c.y+dy,sw,height-dy);
    if (d) return designEffect(d,trace?.prog || d.read.prog,!!draft,sx,c.y+dy,sw,height-dy);
  }
  if (p && draft) draftSide(p, draft, sx, c.y + dy, sw, height - dy, active);
  else side(p, sx, c.y + dy, sw, height - dy, active);
}

/** A bypassed slot can still have a reading in the last status packet.
 * @param {number} t @param {number} slot */
function insertLevel(t, slot) {
  const item = A.inserts(M.song.tracks[t])[slot];
  if (!item || item.type !== 'USER' || item.on === 0) return null;
  return M.status?.mix?.userLevels?.find(([track, index, prog]) =>
    track === t && index === slot && prog === item.prog);
}

/** Hear the selected track through its live inserts. The preview and the
 * audition clock use the same notes. No preview notes enter the score.
 * @param {number} x @param {number} y @param {number} w @param {number | undefined} voice @param {EffectTarget} [active] */
function instrumentPreview(x, y, w, voice, active) {
  const t = U.track, tr = M.song.tracks[t], aud = A.aud;
  const name = voice != null ? A.liveDesignOf(voice)?.name || tr.name : tr.mode === 3 ? tr.name : tr.patch?.name || tr.name;
  const narrow = w < 250;
  const box = K.panel(x, y, w, narrow ? 117 : 94, narrow ? 'PLAY' : 'PREVIEW   ' + G.fit(name, w - 132, 'ui'), { icon: 'speaker' });
  if (voice != null) {
    const live = !!A.patch().ops[voice].live;
    const width = narrow ? 62 : 96;
    K.button('dz.voice.live', x + w - width - 4, y + 3, width, 14, { ...(narrow ? { icon: null } : {}), cmd: 'op.live', args: { k: voice }, label: live ? 'LIVE' : 'PRINTED',
      on: live, col: 'play', tip: live ? 'Play the saved wavetable' : 'Run this voice on the chip and show its playing controls' });
  }
  const slot = active?.where.slot ?? -1;
  const level = slot >= 0 ? insertLevel(t, slot) : null;
  const hasNotes = !!tr.patterns[tr.cur || 0]?.notes.length;
  const kind = aud.on ? aud.kind : hasNotes ? 2 : 0;
  const phrase = A.audPhrase(t, kind);
  const bx = box.x, by = box.y, bw = box.w;
  const columns = narrow ? 2 : 4, width = Math.floor((bw + 4) / columns) - 4;
  ['NOTE', 'ARP', 'PHRASE'].forEach((label, i) => {
    const active = aud.on && aud.kind === i;
    K.button('dz.preview.' + i, bx + i % columns * (width + 4), by + Math.floor(i / columns) * 23, width, 18, {
      cmd: 'aud.loop', args: { kind: i, on: !active }, label, icon: null, on: active, col: 'play',
      tip: active ? 'Stop preview' : 'Pause the song and loop ' + (i === 0 ? 'a held note' : i === 1 || !hasNotes ? 'an arpeggio' : 'the written phrase') + ' on ' + tr.name
    });
  });
  K.button('dz.preview.stop', bx + 3 % columns * (width + 4), by + (narrow ? 23 : 0), width, 18, { cmd: 'aud.stop', label: 'STOP', icon: 'stop', tip: 'Release the preview notes' });
  const gy = by + (narrow ? 46 : 23), gh = 28;
  G.fill(bx, gy, bw, gh, 'black');
  const roll = voice == null ? bw : bw - 44;
  if (voice != null) {
    // The eight envelopes belong to the track. Its output can still be silent.
    for (let i = 0; i < 8; ++i)
      K.meter(bx + roll + 4 + 5 * i, gy, 5, gh, M.activity?.[t]?.[i] || 0, { up: true });
  }
  const step = roll / phrase.len;
  for (let s = 0; s < phrase.len; s += 4) G.fill(bx + Math.floor(step * s), gy, 1, gh, 'g4');
  let low = 127, high = 0;
  for (const note of phrase.notes) { low = Math.min(low, note.n); high = Math.max(high, note.n); }
  const scale = Math.min(4, (gh - 6) / Math.max(1, high - low));
  for (const note of phrase.notes) {
    const left = Math.floor(note.s * step), right = Math.min(roll, Math.ceil((note.s + note.l) * step));
    if (left >= roll) continue;
    const top = Math.round(gy + (gh - 3) / 2 + ((high + low) / 2 - note.n) * scale);
    const held = aud.held.some(([track, pitch, start]) => track === t && pitch === note.n && start === note.s);
    G.fill(bx + left, top, Math.max(1, right - left - 1), 3, held ? 'play' : 'amber');
  }
  const pitches = aud.held.filter(([track]) => track === t)
    .map(([, pitch]) => tr.mode === 3 ? 'PAD ' + (pitch + 1) : M.noteName(pitch)).join('  ');
  const status = voice == null && slot < 0 ? 'USE TO ADD EFFECT' :
    active?.item.on === 0 ? 'BYPASSED' :
    aud.on ? pitches || 'REST' : 'PLAY A KEY OR CHOOSE A LOOP';
  const cy = gy + 37;
  let right = bx + bw;
  /** @param {string} label @param {number} value */
  function meter(label, value) {
    const width = narrow ? bw : 108;
    right -= width;
    K.label('dz.preview.' + label, right, cy, 34, label, 'ink', 'small');
    K.meter(right + 35, cy - 3, width - 35, 6, value, { segs: 14 });
    right -= 10;
  }
  // Segmented meters light the first LED for any positive number, even
  // when only the inaudible remainder of the peak hold is left.
  const trackPeak = M.meters?.[t] || 0;
  meter('TRACK', trackPeak >= 0.0001 ? trackPeak : 0);
  if (slot >= 0) {
    meter('OUT', level?.[4] || 0);
    meter('IN', level?.[3] || 0);
  }
  if (!narrow) K.elide('dz.preview.status', bx, cy, right - bx, status, 'ink', 'small');
}

// ======================================================================= the designs
// The tools are the page's views, in its header (draw). A design's own commands are the header's actions: NEW, the
// machine's own to open (FACTORY, and the studios' tools for a music effect), USE, and its name and removal.
/** @returns {any[]} */
function designActions() {
  const fresh = pic() || voc() ? { id: 'dz.new', cmd: 'design.new', args: {}, label: 'NEW', icon: null, primary: true }
    : { id: 'dz.new', cmd: 'design.newMenu', label: 'NEW', icon: null, primary: true, menuW: 220,
      menu: mang() ? () => [{ cmd: 'design.new', args: { factory: 0 }, label: 'CHANGER' }, { cmd: 'design.new', args: { factory: 1 }, label: 'MAKER' }]
        : () => [{ cmd: 'design.new', args: {}, label: 'EMPTY' }].concat(A.DESIGN_FACTORY.map((f, i) => ({ cmd: 'design.new', args: { factory: i }, label: f.name }))) };
  // the machine's own, opened as designs of yours: its effects (in microcode where ported, a native block where not
  // yet); its sources and the clip's effects (VIDEO EFFECT); the wipe ROM's families (WIPE)
  const factory = { id: 'dz.open', cmd: 'design.openMenu', label: 'FACTORY', icon: null, menuW: 220,
    menu: () => A.designOpenOpts().map((o, i) => ({ cmd: 'design.open', args: { value: i }, label: o.label, hint: o.hint, tip: o.tip })) };
  // THE STUDIOS (roadmap 1b), with the music effects: each card's tools (designs), its keyboards (the track's sound: the
  // recording chosen on SAMPLE from the keys) and its pieces (scripts, opened in SCRIPT)
  const studios = U.design.tool === 2 && { id: 'dz.studio', cmd: 'design.studioMenu', label: 'STUDIOS', icon: null, menuW: 230,
    menu: () => [
      ...A.splStudios.map(name=>({cmd:'spl.open',args:{name:'studios/'+name,preview:true},
        label:A.splMetadata['studios/'+name].title?.toUpperCase() || name, hint:'OPEN',icon:A.splMetadata['studios/'+name].icon})),
      ...A.STUDIOS.flatMap((cd, card) => /** @type {any[]} */ ([{ sep: true, label: cd.name }]).concat(cd.tools.map((f, tool) => ({ cmd: 'design.studio', args: { card, tool }, label: f.name, hint: 'TOOL' })), cd.keys.map((f, k) => ({ cmd: 'studio.keys', args: { card, k }, label: f.name, hint: 'KEYS' })), cd.pieces.map((pc, k) => ({ cmd: 'design.studioPiece', args: { card, k }, label: pc.name, hint: 'SCRIPT' }))))] };
  return [fresh, { id: 'dz.use', cmd: 'design.use', label: 'USE', icon: null }, factory, studios,
    { id: 'dz.ren', cmd: 'design.rename', label: '' }, { id: 'dz.del', cmd: 'design.remove', label: '' }];
}
/** the song's designs for this tool, a list (drawn only when there is one: HIG 8)
 * @param {number} x @param {number} y @param {number} w @param {number} h @param {[number, MicroProg][]} here */
function designs(x, y, w, h, here) {
  const list = here.map(([, p]) => p), at = here.findIndex(([i]) => i === U.design.prog);
  const q = K.panel(x, y, w, h, 'DESIGNS', { icon: 'link' }), rows = Math.max(1, Math.floor(q.h / K.H));
  const unit = mang() ? ' steps' : ' cycles';
  K.list('dz.list', q.x, q.y, q.w, rows * K.H, { n: list.length, rowH: K.H, sel: at, cmd: 'design.prog',
    tip: i => list[i].error ? list[i].name + ': error' : list[i].name + ', ' + (mang() ? (list[i].nm || []).length : A.designCost(list[i])) + unit,
    click: i => C.exec('design.prog', { value: here[i][0] }),
    draw: (i, rx, ry, rw, rh, hv, sel) => {
      const pr = list[i], cost = pr.error ? '!' : String(mang() ? (pr.nm || []).length : A.designCost(pr));
      const width = rw - 12 - G.tw(cost, 'small');
      const font = G.tw(pr.name, 'ui') <= width ? 'ui' : 'small';
      K.elide('dz.t234', rx + 4, ry + rh / 2, width, pr.name, sel ? 'white' : 'ink', font);
      G.rtext(rx + rw - 4, ry + rh / 2, cost, pr.error ? 'rec' : sel ? 'white' : 'g5', 'small');
    } });
}

// ======================================================================= SCRIPT (53): SPL's editor
const SCRIPT = 6;
// Keep the picker small enough to leave the source in view. The same
// categories drive touch sheets. New drawings always have a place.
/** @type {[string,string,RegExp][]} */
const iconGroups = [
  ['Transitions','rx:BREATH',/^rx:/],
  ['Note tools','mg:ARP',/^mg:|^(piano|chord|scale|fold|accent|slide|smooth|jump|sub)$/],
  ['Voices','T_OSC',/^T_/],
  ['Operators','oFM',/^o[A-Z]/],
  ['Studios','studioAcid',/^studio[A-Z]/],
  ['Drum pads','drumKick',/^drum[A-Z]/],
  ['Mixer','mixMute',/^mix[A-Z]/],
  ['Note editing','noteSelect',/^note[A-Z]/],
  ['Lanes','laneCurve',/^lane[A-Z]/],
  ['Video','vidGlobe',/^(vid|clip|film)[A-Z]/],
  ['Paint','shLine',/^sh[A-Z]/],
  ['Effects','fx:MAIL ECHO',/^fx:/],
  ['Pages','pSong',/^[pm][A-Z]|^singer$/],
  ['Playback','play',/^(play|stop|rec|loop|metro|mute|solo|speaker|scene|follow|power|eqBands|lowcut|smartmix)$/],
  ['Files and study','folder',/^study|^(save|open|export|import|newdoc|folder|shText|opentable)$/],
  ['Chips','bt:dsp',/^bt:|^driver$/],
  ['Editing','pencil',/.*/]
];
/** @param {(group:string)=>void} browse @param {string} group @returns {MenuItem[]} */
function icons(browse,group) {
  const current = A.splIcon(U.spl.src);
  const groups = iconGroups.map(([title,icon,pattern])=>({title,icon,pattern,ids:/** @type {string[]} */ ([])}));
  for (const name of A.iconEditor.names) groups.find(g=>g.pattern.test(name))?.ids.push(name);
  const selected = groups.find(g=>g.title===group);
  if (!selected) return [
    ...groups.filter(g=>g.ids.length).map(g=>({label:g.title,icon:g.icon,hint:String(g.ids.length),act:()=>browse(g.title)})),
    {label:'No icon',icon:'del',cmd:'spl.icon',args:{name:''}}
  ];
  const labels = /** @type {Record<string,string>} */ ({
    newdoc:'New file',shText:'Type',studyCode:'Script',opentable:'Open table',smartmix:'Smart mix',lowcut:'Low cut',
    del:'Delete',dup:'Duplicate',rec:'Record',pVid:'Video',cube16:'Cube', 'rx:AUTO REMIX':'Auto'
  });
  const label = (/** @type {string} */ id) => (labels[id] || id.replace(/^(T_|(?:studio|drum|mix|note|lane|[mop])(?=[A-Z])|mg:|rx:|fx:|bt:|study)/,'')
    .replace(/([a-z])([A-Z])/g,'$1 $2')).toUpperCase();
  return [
    {label:'All icons',icon:'studyBack',act:()=>browse('')},
    {sep:true,label:selected.title.toUpperCase()},
    ...selected.ids.map(name=>({label:label(name),icon:name,cmd:'spl.icon',args:{name},tip:'Attach '+name,hint:name===current?'SET':''}))
      .sort((a,b)=>a.label.localeCompare(b.label))
  ];
}
V.splCode = { commandMenu, icons };
V.pictureAction = current => {
  const scene=A.backdropEdit();
  if (scene) return {cmd:'spl.run',label:scene.links.length>1?'ALL '+scene.links.length:'UPDATE',icon:null,primary:true,
    tip:'Update this scene everywhere. Each clip keeps its own timing and Mangle settings.'};
  if (current && A.pixelPlan(U.spl.src)?.title!=null) return {cmd:'spl.run',label:'SAVE',icon:null,primary:true,tip:'Save this title in Scenes'};
  const target=A.pixelEdit();
  if (target) return {cmd:'spl.run',label:target.copy?'COPY':'UPDATE',icon:null,primary:true,
    tip:target.copy?'Give channel '+(target.ch+1)+' its own copy. Other channels keep the original.':'Update the design on channel '+(target.ch+1)};
  const edit=current && A.pictureDraft()?.revision;
  if (edit && edit.changed) return {cmd:'spl.picture',args:{copy:true},label:'COPY',icon:null,primary:true,
    tip:'Preview these controls in an empty scene. Run keeps the copy.'};
  return {cmd:'spl.run',label:edit?'UPDATE':'RUN',icon:edit?null:'play',primary:true,
    tip:edit?'Apply these controls to the open scene':'Run the script'};
};
/** the script, RUN, and the line that failed @param {number} x @param {number} y @param {number} w @param {number} h */
function script(x, y, w, h) {
  const field = V.scriptField(), srcNow = field.src;
  const meta = window.S88Spl.metadata(srcNow), title = meta.title || A.backdropEdit()?.scene.name || U.spl.name;
  const r = K.panel(x, y, w, h, G.fit('SPL' + (title ? '  ·  ' + title.toUpperCase() : ''),w-64,'ui'), { icon: A.splIcon(srcNow) || 'studyCode', right:28 });
  const pick = (/** @type {string} */ group) => {
    const items = icons(pick,group);
    K.openMenu('sp.icon',x+w-190,y+20,190,items,-1,i=>{
      const item = items[i];
      if (item.cmd) C.exec(item.cmd,item.args); else item.act?.();
    },1,'spl.openMenu');
  };
  K.menuButton('sp.icon',x+w-25,y+1,24,18,{cmd:'spl.openMenu',label:'',icon:'pencil',font:'small',items:()=>icons(pick,''),menuW:190,tip:'Attach an icon to this script'});
  const row = K.flow(r.x, r.y);
  K.button('sp.run', row.take(60), r.y, 60, 18, V.pictureAction(field.current));
  K.button('sp.example', row.take(74), r.y, 74, 18, { cmd: 'spl.example', label: 'EXAMPLE' });
  const ox = row.take(64);
  const browse = (/** @type {string=} */ kind) => {
    const items = A.splOpenItems(browse, kind);
    K.openMenu('sp.open', ox, r.y + 19, 220, items, -1, i => {
      const item = items[i];
      if (item.cmd) C.exec(item.cmd, item.args); else item.act?.();
    }, kind ? null : 2, 'spl.openMenu');
  };
  K.menuButton('sp.open', ox, r.y, 64, 18, { cmd: 'spl.openMenu', label: 'OPEN', icon: 'open', menuW: 220, cols: 2, items: () => A.splOpenItems(browse) });
  const video=field.current && A.hasSavedVideo();
  if (video) K.button('sp.video',row.take(84),r.y,84,18,{cmd:'spl.video',label:'IN VIDEO'});
  const fx = row.x + 2, fw = Math.max(40, r.x+r.w-fx-28);
  K.textField('sp.find', fx, r.y, fw, 18, V.splFindOpts);
  K.button('sp.next', fx + fw + 4, r.y, 24, 18, { cmd: 'spl.find', args: { value: U.spl.find }, label: '', icon: 'studyNext', tip: 'Find next match' });
  const pr = field.parsed, runError = pr.ok && field.message;
  const ey = r.y + 24, eh = r.h - 24 - (runError ? 30 : 0) - 14;
  field.draw(r.x, ey, r.w, eh);
  // as it is typed: where the script fails to parse, else the command on the caret's line (its arguments and tip)
  const ed = K.edit && K.edit.id === 'sp.src' ? K.edit : null, src = field.src, hy = ey + eh + 7;
  if (field.hint) {
    const icon=ed && A.splIconHint(src,ed.caret)?.icon, inset=icon?16:0;
    if (icon) G.icon(icon,r.x,hy-6,'ink');
    K.elide('dz.t337', r.x+inset, hy, r.w-inset, field.hint, 'ink', 'ui');
  }
  else if (!pr.ok) K.elide('dz.t339', r.x, hy, r.w, '× ' + field.message, 'rec', 'small');
  else if (meta.icon && !A.splIcon(srcNow)) K.elide('dz.t340', r.x, hy, r.w, 'Choose a 12 and 24 pixel drawing with ICON.', 'rec', 'small');
  else if (ed) { const at = src.lastIndexOf('\n', ed.caret - 1) + 1, nl = src.indexOf('\n', ed.caret), hh = window.S88App.consoleHint(src.slice(at, nl < 0 ? src.length : nl));
    if (hh.sig) K.elide('dz.t342', r.x, hy, r.w, hh.sig + (hh.tip ? '   ' + hh.tip : ''), 'g5', 'small'); }
  if (runError) G.wrap(field.message, r.w, 'small').slice(0, 2).forEach((q, i) => K.elide('dz.t343', r.x, ey + eh + 14 + 8 + i * 11, r.w, q, 'rec', 'small'));
  return field;
}
/** @param {string} id @param {ScriptWidget} o @param {number} x @param {number} y @param {number} w */
function stepRow(id, o, x, y, w, scene=false) {
  if (!Array.isArray(o.value)) return;
  K.elide('dz.t349', x, y + 6, w, o.label, 'g6', 'small');
  const width = w / o.value.length;
  o.value.forEach((on, j) => K.button(id + '.' + j, x + Math.floor(j * width), y + 15, Math.floor(width) - 2, 18,
    { cmd: 'spl.control', args: { key:o.key, value:j, scene }, label: String(j + 1), on: !!on, col: 'amber', ink:'ink', tip: o.label + ' · ' + (j + 1), font: 'small' }));
}
// Keep text as panel data. Only the explicit Run or Update writes to the scene.
/** @param {string} id @param {ScriptWidget} o @param {number} x @param {number} y @param {number} w @param {number} lw */
function fieldRow(id,o,x,y,w,lw,scene=false) {
  K.elide(id+'.label',x,y+9,lw-4,o.label,'ink','ui');
  K.textField(id,x+lw,y,w-lw,18,{cmd:'spl.field',max:o.limit,upper:false,allowEmpty:true,
    tip:o.label+' · up to '+o.limit+' characters',title:o.label,elide:true,
    get:()=>o.value,set:value=>C.exec('spl.field',{key:o.key,value,scene})});
}
// Use the same menu for notes, a picture in Script and a saved scene in Motion.
/** @param {string} id @param {ScriptWidget} o @param {number} x @param {number} y @param {number} w @param {number} lw */
function choiceRow(id,o,x,y,w,lw,scene=false) {
  const key=o.key, opts=o.options || [];
  K.pick(id,x,y,w,18,{cmd:'spl.control',args:{key,scene},label:G.fit(o.label,lw-4,'ui'),lw,
    tip:o.label+' · '+opts[Number(o.value)], opts, menuW:280,
    short:i=>G.fit(opts[i],w-lw-21,'small'), get:()=>Number(o.value),
    set:value=>C.exec('spl.control',{key,value,scene})});
}
V.pictureControls=(d,left,top,width,scene=false)=>{
  const prefix=scene?'motion.control.':'sp.picture.control.', lw=scene?124:78;
  for (const o of d.widgets) {
    const key=o.key;
    if (o.kind === 'steps') {
      stepRow(prefix+key,o,left,top,width,scene);
      top+=46;
      continue;
    }
    if (o.kind === 'field') fieldRow(prefix+key,o,left,top,width,lw,scene);
    else if (o.kind === 'choice') choiceRow(prefix+key,o,left,top,width,lw,scene);
    else K.slider(prefix+key,left,top,width,18,{cmd:'spl.control',args:{key,scene},tip:o.label,
      label:G.fit(o.label,lw-4,'ui'),lw,vw:30,min:o.low,max:o.high,step:1,
      get:()=>Number(o.value),set:value=>C.exec('spl.control',{key,value,scene})});
    top+=23;
  }
  return top;
};
/** @param {ScriptPanel} view @param {number} x @param {number} y @param {number} w @param {number} h */
V.scriptLevels = ({levels}, x, y, w, h) => {
  G.fill(x,y,w,h,'well');
  if (!levels.length) { K.elide('dz.t392', x, y+h/2, w, 'Draw notes first', 'wellText', 'small', 'center'); return; }
  const bottom=y+h-2, height=h-4, width=w-4;
  for (let i=1;i<4;i++) G.fill(x+2,bottom-Math.round(height*i/4),width,1,'wellLine');
  // In a dense selection each pixel represents the loudest note in its group.
  const count=Math.min(width,levels.length);
  for (let j=0;j<count;j++) {
    const start=Math.floor(j*levels.length/count), end=Math.floor((j+1)*levels.length/count);
    let before=0, after=0;
    for (let i=start;i<end;i++) {
      before=Math.max(before,levels[i].before);
      after=Math.max(after,levels[i].after);
    }
    const left=Math.floor(j*width/count), right=Math.floor((j+1)*width/count);
    const bar=Math.max(1,Math.min(18,right-left-2)), bx=x+2+left+Math.floor((right-left-bar)/2);
    const size=Math.max(1,Math.round(after*height/127));
    if (after) G.fill(bx,bottom-size,bar,size,after===before?'g4':after>before?'opTABLE':'amber');
    G.fill(bx,bottom-Math.max(1,Math.round(before*height/127)),bar,1,'white');
  }
};
// A full octave with its upper C. Keep the reference key distinct on both displays.
V.scriptKeys = (o,x,y,w,h) => {
  if (!Array.isArray(o.value)) return;
  const keys=o.value, edge=(/** @type {number} */ i)=>x+Math.round(w*i/8);
  G.fill(x,y,w,h,'ink');
  [0,2,4,5,7,9,11,12].forEach((step,i)=>{
    const n=o.low+step, left=edge(i)+1, width=edge(i+1)-left-1;
    G.fill(left,y+1,width,h-2,n===keys[0]?'amber':keys.includes(n)?'select':'paper');
    K.elide('dz.t419', left, y+h-10, width, 'CDEFGABC'[i], n!==keys[0] && keys.includes(n)?'white':'ink', 'small', 'center');
  });
  [1,3,6,8,10].forEach((step,i)=>{
    const n=o.low+step, half=Math.floor(w/26), left=edge(i+1+(i>=2?1:0))-half;
    const height=Math.floor(h*0.58);
    G.fill(left,y,2*half,height,'ink');
    if (keys.includes(n)) G.fill(left+1,y+1,2*half-2,height-3,n===keys[0]?'amber':'select');
  });
};
V.scriptPreview = (view, x, y, w, h) => {
  const r = K.panel(x, y, w, h, G.fit(view.title, w - 35, 'ui'), { icon: A.splIcon(U.spl.src) || 'pencil' });
  const { pat, preview, edits } = view;
  let yy = r.y;
  view.widgets.forEach((o, i) => {
    if (view.revising && (o.kind === 'loop' || o.kind === 'apply')) return;
    if (view.review && U.page === 'design' && o.kind === 'stop') return;
    const id = 'sp.panel.' + i, label = o.label, key = o.key;
    if (o.kind === 'field') fieldRow(id,o,r.x,yy,r.w,96);
    else if (o.kind === 'choice') choiceRow(id,o,r.x,yy,r.w,96);
    else if (o.kind === 'slider') {
      K.slider(id, r.x, yy, r.w, 18, { cmd: 'spl.control', args: { key }, label: G.fit(label, 90, 'ui'), lw: 96, vw: 28, min: o.low, max: o.high, step: 1,
        tip: label, get: () => Number(o.value), set: value => C.exec('spl.control', { key, value }) });
    } else if (o.kind === 'steps' && Array.isArray(o.value)) {
      stepRow(id, o, r.x, yy, r.w);
      yy += 18;
    } else if (o.kind === 'roll' || o.kind === 'levels' || o.kind === 'keylights') {
      K.elide('dz.t445', r.x, yy + 6, r.w, label, 'g6', 'small');
      G.clip(r.x, yy + 15, r.w, 72);
      if (o.kind === 'keylights') V.scriptKeys(o,r.x,yy+15,r.w,72);
      else if (o.kind === 'levels') V.scriptLevels(view,r.x,yy+15,r.w,72);
      else V.consoleRoll?.(r.x + 1, yy + 16, r.w - 2, 70, A.panelRoll(view));
      G.unclip();
      yy += 70;
    } else if (o.kind === 'caption') K.elide('dz.t452', r.x, yy + 9, r.w, label, 'ink', 'ui');
    else K.button(id, r.x, yy, r.w, 18, { ...A.panelAction(view,i), label:G.fit(label,r.w-30,'ui') });
    yy += 26;
  });
  if (view.study) return;
  const summary = view.added || view.removed.size ? view.added + ' added, ' + view.removed.size + ' removed' : edits.length ? edits.length + (edits.length === 1 ? ' edit' : ' edits') : 'No changes';
  const picks = view.review?.use.map((on,i) => on ? String.fromCharCode(65+i) : '').filter(Boolean).join(' ');
  const status = view.review ? (U.page !== 'design' ? 'Choose variations in Design.' : picks ? 'Using SPL for ' + picks : 'Keeping all saved variations') : !pat.notes.length && !preview.length ? 'Draw notes first, then run again.' : view.problem || (view.selection ? 'Selection' : 'Pattern') + ' · ' + summary;
  K.elide('dz.t460', r.x, yy + 8, r.w, status, 'ink', 'small');
};
/** @param {SplTransition} score @param {Rect} r @param {SplMetadata} info */
function transitionSide(score, r, info) {
  const k = U.arrange.at | 0, section = M.song.sections[k], E = window.S88Edits;
  const x = r.x+4, w = r.w-8, y = r.y+4;
  if (!section || !C.when('section.transition', {k,...score})) {
    const message = !section ? 'Choose a section in Arrange.' : C.whyNot('section.transition',{k,...score});
    G.wrap(message,w,'ui').forEach((line,i) => K.elide('dz.t468', x, y+8+i*14, w, line, 'rec', 'ui'));
    return;
  }
  const tr = section.transition, steps = score.steps, length = tr?.beats ? tr.beats+' BEATS' : tr?.length || '1 BAR';
  const total = steps.reduce((n,s)=>n+s.parts,0);
  const {first,span:wet,lead}=A.transitionWindow(k,undefined,steps[0].op);
  const span=wet+lead, beats=span*4;
  const recordWidth=Math.round(w*lead/span);
  const end = first+wet;
  const applied = (!tr?.source || tr.source === (K.edit?.id === 'sp.src' ? K.edit.value : U.spl.src)) && tr?.title === score.mode && steps.length === tr.steps?.length &&
    steps.every((s,i)=>s.op===tr.steps?.[i].op && s.parts===tr.steps?.[i].parts);
  K.elide('sp.tx.name',x,y+7,w,info.title || score.mode,'ink','ui');
  K.elide('sp.tx.section',x,y+26,w,(k+1)+'  '+(E.sceneOf(M.song,k)?.name || 'SECTION')+'   /   '+length,'ink','ui');
  const colour = (/** @type {number} */ i) => steps[i].op==='REST' ? 'g10' : 't'+i%8;
  const boundary=(/** @type {number} */ parts)=>recordWidth+Math.round((w-recordWidth)*parts/total);
  let at = 0;
  G.fill(x,y+42,w,32,'ink');
  if (lead) G.fill(x+1,y+43,recordWidth-1,30,'g10');
  for (const [i,step] of steps.entries()) {
    const a = boundary(at); at += step.parts;
    const b = boundary(at);
    if (b-a>1) G.fill(x+a+1,y+43,b-a-1,30,colour(i));
  }
  // Count the actual beats into the next section. SPLICER also records a bar.
  for (let beat=0;beat<=beats;beat++) {
    const tick = x+Math.round((w-1)*beat/beats);
    G.fill(tick,y+74,1,beat%4===0 ? 6 : 3,'ink');
  }
  const f = (M.heardSteps()/16 - end + span)/span;
  if ((applied || (M.status?.remix?.preview && A.readTransition(U.spl.src) === score)) && V.playing() && M.transport.mode==='SONG' && f>=0 && f<1) {
    const px = x+Math.floor(f*(w-2));
    G.fill(px,y+40,2,36,'ink'); G.fill(px,y+41,1,34,'white');
  }
  K.elide('dz.t501', x, y+91, w-108, 'MOVE', 'g5', 'small');
  K.elide('dz.t502', x+w-104, y+91, 54, 'BEATS', 'g5', 'small');
  K.elide('dz.t503', x+w-46, y+91, 46, 'PARTS', 'g5', 'small');
  const row = Math.min(22,Math.floor((r.h-185)/(steps.length+lead)));
  if (lead) {
    const cy=y+103+Math.floor(row/2);
    G.fill(x,cy-5,10,10,'g10'); G.frame(x,cy-5,10,10,'ink');
    K.elide('dz.t508', x+18, cy, w-126, 'RECORD', 'ink', 'ui');
    K.elide('dz.t509', x+w-104, cy, 54, '4', 'ink', 'ui');
  }
  steps.forEach((step,i)=>{
    const cy = y+103+(i+lead)*row+Math.floor(row/2);
    G.fill(x,cy-5,10,10,colour(i)); G.frame(x,cy-5,10,10,'ink');
    K.elide('dz.t514', x+18, cy, w-126, step.op, 'ink', 'ui');
    const count = step.parts*wet*4/total;
    K.elide('dz.t516', x+w-104, cy, 54, String(Number(count.toFixed(2))), 'ink', 'ui');
    K.elide('dz.t517', x+w-38, cy, 38, String(step.parts), 'ink', 'ui');
  });
  const by = y+114+(steps.length+lead)*row;
  const status = applied ? 'IN THE SONG' : tr?.mode===score.mode ? 'RUN TO KEEP EDITS' : 'RUN TO APPLY';
  K.elide('sp.tx.status',x,by,w,wet?status:'Splicer needs 2 bars',!wet?'recDk':applied?'ink':'select','ui');
  listenButtons(x,by+14,w,!wet);
  if (!wet) K.button('sp.tx.extend',x,by+70,w,18,{cmd:'section.bars',args:{k,bars:2},label:'SET SECTION TO 2 BARS',
    tip:'Record the first bar and play slices in the second. Undo restores the original length.'});
  K.button('sp.tx.back',x,by+42,w,18,{cmd:'go.arrange',label:'ARRANGE',icon:'pSong'});
  const note = [info.about,info.author && 'By '+info.author].filter(Boolean).join('  ');
  if (note && wet) {
    const lines = G.wrap(note,w,'ui');
    if (by+78+lines.length*14 <= r.y+r.h)
      lines.forEach((line,i)=>K.elide('dz.t530', x, by+84+i*14, w, line, 'ink', 'ui'));
  }
}
/** @param {number} x @param {number} y @param {number} w */
function listenButtons(x,y,w,disabled=false) {
  const half = Math.floor((w-4)/2);
  K.button('sp.tx.song',x,y,half,24,{cmd:'spl.listen',args:{draft:false},label:'SONG'});
  K.button('sp.tx.hear',x+half+4,y,half,24,{cmd:'spl.listen',args:{draft:true},label:'DRAFT',primary:true,disabled});
}
let still=/** @type {{frame:PixelFrame;cv:RgbaCanvas}|null} */ (null);
V.pixelView=(d,frame,x,y,w,h)=>{
  K.region(x,y,w,h,{id:'sp.pixel.frame',cmd:'spl.picture',args:{playing:!d.playing},cursor:'finger',
    tip:d.playing?'Pause the picture':'Play the picture',click:()=>C.exec('spl.picture',{playing:!d.playing})});
  if (still?.frame!==frame) {
    const cv=still && still.frame.w===frame.w && still.frame.h===frame.h ? still.cv : G.rgbaCanvas(frame.w,frame.h);
    if (!cv) return;
    cv.put(frame.rgba);
    still={frame,cv};
  }
  const next=frame.advance(d.playing && !d.busy ? K.now() : -1);
  if (next) still.cv.put(next);
  G.image(still.cv.canvas,x,y,w,h);

};
// Use one scale for all traces so changes in gain and delay stay visible.
const envelopes=new WeakMap();
/** @param {EffectDraft} d */
const previewCommand=d=>d.design?'design.preview':'spl.effect';
// An effect's PICTURE in the editor (docs/PICTURES.md): what it does, measured from the code as it stands at the knobs
// as they are; its handles the knobs (held: none). A box wide for its height puts it at the right, else at the top.
/** @param {S88EffectRead} read @param {number[]} values @param {string} id @param {Rect} b @param {((k:number,v:number)=>void)|null} set @returns {Rect} what is left */
V.effectPicture=(read,values,id,b,set)=>{
  const pf=read.face.picture;
  if (!pf || b.w<40 || b.h<40) return b;
  const across=b.w>=b.h*1.6, side=across?Math.min(Math.round(b.h*1.5),Math.floor(b.w*0.45)):Math.min(b.w,Math.floor(b.h*0.55));
  const box=across?{x:b.x+b.w-side,y:b.y,w:side,h:b.h}:{x:b.x,y:b.y,w:b.w,h:side};
  const knobs=read.knobs.map((_,k)=>values[k]??read.prog.defaults?.[k]??50);
  const handles=set?pf.handles.map(q=>{const c=read.face.controls[q.k];return {role:q.role,value:knobs[q.k]/100,label:c.label.toUpperCase(),text:V.faceValue(c,knobs[q.k],100),
    cmd:'spl.effect',args:{k:q.k},def:(read.prog.defaults?.[q.k]??50)/100,hz:c.unit==='Hz'&&!['choice','steps','powers','switch'].includes(c.scale)?(/** @type {number} */ v)=>window.S88Spl.controlNumber(c,v):undefined,set:(/** @type {number} */ v)=>set(q.k,Math.round(v*100))};}):[];
  K.picture(id,box.x,box.y,box.w,box.h,{kind:pf.kind,data:K.picture.measure(id,read,knobs,pf.kind,{bpm:M.song.bpm||120}),handles,col:'select',
    touch:G.mode==='lores'?V.lo.MIN:0,tip:'What '+(read.face.title||read.name)+' does'});
  return across?{x:b.x,y:b.y,w:b.w-side-4,h:b.h}:{x:b.x,y:b.y+side+4,w:b.w,h:b.h-side-4};
};
// (the last effect whose code read, its knobs: a parse error keeps its picture)
let goodPicture=/** @type {{read:S88EffectRead,file:string|undefined,values:number[]}|null} */ (null);
/** @param {EffectDraft|null} d */
const pictureOf=d=>{
  const read=d?d.read:A.effectPlan(U.spl.src);
  if (read) goodPicture=read.face.picture?{read,file:U.spl.name,values:d?d.values:goodPicture?.read.name===read.name?goodPicture.values:[]}:null;
  return goodPicture&&goodPicture.file===U.spl.name?goodPicture:null; // (the last that read, of this file only: another file opened, none until it reads)
};
V.effectScope=(d,x,y,w,h,held=false)=>{
  ({x,y,w,h}=V.effectPicture(d.read,d.values,held?'sp.effect.held':'sp.effect.pic',{x,y,w,h},held?null:(k,value)=>C.exec(previewCommand(d),{k,value})));
  const live=A.testSound.draft===d && A.testSound.plot;
  if (live && live.read===d.read) d={...d,...live};
  if (d.read.face.bands) {
    G.fill(x,y,w,h,'well');
    if (!d.wet || !d.bandMeter?.[0].length) {
      K.elide('dz.t564', x+4, y+Math.floor(h/2), w-8, d.error?'CHECK LEVEL':'RENDERING', 'wellText', 'small');
      return;
    }
    const [left,right]=d.bandMeter, n=left.length;
    const peak=Math.max(1e-12,...left,...right), width=w-16;
    const mid=y+Math.floor((h-10)/2), span=Math.max(1,mid-y-2);
    K.elide('dz.t570', x+3, mid-6, 10, 'L', 'opTABLE', 'small');
    K.elide('dz.t571', x+3, mid+6, 10, 'R', 'amber', 'small');
    G.fill(x+12,mid,width,1,'wellLine');
    for (let i=0;i<n;i++) {
      const start=Math.floor(i*width/n);
      const bar=Math.max(1,Math.floor((i+1)*width/n)-start-1);
      const l=Math.round(span*Math.sqrt(left[i]/peak)), r=Math.round(span*Math.sqrt(right[i]/peak));
      if (i===d.heardBand) G.fill(x+12+start,y+1,bar,h-12,'wellLine');
      if (l) G.fill(x+12+start,mid-l,bar,l,'opTABLE');
      if (r) G.fill(x+12+start,mid+1,bar,r,'amber');
    }
    const lanes=d.bandPreview?.lanes;
    const selected=d.heardBand;
    const count=n+(n===1?' BAND':' BANDS');
    const label=selected!=null && lanes?.[selected] ?
      (w<150?'':'BAND ')+(selected+1)+'/'+n+'  '+Math.round(lanes[selected].hz)+' Hz' :
      !lanes ? count : w<150 ? 'TAP A BAND ('+n+')' : count+'  TAP TO HEAR';
    K.elide('dz.t587',x,y+h-6,w,label,'wellText','small','center');
    if (lanes?.length===n) {
      K.region(x+12,y,width,h-10,{id:'sp.effect.bands',cmd:previewCommand(d),cursor:'finger',
        tip:'Hear one band before the dry mix. Effect plays the full sound.',
        click:mx=>{
          // Invert the rounded bar edges, including the last pixel.
          const pixel=Math.floor(mx)-(x+12);
          const band=Math.ceil((pixel+1)*n/width)-1;
          C.exec(previewCommand(d),{band:Math.max(0,Math.min(n-1,band))});
        }});
    }
    return;
  }
  const range=d.read.face.spectrumHz;
  if (range || d.read.face.partialKnob!=null) {
    G.fill(x,y,w,h,'well');
    if (!d.spectrum) {
      K.elide('dz.t604', x+4, y+Math.floor(h/2), w-8, d.error?'CHECK LEVEL':'RENDERING', 'wellText', 'small');
      return;
    }
    const {hz,binHz,levels,limit}=d.spectrum;
    const top=y+12, base=y+h-12, width=w-6, scale=width/limit;
    const label=range?'60 dB':w<150?'1='+Math.round(hz)+'Hz':'1 = '+Math.round(hz)+' Hz';
    K.elide('dz.t610', x+3, y+6, w-6, range?'FX   Hz':'PARTIALS', 'wellText', 'small');
    K.elide('dz.t611',x+3,y+6,w-6,label,'amber','small','right');
    let next=x;
    for (let k=range?0:1;k<=limit;k++) {
      const col=x+2+Math.round(k*scale);
      G.fill(col,top,1,base-top,'wellLine');
      const num=String(range?Math.round(k*hz):k), tw=G.tw(num,'small'), start=Math.max(x+1,Math.min(x+w-tw-1,col-Math.floor(tw/2)));
      if (start>=next) { K.elide('dz.t617', start, base+6, tw+1, num, 'wellText', 'small'); next=start+tw+2; }
    }
    let bars=envelopes.get(levels);
    if (bars?.length!==width+1) {
      bars=new Float32Array(width+1);
      for (let i=1;i<levels.length;i++) {
        const col=Math.round(i*binHz/hz*scale);
        bars[col]=Math.max(bars[col],levels[i]);
      }
      envelopes.set(levels,bars);
    }
    for (let i=0;i<bars.length;i++) {
      const height=Math.round(bars[i]*(base-top));
      if (height) G.fill(x+2+i,base-height,1,height,'amber');
    }
    return;
  }
  const stereo=d.read.face.stereo;
  const rows=!stereo && d.side ? 3 : 2, left=d.read.face.startBeat!=null?42:stereo?16:w<150?26:42, width=w-left-4;
  const count=d.scopeSamples, ms=d.scopeMs;
  const start=ms==null ? d.read.face.startBeat : undefined;
  const axis=ms!=null || start!=null;
  const plot=h-(axis?11:0), height=Math.floor((plot-2)/rows)-2;
  G.fill(x,y,w,h,'well');
  const beat=width*d.samplesPerBeat/count;
  if (start!=null) {
    const n=d.read.face.beats??1, labelWidth=G.tw(String(start+n-1),'small');
    const stride=Math.max(1,Math.ceil((labelWidth+3)/beat));
    if (G.tw('Beat','small')+4<=left) K.elide('dz.t645', x+4, y+h-6, left-4, 'Beat', 'wellText', 'small');
    for (let k=0;k<n;k+=stride) {
      const label=String(start+k), span=Math.min(stride,n-k)*beat;
      if (span>=labelWidth) K.elide('dz.t648',x+left+2+Math.round(k*beat+Math.max(0,(beat-G.tw(label,'small'))/2)),y+h-6,labelWidth+1,label,'wellText','small');
    }
  } else if (ms!=null) {
    const end=ms+' ms';
    K.elide('dz.t652', x+left+2, y+h-6, 10, '0', 'wellText', 'small');
    K.elide('dz.t653',x+left+14,y+h-6,w-left-17,end,'wellText','small','right');
    for (let k=1;k<=3;k++) G.fill(x+left+2+Math.round(width*k/4),y+plot-2,1,2,'wellLine');
  }
  const full=Math.max(1,d.peak||0);
  for (let row=0;row<rows;row++) {
    const sound=d.wet || d.wave;
    const out=row===rows-1, channels=stereo ? (sound && [sound[row]]) : out ? sound : [row && d.side || d.dry];
    const mid=y+2+Math.floor(height/2)+row*(height+2);
    K.elide('dz.t661', x+4, mid, Math.max(8,left-4), stereo?(row?'R':'L'):out?'FX':row?'B':'DRY', 'wellText', 'small');
    G.fill(x+left+2,mid,width,1,'wellLine');
    if (!channels) {
      K.elide('dz.t664', x+left+5, mid, w-left-8, d.error?'CHECK LEVEL':'RENDERING', 'wellText', 'small');
      continue;
    }
    if (d.read.face.wave) {
      const points=[];
      for (let i=0;i<width;i++) {
        const sample=channels[0][Math.round(i*(count-1)/Math.max(1,width-1))];
        points.push([x+left+2+i,mid-Math.round((height/2-1)*sample/full)]);
      }
      G.poly(points,out?'amber':row?'play':'opTABLE',1);
      continue;
    }
    const cached=envelopes.get(channels[0]);
    let trace=cached?.trace;
    if (trace?.length!==width || cached.count!==count || cached.stereo!==stereo) {
      trace=new Float32Array(width);
      for (let i=0;i<count;i++) {
        const col=Math.floor(i*width/count);
        trace[col]=Math.max(trace[col],Math.abs(channels[0][i]),Math.abs(channels[1]?.[i] || 0));
      }
      envelopes.set(channels[0],{count,trace,stereo});
    }
    for (let i=0;i<width;i++) {
      const dy=Math.round((height/2-1)*trace[i]/full);
      if (dy) G.fill(x+left+2+i,mid-dy,1,2*dy,out?'amber':row?'play':'opTABLE');
    }
  }
  // Draw on top so the dry trace cannot hide the beat divisions.
  if (d.wet) for (let pos=beat;beat>=1 && pos<width-0.5;pos+=beat)
    G.fill(x+left+2+Math.round(pos),y+1,1,plot-2,'wellLine');
};
V.effectSettings=d=>{
  const controls=d.read.face.controls;
  return V.faceRows(controls,controls.map((_,k)=>k)).map(({k,heading})=>({
    k,heading,control:controls[k],value:d.values[k],def:d.read.prog.defaults?.[k]??50
  }));
};
V.effectButton=(d,dry)=>({cmd:previewCommand(d),args:{dry},label:dry?'DRY':'EFFECT',icon:'speaker',
  on:A.testSound.loop && A.testSound.draft===d && dry===A.testSound.dry,disabled:!dry && !d.wet && !A.testSound.loop,tip:dry?'Hear the test sound alone':'Hear the same sound through this effect'});
V.effectTip=d=>{
  if (d.hold!=null && M.song.tracks[U.track]?.mode===3)
    return 'Drum hits leave the gate closed. Choose a track with held notes to hear the gate open.';
  return window.S88Spl.metadata(d.src).about || d.read.about || d.read.name;
};
V.testInputs=d=>{
  const rows=/** @type {ReturnType<typeof V.testInputs>} */ ([]);
  if (d.note!=null) rows.push({key:'note',cmd:previewCommand(d),label:'Test note',min:-1,max:127,step:1,def:-1,
    get:()=>d.note??-1,set:note=>C.exec(previewCommand(d),{note}),
    fmt:n=>n<0?'None':M.noteName(n),tip:'Simulate the latest track note. Slide fully left for no note.'});
  if (d.hold!=null) rows.push({key:'hold',cmd:previewCommand(d),label:'Test hold',min:0,max:100,step:1,def:50,
    get:()=>d.hold??50,set:hold=>C.exec(previewCommand(d),{hold}),
    fmt:n=>n+'%',tip:'Choose how far through the preview to release the test key. At 100% it stays held.'});
  if (d.velocity!=null) rows.push({key:'velocity',cmd:previewCommand(d),label:'Velocity',min:1,max:127,step:1,def:100,
    get:()=>d.velocity??100,set:velocity=>C.exec(previewCommand(d),{velocity}),
    tip:'Try a soft or firm key strike in the preview.'});
  return rows;
};
V.sideButton=d=>({cmd:previewCommand(d),args:{side:!d.side},label:d.side?'B HIT':'B OFF',on:!!d.side,icon:null,
  tip:d.side?'Disconnect the test hit from Input B':'Send one hit to Input B half a second into the preview'});
V.signalButton=d=>A.testSound.sweep && A.testSound.draft===d ?
  {cmd:'design.signal',args:{sweep:false},label:A.testSound.sweepHz+' Hz',icon:null,font:'small',
    tip:'Stop the sine sweep and return to the '+(d.hit?'hit':'buzz')+'.'} :
  {cmd:previewCommand(d),args:{hit:!d.hit},label:d.hit?'HIT':'BUZZ',icon:'right',
  tip:d.hit?'Try a steady buzz to hear changes in tone or level':'Try a short hit to hear echoes and resonance'};
/** @template T
 * @param {string} id @param {{scroll?:number}} d @param {Rect} r @param {T[]} rows
 * @param {(row:T,y:number,w:number)=>void} draw */
function scrollControls(id,d,r,rows,draw) {
  const visible=Math.max(1,Math.floor(r.h/22)), more=rows.length>visible;
  const width=more?r.w-K.SB()-3:r.w;
  d.scroll=clamp(d.scroll||0,0,Math.max(0,rows.length-visible));
  if (more) K.scrollbar(id+'.scroll',r.x+r.w-K.SB(),r.y,K.SB(),visible*22,{
    pos:d.scroll,view:visible,total:rows.length,area:{x:r.x,y:r.y,w:width,h:visible*22},
    set:value=>{d.scroll=value;},tip:'Scroll controls'
  });
  let y=r.y;
  for (const row of rows.slice(d.scroll,d.scroll+visible)) { draw(row,y,width); y+=22; }
  return y;
}
/**
 * @param {'voice'|'effect'|'design'} kind @param {VoiceDraft|EffectDraft} d @param {Rect} r
 * @param {(string|{k:number,control:FaceControl,value:number,def?:number})[]} rows
 * @param {SplField|null} [field]
 */
function audioControls(kind,d,r,rows,field=null) {
  const id='sp.'+kind;
  const source=field && 'read' in d && field.src===d.src ? field.src.split('\n') : null;
  const caret=source && field && K.edit?.id===(kind==='design'?'dz.text':'sp.src') ?
    field.src.slice(0,K.edit.caret).split('\n').length : 0;
  if (source && 'read' in d && d.controlLine!==caret) {
    d.controlLine=caret;
    const visible=Math.max(1,Math.floor(r.h/22));
    const i=rows.findIndex(o=>typeof o!=='string' &&
      (d.read.knobLines[o.k]===caret || d.read.knobUses[o.k].includes(caret)));
    if (i>=0 && (i<d.scroll || i>=d.scroll+visible)) d.scroll=Math.max(0,i-1);
  }
  return scrollControls(id,d,r,rows,(o,y,w)=>{
    if (typeof o==='string') K.elide('dz.t761', r.x, y+10, r.w, o, 'g4', 'small');
    else {
      const key=id+'.'+o.k;
      let inset=0;
      if (field && source && 'read' in d) {
        const read=d.read;
        const lines=[...read.knobUses[o.k],read.knobLines[o.k]];
        const at=lines.indexOf(caret), next=lines[(at+1)%lines.length];
        const declaration=next===read.knobLines[o.k];
        const tip='Find '+read.knobs[o.k]+(declaration?' default':'')+' on SPL line '+next+
          '   '+source[next-1]?.trim()+(lines.length>1?'   ·   Click again for the next line.':'');
        inset=next>=1000?34:28;
        K.button(key+'.line',r.x,y,inset-3,18,{cmd:'view.scroll',icon:null,label:String(next),font:'small',
          flat:true,face:at>=0?'mYh':'paper2',inkOff:at>=0?'ink':'select',keepEdit:true,tip,click:()=>field.goToLine(next)});
      }
      V.draftControl(key,{x:r.x+inset,y,w:w-inset,h:20},o.control,o.k,o.value,o.def??(o.k?50:0),
        kind==='voice'?'spl.voice':kind==='design'?'design.preview':'spl.effect');
    }
  });
}
// Test the source on a private chip until Apply. The rack and track
// controls remain live for effects already in the song.
/** @param {EffectDraft} d @param {MicroProg} p @param {boolean} edited
  * @param {number} x @param {number} y @param {number} w @param {number} h */
function designEffect(d,p,edited,x,y,w,h) {
  A.testSound.draft=d;
  const inputs=V.testInputs(d);
  const rows=V.effectSettings(d).flatMap(o=>o.heading?[o.heading,o]:[o]);
  const height=h-(U.design.foldCode?28:116);
  const count=Math.max(1,Math.min(rows.length,Math.floor((height-174)/22)-inputs.length));
  const scope=80+Math.max(0,height-174-22*(count+inputs.length));
  const r=K.panel(x,y,w,height,edited?'SPL   KNOBS   /   DRAFT':'SPL   KNOBS',{});
  let top=audioControls('design',d,{x:r.x,y:r.y,w:r.w,h:count*22},rows,effectField);
  for (const row of inputs) {
    K.slider('dz.test.'+row.key,r.x,top,r.w,18,{...row,lw:68,vw:40});
    top+=22;
  }
  V.effectScope(d,r.x,top+2,r.w,scope);
  top+=scope+6;
  const dual=d.side!==undefined;
  const buttons=K.cols(r.x,r.w,dual?['*','*','*','*']:['*','*','*'],3);
  const opts=[V.signalButton(d),...(dual?[V.sideButton(d)]:[]),V.effectButton(d,true),V.effectButton(d,false)];
  const ids=dual?['signal','side','dry','wet']:['signal','dry','wet'];
  opts.forEach((o,i)=>K.button('dz.test.'+ids[i],buttons[i][0],top,buttons[i][1],18,
    {...o,icon:dual?null:o.icon,font:'small',primary:i===opts.length-1}));
  const help=d.error || (A.testSound.loop?'Playing '+(A.testSound.sweep?'a sine sweep':A.testSound.key!=null?M.noteName(A.testSound.key):d.hit?'repeated hits':'a buzz')+'. Turn a knob or play the keys below.':edited?'Apply saves the defaults. Revert restores the design.':'Play the keys below. Loop repeats the sound. Sweep tests low to high.');
  G.wrap(help,r.w,'small').slice(0,3).forEach((line,i)=>K.elide('dz.t807', r.x, top+32+i*10, r.w, line, d.error?'rec':'ink', 'small'));
  const cy=y+height+6;
  if (!U.design.foldCode) readPanel('dz.code',edited?'DRAFT MICROCODE':'MICROCODE','mMEMORY',p,
    x,cy,w,h-height-6,'ink');
  foldCode(x,cy,w,p.cost||0);
}
/** @param {number} x @param {number} cy @param {number} w @param {number} cost */
function foldCode(x,cy,w,cost) {
  K.panels.push({stop:true,at:K.hits.length});
  K.button('dz.fold',U.design.foldCode?x:x+w-54,cy+3,U.design.foldCode?w:50,14,
    {cmd:'design.code',label:U.design.foldCode?'MICROCODE  '+cost+' CYCLES':'HIDE',icon:null,font:'small'});
}
// A running chip can outlive an incomplete line. Keep its scope visible,
// but hide stale controls and links until the source compiles again.
/** @param {EffectDraft} d @param {number} x @param {number} y @param {number} w @param {number} h */
function heldEffect(d,x,y,w,h) {
  A.testSound.draft=d;
  const r=K.panel(x,y,w,h,'LAST VALID SOUND',{icon:'speaker'});
  const left=r.x+4, width=r.w-8;
  K.elide('dz.t826', left, r.y+12, width, d.read.name, 'ink', 'ui');
  V.effectScope(d,left,r.y+26,width,128,true);
  const note='The loop is playing the last working version. Finish the effect to hear your changes.';
  G.wrap(note,width,'ui').forEach((s,i)=>K.elide('dz.t829', left, r.y+172+i*15, width, s, 'ink', 'ui'));
}
/** @param {Rect} r @param {EffectDraft|null} d @param {SplField} field */
function effectPanel(r,d,field) {
  A.testSound.draft=d;
  const x=r.x+4,w=r.w-8, bottom=r.y+r.h;
  let y=r.y+4;
  K.button('sp.effect',d?x+w-26:x,y,d?26:w,18,{cmd:'spl.effect',icon:d?'studyAgain':'pMix',
    label:d?'':'PREVIEW',primary:!d,tip:d?'Restore the script settings':'Preview the controls on a private DSP-88'});
  if (!d) { const g=pictureOf(null); if (g) V.effectPicture(g.read,g.values,'sp.effect.pic',{x,y:y+24,w,h:Math.min(120,bottom-y-28)},null); return; } // (as the code is edited; a parse error keeps the last that read)
  pictureOf(d);
  const dual=d.side!==undefined;
  K.button('sp.effect.signal',x,y,dual?70:84,18,V.signalButton(d));
  if (dual) K.button('sp.effect.side',x+74,y,w-104,18,V.sideButton(d));
  else K.label('sp.effect.bpm',x+88,y+11,w-118,d.bpm+' BPM','ink','small');
  y+=28;
  for (const row of V.testInputs(d)) {
    K.slider('sp.effect.'+row.key,x,y,w,18,{...row,lw:68,vw:40});
    y+=22;
  }
  V.effectScope(d,x,y,w,92); y+=97;
  const half=Math.floor((w-4)/2);
  K.button('sp.effect.dry',x,y,half,18,V.effectButton(d,true));
  K.button('sp.effect.wet',x+half+4,y,half,18,V.effectButton(d,false));
  y+=34;
  const {used,capacity}=d.read.registers;
  const cycles=d.read.prog.cost+'/'+MC.CAPACITY+' CYCLES';
  K.label('sp.effect.cost',x,y,w,cycles,'g4','small');
  K.label('sp.effect.regs',x,y,w,used+'/'+capacity+' REG','g4','small','right');
  y+=14;
  const rows=V.effectSettings(d).flatMap(o=>o.heading ? [o.heading,o] : [o]);
  y=audioControls('effect',d,{x,y,w,h:bottom-y-26},rows,field);
  const text=d.error || U.spl.err || V.effectTip(d);
  for (const line of G.wrap(text,w,'ui')) {
    if (y+38>bottom) break;
    K.elide('dz.t863', x, y+10, w, line, d.error || U.spl.err?'rec':'ink', 'ui'); y+=15;
  }
  if (!field.current) {
    K.elide('sp.effect.edit',x,bottom-12,w,'Click outside to keep. Esc cancels.','g4','small');
    return;
  }
  const cmd='spl.applyEffect', reason=C.whyNot(cmd,{}), name=M.song.tracks[U.track]?.name || '';
  K.button('sp.effect.apply',x,bottom-25,w,24,{cmd,primary:true,
    label:reason ? reason.toUpperCase() : G.fit('ADD TO '+name,w-32,'ui')});
}
// Share Table's analysis with the two Script displays. A control change
// makes a new program, so an idle preview never recalculates its spectrum.
const scopes=new WeakMap();
V.voiceScope=(d,x,y,w,h)=>{
  let data=scopes.get(d.program);
  if (!data) {
    const wave=A.voiceCycle(d);
    data={wave,bars:V.tableLo.harmonics(wave)};
    scopes.set(d.program,data);
  }
  const small=w<150, wh=Math.floor(h*0.55), bw=(w-4)/16;
  G.fill(x,y,w,h,'well');
  for (let i=1;i<4;i++) G.fill(x+Math.round(w*i/4),y,1,wh,'wellLine');
  G.fill(x,y+Math.floor(wh/2),w,1,'wellLine');
  V.tableLo.wave(data.wave,x+2,y+3,w-5,wh-6,'amber',small?1:2);
  G.fill(x,y+wh,w,1,'wellLine');
  data.bars.forEach((/** @type {number} */ v,/** @type {number} */ k)=>{
    const height=Math.round((h-wh-(small?5:16))*v);
    const left=x+2+Math.round(k*bw);
    if (height) G.fill(left,y+h-(small?2:13)-height,Math.round((k+1)*bw)-Math.round(k*bw)-1,height,k%2?'opTABLE':'plus');
    if (!small && (k<8 || k===11 || k===15)) K.elide('dz.t893', left, y+h-6, 14, String(k+1), 'wellText', 'small');
  });
};
V.voiceSettings=d=>{
  const p=d.program, controls=p.graph?.controls || {};
  const keys=[0,1,2,3].filter(k=>controls[k] || p.graph?.nodes.some(n=>n.type==='KNOB' && Math.round(n.p?.knob||0)===k));
  return V.faceRows(controls,keys).map(({k,heading})=>({
    k, heading, value:p.defaults?.[k]??0, control:controls[k] ||
      {label:p.knobs?.[k]||'K'+(k+1),tip:'',low:0,high:100,scale:'linear',unit:'%'}
  }));
};
/** @param {Rect} r @param {VoiceDraft|null} d */
function voicePanel(r,d) {
  A.testSound.voice=d;
  const x=r.x+4,w=r.w-8,bottom=r.y+r.h;
  const rows=d ? V.voiceSettings(d).flatMap(o=>o.heading ? [o.heading,o] : [o]) : [];
  const scopeH=clamp(r.h-rows.length*22-148,84,142);
  let y=r.y+4;
  if (d) {
    K.elide('sp.voice.title',x,y+11,w-106,d.program.name,'ink','ui');
    K.button('sp.voice.hear',x+w-102,y,72,18,{cmd:'spl.voice',args:{hear:true},icon:'speaker',label:'HEAR',tip:'Hear this cycle at 125 Hz'});
    V.voiceScope(d,x,y+28,w,scopeH);
  }
  K.button('sp.voice',d?x+w-26:x,y,d?26:w,18,{cmd:'spl.voice',label:d?'':'PREVIEW',
    icon:d?'studyAgain':'pSound',primary:!d,tip:d?'Restore the settings in the script':'See the wave and its first sixteen harmonics'});
  y+=28;
  if (d) {
    y+=scopeH+14;
    K.label('sp.voice.bars',x,y,w/2,'HARMONICS','g4','small');
    K.label('sp.voice.cost',x+w/2,y,w/2,d.program.cost+' CYCLES','g4','small','right');
    y+=14;
    y=audioControls('voice',d,{x,y,w,h:bottom-y-56},rows);
    const c=C.ctx(), cmd='spl.applyVoice', reason=C.whyNot(cmd,{});
    if (c.tr && c.tr.mode!==4) {
      const ops=A.patch()?.ops || [];
      const grid=K.grid(x+72,bottom-47,w-72,18,4,1,3);
      K.label('sp.voice.op',x,bottom-39,70,'OPERATOR','g4','small');
      for (let k=0;k<4;k++) {
        const box=grid(k,0);
        K.button('sp.voice.op'+k,box.x,box.y,box.w,box.h,{cmd:'op.select',args:{k},icon:null,
          label:'ABCD'[k],on:k===U.op,disabled:!ops[k],tip:'Replace operator '+'ABCD'[k]+' ('+(ops[k]?.type || 'OFF')+') when you use the voice.'});
      }
    }
    const target=c.drum ? 'PAD '+(U.pad+1) : c.tr?.name || '';
    K.button('sp.voice.apply',x,bottom-25,w,24,{cmd,primary:true,label:reason ? reason.toUpperCase() :
      'USE ON '+G.fit(target,w-120,'ui')+' · '+'ABCD'[U.op]});
  }
  const meta=window.S88Spl.metadata(U.spl.src);
  const tip=U.spl.err || meta.about || U.spl.src.match(/^# (?!@)(.+)/m)?.[1] || 'Preview the wave. Run saves the voice in Design.';
  for (const line of G.wrap(tip,w,'ui')) {
    if (y+18>bottom-(d?52:0)) break;
    K.elide('dz.t944', x, y+10, w, line, U.spl.err?'rec':'ink', 'ui'); y+=15;
  }
}
V.pixelChannel=plan=>({cmd:'spl.picture',args:{ch:(plan.ch+1)%4},icon:'right',
  label:plan.program.kind==='GEN'?'TO LAYER '+(plan.ch+1):'ON '+(plan.ch+1)+'  '+A.vid.chan(M.song,plan.ch).gen,
  tip:'Preview on the next layer. Run applies the script to the selected layer.'});
V.titleField=(id,d,x,y,w,h)=>K.textField(id,x,y,w,h,{cmd:'spl.picture',max:49,upper:false,allowEmpty:true,
  title:'TITLE',placeholder:'Follow singing track',tip:'Type a title. A slash starts line two.',elide:true,
  get:()=>d.title || '',set:words=>C.exec('spl.picture',{words})});
V.pixelSettings=d=>{
  if (d.backdrop) {
    const specs=A.vid.KNOBS[d.backdrop].slice();
    const keys=Object.keys(d.knobs).map(Number).filter(j=>j<8);
    if (d.title!=null) {
      const faces=A.vid.facesIn();
      specs[9]={label:'FONT',opts:A.vid.FONTS.map(f=>faces.includes(f)?f:f+' (OUT)'),
        tip:'Missing fonts display as Sans until you insert the cartridge or disk.'};
      specs[10]={label:'LOOK',opts:A.vid.LOOKS,tip:'Choose the finish.'};
    }
    return (d.title!=null ? [9,10,...keys,8] : [8,...keys]).map(j=>{
      const spec=specs[j];
      return {j,opts:d.title!=null ? spec?.opts : undefined,label:j===8?'SPEED':spec?.label || 'K'+(j+1),min:0,
        max:spec?.opts ? spec.opts.length-1 : spec?.max??255,
        tip:spec?.tip || 'Playback speed. 64 is normal.',get:()=>d.knobs[j],
        fmt:spec?.opts ? (/** @type {number} */ v)=>spec.opts?.[v]??String(v) : undefined,
        set:(/** @type {number} */ value)=>C.exec('spl.picture',{j,value})};
    });
  }
  const sliders=d.program.graph?.nodes.filter(n=>n.slider) || [];
  if (sliders.length) return sliders.map((n,j)=>{
    const [label,min,max]=/** @type {[string,number,number]} */ (n.slider);
    return {j,label,min,max,tip:'Change '+n.id+' in the script and preview the wipe',get:()=>Number(n.p?.v),
      set:(/** @type {number} */ value)=>C.exec('spl.picture',{j,value})};
  });
  const controls=d.program.graph?.controls || {};
  return V.faceRows(controls,Object.keys(d.knobs).map(Number)).map(({k:j,heading})=>{
    const c=controls[j], label=c?.label||d.program.knobs?.[j]||'K'+(j+1);
    return {j,label,heading,control:c,min:0,max:255,tip:c?.tip||label,get:()=>d.knobs[j],
      set:(/** @type {number} */ value)=>C.exec('spl.picture',{j,value})};
  });
};
/** @param {PixelPlan} plan @param {Rect} r */
function pixelPanel(plan,r) {
  const d=A.pixelDraft(), frame=d?.frame, x=r.x+4, w=r.w-8;
  let y=r.y+4;
  const edit=A.pixelEdit(), scene=A.backdropEdit(), clip=A.backdropClip();
  if (scene && frame) {
    const split=clip ? Math.floor(w/2)+2 : 0;
    if (clip) K.button('sp.pixel.only',x,y,split-4,18,{cmd:'spl.savePicture',args:{only:true},icon:'vidIndependent',label:'THIS CLIP'});
    K.button('sp.pixel.copy',x+split,y,w-split,18,{cmd:'spl.savePicture',args:{copy:true},icon:'dup',label:'SAVE COPY'});
    y+=27;
  } else if (!edit && !plan.backdrop && !scene) {
    const save=frame && plan.program.kind==='GEN';
    K.button('sp.pixel.channel',x,y,save?w-106:w,18,V.pixelChannel(plan));
    if (save) K.button('sp.pixel.save',x+w-102,y,102,18,{cmd:'spl.savePicture',label:'SAVE SCENE'});
    y+=27;
  }
  if (frame && d) K.button('sp.pixel.play',x,y,w-31,18,{cmd:'spl.picture',args:{playing:!d.playing},
    label:d.playing?'PAUSE':'PLAY',icon:d.playing?'stop':'play',tip:d.playing?'Pause the picture':'Play the picture'});
  K.button('sp.picture',frame?x+w-27:x,y,frame?27:w,18,{cmd:'spl.picture',label:frame?'':d?.busy?'DRAWING':'PREVIEW',
    icon:frame?'studyAgain':'pVid',primary:!frame,disabled:!!d?.busy,tip:frame?'Restore the settings in the script':'Draw the first frame on a separate VSE-88'});
  y+=34;
  if (frame && d && !d.error) {
    const h=Math.round(w*frame.h/frame.w);
    V.pixelView(d,frame,x,y,w,h); y+=h+15;
    if (frame.compare) {
      const half=Math.floor((w-4)/2);
      K.button('sp.pixel.before',x,y-4,half,18,{cmd:'spl.picture',args:{bypass:true},label:'SOURCE',icon:null,on:!!d.bypass,tip:'See the channel without a pixel effect'});
      K.button('sp.pixel.after',x+half+4,y-4,half,18,{cmd:'spl.picture',args:{bypass:false},label:'EFFECT',icon:null,on:!d.bypass,tip:'See the effect from this script'});
      y+=30;
    }
    const ink=frame.cost>frame.budget?'rec':'select';
    K.label('sp.pixel.cost',x,y,w,(frame.testCard?'TEST BARS  ':'SOLO  ')+frame.cost+' / '+frame.budget+' CYCLES','ink','small');
    G.fill(x,y+9,w,4,'g9'); G.fill(x,y+9,Math.min(w,Math.round(w*frame.cost/frame.budget)),4,ink);
    y+=24;
    if (d.title!=null) {
      V.titleField('sp.title',d,x,y,w,20);
      y+=24;
    }
    // Scroll the controls independently so the live picture stays in sight.
    const rows=V.pixelSettings(d).flatMap(o=>o.heading ? [o.heading,o] : [o]);
    y=scrollControls('sp.pixel',d,{x,y,w,h:r.y+r.h-y-22},rows,(o,y,width)=>{
      if (typeof o==='string') K.elide('dz.t1026', x, y+10, width, o, 'g4', 'small');
      else if (o.opts) K.pick('sp.pixel.'+o.j,x,y,width,18,{cmd:'spl.picture',args:{j:o.j},
        opts:o.opts,get:o.get,set:o.set,label:o.label,lw:64,tip:o.tip,
        short:i=>G.fit(o.opts?.[i] || '',width-86,'small')});
      else if (o.control) V.draftControl('sp.pixel.'+o.j,{x,y,w:width,h:20},o.control,o.j,o.get(),plan.knobs[o.j]);
      else K.slider('sp.pixel.'+o.j,x,y,width,18,{...o,cmd:'spl.picture',args:{j:o.j},label:G.fit(o.label,85,'ui'),lw:o.fmt?74:88,vw:o.fmt?72:30,step:1});
    });
  }
  const links=scene?.links.length || 0;
  const text=d?.error || U.spl.err || (links>1?'Choose All to update every linked clip. Save Copy leaves the sequence alone.':'') || (edit?.copy?'Another channel uses this design. Copy keeps its version unchanged.':'') || window.S88Spl.metadata(U.spl.src).about || plan.program.about || '';
  for (const line of G.wrap(text,w,'ui')) {
    if (y+24>=r.y+r.h) break;
    K.elide('dz.t1038', x, y+8, w, line, d?.error||U.spl.err?'rec':'ink', 'ui'); y+=15;
  }
  const action=edit ? edit.copy?'COPY':'UPDATE' : 'RUN';
  const target=!edit && plan.program.kind==='GEN' ? ' REPLACES '+A.vid.pictureLabel(M.song,A.vid.chan(M.song,plan.ch)) : '  >  LAYER '+((edit?.ch??plan.ch)+1);
  const scope=links ? (clip?'L'+(clip.ch+1)+' BAR '+(clip.bar+1):'UPDATE')+'  ·  '+links+(links===1?' LINKED CLIP':' LINKED CLIPS') : 'UPDATE SAVED SCENE';
  K.elide('sp.pixel.run',x,r.y+r.h-11,w,scene?scope:plan.title!=null?'SAVE ADDS A TITLE TO SCENES':plan.backdrop?'RUN SAVES A NEW SCENE':action+target,'g4','small');
}
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {SplField} field */
function scriptSide(x, y, w, h, field) {
  const { parsed, src, current } = field;
  const audition=A.scriptAudition(src);
  if (audition) return audition.src===src
    ? effectPanel(K.panel(x,y,w,h,'LIVE DRAFT',{icon:'speaker'}),audition,field)
    : heldEffect(audition,x,y,w,h);
  const view = current && A.scriptPanel(); if (view) return V.scriptPreview(view, x, y, w, h);
  if (A.transitionScript(parsed) && h >= 410) {
    const score = A.readTransition(src) || window.S88Spl.transition(parsed);
    const panel = K.panel(x,y,w,h,'TRANSITION',{icon:A.splIcon(src) || 'studyCode'});
    if (score) return transitionSide(score,panel,window.S88Spl.metadata(src));
    const text = 'Choose Draft to calculate the steps and hear them once. Run keeps the change in the song.';
    const lines = G.wrap(text,panel.w-8,'ui');
    lines.forEach((line,i) => K.elide('dz.t1059', panel.x+4, panel.y+10+i*14, panel.w-8, line, 'ink', 'ui'));
    listenButtons(panel.x+4,panel.y+12+lines.length*14,panel.w-8);
    return;
  }
  const effect=A.effectPlan(U.spl.src);
  if (effect) return effectPanel(K.panel(x,y,w,h,effect.face.title||effect.name,{icon:A.splIcon(U.spl.src)||'pMix'}),current?A.effectDraft():null,field);
  // (an effect whose code does not read: the last that did, its picture kept)
  if (goodPicture && /^\s*effect\s+\S/m.test(U.spl.src)) return effectPanel(K.panel(x,y,w,h,goodPicture.read.face.title||goodPicture.read.name,{icon:'pMix'}),null,field);
  if (A.voiceScript(U.spl.src)) return voicePanel(K.panel(x,y,w,h,'VOICE',{icon:A.splIcon(U.spl.src)||'pSound'}),current?A.voiceDraft():null);
  const pixel=A.pixelPlan(U.spl.src);
  if (!current && (pixel || A.pictureScript(U.spl.src))) {
    const r = K.panel(x,y,w,h,'PICTURE',{icon:'pVid'});
    K.button('sp.picture',r.x+3,r.y+4,r.w-6,24,{cmd:'spl.picture',label:'PREVIEW',icon:'play',primary:true});
    return;
  }
  if (pixel) return pixelPanel(pixel,K.panel(x,y,w,h,pixel.title!=null?'TITLE':pixel.backdrop || (pixel.program.kind==='GEN'?'PICTURE':(pixel.program.kind==='WIPE'?'WIPE':'PIXEL FX')+' · LAYER '+(pixel.ch+1)),{icon:A.splIcon(U.spl.src)||'pVid'}));
  if (A.pictureScript(U.spl.src) && h>=300) {
    const d=A.pictureDraft(), MA=A.motion, info=window.S88Spl.metadata(U.spl.src);
    const r=K.panel(x,y,w,h,'PICTURE',{icon:A.splIcon(U.spl.src)||'pVid'});
    const left=r.x+3, width=r.w-6, height=Math.floor(width*5/8);
    let top=r.y+4;
    const label = d && !d.error ? d.playing ? 'PAUSE' : 'PLAY' : 'PREVIEW';
    K.button('sp.picture',left,top,width,24,{cmd:'spl.picture',label,icon:d?.playing?'stop':'play',primary:true});
    top+=32;
    if (d && !d.error) {
      const frame=V.pictureFrame(d,left,top,width,height), budget=MA.budget(d.song);
      const len=MA.core.len(MA.scene(d.song,d.k));
      top+=height+6;
      K.slider('sp.picture.time',left,top,width,18,{cmd:'spl.picture',label:'STEP',tip:'Pause at this sixteenth of the scene',lw:40,vw:28,
        min:0,max:len,step:1,get:()=>Math.floor(d.at),set:at=>C.exec('spl.picture',{at})});
      top+=26;
      top=V.pictureControls(d,left,top,width);
      top+=8;
      K.label('sp.picture.cost',left,top,width,'VSE-88  '+frame.cost+' / '+budget,frame.cost>budget?'rec':'ink','small');
      top+=18;
      G.fill(left,top,width,4,'g9');
      G.fill(left,top,Math.min(width,Math.round(width*frame.cost/budget)),4,frame.cost>budget?'rec':'select');
      top+=20;
    }
    const note=d?.error || U.spl.err || (d?.revision?.changed ? 'This scene has other edits. Copy previews the script in an empty scene. Run keeps both.' : '') || info.about || 'Watch the scene at song tempo. Drag Step to inspect a pose.';
    const lines=G.wrap(note,width,'ui');
    lines.slice(0,Math.floor((r.y+r.h-top)/14)).forEach((line,i)=>K.elide('dz.t1098', left, top+i*14+7, width, line, d?.error?'rec':'ink', 'ui'));
    return;
  }
  const name = U.spl.name || '';
  const lesson = A.studies.find(([key]) => name === 'lessons/' + key);
  const cue = window.S88Spl.metadata(U.spl.src).about || A.splPicks.find(p => p.path === name)?.cue || lesson?.[2];
  if (cue && !U.spl.ran && !U.spl.err && !U.spl.out.length) {
    const box = K.panel(x, y, w, h, 'LISTEN', { icon: 'studyNotes' });
    const lines = G.wrap(cue, box.w - 8, 'ui');
    lines.slice(0, Math.floor(box.h / 14)).forEach((line, i) => K.elide('dz.t1107', box.x + 4, box.y + 8 + i * 14, box.w-8, line, 'ink', 'ui'));
    const by = box.y + lines.length * 14 + 12;
    if (lesson && by + 22 <= box.y + box.h) {
      K.button('sp.study', box.x + 4, by, box.w - 8, 18, { label: 'STEP BY STEP', icon: 'studyNotes',
        cmd: 'console.line', args: { value: 'lesson ' + lesson[0] }, click: () => V.startStudy(lesson[0]),
        tip: 'Play the original study in Notes. Your script stays here.' });
    }
    return;
  }
  const r = K.panel(x, y, w, h, 'OUTPUT', { icon: 'mMEMORY' });
  if (U.spl.err) {
    const title=U.spl.line?'STOPPED AT LINE '+U.spl.line:'STOPPED';
    K.label('sp.stop',r.x+3,r.y+8,r.w-6,title,'recDk','ui');
    const lines=G.wrap(U.spl.err,r.w-6,'ui').slice(0,Math.max(0,Math.floor((r.h-56)/14)));
    lines.forEach((line,i)=>K.elide('dz.t1121', r.x+3, r.y+27+i*14, r.w-6, line, 'ink', 'ui'));
    const top=r.y+40+lines.length*14;
    r.h-=top-r.y; r.y=top;
  }
  const lines = U.spl.out;
  const rows = Math.max(0,Math.floor((r.h - 16) / 11)), shown = rows?lines.slice(-rows):[];
  shown.forEach((s, i) => K.elide('dz.t1127', r.x, r.y + 6 + i * 11, r.w, s, 'ink', 'small'));
  if (U.spl.ran) K.elide('dz.t1128', r.x, r.y + r.h - 6, r.w, U.spl.ran + (U.spl.ran===1?' COMMAND':' COMMANDS'), 'g5', 'small');
}
/** @param {CycleReview} review @param {number} x @param {number} y @param {number} w @param {number} h */
function compareCycles(review,x,y,w,h) {
  const r = K.panel(x,y,w,h,'SUB ' + (review.k + 1) + ' COMPARE', { icon: 'sub' });
  const { saved, proposed, use, different, token } = review;
  const chosen = use.some(Boolean), changed = different.some(Boolean);
  K.elide('dz.t1135', r.x, r.y + 6, r.w, changed ? 'Click to switch' : 'All match', 'ink', 'small');
  const listH = Math.floor((r.h - 117) / 19) * 19 + 1;
  K.list('sp.variants',r.x,r.y + 19,r.w,listH,{ n: use.length, rowH: 19, sel: -1, cmd: 'spl.compare',
    tip: i => different[i] ? 'Choose the saved or scripted version of ' + String.fromCharCode(65 + i) : 'The notes and repeat count match',
    click: i => { if (different[i]) C.exec('spl.compare',{ action: 'toggle', i }); },
    draw: (i,rx,ry,rw,rh,hv) => {
      const v = (use[i] ? proposed : saved).vars[i], ink = 'ink';
      if (use[i]) G.fill(rx,ry,rw,rh,'amber');
      if (hv) G.frame(rx,ry,rw,rh,'ink');
      K.elide('dz.t1144', rx + 5, ry + 9, 12, String.fromCharCode(65+i), ink, 'ui');
      K.elide('dz.t1145', rx + 17, ry + 9, rw-20, !different[i] ? 'SAME' : !v ? (use[i] ? 'REMOVE' : 'OMIT') : use[i] ? 'SPL' : 'SAVED', ink, 'small');
      if (v) G.rtext(rx + rw - 4,ry + 9,(i ? v.notes.length + 'n ' : '') + 'x' + v.rep,ink,'small');
    } });
  const by = r.y + 25 + listH, half = Math.floor((r.w - 4) / 2);
  K.button('sp.all',r.x,by,r.w,18,{cmd:'spl.compare',args:{action:'all'},label:chosen ? 'RESET CHOICES' : 'USE ALL SPL',disabled:!changed,icon:null});
  K.button('sp.saved',r.x,by + 23,half,18,{cmd:'spl.compare',args:{action:'saved'},label:'SAVED',icon:null,tip:'Hear the saved cycle'});
  K.button('sp.mix',r.x + half + 4,by + 23,half,18,{cmd:'spl.compare',args:{action:'mix'},label:'CHOICE',icon:null,tip:'Hear your choices together'});
  K.button('sp.stop',r.x,by + 46,r.w,18,{cmd:'spl.compare',args:{action:'stop'},label:'STOP',icon:'stop'});
  K.button('sp.update',r.x,by + 69,r.w,18,{cmd:'spl.update',args:{token},label:'UPDATE SUB',primary:true});
}
// Keep neighbouring choices visible while inspecting a command. The
// lists own their scrolling, and only Insert or a double click writes SPL.
let compactBrowser=false;
/** @param {ScriptTopic[]} groups @param {number} start @param {number} x @param {number} y @param {number} h */
function commandBrowser(groups,start,x,y,h) {
  const left=x, bottom=y+h, available=G.W-left-14, fullRows=Math.floor((h-94)/18);
  let w=available, rows=fullRows;
  function layout() {
    rows=compactBrowser?Math.min(5,fullRows):fullRows;
    w=compactBrowser?Math.min(680,available):available;
    h=94+rows*18;
    x=left+available-w; y=bottom-h;
    pos.forEach((row,col)=>{scroll[col].v=clamp(scroll[col].v,Math.max(0,row-rows+1),row);});
    if (K.menu) K.menu.box={x,y,w,h};
  }
  const pos=[start,0,0], scroll=[{v:0},{v:0},{v:0},{v:0}];
  const include=/** @type {Set<string>} */ (new Set());
  let active=1, prefix='', stamp=0;
  const topic=()=>groups[pos[0]];
  const sections=()=>[...topic().sections.keys()];
  const ids=()=>topic().sections.get(sections()[pos[1]])||[];
  const names=()=>[groups.map(t=>t.label),sections(),ids()];
  const current=()=>ids()[pos[2]];
  const pick=(/** @type {number} */ col,/** @type {number} */ row)=>{
    if (col===3) {
      const [name,type]=A.splArgs(current())[row];
      if (type.endsWith('?')) { if (include.has(name)) include.delete(name); else include.add(name); }
      return;
    }
    if (col!==2 || pos[col]!==row) include.clear();
    active=col;
    pos[col]=row;
    scroll[col].v=clamp(scroll[col].v,Math.max(0,row-rows+1),row);
    for (let j=col+1;j<4;j++) { if(j<3) pos[j]=0; scroll[j].v=0; }
  };
  pick(0,start); active=1;
  const insert=()=>{const id=current();K.menu=null;C.exec('spl.insert',{id,include:[...include]});};
  const key=(/** @type {string} */ k)=>{
    const options=names()[active], at=pos[active];
    if (k==='Enter') {
      if (active===2) insert(); else active++;
    } else if (k==='ArrowLeft'||k==='ArrowRight'||k==='Tab') active=(active+(k==='ArrowLeft'?2:1))%3;
    else if (k==='Home'||k==='End') pick(active,k==='Home'?0:options.length-1);
    else if (/^(Arrow|Page)(Up|Down)$/.test(k)) {
      const step=k.startsWith('Page')?rows:1;
      pick(active,clamp(at+(k.endsWith('Up')?-step:step),0,options.length-1));
    } else if (/^[\w.]$/.test(k)) {
      const now=K.now();
      prefix=(now-stamp<800?prefix:'')+k.toLowerCase(); stamp=now;
      const found=options.findIndex(s=>s.toLowerCase().startsWith(prefix) ||
        (active===2 && s.slice(s.lastIndexOf('.')+1).toLowerCase().startsWith(prefix)));
      if (found>=0) pick(active,found);
      return true;
    } else return false;
    prefix='';return true;
  };
  const draw=()=>{
    const height=rows*18+1;
    const id=current(), args=A.splArgs(id), template=A.splTemplate(id,[...include]);
    K.region(x,y,w,h,{id:'menu.bg'});
    const r=K.panel(x,y,w,h,'SPL   /   COMMAND BROWSER',{icon:'studyCode',right:80});
    K.button('sp.browse.size',x+w-74,y+1,23,18,{cmd:'spl.openMenu',label:'',icon:compactBrowser?'full':'down',
      tip:compactBrowser?'Expand the command browser':'Shrink the command browser',
      click:()=>{compactBrowser=!compactBrowser;layout();}});
    K.button('sp.browse.all',x+w-49,y+1,23,18,{cmd:'spl.openMenu',label:'',
      tip:'All '+topic().label+' commands in columns',icon:'allColumns',click:()=>commandMenu(topic(),x+10,y,'')});
    K.button('sp.browse.close',x+w-24,y+1,23,18,{cmd:'menu.choose',label:'',icon:'windowClose',
      tip:'Close without inserting',click:()=>{K.menu=null;}});
    const cols=K.cols(r.x,r.w,compactBrowser?[115,128,212,'1fr']:[127,148,249,'1fr'],6);
    const fields=names().concat([args.map(a=>a[0])]);
    const headers=['TOPIC','SECTION','COMMAND','ARGUMENTS'];
    fields.forEach((list,col)=>{
      const [left,width]=cols[col], top=r.y+19;
      G.fill(left,r.y,width,17,col===active?'select':'g5');
      K.elide('dz.t1229', left+5, r.y+8, width-44, headers[col], 'white', 'small');
      K.label('sp.browse.total'+col,left+width-34,r.y+8,28,String(list.length),'white','small','right');
      K.list('sp.browse.'+col,left,top,width,height,{n:list.length,rowH:18,scroll:scroll[col],
        sel:col<3?pos[col]:-1,cmd:'spl.openMenu',
        tip:i=>col===2 ? A.consoleSig(list[i]) : col===3 ? (args[i][1].endsWith('?')?'Toggle optional argument ':'Required argument ')+list[i] : list[i],
        click:i=>pick(col,i),
        dbl:col===2?i=>{pick(col,i);insert();}:undefined,
        draw:(i,rx,ry,rw,rh,hv,sel)=>{
          const mid=ry+rh/2, ink=sel?'white':'ink', label=list[i];
          const icon=col===0?groups[i].icon:col===2?C.get(label)?.icon:null;
          if (typeof icon==='string' && G.iconSizes(icon).includes(12)) G.icon(icon,rx+4,mid-6,ink);
          if (col===3) {
            const optional=args[i][1].endsWith('?');
            if (optional) G.frame(rx+5,mid-5,10,10,'g5');
            if (!optional || include.has(label)) G.fill(rx+7,mid-3,6,6,optional?'select':'ink');
          }
          const pad=col===1?5:21;
          const hint=col===1?String(topic().sections.get(label)?.length):col===3?args[i][1]:'';
          const right=hint?G.tw(hint,'small')+12:4;
          K.elide('sp.browse.name'+col+'.'+i,rx+pad,mid,rw-pad-right,col<2?label.toUpperCase():label,ink,'ui');
          if (hint) K.elide('dz.t1249', rx+rw-right+6, mid, right-6, hint, sel?'white':'g5', 'small');
        }});
      if (col===3 && !list.length) K.elide('dz.t1251', left+6, top+10, width-12, 'No arguments', 'g5', 'ui');
    });
    const by=r.y+height+27, tip=C.get(id)?.tip;
    K.elide('sp.browse.template',r.x+2,by+7,r.w-118,template,'ink','ui');
    K.elide('sp.browse.tip',r.x+2,by+23,r.w-118,typeof tip==='string'?tip:'Click an empty box to include an optional argument.','g4','small');
    K.button('sp.browse.insert',r.x+r.w-104,by+1,104,24,{cmd:'spl.insert',args:{id,include:[...include]},label:'INSERT',primary:true,click:insert});
  };
  K.openMenu('sp.browser',x,y,w,[],-1,()=>{},null,'spl.openMenu');
  if (K.menu) { layout(); K.menu.browser={draw,key}; }
}

/** @param {ScriptTopic} topic @param {number} x @param {number} y @param {string=} section */
function commandMenu(topic,x,y,section) {
  const items=/** @type {MenuItem[]} */ ([]);
  const branch=topic.sections.size>1 && topic.count>(G.mode==='lores'?8:44);
  const previous=K.menu?.browser ? K.menu : null;
  const title=topic.label.toUpperCase();
  if (branch && section==null) {
    for (const [part,ids] of topic.sections) items.push({
      label:part.toUpperCase(),icon:'folder',hint:String(ids.length),act:()=>commandMenu(topic,x,y,part)
    });
  } else {
    if (previous) items.push({label:'COMMAND BROWSER',icon:'studyBack',act:()=>{K.menu=previous;}});
    else if (branch) items.push({label:title+' SECTIONS',icon:'studyBack',act:()=>commandMenu(topic,x,y)});
    for (const [part,ids] of topic.sections) {
      if (section && part!==section) continue;
      items.push({sep:true,label:part.toUpperCase()});
      for (const id of ids) {
        const spec=C.get(id), icon=typeof spec?.icon==='string' ? spec.icon : '';
        const signature=Object.keys(spec?.args||{}).join(', ');
        items.push({cmd:'spl.insert',args:{id},label:id,icon:icon && G.iconSizes(icon).includes(12) && G.iconSizes(icon).includes(24) ? icon : null,
          tip:'Insert '+id+(signature?' ('+signature+')':'')});
      }
    }
  }
  K.openMenu('sp.commands',x,y,branch && section==null?170:208,items,-1,i=>{
    const item=items[i];
    if (item.act) item.act(); else if (item.cmd) C.exec(item.cmd,item.args);
  },null,'spl.openMenu');
  if (K.menu) {
    K.menu.title='COMMANDS / '+title;
    if (branch && section==null) K.menu.action={icon:'allColumns',tip:'All '+topic.label+' commands',act:()=>commandMenu(topic,x,y,'')};
  }
}
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function scriptList(x, y, w, h) {
  const review = A.scriptPanel()?.review; if (review) return compareCycles(review,x,y,w,h);
  const q=K.panel(x,y,w,h,'COMMANDS',{icon:'plus'}), groups=A.splTopics();
  const rowH=Math.max(16,Math.min(20,Math.floor((q.h-1)/groups.length)));
  K.list('sp.cmds',q.x,q.y,q.w,q.h,{n:groups.length,rowH,sel:-1,cmd:'spl.openMenu',
    tip:i=>groups[i].label+' · '+groups[i].count+' commands',
    click:i=>commandBrowser(groups,i,x,y,h),
    draw:(i,rx,ry,rw,rh,hv)=>{
      const t=groups[i], mid=ry+rh/2;
      G.icon(t.icon,rx+4,mid-6,'ink');
      K.elide('sp.topic.'+i,rx+21,mid,rw-34,t.label.toUpperCase(),'ink','ui');
      K.elide('dz.t1307', rx+rw-11, mid, 10, '>', hv?'select':'g5', 'small');
    }});
}

// your blocks first in ADD A NODE (a sound design's), then SAVE AS A BLOCK (roadmap 4)
/** @returns {MenuItem[]} */
/** the rack's ADD MODULE menu: the modules ui/spl/libraries/modular offers, grouped by library (os/app/modular.js) */
function moduleItems() {
  /** @type {MenuItem[]} */ const out = []; let lib = '';
  for (const m of A.modularModules()) {
    if (m.lib !== lib) { if (lib) out.push({ sep: true }); lib = m.lib; }
    out.push({ cmd: 'design.module', args: { lib: m.lib, fn: m.fn }, label: m.title, hint: m.lib.toUpperCase(), tip: m.about });
  }
  return out;
}
function blockItems() {
  if (KIT() !== window.S88Micro) return [];
  const bs = A.designBlocks(), at = () => ({ x: pan.x + 120 + Math.floor(Math.random() * 12) * 8, y: pan.y + 40 + Math.floor(Math.random() * 16) * 8 });
  return /** @type {MenuItem[]} */ (bs.map(b => ({ cmd: 'design.block.add', args: Object.assign({ name: b.name }, at()), label: b.name, hint: 'YOURS' })))
    .concat([{ cmd: 'design.block.save' }, { sep: true }]);
}
// ======================================================================= the start
// No design yet: something to open and hear at once, rather than an empty board. EMPTY and the machine's own for the
// tool, as tiles; each the command its menu runs (design.new, design.open), so the page needs nothing of its own.
/** @param {{x: number, y: number, w: number, h: number}} r */
function start(r) {
  const { x, y, w, h } = r;
  G.fill(x, y, w, h, 'g2');
  const sound = !pic() && !mang();
  K.elide('dz.start.a', x + 12, y + 12, w - 24, sound ? 'START FROM ONE OF THE MACHINE\'S OWN. TURN ITS KNOBS AND LISTEN.' : 'START FROM ONE OF THE MACHINE\'S OWN, THEN CHANGE IT.', 'g6', 'small');
  K.elide('dz.start.b', x + 12, y + 24, w - 24, 'USE PUTS IT ON THE TRACK. SPL SHOWS IT AS A SCRIPT.', 'g5', 'small');
  const opts = A.designOpenOpts(), cols = Math.max(1, Math.floor((w - 16) / 150)), tw = Math.floor((w - 16 - (cols - 1) * 6) / cols), th = 24;
  const rows = Math.max(1, Math.floor((h - 44) / (th + 6))), n = Math.min(opts.length + 1, cols * rows);
  for (let i = 0; i < n; i++) {
    const bx = x + 8 + (i % cols) * (tw + 6), by = y + 40 + Math.floor(i / cols) * (th + 6), o = i ? opts[i - 1] : null;
    K.button('dz.start' + i, bx, by, tw, th, o ? { cmd: 'design.open', args: { value: i - 1 }, label: o.label, icon: null, tip: ((/** @type {string} */ t) => t.length > 80 && t.indexOf('. ') > 0 ? t.slice(0, t.indexOf('. ') + 1) : t)(String(o.tip || o.hint || 'Open ' + o.label)) }
      : { cmd: 'design.new', args: {}, label: 'EMPTY', icon: 'plus', tip: 'Start with nothing and add modules' });
  }
}
// ======================================================================= the patch
/** @param {MicroProg | null} p @param {number} x @param {number} y @param {number} w @param {number} h */
function patch(p, x, y, w, h) {
  const g = p && p.graph;
  const r = K.panel(x, y, w, h, p ? p.name + (p.error ? '  ·  ERROR' : mang() ? '' : '  ·  ' + A.designCost(p) + ' CYCLES') : 'START A DESIGN', { icon: p ? 'link' : 'plus', col: p && p.error ? 'rec' : 'g3', right: g ? 64 : 0 });
  if (!p) { start(r); return; }
  if (!g) { if (p && p.spl) asSpl(p, r.x, r.y, r.w, r.h); else if (p && p.ported) { K.elide('dz.ported', r.x + 6, r.y + 20, r.w - 12, 'HAND-WRITTEN MICROCODE', 'g5', 'ui'); listing(r, r.y + 40); } return; } // (written in SPL, spec 74: its block, to edit)
  K.more(MORE, x + w - 60, y + 2, 54, { tip: 'The names of its knobs, and the microcode it compiles to' });
  // the add-a-node menu, by group; the same patch two ways (roadmap 6, THE RACKS): the board, every node and cable;
  // the rack, its modules' faceplates
  const types = A.designNodeTypes(), sound = KIT() === MC, asRack = sound && U.design.view === 1, asText = U.design.view === 2, vw = sound ? 150 : 96;
  const row = K.flow(r.x, r.y), right = r.x + r.w;
  K.menuButton('dz.add', row.take(110), r.y, 110, 18, { cmd: 'design.addMenu', label: asRack ? 'ADD MODULE' : 'ADD', icon: 'plus', menuW: 200, items: () => KIT() === MC && U.design.view === 1 ? moduleItems() : blockItems().concat(types.map(t => ({ cmd: 'design.add', args: { type: t, x: pan.x + 120 + Math.floor(Math.random() * 12) * 8, y: pan.y + 40 + Math.floor(Math.random() * 16) * 8 }, label: t, hint: KIT().NODES[t].group, tip: KIT().NODES[t].about }))) });
  if (U.design.sel) K.button('dz.rm', row.take(22), r.y, 22, 18, { cmd: 'design.removeNode', args: { id: U.design.sel }, label: '' });
  if (sound) K.button('dz.view1', right - 146, r.y, 50, 18, { cmd: 'design.view', args: { value: 1 }, label: 'RACK', icon: null, on: asRack });
  K.button('dz.view0', right - 92, r.y, 50, 18, { cmd: 'design.view', args: { value: 0 }, label: 'BOARD', icon: null, on: !asRack && !asText });
  K.button('dz.view2', right - 38, r.y, 38, 18, { cmd: 'design.view', args: { value: 2 }, label: 'SPL', icon: null, on: asText });
  // HEAR: the design as it stands, with no track; HEAR AS I TURN plays it again after each knob or cable (A.designHeard)
  const hint = asRack ? G.tw('DRAG TO PATCH', 'small') + 6 : 0, space = r.w - 146 - vw; // (the hint first: HEAR narrows, then goes, before it)
  const hearable = sound && !asText && C.can('design.hear', {}) && space - hint >= 78, wide = space - hint >= 172, hw = !hearable ? 0 : wide ? 172 : 78, bw = wide ? 56 : 36;
  if (hearable) {
    K.button('dz.hear', right - vw - hw, r.y, bw, 18, { cmd: 'design.hear', label: 'HEAR', icon: wide ? 'speaker' : null, primary: true, font: 'small' });
    K.button('dz.hearOn', right - vw - hw + bw + 4, r.y, hw - bw - 8, 18, { cmd: 'design.hearOn', label: wide ? 'AS I TURN' : 'TURN', icon: null, on: !!U.design.hear, font: 'small' });
  }
  const room = right - vw - hw - row.x - 2; // (the hint between ADD and the switches, where it fits)
  if (U.design.wire && !asText && room >= 40) K.elide('dz.wiring', row.x + 2, r.y + 9, room, 'PICK AN INPUT', 'amber', 'small');
  else if (asRack && room >= G.tw('DRAG TO PATCH', 'small')) K.label('dz.howto', row.x + 2, r.y + 9, room, 'DRAG TO PATCH', 'g5', 'small');
  if (asText) { asSpl(p, r.x, r.y + 22, r.w, r.h - 22); return; }
  if (asRack) { rack(g, r.x, r.y + 22, r.w, r.h - 22); return; }
  // the board, and when the patch is bigger than it, a bar under it and beside it to pan
  const ext = g.nodes.reduce((e, n) => [Math.max(e[0], (n.x || 0) + NW + 16), Math.max(e[1], (n.y || 0) + nodeH(n) + 16)], [0, 0]);
  const SB = K.SB(), wantX = ext[0] > r.w, wantY = ext[1] > r.h - 22 - (wantX ? SB : 0);
  const px = r.x, py = r.y + 22, pw = r.w - (wantY ? SB : 0), ph = r.h - 22 - (wantX ? SB : 0);
  if (pan.prog !== U.design.prog) Object.assign(pan, { prog: U.design.prog, x: 0, y: 0 });
  pan.x = clamp(pan.x, 0, Math.max(0, ext[0] - pw)); pan.y = clamp(pan.y, 0, Math.max(0, ext[1] - ph));
  if (wantX) K.scrollbar('dz.sbx', px, py + ph, pw, SB, { axis: 'x', pos: pan.x, view: pw, total: ext[0], notch: 16, set: v => { pan.x = v; }, area: { x: px, y: py, w: pw, h: ph }, tip: 'Pan' });
  if (wantY) K.scrollbar('dz.sby', px + pw, py, SB, ph, { axis: 'y', pos: pan.y, view: ph, total: ext[1], notch: 16, set: v => { pan.y = v; }, area: { x: px, y: py, w: pw, h: ph }, tip: 'Pan' });
  G.fill(px, py, pw, ph, 'g2');
  for (let gx = px + 8; gx < px + pw; gx += 16) for (let gy = py + 8; gy < py + ph; gy += 16) G.fill(gx, gy, 1, 1, 'g4'); // (the board's holes)
  K.region(px, py, pw, ph, { id: 'dz.board', under: true, cmd: 'design.select', tip: 'Patch', click: () => { U.design.wire = null; C.exec('design.select', { id: '' }); } });
  G.clip(px, py, pw, ph);
  const ox = px + 4 - pan.x, oy = py + 4 - pan.y, byId = new Map(g.nodes.map(n => [n.id, n]));
  // the cables, under the boxes
  for (const wr of g.wires) {
    const a = byId.get(wr.from), b = byId.get(wr.to); if (!a || !b) continue;
    const oi = typeof wr.out === 'number' ? wr.out : KIT().NODES[a.type].outs.findIndex(q => q[0] === wr.out), ii = typeof wr.in === 'number' ? wr.in : KIT().NODES[b.type].ins.findIndex(q => q[0] === wr.in);
    if (oi < 0 || ii < 0) continue;
    const s = sock(a, oi, true, ox, oy), e = sock(b, ii, false, ox, oy), kind = KIT().NODES[a.type].outs[oi][1];
    cable(s.x, s.y, e.x, e.y, kindCol(kind));
  }
  // the boxes
  for (const n of g.nodes) node(n, ox, oy, px, py, pw, ph);
  G.unclip();
}
// ======================================================================= the design as SPL: typed, then APPLY
// The design written as the script that makes it (A.designText: a mangle's block of formulas, else its commands), in
// SPL's editor; APPLY makes the design from what is typed, in its place (A.designFromText), the failing line marked
/** @type {{ key: string, src: string }} */
const shownText = { key: '', src: '' };
/** @typedef {ReturnType<S88AppApi['designDraft']>} DraftFace */
/** @type {DraftFace | null} */ let draft = null;
/** @type {{prog:MicroProg, lines:number[], source:string[], active:number, jump:(line:number)=>void} | null} */ let trace = null;
/** @type {SplField|null} */ let effectField=null;
const follow = { line:0, scroll:{v:0}, /** @type {MicroProg | null} */ program:null };
/** @type {{src:string, code:string, lines:number[]}} */
const savedTrace = {src:'',code:'',lines:[]};


// A visual proof of the declarations, using the current values. It has no command bindings.
/** @param {MicroProg} p @param {DraftFace} face @param {number} x @param {number} y @param {number} w @param {number} h @param {EffectTarget | undefined} active */
function draftSide(p, face, x, y, w, h, active) {
  const rows = V.faceRows(face.controls, Object.keys(face.controls).map(Number));
  const groups = rows.filter(r => r.heading).length;
  let channel;
  if (voc()) {
    const current = K.panel(x, y, w, 100, 'CURRENT WAVE', { icon: 'pSound' });
    wave(p, current.x, current.y, current.w, current.h - 4);
    y += 110; h -= 110;
  } else if (p.pix) {
    const picture = picturePanel(p, x, y, w);
    if (picture.linked) channel = A.vid.knobs(M.song, picture.ch);
    y += picture.ph + 10; h -= picture.ph + 10;
  }
  const showNames = 20 * rows.length + 14 * groups <= h - 60;
  const height = 54 + (face.error || !rows.length ? 28 : rows.length * 20 + (showNames ? 14 * groups : 0));
  const panel = K.panel(x, y, w, height, G.fit('DRAFT   ' + (face.title || p.name), w - 54, 'ui'), { icon: 'pencil' });
  let top = panel.y;
  const op = voc() ? [U.op, 0, 1, 2, 3].find(k => A.liveDesignOf(k) === p) : undefined;
  const insert = active?.item;
  if (face.error || !rows.length) {
    K.elide('dz.draft.note', panel.x, top + 8, panel.w, face.error || 'No controls declared', 'g4', 'small');
    top += 28;
  } else for (const { k, heading } of rows) {
    const c = face.controls[k];
    if (heading && showNames) {
      K.label('dz.draft.group' + k, panel.x, top + 6, panel.w, heading, 'g4', 'small'); top += 14;
    }
    const max = p.pix ? 255 : voc() && !k ? 127 : 100;
    const value = op != null && !k ? A.patch()?.ops[op]?.pos ?? 0 : channel?.[k] ?? insert?.p?.[k] ?? p.defaults?.[k] ?? 0;
    const toggle = c.scale === 'switch', on = value >= max / 2;
    const text = toggle ? (on ? 'ON' : 'OFF') : V.faceValue(c, value, max);
    const bw = panel.w - 146;
    K.elide('dz.draft.label' + k, panel.x, top + 8, 86, c.label, 'ink', 'ui');
    G.fill(panel.x + 88, top + 3, bw, 10, 'g3');
    G.fill(panel.x + 88, top + 3, Math.round(bw * (toggle ? Number(on) : clamp(value / max, 0, 1))), 10, 'amber');
    K.label('dz.draft.value' + k, panel.x + panel.w - 56, top + 8, 56, G.fit(text, 54, 'ui'), 'ink', 'ui', 'right');
    top += 20;
  }
  K.label('dz.draft.status', panel.x, top + 10, panel.w, insert && A.effectTargets().list.length > 1 ? 'CHOOSE THIS INSERT OR ALL' : 'PREVIEW ONLY  ·  APPLY TO PLAY', 'g4', 'small');
  if (h - height >= 80) readPanel('dz.code', face.trace ? 'DRAFT MICROCODE  ' + face.trace.prog.cost + ' CYCLES' : 'CURRENT MICROCODE', 'mMEMORY', face.trace?.prog || p, x, y + height + 10, w, h - height - 10, 'ink');
}
// The way sound goes through an effect, drawn from its script (core/spl-path.js): a box a line, its knobs as dots, a
// dashed wire for what comes round again. While the script has a mistake, the last drawing stays, with no links.
/** @type {{ src: string, w: number, name: string, at: PathLayout | null }} */ const drawnPath = { src: '', w: 0, name: '', at: null };
const pathScroll = { v: 0, line: 0 };
/** @type {Record<string, Colour>} */ const PATH_COL = { end: 'g11', own: 'mPh', filter: 'mBh', delay: 'mGh', source: 'mOh', level: 'mYh', bands: 'mCh', shape: 'mRh', gain: 'paper', sum: 'paper' };
/** @param {MicroProg} p @param {SplField} field @param {number} x @param {number} y @param {number} w @param {number} h */
function pathPanel(p, field, x, y, w, h) {
  const r = K.panel(x, y, w, h, 'PATH', {}), SB = K.SB(), vw = r.w - SB - 2, D = drawnPath, read = A.effectPlan(field.src);
  if (D.name !== p.name) { D.at = null; D.name = p.name; pathScroll.v = 0; }
  if (read && (D.src !== field.src || D.w !== vw || !D.at)) { D.src = field.src; D.w = vw; D.at = window.S88Path.layout(window.S88Path.graph(read), vw); }
  const L = D.at; if (!L) return;
  const live = !!read, line = K.edit?.id === 'dz.text' ? field.src.slice(0, K.edit.caret).split('\n').length : 0;
  const source = field.src.split('\n'), total = L.h + 8;
  if (line && line !== pathScroll.line) { // (the line typed on, its box kept in sight)
    const b = L.boxes.find(q => q.line === line);
    if (b && (b.y < pathScroll.v || b.y + b.h > pathScroll.v + r.h)) pathScroll.v = b.y - r.h / 3;
  }
  pathScroll.line = line;
  pathScroll.v = clamp(pathScroll.v, 0, Math.max(0, total - r.h));
  if (total > r.h) K.scrollbar('dz.pathbar', r.x + r.w - SB, r.y, SB, r.h, { pos: pathScroll.v, view: r.h, total, notch: 24, set: v => { pathScroll.v = v; }, area: { x: r.x, y: r.y, w: vw, h: r.h }, tip: 'Scroll' });
  const hot = K.hover?.id.startsWith('dz.path.') ? Number(K.hover.id.slice(8)) : -2; // (-1: a wire on its way past a row)
  const oy = Math.round(r.y + 4 - pathScroll.v);
  G.fill(r.x, r.y, vw, r.h, 'paper2');
  G.clip(r.x, r.y, vw, r.h);
  for (const g of L.groups) {
    G.fill(r.x + g.x, oy + g.y, g.w, g.h, g.kind === 'fast' ? 'mYh' : 'g12'); G.frame(r.x + g.x, oy + g.y, g.w, g.h, 'g8');
  }
  for (const lit of [false, true]) for (const q of L.wires) {
    if ((q.from === hot || q.to === hot) !== lit) continue;
    const col = /** @type {Colour} */ (lit ? 'select' : q.back ? 'amberDk' : 'g6');
    q.points.forEach(([bx, by], i) => { if (!i) return;
      const [ax, ay] = q.points[i - 1], x0 = Math.min(ax, bx), y0 = Math.min(ay, by), n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) + 1, flat = ay === by;
      if (q.back) for (let k = 0; k < n; k += 5) { const m = Math.min(3, n - k); G.fill(r.x + x0 + (flat ? k : 0), oy + y0 + (flat ? 0 : k), flat ? m : 1, flat ? 1 : m, col); }
      else G.fill(r.x + x0, oy + y0, flat ? n : 1, flat ? 1 : n, col); });
  }
  for (const g of L.groups) if (oy + g.y + 11 > r.y && oy + g.y < r.y + r.h) { // (over the wires, so it reads)
    G.fill(r.x + g.x + 3, oy + g.y + 2, G.tw(g.label, 'small') + 3, 8, g.kind === 'fast' ? 'mYh' : 'g12');
    K.label('dz.pathgroup' + g.id, r.x + g.x + 4, oy + g.y + 6, g.w - 8, g.label, 'g4', 'small');
  }
  for (const b of L.boxes) {
    const bx = r.x + b.x, by = oy + b.y; if (by + b.h <= r.y || by >= r.y + r.h) continue;
    G.fill(bx, by, b.w, b.h, line && b.line === line ? 'amber' : PATH_COL[b.kind] || 'paper'); G.frame(bx, by, b.w, b.h, b.id === hot ? 'select' : 'g4');
    if (b.keeps) G.fill(bx + 1, by + 1, 2, b.h - 2, 'amberDk'); // (it keeps something from sample to sample)
    const dots = Math.min(b.knobs.length, Math.floor((b.w - 30) / 5)), room = b.w - 8 - (dots > 0 ? dots * 5 + 1 : 0);
    const both = b.name && b.op && G.tw(b.name + ' ' + b.op, 'small') <= room, short = b.op.length > 1 && b.kind !== 'sum' && b.kind !== 'gain' ? b.op : b.name || b.op;
    K.elide('dz.pathname' + b.id, bx + 5, by + b.h / 2, room, both ? b.name + ' ' + b.op : short, 'ink', 'small');
    for (let k = 0; k < dots; ++k) G.fill(bx + b.w - 5 - k * 5, by + b.h - 5, 3, 3, 'mO');
    const top = Math.max(by, r.y), bottom = Math.min(by + b.h, r.y + r.h);
    if (live && b.line && bottom - top >= 8) K.region(bx, top, b.w, bottom - top, { id: 'dz.path.' + b.id, cmd: 'view.scroll', keepEdit: true, click: () => field.goToLine(b.line),
      tip: 'SPL line ' + b.line + '   ' + (source[b.line - 1] || '').trim() + (b.knobs.length ? '   ·   ' + b.knobs.join(', ') : '') });
  }
  G.unclip();
}
/** @param {MicroProg | null} p @param {number} x @param {number} y @param {number} w @param {number} h */
function asSpl(p, x, y, w, h) {
  if (!p) return;
  const key = JSON.stringify([U.design.prog, p.tool, p.graph, p.name, p.about, p.defaults, p.spl]);
  if (shownText.key !== key) { shownText.key = key; shownText.src = A.designText(p); }
  const { field, face } = V.designField(p,shownText.src);
  draft = face;
  const cur = field.src, edited = cur !== shownText.src;
  if (p.spl && A.designTool() === 'MUSIC EFFECT') {
    effectField = field;
    let map = face?.trace;
    if (!edited) {
      if (savedTrace.src !== cur) {
        savedTrace.src = cur;
        savedTrace.code = '';
        try {
          const read = window.S88Effect.from(cur,true);
          savedTrace.code = JSON.stringify(read.prog.code);
          savedTrace.lines = read.sourceLines;
        } catch { /* A saved program may have incomplete source. */ }
      }
      if (savedTrace.code === JSON.stringify(p.code)) map = {prog:p,sourceLines:savedTrace.lines};
    }
    const active = K.edit?.id === 'dz.text' ? cur.slice(0,K.edit.caret).split('\n').length : 0;
    if (map) trace = {prog:map.prog,lines:map.sourceLines,source:cur.split('\n'),active,jump:field.goToLine};
  }
  const targets = p.spl && !p.graph && p.tool === 'MUSIC EFFECT' ? A.effectTargets() : null;
  const count = targets?.list.length || 0, shared = count > 1;
  let left = x;
  if (shared && targets?.active) {
    const full = (M.song.micro?.length || 0) >= 64;
    K.button('dz.only',left,y,96,18,{cmd:'design.text',args:{value:cur,only:true},label:'THIS INSERT',icon:null,
      disabled:!edited || full,tip:full ? 'Design bank full' : 'Save a separate program for '+targets.active.label});
    left += 100;
  }
  K.button('dz.apply', left, y, 70, 18, { cmd: 'design.text', args: { value: cur }, label: shared ? 'ALL '+count : 'APPLY', primary: true, icon: null, tip:shared ? 'Apply to every insert using this program (Ctrl or Cmd + Enter)' : 'Apply changes' });
  K.button('dz.revert', left + 74, y, 70, 18, { cmd: 'design.textRevert', label: 'REVERT', icon: null, disabled: !edited && U.design.text == null });
  K.button('dz.script', x + w - 90, y, 90, 18, { cmd: 'design.script', label: 'TO SCRIPT', icon: null });
  const drawn = !!p.spl && A.designTool() === 'MUSIC EFFECT' ? 50 : 0;
  if (drawn) K.button('dz.path', x + w - 140, y, 46, 18, { cmd: 'design.path', label: 'PATH', icon: null, on: !!U.design.path });
  if (edited && x+w-left>=296+drawn) K.label('dz.edited', left + 150, y + 9, x+w-left-246-drawn, 'EDITED', 'amber', 'small');
  const eh = h - 22 - 16;
  field.draw(x, y + 22, w, eh);
  if (field.message) K.elide('dz.t1503', x, y + 22 + eh + 8, w, '× ' + field.message, 'rec', 'small');
  else if (field.hint) K.elide('dz.hint',x,y+22+eh+8,w,field.hint,'ink','small');
  else if (face?.warning) K.elide('dz.warning',x,y+22+eh+8,w,face.warning,'amberDk','small');
}
// ======================================================================= the rack (roadmap 6): the patch as modules
// The graph read as A.rackOf reads it: a faceplate a module, its name, its knobs (a node's settings, as the module names
// them) and its jacks (inputs plain, outputs on a dark plate), the cables between modules drooping in front, each its
// own colour. A view only: a knob turned is design.param, a cable plugged design.wire, pulled design.unwire.
const RK0 = { cell: 44, top: 14, knob: 30, jack: 24, pad: 4, gap: 6, knobR: 8, jackR: 6, wire: 2, font: 'small' };
// a studio's rack, drawn bigger: chunky knobs and jacks a finger can find
const RKB = { cell: 58, top: 18, knob: 40, jack: 30, pad: 5, gap: 8, knobR: 12, jackR: 8, wire: 3, font: 'ui' };
// a faceplate's look, from its module's face ("east:osc"; ui/spl/libraries/modular/racks.spl's style and role) and the
// colourway the rack wears (49.12, A.rackLook: its SPL's data). Each module's role a stripe under its name, so a cable
// can be followed from a source to what it shapes; a rack of no style the plain grey of the first racks
const ROLE = /** @type {Record<string, Colour>} */ ({ osc: 'mO', filter: 'mB', env: 'mG', vca: 'mY', mix: 'mC', mod: 'mQ', noise: 'mP', util: 'g8' });
/** a colour's lightness, 0 to 1 @param {string} c */
const lightOf = c => { const h = String(G.col(c) || '').replace('#', ''); if (h.length < 6) return 0.5; const n = parseInt(h.slice(0, 6), 16); return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255; };
// the paint and metal of the panels' hardware, the same on every colourway (a colourway's own colours are its SPL's)
const HW = /** @type {Record<string, Colour>} */ (Object.fromEntries(('hole=#000000,skirt=#050505,deep=#0b0b0b,rim=#111111,black=#141414,plate=#141518,well=#151515,blue=#2c5ad0,slot=#3a3a3a,sleeve=#3c3e43,halo=#55585e,bush=#8a8c90,rail=#8d9096,ring=#b9bcc2,cap=#c9ccd2,red=#cf3326,pulse=#d42a20,bat=#dcdcdc,orange=#eea21b,shine=#eef0f3,ivory=#f4f2ea,white=#ffffff').split(',').map(x => x.split('='))));
/** @typedef {{ plate: Colour, head: Colour, headInk: Colour, stripe: Colour | null, ink: Colour, rail: Colour, knob: string, skirt: Colour, cap: Colour, pointer: Colour, jack: string, ring: Colour, outPlate: Colour, outInk: Colour, job: Record<string, Colour>, sig: Record<string, Colour>, light: boolean, style: string }} RackFace */
/** @param {string | undefined} face @param {MicroGraph} g @returns {RackFace} */
function faceOf(face, g) {
  const [style, role] = String(face || '').split(':'), head = ROLE[role] || 'g5';
  if (style === 'east' || style === 'west') {
    const L = A.rackLook(g, style), c = (/** @type {string} */ k, /** @type {string} */ d) => /** @type {Colour} */ (L[k] || d);
    const plate = c('plate', HW.plate);
    return { plate, head: /** @type {Colour} */ (L.head || plate), headInk: c('ink', HW.white), stripe: role ? head : null, ink: c('ink', HW.white), rail: c('rail', HW.rail), knob: L.knob || 'silver',
      skirt: c('skirt', HW.skirt), cap: c('cap', HW.cap), pointer: c('pointer', HW.white), jack: L.jack || 'ring', ring: c('ring', HW.ring), outPlate: c('out', 'g3'), outInk: c('outInk', c('ink', HW.white)),
      job: { pitch: c('pitch', HW.blue), timbre: c('timbre', HW.red), time: c('time', HW.orange), level: c('level', HW.ivory) },
      sig: { cv: c('cv', HW.blue), pulse: c('pulse', HW.pulse), audio: c('audio', HW.black) }, light: lightOf(plate) > 0.45, style };
  }
  return { plate: 'face', head: role ? head : 'g5', headInk: role ? 'black' : 'white', stripe: null, ink: 'ink', rail: 'g4', knob: 'plain', skirt: 'g4', cap: 'g6', pointer: 'white', jack: 'plain', ring: 'g13', outPlate: 'g3', outInk: 'white',
    job: {}, sig: {}, light: true, style: '' };
}
// what a knob does, for its cap on a panel that colours them (the West 200's: blue pitch and frequency, red timbre and
// modulation depth, orange time, white level), and how it is made: a knob, a rotary switch (the chicken-head pointer
// of the cabinet's RANGE and MODE), a three-way toggle (the West 200's MODE), a slider (its sequencers' stages)
const JOB_PITCH = /^(FREQ|FREQUENCY|PITCH|TUNE|TRANSPOSE|RANGE|CUTOFF|SHIFT|MOD FREQ|FREQ [AB]|\d+)( |$)/;
const JOB_TIMBRE = /^(TIMBRE|SYMMETRY|ORDER|FM|AM|WIDTH|SHAPE|REGEN|RES|DRIVE|DEPTH|Q|SPREAD|CV|ENV|MOD|FOLD|QUAD|CHIRP|SCALE)( |$)/;
const JOB_TIME = /^(T\d|ATTACK|DECAY|RELEASE|RATE|PERIOD|FALL|RISE|DELAY|LENGTH|TIME|SLEW|CLOCK|HOLD|GLIDE|DRIFT)( |$)/;
/** @param {string} name */
const knobJob = name => JOB_PITCH.test(name) ? 'pitch' : JOB_TIMBRE.test(name) ? 'timbre' : JOB_TIME.test(name) ? 'time' : 'level';
/** @param {string} name @param {string} style */
const knobForm = (name, style) => style === 'east' ? (/^(RANGE|MODE|RESPONSE|PLAY \d+)$/.test(name) ? 'switch' : 'knob')
  : style === 'west' ? (/^(MODE|QUAD)( \d+)?$/.test(name) ? 'toggle' : /^[A-C]\d+$/.test(name) || /^LEVEL \d+$/.test(name) ? 'slider' : 'knob') : 'knob';
/** what a jack carries, for its colour on a panel that colours them: a pulse, a control voltage, or audio @param {RackJackT} j */
const jackSig = j => /PULSE|STAGE|PEAK|GATE|TRIG|CLOCK|RESET|SYNC|STRIKE/.test(j.name) ? 'pulse'
  : j.kind === 'c' || /CV|PITCH|PRESSURE|ROW|OFFSET|SAMPLE|TIMBRE|FREQ|ENV|FLUCT|STORED|QUANT|HELD|RATE|FUNC|DRIFT|WIDTH|SHIFT/.test(j.name) ? 'cv' : 'audio';
/** one knob, as the look makes it, turned to T (0 to 1) at (CX, CY), R its radius: a silver cap on a black skirt with a
 * white line (the cabinet's), a chicken-head pointer (its switches), a coloured cap (the West 200's), a toggle, a slider
 * (in the knob's cell, KY its top), or the plain grey knob of the first racks
 * @param {RackFace} F @param {string} name @param {number} cx @param {number} cy @param {number} r @param {number} t @param {number} ky @param {number} z */
function rkKnob(F, name, cx, cy, r, t, ky, z) {
  const a = (-135 + 270 * t) * Math.PI / 180, sx = Math.sin(a), sy = -Math.cos(a), lw = z < 0.7 ? 1 : 2, form = knobForm(name, F.style);
  if (F.knob === 'plain') { G.disc(cx, cy, r + 1, 'black'); G.disc(cx, cy, r, 'g4'); G.disc(cx, cy, r * 0.6, 'g6'); G.line(cx + sx * 2, cy + sy * 2, cx + sx * r, cy + sy * r, 'white', lw); return; }
  const cap = /** @type {Colour} */ (F.knob === 'caps' ? F.job[knobJob(name)] || F.cap : F.cap), capInk = /** @type {Colour} */ (lightOf(cap) > 0.55 ? HW.rim : HW.white);
  if (form === 'slider') { // (a slot, its cap riding it: up is more)
    const top = ky + 2, bot = ky + 2 * r + 2, py = bot - t * (bot - top), cw = Math.max(5, r * 1.5), chh = Math.max(3, r * 0.55);
    G.fill(cx - 1, top, 2, bot - top, F.light ? HW.slot : HW.hole); for (let q = 0; q <= 4; ++q) G.fill(cx + cw / 2 + 1, top + q * (bot - top) / 4, 2, 1, F.ink);
    G.fill(cx - cw / 2 - 1, py - chh / 2 - 1, cw + 2, chh + 2, HW.rim); G.fill(cx - cw / 2, py - chh / 2, cw, chh, cap); G.fill(cx - cw / 2, py - 0.5, cw, 1, capInk); return; }
  if (form === 'toggle') { // (a bat switch, three ways: up, middle, down)
    const k = Math.round(t * 2), dy = (k - 1) * r * 0.7; G.disc(cx, cy, r * 0.62, HW.rim); G.disc(cx, cy, r * 0.5, F.ring);
    G.line(cx, cy, cx, cy - dy, HW.rim, Math.max(2, r * 0.42)); G.disc(cx, cy - dy, Math.max(1.5, r * 0.26), k === 1 ? HW.ivory : HW.bat);
    for (const q of [-1, 0, 1]) G.fill(cx + r * 0.75, cy + q * r * 0.7, 2, 1, F.ink); return; }
  if (form === 'switch') { // (the chicken-head: a black pointer over a dot a position)
    for (let q = 0; q <= 6; ++q) { const u = (-135 + 45 * q) * Math.PI / 180; G.disc(cx + Math.sin(u) * (r + 1), cy - Math.cos(u) * (r + 1), Math.max(0.8, r * 0.09), F.ink); }
    G.disc(cx, cy, r * 0.55, HW.hole); G.line(cx - sx * r * 0.55, cy - sy * r * 0.55, cx + sx * r * 0.95, cy + sy * r * 0.95, HW.deep, Math.max(2, r * 0.5));
    G.disc(cx - sx * r * 0.45, cy - sy * r * 0.45, Math.max(1.5, r * 0.3), HW.deep); G.line(cx, cy, cx + sx * r * 0.9, cy + sy * r * 0.9, HW.white, 1); return; }
  // a knob: its skirt (a ring of light round it so it shows on a dark plate), its cap, the line on the skirt
  G.disc(cx, cy, r + 1, F.light ? HW.hole : HW.halo); G.disc(cx, cy, r, F.skirt);
  if (F.knob === 'silver') { G.line(cx + sx * r * 0.6, cy + sy * r * 0.6, cx + sx * r, cy + sy * r, F.pointer, lw); G.disc(cx, cy, r * 0.58, cap); G.disc(cx - r * 0.16, cy - r * 0.18, r * 0.2, HW.shine); return; }
  G.disc(cx, cy, r * 0.74, cap); G.line(cx + sx * r * 0.2, cy + sy * r * 0.2, cx + sx * r * 0.72, cy + sy * r * 0.72, capInk, lw);
}
/** one jack's hole, as the look makes it: a quarter-inch silver ring (the cabinet's), a banana coloured by what it carries
 * or a small black audio jack (the West 200's), or the plain grey of the first racks; COL the colour of a cable in it
 * @param {RackFace} F @param {RackJackT} j @param {number} hx @param {number} hy @param {number} jr @param {boolean} lit @param {Colour | undefined} col */
function rkJack(F, j, hx, hy, jr, lit, col) {
  if (F.jack === 'banana') { const sig = jackSig(j), c = /** @type {Colour} */ (lit ? 'white' : F.sig[sig] || HW.rim);
    if (sig === 'audio') { G.disc(hx, hy, jr * 0.85, lit ? 'white' : HW.bush); G.disc(hx, hy, jr * 0.62, HW.well); G.disc(hx, hy, jr * 0.34, HW.hole); }
    else { G.disc(hx, hy, jr, HW.rim); G.disc(hx, hy, jr - 1, c); G.disc(hx, hy, jr * 0.4, HW.hole); }
    if (col) G.disc(hx, hy, jr * 0.3, col); return; }
  if (F.jack === 'ring') { G.disc(hx, hy, jr, lit ? 'white' : F.ring); G.disc(hx, hy, jr * 0.78, HW.sleeve); G.disc(hx, hy, jr * 0.62, HW.hole); if (col) G.disc(hx, hy, jr * 0.42, col); return; }
  G.disc(hx, hy, jr, lit ? 'white' : 'g13'); G.disc(hx, hy, jr * 0.75, 'g5'); G.disc(hx, hy, jr * 0.58, 'black'); if (col) G.disc(hx, hy, jr * 0.42, col);
}
// patching by hand (Paul, 2026-12-12: "There's no way to change patches on the rack synths ... I can't break patch
// cables"): a drag from an output to an input plugs a cable; a drag from a plugged input pulls its plug out, dropped on
// another input it moves there, anywhere else it is gone. A click, then a click, still works. The inputs where they
// are this frame (for the drop) and the cable in the hand
/** @type {{ node: string, port: number, x: number, y: number, w: number, h: number }[]} */
const rkIns = [];
/** @type {{ from: string, out: number, pull: { to: string, in: number } | null, x: number, y: number } | null} */
let rkHand = null;
/** where a cable in the hand was let go: an input under it takes it; nowhere, a plug pulled out is gone @param {number} mx @param {number} my */
function rkDrop(mx, my) {
  const h = rkHand; rkHand = null; if (!h) return;
  const at = rkIns.find(r => mx >= r.x && mx < r.x + r.w && my >= r.y && my < r.y + r.h);
  if (h.pull && at && at.node === h.pull.to && at.port === h.pull.in) return; // (put back where it was)
  const merge = 'rk.move:' + K.now(), Doc = window.S88Doc; // (a plug moved: the pull and the plug one undo step)
  if (h.pull) C.exec('design.unwire', { to: h.pull.to, in: h.pull.in }, { merge });
  if (at) C.exec('design.wire', { from: h.from, out: h.out, to: at.node, in: at.port }, { merge });
  Doc.seal();
}
/** a knob's place along its turn, 0 to 1 (a wide range by ratio) @param {{ value: number, min: number, max: number }} k */
const turnOf = k => { const log = k.min > 0 && k.max / k.min >= 100, v = clamp(k.value, k.min, k.max); return log ? Math.log(v / k.min) / Math.log(k.max / k.min) : k.max > k.min ? (v - k.min) / (k.max - k.min) : 0; };
/** @param {{ min: number, max: number }} k @param {number} t */
const turnTo = (k, t) => { const log = k.min > 0 && k.max / k.min >= 100; t = clamp(t, 0, 1); return log ? k.min * Math.pow(k.max / k.min, t) : k.min + (k.max - k.min) * t; };
const showNum = (/** @type {number} */ v) => Math.abs(v) >= 1000 ? (v / 1000).toFixed(1) + 'K' : String(+(+v).toPrecision(3));
// a rack's view, by the rack shown (a design's, a room's): where it is scrolled to (in its pixels at its zoom), its
// zoom, the node selected when it last looked (a new one off the view is scrolled to), the module found and when
/** @type {Map<string, { x: number, y: number, z: number, sel: string, found: string, at: number, vx: number, vy: number, vw: number, vh: number }>} */
const rviews = new Map();
const RK_MIN = 0.2, RK_MAX = 2, RK_BAR = 22; // (the zoom's least and most; the bar of tools over a big rack)
/** the cable under the pointer, kept a moment after it leaves (so the tag at an end off the view can be reached), and the tags */
const rkHover = { key: '', t: 0 };
/** @type {Rect[]} */ const rkTags = [];
/** a rack's sizes at a zoom (its header never too small for its name, a wire never thinner than a line)
 * @param {typeof RK0} B @param {number} z */
const rkAt = (B, z) => ({ cell: B.cell * z, top: Math.max(11, Math.round(B.top * z)), knob: B.knob * z, jack: B.jack * z, pad: B.pad * z, gap: Math.max(3, B.gap * z), knobR: B.knobR * z, jackR: Math.max(2.5, B.jackR * z),
  wire: Math.max(1.5, B.wire * Math.min(1, z)), font: z >= 0.85 ? B.font : 'small', words: z >= 0.72 });
/** the modules placed: along rows the rack says (each its own line, as the cabinet is built), else wrapped to the width
 * PW (each in the first line with room for it, so a narrow module fills the end of a line a wide one left)
 * @param {RackModuleT[]} mods @param {ReturnType<typeof rkAt>} RK @param {number} pw */
function rkLay(mods, RK, pw) {
  const RH = RK.top + 2 * RK.knob + 2 * RK.jack + 2 * RK.pad + 2, said = mods.some(m => m.row);
  /** @type {{ m: RackModuleT, x: number, y: number, w: number, cols: number }[]} */ const at = [];
  /** @type {number[]} */ const rows = []; let line = 0, W = 0;
  /** @type {Map<number, number>} */ const lineOf = new Map();
  for (const m of mods) {
    const cols = Math.max(1, Math.ceil(m.knobs.length / 2), Math.ceil(m.jacks.length / 2)), mw = cols * RK.cell + 2 * RK.pad;
    let k;
    if (said) { const r = m.row != null ? m.row : line; line = r; if (!lineOf.has(r)) { lineOf.set(r, rows.length); rows.push(0); } k = /** @type {number} */ (lineOf.get(r)); }
    else { k = rows.findIndex(used => used + mw <= pw); if (k < 0) { k = rows.length; rows.push(0); } }
    at.push({ m, x: rows[k], y: k, w: mw, cols }); rows[k] += mw + RK.gap; W = Math.max(W, rows[k] - RK.gap);
  }
  if (said) { const order = [...lineOf.keys()].sort((a, b) => a - b), rank = new Map(order.map((r, i) => [/** @type {number} */ (lineOf.get(r)), i])); for (const q of at) q.y = /** @type {number} */ (rank.get(q.y)); }
  for (const q of at) q.y *= RH + RK.gap;
  return { at, W, H: rows.length * (RH + RK.gap) - RK.gap, RH, said };
}
/** @param {MicroGraph} g @param {number} x @param {number} y @param {number} w @param {number} h @param {{ big?: boolean, tool?: string, focus?: string[], key?: string }} [o] */
function rack(g, x, y, w, h, o = {}) {
  const focus = new Set(o.focus || []), now = K.now(), blink = Math.floor(now / 250) % 2 === 0;
  const R = A.rackOf(g, o.tool), SB = K.SB(), B = o.big ? RKB : RK0, key = o.key || 'design:' + U.design.prog;
  let st = rviews.get(key); if (!st) { st = { x: 0, y: 0, z: 1, sel: U.design.sel, found: '', at: 0, vx: x, vy: y, vw: w, vh: h }; rviews.set(key, st); }
  const S = st;
  rkIns.length = 0;
  // a move asked for (design.rackZoom, design.rackFit, design.rackFind): made here, where the sizes are known
  const ask = U.design.rackDo; U.design.rackDo = null;
  /** does the rack fit a view this big at zoom Z @param {number} z @param {number} vw @param {number} vh */
  const fits = (z, vw, vh) => { const L = rkLay(R.modules, rkAt(B, z), vw - 8); return L.W + 8 <= vw + 0.5 && L.H + 8 <= vh + 0.5; };
  // the bar of tools (FIND, smaller, bigger, FIT) over a rack bigger than its view, or zoomed: a small rack as it was
  const mine = !o.key; // (DESIGN's own rack: WIDE gives it the page)
  // (a rack with colourways to choose from has the bar for its pick: its zoom's tools only when it is big, so a rack
  // that fits the view whole keeps no zoom tools, scrolling up and down by the bar's height if it must)
  const looks = (g.looks || []).length > 1, big = S.z !== 1 || !fits(1, w, h) || (mine && !!U.design.rackWide), tools = big || looks;
  const vx = x, vy = y + (tools ? RK_BAR : 0), vw = w, vh = h - (tools ? RK_BAR : 0);
  /** zoom to Z, the point (AX, AY) of the view staying where it is @param {number} z @param {number} ax @param {number} ay */
  const zoomTo = (z, ax = S.vx + S.vw / 2, ay = S.vy + S.vh / 2) => { z = clamp(z, RK_MIN, RK_MAX); if (Math.abs(z - S.z) < 1e-4) return;
    const k = z / S.z, px = ax - S.vx - 4, py = ay - S.vy - 4; S.x = (S.x + px) * k - px; S.y = (S.y + py) * k - py; S.z = z; };
  const fitZ = () => { let z = 1; while (z > RK_MIN && !fits(z, vw, vh)) z = Math.max(RK_MIN, z - 0.02); return z; };
  if (ask && ask.z) zoomTo(ask.z);
  if (ask && ask.fit) { S.z = fitZ(); S.x = 0; S.y = 0; }
  // the modules along the rails at the zoom, with bars where they run past the view
  const RK = rkAt(B, S.z);
  let L = rkLay(R.modules, RK, vw - 8), wantY = L.H + 8 > vh; if (wantY && !L.said) L = rkLay(R.modules, RK, vw - 8 - SB);
  let wantX = L.W + 8 > vw - (wantY ? SB : 0); if (wantX && !wantY) { wantY = L.H + 8 > vh - SB; if (wantY && !L.said) L = rkLay(R.modules, RK, vw - 8 - SB); }
  const pw = vw - (wantY ? SB : 0), ph = vh - (wantX ? SB : 0), RH = L.RH, at = L.at;
  Object.assign(S, { vx, vy, vw: pw, vh: ph });
  /** the view's middle on a place of the rack @param {number} cx @param {number} cy */
  const centre = (cx, cy) => { S.x = cx - pw / 2; S.y = cy - ph / 2; };
  // a module found (design.rackFind), or a node selected off the view: scrolled to, its plate lit a moment
  const ofSel = U.design.sel ? at.find(q => q.m.nodes.includes(U.design.sel)) : null;
  const findName = ask && ask.find ? ask.find : '';
  const found = findName ? at.find(q => q.m.name === findName) : ofSel && S.sel !== U.design.sel && (ofSel.x < S.x || ofSel.y < S.y || ofSel.x + ofSel.w > S.x + pw - 8 || ofSel.y + RH > S.y + ph - 8) ? ofSel : null;
  S.sel = U.design.sel;
  if (found) { centre(found.x + found.w / 2 + 4, found.y + RH / 2 + 4); S.found = found.m.name; S.at = now; }
  // a cable in the hand near an edge: the view follows it there
  const drag = /** @type {any} */ (K.drag);
  if (rkHand && drag && drag.moved) { const E = 32, mx = K.mouse.x, my = K.mouse.y, sp = (/** @type {number} */ d) => Math.sign(d) * Math.min(22, 3 + Math.abs(d) * 0.5);
    if (mx < vx + E) S.x += sp(mx - vx - E); else if (mx > vx + pw - E) S.x += sp(mx - vx - pw + E);
    if (my < vy + E) S.y += sp(my - vy - E); else if (my > vy + ph - E) S.y += sp(my - vy - ph + E); }
  S.x = clamp(S.x, 0, Math.max(0, L.W + 8 - pw)); S.y = clamp(S.y, 0, Math.max(0, L.H + 8 - ph));
  if (wantY) K.scrollbar('rk.sby', vx + pw, vy, SB, ph, { axis: 'y', pos: S.y, view: ph, total: L.H + 8, notch: 24, set: v => { S.y = v; }, area: { x: vx, y: vy, w: pw, h: ph }, tip: 'Scroll' });
  if (wantX) K.scrollbar('rk.sbx', vx, vy + ph, pw, SB, { axis: 'x', pos: S.x, view: pw, total: L.W + 8, notch: 24, set: v => { S.x = v; }, area: { x: vx, y: vy, w: pw, h: ph }, tip: 'Scroll sideways' });
  if (wantX && wantY) G.fill(vx + pw, vy + ph, SB, SB, 'g11');
  if (tools) {
    G.fill(x, y, w, RK_BAR, 'g2');
    // the colourway, at the bar's right end: its name on a swatch of its plate, a menu of the others
    const lk = A.rackLook(g), lw = looks ? 104 : 0;
    if (looks) { const lx = x + w - lw - 2; G.fill(lx, y + 3, 10, 16, /** @type {Colour} */ (lk.plate || 'g5')); G.frame(lx, y + 3, 10, 16, /** @type {Colour} */ (lk.ink || 'white'));
      K.menuButton('rk.look', lx + 12, y + 2, lw - 12, 18, { cmd: 'design.rackLook', args: { value: lk.name }, label: lk.name || 'COLOURWAY', icon: null, menuW: 140, font: 'small', tip: 'Choose the colours of the rack',
        items: () => (g.looks || []).map(l => ({ cmd: 'design.rackLook', args: { value: l.name }, label: l.name, icon: null, on: l.name === lk.name })) }); }
    if (big) {
    const zs = [0.2, 0.3, 0.4, 0.5, 0.6, 0.75, 0.9, 1, 1.25, 1.5, 2], less = zs.filter(z => z < S.z - 0.01).pop(), more = zs.find(z => z > S.z + 0.01), bx = x + 2, by = y + 2;
    K.menuButton('rk.find', bx, by, 76, 18, { cmd: 'design.rackFindMenu', label: 'FIND', icon: 'magnifier', menuW: 160, font: 'small', items: () => R.modules.map(m => ({ cmd: 'design.rackFind', args: { name: m.name }, label: m.name, icon: null })) });
    K.button('rk.zoomOut', bx + 80, by, 22, 18, { cmd: 'design.rackZoom', args: { value: Math.round((less || RK_MIN) * 100) }, label: '-', icon: null, tip: 'Smaller', disabled: !less });
    K.label('rk.zoom', bx + 104, by + 9, 40, Math.round(S.z * 100) + '%', 'g11', 'small', 'center');
    K.button('rk.zoomIn', bx + 146, by, 22, 18, { cmd: 'design.rackZoom', args: { value: Math.round((more || RK_MAX) * 100) }, label: '+', icon: null, tip: 'Bigger', disabled: !more });
    K.button('rk.fit', bx + 172, by, 40, 18, { cmd: 'design.rackFit', args: {}, label: 'FIT', icon: null });
    K.button('rk.full', bx + 216, by, 44, 18, { cmd: 'design.rackZoom', args: { value: 100 }, label: '100%', icon: null, tip: 'Back to its own size', on: Math.abs(S.z - 1) < 0.01, font: 'small' });
    if (mine) K.button('rk.wide', bx + 264, by, 46, 18, { cmd: 'design.rackWide', args: {}, label: 'WIDE', icon: null, font: 'small' });
    const hx = bx + (mine ? 316 : 264), left = x + w - hx - lw; if (left >= 60) K.elide('rk.howto', hx, by + 9, left - 6, R.modules.length + ' MODULES · DRAG THE PANEL TO MOVE · CTRL AND THE WHEEL TO ZOOM', 'g8', 'small');
    }
  }
  G.fill(vx, vy, pw, ph, 'black');
  K.region(vx, vy, pw, ph, { id: 'rk.rack', under: true, cmd: 'design.select', cmds: ['design.select', 'view.scroll'], tip: 'Drag to move the rack, the wheel to scroll it',
    down: () => { const d = /** @type {any} */ (K.drag); if (d) d.pan0 = [S.x, S.y]; },
    move: (qx, qy) => { const d = /** @type {any} */ (K.drag); if (d && d.moved && d.pan0) { S.x = d.pan0[0] - (qx - d.x0); S.y = d.pan0[1] - (qy - d.y0); } },
    click: (qx, qy, d) => { if (d && d.moved) return; U.design.wire = null; C.exec('design.select', { id: '' }); },
    wheel: d => { if (K.mouse.meta) zoomTo(S.z * (d > 0 ? 1.12 : 1 / 1.12), K.mouse.x, K.mouse.y); else S.y -= d * 24; },
    hwheel: px => { S.x += px; } });
  G.clip(vx, vy, pw, ph);
  const ox = vx + 4 - S.x, oy = vy + 4 - S.y, shown = (/** @type {number} */ rx, /** @type {number} */ ry, /** @type {number} */ rw, /** @type {number} */ rh) => ry >= vy && ry + rh <= vy + ph && rx >= vx && rx + rw <= vx + pw;
  const seen = (/** @type {number} */ mx, /** @type {number} */ my, /** @type {number} */ mw) => !(my > vy + ph || my + RH < vy || mx > vx + pw || mx + mw < vx);
  // every jack's hole, on the view or off it (a cable to a module off the view runs off its edge, towards it)
  /** @type {Map<string, { x: number, y: number, m: string }>} */ const hole = new Map();
  const jackAt = (/** @type {{ x: number, y: number, cols: number }} */ q, /** @type {number} */ i) => { const jx = ox + q.x + RK.pad + (i % q.cols) * RK.cell, jy = oy + q.y + RK.top + 2 * RK.knob + 4 + Math.floor(i / q.cols) * RK.jack; return { jx, jy, hx: jx + RK.cell / 2, hy: jy + RK.jack - RK.jackR - 3 * S.z }; };
  const jacksOf = (/** @type {RackModuleT} */ m, /** @type {number} */ cols) => m.jacks.filter(j => j.dir === 'in').concat(m.jacks.filter(j => j.dir === 'out')).slice(0, cols * 2);
  for (const q of at) jacksOf(q.m, q.cols).forEach((j, i) => { const p = jackAt(q, i); hole.set(j.node + (j.dir === 'out' ? '>' : '<') + j.port, { x: p.hx, y: p.hy, m: q.m.name }); });
  const colOf = new Map(R.cables.flatMap((c, i) => [[c.from.node + '>' + c.from.port, G.tc(i % 8)], [c.to.node + '<' + c.to.port, G.tc(i % 8)]]));
  // the plates first: the rails, the plate, its screws, its name, the words under its knobs and jacks
  for (const q of at) {
    const { m, cols } = q, mx = ox + q.x, my = oy + q.y, mw = q.w, sel = m.nodes.includes(U.design.sel), lit = S.found === m.name && now - S.at < 1600 && blink;
    if (!seen(mx, my, mw)) continue;
    const F = faceOf(m.face, g);
    G.fill(mx - 3, my + 4 * S.z, mw + 6, 3, F.rail); G.fill(mx - 3, my + RH - 7 * S.z, mw + 6, 3, F.rail);
    if (F.plate === 'face') G.bevel(mx, my, mw, RH, true, 'face'); else G.fill(mx, my, mw, RH, F.plate);
    if (lit) G.frame(mx - 4, my - 4, mw + 8, RH + 8, 'amber', 2);
    G.frame(mx - 1, my - 1, mw + 2, RH + 2, sel ? 'amber' : 'ink');
    G.fill(mx, my, mw, RK.top, sel ? 'amber' : F.head); K.elide('dz.rk.name', mx + 2, my + RK.top / 2, mw - 4, m.name, sel ? 'black' : F.headInk, RK.font, 'center');
    if (F.stripe && !sel) G.fill(mx, my + RK.top - 2, mw, 2, F.stripe);
    for (const [sx, sy] of [[mx + 2, my + RH - 5], [mx + mw - 5, my + RH - 5]]) { G.fill(sx, sy, 3, 3, 'g3'); G.fill(sx + 1, sy + 1, 1, 1, 'g13'); }
    if (shown(mx, my, mw, RK.top)) K.region(mx, my, mw, RK.top, { id: 'rk.m.' + m.name, cursor: 'hand', cmd: 'design.select', tip: m.name, click: () => C.exec('design.select', { id: m.nodes[0] }) });
    if (RK.words) m.knobs.slice(0, cols * 2).forEach((k, i) => { const kx = mx + RK.pad + (i % cols) * RK.cell, ky = my + RK.top + 2 + Math.floor(i / cols) * RK.knob; K.elide('dz.rk.knob', kx + 1, ky + RK.knob - 6, RK.cell - 2, k.name, F.ink, 'small', 'center'); });
    jacksOf(m, cols).forEach((j, i) => { const { jx, jy } = jackAt(q, i), out = j.dir === 'out';
      if (out) G.fill(jx + 1, jy, RK.cell - 2, RK.jack - 1, F.outPlate);
      if (RK.words) K.elide('dz.rk.jack', jx + 2, jy + 5 * Math.min(1, S.z), RK.cell - 4, j.name, out ? F.outInk : F.ink, 'small', 'center'); });
  }
  // the cables, behind the knobs and jacks: each droops by its length, in its own colour, see-through (Paul: "Patches
  // should be transparent"). The one under the pointer (or at a jack under it) bright, over everything, a ring at
  // each end; an end off the view a tag at the edge with the module there (a click goes to it)
  const droop = (/** @type {{ x: number, y: number }} */ a, /** @type {{ x: number, y: number }} */ b) => { const d = Math.hypot(b.x - a.x, b.y - a.y), sag = Math.min(64 * S.z, 10 * S.z + d * 0.12), pts = [];
    for (let q = 0; q <= 20; ++q) { const t = q / 20, u = 1 - t; pts.push([u * a.x + t * b.x, u * u * u * a.y + 3 * u * u * t * (a.y + sag) + 3 * u * t * t * (b.y + sag) + t * t * t * b.y]); } return pts; };
  const cableKey = (/** @type {{ from: RackJackT, to: RackJackT, a: string, b: string }} */ c) => c.from.node + '>' + c.from.port + '|' + c.to.node + '<' + c.to.port;
  const near = (/** @type {{ x: number, y: number } | undefined} */ p, r = Math.max(6, RK.jackR + 3)) => !!p && Math.abs(K.mouse.x - p.x) < r && Math.abs(K.mouse.y - p.y) < r;
  const inView = K.mouse.x >= vx && K.mouse.x < vx + pw && K.mouse.y >= vy && K.mouse.y < vy + ph, onTag = rkTags.some(r => K.mouse.x >= r.x && K.mouse.x < r.x + r.w && K.mouse.y >= r.y && K.mouse.y < r.y + r.h);
  /** @type {{ c: { from: RackJackT, to: RackJackT, a: string, b: string }, i: number, a: { x: number, y: number, m: string }, b: { x: number, y: number, m: string }, pts: number[][] }[]} */ const drawn = [];
  R.cables.forEach((c, i) => {
    if (rkHand && rkHand.pull && rkHand.pull.to === c.to.node && rkHand.pull.in === c.to.port) return; // (in the hand)
    const a = hole.get(c.from.node + '>' + c.from.port), b = hole.get(c.to.node + '<' + c.to.port); if (a && b) drawn.push({ c, i, a, b, pts: droop(a, b) });
  });
  let hot = '';
  if (!K.drag && inView && !onTag) {
    let best = Math.max(4, RK.wire + 3);
    for (const d of drawn) { if (near(d.a) || near(d.b)) { hot = cableKey(d.c); break; }
      for (let q = 1; q < d.pts.length; ++q) { const [x0, y0] = d.pts[q - 1], [x1, y1] = d.pts[q], dx = x1 - x0, dy = y1 - y0, t = clamp(((K.mouse.x - x0) * dx + (K.mouse.y - y0) * dy) / Math.max(1e-6, dx * dx + dy * dy), 0, 1), e = Math.hypot(x0 + t * dx - K.mouse.x, y0 + t * dy - K.mouse.y);
        if (e < best) { best = e; hot = cableKey(d.c); } } }
  }
  if (hot) { rkHover.key = hot; rkHover.t = now; } else if ((onTag || now - rkHover.t < 900) && drawn.some(d => cableKey(d.c) === rkHover.key)) hot = rkHover.key;
  // (over a colourway not black a cable is less see-through, and over a light one its dark edge wider, so an orange
  // cable still reads on walnut and a yellow one on cream)
  const fm = at.find(q => q.m.face), lt = fm ? lightOf(faceOf(fm.m.face, g).plate) : 0, ca = lt > 0.12 ? 0.8 : 0.55, ce = lt > 0.45 ? 3 : 2;
  const flowOn = V.playing() || focus.size > 0;
  for (const d of drawn) if (cableKey(d.c) !== hot) {
    G.alpha(ca); G.poly(d.pts, 'black', RK.wire + ce); G.poly(d.pts, G.tc(d.i % 8), RK.wire); G.alpha(1);
    if (flowOn && d.pts.length > 4) {
      const f0 = ((now * 0.0014 + d.i * 0.19) % 1) * (d.pts.length - 1);
      const i0 = Math.floor(f0), i1 = Math.min(d.pts.length - 1, i0 + 1), fr = f0 - i0;
      const px = d.pts[i0][0] + (d.pts[i1][0] - d.pts[i0][0]) * fr;
      const py = d.pts[i0][1] + (d.pts[i1][1] - d.pts[i0][1]) * fr;
      G.disc(px, py, Math.max(2, RK.wire * 0.85), 'amber');
    }
  }
  // the knobs and the jacks, over the cables
  for (const q of at) {
    const { m, cols } = q, mx = ox + q.x, my = oy + q.y; if (!seen(mx, my, q.w)) continue;
    const F = faceOf(m.face, g);
    // its knobs: a setting each, turned by a drag up or down, or the wheel
    m.knobs.slice(0, cols * 2).forEach((k, i) => {
      const kx = mx + RK.pad + (i % cols) * RK.cell, ky = my + RK.top + 2 + Math.floor(i / cols) * RK.knob, ccx = kx + RK.cell / 2, ccy = ky + RK.knobR + 2, t = turnOf(k), a = (-135 + 270 * t) * Math.PI / 180;
      const kr = RK.knobR; if (focus.has(m.name + ' ' + k.name) && blink) G.disc(ccx, ccy, kr + 5, 'amber'); rkKnob(F, k.name, ccx, ccy, kr, t, ky, S.z);
      const set = (/** @type {number} */ v) => { C.exec('design.param', { id: k.node, name: k.param, value: clamp(v, k.min, k.max) }); };
      const kw = RK.cell - 8 * Math.min(1, S.z), kx0 = kx + (RK.cell - kw) / 2;
      if (shown(kx0, ky, kw, 2 * RK.knobR + 2)) K.region(kx0, ky, kw, 2 * RK.knobR + 2, { id: 'rk.k.' + k.node + '.' + k.param, kind: 'slider', cursor: 'ns', cmd: 'design.param', args: { id: k.node, name: k.param },
        tip: m.name + ' ' + k.name + ' ' + showNum(k.value),
        get: () => k.value, set, min: k.min, max: k.max, def: k.def, fmt: showNum,
        down: () => { if (K.drag) /** @type {any} */ (K.drag).turn0 = t; }, move: (qx, qy) => { const d = /** @type {any} */ (K.drag); if (d && d.moved && d.turn0 != null) set(turnTo(k, d.turn0 + (d.y0 - qy) / 120)); },
        dbl: () => set(k.def), wheel: d => set(turnTo(k, t + d / 50)) });
    });
    // its jacks: inputs first, then outputs on their dark plate
    jacksOf(m, cols).forEach((j, i) => {
      const { jx, jy, hx, hy } = jackAt(q, i), out = j.dir === 'out';
      const key = j.node + (out ? '>' : '<') + j.port, col = colOf.get(key), lit = out && !!U.design.wire && U.design.wire.from === j.node && U.design.wire.out === j.port;
      const jr = RK.jackR; if (focus.has(m.name + ' ' + j.name) && blink) G.disc(hx, hy, jr + 4, 'amber'); rkJack(F, j, hx, hy, jr, lit, col);
      if (!shown(jx + 2, jy, RK.cell - 4, RK.jack - 1)) return;
      // (where its cables go, said in its tip: the module at the other end, on the view or not)
      const ends = R.cables.filter(c => out ? c.from.node === j.node && c.from.port === j.port : c.to.node === j.node && c.to.port === j.port).map(c => out ? c.b : c.a);
      const to = ends.length ? (out ? ' to ' : ' from ') + ends.slice(0, 2).join(', ') + (ends.length > 2 ? ' and ' + (ends.length - 2) + ' more' : '') : '';
      const hand = { move: (/** @type {number} */ qx, /** @type {number} */ qy) => { const d = /** @type {any} */ (K.drag); if (rkHand && d && d.moved) { rkHand.x = qx; rkHand.y = qy; } },
        up: (/** @type {number} */ qx, /** @type {number} */ qy, /** @type {any} */ d) => { if (d && d.moved) rkDrop(qx, qy); else rkHand = null; } };
      if (out) K.region(jx + 2, jy, RK.cell - 4, RK.jack - 1, Object.assign({ id: 'rk.o.' + j.node + '.' + j.port, cursor: 'finger', cmd: 'design.wire', tip: G.fit(m.name + ' ' + j.name + (to || ' out') + '. Drag to an input', 300, 'small'),
        down: (/** @type {number} */ qx, /** @type {number} */ qy) => { rkHand = { from: j.node, out: j.port, pull: null, x: qx, y: qy }; },
        click: (/** @type {number} */ qx, /** @type {number} */ qy, /** @type {any} */ d) => { if (!d || !d.moved) U.design.wire = lit ? null : { from: j.node, out: j.port }; } }, hand));
      else { rkIns.push({ node: j.node, port: j.port, x: jx + 2, y: jy, w: RK.cell - 4, h: RK.jack - 1 });
        const src = R.cables.find(c => c.to.node === j.node && c.to.port === j.port);
        K.region(jx + 2, jy, RK.cell - 4, RK.jack - 1, Object.assign({ id: 'rk.i.' + j.node + '.' + j.port, cursor: 'finger', cmds: ['design.wire', 'design.unwire'],
        tip: m.name + ' ' + j.name + (U.design.wire ? ' in. Click to plug' : col ? to + '. Drag the plug out, or click to pull it' : ' in'),
        down: (/** @type {number} */ qx, /** @type {number} */ qy) => { rkHand = src && !U.design.wire ? { from: src.from.node, out: src.from.port, pull: { to: j.node, in: j.port }, x: qx, y: qy } : null; },
        click: (/** @type {number} */ qx, /** @type {number} */ qy, /** @type {any} */ d) => { if (d && d.moved) return; const wr = U.design.wire; if (wr) C.exec('design.wire', { from: wr.from, out: wr.out, to: j.node, in: j.port }); else if (col) C.exec('design.unwire', { to: j.node, in: j.port }); } }, hand)); }
    });
  }
  // the cable under the pointer, bright, and its two ends
  rkTags.length = 0;
  const hd = drawn.find(d => cableKey(d.c) === hot);
  if (hd) {
    G.poly(hd.pts, 'black', RK.wire + 3); G.poly(hd.pts, G.tc(hd.i % 8), RK.wire + 1);
    for (const e of [hd.a, hd.b]) { G.ring(e.x, e.y, RK.jackR + 3, 'white', 2); }
    [[hd.b, hd.c.b + ' ' + hd.c.to.name], [hd.a, hd.c.a + ' ' + hd.c.from.name]].forEach(([e0, say], n) => {
      const e = /** @type {{ x: number, y: number }} */ (e0); if (e.x >= vx && e.x < vx + pw && e.y >= vy && e.y < vy + ph) return;
      const s = String(say), tw = Math.min(pw - 40, G.tw(s, 'small') + 18), th = 14, cx = clamp(e.x, vx + 4 + tw / 2, vx + pw - 4 - tw / 2), cy = clamp(e.y, vy + 4 + th / 2, vy + ph - 4 - th / 2);
      const tx = cx - tw / 2, ty = cy - th / 2, arrow = e.x < vx ? '<' : e.x >= vx + pw ? '>' : e.y < vy ? '^' : 'v';
      G.fill(tx, ty, tw, th, 'black'); G.frame(tx, ty, tw, th, G.tc(hd.i % 8)); K.elide('rk.end' + n, tx + 4, cy, tw - 8, arrow + ' ' + s, 'white', 'small');
      rkTags.push({ x: tx, y: ty, w: tw, h: th });
      K.region(tx, ty, tw, th, { id: 'rk.end' + n, float: true, cursor: 'finger', cmd: 'view.scroll', tip: 'Scroll to this end of the cable', click: () => { centre(e.x - ox, e.y - oy); } });
    });
  }
  if (rkHand && drag && drag.moved) { const a = hole.get(rkHand.from + '>' + rkHand.out); if (a) { const b = { x: K.mouse.x, y: K.mouse.y }, pts = droop(a, b); G.poly(pts, 'black', 4); G.poly(pts, 'white', 2); G.disc(b.x, b.y, 4, 'white'); } }
  G.unclip();
}
/** the rack view's place and zoom, by its key (tests read it) @param {string} key */
V.rackPlace = key => rviews.get(key) || null;
V.rackView = rack; // (a studio's surface draws the same rack, bigger: os/hires/pages/v-studios.js)
/** a hand-written program's whole listing, in columns across the board
 * @param {{ x: number, y: number, w: number, h: number }} r @param {number} y0 */
function listing(r, y0) {
  const p = A.designProg(M.song);
  if (p) instructionTable('dz.boardCode', p, r.x + 6, y0, r.w - 12, r.y + r.h - y0 - 6);
}
/** a cable that sags a little between two sockets
 * @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 @param {Colour} c */
function cable(x0, y0, x1, y1, c) {
  const sag = 12 + Math.abs(x1 - x0) * 0.08, hx = Math.min(30, Math.max(4, (x1 - x0) / 2)), pts = []; // (handles no longer than half the way: a short cable does not loop)
  for (let i = 0; i <= 16; ++i) { const t = i / 16, u = 1 - t; pts.push([u * u * u * x0 + 3 * u * u * t * (x0 + hx) + 3 * u * t * t * (x1 - hx) + t * t * t * x1, u * u * u * y0 + 3 * u * u * t * (y0 + sag) + 3 * u * t * t * (y1 + sag) + t * t * t * y1]); }
  G.poly(pts, 'black', 3); G.poly(pts, c, 1);
}
/** @param {MicroNode} n @param {number} ox @param {number} oy @param {number} px @param {number} py @param {number} pw @param {number} ph */
function node(n, ox, oy, px, py, pw, ph) {
  const T = KIT().NODES[n.type], x = ox + (n.x || 0), y = oy + (n.y || 0), h = nodeH(n), on = U.design.sel === n.id;
  if (x > px + pw || y > py + ph || x + NW < px || y + h < py) return;
  /** a control only where the board shows it whole @param {number} rx @param {number} ry @param {number} rw @param {number} rh */
  const shown = (rx, ry, rw, rh) => rx >= px && ry >= py && rx + rw <= px + pw && ry + rh <= py + ph;
  const io = n.type === 'IN' || n.type === 'OUT';
  G.fill(x + 2, y + 2, NW, h, 'black');
  G.bevel(x, y, NW, h, true, on ? 'g13' : 'face'); G.frame(x - 1, y - 1, NW + 2, h + 2, on ? 'amber' : 'ink');
  G.fill(x, y, NW, TH, io ? 'g3' : T.group === 'CONTROL' ? CTRL : 'g5');
  K.elide('dz.t1657', x + 4, y + TH / 2, NW - 8, title(n), 'white', 'small');
  // its title: select, and drag to move
  if (shown(x, y, NW, TH)) K.region(x, y, NW, TH, { id: 'dz.n.' + n.id, float: true, cursor: 'hand', cursorDrag: 'grabbing', cmd: 'design.move', tip: n.type,
    down: (mx, my) => { C.exec('design.select', { id: n.id }); if (K.drag) /** @type {any} */ (K.drag).at = [mx - x, my - y]; },
    up: (mx, my, d) => { if (!d || !d.moved) return; const at = /** @type {any} */ (d).at || [0, 0]; C.exec('design.move', { id: n.id, x: clamp(Math.round((mx - at[0] - ox) / 8) * 8, 0, 1600), y: clamp(Math.round((my - at[1] - oy) / 8) * 8, 0, 1200) }); } });
  // the sockets: inputs down the left, outputs down the right
  T.ins.forEach((q, i) => {
    const s = sock(n, i, false, ox, oy), wired = /** @type {MicroGraph} */ ((A.designProg(M.song) || {}).graph).wires.some(w => w.to === n.id && (w.in === i || w.in === q[0]));
    G.fill(s.x - 3, s.y - 3, 6, 6, 'black'); G.fill(s.x - 2, s.y - 2, 4, 4, kindCol(q[1]));
    K.elide('dz.t1666', s.x + 6, s.y, NW/2-8, q[0].toUpperCase(), 'ink', 'small');
    if (shown(s.x - 4, s.y - 5, 44, 10)) K.region(s.x - 4, s.y - 5, 44, 10, { id: 'dz.i.' + n.id + '.' + i, float: true, cursor: 'finger', cmds: ['design.wire', 'design.unwire'], tip: q[0].toUpperCase() + (wired ? ' in: unplug' : U.design.wire ? ' in: plug' : ' in'),
      click: () => { const w = U.design.wire; if (w) C.exec('design.wire', { from: w.from, out: w.out, to: n.id, in: i }); else if (wired) C.exec('design.unwire', { to: n.id, in: i }); } });
  });
  T.outs.forEach((q, i) => {
    const s = sock(n, i, true, ox, oy), lit = U.design.wire && U.design.wire.from === n.id && U.design.wire.out === i;
    G.fill(s.x - 3, s.y - 3, 6, 6, lit ? 'white' : 'black'); G.fill(s.x - 2, s.y - 2, 4, 4, kindCol(q[1]));
    G.rtext(s.x - 6, s.y, q[0].toUpperCase(), 'ink', 'small');
    if (shown(s.x - 40, s.y - 5, 44, 10)) K.region(s.x - 40, s.y - 5, 44, 10, { id: 'dz.o.' + n.id + '.' + i, float: true, cursor: 'finger', cmd: 'design.wire', tip: q[0].toUpperCase() + ' out', click: () => { U.design.wire = lit ? null : { from: n.id, out: i }; } });
  });
}

/** a node's title: a native block's insert, a ROM wipe's name, a setting's or a knob's number
 * @param {MicroNode} n */
function title(n) {
  const p = n.p || {};
  if (n.type === 'NATIVE') return nativeName(n);
  if (n.type === 'BLOCK') return n.block && n.block.name ? n.block.name : 'BLOCK';
  if (n.type === 'EXPR') return String(/** @type {any} */ (n).f || 'EXPR').toUpperCase();
  if (n.type === 'WIPE') return 'WIPE ' + A.designWipeName(Math.round(+(p.wipe || 0)));
  if (n.type === 'SETTING') { const d = A.designProg(M.song), k = Math.round(+(p.k || 0)); return (d && d.knobs && d.knobs[k]) || 'SETTING ' + (k + 1); }
  return n.type + (n.type === 'KNOB' ? ' ' + ((p.knob || 0) + 1) : '');
}
/** a native block's insert, by name ("FILTER HIGH" with its mode) @param {MicroNode} n */
function nativeName(n) {
  const p = n.p || {}, nm = (MC.NATIVES[Math.round(+(p.fx || 0))] || ['NATIVE'])[0], m = Math.round(+(p.mode || 0)), t = M.INSERT_TYPES.find(x => x.name === nm);
  return nm + (m && t && t.modes && t.modes[m] ? ' ' + t.modes[m] : '');
}

// ======================================================================= the node, the knobs, the price, the listing
/** @param {string} op @param {string[]} args @param {MicroProg} p */
function explainStep(op, args, p) {
  const [out, a, b] = args.map(name => /^P\d+$/.test(name) ? p.knobs?.[Number(name.slice(1)) - 1] || name : name);
  switch (op) {
    case 'QVAR':
      return out + ' = ' + ['low-pass','high-pass','all-pass','band-pass'][+args[3]] + ' at ' + a + ' Hz, Q ' + b;
    case 'QLP': case 'QHP': case 'QBP': case 'QAP':
      return out + ' = ' + ({QLP:'low-pass',QHP:'high-pass',QBP:'band-pass',QAP:'all-pass'})[op] + ' at ' + a + ' Hz, Q ' + b;
    case 'BUP': return 'Change sample rate ' + MC.RATES[+args[3]] + ' from ' + a + ' into ' + out + '.';
    case 'BDOWN': return 'Return ' + a + ' to the song rate in ' + out + '.';
    case 'BFOLD': return 'Fold ' + a + ' with gain B' + args[3] + ' into ' + out + '.';
    case 'BTANH': return 'Soft clip ' + a + ' into ' + out + '.';
    case 'BNOISE': return 'Generate noise in '+out+' using the seed in '+a+'.';
    case 'BLAG': return 'Move '+out+' toward '+a+' by '+args[3]+' of the gap each sample.';
    case 'BPHASE': return 'Advance '+out+' by '+b+' turns per sample. Keep the phase in '+a+'.';
    case 'BSH': return 'Copy '+a+' into '+out+' when B'+args[3]+' rises above 0.5. Hold until the next rise.';
    case 'BROUND': return 'Round '+a+' to the nearest integer in '+out+'. Half steps round away from zero.';
    case 'BSVF': {
      const packed=Number(args[3]), mode=['low-pass','band-pass','high-pass','notch','morph'][(packed>>8)&7];
      return 'Sweep '+a+' through a '+mode+' filter into '+out+'. Cutoff B'+(packed&15)+', resonance B'+((packed>>4)&15)+'.';
    }
    case 'BQGATE': return 'Filter '+a+' through '+b+' while B'+(Number(args[3])&15)+' is positive. Otherwise pass through and hold the filter state.';
    case 'BQ': return 'Filter ' + a + ' through ' + b + ' into ' + out + '.';
    case 'SAMPLE': return 'Repeat the following steps for each audio sample.';
    case 'END': return 'End of the sample loop.';
    case 'BSET': case 'KSET': case 'KMOV': case 'BMOV': case 'BK': return out + ' = ' + a;
    case 'KADD': case 'KADDI': case 'BADD': case 'BADDK': case 'BADDI': return out + ' = ' + a + ' + ' + b;
    case 'KSUB': case 'BSUB': return out + ' = ' + a + ' - ' + b;
    case 'KMUL': case 'KMULI': case 'BMUL': case 'BMULK': case 'BMULI': return out + ' = ' + a + ' × ' + b;
    case 'KDIV': return out + ' = ' + a + ' / ' + b + ' (zero if the divisor is zero)';
    case 'VBANK': return 'Split '+a+' into '+(Number(args[3])&63)+' frequency bands in '+out+'.';
    case 'VROT': return 'Shift '+a+' by '+b+' bands, wrapping around into '+out+'.';
    case 'VENV': return 'Follow the level of each band in '+a+' separately.';
    case 'VMUL': return 'Multiply matching bands of '+a+' and '+b+' into '+out+'.';
    case 'VMIX': return Number(args[3])?'Pan each band of '+a+' using positions starting at '+b+'.':'Sum the bands of '+a+' into '+out+'.';
    case 'VLANE': return 'Take band '+(Number(b)+1)+' from '+a+' into '+out+'.';
    case 'BSIDE': return Number(a)?'Check whether Input B is connected.':'Read the sound from Input B.';
    case 'BSLIDE': return out + ' moves from ' + a + ' to ' + b + ' over one audio block.';
    case 'BCLOCK': return out + ' = phase over ' + a + ' beats' + (b==='2'?', −1 before playback or when stopped':b==='1'?', held when stopped':', continuing when stopped');
    case 'KNOTE': return out + ' = ' + (a==='2'?'latest track note (−1 before the first note)':a==='1'?'latest strike velocity (0 to 1)':'gate (1 while a key is held)');
    case 'DLOOP': return out+' = '+((Number(args[3])&256)?'delay tap':'feedback mix')+' on line '+(Number(args[3])&3)+', time in B'+((Number(args[3])>>4)&15);
    case 'BENV': return out+' = '+(Number(args[3])?'peak of ':'envelope of ')+a+' using '+b;
    case 'BABS': return out+' = magnitude of '+a;
    case 'DCUBIC': return out+' = four-point read '+a+' samples back on delay '+b;
    case 'DTAP': return out + ' = ' + a + ' samples back on delay ' + b;
    case 'DWRITE': return 'Write ' + a + ' to delay ' + out;
    case 'KLAST': return out + ' = latest sample from ' + a;
    case 'KMIN': return out + ' = smaller of ' + a + ' and ' + b;
    case 'KMAX': return out + ' = larger of ' + a + ' and ' + b;
    case 'KCMP': case 'BCMP': case 'BGT': return out+' = 1 if '+a+' '+(args[3]||'>')+' '+b+', else 0';
    case 'KSEL': return 'If '+b+' is true, replace '+out+' with '+a+'. Otherwise keep '+out+'.';
    case 'BSEL': return out+' = '+a+' where B'+(args[3]||0)+' is true, else '+b;
    case 'KIFNEG': return 'If ' + out + ' is negative, replace it with ' + a;
    case 'KPOW': return out + ' = ' + a + ' raised to the power ' + b;
    case 'KFLOOR': return 'Round ' + a + ' down into ' + out;
    case 'BFN': case 'KFN': {
      if (b==='8') return out+' = nextSeed('+a+')';
      if (b==='9') return out+' = seedNoise('+a+')';
      const forms = ['log2(x)', '2 ^ x', 'log10(x)', '10 ^ x', 'sin(2 pi * x)', 'cos(2 pi * x)', 'sqrt(x)', 'tan(pi * x)'];
      return out + ' = ' + (forms[Number(b)] || 'fn(x)').replace('x', a);
    }
    default: return op + '  ' + args.join(', ');
  }
}
/** Fixed columns keep the instruction addresses and operands aligned even
 * inside a SAMPLE loop. Only the operand cell continues onto another row.
 * @param {string} id @param {MicroProg} p @param {number} x @param {number} y @param {number} w @param {number} h */
function instructionTable(id, p, x, y, w, h) {
  const formula = !!(p.nm || p.px);
  const steps = p.px ? window.S88Pix.schedule(p,true).steps : null;
  const data = formula ? A.designListing(M.song).map((line, i) => {
    const [op, ...args] = line.trim().replace(/^\d+\s+/, '').split(/ = |: /);
    return { address: String(i + 1).padStart(3, '0'), op, args, nested: false, sources: steps?.[i]?.sources || [] };
  }) : MC.instructionRows(p.wave || p);
  const opX = 33, argX = steps ? 66 : formula ? 80 : 86, head = 16, rowH = formula?15:14;
  const scopeX = w - K.SB() - 36;
  const origin = trace?.prog === p ? trace : null;
  const room = (steps || origin ? scopeX : w - K.SB()) - argX - 6;
  if (h < head + rowH + 2 || room < 24) return;
  const rows = data.flatMap((item, index) => {
    const [dest,a,b,mode]=item.args;
    const operands = !formula && ['KCMP','BCMP','BGT'].includes(item.op)
      ? dest+' '+a+(mode||'>')+b : item.args.join(' ');
    const lines = !operands || (!formula && G.tw(operands,'small')<=room)
      ? [operands] : G.wrap(operands,room,'ui');
    const scope = steps?.[index]?.scope;
    const line = origin?.lines[index];
    const prefix = line ? 'Go to SPL ' + line + '   ' + origin?.source[line-1]?.trim() + '   ·   ' : '';
    const tip = prefix + (scope ? 'Once per ' + (scope==='COL'?'column':scope.toLowerCase()) + '   ' : '') + item.address + '   ' + (formula ? item.op + ' = ' + operands : explainStep(item.op, item.args, p));
    return lines.map((text, part) => ({ item, index, text, part, tip, line }));
  });
  const hovered = K.hover?.id || '';
  const focus = hovered.startsWith(id + '.') ? rows[Number(hovered.slice(id.length + 1))] : undefined;
  G.fill(x, y, w, head - 1, 'g3');
  K.elide('dz.t1788', x + 4, y + 7, opX-10, 'STEP', 'g13', 'small');
  K.elide('dz.t1789', x + opX, y + 7, argX-opX-2, formula ? 'OUT' : 'OPCODE', 'white', 'small');
  if (steps || origin) K.elide('dz.t1790', x + scopeX, y + 7, 30, origin ? 'SPL' : 'EACH', 'white', 'small');
  K.elide('dz.t1791', x + argX, y + 7, w-argX-4, formula ? 'EXPRESSION' : 'OPERANDS', 'white', 'small');
  if (origin && (follow.line !== origin.active || follow.program !== p)) {
    if (follow.program !== p && !origin.active) follow.scroll.v = 0;
    follow.program = p;
    follow.line = origin.active;
    const at = rows.findIndex(row => row.line === origin.active && origin.active > 0);
    const visible = Math.floor((h-head-1)/rowH);
    if (at >= 0 && (at < follow.scroll.v || at >= follow.scroll.v + visible))
      follow.scroll.v = Math.max(0,at - 1);
  }
  K.list(id, x, y + head, w, h - head, { n: rows.length, rowH, plain: true, sel: -1, scroll:origin ? follow.scroll : undefined,
    click:i=>{ if (rows[i].line) origin?.jump(rows[i].line); },
    cmd: 'view.scroll', tip: i => {
      const row = rows[i], from = row.item.sources.map(k => data[k].address);
      return row.tip + (from.length ? '   From ' + from.join(', ') : '');
    },
    draw: (i, rx, ry, rw, rh, hover) => {
      const { item, index, text, part, line } = rows[i], cy = ry + rh / 2;
      const boundary = item.op === 'SAMPLE' || item.op === 'END';
      const source = focus?.item.sources.includes(index);
      const consumer = focus && item.sources.includes(focus.index);
      G.fill(rx, ry, rw, rh, hover || focus?.index === index ? 'g11' : boundary ? 'g12' : index % 2 ? 'paper2' : 'paper');
      G.fill(rx + opX - 6, ry, item.nested || boundary ? 2 : 1, rh, item.nested || boundary ? 'select' : 'g10');
      if (source || consumer) G.fill(rx, ry, opX - 8, rh, source ? 'amber' : 'play');
      if (!part) {
        if (line) {
          if (line === origin?.active) G.fill(rx + scopeX - 3, ry, 32, rh, 'amber');
          K.elide('dz.t1818', rx + scopeX, cy, 30, String(line), line === origin?.active ? 'ink' : 'g5', 'ui');
        }
        const scope = steps?.[index]?.scope;
        if (scope) K.elide('dz.t1821', rx + scopeX, cy, 30, scope, scope==='PIXEL'?'ink':'g5', 'small');
        G.rtext(rx + opX - 10, cy, item.address, source || consumer ? 'ink' : 'g5', 'ui');
        K.elide('dz.t1823', rx + opX, cy, argX-opX-2, item.op, boundary ? 'ink' : 'select', G.tw(item.op, 'ui') <= argX - opX - 4 ? 'ui' : 'small');
      }
      K.elide('dz.t1825', rx + argX, cy, room, text, 'ink', G.tw(text,'ui')<=room?'ui':'small');
    } });
}
/** lines to read in a panel, scrolled when they are more than it shows (wrapped to its width, never cut): a program's
 * listing, a design as written. head: drawn over them, its height
 * @param {string} id @param {string} title @param {string} icon @param {string[] | MicroProg | null} content @param {number} x @param {number} y @param {number} w @param {number} h
 * @param {Colour} ink @param {number} [headH] @param {(r: Rect) => void} [head] @returns {Rect} */
function readPanel(id, title, icon, content, x, y, w, h, ink, headH = 0, head) {
  const r = K.panel(x, y, w, h, title, { icon });
  if (head) head(r);
  const ly = r.y + headH, lh = r.y + r.h - ly;
  if (lh < 30) return r;
  if (content && !Array.isArray(content) && !content.error) {
    instructionTable(id, content, r.x, ly, r.w, lh);
    return r;
  }
  const lines = Array.isArray(content) ? content : content?.error ? [content.error] : [];
  const rows = lines.flatMap(l => { const pad = (/^\s*/.exec(l) || [''])[0]; return G.wrap(l.trim(), r.w - K.SB() - 8 - G.tw(pad, 'small'), 'small').map(t => pad + t); });
  K.list(id, r.x, ly, r.w, lh, { n: rows.length, rowH: 10, plain: true, sel: -1, cmd: 'view.scroll', tip: () => 'Scroll',
    draw: (i, rx, ry, rw, rh) => K.elide('dz.t1844', rx + 3, ry + rh / 2, rw-6, rows[i], ink, 'small') });
  return r;
}
/** the four knobs (or eight) a design names, two to a row @param {MicroProg | null} p @param {number} x @param {number} y @param {number} w @param {number} n @param {string} d */
function knobsPanel(p, x, y, w, n, d) {
  const kp = K.panel(x, y, w, (n / 2) * 20 + 28, 'KNOBS', { icon: 'pMix' }), knobs = (p && p.knobs) || [];
  for (let k = 0; k < n; ++k) K.button('dz.k' + k, kp.x + (k % 2) * (kp.w / 2), kp.y + Math.floor(k / 2) * 20, kp.w / 2 - 2, 18, { cmd: 'design.knob', args: { k }, label: (k + 1) + ' ' + (knobs[k] || d + (k + 1)), icon: null });
  return (n / 2) * 20 + 28;
}
/** @param {MicroProg} p @param {number} x @param {number} y @param {number} w @param {EffectTarget | undefined} active */
function liveEffect(p, x, y, w, active) {
  const face = V.effectFace(p);
  if (!active || !face) return 0;
  const {where, item} = active;
  const meter = face.meter && where.t != null && where.pad == null;
  const rows = V.faceRows(face.controls, face.controls.map((_, k) => k));
  const groups = rows.filter(r => r.heading).length;
  const headings = rows.length * 20 + groups * 14 <= 320;
  const inputB = MC.readsSide(p);
  const height = 52 + (inputB ? 20 : 0) + rows.length * 20 + (headings ? groups * 14 : 0);
  const title = face.title || p.name;
  const own = where.g != null ? V.GROUP_COL[where.g % 2] : G.TRACK[U.track % 8];
  const panel = K.panel(x, y, w, height, G.fit(title, w - 56, 'ui'), { icon: 'pMix', own });
  const on = item.on !== 0;
  if (meter) K.meter(panel.x + panel.w - 72, panel.y + 5, 72, 8, insertLevel(U.track, where.slot)?.[4] || 0, { segs: 12 });
  K.button('dz.live.on', panel.x, panel.y, panel.w - (meter ? 80 : 0), 18, { cmd: 'insert.bypass', args: where,
    label: on ? 'EFFECT ON' : 'BYPASSED', on, col: 'play', tip: on ? 'Hear the track without this effect' : 'Hear the effect again' });
  let top = panel.y + 22;
  if (inputB) {
    V.keyRow(where, item, panel.x, top, panel.w);
    top += 20;
  }
  for (const { k, heading } of rows) {
    if (heading && headings) {
      K.label('dz.live.group' + k, panel.x, top + 6, panel.w, heading, 'g4', 'small'); top += 14;
    }
    const control = face.controls[k];
    const def = p.defaults?.[k] ?? 50;
    V.effectControl('dz.live.' + k, { x: panel.x, y: top, w: panel.w, h: 16 },
      control, { ...where, k }, def, own);
    top += 20;
  }
  return height;
}
/** @param {MicroProg | null} p @param {number} x @param {number} y @param {number} w @param {number} h @param {EffectTarget | undefined} active */
function side(p, x, y, w, h, active) {
  const at = nodeNow(p), n = at && at.n, more = K.isMore(MORE);
  const live = p?.tool === 'MUSIC EFFECT' && ((!p.graph && p.spl) || (!n && p.graph?.controls)) ? liveEffect(p, x, y, w, active) : 0;
  if (live) {
    if (more && h - live >= 80) microcodePanel(p, x, y + live + 10, w, h - live - 10);
    return;
  }
  let ky = y;
  if (at) { // the node picked: its settings (nothing picked, or nothing to set: no panel)
    const { T, rows, extra } = at, TOPH = 30 + rows * K.ROW + extra;
    const top = K.panel(x, y, w, TOPH, at.n.type, { icon: 'hand', right: at.rename ? 80 : 0 });
    if (at.rename) K.button('dz.renameKnob', x + w - 76, y + 3, 72, 14, { cmd: 'design.knob', args: { k: Math.round(at.n.p?.knob || 0) }, label: 'RENAME', font: 'small' });
    T.params.slice(0, 6).forEach((q, i) => {
      const yy = top.y + i * K.ROW, log = q[2] > 0 && q[3] / q[2] >= 100, fx = at.n.type === 'NATIVE' && q[0] === 'fx', nd = at.n;
      // (a native block's effect shows its name: room for the longest, SPONSOR DUCK)
      const vw = fx ? Math.ceil(Math.max(...MC.NATIVES.map((/** @type {[string, number]} */ e) => G.tw(e[0], 'ui')))) + 2 : 52;
      K.slider('dz.q' + i, top.x, yy, top.w, K.H, C.bind('design.param', { id: nd.id, name: q[0] }, { label: nd.slider?.[0] || q[0].toUpperCase(), lw: nd.slider ? 86 : 54, vw, min: nd.slider?.[1] ?? q[2], max: nd.slider?.[2] ?? q[3], def: q[1], typed: true,
        step: nd.slider || Number.isInteger(q[1]) && q[3] - q[2] <= 16 || fx ? 1 : undefined,
        fmt: (/** @type {number} */ v) => fx ? (MC.NATIVES[Math.round(v)] || ['?'])[0] : Math.abs(v) >= 1000 ? (v / 1000).toFixed(1) + 'K' : String(+(+v).toPrecision(3)), curve: log ? 'log' : undefined }));
    });
    const fy = top.y + rows * K.ROW;
    // a formula: written here, in the module (roadmap 5). Return or a click away keeps it: one undo step
    if (at.n.type === 'EXPR') {
      const nd = at.n;
      K.textField('dz.formula', top.x, fy + 2, top.w, K.H, { cmd: 'design.formula', font: 'small', max: 200, upper: true,
        tip: 'Write the formula over A, B and K1 to K4',
        get: () => String(/** @type {any} */ (nd).f || ''), set: (/** @type {string} */ v) => { C.exec('design.formula', { id: nd.id, value: v }); } });
    }
    // a block of yours: delete it from your blocks (this design keeps its copy)
    if (at.yours) K.button('dz.blockDel', top.x, fy + 2, 120, K.H, { cmd: 'design.block.remove', args: { name: at.n.block.name }, label: 'DELETE BLOCK', icon: 'trash' });
    ky = y + TOPH + 10;
  }
  if (pic()) { side2(p, x, ky, w, y + h - ky); return; }
  if (mang()) { side3(p, x, ky, w, y + h - ky); return; }
  if (voc()) { side4(p, x, ky, w, y + h - ky); return; }
  if (!more) return; // (the knobs' names and the microcode: under MORE)
  const ly = ky + knobsPanel(p, x, ky, w, 2 * Math.ceil(A.designKnobs(p && p.graph) / 2), 'P') + 10; // (spec 72: four to sixteen)
  microcodePanel(p, x, ly, w, y + h - ly);
}
/** @param {MicroProg | null} p @param {number} x @param {number} ly @param {number} w @param {number} height */
function microcodePanel(p, x, ly, w, height) {
  const cost = p ? p.cost || 0 : 0, load = p && M.dspLoad ? M.dspLoad(M.song).load : 0;
  readPanel('dz.code', 'MICROCODE', 'mMEMORY', p, x, ly, w, height, p && p.error ? 'rec' : 'ink', p ? 34 : 0, p ? lp => {
    K.label('dz.cost', lp.x, lp.y + 6, lp.w, p.error ? 'ERROR' : cost + ' CYCLES  ·  ' + (p.code || []).length + ' STEPS', p.error ? 'rec' : 'ink', 'small');
    K.meter(lp.x, lp.y + 14, lp.w, 4, Math.min(1, cost / MC.CAPACITY), { bg: 'g8', pad: 0 });
    K.label('dz.load', lp.x, lp.y + 26, lp.w, 'DSP ' + Math.round(100 * load / (M.DSP_CAPACITY || 1536)) + '%', 'g5', 'small'); } : undefined);
}

// ======================================================================= a picture design (43.20): its look, its settings, its price
const PV = { w: 80, h: 50 };
/** @type {{ key: string, cv: { canvas: HTMLCanvasElement, put: (b: Uint8Array) => void } | null, at: number }} */
const pv = { key: '', cv: null, at: -1 };
// The test card gives effects a full wheel of input colours.
const hue = (/** @type {number} */ i) => { const h = (i & 255) / 256 * 6, f = h - Math.floor(h), q = 1 - f, k = Math.floor(h) % 6;
  return /** @type {[number, number, number]} */ ([[1, f, 0], [q, 1, 0], [0, 1, f], [0, q, 1], [f, 0, 1], [1, 0, q]][k].map(v => Math.round(40 + v * 215))); };
/** what it draws, sampled across the active display by the core's
 * interpreter: a source in its chip palette, an effect over a test card, a wipe as its ramp in greys
 * @param {MicroProg} p @param {number} x @param {number} y @param {number} w @param {number} h */
function preview(p, x, y, w, h) {
  const PX = window.S88Pix;
  if (!pv.cv) pv.cv = G.rgbaCanvas(PV.w, PV.h);
  if (!pv.cv || !p.px || !p.px.length || p.error) { G.fill(x, y, w, h, 'black'); return; }
  const moves = p.px.some(q => PX.OPS[q[0]][0] === 'IN' && [2, 3].includes(q[4] || 0)), t = moves ? Math.floor(Date.now() / 100) : 0;
  const vid = A.vid, ch = vid.ui().sel, channel = vid.chan(M.song, ch), knobs = vid.knobs(M.song, ch);
  Object.assign(knobs,PX.starts(p));
  const readsWipe = p.px.some(q=>PX.OPS[q[0]][0]==='WIPE');
  if (readsWipe && !vid.ready() && vid.state!=='NONE') vid.load();
  const key = JSON.stringify([p.px, p.kind, p.pal, p.black, t, knobs, channel.speed, channel.seed, vid.W, vid.H, readsWipe && vid.ready()]);
  if (key !== pv.key) {
    pv.key = key;
    const lut = p.kind === 'GEN' ? PX.palette(p.pal || 0, channel.seed) : null;
    const box = PX.OPS[p.px[p.px.length-1][0]][0] === 'BOX2';
    const b = new Uint8Array(PV.w * PV.h * 4), card = (/** @type {number} */ sx, /** @type {number} */ sy) => ((sx >> 5) + (sy >> 5)) & 1 ? (sx * 255 / vid.W) | 0 : 128 + ((sy * 127 / vid.H) | 0);
    const ctx = { t: t * 3, k: knobs, speed: channel.speed, seed: channel.seed, w: vid.W, h: vid.H, src: card, wipe:ramp };
    for (let j = 0; j < PV.h; ++j) for (let i = 0; i < PV.w; ++i) {
      const v = PX.run(p, ctx, Math.floor(i*vid.W/PV.w), Math.floor(j*vid.H/PV.h)), o = (j * PV.w + i) * 4;
      if (p.kind === 'WIPE') { const g = Math.max(0, Math.min(255, v)); b[o] = b[o + 1] = b[o + 2] = g; }
      else if (box) {
        const colours = [hue(v), hue(v >>> 8), hue(v >>> 16), hue(v >>> 24)];
        for (let k=0; k<3; ++k) b[o+k] = Math.round(colours.reduce((sum,c)=>sum+c[k],0)/4);
      } else { const c = p.black && !(v & 255) ? [0,0,0] : lut ? lut[v & 255] : hue(v); b[o] = c[0]; b[o + 1] = c[1]; b[o + 2] = c[2]; }
      b[o + 3] = 255;
    }
    pv.cv.put(b);
  }
  G.image(pv.cv.canvas, x, y, w, h);
}
// Map screen coordinates to the same cached 64 x 40 ramp used by the chooser.
function ramp(/** @type {number} */ id, /** @type {number} */ sx, /** @type {number} */ sy) {
  const vid=A.vid, r=vid.ramp(id);
  if (!r) return 0;
  const x=Math.floor(sx*vid.ICON_W/vid.W), y=Math.floor(sy*vid.ICON_H/vid.H);
  return r[y*vid.ICON_W+x];
}
/** @param {MicroProg | null} p @param {number} x @param {number} y @param {number} w */
function picturePanel(p, x, y, w) {
  const wipe = A.designTool() === 'WIPE', ph = Math.round((w - 8) * 5 / 8) + 30;
  const vid = A.vid, ch = vid.ui().sel, c = vid.chan(M.song, ch);
  const linked = p && !p.error && !wipe && (p.kind === 'GEN' ? c.gen === 'USER' && c.prog === U.design.prog : c.fx === U.design.prog);
  if (linked) {
    if (!vid.ready() && vid.state !== 'NONE') vid.load();
    if (vid.ready()) vid.pump(K.now());
  }
  const frame = linked && vid.canvas();
  const title = wipe ? 'WIPE MAP' : frame ? 'OUTPUT   CH ' + (ch + 1) : p?.kind === 'FX' ? 'TEST CARD' : 'PREVIEW';
  const pp = K.panel(x, y, w, ph, title, { icon: 'pMix' });
  if (!wipe && p?.kind === 'GEN' && p.graph)
    K.pick('dz.palette',x+w-88,y+3,84,14,C.bind('design.palette',{}, {label:'',lw:0,menuW:120}));
  if (frame) G.image(frame, pp.x, pp.y, pp.w, pp.h - 4);
  else if (p) preview(p, pp.x, pp.y, pp.w, pp.h - 4);
  else G.fill(pp.x, pp.y, pp.w, pp.h - 4, 'black');
  return { linked, ch, wipe, ph };
}
/** @param {MicroProg | null} p @param {number} x @param {number} y @param {number} w @param {number} h */
function side2(p, x, y, w, h) {
  const { linked, ch, wipe, ph } = picturePanel(p, x, y, w);
  let yy = y + ph + 10;
  const used = new Set((p?.px || []).filter(q => q[0] === 1 && q[4] >= 8 && q[4] < 16).map(q => q[4] - 8));
  if (linked && used.size) {
    const list = A.vid.knobList(M.song, ch);
    const rows = V.faceRows(p?.graph?.controls || {}, [...used]);
    const groups = rows.filter(r => r.heading).length;
    const headings = yy + 26 + used.size * K.ROW + groups * 14 <= y + h;
    const hh = 26 + used.size * K.ROW + (headings ? groups * 14 : 0);
    const panel = K.panel(x, yy, w, hh, 'CHANNEL ' + (ch + 1), { icon: 'pMix' });
    let top = panel.y;
    for (const { k: j, heading } of rows) {
      if (heading && headings) { K.label('dz.pixel.group' + j, panel.x, top + 6, panel.w, heading, 'g4', 'small'); top += 14; }
      const d = list[j], label = p.knobs?.[j] || 'K' + (j + 1);
      K.button('dz.k' + j, panel.x, top, 22, 18, { cmd: 'design.knob', args: { k: j }, label: '', tip: 'Rename ' + label });
      const r = { x: panel.x + 26, y: top, w: panel.w - 26, h: K.H };
      if (d?.opts) K.pick('dz.pixel.' + j, r.x, r.y, r.w, r.h, C.bind('vid.knob', { ch, j }, { label, lw: 78, opts: d.opts }));
      else V.pixelControl('dz.pixel.' + j, r, ch, j, label);
      top += K.ROW;
    }
    yy += hh + 10;
  } else if (!wipe && !linked && K.isMore(MORE)) yy += knobsPanel(p, x, yy, w, 8, 'K') + 10;
  if (!p || !K.isMore(MORE) || y + h - yy < 64) return;
  const cost = p ? A.designCost(p) : 0;
  readPanel('dz.code', 'MICROCODE', 'mMEMORY', p, x, yy, w, y + h - yy, p && p.error ? 'rec' : 'ink', p ? 22 : 0, p ? lp => {
    K.label('dz.cost', lp.x, lp.y + 6, lp.w, p.error ? 'ERROR' : cost + ' / 8 CYCLES  ·  ' + (p.px || []).length + ' STEPS', p.error ? 'rec' : 'ink', 'small');
    K.meter(lp.x, lp.y + 14, lp.w, 4, Math.min(1, cost / 8), { bg: 'g8', pad: 0 }); } : undefined);
}

// ======================================================================= a mangle (section 49, MANGLER DESIGN): a bar through it
/** the bar it is shown on: the first sixteen steps of the pattern in front (a changer), or none (a maker); the song's key
 * and scale, the key's own chord (major or minor as the scale's third). In grey what goes in, in amber what comes out.
 * @param {MicroProg} p @param {number} x @param {number} y @param {number} w @param {number} h */
function bar(p, x, y, w, h) {
  G.fill(x, y, w, h, 'black');
  const NT = window.S88Note, s = M.song, tr = s.tracks[U.track] || s.tracks[0], pat = tr && tr.patterns ? tr.patterns[0] : null;
  const sc = (M.SCALES && M.SCALES[s.scale]) || [0, 2, 4, 5, 7, 9, 11], key = (s.key | 0) % 12, chord = { root: key, tones: sc.includes(3) ? [0, 3, 7] : [0, 4, 7] };
  const k = [0, 1, 2, 3].map(j => (p.defaults || [64, 64, 64, 64])[j] | 0), gen = p.kind === 'GEN';
  const ins = gen || !pat ? [] : pat.notes.filter(n => n.s < 16).slice().sort((a, b) => a.s - b.s || a.n - b.n);
  /** @type {{ s: number, n: number, l: number, v: number }[]} */ const outs = [];
  if (!p.error && p.nm && p.nm.length) {
    // (each note's copies: the program again for each an EMIT asks for)
    const got = (/** @type {number} */ s0, /** @type {number[][]} */ l) => l.forEach(o => { if (o[0] >= 0 && o[0] <= 127 && o[1] >= 1) outs.push({ s: Math.max(0, s0 + o[2] / 12), n: o[0], l: Math.max(1, o[3]) / 12, v: Math.min(127, o[1]) }); });
    if (gen) for (let st = 0; st < 16; ++st) got(st, NT.notes(p, [-1, 0, st * 12, 12, st, 16, 0, 16, key, 0].concat(k), NT.hash32(st, 0x47454E), key, sc, chord));
    else ins.forEach((n, i) => got(n.s, NT.notes(p, [n.n, n.v || 100, Math.round(n.s * 12), Math.round((n.l || 1) * 12), i, ins.length, 0, 16, key, n.a ? 1 : 0].concat(k), NT.hash32(Math.round(n.s * 12) * 131 + n.n, i), key, sc, chord)));
  }
  const all = ins.concat(outs); if (!all.length) { K.elide('dz.t2054', x + 6, y + h / 2, w-12, 'NO NOTES', 'g5', 'small'); return; }
  let lo = Math.min(...all.map(n => n.n)), hi = Math.max(...all.map(n => n.n)); if (hi - lo < 12) { lo -= 6; hi = lo + 12; }
  const sx = w / 16, ry = (h - 4) / (hi - lo + 1);
  for (let b = 0; b <= 16; b += 4) G.fill(x + b * sx, y, 1, h, 'g3');
  const put = (/** @type {{ s: number, n: number, l?: number }} */ n, /** @type {string} */ col) => G.fill(x + n.s * sx, y + 2 + (hi - n.n) * ry, Math.max(2, (n.l || 1) * sx - 1), Math.max(2, ry - 1), col);
  ins.forEach(n => put(n, 'g5')); outs.forEach(n => put(n, 'amber'));
}
// a mangle's block of formulas (as its script wrote it, comments too, where one did), its lines wrapped to the panel (kept until the patch changes)
/** @type {WeakMap<object, { w: number, name: string, spl?: string, lines: string[] }>} */
const written = new WeakMap();
/** @param {MicroProg} p @param {number} w */
function asWritten(p, w) {
  const g = /** @type {MicroGraph} */ (p.graph), had = written.get(g); if (had && had.w === w && had.name === p.name && had.spl === p.spl) return had.lines;
  const lines = (p.spl ? p.spl.split('\n') : window.S88Mangle.text(g, p.name, '', p.defaults)).flatMap(l => G.wrap(l.trim(), w - 16, 'small').map((t, i) => (l.startsWith(' ') ? (i ? '    ' : '  ') : '') + t));
  written.set(g, { w, name: p.name, spl: p.spl, lines }); return lines;
}
/** @param {MicroProg | null} p @param {number} x @param {number} y @param {number} w @param {number} h */
function side3(p, x, y, w, h) {
  const ph = 76, pp = K.panel(x, y, w, ph, 'PREVIEW', { icon: 'pMangle' });
  if (p) bar(p, pp.x, pp.y, pp.w, pp.h - 4); else G.fill(pp.x, pp.y, pp.w, pp.h - 4, 'black');
  let yy = y + ph + 10;
  const more = K.isMore(MORE);
  if (more) yy += knobsPanel(p, x, yy, w, 4, 'K') + 10;
  // the patch as it is written in SPL (spec 55: a `mangle` block of formulas, S88Mangle.text), scrolled; EDIT opens it
  const script = p && p.graph ? asWritten(p, w - 16) : [], n = p ? (p.nm || []).length : 0, rest = y + h - yy;
  const sh = !script.length ? 0 : more ? Math.max(0, Math.min(rest - 124, Math.round(rest * 0.62), 56 + script.length * 10)) : Math.min(rest, 56 + script.length * 10);
  if (sh) { readPanel('dz.spl', 'SPL', 'studyCode', script, x, yy, w, sh, 'ink', 22, r => K.button('dz.edit', r.x, r.y, 60, 18, { cmd: 'design.view', args: { value: 2 }, label: 'EDIT', icon: null })); yy += sh + 10; }
  if (!p || !more) return;
  readPanel('dz.code', 'MICROCODE', 'mMEMORY', p, x, yy, w, y + h - yy, p && p.error ? 'rec' : 'ink', p ? 22 : 0, p ? lp => {
    K.label('dz.cost', lp.x, lp.y + 6, lp.w, p.error ? 'ERROR' : n + ' / ' + window.S88Note.MAX + ' STEPS', p.error ? 'rec' : 'ink', 'small');
    K.meter(lp.x, lp.y + 14, lp.w, 4, Math.min(1, n / window.S88Note.MAX), { bg: 'g8', pad: 0 }); } : undefined);
}
// ======================================================================= a voice (section 49, VOICE DESIGN): its wave
/** @type {WeakMap<MicroProg,Float32Array[]>} */
const prints=new WeakMap();
const wv = { key: '', fr: /** @type {Float32Array[]} */ ([]) }; // (the frames, printed again when the design changes)
/** its frames as they print, drawn over each other (the first in grey, those between darker, the last in amber)
 * @param {MicroProg} p @param {number} x @param {number} y @param {number} w @param {number} h */
function wave(p, x, y, w, h) {
  G.fill(x, y, w, h, 'black');
  const key = JSON.stringify(p.wave || null) + JSON.stringify(p.defaults || []) + (p.error || '');
  if (key !== wv.key) { wv.key = key; wv.fr = A.designVoiceFrames(p); }
  const fr = wv.fr, mid = y + h / 2, amp = h / 2 - 3;
  G.fill(x, mid, w, 1, 'g3');
  if (!fr.length) { K.elide('dz.t2096', x + 6, mid - 8, w-12, p.error ? 'ERROR' : 'NO WAVE', 'g5', 'small'); return; }
  fr.forEach((f, k) => {
    const col = fr.length === 1 || k === fr.length - 1 ? 'amber' : k === 0 ? 'g6' : 'g4';
    if (fr.length > 1 && k > 0 && k < fr.length - 1 && k % 3) return; // (every third between: enough to see it move)
    for (let i = 0; i < w - 1; ++i) {
      const a = f[Math.floor(i / w * 256)], b = f[Math.floor((i + 1) / w * 256)], ya = mid - a * amp, yb = mid - b * amp;
      G.fill(x + i, Math.min(ya, yb), 1, Math.max(1, Math.abs(yb - ya)), col);
    }
  });
}
/** @param {MicroProg | null} p @param {number} x @param {number} y @param {number} w @param {number} h */
function side4(p, x, y, w, h) {
  if (p?.wave && !p.error && ![0,1,2,3].some(k=>A.liveDesignOf(k)===p)) {
    const frames=prints.get(p) || A.designVoiceFrames(p);
    prints.set(p,frames);
    const d=A.testSound.voice={program:p,frames};
    const rows=V.voiceSettings(d);
    const bh=rows.length*22+rows.filter(o=>o.heading).length*14;
    const scope=clamp(h-bh-(U.design.foldCode?90:174),60,210);
    const ph=scope+bh+56;
    const box=K.panel(x,y,w,ph,'WAVE  /  HARMONICS',{icon:'pSound'});
    K.button('dz.voice.hear',x+w-66,y+3,62,14,{cmd:'design.signal',args:{n:60},label:'HEAR',icon:'speaker',font:'small',
      tip:'Play middle C. The keyboard below plays this voice.'});
    V.voiceScope(d,box.x,box.y,box.w,scope);
    let at=box.y+scope+4;
    for (const {k,heading,control,value} of rows) {
      if (heading) {
        K.label('dz.group.'+k,box.x,at+6,box.w,heading,'g4','small');
        at+=14;
      }
      V.draftControl('dz.s'+k,{x:box.x,y:at,w:box.w,h:20},control,k,value,k?50:0,'design.setting');
      at+=22;
    }
    K.elide('dz.keys',box.x,at+10,box.w,'Play the keys below. Hold sustains.','ink','small');
    const cy=y+ph+6;
    if (!U.design.foldCode) readPanel('dz.code','MICROCODE','mMEMORY',p,x,cy,w,y+h-cy,'ink');
    foldCode(x,cy,w,p.cost||0);
    return;
  }
  const ph = 100, pp = K.panel(x, y, w, ph, 'WAVE', { icon: 'pSound' });
  if (p) wave(p, pp.x, pp.y, pp.w, pp.h - 4); else G.fill(pp.x, pp.y, pp.w, pp.h - 4, 'black');
  let yy = y + ph + 10;
  const kLive = p ? [U.op, 0, 1, 2, 3].find(k => A.liveDesignOf(k) === p && A.patch()?.ops[k]?.live) : undefined;
  const rows = kLive == null ? [] : V.faceRows(p?.graph?.controls || {}, [0, ...V.voiceKnobs(kLive)]);
  const controlsH = kLive == null ? 124 : 32 + 22 * rows.length + 14 * rows.filter(r => r.heading).length;
  if (kLive != null) {
    const panel = K.panel(x, yy, w, controlsH, 'LIVE   OPERATOR ' + 'ABCD'[kLive], { icon: 'pSound' });
    V.voiceFace('dz.voice', kLive, panel.x, panel.y, panel.w, G.TRACK[U.track % 8], false);
  } else {
    const kp = K.panel(x, yy, w, 5 * 20 + 24, 'KNOBS', { icon: 'pSound' });
    const knobs = (p && p.knobs) || ['SHAPE', 'K2', 'K3', 'K4'];
    for (let k = 0; k < 4; ++k) K.button('dz.k' + k, kp.x + (k % 2) * (kp.w / 2), kp.y + Math.floor(k / 2) * 20, kp.w / 2 - 2, 18, { cmd: 'design.knob', args: { k }, label: (k + 1) + ' ' + (knobs[k] || 'K' + (k + 1)), icon: null });
    for (let k = 1; k < 4; ++k) K.slider('dz.s' + k, kp.x, kp.y + 40 + (k - 1) * 20, kp.w, 18, C.bind('design.setting', { k }, { label: knobs[k] || 'K' + (k + 1), lw: 54, vw: 30, min: 0, max: 100, step: 1, typed: true }));
  }
  yy += controlsH + 10;
  const n = p && p.wave ? p.wave.code.length : 0;
  if (!p || !K.isMore(MORE)) return;
  readPanel('dz.code', 'MICROCODE', 'mMEMORY', p, x, yy, w, y + h - yy, p && p.error ? 'rec' : 'ink', p ? 14 : 0, p ? lp => {
    K.label('dz.cost', lp.x, lp.y + 6, lp.w, p.error ? 'ERROR' : n + ' STEPS  ·  ' + (p.graph && MC.readsShape(p.graph) ? '16 FRAMES' : '1 FRAME'), p.error ? 'rec' : 'ink', 'small'); } : undefined);
}
})();
