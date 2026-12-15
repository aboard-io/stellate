// The playable controls shared by Design and the pages that use each program.
(function () {
'use strict';
const V = window.S88V, G = window.S88G, K = window.S88K, A = window.S88App, C = window.S88C;
/** @type {WeakMap<MicroProg, {source: string, face: EffectFace | null, read: S88EffectRead | null}>} */
const cache = new WeakMap();
/** an SPL program read once for each source: its face, and the read a picture is measured from @param {MicroProg} p */
const readOf = p => {
  const prior = cache.get(p);
  if (prior?.source === p.spl) return prior;
  let read = null;
  try { read = window.S88Effect.from(A.designText(p)); }
  catch { /* Legacy programs can still use the generic controls. */ }
  const got = { source: String(p.spl), face: read ? read.face : null, read };
  cache.set(p, got);
  return got;
};
V.effectFace = p => {
  if (p?.tool !== 'MUSIC EFFECT') return null;
  if (p.graph?.controls) {
    const controls = p.graph.controls;
    return { title: p.name, meter: false, controls: (p.knobs || []).map((label, i) =>
      controls[i] || { label, tip: '', scale: 'linear', low: 0, high: 100, unit: '' }) };
  }
  if (!p.spl) return A.studioFace(p);
  return readOf(p).face;
};
// (an SPL effect's read, for its picture: S88Effect.probe runs its program)
V.effectRead = p => p?.tool === 'MUSIC EFFECT' && p.spl && !p.graph?.controls ? readOf(p).read : null;
// Scripts keep numeric units for copying. A played pitch reads like the
// test key, with the offset in cents for in-between knob positions.
V.faceValue = (c,value,max) => {
  const position=c.scale==='choice'?Math.round(100*Math.round(value/max*(c.high-c.low))/(c.high-c.low)):value*100/max;
  const mark=c.marks?.[position];
  if (mark) return mark;
  if (c.unit==='beat') {
    const beats=window.S88Spl.controlNumber(c,value/max);
    if (beats>0 && beats<1 && Number.isInteger(1/beats)) return '1/'+(1/beats)+' beat';
    return beats+(beats===1?' beat':' beats');
  }
  if (c.unit==='MIDI') {
    const pitch=window.S88Spl.controlNumber(c,value/max);
    const note=Math.round(pitch), cents=Math.round((pitch-note)*100);
    if (note>=0 && note<=127) return A.noteName(note)+(cents?(cents>0?'+':'')+cents+'c':'');
  }
  return A.faceValue(c,value,max);
};
const display=V.faceValue;
// Rearrange the view only. Knob numbers still address the original signal and automation.
V.faceRows = (controls, keys) => {
  /** @type {Map<string, number[]>} */ const groups = new Map();
  const rank = (/** @type {number} */ k) => controls[k]?.order ?? 100 + k;
  for (const k of keys.slice().sort((a, b) => rank(a) - rank(b))) {
    const name = controls[k]?.group || '';
    const members = groups.get(name) || [];
    members.push(k); groups.set(name, members);
  }
  return [...groups].flatMap(([name, members]) => members.map((k, i) => ({ k, heading: i ? '' : name })));
};
V.draftControl = (id,r,c,j,value,def,cmd='spl.picture') => {
  const args=cmd==='spl.picture'?{j}:{k:j};
  const binding={cmd,args,get:()=>value,
    set:(/** @type {number} */ value)=>C.exec(cmd,{...args,value})};
  drawControl(id,r,c,binding,cmd==='spl.picture'?255:100,def,'select');
};
V.effectControl = (id, r, c, where, def, col) => {
  drawControl(id, r, c, C.bind('insert.param', where), 100, def, col);
};
/** @param {string} id @param {Rect} r @param {FaceControl} c
 * @param {Pick<CommandBinding, 'cmd' | 'args' | 'get'>} binding
 * @param {number} max @param {number} def @param {Colour} col */
function drawControl(id, r, c, binding, max, def, col) {
  const { x, y, w, h } = r;
  const tip = (c.group ? c.group + ' · ' : '') + (c.tip || 'Adjust ' + c.label);
  if (c.scale === 'switch') {
    const on = binding.get() >= max / 2, state = on ? ' ON' : ' OFF';
    K.button(id, x, y, w, h, { cmd: binding.cmd, args: { ...binding.args, value: on ? 0 : max },
      on, col, tip, icon: null, label: G.fit(c.label, w - 12 - G.tw(state, 'ui'), 'ui') + state });
    return;
  }
  if (w < 170 && binding.cmd === 'insert.param') {
    K.slider(id, x, y, w, h, Object.assign(binding, {
      inside: true, label: c.label, min: 0, max, def, step: 1, col, tip,
      fmt: (/** @type {number} */ v) => display(c, v, max)
    }));
    return;
  }
  const vw = Math.min(Math.floor(w * 0.36), c.unit === '%' ? 44 : c.unit ? 58 : 36);
  const lw = Math.min(84, G.tw(c.label, 'ui') + 8, Math.floor((w - vw) * 0.69));
  const raw = c.scale === 'linear' && c.low === 0 && c.high === max;
  K.slider(id, x, y, w, h, Object.assign(binding, {
    label: G.fit(c.label, lw - 6, 'ui'), lw, vw, min: 0, max, def, step: 1, typed: raw, col,
    fmt: (/** @type {number} */ v) => G.fit(display(c, v, max), vw - 2, 'ui'), tip
  }));
}
V.voiceKnobs = k => {
  const graph = A.liveDesignOf(k)?.graph;
  if (graph?.controls) return [1, 2, 3].filter(i => graph.controls?.[i]);
  return [1, 2, 3].filter(i => !graph || graph.nodes.some(n => n.type === 'KNOB' && Math.round(Number(n.p?.knob || 0)) === i));
};
V.voiceFace = (id, k, x, y, w, col, link) => {
  const name = A.liveDesignOf(k)?.knobs?.[0] || 'SHAPE';
  const lw = link ? 58 : 84;
  const controls = A.liveDesignOf(k)?.graph?.controls;
  const rows = V.faceRows(controls || {}, [0, ...V.voiceKnobs(k)]);
  let row = 0, top = y;
  for (const { k: n, heading } of rows) {
    if (!link && heading) {
      K.label(id + '.group' + n, x, top + 6, w, heading, 'g4', 'small'); top += 14;
    }
    const width = w - (link && !row ? 24 : 0);
    const key = id + (n ? '.rk' + n : '.pos');
    if (controls?.[n]) {
      const bind = n ? C.bind('op.rackKnob', { k, n }) : C.bind('op.value', { k, key: 'pos' });
      drawControl(key, { x, y: top, w: width, h: 18 }, controls[n], bind, n ? 100 : 127, n ? 50 : 0, col);
    } else if (!n) {
      K.slider(key, x, top, width, 18, A.soundParts.opBind(k, 'pos', {
        label: G.fit(name, lw - 5, 'ui'), lw, vw: 26, col, tip: 'Voice shape on operator ' + 'ABCD'[k] }));
    } else {
      const label = C.describe('op.rackKnob', { k, n }).label;
      K.slider(key, x, top, width, 18, Object.assign(C.bind('op.rackKnob', { k, n }),
        { label: G.fit(label, lw - 5, 'ui'), lw, vw: 26, col, tip: label + ' on every live instance of this voice' }));
    }
    row++; top += 22;
  }
  if (link) K.button(id + '.rack', x + w - 22, y, 22, 18, { cmd: 'op.rack', args: { k }, label: '', iconSize: 12 });
  return row;
};
V.pixelControl = (id, r, ch, j, label) => {
  const d = A.vid.knobList(window.S88.song, ch)[j];
  if (d?.control) return drawControl(id, r, { ...d.control, tip: d.tip }, C.bind('vid.knob', { ch, j }), 255, d.control.start ?? 0, 'select');
  const lw = Math.min(80, Math.floor(r.w * 0.43));
  K.slider(id, r.x, r.y, r.w, r.h, C.bind('vid.knob', { ch, j },
    { min: 0, max: d?.max ?? 255, def: 0, step: 1, typed: true, label: G.fit(label, lw - 5, 'ui'), lw, vw: 26, col: 'select' }));
};
})();
