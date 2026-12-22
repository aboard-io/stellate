// STELLATE 88 — STELLATE RACK (Reason-Style Scrollable Eurorack Studio UI)
// Mounts into #sys-eurorack-stage inside SYS -> RACK.
// Features:
//   - Vertically scrollable rack with machined rails and distinct industrial colorways
//   - Launch trilogy: DRUM-88, POLY-SUB 88, MONO-32 + S88-MASTER
//   - Extensible + ADD MODULE: ACID BOX (patchable), BOOM BOX (patchable), or extra units
//   - FRONT | BACK: the controls, or every jack large. Both work by the keyboard: ui/kit/rack.js
//   - Live SVG catenary cable overlay pinned to .er-rack-inner so cables scroll smoothly
//   - Pointer-drag flat Bauhaus infosliders (zero <input type="range">)
//   - Click-to-patch & drag-to-patch between any OUT and IN jack, click cable to remove
//   - COMMIT TO SONG writes active rack patterns back into Stellate's live song
(function (root) {
'use strict';

const DSP = () => root.S88EurorackDsp;
const HW = () => root.S88HwControls;
const RK = () => root.S88RackKit;
const say = text => { if (root.S88Kit) root.S88Kit.announce(text); };
const titleOf = mod => { const s = DSP().MODULE_SPECS[mod.type], twins = state.rig ? state.rig.modules.filter(m => m.type === mod.type) : []; return s.title + (twins.length > 1 ? ' ' + (twins.indexOf(mod) + 1) : ''); };
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const state = {
  rig: null,
  audio: null,
  playing: false,
  selectedJack: null, // { modId, jackId, dir, sig }
  vpbJack: null,      // { modId, jackId, dir, sig, rect }
  vpbFilter: '',
  seqMenu: null,      // { modId, left, top }: MONO-32's sequencer menu
  seqClip: { cells: null },
  seqUndo: {},        // the sequence before each change, by module
  showPatchList: false,
  showCables: false,
  dragCable: null,    // { fromMod, fromJack, x, y }
  host: null,
  mountedEl: null,
  raf: 0,
  keyHandlerBound: false,
  scopeBuf: new Uint8Array(256),
  lastPreset: 'berlin',
  statusMsg: '',
  opener: '',         // what opened the window over the rack
  rove: null,
  scrollTop: 0,
};

function ensureRig() {
  if (!state.rig && DSP()) {
    state.rig = DSP().createRigFromPreset(state.lastPreset || 'berlin');
  }
  return state.rig;
}

function ensureAudio() {
  if (!state.audio && DSP()) {
    state.audio = DSP().createAudioEngine();
  }
  return state.audio;
}

function isJackPatched(rig, modId, jackId) {
  return rig.cables.some(c => (c.fromMod === modId && c.fromJack === jackId) || (c.toMod === modId && c.toJack === jackId));
}

function renderSlider(modId, def, val, extraCls) {
  const min = def.min, max = def.max;
  const pct = clamp(((Number(val) - min) / Math.max(0.0001, max - min)) * 100, 0, 100);
  const txt = DSP().formatParam(def, val);
  return `<div class="er-isl ${extraCls || ''}" role="slider" tabindex="0" aria-label="${esc(def.label)}" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${Number(val)}" data-er-isl="${esc(modId)}" data-er-param="${esc(def.id)}" data-er-min="${min}" data-er-max="${max}" data-er-step="${def.step}" data-er-def="${def.def}" title="${esc(def.label)}: ${esc(txt)} (drag, Shift: fine, dbl-click: reset)">
    <div class="er-isl-fill" style="width:${pct.toFixed(1)}%"></div>
    <span class="er-isl-lbl">${esc(def.label)}</span>
    <span class="er-isl-val">${esc(txt)}</span>
  </div>`;
}

function renderParamControl(mod, def) {
  const val = mod.params[def.id] ?? def.def;
  const hw = HW();
  if (def.fmt) {
    const txt = DSP().formatParam(def, val);
    if (hw && def.max === 1) {
      const offL = DSP().formatParam(def, 0);
      const onL = DSP().formatParam(def, 1);
      return hw.renderToggleHtml({
        skin: mod.type,
        label: def.label,
        name: titleOf(mod) + ' ' + def.label,
        on: Math.round(val) === 1,
        offLabel: offL,
        onLabel: onL,
        valueText: txt,
        attrs: { 'data-er-tog': mod.id, 'data-er-param': def.id },
      });
    }
    if (hw && def.max > 1) {
      const options = def.fmt === 'quant'
        ? DSP().QUANT_LABELS
        : Array.from({ length: def.max - def.min + 1 }, (_, i) => DSP().formatParam(def, def.min + i));
      return hw.renderSpinnerHtml({
        skin: mod.type,
        label: def.label,
        name: titleOf(mod) + ' ' + def.label,
        options,
        index: Math.round(val) - def.min,
        attrs: { 'data-er-tog': mod.id, 'data-er-param': def.id },
      });
    }
    return `<button type="button" class="er-toggle-btn" data-er-tog="${esc(mod.id)}" data-er-param="${esc(def.id)}" title="Click to cycle ${esc(def.label)}">
      <span>${esc(def.label)}</span><span class="er-tval">${esc(txt)}</span>
    </button>`;
  }
  if (hw) {
    // levels side by side are sliders, single settings knobs
    const draw = mod.type === 'master' && /^ch\d$/.test(def.id) ? hw.renderSliderHtml : hw.renderKnobHtml;
    return draw({
      skin: mod.type,
      size: 'md',
      label: def.label,
      name: titleOf(mod) + ' ' + def.label,
      min: def.min,
      max: def.max,
      step: def.step,
      value: val,
      def: def.def,
      valueText: DSP().formatParam(def, val),
      unit: def.unit,
      stepped: /^r[1-4]$/.test(def.id) || /^sub/.test(def.id),
      attrs: { 'data-er-mod': mod.id, 'data-er-param': def.id },
    });
  }
  return renderSlider(mod.id, def, val);
}

function renderSeqSlider(modId, kind, idx, label, min, max, val, defVal, skinId, name) {
  const hw = HW();
  if (hw) {
    return hw.renderSliderHtml({
      skin: skinId || 'dfam',
      size: 'sm',
      label,
      name: name || label,
      min,
      max,
      step: 1,
      value: val,
      def: defVal,
      valueText: String(Math.round(val)),
      attrs: { 'data-er-seq-isl': modId, 'data-er-seq-kind': kind, 'data-er-seq-idx': String(idx) },
    });
  }
  const pct = clamp(((Number(val) - min) / Math.max(0.0001, max - min)) * 100, 0, 100);
  return `<div class="er-isl er-vert-isl" role="slider" tabindex="0" aria-label="${esc(label)}" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${Number(val)}" data-er-seq-isl="${esc(modId)}" data-er-seq-kind="${esc(kind)}" data-er-seq-idx="${idx}" data-er-min="${min}" data-er-max="${max}" data-er-step="1" data-er-def="${defVal}" title="${esc(label)}: ${Math.round(val)}">
    <div class="er-isl-fill" style="width:${pct.toFixed(1)}%"></div>
    <span class="er-isl-lbl">${esc(label)}</span>
    <span class="er-isl-val">${Math.round(val)}</span>
  </div>`;
}

function cablesForJack(rig, modId, jackId) {
  return rig.cables.filter(c => (c.fromMod === modId && c.fromJack === jackId) || (c.toMod === modId && c.toJack === jackId));
}

function renderJack(rig, mod, j) {
  const conns = cablesForJack(rig, mod.id, j.id);
  const patched = conns.length > 0;
  const sel = (state.vpbJack && state.vpbJack.modId === mod.id && state.vpbJack.jackId === j.id)
    || (state.selectedJack && state.selectedJack.modId === mod.id && state.selectedJack.jackId === j.id);
  const cls = `er-jack-btn dir-${j.dir} sig-${j.sig}${patched ? ' is-patched' : ''}${sel ? ' is-selected' : ''}`;
  const sock = HW() ? HW().renderJackHtml({ skin: mod.type, sig: j.sig, patched }) : `<span class="er-jack-socket"></span>`;
  const name = titleOf(mod) + ' ' + j.label, ends = conns.map(c => { const out = c.fromMod === mod.id && c.fromJack === j.id, m = rig.modules.find(x => x.id === (out ? c.toMod : c.fromMod)), q = m && DSP().MODULE_SPECS[m.type].jacks.find(x => x.id === (out ? c.toJack : c.fromJack)); return m && q ? titleOf(m) + ' ' + q.label : ''; }).filter(Boolean);
  const what = { audio: 'sound', cv: 'control', trig: 'trigger' }[j.sig] + (j.dir === 'out' ? ' output' : ' input');
  return `<button type="button" class="${cls}" tabindex="-1" data-er-jack="${esc(mod.id)}:${esc(j.id)}" data-er-mod="${esc(mod.id)}" data-er-jid="${esc(j.id)}" data-er-dir="${j.dir}" data-er-sig="${j.sig}" aria-label="${esc(name)}, ${what}, ${ends.length ? (j.dir === 'out' ? 'to ' : 'from ') + esc(ends.join(' and ')) : 'free'}" title="${esc(name)}, ${what}${ends.length ? ', ' + (j.dir === 'out' ? 'to ' : 'from ') + esc(ends.join(' and ')) : ''}. Click for the list, or drag a cable.">
    ${sock}
    <span class="er-jack-lbl">${esc(j.label)}</span>
    ${patched ? `<span class="er-jack-cnt">${conns.length}</span>` : ''}
  </button>`;
}

function renderPatchbay(rig, mod, spec, isRear) {
  const ins = spec.jacks.filter(j => j.dir === 'in');
  const outs = spec.jacks.filter(j => j.dir === 'out');
  const side = (label, list) => `<div class="er-pb-title"><span>${label}</span></div><div class="er-jack-grid">${list.map(j => renderJack(rig, mod, j)).join('')}</div>`;
  return `<div class="${isRear ? 'er-mod-rear' : 'er-patchbay'}">${side('IN', ins)}${side('OUT', outs)}</div>`;
}

function renderMasterBody(rig, mod, spec) {
  const topParams = spec.params.slice(0, 6);
  const mixParams = spec.params.slice(6);
  return `<div class="er-mod-ctrl-col">
    <div class="er-master-top">
      <div class="er-param-grid">${topParams.map(p => renderParamControl(mod, p)).join('')}</div>
      <div class="er-scope-box">
        <div class="er-scope-lbl">SCOPE</div>
        <canvas id="er-scope-cvs" aria-hidden="true" class="er-scope-cvs" width="220" height="58"></canvas>
      </div>
    </div>
    <div class="er-seq-box">
      <div class="er-seq-hdr"><span>MIXER</span></div>
      <div class="er-param-grid">${mixParams.map(p => renderParamControl(mod, p)).join('')}</div>
    </div>
  </div>`;
}

function renderDfamBody(mod, spec) {
  const steps = mod.seq;
  const stepCols = steps.pitch.map((pv, i) => {
    const isNow = mod.step === i;
    const isOn = !!steps.on[i];
    return `<div class="er-step-col${isNow ? ' is-now' : ''}" data-er-step-col="${esc(mod.id)}:${i}">
      <button type="button" class="er-mini-btn${isOn ? ' active' : ''}" aria-pressed="${isOn}" aria-label="${esc(titleOf(mod))} step ${i + 1}" data-er-dfam-on="${esc(mod.id)}:${i}">${i + 1}</button>
      ${renderSeqSlider(mod.id, 'dfam_p', i, 'P', -12, 24, pv, 0, 'dfam', `${titleOf(mod)} step ${i + 1} pitch`)}
      ${renderSeqSlider(mod.id, 'dfam_v', i, 'V', 0, 127, steps.vel[i], 96, 'dfam', `${titleOf(mod)} step ${i + 1} velocity`)}
    </div>`;
  }).join('');
  return `<div class="er-mod-ctrl-col">
    <div class="er-param-grid">${spec.params.map(p => renderParamControl(mod, p)).join('')}</div>
    <div class="er-seq-box">
      <div class="er-seq-hdr"><span>STEPS: PITCH, VELOCITY</span></div>
      <div class="er-dfam-steps">${stepCols}</div>
    </div>
  </div>`;
}

function renderSubhBody(mod, spec) {
  const poly = DSP().stepPolyrhythm(mod, state.rig ? state.rig.tick : 0);
  const s1Html = mod.seq1.map((pv, i) => `<div class="er-step-col${mod.step === i ? ' is-now' : ''}" data-er-step-col="${esc(mod.id)}:s1:${i}">
    ${renderSeqSlider(mod.id, 'subh_s1', i, String(i + 1), -12, 12, pv, 0, 'subh', `${titleOf(mod)} sequence 1 step ${i + 1}`)}
  </div>`).join('');
  const s2Html = mod.seq2.map((pv, i) => `<div class="er-step-col${mod.step2 === i ? ' is-now' : ''}" data-er-step-col="${esc(mod.id)}:s2:${i}">
    ${renderSeqSlider(mod.id, 'subh_s2', i, String(i + 1), -12, 12, pv, 0, 'subh', `${titleOf(mod)} sequence 2 step ${i + 1}`)}
  </div>`).join('');
  const rCols = [0, 1, 2, 3].map(i => {
    const rId = 'r' + (i + 1);
    const pDef = spec.params.find(p => p.id === rId);
    const toS1 = mod.route.s1[i];
    const toS2 = mod.route.s2[i];
    return `<div class="er-rhythm-col">
      ${renderParamControl(mod, pDef)}
      <div class="er-route-row">
        <button type="button" class="er-route-btn${toS1 ? ' on' : ''}" aria-pressed="${toS1}" aria-label="${esc(titleOf(mod))} rhythm ${i + 1} moves sequence 1" data-er-subh-rt="${esc(mod.id)}:s1:${i}">→S1</button>
        <button type="button" class="er-route-btn${toS2 ? ' on' : ''}" aria-pressed="${toS2}" aria-label="${esc(titleOf(mod))} rhythm ${i + 1} moves sequence 2" data-er-subh-rt="${esc(mod.id)}:s2:${i}">→S2</button>
      </div>
    </div>`;
  }).join('');
  const tgt = mod.targets || {};
  return `<div class="er-mod-ctrl-col">
    <div class="er-param-grid">${spec.params.filter(p => !/^r[1-4]$/.test(p.id)).map(p => renderParamControl(mod, p)).join('')}</div>
    <div class="er-seq-box">
      <div class="er-seq-hdr"><span>RHYTHMS</span><span>÷${poly.divs.join('  ÷')}</span></div>
      <div class="er-rhythm-grid">${rCols}</div>
    </div>
    <div class="er-subh-seqs">
      <div class="er-seq-box">
        <div class="er-seq-hdr">
          <span>SEQ 1</span>
          <button type="button" class="er-mini-btn${tgt.s1v1 ? ' active' : ''}" aria-pressed="${!!tgt.s1v1}" aria-label="Sequence 1 plays oscillator 1" data-er-subh-tgt="${esc(mod.id)}:s1v1">VCO1</button>
        </div>
        <div class="er-subh-steps">${s1Html}</div>
      </div>
      <div class="er-seq-box">
        <div class="er-seq-hdr">
          <span>SEQ 2</span>
          <button type="button" class="er-mini-btn${tgt.s2v2 ? ' active' : ''}" aria-pressed="${!!tgt.s2v2}" aria-label="Sequence 2 plays oscillator 2" data-er-subh-tgt="${esc(mod.id)}:s2v2">VCO2</button>
        </div>
        <div class="er-subh-steps">${s2Html}</div>
      </div>
    </div>
  </div>`;
}

const SEQ_DIR_NAMES = { fwd: 'FORWARD', rev: 'BACK', bounce: 'BOUNCE', random: 'RANDOM' };
const SEQ_DIV_NAMES = { 1: '1/16', 2: '1/8', 4: '1/4' };

function renderSeqMenu(rig) {
  const at = state.seqMenu, mod = at && rig.modules.find(m => m.id === at.modId);
  if (!mod) return '';
  const len = DSP().seqLen(mod), cell = mod.seq[clamp(mod.selStep || 0, 0, len - 1)];
  const b = (label, op, arg, o = {}) => `<button type="button" class="er-mini-btn${o.on ? ' active' : ''}${o.red ? ' danger' : ''}" data-er-seq-op="${op}" data-er-seq-arg="${esc(arg == null ? '' : arg)}"${o.tip ? ` title="${esc(o.tip)}" aria-label="${esc(o.tip)}"` : ''}${o.off ? ' disabled' : ''}>${label}</button>`;
  const row = (label, html) => `<div class="er-seqm-row"><span class="er-seqm-lbl">${label}</span><span class="er-seqm-btns">${html}</span></div>`;
  return `<div class="er-vpb-backdrop" data-er-seq-close="1"></div>
    <div class="er-vpb-pop er-seqm" role="dialog" aria-label="MONO-32 sequencer" style="left:${at.left}px;top:${at.top}px">
      <div class="er-vpb-hdr">
        <span class="er-vpb-title">SEQUENCER</span>
        <span class="er-seqm-btns">${b('UNDO', 'undo', '', { off: !(state.seqUndo[mod.id] || []).length })}<button type="button" class="er-mini-btn" data-er-seq-close="1" aria-label="Close">×</button></span>
      </div>
      <div class="er-seqm-body">
        ${row('LENGTH', b('−', 'len', len - 1, { tip: 'One step shorter', off: len <= 1 }) + `<b class="er-seqm-val">${len}</b>` + b('+', 'len', len + 1, { tip: 'One step longer', off: len >= DSP().SEQ_MAX }) + [8, 16, 32, 64].map(n => b(n, 'len', n, { on: n === len })).join(''))}
        ${row('EXTEND', b('×2', 'extend', '', { tip: 'Twice as long, the steps repeated', off: len >= DSP().SEQ_MAX }) + b('INSERT', 'insert', '', { tip: 'An empty step before this one', off: len >= DSP().SEQ_MAX }) + b('DELETE', 'delete', '', { tip: 'Take this step out', off: len <= 1 }))}
        ${row('HOLD', b('−', 'hold', -1, { tip: 'This note shorter', off: (cell.hold || 1) <= 1 }) + `<b class="er-seqm-val">${cell.hold || 1}</b>` + b('+', 'hold', 1, { tip: 'This note longer', off: (cell.hold || 1) >= 16 }))}
        ${row('STEP', DSP().SEQ_DIVS.map(d => b(SEQ_DIV_NAMES[d], 'div', d, { on: d === DSP().seqDiv(mod) })).join(''))}
        ${row('ORDER', DSP().SEQ_DIRS.map(d => b(SEQ_DIR_NAMES[d], 'dir', d, { on: d === (mod.dir || 'fwd') })).join(''))}
        ${row('SHIFT', b('◀', 'rotate', -1, { tip: 'One step earlier' }) + b('▶', 'rotate', 1, { tip: 'One step later' }) + b('REVERSE', 'reverse'))}
        ${row('PITCH', b('−12', 'transpose', -12) + b('−1', 'transpose', -1) + b('+1', 'transpose', 1) + b('+12', 'transpose', 12))}
        ${row('PATTERN', b('COPY', 'copy') + b('PASTE', 'paste', '', { off: !state.seqClip.cells }) + b('RANDOM', 'random'))}
        ${row('CLEAR', b('ALL', 'clear', '', { red: true, tip: 'Clear every step' }) + b('ACC GLD RAT', 'plain', '', { red: true, tip: 'Keep the notes, clear accents, glides, ratchets and holds' }))}
        ${row('SOUND', b('RESET', 'sound', '', { red: true, tip: 'Every knob back to its start' }))}
      </div>
    </div>`;
}

function seqMenuDo(rig, op, arg) {
  const mod = rig.modules.find(m => m.id === state.seqMenu.modId);
  if (!mod) return;
  const past = state.seqUndo[mod.id] = state.seqUndo[mod.id] || [], keep = JSON.stringify({ seq: mod.seq, len: mod.len, div: mod.div, dir: mod.dir, selStep: mod.selStep, params: mod.params });
  let changed = true;
  if (op === 'undo') { if (past.length) Object.assign(mod, JSON.parse(past.pop())); return; }
  if (op === 'sound') for (const p of DSP().MODULE_SPECS.m32.params) mod.params[p.id] = p.def;
  else changed = DSP().seqEdit(mod, op, op === 'dir' ? arg : Number(arg), state.seqClip);
  if (changed) { past.push(keep); if (past.length > 50) past.shift(); }
  mod.page = Math.floor((mod.selStep || 0) / 16);
}

function renderM32Body(mod, spec) {
  const len = DSP().seqLen(mod), sel = clamp(mod.selStep || 0, 0, len - 1);
  const cell = mod.seq[sel], pages = Math.ceil(len / 16), page = clamp(mod.page || 0, 0, pages - 1);
  const stepBtns = mod.seq.slice(0, len).map((s, i) => {
    if (Math.floor(i / 16) !== page) return '';
    const isNow = mod.step === i;
    const cls = `er-16-btn${s.on ? ' is-on' : ''}${i === sel ? ' is-sel' : ''}${isNow ? ' is-now' : ''}`;
    return `<button type="button" class="${cls}" aria-pressed="${i === sel}" aria-label="Step ${i + 1}, ${s.on ? esc(DSP().midiName(s.n)) + ((s.acc ? ', accent' : '') + (s.glide ? ', glide' : '')) : 'rest'}" data-er-m32-step="${esc(mod.id)}:${i}" data-er-step-col="${esc(mod.id)}:${i}">
      <span class="er-led${s.on ? (isNow ? ' red' : ' on') : ''}"></span>
      <span>${esc(DSP().midiName(s.n))}</span>
    </button>`;
  }).join('');
  const keys = Array.from({ length: 13 }, (_, k) => {
    const midi = 36 + k;
    const isBlack = [1, 3, 6, 8, 10].includes(k % 12);
    const active = (cell.n % 12) === (midi % 12);
    return `<button type="button" class="er-kb-key${isBlack ? ' black' : ''}${active ? ' active' : ''}" aria-pressed="${active}" data-er-m32-key="${esc(mod.id)}:${midi}">${esc(DSP().midiName(midi))}</button>`;
  }).join('');
  return `<div class="er-mod-ctrl-col">
    <div class="er-param-grid">${spec.params.map(p => renderParamControl(mod, p)).join('')}</div>
    <div class="er-seq-box">
      <div class="er-seq-hdr">
        <span>STEP ${sel + 1}/${len} · ${esc(DSP().midiName(cell.n))}</span>
        <span class="raw-cluster">
          <button type="button" class="er-mini-btn${cell.on ? ' active' : ''}" aria-pressed="${!!cell.on}" aria-label="Note on, step ${sel + 1}" data-er-m32-flag="${esc(mod.id)}:on">${cell.on ? 'GATE' : 'REST'}</button>
          <button type="button" class="er-mini-btn${cell.acc ? ' active' : ''}" aria-pressed="${!!cell.acc}" aria-label="Accent, step ${sel + 1}" data-er-m32-flag="${esc(mod.id)}:acc">ACC</button>
          <button type="button" class="er-mini-btn${cell.glide ? ' active' : ''}" aria-pressed="${!!cell.glide}" aria-label="Glide, step ${sel + 1}" data-er-m32-flag="${esc(mod.id)}:glide">GLD</button>
          ${HW() ? HW().renderSpinnerHtml({ skin: 'm32', label: 'RAT', name: 'Repeats, step ' + (sel + 1), options: ['×1', '×2', '×3'], index: clamp((cell.ratchet || 1) - 1, 0, 2), inline: true, attrs: { 'data-er-m32-flag': mod.id + ':ratchet' } }) : `<button type="button" class="er-mini-btn${cell.ratchet > 1 ? ' active' : ''}" data-er-m32-flag="${esc(mod.id)}:ratchet">RAT ×${cell.ratchet || 1}</button>`}
          <button type="button" class="er-mini-btn${state.seqMenu && state.seqMenu.modId === mod.id ? ' active' : ''}" data-er-seq-menu="${esc(mod.id)}" aria-haspopup="dialog">SEQ ▾</button>
        </span>
      </div>
      ${pages > 1 ? `<div class="er-seq-pages">${Array.from({ length: pages }, (_, p) => `<button type="button" class="er-mini-btn${p === page ? ' active' : ''}" data-er-m32-page="${esc(mod.id)}:${p}">${p * 16 + 1}–${Math.min(len, p * 16 + 16)}</button>`).join('')}</div>` : ''}
      <div class="er-16-row er-8x2 k-rove" role="toolbar" aria-label="${esc(titleOf(mod))} steps">${stepBtns}</div>
      <div class="er-kb-row k-rove" role="toolbar" aria-label="${esc(titleOf(mod))}, the note of step ${sel + 1}">${keys}</div>
    </div>
  </div>`;
}

function render303Body(mod, spec) {
  const sel = clamp(mod.selStep || 0, 0, 15);
  const cell = mod.seq[sel];
  const stepBtns = mod.seq.map((s, i) => {
    const isNow = mod.step === i;
    const cls = `er-16-btn${s.on ? ' is-on' : ''}${i === sel ? ' is-sel' : ''}${isNow ? ' is-now' : ''}`;
    return `<button type="button" class="${cls}" aria-pressed="${i === sel}" aria-label="Step ${i + 1}, ${s.on ? esc(DSP().midiName(s.n)) + ((s.acc ? ', accent' : '') + (s.slide ? ', slide' : '')) : 'rest'}" data-er-303-step="${esc(mod.id)}:${i}" data-er-step-col="${esc(mod.id)}:${i}">
      <span class="er-led${s.on ? (s.acc ? ' red' : ' on') : ''}"></span>
      <span>${esc(DSP().midiName(s.n))}</span>
    </button>`;
  }).join('');
  const keys = Array.from({ length: 13 }, (_, k) => {
    const midi = 36 + k;
    const isBlack = [1, 3, 6, 8, 10].includes(k % 12);
    const active = (cell.n % 12) === (midi % 12);
    return `<button type="button" class="er-kb-key${isBlack ? ' black' : ''}${active ? ' active' : ''}" aria-pressed="${active}" data-er-303-key="${esc(mod.id)}:${midi}">${esc(DSP().midiName(midi))}</button>`;
  }).join('');
  return `<div class="er-mod-ctrl-col">
    <div class="er-param-grid">${spec.params.map(p => renderParamControl(mod, p)).join('')}</div>
    <div class="er-seq-box">
      <div class="er-seq-hdr">
        <span>STEP ${sel + 1}/16 · ${esc(DSP().midiName(cell.n))}</span>
        <span class="raw-cluster">
          <button type="button" class="er-mini-btn${cell.on ? ' active' : ''}" aria-pressed="${!!cell.on}" aria-label="Note on, step ${sel + 1}" data-er-303-flag="${esc(mod.id)}:on">${cell.on ? 'NOTE' : 'REST'}</button>
          <button type="button" class="er-mini-btn${cell.acc ? ' active' : ''}" aria-pressed="${!!cell.acc}" aria-label="Accent, step ${sel + 1}" data-er-303-flag="${esc(mod.id)}:acc">ACC</button>
          <button type="button" class="er-mini-btn${cell.slide ? ' active' : ''}" aria-pressed="${!!cell.slide}" aria-label="Slide, step ${sel + 1}" data-er-303-flag="${esc(mod.id)}:slide">SLD</button>
        </span>
      </div>
      <div class="er-16-row er-8x2 k-rove" role="toolbar" aria-label="${esc(titleOf(mod))} steps">${stepBtns}</div>
      <div class="er-kb-row k-rove" role="toolbar" aria-label="${esc(titleOf(mod))}, the note of step ${sel + 1}">${keys}</div>
    </div>
  </div>`;
}

const DRUM_WORDS = { BD: 'Bass drum', SD: 'Snare', CP: 'Clap', CH: 'Closed hat', OH: 'Open hat', RM: 'Rim shot', TM: 'Tom', CB: 'Cowbell' };
function render808Body(mod, spec) {
  const voices = DSP().TR808_VOICES;
  const av = clamp(mod.activeVoice || 0, 0, voices.length - 1);
  const vName = voices[av];
  const row = mod.grid[vName] || [];
  const vBtns = voices.map((v, i) => `<button type="button" class="er-mini-btn${i === av ? ' active' : ''}" aria-pressed="${i === av}" aria-label="${DRUM_WORDS[v] || v}" data-er-808-v="${esc(mod.id)}:${i}">${v}</button>`).join('');
  const sBtns = Array.from({ length: 16 }, (_, i) => {
    const grp = Math.floor(i / 4);
    const on = !!row[i];
    const now = mod.step === i;
    return `<button type="button" class="er-808-step er-808-btn-${grp}${on ? ' on' : ''}${now ? ' is-now' : ''}" aria-pressed="${on}" aria-label="${DRUM_WORDS[vName] || vName}, step ${i + 1}" data-er-808-s="${esc(mod.id)}:${vName}:${i}" data-er-step-col="${esc(mod.id)}:${i}">
      <span class="er-led${on ? ' on' : ''}"></span>
      <span>${i + 1}</span>
    </button>`;
  }).join('');
  return `<div class="er-mod-ctrl-col">
    <div class="er-param-grid">${spec.params.map(p => renderParamControl(mod, p)).join('')}</div>
    <div class="er-seq-box">
      <div class="er-seq-hdr"><span>DRUM</span><span class="er-808-voices k-rove" role="toolbar" aria-label="Drum">${vBtns}</span></div>
      <div class="er-16-row k-rove" role="toolbar" aria-label="${DRUM_WORDS[vName] || vName} steps">${sBtns}</div>
    </div>
  </div>`;
}

function renderModule(rig, mod, idx) {
  const spec = DSP().MODULE_SPECS[mod.type];
  if (!spec) return '';
  const isRear = !!rig.flipped;
  let body = '';
  if (isRear) {
    body = renderPatchbay(rig, mod, spec, true);
  } else if (mod.folded) {
    body = '';
  } else {
    let left = '';
    if (mod.type === 'master') left = renderMasterBody(rig, mod, spec);
    else if (mod.type === 'dfam') left = renderDfamBody(mod, spec);
    else if (mod.type === 'subh') left = renderSubhBody(mod, spec);
    else if (mod.type === 'm32') left = renderM32Body(mod, spec);
    else if (mod.type === 'acid303') left = render303Body(mod, spec);
    else if (mod.type === 'tr808') left = render808Body(mod, spec);
    body = `<div class="er-mod-body">${left}${renderPatchbay(rig, mod, spec, false)}</div>`;
  }
  const act = (what, val, label, name, off, on, cls = '') => `<button type="button" class="er-mini-btn${on ? ' active' : ''}${cls}" data-er-${what}="${esc(val)}" aria-label="${name} ${esc(titleOf(mod))}" title="${name}"${on == null ? '' : ` aria-pressed="${on}"`}${off ? ' disabled' : ''}>${label}</button>`;
  const canUp = mod.type !== 'master' && idx > 1;
  const canDown = mod.type !== 'master' && idx < rig.modules.length - 1;
  return `<section class="er-module er-mod-${esc(mod.type)}${mod.mute ? ' is-muted' : ''}${isRear ? ' is-flipped' : ''}" data-er-mod-id="${esc(mod.id)}" data-er-mod-type="${esc(mod.type)}" aria-label="${esc(titleOf(mod))}">
    <div class="er-rail"><span class="er-screw"></span><span class="er-screw"></span></div>
    <div class="er-mod-main">
      <div class="er-mod-hdr">
        <div class="er-mod-titles">
          <span class="er-mod-name">${esc(spec.title)}</span>
          <span class="er-mod-sub">${esc(RK() ? RK().sentence(spec.subtitle) : spec.subtitle)}</span>
        </div>
        <div class="er-mod-btns">
          ${mod.type !== 'master' ? act('move', `${mod.id}:-1`, '▲', 'Move up', !canUp) + act('move', `${mod.id}:1`, '▼', 'Move down', !canDown) + act('mute', mod.id, 'MUTE', 'Mute', false, !!mod.mute) : ''}
          ${act('fold', mod.id, 'FOLD', 'Fold', false, !!mod.folded)}
          ${spec.removable ? act('rm', mod.id, '×', 'Take out', false, null, ' danger') : ''}
        </div>
      </div>
      ${body}
    </div>
    <div class="er-rail right"><span class="er-screw"></span><span class="er-screw"></span></div>
  </section>`;
}

function drawCables() {
  const host = state.mountedEl;
  const rig = state.rig;
  if (!host || !rig) return;
  const inner = host.querySelector('.er-rack-inner');
  const svg = host.querySelector('#er-cable-svg');
  if (!inner || !svg) return;
  if (!state.showCables && !state.dragCable) {
    svg.innerHTML = '';
    return;
  }
  const ir = inner.getBoundingClientRect();
  const w = Math.max(100, inner.scrollWidth);
  const h = Math.max(100, inner.scrollHeight);
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.style.width = w + 'px';
  svg.style.height = h + 'px';

  const posOf = (modId, jackId) => {
    const btn = inner.querySelector(`[data-er-jack="${modId}:${jackId}"]`);
    if (!btn) return null;
    const sock = btn.querySelector('.er-jack-socket') || btn;
    const r = sock.getBoundingClientRect();
    return { x: r.left - ir.left + r.width * 0.5, y: r.top - ir.top + r.height * 0.5 };
  };

  const paths = [];
  for (const c of rig.cables) {
    const a = posOf(c.fromMod, c.fromJack);
    const b = posOf(c.toMod, c.toJack);
    if (!a || !b) continue;
    const dx = Math.abs(b.x - a.x);
    const dy = Math.abs(b.y - a.y);
    const sag = Math.min(180, 42 + dy * 0.25 + dx * 0.14);
    const cx = (a.x + b.x) * 0.5;
    const cy = Math.max(a.y, b.y) + sag;
    const d = `M${a.x.toFixed(1)},${a.y.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
    // Crisp dark ink outline under vivid colored cable
    paths.push(`<path class="er-cable-outline" d="${d}" fill="none" stroke="#000000" stroke-width="6.5" stroke-linecap="square" />`);
    paths.push(`<path class="er-cable-path" data-er-cable-id="${esc(c.id)}" d="${d}" stroke="${esc(c.color)}" stroke-width="3.6" stroke-linecap="square"><title>${esc(c.fromMod)}:${esc(c.fromJack)} → ${esc(c.toMod)}:${esc(c.toJack)} (click to unplug)</title></path>`);
  }
  if (state.dragCable) {
    const a = posOf(state.dragCable.fromMod, state.dragCable.fromJack);
    if (a) {
      const bx = state.dragCable.x, by = state.dragCable.y;
      const d = `M${a.x.toFixed(1)},${a.y.toFixed(1)} Q${((a.x + bx) * 0.5).toFixed(1)},${(Math.max(a.y, by) + 46).toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`;
      paths.push(`<path class="er-cable-preview" d="${d}" stroke="#FFB800" stroke-width="3.5" />`);
    }
  }
  svg.innerHTML = paths.join('');
}

function updateLiveSteps() {
  const host = state.mountedEl;
  const rig = state.rig;
  if (!host || !rig) return;
  host.querySelectorAll('.er-step-col.is-now, .er-16-btn.is-now, .er-808-step.is-now').forEach(el => el.classList.remove('is-now'));
  for (const m of rig.modules) {
    if (m.type === 'dfam' && m.step >= 0) {
      const el = host.querySelector(`[data-er-step-col="${m.id}:${m.step}"]`);
      if (el) el.classList.add('is-now');
    } else if (m.type === 'subh') {
      const e1 = host.querySelector(`[data-er-step-col="${m.id}:s1:${m.step}"]`);
      const e2 = host.querySelector(`[data-er-step-col="${m.id}:s2:${m.step2}"]`);
      if (e1) e1.classList.add('is-now');
      if (e2) e2.classList.add('is-now');
    } else if ((m.type === 'm32' || m.type === 'acid303' || m.type === 'tr808') && m.step >= 0) {
      const el = host.querySelector(`[data-er-step-col="${m.id}:${m.step}"]`);
      if (el) el.classList.add('is-now');
    }
  }
}

function drawScope() {
  const host = state.mountedEl;
  if (!host) return;
  const cvs = host.querySelector('#er-scope-cvs');
  if (!cvs) return;
  const g = cvs.getContext('2d');
  const W = cvs.width, H = cvs.height;
  g.fillStyle = '#0D1117';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#1E293B';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, H * 0.5); g.lineTo(W, H * 0.5);
  g.stroke();

  const has = state.audio && state.audio.getScopeData(state.scopeBuf);
  g.strokeStyle = state.playing ? '#00C2FF' : '#4A5568';
  g.lineWidth = 2;
  g.beginPath();
  const n = state.scopeBuf.length;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * W;
    const v = has && state.playing ? (state.scopeBuf[i] - 128) / 128 : 0;
    const y = H * 0.5 - v * (H * 0.42);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  if (state.playing && state.mountedEl) {
    state.raf = requestAnimationFrame(drawScope);
  } else {
    state.raf = 0;
  }
}

function sigShort(sig) {
  return sig === 'audio' ? 'SOUND' : (sig === 'trig' ? 'TRIGGER' : 'CONTROL');
}

function buildVpbListHtml(rig, vpb, q) {
  const wantDir = vpb.dir === 'out' ? 'in' : 'out';
  const query = String(q || '').trim().toLowerCase();
  const blocks = [];
  for (const m of rig.modules) {
    const spec = DSP().MODULE_SPECS[m.type];
    if (!spec) continue;
    const candidates = spec.jacks
      .filter(j => j.dir === wantDir && !(m.id === vpb.modId && j.id === vpb.jackId))
      .filter(j => !query || spec.title.toLowerCase().includes(query) || spec.tag.toLowerCase().includes(query) || j.label.toLowerCase().includes(query) || j.sig.toLowerCase().includes(query))
      .slice()
      .sort((a, b) => (a.sig === vpb.sig ? 0 : 1) - (b.sig === vpb.sig ? 0 : 1));
    if (!candidates.length) continue;
    const items = candidates.map(j => {
      const conn = rig.cables.find(c =>
        vpb.dir === 'out'
          ? (c.fromMod === vpb.modId && c.fromJack === vpb.jackId && c.toMod === m.id && c.toJack === j.id)
          : (c.toMod === vpb.modId && c.toJack === vpb.jackId && c.fromMod === m.id && c.fromJack === j.id)
      );
      const sameSig = j.sig === vpb.sig;
      return `<button type="button" class="er-vpb-item${conn ? ' is-patched' : ''}${sameSig ? ' is-same-sig' : ''}" data-er-vpb-target="${esc(m.id)}:${esc(j.id)}" aria-pressed="${!!conn}">
        <span class="er-vpb-item-l">
          <span class="er-vpb-dot sig-${j.sig}"></span>
          <span>${esc(j.label)}</span>
        </span>
        <span class="er-vpb-item-r">
          <span class="er-vpb-sig sig-${j.sig}">${sigShort(j.sig)}</span>
          <span class="er-vpb-status">${conn ? 'PATCHED' : 'PATCH'}</span>
        </span>
      </button>`;
    }).join('');
    blocks.push(`<div class="er-vpb-grp">
      <div class="er-vpb-grp-hdr" style="border-left:4px solid ${spec.colorway.accent}">
        <span>${esc(spec.title)}</span>
      </div>
      ${items}
    </div>`);
  }
  return blocks.length ? blocks.join('') : `<div class="er-vpb-empty">No ${wantDir}put found</div>`;
}

function renderVirtualPatchbay(rig) {
  const vpb = state.vpbJack;
  if (!vpb) return '';
  const srcInfo = DSP().findJack(rig, vpb.modId, vpb.jackId);
  if (!srcInfo) return '';
  const conns = cablesForJack(rig, vpb.modId, vpb.jackId);
  const popW = Math.min(360, (window.innerWidth || 1024) - 16);
  const popH = Math.min(480, (window.innerHeight || 800) - 24);
  const ar = vpb.rect || { left: 100, right: 200, top: 100, bottom: 130 };
  const left = ar.right + 8 + popW <= (window.innerWidth || 1024) - 8
    ? ar.right + 8
    : clamp(ar.left - popW - 8, 8, Math.max(8, (window.innerWidth || 1024) - popW - 8));
  const top = clamp(ar.top - 12, 8, Math.max(8, (window.innerHeight || 800) - popH - 8));

  const activeHtml = conns.length ? `<div class="er-vpb-active">
    <div class="er-vpb-sec-lbl">IN THIS JACK</div>
    ${conns.map(c => {
      const isOut = vpb.dir === 'out';
      const otherModId = isOut ? c.toMod : c.fromMod;
      const otherJid = isOut ? c.toJack : c.fromJack;
      const found = DSP().findJack(rig, otherModId, otherJid);
      const label = found ? `${found.spec.title} · ${found.jack.label}` : `${otherModId}:${otherJid}`;
      return `<div class="er-vpb-conn-row">
        <span class="er-vpb-conn-txt"><span class="er-vpb-chip" style="background:${esc(c.color)}"></span><span>${isOut ? '→' : '←'} ${esc(label)}</span></span>
        <button type="button" class="er-mini-btn danger" data-er-vpb-unplug="${esc(c.id)}" aria-label="Unplug ${esc(label)}">UNPLUG</button>
      </div>`;
    }).join('')}
  </div>` : '';

  return `<div class="er-vpb-backdrop" data-er-vpb-close="1"></div>
    <div class="er-vpb-pop" role="dialog" aria-label="Cables of ${esc(srcInfo.spec.title)} ${esc(srcInfo.jack.label)}" style="left:${Math.round(left)}px;top:${Math.round(top)}px;width:${Math.round(popW)}px">
      <div class="er-vpb-hdr">
        <div class="er-vpb-title-grp">
          <span class="er-vpb-title">${esc(srcInfo.spec.title)} · ${esc(srcInfo.jack.label)}</span>
          <span class="er-vpb-sub">
            <span class="er-vpb-sig sig-${vpb.sig}">${sigShort(vpb.sig)}</span>
            <span>${vpb.dir === 'out' ? 'To which input?' : 'From which output?'}</span>
          </span>
        </div>
        <button type="button" class="er-mini-btn" data-er-vpb-close="1" aria-label="Close">×</button>
      </div>
      ${activeHtml}
      <div class="er-vpb-filter-wrap">
        <input type="text" class="er-vpb-filter" data-er-vpb-filter="1" value="${esc(state.vpbFilter)}" placeholder="Search" aria-label="Search the jacks">
      </div>
      <div class="er-vpb-list" id="er-vpb-list">${buildVpbListHtml(rig, vpb, state.vpbFilter)}</div>
    </div>`;
}

function renderPatchListModal(rig) {
  if (!state.showPatchList) return '';
  const rows = rig.cables.length ? rig.cables.map(c => {
    const f = DSP().findJack(rig, c.fromMod, c.fromJack);
    const t = DSP().findJack(rig, c.toMod, c.toJack);
    const fl = f ? `${f.spec.title} · ${f.jack.label}` : `${c.fromMod}:${c.fromJack}`;
    const tl = t ? `${t.spec.title} · ${t.jack.label}` : `${c.toMod}:${c.toJack}`;
    return `<div class="er-vpb-conn-row">
      <span class="er-vpb-conn-txt">
        <span class="er-vpb-chip" style="background:${esc(c.color)}"></span>
        <span class="er-vpb-sig sig-${c.sig}">${sigShort(c.sig)}</span>
        <span>${esc(fl)} → ${esc(tl)}</span>
      </span>
      <button type="button" class="er-mini-btn danger" data-er-vpb-unplug="${esc(c.id)}" aria-label="Unplug ${esc(fl)} to ${esc(tl)}">UNPLUG</button>
    </div>`;
  }).join('') : `<div class="er-vpb-empty">No cables yet. Click a jack to patch it.</div>`;

  return `<div class="er-vpb-backdrop" data-er-pl-close="1"></div>
    <div class="er-vpb-pop er-vpb-modal" role="dialog" aria-label="Cables">
      <div class="er-vpb-hdr">
        <div class="er-vpb-title-grp">
          <span class="er-vpb-title">CABLES (${rig.cables.length})</span>
        </div>
        <button type="button" class="er-mini-btn" data-er-pl-close="1" aria-label="Close">×</button>
      </div>
      <div class="er-vpb-list" style="padding:8px;display:flex;flex-direction:column;gap:4px">${rows}</div>
      <div class="er-vpb-foot">
        <button type="button" class="er-mini-btn danger" data-er-act="clear_cables">PULL ALL OUT</button>
        <button type="button" class="er-mini-btn" data-er-pl-close="1">CLOSE</button>
      </div>
    </div>`;
}

function render(el) {
  const rig = ensureRig();
  if (!el || !rig) return;
  const prevScroll = el.querySelector('.er-rack-scroll');
  if (prevScroll) state.scrollTop = prevScroll.scrollTop;

  const back = RK() ? RK().keep(el, /^data-(er|hw)-/) : () => false;
  const now = DSP().PRESET_RIGS.find(p => p.id === rig.presetId), holding = state.selectedJack ? ` is-holding-${state.selectedJack.dir}` : '';
  const face = (rear, label) => `<button type="button" class="k-seg-btn${!!rig.flipped === rear ? ' active' : ''}" role="radio" aria-checked="${!!rig.flipped === rear}" data-er-face="${rear ? 'back' : 'front'}">${label}</button>`;
  el.innerHTML = `<div class="sys-eurorack-stage${holding}">
    <div class="rkb er-topbar">
      <button type="button" class="p-btn rkb-patch" data-er-preset="${esc(rig.presetId || '')}" aria-haspopup="dialog" aria-label="Patch: ${esc(now ? now.name : 'your own')}. Change it"><span class="rkb-pic" aria-hidden="true">${RK() ? RK().euroPatch(rig) : ''}</span><span>${esc(now ? now.name : 'PATCH')}</span><i aria-hidden="true">▾</i></button>
      <button type="button" class="p-btn rkb-main${state.playing ? ' active' : ''}" data-er-act="play">${state.playing ? '■ STOP' : '▶ PLAY'}</button>
      ${renderSlider('_rig', { id: 'bpm', label: 'BPM', min: 40, max: 220, step: 1, def: 124, unit: '' }, rig.bpm, 'er-top-isl')}
      ${renderSlider('_rig', { id: 'swing', label: 'SWING', min: 50, max: 75, step: 1, def: 50, unit: '%' }, rig.swing, 'er-top-isl')}
      <button type="button" class="p-btn" data-er-add="1" aria-haspopup="dialog">+ MODULE</button>
      <div class="k-seg k-rove" role="radiogroup" aria-label="Side of the rack">${face(false, 'FRONT')}${face(true, 'BACK')}</div>
      <button type="button" class="p-btn${state.showCables ? ' active t-amber' : ''}" data-er-act="toggle_cables" aria-pressed="${state.showCables}" title="Draw the cables over the panels">CABLES</button>
      <button type="button" class="p-btn" data-er-act="patch_list" aria-haspopup="dialog" title="Every cable, from where to where">LIST (${rig.cables.length})</button>
      <span class="rkb-gap"></span>
      <span class="er-cable-hint" role="status">${esc(state.statusMsg)}</span>
      <button type="button" class="p-btn" data-er-act="commit" title="Write what the rack plays into the song's tracks">PUT IN SONG</button>
    </div>
    <div class="er-rack-scroll">
      <div class="er-rack-inner">
        ${rig.modules.map((m, i) => renderModule(rig, m, i)).join('')}
        <svg id="er-cable-svg" class="er-cable-svg" preserveAspectRatio="none"></svg>
      </div>
    </div>
    ${renderVirtualPatchbay(rig)}
    ${renderPatchListModal(rig)}
    ${renderSeqMenu(rig)}
  </div>`;

  const sc = el.querySelector('.er-rack-scroll');
  if (sc) sc.scrollTop = state.scrollTop;

  bindEvents(el);
  // a window over the rack takes the keyboard, and gives it back to what opened it
  const pop = el.querySelector('.er-vpb-pop'); back();
  if (pop) { if (!state.opener) state.opener = back.sel || '.er-topbar button'; if (!pop.contains(document.activeElement)) { const f = pop.querySelector('.er-vpb-filter') || pop.querySelector('button:not(:disabled)'); if (f) f.focus({ preventScroll: true }); } }
  else if (state.opener) { const f = el.querySelector(state.opener); state.opener = ''; if (f) f.focus({ preventScroll: true }); }
  if (state.rove) state.rove();
  requestAnimationFrame(() => {
    drawCables();
    drawScope();
  });
}

function togglePlay() {
  const rig = ensureRig();
  const audio = ensureAudio();
  if (!rig || !audio) return;
  if (state.playing) {
    state.playing = false;
    audio.stop();
    if (state.raf) { cancelAnimationFrame(state.raf); state.raf = 0; }
    render(state.mountedEl);
  } else {
    state.playing = true;
    audio.start(() => state.rig, () => updateLiveSteps());
    render(state.mountedEl);
  }
}

let statusOff = 0;
/** a word on what was just done, in the bar; it goes by itself, and nothing is drawn again for it */
function status(text, ms = 2600) {
  state.statusMsg = text; clearTimeout(statusOff);
  const put = () => { const n = state.mountedEl && state.mountedEl.querySelector('.er-cable-hint'); if (n) n.textContent = state.statusMsg; };
  put(); if (text) statusOff = setTimeout(() => { state.statusMsg = ''; put(); }, ms);
}

function commitToSong() {
  if (!state.host || !state.host.commitRigToSong) { status('There is no song to put it in.', 4000); return; }
  const res = state.host.commitRigToSong(state.rig);
  const n = Number((/\d+/.exec(res && res.msg || '') || [])[0]) || 0;
  status(!res || !res.ok ? 'It did not go into the song.' : n ? 'In the song: ' + n + (n === 1 ? ' part.' : ' parts.') : 'Nothing in the rack plays notes to put in the song.', 4000);
}

function setParamValue(modId, paramId, rawVal) {
  const rig = state.rig;
  if (!rig) return;
  if (modId === '_rig') {
    if (paramId === 'bpm') rig.bpm = clamp(Math.round(rawVal), 40, 220);
    if (paramId === 'swing') rig.swing = clamp(Math.round(rawVal), 50, 75);
    return;
  }
  const m = rig.modules.find(x => x.id === modId);
  if (!m) return;
  const spec = DSP().MODULE_SPECS[m.type];
  const def = spec.params.find(p => p.id === paramId);
  if (!def) return;
  const snapped = Math.round(rawVal / def.step) * def.step;
  m.params[paramId] = clamp(Number(snapped.toFixed(3)), def.min, def.max);
  if (m.type === 'master' && state.audio) state.audio.syncMaster(rig);
}

function bindSliderDrag(el, onUpdate) {
  el.addEventListener('pointerdown', ev => {
    if (ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    const min = Number(el.dataset.erMin);
    const max = Number(el.dataset.erMax);
    const step = Number(el.dataset.erStep || 1);
    const startX = ev.clientX;
    const startVal = Number(el.getAttribute('aria-valuenow') || min);
    const span = Math.max(0.0001, max - min);
    const fill = el.querySelector('.er-isl-fill');
    const valEl = el.querySelector('.er-isl-val');
    el.setPointerCapture(ev.pointerId);

    const onMove = mv => {
      const sens = mv.shiftKey ? 0.25 : 1;
      const dx = (mv.clientX - startX) * sens;
      const next = clamp(Math.round((startVal + (dx / 120) * span) / step) * step, min, max);
      el.setAttribute('aria-valuenow', String(next));
      if (fill) fill.style.width = clamp(((next - min) / span) * 100, 0, 100).toFixed(1) + '%';
      const txt = onUpdate(next);
      if (valEl && txt != null) valEl.textContent = txt;
    };
    const onUp = () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
  });
  const put = next => {
    const min = Number(el.dataset.erMin), max = Number(el.dataset.erMax), v = clamp(next, min, max), fill = el.querySelector('.er-isl-fill'), valEl = el.querySelector('.er-isl-val');
    el.setAttribute('aria-valuenow', String(v)); if (fill) fill.style.width = clamp(((v - min) / Math.max(0.0001, max - min)) * 100, 0, 100).toFixed(1) + '%';
    const txt = onUpdate(v); if (valEl && txt != null) valEl.textContent = txt;
  };
  el.addEventListener('keydown', ev => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const step = Number(el.dataset.erStep || 1), now = Number(el.getAttribute('aria-valuenow')), big = ev.shiftKey ? 10 : 1;
    const to = { ArrowRight: now + step * big, ArrowUp: now + step * big, ArrowLeft: now - step * big, ArrowDown: now - step * big, PageUp: now + step * 10, PageDown: now - step * 10, Home: Number(el.dataset.erMin), End: Number(el.dataset.erMax) }[ev.key];
    if (to == null) return; ev.preventDefault(); ev.stopPropagation(); put(to);
  });
  el.addEventListener('dblclick', ev => {
    ev.stopPropagation();
    const defVal = Number(el.dataset.erDef);
    const min = Number(el.dataset.erMin);
    const max = Number(el.dataset.erMax);
    el.setAttribute('aria-valuenow', String(defVal));
    const fill = el.querySelector('.er-isl-fill');
    const valEl = el.querySelector('.er-isl-val');
    if (fill) fill.style.width = clamp(((defVal - min) / Math.max(0.0001, max - min)) * 100, 0, 100).toFixed(1) + '%';
    const txt = onUpdate(defVal);
    if (valEl && txt != null) valEl.textContent = txt;
  });
}

/** the keyboard's cable: Enter takes one from a jack, Enter puts it in another; Enter on the same jack opens its list */
function handleJackClick(btn) {
  const { erMod: modId, erJid: jackId, erDir: dir, erSig: sig } = btn.dataset, name = btn.getAttribute('aria-label').split(',')[0], prev = state.selectedJack;
  if (!prev) {
    state.selectedJack = { modId, jackId, dir, sig, name };
    render(state.mountedEl);
    say(name + ' in hand. Go to ' + (dir === 'out' ? 'an input' : 'an output') + ' with the arrows or Tab and press Enter. Enter here again for the list. Escape lets go.');
    return;
  }
  letGo();
  if (prev.modId === modId && prev.jackId === jackId) { openVirtualPatchbay(modId, jackId, dir, sig, btn); return; }
  const res = DSP().addCable(state.rig, prev.modId, prev.jackId, modId, jackId), text = res.ok ? prev.name + (prev.dir === 'out' ? ' into ' : ' from ') + name : prev.dir === dir ? 'A cable goes from an output to an input.' : RK().sentence(res.error || 'That cable does not fit.');
  render(state.mountedEl);
  status(text); say(text);
}
function letGo() { state.selectedJack = null; state.dragCable = null; }
function pullOut(btn) {
  const { erMod: m, erJid: j } = btn.dataset, list = cablesForJack(state.rig, m, j), name = btn.getAttribute('aria-label').split(',')[0];
  for (const c of list) DSP().removeCable(state.rig, c.id);
  if (list.length) render(state.mountedEl);
  const text = list.length ? name + ' unplugged' : 'No cable in ' + name; status(text); say(text);
}

function openVirtualPatchbay(modId, jackId, dir, sig, anchorEl) {
  state.showPatchList = false;
  state.selectedJack = null;
  if (state.vpbJack && state.vpbJack.modId === modId && state.vpbJack.jackId === jackId) {
    state.vpbJack = null;
    state.vpbFilter = '';
    render(state.mountedEl);
    return;
  }
  const r = anchorEl && anchorEl.getBoundingClientRect ? anchorEl.getBoundingClientRect() : null;
  state.vpbJack = {
    modId,
    jackId,
    dir,
    sig,
    rect: r ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom } : null,
  };
  state.vpbFilter = '';
  render(state.mountedEl);
}

function bindEvents(el) {
  const rig = state.rig;
  el.querySelectorAll('[data-er-act]').forEach(btn => {
    btn.addEventListener('click', () => {
      const a = btn.dataset.erAct;
      if (a === 'play') togglePlay();
      else if (a === 'flip') { rig.flipped = !rig.flipped; state.vpbJack = null; render(el); }
      else if (a === 'clear_cables') { rig.cables = []; state.selectedJack = null; state.vpbJack = null; render(el); }
      else if (a === 'toggle_cables') { state.showCables = !state.showCables; render(el); }
      else if (a === 'patch_list') { state.vpbJack = null; state.showPatchList = !state.showPatchList; render(el); }
      else if (a === 'commit') commitToSong();
      // (the list's PULL ALL OUT leaves the list open, to show it is empty)
    });
  });

  // Virtual Patchbay popover & active patch modal handlers
  el.querySelectorAll('[data-er-vpb-close]').forEach(n => {
    n.addEventListener('click', () => { state.vpbJack = null; state.vpbFilter = ''; render(el); });
  });
  el.querySelectorAll('[data-er-pl-close]').forEach(n => {
    n.addEventListener('click', () => { state.showPatchList = false; render(el); });
  });
  el.querySelectorAll('[data-er-vpb-unplug]').forEach(btn => {
    btn.addEventListener('click', () => {
      DSP().removeCable(rig, btn.dataset.erVpbUnplug);
      render(el);
    });
  });
  const vpbFilter = el.querySelector('[data-er-vpb-filter]');
  if (vpbFilter && state.vpbJack) {
    vpbFilter.addEventListener('input', () => {
      state.vpbFilter = vpbFilter.value;
      const list = el.querySelector('#er-vpb-list');
      if (list) list.innerHTML = buildVpbListHtml(rig, state.vpbJack, state.vpbFilter);
      bindVpbTargets(el, rig);
    });
  }
  bindVpbTargets(el, rig);

  const find = q => () => state.mountedEl.querySelector(q);
  const prBtn = el.querySelector('[data-er-preset]');
  if (prBtn) prBtn.addEventListener('click', () => RK().pick({ few: true, title: 'Patch', source: 'rack-patches', value: rig.presetId, again: find('[data-er-preset]'), pick: it => { state.lastPreset = it.id; state.rig = DSP().createRigFromPreset(it.id); letGo(); render(el); } }));
  const addBtn = el.querySelector('[data-er-add]');
  if (addBtn) addBtn.addEventListener('click', () => RK().pick({ few: true, title: 'Add a module', source: 'rack-modules', again: find('[data-er-add]'), pick: it => {
    const m = DSP().addModule(rig, it.id); render(el);
    const at = [...el.querySelectorAll('.er-module')].pop(); if (at) at.scrollIntoView({ block: 'nearest' });
    status(it.label + ' added. Patch it to be heard.'); return m;
  } }));
  el.querySelectorAll('[data-er-face]').forEach(b => b.addEventListener('click', () => { const rear = b.dataset.erFace === 'back'; if (!!rig.flipped !== rear) { rig.flipped = rear; state.vpbJack = null; render(el); } }));

  if (HW()) {
    HW().bindKnobs(el, (kEl, v) => {
      if (kEl.dataset.erSeqIsl) {
        const mid = kEl.dataset.erSeqIsl, kind = kEl.dataset.erSeqKind, idx = Number(kEl.dataset.erSeqIdx);
        const m = rig.modules.find(x => x.id === mid);
        const rv = Math.round(v);
        if (m) {
          if (kind === 'dfam_p') m.seq.pitch[idx] = rv;
          else if (kind === 'dfam_v') m.seq.vel[idx] = rv;
          else if (kind === 'subh_s1') m.seq1[idx] = rv;
          else if (kind === 'subh_s2') m.seq2[idx] = rv;
        }
        return String(rv);
      }
      const mid = kEl.dataset.erMod, pid = kEl.dataset.erParam;
      setParamValue(mid, pid, v);
      const m = rig.modules.find(x => x.id === mid);
      const def = m && DSP().MODULE_SPECS[m.type].params.find(p => p.id === pid);
      return def ? DSP().formatParam(def, v) : String(v);
    });
  }

  el.querySelectorAll('[data-er-isl]').forEach(sl => {
    const mid = sl.dataset.erIsl, pid = sl.dataset.erParam;
    bindSliderDrag(sl, v => {
      setParamValue(mid, pid, v);
      if (mid === '_rig') return pid === 'swing' ? Math.round(v) + '%' : String(Math.round(v));
      const m = rig.modules.find(x => x.id === mid);
      const def = m && DSP().MODULE_SPECS[m.type].params.find(p => p.id === pid);
      return def ? DSP().formatParam(def, v) : String(v);
    });
  });

  if (!HW()) {
    el.querySelectorAll('[data-er-seq-isl]').forEach(sl => {
      const mid = sl.dataset.erSeqIsl, kind = sl.dataset.erSeqKind, idx = Number(sl.dataset.erSeqIdx);
      bindSliderDrag(sl, v => {
        const m = rig.modules.find(x => x.id === mid);
        if (!m) return String(v);
        const rv = Math.round(v);
        if (kind === 'dfam_p') m.seq.pitch[idx] = rv;
        else if (kind === 'dfam_v') m.seq.vel[idx] = rv;
        else if (kind === 'subh_s1') m.seq1[idx] = rv;
        else if (kind === 'subh_s2') m.seq2[idx] = rv;
        return String(rv);
      });
    });
  }

  el.querySelectorAll('[data-er-tog]').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = rig.modules.find(x => x.id === btn.dataset.erTog);
      const def = m && DSP().MODULE_SPECS[m.type].params.find(p => p.id === btn.dataset.erParam);
      if (!def) return;
      const cur = Math.round(m.params[def.id] ?? def.def);
      m.params[def.id] = cur >= def.max ? def.min : cur + 1;
      render(el);
    });
  });

  el.querySelectorAll('[data-er-move]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [id, d] = btn.dataset.erMove.split(':');
      DSP().moveModule(rig, id, Number(d));
      render(el);
    });
  });
  el.querySelectorAll('[data-er-mute]').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = rig.modules.find(x => x.id === btn.dataset.erMute);
      if (m) m.mute = !m.mute;
      render(el);
    });
  });
  el.querySelectorAll('[data-er-fold]').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = rig.modules.find(x => x.id === btn.dataset.erFold);
      if (m) m.folded = !m.folded;
      render(el);
    });
  });
  el.querySelectorAll('[data-er-rm]').forEach(btn => {
    btn.addEventListener('click', () => {
      DSP().removeModule(rig, btn.dataset.erRm);
      render(el);
    });
  });

  // DFAM step toggles
  el.querySelectorAll('[data-er-dfam-on]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [id, i] = btn.dataset.erDfamOn.split(':');
      const m = rig.modules.find(x => x.id === id);
      if (m) { m.seq.on[Number(i)] = !m.seq.on[Number(i)]; render(el); }
    });
  });

  // Subharmonicon routing & targets
  el.querySelectorAll('[data-er-subh-rt]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [id, lane, i] = btn.dataset.erSubhRt.split(':');
      const m = rig.modules.find(x => x.id === id);
      if (m && m.route && m.route[lane]) { m.route[lane][Number(i)] = !m.route[lane][Number(i)]; render(el); }
    });
  });
  el.querySelectorAll('[data-er-subh-tgt]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [id, k] = btn.dataset.erSubhTgt.split(':');
      const m = rig.modules.find(x => x.id === id);
      if (m && m.targets) { m.targets[k] = !m.targets[k]; render(el); }
    });
  });

  // MONO-32 sequencer
  el.querySelectorAll('[data-er-seq-menu]').forEach(btn => {
    btn.addEventListener('click', () => {
      const r = btn.getBoundingClientRect(), w = Math.min(330, window.innerWidth - 16), h = Math.min(392, window.innerHeight - 16);
      const below = r.bottom + 4 + h <= window.innerHeight - 8;
      state.seqMenu = { modId: btn.dataset.erSeqMenu, left: Math.round(clamp(r.right - w, 8, window.innerWidth - w - 8)), top: Math.round(Math.max(8, below ? r.bottom + 4 : r.top - h - 4)) };
      render(el);
    });
  });
  el.querySelectorAll('[data-er-seq-close]').forEach(n => n.addEventListener('click', () => { state.seqMenu = null; render(el); }));
  el.querySelectorAll('[data-er-seq-op]').forEach(btn => {
    btn.addEventListener('click', () => { seqMenuDo(rig, btn.dataset.erSeqOp, btn.dataset.erSeqArg); render(el); });
  });
  el.querySelectorAll('[data-er-m32-page]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [id, p] = btn.dataset.erM32Page.split(':');
      const m = rig.modules.find(x => x.id === id);
      if (m) { m.page = Number(p); render(el); }
    });
  });
  el.querySelectorAll('[data-er-m32-step]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [id, i] = btn.dataset.erM32Step.split(':');
      const m = rig.modules.find(x => x.id === id);
      if (m) { m.selStep = Number(i); render(el); }
    });
  });
  el.querySelectorAll('[data-er-m32-key]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [id, n] = btn.dataset.erM32Key.split(':');
      const m = rig.modules.find(x => x.id === id);
      if (m) { const c = m.seq[m.selStep || 0]; c.n = Number(n); c.on = true; render(el); }
    });
  });
  el.querySelectorAll('[data-er-m32-flag]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [id, k] = btn.dataset.erM32Flag.split(':');
      const m = rig.modules.find(x => x.id === id);
      if (!m) return;
      const c = m.seq[m.selStep || 0];
      if (k === 'ratchet') c.ratchet = c.ratchet >= 3 ? 1 : (c.ratchet || 1) + 1;
      else c[k] = !c[k];
      render(el);
    });
  });

  // ACID BOX sequencer
  el.querySelectorAll('[data-er-303-step]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [id, i] = btn.dataset.er303Step.split(':');
      const m = rig.modules.find(x => x.id === id);
      if (m) { m.selStep = Number(i); render(el); }
    });
  });
  el.querySelectorAll('[data-er-303-key]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [id, n] = btn.dataset.er303Key.split(':');
      const m = rig.modules.find(x => x.id === id);
      if (m) { const c = m.seq[m.selStep || 0]; c.n = Number(n); c.on = true; render(el); }
    });
  });
  el.querySelectorAll('[data-er-303-flag]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [id, k] = btn.dataset.er303Flag.split(':');
      const m = rig.modules.find(x => x.id === id);
      if (m) { const c = m.seq[m.selStep || 0]; c[k] = !c[k]; render(el); }
    });
  });

  // BOOM BOX sequencer
  el.querySelectorAll('[data-er-808-v]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [id, v] = btn.dataset.er808V.split(':');
      const m = rig.modules.find(x => x.id === id);
      if (m) { m.activeVoice = Number(v); render(el); }
    });
  });
  el.querySelectorAll('[data-er-808-s]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [id, vn, i] = btn.dataset.er808S.split(':');
      const m = rig.modules.find(x => x.id === id);
      if (m && m.grid[vn]) { m.grid[vn][Number(i)] = m.grid[vn][Number(i)] ? 0 : 1; render(el); }
    });
  });

  // Patchbay jacks: click opens Virtual Patchbay listing all target patch points; drag still works when desired
  el.querySelectorAll('[data-er-jack]').forEach(btn => {
    btn.addEventListener('click', ev => {
      ev.stopPropagation();
      if (ev.detail === 0 && RK()) { handleJackClick(btn); return; } // (Enter or Space: a click with no pointer)
      openVirtualPatchbay(btn.dataset.erMod, btn.dataset.erJid, btn.dataset.erDir, btn.dataset.erSig, btn);
    });
    btn.addEventListener('pointerdown', ev => {
      if (ev.button !== 0) return;
      const startX = ev.clientX, startY = ev.clientY;
      const inner = el.querySelector('.er-rack-inner');
      if (!inner) return;
      let dragging = false;
      const onMove = mv => {
        if (!dragging && Math.hypot(mv.clientX - startX, mv.clientY - startY) < 6) return;
        dragging = true;
        const ir = inner.getBoundingClientRect();
        state.dragCable = { fromMod: btn.dataset.erMod, fromJack: btn.dataset.erJid, x: mv.clientX - ir.left, y: mv.clientY - ir.top };
        drawCables();
      };
      const onUp = upEv => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (!dragging) return;
        state.dragCable = null;
        const target = document.elementFromPoint(upEv.clientX, upEv.clientY)?.closest('[data-er-jack]');
        if (target && target !== btn) {
          DSP().addCable(rig, btn.dataset.erMod, btn.dataset.erJid, target.dataset.erMod, target.dataset.erJid);
          state.selectedJack = null;
        }
        render(el);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  });

  // Click / right-click cables to unplug
  const svg = el.querySelector('#er-cable-svg');
  if (svg) {
    svg.addEventListener('click', ev => {
      const p = ev.target && ev.target.closest ? ev.target.closest('[data-er-cable-id]') : null;
      if (p) {
        DSP().removeCable(rig, p.dataset.erCableId);
        render(el);
      }
    });
    svg.addEventListener('contextmenu', ev => {
      const p = ev.target && ev.target.closest ? ev.target.closest('[data-er-cable-id]') : null;
      if (p) {
        ev.preventDefault();
        DSP().removeCable(rig, p.dataset.erCableId);
        render(el);
      }
    });
  }
}

function bindVpbTargets(el, rig) {
  el.querySelectorAll('[data-er-vpb-target]').forEach(btn => {
    if (btn._vpbBound) return;
    btn._vpbBound = true;
    btn.addEventListener('click', () => {
      const vpb = state.vpbJack;
      if (!vpb) return;
      const [tModId, tJackId] = btn.dataset.erVpbTarget.split(':');
      const existing = rig.cables.find(c =>
        vpb.dir === 'out'
          ? (c.fromMod === vpb.modId && c.fromJack === vpb.jackId && c.toMod === tModId && c.toJack === tJackId)
          : (c.toMod === vpb.modId && c.toJack === vpb.jackId && c.fromMod === tModId && c.fromJack === tJackId)
      );
      if (existing) DSP().removeCable(rig, existing.id);
      else DSP().addCable(rig, vpb.modId, vpb.jackId, tModId, tJackId);
      const prevList = el.querySelector('#er-vpb-list');
      const savedScroll = prevList ? prevList.scrollTop : 0;
      render(el);
      const nextList = el.querySelector('#er-vpb-list');
      if (nextList) nextList.scrollTop = savedScroll;
    });
  });
}

function onGlobalKeyDown(ev) {
  if (!state.mountedEl || !document.body.contains(state.mountedEl)) return;
  if (ev.key === 'Escape' && (state.vpbJack || state.showPatchList || state.seqMenu)) {
    ev.preventDefault();
    ev.stopPropagation();
    state.vpbJack = null;
    state.vpbFilter = '';
    state.showPatchList = false;
    state.seqMenu = null;
    render(state.mountedEl);
    return;
  }
  const at = ev.target && ev.target.closest ? ev.target : null; if (!at || !state.mountedEl.contains(at)) return;
  const pop = at.closest('.er-vpb-pop'), jack = at.closest('[data-er-jack]');
  if (ev.key === 'Tab' && pop) { // (Tab goes round inside a window over the rack)
    const list = [...pop.querySelectorAll('button:not(:disabled), input')], i = list.indexOf(at), to = ev.shiftKey ? (i <= 0 ? list[list.length - 1] : null) : i === list.length - 1 ? list[0] : null;
    if (to) { ev.preventDefault(); to.focus(); }
  } else if (ev.key === 'Escape' && state.selectedJack) { ev.preventDefault(); ev.stopPropagation(); letGo(); render(state.mountedEl); say('Let go'); }
  else if ((ev.key === 'Delete' || ev.key === 'Backspace') && jack) { ev.preventDefault(); ev.stopPropagation(); pullOut(jack); }
}

function mount(container, host) {
  if (!container) return;
  state.host = host || state.host;
  if (state.mountedEl === container && container.querySelector('.sys-eurorack-stage')) {
    // Idempotent: do NOT wipe live rack state on background UI ticks
    requestAnimationFrame(drawCables);
    return;
  }
  state.mountedEl = container;
  ensureRig();
  if (RK() && !container._erJacks) {
    container._erJacks = RK().jacks(container, { module: '.er-module', jack: '[data-er-jack]', id: x => x.dataset.erJack || x.dataset.erModId });
    container.addEventListener('focusin', ev => { // (the cable in hand, hung to the jack the keyboard is on)
      const j = state.selectedJack && ev.target.closest('[data-er-jack]'), inner = j && container.querySelector('.er-rack-inner'); if (!inner) return;
      const a = j.getBoundingClientRect(), b = inner.getBoundingClientRect(), k = state.selectedJack;
      state.dragCable = j.dataset.erJack === k.modId + ':' + k.jackId ? null : { fromMod: k.modId, fromJack: k.jackId, x: a.left - b.left + 12, y: a.top - b.top + a.height / 2 }; drawCables();
    });
  }
  state.rove = container._erJacks ? container._erJacks.rove : null;
  if (!state.keyHandlerBound) {
    window.addEventListener('keydown', onGlobalKeyDown, true);
    state.keyHandlerBound = true;
  }
  render(container);
}

function stopAll() {
  state.playing = false;
  if (state.audio) state.audio.stop();
  if (state.raf) { cancelAnimationFrame(state.raf); state.raf = 0; }
}

root.S88Eurorack = {
  mount,
  stopAll,
  getRig: () => ensureRig(),
  flip: () => { if (state.rig) { state.rig.flipped = !state.rig.flipped; if (state.mountedEl) render(state.mountedEl); } },
  setPreset: id => { state.lastPreset = id; state.rig = DSP().createRigFromPreset(id); if (state.mountedEl) render(state.mountedEl); },
};
})(typeof window !== 'undefined' ? window : globalThis);
