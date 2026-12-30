// WEST DISTRIBUTOR — Hand-Drawn Creased-Paper West Coast Modular Synth UI
// Renders the full interactive schematic (dual 12-input MIXER, 4x5 spatial
// DISTRIBUTOR, quad VOLTAGE SOURCE with 4x5 quincunx pots & 4 circular compass
// dials, sweeping control leads, and top-right Power Supply / VU meter box).
// Living color lights every active cable, quadrant, arrow & meter at 60fps.
// The page draws and runs commands: what it is set to is the song's (song.labs.west), what can be done to it is
// ui/os/core/lab-west.js, its commands ui/os/app/lab-west.js, its sound a rack on a track (ui/os/core/rack-player.js). In the native
// plug-in there is no song: the same acts run on the state here, and the plug-in is told. With neither, a Web Audio engine plays it.
// In a rack it is one module with this drawing for its face (ui/rack-whole.js): make(hand) is another of it, set to the state of HAND, which
// says what a turn and a note do.
// Exports window.S88WestDistributor = { mount, stop, runtime, make, picture }.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const DSP = () => root.S88WestDistributorDsp, Store = root.S88LabStore, Player = () => root.S88RackPlayer && root.S88RackPlayer.of('west');
const NS = 'http://www.w3.org/2000/svg';

/** the drawing and all it is doing. HAND (null: the page) is a panel's in a rack: { state, track, turn(set, grip, held), done(), note(n, velocity), off(), say(text) }
 * @param {any} [hand] */
function make(hand = null) {
/** @returns {{native:boolean,ask:(cmd:string,...args:unknown[])=>Promise<unknown>}|undefined} */
const pluginPage = () => Reflect.get(root,'S88Page');
const isNative = () => !hand && !!(pluginPage()?.native || root.__JUCE__?.backend);
const _wdJuceCalls = new Map();
let _wdJuceNextId = 3e9;
let _wdJuceBound = false;
/** @param {string} cmd @param {...unknown} args */
function nativeCall(cmd, ...args) {
  if (!isNative()) return Promise.resolve(null);
  const page = pluginPage();
  if (page?.native) return page.ask(cmd, ...args);
  const backend = root.__JUCE__.backend;
  if (!_wdJuceBound) {
    _wdJuceBound = true;
    backend.addEventListener('__juce__complete', ({ promiseId, result }) => {
      const done = _wdJuceCalls.get(promiseId);
      if (done) { _wdJuceCalls.delete(promiseId); done(result); }
    });
  }
  return new Promise((resolve) => {
    const id = _wdJuceNextId++;
    _wdJuceCalls.set(id, resolve);
    backend.emitEvent('__juce__invoke', { name: 's88', params: [cmd, ...args], resultId: id });
  });
}
/** the state, whole, which of the shell's songs it belongs to (one that is gone does not take it), and the parameters a hand turned (plugins/ui/west.js) */
const tellNative = () => { const page = root.S88Page; nativeCall('wdSetState', JSON.stringify(runtime.state), page ? page.changes : -1, page && page.turned ? page.turned(runtime.state).join(' ') : ''); };
const westNoteNative = midi => { tellNative(); nativeCall('wdNote', midi, 0.88); };
const westStrikeNative = () => { tellNative(); for (let ch = 0; ch < 4; ch++) nativeCall('wdStrike', ch, Math.round(runtime.rt.pitch[ch])); };
let nativeSync = false;
function pushNativeState() {
  if (!isNative() || !runtime.state) return;
  if (nativeSync) return;
  nativeSync = true;
  Promise.resolve().then(() => { nativeSync = false; if (runtime.state) tellNative(); }); // (once for all that one act changed, and before the window can close)
}

// ---------------------------------------------------------------- the commands
/** a command of its sound: { play, note, strike, stop }; false where there is none to run */
const commanded = () => !!hand || !isNative() && !!(root.S88C && root.S88C.get('west.play') && root.S88 && root.S88.song);
const turning = ch => runtime.state.running && (runtime.state.rates[ch] || 0) > 0.005;
/** the lab's state as it is now, in the page's copy: a dial of the page's own sound that is turning stays where it has come to, and the power as it is */
function take(s) {
  const st = runtime.state, was = st && st.compass; if (!st) { runtime.state = { ...s, power: false }; return; }
  const pins = st.preset !== s.preset, leads = JSON.stringify(st.leads) !== JSON.stringify(s.leads); Object.assign(st, s, { power: st.power }); st.compass = s.compass.map((c, ch) => (!commanded() && turning(ch) && was ? was[ch] : { ...c }));
  if (leads) redrawLeads(); if (runtime.box && runtime.dom) { const sc = runtime.box.querySelector('[data-wd-scale]'); if (sc) sc.value = st.scale; const pre = runtime.box.querySelector('[data-wd-presets]'); if (pre) pre.value = st.preset; paintFrame(); }
}
/** one act by its name (lab-west.js) */
const run = (act, args) => {
  if (!hand) return !!runtime.page && runtime.page.run(act, args) !== false;
  const lab = Store.get('west'); if (lab.acts[act](runtime.state, args)) return false; const at = String(act === 'lead' ? args.from : args.to), id = at[0] + '.' + at[1];
  turn(act === 'lead' ? { ['lead' + id]: args.to } : { ['pin' + id]: Store.at(runtime.state, lab.setting(runtime.state, 'pin' + id).path) }); return true;
};
/** a hand on a control: what it moved goes to the commands, one drag one step */
const turn = values => {
  const lab = Store.get('west'), set = o => { for (const [id, value] of Object.entries(values)) { const x = lab.setting(o, id); if (x) Store.at(o, x.path.slice(0, -1))[x.path[x.path.length - 1]] = value; } };
  if (hand) { set(runtime.state); hand.turn(values, runtime.grip, runtime.drags.size > 0); return; }
  const p = runtime.page; if (!p) return; const s = p.now(); set(s); set(runtime.state); p.push(isNative() || !root.S88Doc ? runtime.state : s);
};
/** what a knob drawn here is called there: mix:1:2 is mix2.3 */
const named = id => { const [kind, a, b] = id.split(':'), n = +a + 1; return a == null ? kind : kind === 'mix' ? 'mix' + n + '.' + (+b + 1) : kind === 'vs' ? 'vs' + n + '.' + 'abcde'[+b] : (kind === 'dist' ? 'level' : 'rate') + n; };
const report = e => setStatus(String((e && e.message) || e));
/** its sound: on, a note, all four gates struck, off */
function sound(what, midi) {
  const st = runtime.state, was = st.power; st.power = what !== 'off';
  if (hand) { if (what === 'off') hand.off(); else hand.note(what === 'note' ? midi : 48, what === 'strike' ? 118 : 110); return; } // (C3 is the note it says, and another key moves all of it)
  if (isNative()) { if (what === 'note') westNoteNative(midi); else if (what === 'strike') westStrikeNative(); else tellNative(); return; }
  if (commanded()) { const r = root.S88C.exec(what === 'off' ? 'west.stop' : what === 'on' ? 'west.play' : 'west.' + what, what === 'note' ? { value: midi } : {}); if (r === false && what !== 'off') { st.power = was; setStatus(root.S88C.whyNot('west.play')); } else if (r && r.catch) r.catch(e => { st.power = false; report(e); }); return; }
  if (what === 'off') { if (runtime.audio) runtime.audio.stop(); return; }
  const A = runtime.audio || (runtime.audio = DSP().createAudioEngine()); A.start();
  if (what === 'note') A.triggerNote(midi, runtime.rt); else if (what === 'strike') for (let ch = 0; ch < 4; ch++) A.strikeChannel(ch, runtime.rt.pitch[ch], runtime.rt); else { DSP().stepControlTick(st, runtime.rt, 0.016); A.sync(st, runtime.rt); }
}

const runtime = {
  state: null,
  rt: null,
  audio: null,
  page: null,
  box: null,
  host: null,
  raf: 0,
  lastTs: 0,
  pace: null, // when to draw, the needle, and the one measurement it follows (ui/kit/true-lamps.js)
  needle: null,
  level: null,
  struck: '', // the note the dials are going round in, and how far it has been followed
  at: 0,
  told: null, // what the plug-in's engine last said
  asked: false,
  selectedSrc: null, // { fromCh, fromOut } while repatching a control lead
  dom: null,
  statusMsg: 'Press Power to hear it.',
  keyHandler: null,
  drags: new Set(), // the fingers on it, each what ends it
  grip: 0, // one hand on one control: one step of undo
};

// Geometry constants matching uploaded drawing proportions inside 1160x760 viewBox
const MIX_COLS_X = [166, 260, 358, 434];
const MIX_ROWS_Y = [248, 306, 364];
const MIX_JACK_X = [148, 170, 192, 236, 258, 280, 336, 358, 380, 416, 438, 460];
const MIX_JACK_Y = 202;

const DIST_KNOB_X = 562;
const DIST_ROWS_Y = [226, 270, 314, 358];
const DIST_COLS_X = [644, 676, 708, 740, 772];

const VS_BAY_CX = [188, 312, 436, 560];
const VS_QUIN_Y = 556;
const VS_QUIN_OFF = [
  [-24, -22], // A top-left
  [ 24, -22], // B top-right
  [ 24,  22], // C bottom-right
  [-24,  22], // D bottom-left
  [  0,   0], // E center
];
const VS_COMPASS_Y = 650;
const VS_COMPASS_R = 44;

const RATE_X = [644, 644, 644, 644];
const RATE_Y = [528, 574, 620, 666];

const VS_MAT_X = [690, 712, 734, 756, 778];
const VS_MAT_Y = [528, 574, 620, 666];

const PWR_RED_X = 966, PWR_BLK_X = 992, PWR_TERM_Y = 260;

const SK = () => root.S88Sketch;
const esc = s => SK().esc(s);
const sentence = s => root.S88MusicLabels.sentence(s);
const f1 = n => SK().f1(n);
const seededRng = (...a) => SK().seededRng(...a);
const freehandLineD = (...a) => SK().freehandLineD(...a);
const crookedBoxPaths = (...a) => SK().crookedBoxPaths(...a);
const sketchCircleD = (...a) => SK().sketchCircleD(...a);
const handWrite = (str, x, y, opts) => SK().handWrite(str, x, y, { ...(opts || {}), classPrefix: 'wd' });

// Procedural stains, coffee rings, dark smudges, crease grime & blotches on lighter vellum
function renderStainsSvg() {
  return `<g class="wd-stains" aria-hidden="true" pointer-events="none">
    <!-- Full-sheet seamless paper crinkle/tooth texture -->
    <rect x="-20" y="-30" width="1200" height="800" fill="#e6dfd0" opacity="0.20" filter="url(#wd-paper-grain)" style="mix-blend-mode:multiply"/>
    <!-- Heavy ink/toner blotch behind top speaker arrows (matches photo!) -->
    <ellipse cx="708" cy="126" rx="46" ry="22" fill="#231c13" opacity="0.26" filter="url(#wd-smudge)" transform="rotate(-12 708 126)"/>
    <ellipse cx="690" cy="116" rx="22" ry="14" fill="#18120c" opacity="0.22" filter="url(#wd-smudge)"/>
    <!-- Coffee ring stain upper-left -->
    <circle cx="152" cy="108" r="78" fill="none" stroke="#6c4d28" stroke-width="5.5" opacity="0.16" filter="url(#wd-smudge)"/>
    <circle cx="156" cy="110" r="76" fill="none" stroke="#4f3618" stroke-width="2.0" opacity="0.13"/>
    <!-- Dark grime/water stain along vertical center-right fold (x ~ 748) -->
    <ellipse cx="748" cy="392" rx="18" ry="170" fill="#3a2f1e" opacity="0.15" filter="url(#wd-smudge)"/>
    <ellipse cx="752" cy="542" rx="16" ry="110" fill="#2b2114" opacity="0.18" filter="url(#wd-smudge)"/>
    <!-- Eraser/graphite smudges inside bottom Voltage Source & upper-right -->
    <ellipse cx="322" cy="598" rx="64" ry="38" fill="#4e402c" opacity="0.14" filter="url(#wd-smudge)"/>
    <ellipse cx="566" cy="636" rx="48" ry="34" fill="#635034" opacity="0.14" filter="url(#wd-smudge)"/>
    <ellipse cx="1010" cy="196" rx="58" ry="42" fill="#735834" opacity="0.12" filter="url(#wd-smudge)"/>
    <!-- Scattered dark foxing blotches & pencil specks -->
    <circle cx="44" cy="488" r="14" fill="#524026" opacity="0.15" filter="url(#wd-smudge)"/>
    <circle cx="242" cy="462" r="22" fill="#665034" opacity="0.14" filter="url(#wd-smudge)"/>
    <circle cx="888" cy="660" r="32" fill="#524228" opacity="0.15" filter="url(#wd-smudge)"/>
    <circle cx="1096" cy="502" r="26" fill="#58462c" opacity="0.13" filter="url(#wd-smudge)"/>
    <circle cx="428" cy="238" r="16" fill="#3b3020" opacity="0.12" filter="url(#wd-smudge)"/>
    <!-- Stray graphite scribble ticks & eraser crumbs -->
    <path d="M 412 292 L 424 304 M 426 296 L 434 302 M 268 136 L 284 139 M 514 684 Q 528 692, 544 682 M 844 622 L 856 618" fill="none" stroke="#2c2419" stroke-width="1" opacity="0.28"/>
    <path d="M 94 264 L 96 266 M 618 430 L 622 434 M 804 416 L 809 412 M 368 446 L 382 444" fill="none" stroke="#362b1c" stroke-width="1.3" opacity="0.32"/>
  </g>`;
}

function knobAngle(val) {
  const v = Math.max(0, Math.min(1, Number(val || 0)));
  return -135 + v * 270;
}

function knobPtrCoords(cx, cy, r, val) {
  const rad = (knobAngle(val) - 90) * Math.PI / 180;
  return {
    x1: cx + Math.cos(rad) * (r * 0.25),
    y1: cy + Math.sin(rad) * (r * 0.25),
    x2: cx + Math.cos(rad) * (r * 0.88),
    y2: cy + Math.sin(rad) * (r * 0.88),
  };
}

function targetCoords(ld) {
  if (ld.toKind === 'mix') {
    const ch = Math.max(0, Math.min(3, ld.toCh | 0));
    const idx = Math.max(0, Math.min(2, ld.toIdx | 0));
    return { x: MIX_JACK_X[ch * 3 + idx], y: MIX_JACK_Y };
  }
  const ch = Math.max(0, Math.min(3, ld.toCh | 0));
  const o = Math.max(0, Math.min(4, ld.toIdx | 0));
  return { x: DIST_COLS_X[o], y: DIST_ROWS_Y[ch] };
}

function controlLeadPath(ld, idx) {
  const sx = VS_MAT_X[ld.fromOut];
  const sy = VS_MAT_Y[ld.fromCh];
  const dst = targetCoords(ld);
  if (ld.toKind === 'mix') {
    const bendX = 835 + (idx % 5) * 6;
    return `M ${sx} ${sy} C ${bendX} ${sy}, ${bendX} 448, ${dst.x} 448 S ${dst.x} 225, ${dst.x} ${dst.y}`;
  }
  // Sweep out to the right margin and arch gracefully into the Distributor matrix
  const lane = 804 + (ld.fromOut * 11) + (ld.fromCh * 4.5);
  const midY = (sy + dst.y) * 0.5;
  return `M ${sx} ${sy} C ${lane} ${sy - 6}, ${lane + 14} ${midY + 24}, ${lane + 8} ${midY} C ${lane + 2} ${dst.y + 34}, ${dst.x + 36} ${dst.y + 18}, ${dst.x} ${dst.y}`;
}

function renderKnobSvg(id, cx, cy, r, val, title, dataAttrs, showDots) {
  const ptr = knobPtrCoords(cx, cy, r, val);
  const seed = id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
  const mainLoop = sketchCircleD(cx, cy, r, seed, 0.16, 0.85);
  const ghostLoop = sketchCircleD(cx + 1.3, cy - 1.0, r * 0.95, seed + 19, 0.18, 0.55);
  let dots = '';
  if (showDots) {
    const rng = seededRng(seed + 5);
    for (let i = 0; i < 5; i++) {
      const a = (-150 + i * 28) * Math.PI / 180;
      const dx = cx + Math.cos(a) * (r + 7.5 + rng() * 1.6);
      const dy = cy + Math.sin(a) * (r + 7.5 + rng() * 1.6);
      dots += `<circle cx="${f1(dx)}" cy="${f1(dy)}" r="1.35" fill="#231e16" opacity="0.78"/>`;
    }
  }
  return `<g class="wd-knob" data-wd-knob="${esc(id)}" ${dataAttrs || ''} role="slider" tabindex="0" aria-label="${esc(title)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(val * 100)}">
    <title>${esc(title)}</title>
    ${dots}
    <circle class="wd-knob-hit" cx="${cx}" cy="${cy}" r="${r + 4}"/>
    <circle class="wd-knob-glow" cx="${cx}" cy="${cy}" r="${r + 3.8}" data-wd-kglow="${esc(id)}"/>
    <path class="wd-knob-ring" d="${mainLoop}" filter="url(#wd-pencil)"/>
    <path class="wd-knob-ghost" d="${ghostLoop}"/>
    <line class="wd-knob-ptr" x1="${f1(ptr.x1)}" y1="${f1(ptr.y1)}" x2="${f1(ptr.x2)}" y2="${f1(ptr.y2)}" data-wd-kptr="${esc(id)}"/>
  </g>`;
}

function renderSvgMarkup(state) {
  const D = DSP();
  const chs = D.CHANNELS;
  const outs = D.OUTPUTS;
  const qLabels = D.QUINCUNX_LABELS;

  // 1. 12 Mixer input jacks + 4 chunky hand-sketched jumper cables into Distributor
  const mixJacks = [];
  for (let ch = 0; ch < 4; ch++) {
    for (let k = 0; k < 3; k++) {
      const idx = ch * 3 + k;
      const jx = MIX_JACK_X[idx];
      const jy = MIX_JACK_Y + ((idx % 3) - 1) * 0.9;
      mixJacks.push(`<g class="wd-jack" data-wd-target="mix:${ch}:${k}" role="button" tabindex="${idx ? -1 : 0}" aria-label="Mixer ${ch + 1} ${chs[ch].inputs[k]}">
        <title>Ch ${ch + 1} (${chs[ch].name}) — ${chs[ch].inputs[k]} jack</title>
        <circle class="wd-knob-hit" cx="${jx}" cy="${jy}" r="11"/>
        <path class="wd-jack-ring" d="${sketchCircleD(jx, jy, 4.8, 300 + idx, 0.14, 0.4)}"/>
        <circle class="wd-jack-dot" cx="${jx}" cy="${jy}" r="2.8" fill="${chs[ch].color}" data-wd-mjdot="${ch}:${k}"/>
      </g>`);
    }
  }

  // 4 bundled curved multi-stroke jumper cables bridging Mixer top jacks -> Distributor channel knobs
  const jumpers = chs.map((ch, i) => {
    const sx = MIX_JACK_X[i * 3];
    const sy = MIX_JACK_Y - 5;
    const tx = DIST_KNOB_X - 24;
    const ty = DIST_ROWS_Y[i] - 4;
    const archY = 126 + i * 8;
    const d = `M ${sx} ${sy} C ${sx - 4} ${archY - 2}, ${tx - 58} ${archY + 4}, ${tx} ${ty}`;
    const d2 = `M ${sx + 1.5} ${sy + 1} C ${sx + 2} ${archY + 3.5}, ${tx - 62} ${archY - 1.5}, ${tx - 1} ${ty + 2.5}`;
    return `<g filter="url(#wd-pencil)">
      <path class="wd-lead-base" d="${d}" style="stroke-width:2.5;stroke-opacity:0.58"/>
      <path class="wd-lead-base" d="${d2}" style="stroke-width:1.2;stroke-opacity:0.42"/>
      <path class="wd-lead-glow" d="${d}" stroke="${ch.color}" data-wd-jumper="${i}"/>
      <path class="wd-lead-flow" d="${d}" stroke="${ch.color}" data-wd-jflow="${i}"/>
    </g>`;
  }).join('');

  // 2. 12 Mixer rotary knobs (4 channels x 3 inputs)
  const mixKnobs = [];
  for (let ch = 0; ch < 4; ch++) {
    for (let k = 0; k < 3; k++) {
      const label = msg('west-mixer-knob',{index:ch + 1,name:chs[ch].name,input:chs[ch].inputs[k]});
      const rng = seededRng(500 + ch * 11 + k * 3);
      const kx = MIX_COLS_X[ch] + rng() * 2.2;
      const ky = MIX_ROWS_Y[k] + rng() * 2.0;
      mixKnobs.push(renderKnobSvg(
        `mix:${ch}:${k}`, kx, ky, 17, state.mixer[ch][k],
        label, `data-wd-mix="${ch}:${k}"`, false
      ));
      mixKnobs.push(handWrite(chs[ch].inputs[k], kx, ky + 30, { size: 9.2, align: 'middle', italic: true, strokeWidth: 1.0, opacity: 0.72, seed: 510 + ch * 7 + k }));
    }
  }

  // 3. Distributor channel knobs (1..4) + 4x5 matrix jacks + 5 speaker arrows
  const distEls = [];
  for (let ch = 0; ch < 4; ch++) {
    const ry = DIST_ROWS_Y[ch];
    distEls.push(handWrite(String(ch + 1), DIST_KNOB_X - 30, ry + 5, { size: 13.5, align: 'end', strokeWidth: 1.4, seed: 600 + ch }));
    distEls.push(renderKnobSvg(
      `dist:${ch}`, DIST_KNOB_X, ry, 13.5, state.distLevel[ch],
      `Distributor Ch ${ch + 1} (${chs[ch].name}) Level`, `data-wd-dist="${ch}"`, false
    ));
    for (let o = 0; o < 5; o++) {
      const ox = DIST_COLS_X[o];
      distEls.push(`<g class="wd-jack" data-wd-target="dist:${ch}:${o}" data-wd-pin="${ch}:${o}" role="button" tabindex="${ch || o ? -1 : 0}" aria-label="Distributor ${ch + 1} to ${outs[o].code}">
        <title>Distributor ${ch + 1} → ${outs[o].code} (${outs[o].label}) — click to pin or complete repatch</title>
        <circle class="wd-knob-hit" cx="${ox}" cy="${ry}" r="15"/>
        <path class="wd-jack-ring" d="${sketchCircleD(ox, ry, 5.2, 620 + ch * 9 + o, 0.17, 0.65)}"/>
        <circle class="wd-jack-dot" cx="${ox}" cy="${ry}" r="3.2" data-wd-djdot="${ch}:${o}"/>
      </g>`);
    }
  }
  for (let o = 0; o < 5; o++) {
    const ox = DIST_COLS_X[o];
    const spreadX = ox + (o - 2) * 8;
    const tipY = 76 + Math.abs(o - 2) * 4;
    distEls.push(handWrite(outs[o].code, ox, 200, { size: 10.5, align: 'middle', strokeWidth: 1.35, seed: 690 + o }));
    distEls.push(`<g filter="url(#wd-pencil)">
      <path class="wd-speaker-shaft" d="M ${ox} 162 Q ${ox + (o - 2) * 5} 122, ${spreadX} ${tipY + 10}" data-wd-outshaft="${o}"/>
      <polygon class="wd-speaker-head" points="${spreadX},${tipY} ${spreadX - 6},${tipY + 13} ${spreadX + 6},${tipY + 12}" data-wd-outhead="${o}"/>
      ${handWrite(outs[o].label, spreadX + 3, tipY - 6, { size: 10.8, rotate: -56 + (o % 2 ? 3 : -2.5), italic: true, strokeWidth: 1.15, seed: 695 + o })}
    </g>`);
  }

  // 4. Bottom VOLTAGE SOURCE: 4 bays of quincunx (A/B/C/D/E) knobs + double-sketched compass dials
  const vsEls = [];
  for (let ch = 0; ch < 4; ch++) {
    const cx = VS_BAY_CX[ch];
    // Quincunx 5 knobs
    for (let q = 0; q < 5; q++) {
      const rng = seededRng(700 + ch * 13 + q);
      const kx = cx + VS_QUIN_OFF[q][0] + rng() * 1.8;
      const ky = VS_QUIN_Y + VS_QUIN_OFF[q][1] + rng() * 1.8;
      vsEls.push(renderKnobSvg(
        `vs:${ch}:${q}`, kx, ky, 10.5, state.vsKnobs[ch][q],
        `Voltage Source ${ch + 1} (${chs[ch].name}) · ${qLabels[q]}`, `data-wd-vs="${ch}:${q}"`, false
      ));
      if (ch === 0) {
        const lx = kx + (q === 0 || q === 3 ? -20 : (q === 1 || q === 2 ? 20 : 0));
        const ly = ky + (q === 4 ? -15 : 4);
        vsEls.push(handWrite(qLabels[q], lx, ly, { size: 10.5, align: 'middle', strokeWidth: 1.35, seed: 760 + q }));
      }
    }
    // Hand-drawn double-loop circular quadrant compass dial with skewed crosshairs
    const cy = VS_COMPASS_Y;
    const r = VS_COMPASS_R;
    const sk = (ch % 2 ? 1 : -1) * 2.8;
    vsEls.push(`<g class="wd-compass" data-wd-compass="${ch}" role="slider" tabindex="0" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" aria-label="Compass ${ch + 1} ${chs[ch].name}">
      <title>Drag inside compass ${ch + 1} (${chs[ch].name}) to steer A/B/C/D/E spatial voltages</title>
      <circle class="wd-knob-hit" cx="${cx}" cy="${cy}" r="${r + 4}"/>
      <path class="wd-compass-quad" d="M ${cx} ${cy} L ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx - r} ${cy} Z" fill="${chs[ch].color}" data-wd-cquad="${ch}:0"/>
      <path class="wd-compass-quad" d="M ${cx} ${cy} L ${cx + r} ${cy} A ${r} ${r} 0 0 0 ${cx} ${cy - r} Z" fill="${chs[ch].color}" data-wd-cquad="${ch}:1"/>
      <path class="wd-compass-quad" d="M ${cx} ${cy} L ${cx} ${cy + r} A ${r} ${r} 0 0 0 ${cx + r} ${cy} Z" fill="${chs[ch].color}" data-wd-cquad="${ch}:2"/>
      <path class="wd-compass-quad" d="M ${cx} ${cy} L ${cx - r} ${cy} A ${r} ${r} 0 0 0 ${cx} ${cy + r} Z" fill="${chs[ch].color}" data-wd-cquad="${ch}:3"/>
      <path class="wd-compass-ring" d="${sketchCircleD(cx, cy, r, 800 + ch * 17, 0.13, 0.92)}" filter="url(#wd-pencil)"/>
      <path class="wd-compass-ghost" d="${sketchCircleD(cx + 2.2, cy - 1.8, r * 0.94, 850 + ch * 19, 0.16, 0.72)}"/>
      <path class="wd-thin" d="${sketchCircleD(cx, cy, r * 0.42, 880 + ch * 13, 0.16, 0.72)}"/>
      <path class="wd-thin" d="${freehandLineD(cx - r - 3, cy + sk, cx + r + 2, cy - sk, 3.0, 900 + ch, 1)}"/>
      <path class="wd-thin" d="${freehandLineD(cx - sk, cy - r - 2, cx + sk, cy + r + 3, 3.0, 910 + ch, 1)}"/>
      <polyline class="wd-compass-trail" points="" stroke="${chs[ch].color}" data-wd-ctrail="${ch}"/>
      <circle class="wd-compass-puck" cx="${cx + state.compass[ch].x * (r * 0.78)}" cy="${cy + state.compass[ch].y * (r * 0.78)}" r="6" data-wd-cpuck="${ch}"/>
    </g>`);
    vsEls.push(handWrite(chs[ch].name, cx, cy + r + 13, { size: 9.0, align: 'middle', stroke: chs[ch].color, strokeWidth: 1.05, opacity: 0.85, seed: 920 + ch }));
  }

  // 4 Rate knobs with dotted left arcs
  const rateEls = [];
  for (let ch = 0; ch < 4; ch++) {
    rateEls.push(renderKnobSvg(
      `rate:${ch}`, RATE_X[ch], RATE_Y[ch], 12.5, state.rates[ch],
      `Orbit Rate ${ch + 1} (${chs[ch].name}) — 0 = manual XY`, `data-wd-rate="${ch}"`, true
    ));
  }

  // 4x5 Voltage Source control-lead output matrix
  const vsMatEls = [];
  for (let o = 0; o < 5; o++) {
    vsMatEls.push(handWrite(outs[o].code, VS_MAT_X[o], 514, { size: 10.5, align: 'middle', strokeWidth: 1.35, seed: 950 + o }));
  }
  for (let ch = 0; ch < 4; ch++) {
    vsMatEls.push(handWrite(String(ch + 1), 676, VS_MAT_Y[ch] + 5, { size: 13.5, align: 'end', strokeWidth: 1.4, seed: 960 + ch }));
    for (let o = 0; o < 5; o++) {
      const mx = VS_MAT_X[o];
      const my = VS_MAT_Y[ch];
      vsMatEls.push(`<g class="wd-jack" data-wd-src="${ch}:${o}" role="button" tabindex="${ch || o ? -1 : 0}" aria-label="Voltage ${ch + 1} ${outs[o].code}">
        <title>Voltage Source ${ch + 1}·${outs[o].code} — click then click any top Distributor or Mixer jack to repatch</title>
        <circle class="wd-knob-hit" cx="${mx}" cy="${my}" r="11"/>
        <path class="wd-jack-ring" d="${sketchCircleD(mx, my, 4.6, 980 + ch * 7 + o, 0.17, 0.65)}"/>
        <circle class="wd-jack-dot" cx="${mx}" cy="${my}" r="2.7" fill="${chs[ch].color}" data-wd-vsdot="${ch}:${o}"/>
      </g>`);
    }
  }

  // 5. Sweeping curved control leads (bottom VS -> top Distributor/Mixer)
  const leadsHtml = state.leads.map((ld, i) => {
    const d = controlLeadPath(ld, i);
    const col = chs[ld.fromCh].color;
    return `<g>
      <path class="wd-lead-base" d="${d}" data-wd-lbase="${i}"/>
      <path class="wd-lead-glow" d="${d}" stroke="${col}" data-wd-lglow="${i}"/>
      <path class="wd-lead-flow" d="${d}" stroke="${col}" data-wd-lflow="${i}"/>
    </g>`;
  }).join('');

  // 6. Power leads (Red & Black) sweeping from Power Supply unit to Distributor & Voltage Source
  const pwrLeads = `
    <path class="wd-power-lead is-red" d="M ${PWR_RED_X} ${PWR_TERM_Y + 6} C 950 380, 880 280, 825 182 C 805 148, 795 148, 782 155"/>
    <path class="wd-power-lead is-black" d="M ${PWR_BLK_X} ${PWR_TERM_Y + 6} C 986 420, 898 310, 825 190 C 808 160, 794 156, 774 162"/>
    <path class="wd-power-lead is-red" d="M ${PWR_RED_X} ${PWR_TERM_Y + 6} C 995 450, 912 465, 766 492"/>
    <path class="wd-power-lead is-black" d="M ${PWR_BLK_X} ${PWR_TERM_Y + 6} C 1020 480, 932 490, 750 492"/>
  `;

  return `<svg class="wd-svg" viewBox="0 -30 1160 772" width="1160" height="772" role="group" aria-label="West Distributor quadraphonic modular synthesizer schematic">
    <defs>
      <filter id="wd-paper-grain" x="0%" y="0%" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.032" numOctaves="5" seed="17" result="noise"/>
        <feDiffuseLighting in="noise" lighting-color="#f5eedb" surfaceScale="1.9">
          <feDistantLight azimuth="46" elevation="54"/>
        </feDiffuseLighting>
      </filter>
      <filter id="wd-pencil" x="-8%" y="-8%" width="116%" height="116%">
        <feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="3" seed="9" result="turb"/>
        <feDisplacementMap in="SourceGraphic" in2="turb" scale="2.1" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id="wd-smudge" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="8.5"/>
      </filter>
    </defs>

    <!-- Aged stains, blotches, coffee ring & crease grime -->
    ${renderStainsSvg()}

    <!-- Top-left handwritten annotations (genuine vector pen strokes) -->
    ${handWrite('inputs (12 total;', 42, 138, { size: 12.5, italic: true, rotate: -3.2, seed: 11 })}
    ${handWrite('3 per channel)', 64, 158, { size: 12.5, italic: true, rotate: -2.0, seed: 12 })}
    <path class="wd-ink-arrow" d="M 88 164 Q 88 199, 138 202" filter="url(#wd-pencil)"/>
    <polyline class="wd-ink-arrow" points="131,197 139,202 132,207" filter="url(#wd-pencil)"/>

    ${handWrite('to power amplifiers', 332, 84, { size: 12.2, italic: true, rotate: -2.0, seed: 15 })}
    ${handWrite('(microphone or other', 322, 102, { size: 11.4, italic: true, rotate: -1.4, seed: 16 })}
    ${handWrite('low level inputs)', 330, 120, { size: 11.4, italic: true, rotate: -1.8, seed: 17 })}
    <path class="wd-ink-arrow" d="M 526 98 Q 570 94, 610 112" filter="url(#wd-pencil)"/>
    <polyline class="wd-ink-arrow" points="601,114 611,112 604,104" filter="url(#wd-pencil)"/>

    <!-- Top-left Chassis: MIXER | MIXER | DISTRIBUTOR (visibly crooked freehand non-90° box) -->
    <g filter="url(#wd-pencil)">
      ${crookedBoxPaths([[116, 158], [798, 150], [791, 406], [122, 401]], 100, 'wd-chassis', 'wd-chassis-ghost')}
      <path class="wd-divider" d="${freehandLineD(310, 153, 315, 406, 4.4, 121, 2)}"/>
      <path class="wd-divider" d="${freehandLineD(486, 151, 481, 406, 4.6, 122, 2)}"/>
    </g>
    ${handWrite('MIXER', 214, 178, { size: 12.5, align: 'middle', wide: true, strokeWidth: 1.45, rotate: -2.4, seed: 131 })}
    ${handWrite('MIXER', 398, 177, { size: 12.5, align: 'middle', wide: true, strokeWidth: 1.45, rotate: 1.8, seed: 132 })}
    ${handWrite('DISTRIBUTOR', 638, 177, { size: 12.5, align: 'middle', wide: true, strokeWidth: 1.45, rotate: -1.6, seed: 133 })}

    <!-- Bottom Chassis: VOLTAGE SOURCE (bowed & crooked freehand box) -->
    <g filter="url(#wd-pencil)">
      ${crookedBoxPaths([[121, 495], [792, 488], [797, 712], [116, 717]], 200, 'wd-chassis', 'wd-chassis-ghost')}
      <path class="wd-divider" d="${freehandLineD(615, 488, 620, 716, 4.6, 221, 2)}"/>
      <path class="wd-divider" d="${freehandLineD(670, 489, 665, 715, 4.2, 222, 2)}"/>
    </g>
    ${handWrite('VOLTAGE SOURCE', 366, 517, { size: 12.5, align: 'middle', wide: true, strokeWidth: 1.45, rotate: -1.5, seed: 231 })}

    <!-- Top-right Power Supply / Monitor unit (tilted slightly left like the photo!) -->
    <g filter="url(#wd-pencil)">
      ${crookedBoxPaths([[939, 34], [1106, 42], [1114, 278], [932, 282]], 300, 'wd-chassis', 'wd-chassis-ghost')}
      <polygon class="wd-meter-win" points="956,54 1088,59 1091,141 954,138"/>
      ${crookedBoxPaths([[956, 54], [1088, 59], [1091, 141], [954, 138]], 310, 'wd-chassis', 'wd-chassis-ghost')}
      <path class="wd-divider" d="${freehandLineD(933, 213, 1112, 216, 3.8, 321, 2)}"/>
      <path class="wd-divider" d="${freehandLineD(932, 249, 1113, 246, 3.6, 322, 2)}"/>
    </g>
    <!-- VU scale arc & ticks -->
    <path class="wd-thin" d="M 974 126 A 64 64 0 0 1 1072 126" filter="url(#wd-pencil)"/>
    ${handWrite('VU', 1023, 114, { size: 9.8, align: 'middle', strokeWidth: 1.05, opacity: 0.65, rotate: 2.0, seed: 330 })}
    <line class="wd-meter-needle" x1="1023" y1="136" x2="982" y2="78" data-wd-needle="1"/>
    <circle cx="1023" cy="136" r="4" fill="#201b14"/>

    ${renderKnobSvg('master', 1023, 178, 22, state.master, 'Master Output Level', 'data-wd-master="1"', false)}
    ${handWrite('MASTER', 1023, 210, { size: 8.8, align: 'middle', strokeWidth: 1.0, opacity: 0.72, rotate: -1.8, seed: 331 })}
    ${renderKnobSvg('spring', 1023, 232, 12.5, state.spring, 'Spring Reverb Send', 'data-wd-spring="1"', false)}
    ${handWrite('SPR', 1064, 236, { size: 9.0, align: 'middle', strokeWidth: 1.0, opacity: 0.70, rotate: 2.4, seed: 332 })}

    <!-- Twin power banana terminals -->
    <circle cx="${PWR_RED_X}" cy="${PWR_TERM_Y}" r="5.5" fill="#c82e18" stroke="#1e1912" stroke-width="1.5"/>
    <circle cx="${PWR_BLK_X}" cy="${PWR_TERM_Y}" r="5.5" fill="#201b14" stroke="#1e1912" stroke-width="1.5"/>

    <!-- 3 pilot switches on bottom right of Power Supply unit -->
    <g class="wd-switch" data-wd-btn="power" role="button" tabindex="0" aria-label="Power on or off">
      <title>POWER — energize West Distributor & audio engine</title>
      <circle class="wd-knob-hit" cx="1040" cy="264" r="12"/>
      <circle class="wd-switch-body" cx="1040" cy="264" r="6.5"/>
      <circle class="wd-switch-led" cx="1040" cy="264" r="3" data-wd-led="power"/>
    </g>
    <g class="wd-switch" data-wd-btn="orbit" role="button" tabindex="0" aria-label="Pause or run orbits">
      <title>ORBIT — run or freeze quadrature voltage orbits</title>
      <circle class="wd-knob-hit" cx="1064" cy="264" r="12"/>
      <circle class="wd-switch-body" cx="1064" cy="264" r="6.5"/>
      <circle class="wd-switch-led" cx="1064" cy="264" r="3" data-wd-led="orbit"/>
    </g>
    <g class="wd-switch" data-wd-btn="strike" role="button" tabindex="0" aria-label="Strike all low pass gates">
      <title>STRIKE — ping all 4 vactrol low-pass gates</title>
      <circle class="wd-knob-hit" cx="1088" cy="264" r="12"/>
      <circle class="wd-switch-body" cx="1088" cy="264" r="6.5"/>
      <circle class="wd-switch-led" cx="1088" cy="264" r="3" data-wd-led="strike"/>
    </g>

    <!-- Power leads & Control leads callouts -->
    <g filter="url(#wd-pencil)">${pwrLeads}</g>
    ${handWrite('POWER LEADS', 984, 424, { size: 12.2, italic: true, strokeWidth: 1.35, rotate: -2.2, seed: 340 })}
    ${handWrite('(RED, BLACK)', 984, 444, { size: 11.4, italic: true, strokeWidth: 1.25, rotate: -1.6, seed: 341 })}
    <path class="wd-ink-arrow" d="M 976 420 Q 946 410, 922 390" filter="url(#wd-pencil)"/>
    <polyline class="wd-ink-arrow" points="925,399 921,389 931,391" filter="url(#wd-pencil)"/>

    ${handWrite('control leads', 964, 558, { size: 12.6, italic: true, strokeWidth: 1.35, rotate: 2.2, seed: 342 })}
    <path class="wd-ink-arrow" d="M 956 550 Q 890 546, 858 552" filter="url(#wd-pencil)"/>
    <polyline class="wd-ink-arrow" points="866,547 857,552 866,557" filter="url(#wd-pencil)"/>

    <!-- Signal cable layers -->
    <g data-wd-leads="1" filter="url(#wd-pencil)">${leadsHtml}</g>
    <g>${jumpers}</g>

    <!-- Interactive hardware overlays -->
    <g>${mixJacks.join('')}</g>
    <g>${mixKnobs.join('')}</g>
    <g>${distEls.join('')}</g>
    <g>${vsEls.join('')}</g>
    <g>${rateEls.join('')}</g>
    <g>${vsMatEls.join('')}</g>
  </svg>`;
}

function renderMarginHtml(state) {
  const D = DSP(), b = (attr, name, on) => `<button type="button" class="p-btn${on ? ' active' : ''}" ${attr}>${name}</button>`;
  const presetOpts = Object.values(D.PRESETS).map(p =>
    `<option value="${p.id}"${state.preset === p.id ? ' selected' : ''}>${esc(sentence(p.name))}</option>`).join('');
  const scaleOpts = Object.keys(D.SCALES).map(sc =>
    `<option value="${sc}"${state.scale === sc ? ' selected' : ''}>${esc(sentence(sc))}</option>`).join('');
  const plates = [0, 2, 4, 5, 7].map((semi, i) => b(`data-wd-plate="${semi}"`, String(i + 1))).join('');
  const legend = D.CHANNELS.map(ch => `<span class="paper-dot"><i style="background:${ch.color}"></i>${ch.short}</span>`).join('');
  return `<div class="paper-bar">
      ${b('data-wd-btn="power"', state.power ? msg('instrument-power-on') : msg('instrument-power-off'), state.power)}
      ${b('data-wd-btn="orbit"', state.running ? msg('west-orbit-on') : msg('west-orbit-paused'), state.running)}
      ${b('data-wd-btn="strike"', 'Strike')}${b('data-wd-btn="reset"', 'Reset leads')}
      <select class="p-field" data-wd-presets aria-label="Patch">${presetOpts}</select>
      <select class="p-field" data-wd-scale="1" aria-label="Scale">${scaleOpts}</select>
      ${b('data-wd-btn="export"', 'Open as a rack')}${b('data-wd-btn="edit-spl"', 'Script')}
    </div>
    <div class="paper-bar"><span class="paper-say">Touch plates</span>${plates}<span>${legend}</span></div>
    <p class="paper-say" data-wd-status="1">${esc(runtime.statusMsg)}</p>`;
}

function setStatus(msg) {
  if (hand) { hand.say(msg); return; }
  runtime.statusMsg = msg;
  if (runtime.box) {
    const el = runtime.box.querySelector('[data-wd-status]');
    if (el) el.textContent = msg;
  }
}

function cacheDom() {
  if (!runtime.box) { runtime.dom = null; return; }
  const b = runtime.box;
  runtime.dom = {
    sheet: b.querySelector('.wd-sheet'),
    needle: b.querySelector('[data-wd-needle]'),
    pwrBtn: b.querySelector('.p-btn[data-wd-btn="power"]'),
    orbitBtn: b.querySelector('.p-btn[data-wd-btn="orbit"]'),
    ledPower: b.querySelector('[data-wd-led="power"]'),
    ledOrbit: b.querySelector('[data-wd-led="orbit"]'),
    ledStrike: b.querySelector('[data-wd-led="strike"]'),
    leadsWrap: b.querySelector('[data-wd-leads]'),
    kptrs: {},
    kglows: {},
    jumpers: [0,1,2,3].map(i => b.querySelector(`[data-wd-jumper="${i}"]`)),
    jflows: [0,1,2,3].map(i => b.querySelector(`[data-wd-jflow="${i}"]`)),
    outShafts: [0,1,2,3,4].map(o => b.querySelector(`[data-wd-outshaft="${o}"]`)),
    outHeads: [0,1,2,3,4].map(o => b.querySelector(`[data-wd-outhead="${o}"]`)),
    cpucks: [0,1,2,3].map(ch => b.querySelector(`[data-wd-cpuck="${ch}"]`)),
    ctrails: [0,1,2,3].map(ch => b.querySelector(`[data-wd-ctrail="${ch}"]`)),
    cquads: [0,1,2,3].map(ch => [0,1,2,3].map(q => b.querySelector(`[data-wd-cquad="${ch}:${q}"]`))),
    djdots: [0,1,2,3].map(ch => [0,1,2,3,4].map(o => b.querySelector(`[data-wd-djdot="${ch}:${o}"]`))),
    vsdots: [0,1,2,3].map(ch => [0,1,2,3,4].map(o => b.querySelector(`[data-wd-vsdot="${ch}:${o}"]`))),
    mjdots: [0,1,2,3].map(ch => [0,1,2].map(k => b.querySelector(`[data-wd-mjdot="${ch}:${k}"]`))),
    lbases: [],
    lglows: [],
    lflows: [],
  };
  b.querySelectorAll('[data-wd-kptr]').forEach(el => { runtime.dom.kptrs[el.getAttribute('data-wd-kptr')] = el; });
  b.querySelectorAll('[data-wd-kglow]').forEach(el => { runtime.dom.kglows[el.getAttribute('data-wd-kglow')] = el; });
  cacheLeadDom();
}

function cacheLeadDom() {
  if (!runtime.dom || !runtime.box) return;
  runtime.dom.lbases = [...runtime.box.querySelectorAll('[data-wd-lbase]')];
  runtime.dom.lglows = [...runtime.box.querySelectorAll('[data-wd-lglow]')];
  runtime.dom.lflows = [...runtime.box.querySelectorAll('[data-wd-lflow]')];
}

function updateKnobVisual(id, cx, cy, r, val, glowColor, glowOpacity) {
  const d = runtime.dom;
  if (!d) return;
  const ptr = d.kptrs[id];
  if (ptr) {
    const p = knobPtrCoords(cx, cy, r, val);
    ptr.setAttribute('x1', f1(p.x1));
    ptr.setAttribute('y1', f1(p.y1));
    ptr.setAttribute('x2', f1(p.x2));
    ptr.setAttribute('y2', f1(p.y2));
  }
  const gl = d.kglows[id];
  if (gl) {
    if (glowOpacity > 0.02 && glowColor) {
      gl.setAttribute('stroke', glowColor);
      gl.style.opacity = f1(Math.min(1, glowOpacity));
    } else {
      gl.style.opacity = '0';
    }
  }
}

function paintFrame() {
  const d = runtime.dom;
  const st = runtime.state;
  const rt = runtime.rt;
  const D = DSP();
  if (!d || !st || !rt) return;

  d.sheet.classList.toggle('is-powered', !!st.power);
  if (d.pwrBtn) {
    d.pwrBtn.classList.toggle('active', !!st.power);
    d.pwrBtn.textContent = st.power ? msg('instrument-power-on') : msg('instrument-power-off');
  }
  if (d.orbitBtn) {
    d.orbitBtn.classList.toggle('active', !!st.running);
    d.orbitBtn.textContent = st.running ? msg('west-orbit-on') : msg('west-orbit-paused');
  }
  if (d.ledPower) d.ledPower.style.fill = st.power ? '#d9381e' : '#5a544a';
  if (d.ledOrbit) d.ledOrbit.style.fill = (st.power && st.running) ? '#0b9e68' : '#5a544a';
  if (d.ledStrike) d.ledStrike.style.fill = Math.max(...rt.pulseFlash) > 0.25 ? '#e07a00' : '#5a544a';

  // Mixer knobs & input dots
  for (let ch = 0; ch < 4; ch++) {
    const col = D.CHANNELS[ch].color;
    const lv = rt.chLevel[ch], sounding = st.power && rt.lpg[ch] > 0;
    for (let k = 0; k < 3; k++) {
      updateKnobVisual(`mix:${ch}:${k}`, MIX_COLS_X[ch], MIX_ROWS_Y[k], 17, st.mixer[ch][k], col, st.power ? lv * st.mixer[ch][k] : 0);
      const md = d.mjdots[ch][k];
      if (md) md.style.opacity = sounding ? f1(0.15 + st.mixer[ch][k] * 0.85) : '0';
    }
    // Distributor channel knob + jumper cable glow
    updateKnobVisual(`dist:${ch}`, DIST_KNOB_X, DIST_ROWS_Y[ch], 13.5, st.distLevel[ch], col, st.power ? lv * 0.95 : 0);
    const jg = d.jumpers[ch];
    const jf = d.jflows[ch];
    if (jg) {
      jg.style.strokeOpacity = sounding ? f1(0.16 + lv * 0.82) : '0';
      jg.style.strokeWidth = f1(1.8 + lv * 3.8);
    }
    if (jf) {
      jf.style.opacity = st.power && lv > 0.04 ? f1(0.35 + lv * 0.65) : '0';
    }
    // Compass puck, trail & glowing active quadrants
    const cx = VS_BAY_CX[ch];
    const cy = VS_COMPASS_Y;
    const hand = rt.hand[ch] || st.compass[ch], puck = d.cpucks[ch];
    if (puck) {
      puck.setAttribute('cx', f1(cx + hand.x * (VS_COMPASS_R * 0.78)));
      puck.setAttribute('cy', f1(cy + hand.y * (VS_COMPASS_R * 0.78)));
      puck.setAttribute('fill', st.power ? col : '#e7e1d1'); puck.style.opacity = rt.fast[ch] ? '0' : '';
    }
    const trail = d.ctrails[ch];
    if (trail) {
      const pts = rt.trails[ch].map(pt => `${f1(cx + pt[0] * (VS_COMPASS_R * 0.78))},${f1(cy + pt[1] * (VS_COMPASS_R * 0.78))}`).join(' ');
      trail.setAttribute('points', pts);
      trail.style.opacity = st.power ? '0.68' : '0';
    }
    const qw = rt.volts[ch];
    for (let q = 0; q < 4; q++) {
      const qe = d.cquads[ch][q];
      if (qe) qe.style.opacity = st.power ? f1(qw[q] * 0.34) : '0';
    }
    for (let q = 0; q < 5; q++) {
      updateKnobVisual(`vs:${ch}:${q}`, cx + VS_QUIN_OFF[q][0], VS_QUIN_Y + VS_QUIN_OFF[q][1], 10.5, st.vsKnobs[ch][q], col, st.power ? qw[q] * 0.9 : 0);
    }
    // Rate knob flashes on quadrant strike
    updateKnobVisual(`rate:${ch}`, RATE_X[ch], RATE_Y[ch], 12.5, st.rates[ch], col, st.power ? rt.pulseFlash[ch] : 0);

    // Bottom VS matrix dots & top Distributor matrix dots
    for (let o = 0; o < 5; o++) {
      const vd = d.vsdots[ch][o];
      if (vd) vd.style.opacity = sounding ? f1(0.1 + qw[o] * 0.9) : '0';
      const dg = rt.distGain[ch][o];
      const dd = d.djdots[ch][o];
      if (dd) {
        dd.setAttribute('fill', col);
        dd.style.opacity = sounding ? f1(0.08 + dg * 0.92) : '0';
      }
    }
  }

  // Sweeping control leads glow & flow
  for (let i = 0; i < st.leads.length; i++) {
    const v = rt.leadVolt[i] || 0;
    const lg = d.lglows[i];
    const lf = d.lflows[i];
    if (lg) {
      lg.style.strokeOpacity = v > 0 ? f1(0.1 + v * 0.85) : '0';
      lg.style.strokeWidth = f1(1.3 + v * 3.1);
    }
    if (lf) {
      lf.style.opacity = (st.power && v > 0.14) ? f1(Math.min(1, v * 0.95)) : '0';
    }
  }

  // 5 upward speaker arrows: blend colors & scale width by output RMS
  for (let o = 0; o < 5; o++) {
    const lv = rt.outLevel[o];
    const col = st.power && lv > 0.03 ? rt.outColor[o] : '#24211c';
    const sh = d.outShafts[o];
    const hd = d.outHeads[o];
    if (sh) {
      sh.style.stroke = col;
      sh.style.strokeWidth = f1(2.2 + lv * 3.8);
    }
    if (hd) {
      hd.style.fill = col;
    }
  }

  // Master & Spring knobs + Analog VU meter needle
  updateKnobVisual('master', 1023, 178, 22, st.master, '#d9381e', st.power ? rt.vu * 0.8 : 0);
  updateKnobVisual('spring', 1023, 232, 12.5, st.spring, '#0b9e68', st.power ? st.spring * Math.min(1, rt.vu) : 0);
  if (d.needle) {
    const deg = -38 + Math.min(1.05, Math.max(0, rt.vu)) * 76;
    const rad = (deg - 90) * Math.PI / 180;
    const nx = 1023 + Math.cos(rad) * 64;
    const ny = 136 + Math.sin(rad) * 64;
    d.needle.setAttribute('x2', f1(nx));
    d.needle.setAttribute('y2', f1(ny));
  }
}

function redrawLeads() {
  if (!runtime.dom || !runtime.dom.leadsWrap || !runtime.state) return;
  const D = DSP();
  runtime.dom.leadsWrap.innerHTML = runtime.state.leads.map((ld, i) => {
    const d = controlLeadPath(ld, i);
    const col = D.CHANNELS[ld.fromCh].color;
    return `<g>
      <path class="wd-lead-base" d="${d}" data-wd-lbase="${i}"/>
      <path class="wd-lead-glow" d="${d}" stroke="${col}" data-wd-lglow="${i}"/>
      <path class="wd-lead-flow" d="${d}" stroke="${col}" data-wd-lflow="${i}"/>
    </g>`;
  }).join('');
  cacheLeadDom();
}

/** the track its rack is on, or -1 */
const track = () => (hand ? hand.track : root.S88WestLab ? root.S88WestLab.track() : -1);
/** the rack on its track: what its dials have come to in the note that sounds, on the sound's own clock. A new note starts them again */
function follow() {
  const T = root.S88True, D = DSP(), st = runtime.state, rt = runtime.rt, t = track(), P = Player(), M = root.S88;
  const keys = (t >= 0 && M.status && M.status.heldNotes && M.status.heldNotes[t]) || [], note = keys[keys.length - 1] || 0, key = note ? note + ':' + (P && P.held && P.held.n === note ? P.held.at : 0) : '', now = T.clock();
  if (!note || !T.sounds(t)) { runtime.struck = ''; D.rest(st, rt); return; }
  if (key !== runtime.struck) { runtime.struck = key; runtime.at = now; D.rest(st, rt); }
  // (a rack's ramp runs at so many cycles of its note, unless a rate in real Hz is cabled to it)
  const q = root.S88Racks.rackAt(M.song, t), all = q && M.song.micro[q.design].graph, whole = all && root.S88WestLab.unit(all), g = whole ? whole.node.inner : all, real = !!g && g.wires.some(w => w.to === 'dial1.turn');
  D.rackTick(st, rt, now - runtime.at, real ? 1 : 440 * 2 ** ((note - 69) / 12)); runtime.at = now;
}

function tick(ts) {
  if (!runtime.box || !runtime.box.isConnected) { stop(); return; }
  runtime.raf = root.requestAnimationFrame(tick);
  const dt = runtime.lastTs ? Math.min(0.05, (ts - runtime.lastTs) / 1000) : 0.016;
  runtime.lastTs = ts;
  const D = DSP(), T = root.S88True, st = runtime.state, rt = runtime.rt;
  // (the page's own small sound, where there is no engine, is made from what its dials say, so they go on whether they are seen or not)
  if (!isNative() && !commanded() && st.power) { D.stepControlTick(st, rt, dt); if (runtime.audio) runtime.audio.sync(st, rt); }
  const secs = runtime.pace.due(ts); if (!secs) return;
  if (hand) st.power = T.sounds(hand.track);
  if (isNative()) {
    if (!runtime.asked) { runtime.asked = true; nativeCall('wdTelemetry').then(raw => {
      runtime.asked = false; if (!raw || !runtime.state) return;
      try { const t = typeof raw === 'string' ? JSON.parse(raw) : raw; runtime.told = t; if (t.power) DSP().telemetry(runtime.state, runtime.rt, t); else DSP().rest(runtime.state, runtime.rt); } catch (_) { /* (asked again at the next picture) */ }
    }, () => { runtime.asked = false; }); }
  } else if (commanded()) follow();
  else if (!st.power) D.rest(st, rt);
  // the needle: how loud it is, measured, with a VU meter's own slowness. Still, it is put where it belongs
  const at = isNative() ? (runtime.told && runtime.told.power ? Number(runtime.told.vu) || 0 : 0) : commanded() ? T.loud(runtime.level.rms()) : runtime.audio && st.power ? runtime.audio.readRms() : 0;
  rt.vu = T.still() ? runtime.needle.at(at) : runtime.needle.to(at, secs);
  paintFrame();
}

function bindEvents() {
  const box = runtime.box;
  if (!box) return;
  const st = runtime.state;
  const D = DSP();

  // Button actions (Power, Orbit, Strike, Reset, Export)
  box.addEventListener('click', ev => {
    const btn = ev.target.closest('[data-wd-btn]');
    if (btn) {
      const act = btn.getAttribute('data-wd-btn');
      if (act === 'power') {
        sound(st.power ? 'off' : 'on');
        if (st.power) setStatus('On. Drag the compasses and knobs, or move a lead.'); else setStatus('Off.');
        paintFrame();
      } else if (act === 'edit-spl') {
        if (runtime.host && runtime.host.openInIde) runtime.host.openInIde('spl/racks/west-distributor.spl', 'WEST DISTRIBUTOR', 'racks');
        return;
      } else if (act === 'orbit') { // (stopped: the dials stay where they have come to, and are kept there)
        const s = { ...(hand ? st : runtime.page.now()), running: st.running ? 0 : 1, compass: st.compass.map((c, ch) => ({ ...(runtime.rt.hand[ch] || c) })) }; st.running = s.running; st.compass = s.compass.map(c => ({ ...c }));
        if (hand) turn(Object.assign({ orbit: st.running }, ...st.compass.map((c, i) => ({ ['compass' + (i + 1) + '.x']: c.x, ['compass' + (i + 1) + '.y']: c.y })))); else runtime.page.push(isNative() ? st : s);
        setStatus(st.running ? 'Quadrature orbits running.' : 'Orbits paused. Drag the compass dials by hand.');
        paintFrame();
      } else if (act === 'strike') {
        sound('strike'); if (st.power) setStatus('Struck all 4 vactrol low-pass gates.');
        paintFrame();
      } else if (act === 'reset') {
        runtime.selectedSrc = null;
        box.querySelectorAll('.wd-jack.is-selected').forEach(el => el.classList.remove('is-selected'));
        run('resetLeads'); redrawLeads();
        setStatus('Restored 20 default 1:1 control leads.');
      } else if (act === 'export') {
        const script = D.buildWestSplScript(st);
        if (runtime.host && runtime.host.runSplCode) {
          runtime.host.runSplCode(script);
          setStatus('Sent to the West 200 rack.');
        } else if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) {
          root.navigator.clipboard.writeText(script).catch(() => {});
          setStatus('The script is on the clipboard.');
        } else {
          setStatus('The script is made.');
        }
      }
      return;
    }

    const plBtn = ev.target.closest('[data-wd-plate]');
    if (plBtn) {
      const midi = Number(plBtn.getAttribute('data-wd-plate')) + st.rootMidi; sound('note', midi); if (!st.power) return;
      setStatus(`Touch plate MIDI ${midi}.`);
      paintFrame();
      return;
    }

    // Repatching: click bottom VS jack to pick lead source
    const srcJack = ev.target.closest('[data-wd-src]');
    if (srcJack) {
      const [ch, o] = srcJack.getAttribute('data-wd-src').split(':').map(Number);
      box.querySelectorAll('.wd-jack.is-selected').forEach(el => el.classList.remove('is-selected'));
      if (runtime.selectedSrc && runtime.selectedSrc.fromCh === ch && runtime.selectedSrc.fromOut === o) {
        runtime.selectedSrc = null;
        setStatus('Cancelled lead repatch.');
      } else {
        runtime.selectedSrc = { fromCh: ch, fromOut: o };
        srcJack.classList.add('is-selected');
        setStatus(`Lead ${ch + 1}·${D.OUTPUTS[o].code} in hand — click any top Distributor or Mixer jack.`);
      }
      return;
    }

    // Complete repatch OR toggle manual Distributor pin bias
    const tgtJack = ev.target.closest('[data-wd-target]');
    if (tgtJack) {
      const [kind, chS, idxS] = tgtJack.getAttribute('data-wd-target').split(':');
      const ch = Number(chS), idx = Number(idxS);
      if (runtime.selectedSrc) {
        const out = 'abcde'; run('lead', { from: runtime.selectedSrc.fromCh + 1 + out[runtime.selectedSrc.fromOut], to: kind === 'mix' ? 'mix' + (ch + 1) + '.' + (idx + 1) : ch + 1 + out[idx] });
        box.querySelectorAll('.wd-jack.is-selected').forEach(el => el.classList.remove('is-selected'));
        const lbl = kind === 'mix' ? `Mixer Ch ${ch + 1} ${D.CHANNELS[ch].inputs[idx]}` : `Distributor ${ch + 1}·${D.OUTPUTS[idx].code}`;
        setStatus(`Patched ${runtime.selectedSrc.fromCh + 1}·${D.OUTPUTS[runtime.selectedSrc.fromOut].code} → ${lbl}.`);
        runtime.selectedSrc = null;
        redrawLeads();
        paintFrame();
      } else if (kind === 'dist') {
        run('pin', { to: ch + 1 + 'abcde'[idx] }); const next = st.matrixBias[ch][idx];
        setStatus(`Matrix pin ${ch + 1}·${D.OUTPUTS[idx].code} bias → ${Math.round(next * 100)}%.`);
        paintFrame();
      }
    }
  });

  const preSel = box.querySelector('[data-wd-presets]');
  if (preSel) preSel.addEventListener('change', () => {
    run('use', { value: preSel.value });
    const scEl = box.querySelector('[data-wd-scale]');
    if (scEl) scEl.value = st.scale;
    setStatus(`${sentence(D.PRESETS[preSel.value].name)}.`);
    paintFrame();
  });
  const scSel = box.querySelector('[data-wd-scale]');
  if (scSel) {
    scSel.addEventListener('change', () => {
      run('choose', { control: 'scale', value: scSel.value });
      setStatus(`Quantizer scale set to ${st.scale}.`);
    });
  }

  // The 42 knobs and the 4 dials: under a finger, or by the arrow keys
  const svg = box.querySelector('.wd-svg');
  if (svg) {
    const lab = Store.get('west'), valueOf = id => Store.at(st, lab.setting(st, id).path), unit = v => Math.max(0, Math.min(1, v)), pc = v => Math.round(v * 100) + '%';
    const near = (ev, q) => ev.target.closest && ev.target.closest(q);
    /** what EL says of where it stands */
    const read = el => { const d = el.dataset, v = d.wdKnob ? valueOf(named(d.wdKnob)) : 0, c = d.wdKnob ? null : st.compass[+d.wdCompass]; el.setAttribute('aria-valuenow', Math.round((c ? c.x : v) * 100)); el.setAttribute('aria-valuetext', c ? pc(c.x) + ', ' + pc(c.y) : pc(v)); };
    const put = (el, v) => { turn({ [named(el.dataset.wdKnob)]: unit(v) }); read(el); paintFrame(); };
    const point = (el, x, y) => {
      const ch = +el.dataset.wdCompass, far = Math.max(1, Math.hypot(x, y)); x /= far; y /= far; turn({ ['compass' + (ch + 1) + '.x']: x, ['compass' + (ch + 1) + '.y']: y });
      runtime.rt.angle[ch] = Math.atan2(y, x); runtime.rt.hand[ch] = { x, y }; runtime.rt.trails[ch].push([x, y]); if (runtime.rt.trails[ch].length > 18) runtime.rt.trails[ch].shift(); read(el); paintFrame();
    };
    /** one finger, from its press E to its end, wherever that is and whatever becomes of the drawing */
    const drag = (e, move) => {
      const over = ev => { if (ev && ev.pointerId !== undefined && ev.pointerId !== e.pointerId) return; for (const [t, f] of ON) root.removeEventListener(t, f, true); runtime.drags.delete(over); if (hand) hand.done(); };
      const ON = [['pointermove', ev => { if (ev.pointerId === e.pointerId) move(ev); }], ['pointerup', over], ['pointercancel', over], ['pagehide', over], ['blur', ev => { if (ev.target === root) over(); }]];
      for (const [t, f] of ON) root.addEventListener(t, f, true); runtime.drags.add(over);
    };
    svg.addEventListener('pointerdown', ev => {
      ++runtime.grip; last = null; const el = near(ev, '[data-wd-knob], [data-wd-compass]'); if (!el || ev.button || ev.isPrimary === false) return;
      ev.preventDefault(); el.focus({ preventScroll: true, focusVisible: false }); try { svg.setPointerCapture(ev.pointerId); } catch (_) { /* a pointer made by a script */ }
      if (el.dataset.wdKnob) { const y = ev.clientY, v = valueOf(named(el.dataset.wdKnob)); drag(ev, mv => put(el, v + (y - mv.clientY) / (mv.shiftKey ? 340 : 130))); return; }
      const to = e => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(svg.getScreenCTM().inverse()); point(el, (q.x - VS_BAY_CX[+el.dataset.wdCompass]) / (VS_COMPASS_R * 0.85), (q.y - VS_COMPASS_Y) / (VS_COMPASS_R * 0.85)); };
      drag(ev, to); to(ev);
    });
    // (a row of jacks is one stop on the way through the page, and the arrows go along it and from row to row)
    let last = null;
    svg.addEventListener('keydown', ev => {
      const el = near(ev, '[data-wd-knob], [data-wd-compass], .wd-jack, .wd-switch'); if (!el || ev.metaKey || ev.ctrlKey || ev.altKey) return; if (last !== el) { last = el; ++runtime.grip; }
      const d = el.dataset, x = { ArrowRight: 1, ArrowLeft: -1 }[ev.key] || 0, y = { ArrowUp: 1, ArrowDown: -1 }[ev.key] || 0, by = (x || y) * (ev.shiftKey ? 0.01 : 0.05) || { PageUp: 0.2, PageDown: -0.2 }[ev.key] || 0, end = { Home: 0, End: 1 }[ev.key];
      if (d.wdKnob) { if (!by && end == null) return; put(el, by ? valueOf(named(d.wdKnob)) + by : end); }
      else if (d.wdCompass) { if (!x && !y) return; const c = runtime.rt.hand[+d.wdCompass] || st.compass[+d.wdCompass], n = ev.shiftKey ? 0.01 : 0.05; point(el, c.x + x * n, c.y - y * n); }
      else if (ev.key === ' ' || ev.key === 'Enter') { if (!ev.repeat) el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }
      else if ((x || y) && el.classList.contains('wd-jack')) {
        const src = d.wdSrc != null, [kind, a, b] = src ? ['', ...d.wdSrc.split(':')] : d.wdTarget.split(':'), i = +a * 3 + +b + x, id = kind === 'mix' ? `[data-wd-target="mix:${Math.floor(i / 3)}:${(i + 3) % 3}"]` : `[data-wd-${src ? 'src="' : 'target="dist:'}${+a - y}:${+b + x}"]`, to = svg.querySelector(id);
        if (to) { el.setAttribute('tabindex', -1); to.setAttribute('tabindex', 0); to.focus({ preventScroll: true }); }
      } else return;
      ev.preventDefault(); ev.stopPropagation();
    });
    svg.querySelectorAll('[data-wd-knob], [data-wd-compass]').forEach(read);
  }
  if (hand) return; // (a rack has the page's own keys)

  // Typing keyboard plays touch plates (A S D F G H J K)
  const KEYS = { a: 0, s: 2, d: 4, f: 5, g: 7, h: 9, j: 11, k: 12 };
  if (runtime.keyHandler) root.removeEventListener('keydown', runtime.keyHandler);
  runtime.keyHandler = ev => {
    if (!runtime.box || !runtime.box.isConnected) return;
    const tag = (ev.target && ev.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const semi = KEYS[String(ev.key || '').toLowerCase()];
    if (semi == null || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    sound('note', st.rootMidi + semi);
    paintFrame();
  };
  root.addEventListener('keydown', runtime.keyHandler);
}

function mount(container, host) {
  if (hand || !container || !DSP()) return;
  stop();
  runtime.box = container;
  runtime.host = host || null;
  if (!runtime.rt) runtime.rt = DSP().createRuntime();
  if (!runtime.state) runtime.state = { ...Store.get('west').fresh(), power: false };
  runtime.selectedSrc = null; const kept = !isNative() && !!root.S88Doc; // (no song: the page has the state, and the plug-in is told)
  runtime.page = Store.page('west', { own: () => (kept ? null : { state: runtime.state, changed: s => { Object.assign(runtime.state, s); pushNativeState(); } }), moved: take });
  if (kept) take(runtime.page.now()); const P = Player(); if (P && kept) { runtime.state.power = P.on; P.changed = () => { if (runtime.state) { runtime.state.power = P.on; paintFrame(); } }; }

  container.innerHTML = `<div class="paper">
    ${renderMarginHtml(runtime.state)}
    <div class="wd-sheet${runtime.state.power ? ' is-powered' : ''}">
      ${renderSvgMarkup(runtime.state)}
    </div>
  </div>`;
  if (isNative()) {
    nativeCall('wdGetState').then(raw => {
      if (!raw) return;
      try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        Object.assign(runtime.state, parsed);
        redrawLeads();
        paintFrame();
      } catch (_) {}
    });
  }
  start(container.firstElementChild);
}
/** the drawing in BOX at work */
function start(box) {
  runtime.box = box; if (!runtime.rt) runtime.rt = DSP().createRuntime();
  cacheDom();
  bindEvents();
  paintFrame();
  runtime.lastTs = 0; const T = root.S88True;
  runtime.pace = T.pace(box); runtime.needle = T.needle(); runtime.struck = ''; runtime.level = T.level(() => { const t = track(); return t >= 0 && T.sounds(t) ? { t } : null; });
  runtime.raf = root.requestAnimationFrame(tick);
}

/** a panel of it in a rack, in BOX, which has its picture in it: what ends it */
function face(box) { runtime.state = { ...hand.state, power: false }; start(box); return stop; }

function stop() {
  for (const over of [...runtime.drags]) over();
  if (runtime.raf) { root.cancelAnimationFrame(runtime.raf); runtime.raf = 0; }
  if (runtime.keyHandler) { root.removeEventListener('keydown', runtime.keyHandler); runtime.keyHandler = null; }
  if (runtime.audio) runtime.audio.stop();
  if (runtime.level) { runtime.level.stop(); runtime.level = null; }
  if (runtime.page) { runtime.page.stop(); runtime.page = null; } const P = hand ? null : Player(); if (P && P.changed) { P.changed = null; if (P.on) P.stop(); }
  if (runtime.state) runtime.state.power = false;
  runtime.dom = null;
}

return { mount, stop, runtime, face, picture: renderSvgMarkup };
}
const page = make();
root.S88WestDistributor = { mount: page.mount, stop: page.stop, runtime: page.runtime, picture: page.picture, make };
})(typeof window !== 'undefined' ? window : globalThis);
