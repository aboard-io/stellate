// STELLATE 88 — Compact Binary NEURON Preset Codec (N9P1) & URL-Shareable Song Encoder
// 6-op FM voice style fixed/sparse binary packing for voices, modulators (LFOs),
// mod matrix routes (including LFO->LFO), filter/menv, Vector XY, split routing, and VOX.
// Exposes window.S88N9Pack (and module.exports in Node).
(function (root) {
'use strict';

const MAGIC = [0x4E, 0x39, 0x50, 0x31]; // 'N9P1'
const VOICE_BYTES = 44;

const clamp = (v, lo, hi) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return n < lo ? lo : (n > hi ? hi : n);
};

// Logarithmic 1-byte quantization for time params (attack/decay/release/glide)
function encLog8(val, minV, maxV) {
  const c = clamp(val, minV, maxV);
  const ratio = Math.log(c / minV) / Math.log(maxV / minV);
  return Math.round(clamp(ratio, 0, 1) * 255);
}
function decLog8(b, minV, maxV) {
  const u = (b & 255) / 255;
  return minV * Math.pow(maxV / minV, u);
}

function encLin8(val, minV, maxV) {
  return Math.round(clamp((Number(val) - minV) / (maxV - minV), 0, 1) * 255);
}
function decLin8(b, minV, maxV) {
  return minV + ((b & 255) / 255) * (maxV - minV);
}

function crc8(bytes, len) {
  let c = 0;
  const n = len != null ? len : bytes.length;
  for (let i = 0; i < n; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) c = (c & 0x80) ? (((c << 1) ^ 0x07) & 0xFF) : ((c << 1) & 0xFF);
  }
  return c & 0xFF;
}

// Base64url (no padding, URL-safe without escaping)
function toB64u(u8) {
  let bin = '';
  for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
  const b64 = (typeof btoa === 'function')
    ? btoa(bin)
    : Buffer.from(u8).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64u(str) {
  const clean = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = clean.length % 4 ? '='.repeat(4 - (clean.length % 4)) : '';
  if (typeof atob === 'function') {
    const bin = atob(clean + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(clean + pad, 'base64'));
}

// Fixed-width voices cannot represent all expression and Wavecube controls.
function needsFullVoice(op) {
  const part = ddspPartOf(op);
  const d = part?.set || part?.params;
  return d && (d.program >= 128 || d.morphTarget >= 128 || (op.inst.gain != null && op.inst.gain !== 0.90) || d.coreA === 11 || d.coreB === 11);
}

function ddspPartOf(op) {
  if (!op || !op.inst || !Array.isArray(op.inst.parts)) return null;
  return op.inst.parts.find(p => p && p.kind === 'ddsp') || null;
}
function svfPartOf(op) {
  if (!op || !op.inst || !Array.isArray(op.inst.parts)) return null;
  return op.inst.parts.find(p => p && (p.kind === 'filter.svf' || p.kind === 'svf')) || null;
}
function choPartOf(op) {
  if (!op || !op.inst || !Array.isArray(op.inst.parts)) return null;
  return op.inst.parts.find(p => p && (p.kind === 'chorus.ens' || p.kind === 'chorus')) || null;
}

// Build canonical OP_BUILT NEURON graph from unpacked params (matches Instrument.h / universal-gm.spl)
function buildN9Inst(d, svf, cho, name) {
  return {
    instrument: name || 'NEURON',
    parts: [
      { id: 'b', kind: 'bus', set: { gain: 1 }, fit: [] },
      {
        id: 'dd', kind: 'ddsp',
        set: {
          program: d.program,
          morphTarget: d.morphTarget,
          morph: d.morph,
          bright: d.bright,
          breath: d.breath,
          warmth: d.warmth,
          vibrato: d.vibrato,
          inharm: d.inharm,
          brassiness: d.brassiness,
          matterB: d.matterB,
          driveB: d.driveB,
          unison: d.unison,
          strike: d.strike,
          cubeIdx: d.cubeIdx,
          coreA: d.coreA,
          coreB: d.coreB,
          couple: d.couple,
          pcmA: d.pcmA,
          pcmB: d.pcmB,
          pcmStart: d.pcmStart,
          pcmLoop: d.pcmLoop,
          pcmRev: d.pcmRev,
          busIn: d.busIn,
          busFx: d.busFx,
          level: d.level,
          attack: d.attack,
          decay: d.decay,
          sustain: d.sustain,
          release: d.release,
          velSens: d.velSens,
        },
        fit: [],
      },
      { id: 'f', kind: 'filter.svf', set: { mode: svf.mode, cutoff: svf.cutoff, res: svf.res, envAmt: 0.25, envDecay: 0.32, keyTrack: 0.45 }, fit: [] },
      { id: 'ch', kind: 'chorus.ens', set: { rate: cho.rate, depth: cho.depth, mix: cho.mix }, fit: [] },
    ],
    joins: [{ excite: 'dd', on: 'b' }],
    radiate: [{ from: 'b', to: 'f' }, { from: 'f', to: 'ch' }],
    play: { exciters: ['dd'], dampers: [], soft: 0.28, loud: 1.0, release: 0.04 },
    controls: [
      { name: 'MORPH', tip: 'Morph Synthesis Core A <-> Core B and Voice A <-> Voice B', value: 0.5, moves: [{ part: 'dd', param: 'morph', lo: 0, hi: 1, curve: 'linear' }] },
      { name: 'MATTER', tip: 'Hammer/Pick/Breath, PWM, FM alg, PD curve, grain size, vowel, fold', value: 0.5, moves: [{ part: 'dd', param: 'inharm', lo: 0, hi: 1, curve: 'linear' }] },
      { name: 'DRIVE', tip: 'Strike/Pluck/Lip, FM index, PD res, bow, West Coast wavefold', value: 0.5, moves: [{ part: 'dd', param: 'brassiness', lo: 0, hi: 1, curve: 'linear' }] },
      { name: 'UNISON', tip: 'Decay/Blare/Reed, sympathetic twin-string, Supersaw & choir', value: 0.5, moves: [{ part: 'dd', param: 'unison', lo: 0, hi: 1, curve: 'linear' }] },
      { name: 'STRIKE', tip: 'Body/Tongue, hammer, pluck, mallet, breath chiff & LPG ping', value: 0.5, moves: [{ part: 'dd', param: 'strike', lo: 0, hi: 1, curve: 'linear' }] },
      { name: 'BRIGHT', tip: 'Stiff/Neck/Mute/Throat, spectral tilt + SVF filter cutoff', value: 0.5, moves: [{ part: 'dd', param: 'bright', lo: 0, hi: 1, curve: 'linear' }, { part: 'f', param: 'cutoff', lo: 2200, hi: 18000, curve: 'exp' }] },
      { name: 'SPACE', tip: 'Lid/Sympathy/Air/Chamber + stereo chorus', value: 0.5, moves: [{ part: 'dd', param: 'breath', lo: 0.04, hi: 0.98, curve: 'linear' }, { part: 'ch', param: 'mix', lo: 0, hi: 0.2, curve: 'linear' }] },
    ],
    lanes: [],
    gain: 0.90,
  };
}

// Pack a single OP_BUILT NEURON operator into exactly 44 bytes
function encodeOpVoice(op) {
  const b = new Uint8Array(VOICE_BYTES);
  const dd = ddspPartOf(op);
  const ds = (dd && (dd.set || dd.params)) || {};
  const svf = (svfPartOf(op) && (svfPartOf(op).set || svfPartOf(op).params)) || {};
  const cho = (choPartOf(op) && (choPartOf(op).set || choPartOf(op).params)) || {};

  const pcmA = ds.pcmA != null ? Math.round(ds.pcmA) : -1;
  const pcmB = ds.pcmB != null ? Math.round(ds.pcmB) : -1;
  const flags =
    (ds.busFx >= 0.5 ? 1 : 0) |
    (ds.pcmLoop === 0 || ds.pcmLoop === false ? 0 : 2) |
    (ds.pcmRev >= 0.5 ? 4 : 0) |
    (pcmA >= 0 ? 8 : 0) |
    (pcmB >= 0 ? 16 : 0);

  const coreA = clamp(Math.round(ds.coreA || 0), 0, 11);
  const coreB = clamp(Math.round(ds.coreB != null ? ds.coreB : coreA), 0, 11);
  const couple = clamp(Math.round(ds.couple || 0), 0, 4);
  const busIn = clamp(Math.round(ds.busIn || 0), 0, 12);

  let i = 0;
  b[i++] = flags;
  b[i++] = (coreA << 4) | coreB;
  b[i++] = (couple << 5) | busIn;
  b[i++] = clamp(Math.round(ds.program || 0), 0, 191);
  b[i++] = clamp(Math.round(ds.morphTarget != null ? ds.morphTarget : (ds.program || 0)), 0, 191);
  b[i++] = encLin8(op.pos != null ? op.pos : (ds.morph != null ? ds.morph * 127 : 0), 0, 127);

  // 10 NEURON sculpt macros (preserving exact UI knob state)
  b[i++] = encLin8(ds.bright != null ? ds.bright : 0.54, 0, 1);
  b[i++] = encLin8(ds.breath != null ? ds.breath : 0.05, 0, 1);
  b[i++] = encLin8(ds.warmth != null ? ds.warmth : 0.5, 0, 1);
  b[i++] = encLin8(ds.vibrato != null ? ds.vibrato : 0, 0, 1);
  b[i++] = encLin8(ds.inharm != null ? ds.inharm : 0, 0, 1);
  b[i++] = encLin8(ds.brassiness != null ? ds.brassiness : 0.5, 0, 1);
  b[i++] = encLin8(op.pw != null ? op.pw : (ds.matterB != null ? ds.matterB * 100 : 50), 0, 100);
  b[i++] = encLin8(op.fb != null ? op.fb : (ds.driveB != null ? ds.driveB * 100 : 50), 0, 100);
  b[i++] = encLin8(op.damp != null ? op.damp : (ds.unison != null ? ds.unison * 100 : 50), 0, 100);
  b[i++] = encLin8(op.snap != null ? op.snap : (ds.strike != null ? ds.strike * 100 : 0), 0, 100);

  // UI posY / posZ (Core A Matter & Drive)
  b[i++] = encLin8(op.posY != null ? op.posY : 0, 0, 127);
  b[i++] = encLin8(op.posZ != null ? op.posZ : 64, 0, 127);

  // Amplitude envelope & velocity
  b[i++] = encLin8(ds.level != null ? ds.level : 1.0, 0, 4);
  b[i++] = encLog8(ds.attack != null ? ds.attack : 0.005, 0.0005, 5.0);
  b[i++] = encLog8(ds.decay != null ? ds.decay : 0.3, 0.002, 10.0);
  b[i++] = encLin8(ds.sustain != null ? ds.sustain : 0.8, 0, 1);
  b[i++] = encLog8(ds.release != null ? ds.release : 0.25, 0.002, 10.0);
  b[i++] = encLin8(ds.velSens != null ? ds.velSens : 0.7, 0, 1);

  // PCM override slot
  b[i++] = encLin8(ds.pcmStart || 0, 0, 1);
  const pa = pcmA >= 0 ? clamp(pcmA, 0, 4096) : 0;
  const pb = pcmB >= 0 ? clamp(pcmB, 0, 4096) : 0;
  b[i++] = (pa >> 8) & 0xFF; b[i++] = pa & 0xFF;
  b[i++] = (pb >> 8) & 0xFF; b[i++] = pb & 0xFF;

  // Op routing / mix / octave / pan
  const opOut = clamp(Math.round(op.out || 0), 0, 4);
  const opRatio = clamp(Math.round(op.ratio != null ? op.ratio : 3), 0, 15);
  b[i++] = (opOut << 4) | opRatio;
  b[i++] = encLin8(op.level != null ? op.level : 100, 0, 100);
  b[i++] = encLin8(op.pan != null ? op.pan : 0, -64, 64);

  // Op env (A/D/S/R ms)
  const oe = op.env || {};
  b[i++] = encLog8(oe.a != null ? oe.a : 5, 0.5, 4000);
  b[i++] = encLog8(oe.d != null ? oe.d : 300, 2, 10000);
  b[i++] = encLin8(oe.s != null ? oe.s : 80, 0, 100);
  b[i++] = encLog8(oe.r != null ? oe.r : 250, 2, 10000);

  // Per-voice SVF + Chorus (7 bytes)
  b[i++] = clamp(Math.round(svf.mode || 0), 0, 4);
  b[i++] = encLog8(svf.cutoff != null ? svf.cutoff : 6000, 40, 20000);
  b[i++] = encLin8(svf.res != null ? svf.res : 0.12, 0, 0.98);
  b[i++] = encLin8(svf.drive != null ? svf.drive : 1.0, 0.5, 8.0);
  b[i++] = encLog8(cho.rate != null ? cho.rate : 0.7, 0.05, 8.0);
  b[i++] = encLin8(cho.depth != null ? cho.depth : 0.5, 0, 1);
  b[i++] = encLin8(cho.mix != null ? cho.mix : 0.3, 0, 1);

  // Pad to VOICE_BYTES (44 B)
  b[i++] = clamp(Math.round(ds.cubeIdx || 0), 0, 255);
  return b;
}

function decodeOpVoice(b, offset, opName) {
  let i = offset || 0;
  const flags = b[i++];
  const busFx = (flags & 1) ? 1 : 0;
  const pcmLoop = (flags & 2) ? 1 : 0;
  const pcmRev = (flags & 4) ? 1 : 0;
  const hasPcmA = (flags & 8) !== 0;
  const hasPcmB = (flags & 16) !== 0;

  const cores = b[i++];
  const coreA = (cores >> 4) & 0x0F;
  const coreB = cores & 0x0F;
  const cb = b[i++];
  const couple = (cb >> 5) & 0x07;
  const busIn = cb & 0x1F;

  const program = b[i++];
  const morphTarget = b[i++];
  const pos = Math.round(decLin8(b[i++], 0, 127));

  const bright = Number(decLin8(b[i++], 0, 1).toFixed(3));
  const breath = Number(decLin8(b[i++], 0, 1).toFixed(3));
  const warmth = Number(decLin8(b[i++], 0, 1).toFixed(3));
  const vibrato = Number(decLin8(b[i++], 0, 1).toFixed(3));
  const inharm = Number(decLin8(b[i++], 0, 1).toFixed(3));
  const brassiness = Number(decLin8(b[i++], 0, 1).toFixed(3));
  const pw = Math.round(decLin8(b[i++], 0, 100));
  const fb = Math.round(decLin8(b[i++], 0, 100));
  const damp = Math.round(decLin8(b[i++], 0, 100));
  const snap = Math.round(decLin8(b[i++], 0, 100));

  const posY = Math.round(decLin8(b[i++], 0, 127));
  const posZ = Math.round(decLin8(b[i++], 0, 127));

  const level = Number(decLin8(b[i++], 0, 4).toFixed(3));
  const attack = Number(decLog8(b[i++], 0.0005, 5.0).toFixed(4));
  const decay = Number(decLog8(b[i++], 0.002, 10.0).toFixed(4));
  const sustain = Number(decLin8(b[i++], 0, 1).toFixed(3));
  const release = Number(decLog8(b[i++], 0.002, 10.0).toFixed(4));
  const velSens = Number(decLin8(b[i++], 0, 1).toFixed(3));

  const pcmStart = Number(decLin8(b[i++], 0, 1).toFixed(3));
  const pa = (b[i] << 8) | b[i + 1]; i += 2;
  const pb = (b[i] << 8) | b[i + 1]; i += 2;
  const pcmA = hasPcmA ? pa : -1;
  const pcmB = hasPcmB ? pb : -1;

  const orat = b[i++];
  const out = (orat >> 4) & 0x0F;
  const ratio = orat & 0x0F;
  const opLevel = Math.round(decLin8(b[i++], 0, 100));
  const pan = Math.round(decLin8(b[i++], -64, 64));

  const envA = Math.round(decLog8(b[i++], 0.5, 4000));
  const envD = Math.round(decLog8(b[i++], 2, 10000));
  const envS = Math.round(decLin8(b[i++], 0, 100));
  const envR = Math.round(decLog8(b[i++], 2, 10000));

  const svfMode = b[i++];
  const cutoff = Math.round(decLog8(b[i++], 40, 20000));
  const res = Number(decLin8(b[i++], 0, 0.98).toFixed(3));
  const drive = Number(decLin8(b[i++], 0.5, 8.0).toFixed(2));
  const choRate = Number(decLog8(b[i++], 0.05, 8.0).toFixed(2));
  const choDepth = Number(decLin8(b[i++], 0, 1).toFixed(3));
  const choMix = Number(decLin8(b[i++], 0, 1).toFixed(3));

  return {
    type: 'BUILT',
    wave: 0,
    pos, posY, posZ, pw, fb, damp, snap,
    ratio, level: opLevel, pan, out,
    env: { a: envA, d: envD, s: envS, r: envR },
    inst: buildN9Inst(
      {
        program, morphTarget, morph: Number((pos / 127).toFixed(3)),
        bright, breath, warmth, vibrato, inharm, brassiness,
        matterB: Number((pw / 100).toFixed(3)),
        driveB: Number((fb / 100).toFixed(3)),
        unison: Number((damp / 100).toFixed(3)),
        strike: Number((snap / 100).toFixed(3)),
        cubeIdx: b[i], coreA, coreB, couple, pcmA, pcmB, pcmStart, pcmLoop, pcmRev, busIn, busFx,
        level, attack, decay, sustain, release, velSens,
      },
      { mode: svfMode, cutoff, res, drive },
      { rate: choRate, depth: choDepth, mix: choMix },
      opName || 'NEURON'
    ),
  };
}

// ======================================================================= COMPLETE N9P1 PRESET (Voices + LFOs + Routes + Filter + VecXY + VOX)
function encodePreset(track) {
  const tr = track || {};
  const P = tr.patch || tr;
  const opsAll = Array.isArray(P.ops) ? P.ops : [];
  const activeOps = [];
  for (let k = 0; k < Math.min(4, opsAll.length); k++) {
    const o = opsAll[k];
    if (o && o.type === 'BUILT' && ddspPartOf(o)) activeOps.push({ slot: k, op: o });
  }
  const hasVox = activeOps.some(({ op }) => {
    const ds = (ddspPartOf(op).set || ddspPartOf(op).params || {});
    return Math.round(ds.coreA || 0) === 7 || Math.round(ds.coreB || 0) === 7;
  });
  const lfos = Array.isArray(P.lfo) ? P.lfo.slice(0, 4) : [];
  const activeLfos = lfos.map((l, idx) => ({ idx, l: l || {} })).filter(({ l }) => l.rate != null || l.shape || l.depth != null);
  const routes = Array.isArray(P.mod) ? P.mod.filter(r => r && r.src && r.dst && Math.abs(r.amt || 0) > 0).slice(0, 32) : [];

  // Optional trailing data keeps older N9P1 readers aligned while preserving
  // native slots, cables and editor controls without a fixed-width encoding.
  const extra = {};
  const native = opsAll.slice(0, 4).map((o,k) => o && o.type !== 'OFF' &&
    (needsFullVoice(o) || !activeOps.some(a => a.slot === k)) ? o : null);
  const micDefaults={'micPair': 0, 'micLX': 27, 'micLY': 62, 'micRX': 73, 'micRY': 62, 'micHeight': 32, 'micPattern': 1};
  for(const [key,initial] of Object.entries(micDefaults))
    if(Number.isFinite(P[key]) && P[key]!==initial)extra[key]=P[key];
  if(Number.isFinite(P.handling) && P.handling!==50)extra.handling=P.handling;
  for(const key of ['player','sympathy','board','hammerNoise'])
    if(Number.isFinite(P[key]) && P[key]!==0)extra[key]=P[key];
  if(P.material?.length){
    extra.materialMode=P.materialMode??0;
    extra.slop=P.slop;
  }
  if(P.filter2>0)for(const key of ['filter2','cut2','res2','fenv2','fshape2','push'])if(Number.isFinite(P[key]))extra[key]=P[key];
  if (native.some(Boolean)) extra.native = native;
  for (const key of ['material','materialCorners','materialMix','materialOrigin','n9Mat','n9Input']) if (P[key]?.length) extra[key] = P[key];
  if (lfos.some(l => l && (l.shape === 13 || l.div || l.steps?.length || l.rate > 100))) extra.lfo = lfos;
  if (routes.some(r => typeof r.dst === 'string')) extra.mod = routes;
  if (P.menv?.pts || P.menv?.s || P.menv?.r != null) extra.menv = P.menv;
  const extension = Object.keys(extra).length ? new TextEncoder().encode(JSON.stringify(extra)) : null;
  const nOps = activeOps.length;
  const nLfos = activeLfos.length;
  const nRoutes = routes.length;
  const hdrLen = 4 + 2 + 12 + 14 + 3 + 3; // 38 B
  const totalLen = hdrLen + nOps * (1 + VOICE_BYTES) + nLfos * (1 + 8) + nRoutes * 4 + (hasVox ? 16 : 0) + (extension?.length || 0) + 1;
  const out = new Uint8Array(totalLen);
  let i = 0;

  // Magic + version + flags
  for (let m = 0; m < 4; m++) out[i++] = MAGIC[m];
  out[i++] = 1; // version 1
  out[i++] = (tr.vecOn ? 1 : 0) | (hasVox ? 2 : 0) | ((tr.mode === 3 ? 1 : 0) << 2) | (extension ? 8 : 0);

  // 12-char ASCII patch name
  const nm = String(P.name || tr.name || 'NEURON').slice(0, 12);
  for (let c = 0; c < 12; c++) out[i++] = c < nm.length ? (nm.charCodeAt(c) & 0x7F) : 0x20;

  // Patch filter, menv, glide, width, DAC, level (14 B)
  out[i++] = clamp(Math.round(P.algo != null ? P.algo : 11), 0, 31);
  out[i++] = clamp(Math.round(P.filter != null ? P.filter : 1), 0, 31);
  out[i++] = encLin8(P.cut != null ? P.cut : 110, 0, 127);
  out[i++] = encLin8(P.res != null ? P.res : 10, 0, 127);
  out[i++] = encLin8(P.drive != null ? P.drive : 0, 0, 100);
  out[i++] = encLin8(P.fenv != null ? P.fenv : 0, -100, 100);
  out[i++] = encLin8(P.fshape != null ? P.fshape : 64, 0, 127);
  out[i++] = encLin8(P.keytrack != null ? P.keytrack : 30, 0, 100);
  out[i++] = encLog8(P.glide != null ? Math.max(0.5, P.glide) : 0.5, 0.5, 2400);
  out[i++] = encLin8(P.width != null ? P.width : 30, 0, 100);
  out[i++] = ((clamp(Math.round(P.bits != null ? P.bits : 16), 8, 16) - 8) << 4) | clamp(Math.round(P.rate || 0), 0, 3);
  out[i++] = encLin8(P.level != null ? P.level : 90, 0, 127);
  const me = P.menv || {};
  out[i++] = encLog8(me.a != null ? me.a : 5, 0.5, 4000);
  out[i++] = encLog8(me.d != null ? me.d : 300, 2, 10000);

  // Vector XY (3 B)
  out[i++] = encLin8(tr.vecX != null ? tr.vecX : 50, 0, 100);
  out[i++] = encLin8(tr.vecY != null ? tr.vecY : 50, 0, 100);
  out[i++] = clamp(Math.round(tr.vecOrbit || 0), 0, 3);

  // Section counts (3 B)
  out[i++] = nOps;
  out[i++] = nLfos;
  out[i++] = nRoutes;

  // NEURON instances (1 + 44 B each)
  for (const { slot, op } of activeOps) {
    out[i++] = slot & 3;
    out.set(encodeOpVoice(op), i);
    i += VOICE_BYTES;
  }

  // Modulators / LFOs (1 + 8 B each)
  for (const { idx, l } of activeLfos) {
    out[i++] = idx & 3;
    out[i++] = clamp(Math.round(l.shape || 0), 0, 31);
    out[i++] = encLin8(l.rate != null ? l.rate : 50, 0, 100);
    out[i++] = clamp(Math.round(l.sync || 0), 0, 31);
    out[i++] = encLog8(l.delay != null ? Math.max(1, l.delay) : 1, 1, 5000);
    out[i++] = encLin8(l.depth != null ? l.depth : 100, 0, 100);
    out[i++] = encLin8(l.glide || 0, 0, 100);
    out[i++] = (l.retrig ? 1 : 0) | (l.uni ? 2 : 0);
    out[i++] = encLin8(l.pos || 0, 0, 127);
  }

  // Mod Matrix routes (4 B each)
  for (const r of routes) {
    const src = clamp(Math.round(r.src || 0), 0, 31);
    const via = clamp(Math.round(r.via || 0), 0, 31);
    const dst = clamp(Math.round(r.dst || 0), 0, 65535);
    const amt = clamp(Math.round(r.amt || 0), -100, 100);
    out[i++] = (src << 3) | ((via >> 2) & 0x07);
    out[i++] = ((via & 0x03) << 6) | ((dst >> 8) & 0x3F);
    out[i++] = dst & 0xFF;
    out[i++] = amt & 0xFF;
  }

  // Optional VOX extension (16 B)
  if (hasVox) {
    const vo = activeOps.find(({ op }) => {
      const ds = ddspPartOf(op).set || ddspPartOf(op).params || {};
      return Math.round(ds.coreA || 0) === 7 || Math.round(ds.coreB || 0) === 7;
    }).op;
    out[i++] = clamp(Math.round(vo.voiceType || 0), 0, 31);
    out[i++] = clamp(Math.round(vo.style || 0), 0, 15);
    out[i++] = clamp(Math.round(vo.choir || 1), 1, 8);
    out[i++] = clamp(Math.round(vo.harmony || 0), 0, 15);
    out[i++] = encLin8(vo.effort != null ? vo.effort : 50, 0, 100);
    out[i++] = encLin8(vo.diction != null ? vo.diction : 50, 0, 100);
    out[i++] = encLin8(vo.breath != null ? vo.breath : 10, 0, 100);
    out[i++] = 0; // reserved
    out[i++] = encLin8(vo.singRing != null ? vo.singRing : 15, 0, 100);
    out[i++] = encLin8(vo.growl != null ? vo.growl : 0, 0, 100);
    out[i++] = encLin8(vo.vibRate != null ? vo.vibRate : 5.5, 3, 9);
    out[i++] = encLin8(vo.legato != null ? vo.legato : 50, 0, 100);
    out[i++] = encLin8(vo.rd != null ? vo.rd : 0.8, 0.3, 2.7);
    out[i++] = encLin8(vo.len != null ? vo.len : 16, 13, 19);
    out[i++] = 0; out[i++] = 0;
  }

  if (extension) { out.set(extension, i); i += extension.length; }
  out[i] = crc8(out, i);
  return out;
}

function decodePreset(bytes) {
  if (!bytes || bytes.length < 40) return null;
  for (let m = 0; m < 4; m++) if (bytes[m] !== MAGIC[m]) return null;
  if (crc8(bytes, bytes.length - 1) !== bytes[bytes.length - 1]) return null;

  let i = 4;
  const ver = bytes[i++];
  if (ver !== 1) return null;
  const flags = bytes[i++];
  const vecOn = (flags & 1) ? 1 : 0;
  const hasVox = (flags & 2) !== 0;

  let name = '';
  for (let c = 0; c < 12; c++) name += String.fromCharCode(bytes[i++]);
  name = name.trim() || 'NEURON';

  const algo = bytes[i++];
  const filter = bytes[i++];
  const cut = Math.round(decLin8(bytes[i++], 0, 127));
  const res = Math.round(decLin8(bytes[i++], 0, 127));
  const drive = Math.round(decLin8(bytes[i++], 0, 100));
  const fenv = Math.round(decLin8(bytes[i++], -100, 100));
  const fshape = Math.round(decLin8(bytes[i++], 0, 127));
  const keytrack = Math.round(decLin8(bytes[i++], 0, 100));
  const glideRaw = decLog8(bytes[i++], 0.5, 2400);
  const glide = glideRaw <= 0.6 ? 0 : Math.round(glideRaw);
  const width = Math.round(decLin8(bytes[i++], 0, 100));
  const br = bytes[i++];
  const bits = ((br >> 4) & 0x0F) + 8;
  const rate = br & 0x0F;
  const level = Math.round(decLin8(bytes[i++], 0, 127));
  const ma = Math.round(decLog8(bytes[i++], 0.5, 4000));
  const md = Math.round(decLog8(bytes[i++], 2, 10000));

  const vecX = Math.round(decLin8(bytes[i++], 0, 100));
  const vecY = Math.round(decLin8(bytes[i++], 0, 100));
  const vecOrbit = bytes[i++];

  const nOps = bytes[i++];
  const nLfos = bytes[i++];
  const nRoutes = bytes[i++];

  const ops = [{ type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }];
  for (let k = 0; k < nOps; k++) {
    const slot = clamp(bytes[i++], 0, 3);
    ops[slot] = decodeOpVoice(bytes, i, name);
    i += VOICE_BYTES;
  }

  const lfo = [0, 1, 2, 3].map(() => ({ shape: 0, rate: 50, sync: 0, delay: 0, depth: 100, glide: 0, retrig: 1, uni: 0, pos: 0 }));
  for (let k = 0; k < nLfos; k++) {
    const idx = clamp(bytes[i++], 0, 3);
    const shape = bytes[i++];
    const lr = Math.round(decLin8(bytes[i++], 0, 100));
    const sync = bytes[i++];
    const dlRaw = decLog8(bytes[i++], 1, 5000);
    const delay = dlRaw <= 1.2 ? 0 : Math.round(dlRaw);
    const depth = Math.round(decLin8(bytes[i++], 0, 100));
    const lgl = Math.round(decLin8(bytes[i++], 0, 100));
    const lf = bytes[i++];
    const lpos = Math.round(decLin8(bytes[i++], 0, 127));
    lfo[idx] = { shape, rate: lr, sync, delay, depth, glide: lgl, retrig: (lf & 1) ? 1 : 0, uni: (lf & 2) ? 1 : 0, pos: lpos };
  }

  const mod = [];
  for (let k = 0; k < nRoutes; k++) {
    const r0 = bytes[i++], r1 = bytes[i++], r2 = bytes[i++], r3 = bytes[i++];
    const src = (r0 >> 3) & 0x1F;
    const via = ((r0 & 0x07) << 2) | ((r1 >> 6) & 0x03);
    const dst = ((r1 & 0x3F) << 8) | r2;
    const amt = r3 > 127 ? r3 - 256 : r3;
    mod.push({ src, via, dst, amt });
  }

  if (hasVox && i + 16 <= bytes.length - 1) {
    const block = bytes.subarray(i, i + 16);
    i += 16;
    const voxMeta = {
      voiceType: block[0], style: block[1], choir: block[2], harmony: block[3],
      effort: Math.round(decLin8(block[4], 0, 100)),
      diction: Math.round(decLin8(block[5], 0, 100)),
      breath: Math.round(decLin8(block[6], 0, 100)),
      // Byte 7 is reserved.
      singRing: Math.round(decLin8(block[8], 0, 100)),
      growl: Math.round(decLin8(block[9], 0, 100)),
      vibRate: Number(decLin8(block[10], 3, 9).toFixed(1)),
      legato: Math.round(decLin8(block[11], 0, 100)),
      rd: Number(decLin8(block[12], 0.3, 2.7).toFixed(2)),
      len: Number(decLin8(block[13], 13, 19).toFixed(1)),
    };
    for (const o of ops) if (o && o.type === 'BUILT') Object.assign(o, voxMeta);
  }

  const restored = {};
  if (flags & 8) {
    let extra;
    try { extra = JSON.parse(new TextDecoder().decode(bytes.subarray(i, bytes.length - 1))); }
    catch { return null; }
    if (!extra || typeof extra !== 'object') return null;
    for(const key of ['handling','player','sympathy','board','hammerNoise'])
      if(Number.isFinite(extra[key]))restored[key]=Math.max(0,Math.min(100,extra[key]));
    for(const key of ['micPair','micLX','micLY','micRX','micRY','micHeight','micPattern']){
      const limit=key==='micPair'?1:key==='micPattern'?2:100;
      if(Number.isFinite(extra[key]))restored[key]=Math.max(0,Math.min(limit,Math.round(extra[key])));
    }
    if(extra.filter2>0)for(const [key,lo,hi] of [['filter2',0,40],['cut2',0,127],['res2',0,127],['fenv2',-127,127],['fshape2',0,127],['push',-24,24]])
      if(Number.isFinite(extra[key]))restored[key]=Math.max(lo,Math.min(hi,extra[key]));
    if(Number.isFinite(extra.slop))restored.slop=extra.slop;
    if(Number.isInteger(extra.materialMode))restored.materialMode=extra.materialMode;
    if (Array.isArray(extra.native)) extra.native.slice(0, 4).forEach((o,k) => {
      if (o && typeof o.type === 'string') ops[k] = o;
    });
    for (const key of ['material','materialCorners','materialMix','materialOrigin','n9Mat','n9Input','mod','lfo']) {
      if (Array.isArray(extra[key])) restored[key] = extra[key];
    }
    if (extra.menv && typeof extra.menv === 'object') restored.menv = extra.menv;
  }
  return {
    name,
    byteLen: bytes.length,
    vecOn, vecX, vecY, vecOrbit,
    patch: { name, algo, filter, cut, res, drive, fenv, fshape, keytrack, glide, width, bits, rate, level, menv: { a: ma, d: md, s: 0, r: 300 }, ops, lfo, mod, ...restored },
  };
}

// ======================================================================= DEFLATE HELPERS (Browser + Node fallback)
async function deflateBytes(u8) {
  if (typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream('deflate');
    const w = cs.writable.getWriter();
    w.write(u8); w.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    return { mode: 'z', data: new Uint8Array(buf) };
  }
  return { mode: 'r', data: u8 };
}
async function inflateBytes(mode, u8) {
  if (mode === 'z' && typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('deflate');
    const w = ds.writable.getWriter();
    w.write(u8); w.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(buf);
  }
  return u8;
}

function packNotesCompact(notes) {
  if (!Array.isArray(notes) || !notes.length) return [];
  // Sort by step so we can delta-encode note starts cleanly
  const sorted = notes.slice().sort((a, b) => (a.s || 0) - (b.s || 0) || (a.n || 0) - (b.n || 0));
  const out = [];
  let prevS = 0;
  for (const nt of sorted) {
    if (!nt) continue;
    const s = Number(nt.s || 0);
    const ds = Number((s - prevS).toFixed(3));
    prevS = s;
    const n = nt.n != null ? nt.n : 60;
    const l = nt.l != null ? Number(Number(nt.l).toFixed(3)) : 1;
    const v = nt.v != null ? Math.round(nt.v) : 100;
    // Emit minimal tuple; include extra fields only when non-default
    const hasExtra = (nt.p != null && nt.p !== 100) || nt.c || (nt.r != null && nt.r !== 1) || nt.o || nt.g || nt.a;
    if (!hasExtra) {
      if (v === 100 && l === 1) out.push([ds, n]);
      else if (v === 100) out.push([ds, n, l]);
      else out.push([ds, n, l, v]);
    } else {
      out.push([ds, n, l, v, nt.p != null ? nt.p : 100, nt.c || 0, nt.r != null ? nt.r : 1, nt.o || 0, nt.g || 0, nt.a || 0]);
    }
  }
  return out;
}

function unpackNotesCompact(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  let curS = 0;
  for (const row of arr) {
    if (!Array.isArray(row)) { out.push(row); continue; }
    curS = Number((curS + Number(row[0] || 0)).toFixed(3));
    const nt = { s: curS, n: row[1] != null ? row[1] : 60, l: row[2] != null ? row[2] : 1, v: row[3] != null ? row[3] : 100 };
    if (row.length > 4) {
      nt.p = row[4] != null ? row[4] : 100;
      if (row[5]) nt.c = row[5];
      nt.r = row[6] != null ? row[6] : 1;
      if (row[7]) nt.o = row[7];
      if (row[8]) nt.g = row[8];
      if (row[9]) nt.a = row[9];
    }
    out.push(nt);
  }
  return out;
}

// Place repeated values next to one another in the deflate window. Store
// sparse columns as index/value pairs, so missing fields stay absent.
/** @param {{ regions?: Record<string, string | number | undefined>[]; __rows?: [number, [string, number, string | (string | number | undefined)[]][]] } | undefined} map */
function packRegions(map) {
  const rows=map?.regions;
  if (!map || !Array.isArray(rows) || rows.length<128) return;
  /** @type {Map<string, (string | number | undefined)[]>} */
  const fields=new Map();
  rows.forEach((r,i)=>{
    for (const [key,v] of Object.entries(r)) {
      let list = fields.get(key);
      if (!list) { list = []; fields.set(key, list); }
      list.push(i,v);
    }
  });
  /** @type {[string, number, string | (string | number | undefined)[]][]} */
  const columns=[];
  for (const [key,data] of fields) {
    const dense=data.length===2*rows.length;
    const values=dense?data.filter((_,i)=>i%2):data;
    // Sequential recording names otherwise dominate a large bank's link.
    const prefix=typeof values[0]==='string'?values[0].replace(/0$/,''):null;
    if (dense && prefix!=null && values.every((v,i)=>v===prefix+i)) columns.push([key,2,prefix]);
    else columns.push([key,dense?1:0,values]);
  }
  map.__rows=[rows.length,columns];
  delete map.regions;
}
/** @param {{ regions?: Record<string, string | number | undefined>[]; __rows?: [number, [string, number, string | (string | number | undefined)[]][]] } | undefined} map */
function unpackRegions(map) {
  if (!map?.__rows) return;
  const [n,columns]=map.__rows;
  if (!Number.isInteger(n) || n<1 || n>12338 || !Array.isArray(columns)) throw Error('Invalid sampler map');
  /** @type {Record<string, string | number | undefined>[]} */
  const rows=Array.from({length:n},()=>({}));
  let count=0;
  for (const [key,kind,data] of columns) {
    if (!/^\w+$/.test(key) || key==='__proto__' || (count+=kind?n:data.length/2)>1000000)
      throw Error('Invalid sampler column');
    if (kind===2 && typeof data==='string' && data.length<1024) rows.forEach((r,i)=>{ r[key]=data+i; });
    else if (kind===1 && Array.isArray(data) && data.length===n) rows.forEach((r,i)=>{ r[key]=data[i]; });
    else if (kind===0 && Array.isArray(data) && data.length%2===0) {
      for (let i=0;i<data.length;i+=2) {
        const idx = data[i];
        if (typeof idx !== 'number' || !Number.isInteger(idx) || idx<0 || idx>=n) throw Error('Invalid region');
        const target = rows[idx];
        if (target) target[key]=data[i+1];
      }
    } else throw Error('Invalid sampler data');
  }
  map.regions=rows;
  delete map.__rows;
}
function packSongForUrl(song) {
  const s = JSON.parse(JSON.stringify(song));
  const packPatch = (p) => {
    packRegions(p?.sampler);
    if (!p || !Array.isArray(p.ops)) return;
    for (let k = 0; k < p.ops.length; k++) {
      const o = p.ops[k];
      if (o && o.type === 'BUILT' && ddspPartOf(o) && !needsFullVoice(o)) {
        p.ops[k] = { __n9: toB64u(encodeOpVoice(o)) };
      }
    }
    // Trim default/empty routes & unused OFF trailing ops metadata
    if (Array.isArray(p.mod)) p.mod = p.mod.filter(r => r && r.src && r.dst && Math.abs(r.amt || 0) > 0);
  };
  for (const tr of (s.tracks || [])) {
    packPatch(tr.patch);
    if (Array.isArray(tr.kit)) for (const kp of tr.kit) packPatch(kp);
    if (Array.isArray(tr.sounds)) for (const sd of tr.sounds) {
      packPatch(sd.patch);
      if (Array.isArray(sd.kit)) for (const kp of sd.kit) packPatch(kp);
    }
    if (Array.isArray(tr.patterns)) {
      for (const pat of tr.patterns) {
        if (pat && Array.isArray(pat.notes) && pat.notes.length) {
          // The compact tuple has no lyric field. Keep sung patterns in the
          // existing plain form so older studios can read the words too.
          if (pat.notes.some(nt => nt && nt.w != null)) continue;
          pat.__nc = packNotesCompact(pat.notes);
          delete pat.notes;
        }
      }
    }
  }
  return s;
}

function unpackSongFromUrl(s) {
  const unpackPatch = (p) => {
    unpackRegions(p?.sampler);
    if (!p || !Array.isArray(p.ops)) return;
    for (let k = 0; k < p.ops.length; k++) {
      const o = p.ops[k];
      if (o && typeof o.__n9 === 'string') {
        p.ops[k] = decodeOpVoice(fromB64u(o.__n9), 0, p.name || 'NEURON');
      }
    }
  };
  for (const tr of (s.tracks || [])) {
    unpackPatch(tr.patch);
    if (Array.isArray(tr.kit)) for (const kp of tr.kit) unpackPatch(kp);
    if (Array.isArray(tr.sounds)) for (const sd of tr.sounds) {
      unpackPatch(sd.patch);
      if (Array.isArray(sd.kit)) for (const kp of sd.kit) unpackPatch(kp);
    }
    if (Array.isArray(tr.patterns)) {
      for (const pat of tr.patterns) {
        if (pat && Array.isArray(pat.__nc)) {
          pat.notes = unpackNotesCompact(pat.__nc);
          delete pat.__nc;
        }
      }
    }
  }
  return s;
}

// Binary container for optical floppy strip & compact storage: 'S88B' 0x01 mode(z/r) + deflated packed JSON
async function encodeSongBytes(song) {
  const rawJson = JSON.stringify(song);
  const packed = JSON.stringify(packSongForUrl(song));
  const u8 = new TextEncoder().encode(packed);
  const { mode, data } = await deflateBytes(u8);
  const out = new Uint8Array(6 + data.length);
  out[0] = 0x53; out[1] = 0x38; out[2] = 0x38; out[3] = 0x42; // 'S88B'
  out[4] = 1; // version
  out[5] = mode === 'z' ? 1 : 0;
  out.set(data, 6);
  return { bytes: out, rawBytes: rawJson.length, packedBytes: out.length, mode };
}

async function decodeSongBytes(bytes) {
  if (!bytes || bytes.length < 7) return null;
  if (bytes[0] !== 0x53 || bytes[1] !== 0x38 || bytes[2] !== 0x38 || bytes[3] !== 0x42) return null;
  if (bytes[4] !== 1) return null;
  const mode = bytes[5] === 1 ? 'z' : 'r';
  const raw = await inflateBytes(mode, bytes.subarray(6));
  const json = new TextDecoder().decode(raw);
  return unpackSongFromUrl(JSON.parse(json));
}

async function encodeSongUrl(song, baseUrl) {
  const rawJson = JSON.stringify(song);
  const packed = JSON.stringify(packSongForUrl(song));
  const te = new TextEncoder();
  const u8 = te.encode(packed);
  const { mode, data } = await deflateBytes(u8);
  const hash = '#s=1' + mode + '.' + toB64u(data);
  const base = baseUrl != null ? baseUrl : (typeof location !== 'undefined' ? (location.origin + location.pathname + location.search) : '');
  return {
    hash,
    url: base + hash,
    chars: hash.length,
    rawBytes: rawJson.length,
    packedBytes: data.length,
  };
}

async function decodeSongHash(hash) {
  const h = String(hash || '');
  const m = h.match(/^#?s=1([zr])\.([A-Za-z0-9\-_]+)$/);
  if (!m) return null;
  const raw = await inflateBytes(m[1], fromB64u(m[2]));
  const json = new TextDecoder().decode(raw);
  return unpackSongFromUrl(JSON.parse(json));
}

function encodePresetUrl(track, baseUrl) {
  const bytes = encodePreset(track);
  const hash = '#p=' + toB64u(bytes);
  const base = baseUrl != null ? baseUrl : (typeof location !== 'undefined' ? (location.origin + location.pathname + location.search) : '');
  return { hash, url: base + hash, bytes: bytes.length, chars: hash.length };
}

function decodePresetHash(hash) {
  const h = String(hash || '');
  const m = h.match(/^#?p=([A-Za-z0-9\-_]+)$/);
  if (!m) return null;
  return decodePreset(fromB64u(m[1]));
}

root.S88N9Pack = {
  VOICE_BYTES,
  toB64u,
  fromB64u,
  crc8,
  encodeOpVoice,
  decodeOpVoice,
  encodePreset,
  decodePreset,
  encodePresetUrl,
  decodePresetHash,
  encodeSongBytes,
  decodeSongBytes,
  encodeSongUrl,
  decodeSongHash,
};
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88N9Pack;
})(typeof window !== 'undefined' ? window : globalThis);
