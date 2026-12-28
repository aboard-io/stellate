// S88Micro: the DSP-88's microcode in the core (docs/STELLATE88.md section 49): its instructions (held to the engine's
// table by tests/s88micro.cpp), the verifier and price (as the engine's mc::verify), and the compiler from a graph of
// nodes (DESIGN's patch) to a program. No drawing, no engine: a graph in, a program (data) out.
'use strict';
(function () {
  // name, the kinds of d, a, b ('-' none, B block, K scalar, W a scalar it writes, Q biquad, L line), cycles a sample,
  // scalar (once a chunk), takes an immediate; then, for THE RACKS' blocks, the scalar registers it keeps from K b (its
  // span) and the most its immediate may be (a whole number: its other inputs' block registers, a hex digit each, or a
  // mode); and the microcode's version that first has it (1 if left out: a program written for an earlier version may not
  // use it). In the engine's order (src/stellate88/Micro.cpp OPS). The last block, FFT to CONV (version 3, 49.6): the frame
  // instructions (micro-frame.js), kind F a spectrum F0..F7, priced there by its size (CONV by its impulse's length).
  const OPS = /*OPS*/[
    ["NOP","-","-","-",0,1,0],
    ["KSET","W","-","-",1,1,1],
    ["KMOV","W","K","-",1,1,0],
    ["KADD","W","K","K",1,1,0],
    ["KSUB","W","K","K",1,1,0],
    ["KMUL","W","K","K",1,1,0],
    ["KDIV","W","K","K",1,1,0],
    ["KMIN","W","K","K",1,1,0],
    ["KMAX","W","K","K",1,1,0],
    ["KADDI","W","K","-",1,1,1],
    ["KMULI","W","K","-",1,1,1],
    ["KPOW","W","K","K",1,1,0],
    ["KSIN","W","K","-",1,1,0],
    ["KFLOOR","W","K","-",1,1,0],
    ["KIFNEG","W","K","-",1,1,0],
    ["KLEN","W","L","-",1,1,0],
    ["KLAST","W","B","-",1,1,0],
    ["QLP","Q","K","-",1,1,1],
    ["QHP","Q","K","-",1,1,1],
    ["QAP","Q","K","-",1,1,1],
    ["BSET","B","-","-",2,0,1],
    ["BK","B","K","-",2,0,0],
    ["BMOV","B","B","-",2,0,0],
    ["BADD","B","B","B",2,0,0],
    ["BSUB","B","B","B",2,0,0],
    ["BMUL","B","B","B",2,0,0],
    ["BADDK","B","B","K",2,0,0],
    ["BMULK","B","B","K",2,0,0],
    ["BADDI","B","B","-",2,0,1],
    ["BMULI","B","B","-",2,0,1],
    ["BMIN","B","B","B",2,0,0],
    ["BMAX","B","B","B",2,0,0],
    ["BCLIP","B","B","-",2,0,1],
    ["BABS","B","B","-",2,0,0],
    ["BTANH","B","B","-",8,0,0],
    ["BSAT","B","B","-",6,0,0],
    ["BSIN","B","B","-",12,0,0],
    ["BPHASE","B","W","K",4,0,0],
    ["BGLIDE","B","W","K",4,0,1],
    ["BNOISE","B","W","-",4,0,0],
    ["BLAG","B","B","W",4,0,1],
    ["BQ","B","B","Q",10,0,1],
    ["DTAP","B","B","L",10,0,0],
    ["DWRITE","L","B","-",2,0,0],
    ["NATIVE","B","B","K",0,0,1],
    ["BVCO","B","B","W",20,0,1,5,65535],
    ["BLADDER","B","B","W",96,0,1,6,255],
    ["BFOLD","B","B","W",12,0,1,2,15],
    ["BLPG","B","B","W",36,0,1,7,47],
    ["BFUNC","B","B","W",8,0,1,6,2],
    ["BSH","B","B","W",6,0,1,2,15],
    ["BSLEW","B","B","W",6,0,0,3,0],
    ["BQUANT","B","B","-",8,0,1,0,49151],
    ["BAND","B","B","B",2,0,0],
    ["BOR","B","B","B",2,0,0],
    ["BGT","B","B","B",2,0,0],
    ["BDRIFT","B","-","W",8,0,0,6,0],
    ["KNOTE","W","-","-",1,1,1,0,2,2],
    ["DLOOP","B","B","W",12,0,1,3,511,2],
    ["BCOMB","B","B","W",18,0,1,3,767,2],
    ["BSVF","B","B","W",20,0,1,3,3327,2],
    ["BDIODE","B","B","W",64,0,1,7,255,2],
    ["BUP","B","B","W",12,0,1,12,4,2],
    ["BDOWN","B","B","W",12,0,1,13,4,2],
    ["TREAD","B","B","B",14,0,1,0,35,2],
    ["BDIV","B","B","B",4,0,0,0,0,2],
    ["BFLOOR","B","B","-",2,0,0,0,0,2],
    ["BROUND","B","B","-",2,0,0,0,0,2],
    ["BSEL","B","B","B",2,0,1,0,15,2],
    ["BFN","B","B","-",12,0,1,0,7,2],
    ["KFN","W","K","-",1,1,1,0,9,2],
    ["BENV","B","B","W",4,0,1,3,1,2],
    ["QBP","Q","K","-",1,1,1,0,0,2],
    ["BSIDE","B","-","-",2,0,1,0,1,2],
    ["BCLOCK","B","-","W",4,0,1,4,2,2],
    ["VBANK","V","B","K",10,0,1,3,127,2],
    ["VENV","V","V","K",3,0,0,2,0,2],
    ["VMUL","V","V","V",2,0,0,0,0,2],
    ["VROT","V","V","K",1,0,0,0,0,2],
    ["VMIX","B","V","K",1,0,1,0,1,2],
    ["VLANE","B","V","-",2,0,1,0,31,2],
    ["FFT","F","B","-",0,0,0,0,0,3],
    ["IFFT","B","F","-",0,0,0,0,0,3],
    ["FBAND","F","F","K",0,0,0,4,0,3],
    ["FCURVE","F","F","B",0,0,0,0,0,3],
    ["FFREEZE","F","F","K",0,0,0,0,0,3],
    ["FBLUR","F","F","K",0,0,0,0,0,3],
    ["FSHIFT","F","F","K",0,0,0,0,0,3],
    ["FMORPH","F","F","K",0,0,1,2,7,3],
    ["FKEEP","F","F","K",0,0,0,0,0,3],
    ["FROBOT","F","F","-",0,0,1,0,1,3],
    ["FVOCODE","F","F","K",0,0,1,0,7,3],
    ["CONV","B","B","-",0,0,1,0,1,3],
    ["SAMPLE","-","-","-",4,0,0,0,0,4],
    ["END","-","-","-",0,0,0,0,0,4],
    ["QVAR","Q","K","K",1,1,1,0,3,4],
    ["BSLIDE","B","W","K",4,0,0,0,0,4],
    ["KCMP","W","K","K",1,1,1,0,3,4],
    ["BCMP","B","B","B",2,0,1,0,3,4],
    ["KSEL","W","K","K",1,1,0,0,0,4],
    ["DCUBIC","B","B","L",18,0,0,0,0,4],
    ["BQGATE","B","B","Q",11,0,1,0,31,4],
    ["BSTEP","B","B","W",10,0,1,9,8191,4],
    ["BPICK","B","B","K",3,0,1,1,63,4],
    ["BRECV","B","-","-",2,0,1,0,7,4],
    ["BSEND","-","B","-",2,0,1,0,15,4],
    ["BPOLES","B","B","W",104,0,1,6,262143,4],
    ["BPHASER","B","B","W",60,0,1,14,1023,4],
    ["BRING","B","B","W",40,0,1,12,255,4],
    ["BCHASE","B","B","W",24,0,1,9,63,4],
    ["BCLEAN","B","B","K",24,0,1,0,3,4]
  ]/*END*/;
  // the native blocks a program may call (NATIVE): the machine's own inserts, each at its price, in the engine's order
  // (USER and MULTIMODE left out; Model.cpp INSERT_NAMES and INS_COST, held to them by tests/s88micro.cpp). A name may end in ":m", the slot's mode.
  const NATIVES = /** @type {[string, number][]} */ (/*NATIVE*/[
    ["TRANCE GATE", 20], ["CHOPPER", 56], ["FILTER", 24], ["DRIVE", 244], ["CRUSHER", 84], ["AUTOPAN", 72], ["COMPRESSOR", 68], ["TRANSIENT", 104],
    ["FUZZ", 368], ["DOUBLER", 100], ["NOISE GATE", 44], ["HARMONIZER", 100], ["VOCODER", 300], ["SPRING", 416], ["ROTARY", 236], ["WAH", 64],
    ["TREMOLO", 184], ["EXCITER", 252], ["FORMANT", 60], ["DE-ESSER", 52], ["RING MOD", 96], ["SPACE", 56], ["TAPE", 156], ["RESONATOR", 100],
    ["LO-FI", 60], ["VINYL", 188], ["HALL", 196], ["PLATE", 196], ["ROOM", 248], ["GATED", 208], ["SHIMMER", 348], ["REVERSE", 312], ["ECHO", 92],
    ["PING-PONG", 120], ["TAPE ECHO", 128], ["ENSEMBLE", 192], ["FLANGER", 76], ["PHASER", 164], ["PING-PONG II", 120], ["MAIL ECHO", 136],
    ["WIDER", 32], ["SPONSOR DUCK", 32], ["LAUGH TRACK", 160], ["VHS", 132], ["AUTO-TALENT", 100], ["SHOEBOX", 280],
    ["CONVOLVER", 172], ["FIR ECHO", 76], ["BBD", 88], ["HALL 16", 364], ["TANK", 180], ["CLOUD", 184], ["MULTIBAND", 192], ["LIMITER", 236], ["FREQ SHIFT", 188], ["DIODE CLIP", 748], ["GRANULAR", 280], ["AMP", 568], ["POST OFFICE", 160], ["EXT HW", 0],
    ["WEATHER", 224],
    ["AQUARIUM", 336],
    ["MOTH", 336], ["PITCH FIX", 420], ["ADVANCE NOTICE", 300], ["SURGICAL EQ", 960]
  ]/*NEND*/);
  const NNAT = 4;
  /** a native block's price in cycles a sample, or -1 for a name that is none (as the engine's mc::nativeCost) */
  const nativeCost = name => {
    const m = /^(.*?)(?::([0-9]))?$/.exec(String(name)); const r = m && NATIVES.find(x => x[0] === (m[1] === 'DIMENSION' ? 'SPACE' : m[1]));
    if (r && r[0] === 'CONVOLVER') { const k = +(m[2] || 0); return k < 5 ? convolverCost(S88MicroFrame.IMPULSE_SECS[k]) : -1; } // (49.6: a factory impulse, by mode)
    if (r && (r[0] === 'FIR ECHO' || r[0] === 'BBD') && +(m[2] || 0) > (r[0] === 'BBD' ? 4 : 5)) return -1; // (FIR ECHO: a preset or OWN; BBD: CHORUS I .. FLANGE)
    return r ? r[1] : -1;
  }; // (DIMENSION: SPACE's name in an older program)
  /** (49.6) CONVOLVER's price for an impulse of secs (Model.cpp convolverCost) */
  const convolverCost = (/** @type {number} */ secs) => secs > 1024 / 48000 ? Math.round((430 + 75 * secs) / 4) * 4 : 172;
  const NTAB = 4, TAB_POINTS = 262144; // (TREAD's tables: T0..T3, their points in all)
  /** a program's tables as the engine reads them: [{ frames, data: Float32Array }] (a table is [points] or { frames, data }) */
  const tablesOf = p => (Array.isArray(p.tables) ? p.tables : []).map(t => {
    const pts = Array.isArray(t) ? t : t && Array.isArray(t.data) ? t.data : [], fr = Array.isArray(t) ? 1 : t && typeof t.frames === 'number' && Number.isFinite(t.frames) ? Math.round(t.frames) : 1;
    return { frames: fr, data: Float32Array.from(pts, x => typeof x === 'number' ? x : 0) };
  });
  const NVEC = 4, NLANE = 32; // (49.4) the vector registers V0..V3, each up to 32 lanes
  // (version 4, spec 72: SAMPLE ... END; sixteen knobs, P5..P16 in K128..K139; 256 registers, 8 lines, 1024 instructions)
  const VERSION = 4, CHUNK = 64, NBUF = 16, NK = 256, NK1 = 64, NK3 = 128, KIN = 8, KP5 = 128, NKNOB = 16, NBQ = 16, NLINE = 8, RING = 4096, NRING = 2, NLINE3 = 4, LINE_SECS = 25.6, LINE_FREE = 6.4, LINE_STEP = 0.4;
  const NCLEAN = 48, MAXCODE = 1024, MAXCODE3 = 256, MAXLIVE = 512, REGION_STEP = 2, SCALAR_PER_CYCLE = 8, CAPACITY = 1536;
  const IDX = Object.fromEntries(OPS.map((o, i) => [o[0], i]));
  // KEY can be unwired, and a spectrum block can read B implicitly.
  // Both the signal and the presence flag count as reads.
  /** @param {MicroProg | null | undefined} p */
  const readsSide = p => !!p && !p.error && (!p.tool || p.tool==='MUSIC EFFECT') &&
    !!p.code?.some(([op]) => op==='BSIDE' || op===IDX.BSIDE);
  // (spec 74) the rates around a BUP .. BDOWN: imm 0 x2, 1 x4, 2 x8, 3 /2, 4 /4 (mc::rateShift, ratePrice, rateInside)
  const RATES = ['X2', 'X4', 'X8', '/2', '/4'], RMEM = 48;
  const rateShift = (/** @type {number} */ r) => r <= 2 ? r + 1 : r - 2;
  const ratePrice = (/** @type {number} */ r) => [12, 36, 84, 12, 18][r] || 12;
  const rateInside = (/** @type {number} */ r, /** @type {number} */ c) => r < 0 ? c : r <= 2 ? c << rateShift(r) : (c + (1 << rateShift(r)) - 1) >> rateShift(r);
  const INPUTS = ['P1', 'P2', 'P3', 'P4', 'SR', 'BPM', '1/SR', 'POS'];
  /** the scalar registers a program of a version may use: 64 in version 1, 128 in 2 and 3, 192 from 4 (as the engine's mc::nkOf); its lines, its length */
  const nkOf = (/** @type {number} */ v) => v >= 4 ? NK : v >= 2 ? NK3 : NK1;
  const nlineOf = (/** @type {number} */ v) => v >= 4 ? NLINE : NLINE3, lineSecsOf = (/** @type {number} */ v) => v >= 4 ? LINE_SECS : LINE_FREE, maxCodeOf = (/** @type {number} */ v) => v >= 4 ? MAXCODE : MAXCODE3;
  /** is scalar register x an input (read-only): P1..P4, SR, BPM, 1/SR, POS, P5..P16 (mc::isInput) */
  const isInput = (/** @type {number} */ x) => x < KIN || (x >= KP5 && x < KP5 + NKNOB - 4);
  /** a register's name in a listing: an input's, else Kn */
  const kName = (/** @type {number} */ x) => x < KIN ? INPUTS[x] : isInput(x) ? 'P' + (x - KP5 + 5) : 'K' + x;
  /** the price of a program's line memory (mc::linePrice): nothing for the first 6.4 seconds, a cycle each 0.4 after */
  const linePrice = (/** @type {number} */ secs) => secs > LINE_FREE + 1e-9 ? Math.floor((secs - LINE_FREE) / LINE_STEP - 1e-9) + 1 : 0;
  /** the scalar registers an instruction keeps from K b (mc::spanOf): BSTEP's and BPICK's by their stages */
  const spanOf = (/** @type {any[]} */ o, /** @type {number} */ imm) => o[0] === 'BSTEP' ? 9 + ((imm >> 8) & 15) : o[0] === 'BPICK' ? (imm >= 32 ? 1 : 1 + (imm & 15)) : o[7] || 0;
  /** (version 4) the block registers an instruction reads and writes (mc::blockAccess): a region's copies in and out */
  function blockAccess(c) {
    const o = OPS[c[0]], q = o[8] ? c[4] | 0 : 0, rd = [], wr = [];
    if (o[2] === 'B') rd.push(c[2]); if (o[3] === 'B') rd.push(c[3]);
    switch (o[0]) {
      case 'BVCO': rd.push((q >> 4) & 15, (q >> 8) & 15, (q >> 12) & 15); break;
      case 'BSTEP': case 'BLADDER': case 'BSVF': case 'BDIODE': case 'BPHASER': case 'BRING': rd.push(q & 15, (q >> 4) & 15); break;
      case 'BPOLES': rd.push(q & 15, (q >> 4) & 15, (q >> 8) & 15); break;
      case 'BCHASE': rd.push(q & 15); break;
      case 'BFOLD': case 'BSH': case 'BLPG': case 'BSEL': case 'BQGATE': rd.push(q & 15); break;
      case 'DLOOP': case 'BCOMB': rd.push((q >> 4) & 15); break;
    }
    if (o[1] === 'B' && !o[5]) wr.push(c[1]);
    return { rd, wr };
  }

  /** (49.4) the vector instructions' lanes, as the engine's mc::vecLanes: each instruction's (0 for the rest), their price */
  function vecLanes(code, nk) {
    const vl = [0, 0, 0, 0], lanes = code.map(() => 0); let cost = 0;
    for (let i = 0; i < code.length; ++i) {
      const c = code[i], name = String(typeof c[0] === 'string' ? c[0] : (OPS[c[0]] || OPS[0])[0]), at = 'STEP ' + (i + 1) + ': ';
      const d = c[1] || 0, a = c[2] || 0, b = c[3] || 0, im = c[4] || 0;
      if (!/^V(BANK|ENV|MUL|ROT|MIX|LANE)$/.test(name)) continue;
      let n = 0;
      if (name === 'VBANK') {
        n = im & 63;
        if (n < 1 || n > NLANE) return { error: S88L10n.t('ui-micro-at-a-bank-has-1-to-error', { at: String(at) }) };
        cost += 10 * n * (im >= 64 ? 2 : 1); vl[d] = n;
      } else {
        n = vl[a];
        if (!n) return { error: S88L10n.t('ui-micro-at-a-vector-not-yet-written-error', { at: String(at) }) };
        if (name === 'VMUL' && vl[b] !== n) return { error: S88L10n.t('ui-micro-at-vectors-of-different-lanes-error', { at: String(at) }) };
        if (name === 'VROT' && d === a) return { error: S88L10n.t('ui-micro-at-a-vector-turned-into-itself-error', { at: String(at) }) };
        if (name === 'VMIX' && im && (d + 1 >= NBUF || b + n > nk)) return { error: S88L10n.t('ui-micro-at-an-operand-out-of-range-error', { at: String(at) }) };
        if (name === 'VLANE' && im >= n) return { error: S88L10n.t('ui-micro-at-no-such-lane-error', { at: String(at) }) };
        cost += name === 'VLANE' ? 0 : Number(OPS[IDX[name]][4]) * n * (name === 'VMIX' && im ? 2 : 1);
        if (OPS[IDX[name]][1] === 'V') vl[d] = n;
      }
      lanes[i] = n;
    }
    return { cost, lanes, error: '' };
  }

  // ---- (spec 69) the delay a program declares, its own on purpose (a look-ahead's line), as mc::Prog::late: "late" ms
  // fixed, or { k, lo, hi }: lo..hi ms along knob k (0: P1 .. 15: P16). Read as the engine's fromJson reads it
  // (74.1) { samples }, alone or with those: a delay the same in samples at every rate (the half-bands round a faster part)
  const LATE_MS = 50, LATE_SAMPLES = 256;
  /** @type {(x: any, d: number) => number} */
  const jnum = (x, d) => typeof x === 'number' ? x : typeof x === 'boolean' ? +x : d;
  /** @type {(p: any) => { k: number, lo: number, hi: number, bad: boolean, samples: number }} */
  const lateOf = p => {
    const l = p && p.late;
    if (l == null) return { k: -1, lo: 0, hi: 0, bad: false, samples: 0 };
    if (typeof l === 'number' || typeof l === 'boolean') return { k: -1, lo: +l, hi: +l, bad: false, samples: 0 };
    if (typeof l !== 'object' || Array.isArray(l)) return { k: -1, lo: 0, hi: 0, bad: true, samples: 0 };
    const n = l.samples === undefined ? 0 : jnum(l.samples, -1), samples = Number.isInteger(n) && n >= 0 && n <= LATE_SAMPLES ? n : -1;
    if (l.samples !== undefined && l.k === undefined) return { k: -1, lo: 0, hi: 0, bad: false, samples };
    const k = jnum(l.k, -2);
    return { k: k >= 0 && k < NKNOB && k === Math.floor(k) ? k : -2, lo: jnum(l.lo, -1), hi: jnum(l.hi, -1), bad: false, samples };
  };
  /** the samples a verified program declares it delays the track at rate sr with the slot's knobs (0..100; 50 those not given), as mc::lateSamples
   * @type {(p: any, knobs: number[] | null, sr: number) => number} */
  const lateSamples = (p, knobs, sr) => {
    const L = lateOf(p);
    if (L.k < 0 && !(L.lo > 0)) return Math.max(0, L.samples);
    const u = L.k >= 0 && knobs ? Math.fround(Math.min(100, Math.max(0, Math.fround(knobs[L.k] == null ? 50 : +knobs[L.k] || 0))) / 100) : 0;
    const ms = L.k >= 0 ? u * (L.hi - L.lo) + L.lo : L.lo;
    return Math.max(0, Math.floor(ms * 0.001 * sr + 0.5)) + Math.max(0, L.samples);
  };

  /** a program checked and priced, as the engine checks it: { ok, cost, error } */
  function verify(p, capacity = CAPACITY) {
    const fail = e => ({ ok: false, cost: 0, error: e });
    if (!p || typeof p !== 'object') return fail(S88L10n.t('ui-micro-not-a-program-error'));
    const v = p.mc == null ? VERSION : p.mc;
    if (!(v >= 1 && v <= VERSION)) return fail(S88L10n.t('ui-micro-microcode-version-v-not-known-error', { v: String(v) }));
    if (p.automation !== undefined && p.automation !== 'step' && p.automation !== 16 && p.automation !== 32)
      return fail(S88L10n.t('ui-micro-automation-needs-step-16-or-32-error'));
    const code = p.code || [], lines = p.lines || [];
    if (code.length > maxCodeOf(v)) return fail(S88L10n.t('ui-micro-too-long-error'));
    if (lines.length > nlineOf(v)) return fail(S88L10n.t('ui-micro-too-many-lines-error'));
    let secs = 0;
    for (const s of lines) { if (!(Number.isFinite(s) && s > 0)) return fail(S88L10n.t('ui-micro-a-line-s-length-error')); secs += s; }
    if (secs > lineSecsOf(v)) return fail(S88L10n.t('ui-micro-too-much-line-memory-error'));
    for (const x of p.init || []) if (!Number.isFinite(x)) return fail(S88L10n.t('ui-micro-an-initial-value-error'));
    const natives = p.natives || [];
    if (natives.length > NNAT) return fail(S88L10n.t('ui-micro-too-many-native-blocks-error'));
    for (const nm of natives) if (nativeCost(nm) < 0) return fail(S88L10n.t('ui-micro-no-such-native-block-nm-error', { nm: String(nm) }));
    if (Array.isArray(p.tables) && p.tables.length > NTAB) return fail(S88L10n.t('ui-micro-too-many-tables-error'));
    const tables = tablesOf(p);
    let points = 0;
    for (const t of tables) {
      const n = t.data.length;
      if (t.frames < 1 || n < 2 * t.frames || n % t.frames) return fail(S88L10n.t('ui-micro-a-table-s-size-error'));
      for (const x of t.data) if (!Number.isFinite(x)) return fail(S88L10n.t('ui-micro-a-table-s-value-error'));
      points += n;
    }
    if (points > TAB_POINTS) return fail(S88L10n.t('ui-micro-too-much-table-memory-error'));
    const FR = window.S88MicroFrame, frames = p.frames || [];
    if ((frames.length || (p.irs || []).length) && FR) { const e = FR.verifyFrames(p); if (e) return fail(e); } // (49.6: its spectra and impulses)
    { const L = lateOf(p); if (L.bad || L.k < -1 || L.k >= (v >= 4 ? NKNOB : 4) || !Number.isFinite(L.lo) || !Number.isFinite(L.hi) || L.lo < 0 || L.hi < 0 || L.lo > LATE_MS || L.hi > LATE_MS) return fail(S88L10n.t('ui-micro-a-latency-of-0-to-50-error')); // (spec 69)
      if (L.samples < 0) return fail(S88L10n.t('ui-micro-a-latency-of-0-to-late-error', { LATE_SAMPLES: String(LATE_SAMPLES) })); } // (74.1)
    /** @type {[string, number, number, number, number, number][]} */
    const named = code.map(c => [OPS[typeof c[0] === 'string' ? IDX[c[0]] : c[0]] ? OPS[typeof c[0] === 'string' ? IDX[c[0]] : c[0]][0] : '', c[1] || 0, c[2] || 0, c[3] || 0, c[4] == null ? 0 : c[4], c[5] ? 1 : 0]);
    let block = 0, rings = 0, curves = 0, ladders = 0, vcos = 0, scalar = 0, rate = -1; // (rate: between BUP and BDOWN its rate, each block instruction priced by it; -1 outside)
    let region = -1, nreg = 0; const lineAt = new Array(NLINE).fill(-2); // (version 4: the SAMPLE region it is in; each line's: -2 unused, -1 outside, else its region)
    const nk = nkOf(v); // (version 1: K0..K63)
    for (let i = 0; i < code.length; ++i) {
      const c = code[i], at = 'STEP ' + (i + 1) + ': ';
      const op = typeof c[0] === 'string' ? IDX[c[0]] : c[0];
      if (op == null || !OPS[op]) return fail(S88L10n.t('ui-micro-no-such-instruction-error'));
      const o = /** @type {[string, string, string, string, number, number, number, number?, number?, number?]} */ (OPS[op]);
      for (let q = 0; q < 3; ++q) {
        const x = c[q + 1] || 0, k = o[q + 1];
        const ok = Number.isInteger(x) && x >= 0 && (k === '-' ? x === 0 : k === 'B' ? x < NBUF : k === 'K' ? x < nk : k === 'W' ? !isInput(x) && x < nk : k === 'Q' ? x < NBQ : k === 'L' ? x < lines.length : k === 'V' ? x < NVEC : k === 'F' ? x < frames.length : false);
        if (!ok) return fail(S88L10n.t('ui-micro-at-an-operand-out-of-range-error', { at: String(at) }));
      }
      const imm = c[4] == null ? 0 : c[4];
      if (!Number.isFinite(imm)) return fail(S88L10n.t('ui-micro-at-a-constant-error', { at: String(at) }));
      if (/^Q(LP|HP|AP|BP)$/.test(o[0]) && !(imm >= 0.1 && imm <= 40)) return fail(S88L10n.t('ui-micro-at-a-q-out-of-range-error', { at: String(at) }));
      if (o[0] === 'BQ' && imm !== 0 && imm !== 1) return fail(S88L10n.t('ui-micro-at-a-channel-is-0-or-error', { at: String(at) }));
      if ((c[5] || 0) > 1 || (o[1] === 'V' && c[5])) return fail(S88L10n.t('ui-micro-at-a-flag-error', { at: String(at) }));
      if ((o[9] || 1) > v) return fail(S88L10n.t('ui-micro-at-an-instruction-of-a-later-error', { at: String(at) }));
      if ((o[8] || 0) > 0 && !(Number.isInteger(imm) && imm >= 0 && imm <= (o[8] || 0))) return fail(S88L10n.t('ui-micro-at-a-constant-out-of-range-error', { at: String(at) }));
      if ((o[7] || 0) > 0 && (c[3] || 0) + spanOf(o, imm) > nk) return fail(S88L10n.t('ui-micro-at-an-operand-out-of-range-error', { at: String(at) }));
      if (o[0] === 'BPICK' && imm > 49) return fail(S88L10n.t('ui-micro-at-a-constant-out-of-range-error', { at: String(at) }));
      const inside = rate >= 0;
      if (o[0] === 'SAMPLE') { // (spec 74: inside an UP, a sample of its rate at a time)
        if (region >= 0) return fail(S88L10n.t('ui-micro-at-a-sample-region-inside-a-error', { at: String(at) }));
        region = nreg++; block += rateInside(rate, o[4]); continue;
      }
      if (o[0] === 'END') { if (region < 0) return fail(S88L10n.t('ui-micro-at-an-end-without-a-sample-error', { at: String(at) })); region = -1; continue; }
      if (region >= 0) { // (what a sample at a time cannot do)
        if (o[0] === 'NATIVE') return fail(S88L10n.t('ui-micro-at-a-native-block-in-a-error', { at: String(at) }));
        if (o[0] === 'BUP' || o[0] === 'BDOWN') return fail(S88L10n.t('ui-micro-at-an-up-or-down-in-error', { at: String(at) }));
        if (o[0] === 'BSLIDE') return fail(S88L10n.t('ui-micro-at-a-control-ramp-in-a-error', { at: String(at) }));
        if (/^B(SIDE|CLOCK|RECV|SEND)$/.test(o[0])) return fail(S88L10n.t('ui-micro-at-the-key-or-the-clock-error', { at: String(at) }));
        if (o[1] === 'V' || o[2] === 'V' || o[3] === 'V') return fail(S88L10n.t('ui-micro-at-a-vector-in-a-sample-error', { at: String(at) }));
        if (o[1] === 'F' || o[2] === 'F' || o[0] === 'CONV') return fail(S88L10n.t('ui-micro-at-a-spectrum-in-a-sample-error', { at: String(at) }));
      }
      { // (a line used inside a region is that region's alone)
        const ln = (o[0] === 'DTAP' || o[0] === 'DCUBIC') ? c[3] || 0 : o[0] === 'DWRITE' ? c[1] || 0 : o[0] === 'DLOOP' || o[0] === 'BCOMB' ? (imm | 0) & 3 : -1;
        if (ln >= 0 && ln < NLINE) { if (lineAt[ln] !== -2 && lineAt[ln] !== region) return fail(S88L10n.t('ui-micro-at-a-line-in-and-out-error', { at: String(at) })); lineAt[ln] = region; }
      }
      if (o[0] === 'NATIVE') {
        if (inside) return fail(S88L10n.t('ui-micro-at-a-native-block-between-up-error', { at: String(at) }));
        if ((c[1] || 0) + 1 >= NBUF || (c[2] || 0) + 1 >= NBUF || (c[3] || 0) + 3 >= nk) return fail(S88L10n.t('ui-micro-at-an-operand-out-of-range-error', { at: String(at) }));
        if (!(Number.isInteger(imm) && imm >= 0 && imm < natives.length)) return fail(S88L10n.t('ui-micro-at-no-such-native-block-error', { at: String(at) }));
        if (c[5]) return fail(S88L10n.t('ui-micro-at-a-flag-error', { at: String(at) }));
        block += nativeCost(natives[imm]);
        continue;
      }
      const iq = imm | 0, nm = o[0];
      if ((nm === 'DLOOP' || nm === 'BCOMB') && (iq & 3) >= lines.length) return fail(S88L10n.t('ui-micro-at-a-line-it-did-not-error', { at: String(at) }));
      if (nm === 'BCOMB' && (iq >> 8) > 2) return fail(S88L10n.t('ui-micro-at-a-constant-out-of-range-error', { at: String(at) }));
      if (nm === 'BSVF' && ((iq >> 8) & 7) > 4) return fail(S88L10n.t('ui-micro-at-a-constant-out-of-range-error', { at: String(at) }));
      if (nm === 'BCHASE' && (iq >> 4) > 2) return fail(S88L10n.t('ui-micro-at-a-constant-out-of-range-error', { at: String(at) }));
      if (nm === 'BRING' && ++rings > NRING) return fail(S88L10n.t('ui-micro-at-two-short-lines-at-most-error', { at: String(at) }));
      if (nm === 'BCLEAN' && ++curves > NCLEAN) return fail(S88L10n.t('ui-micro-value-hard-curves-at-most-error', { value: String(at + NCLEAN) }));
      if ((nm === 'BLADDER' || nm === 'BPOLES') && ++ladders > NCLEAN) return fail(S88L10n.t('ui-micro-value-ladders-at-most-error', { value: String(at + NCLEAN) }));
      if (nm === 'BVCO' && ++vcos > NCLEAN) return fail(S88L10n.t('ui-micro-value-oscillators-at-most-error', { value: String(at + NCLEAN) }));
      if (nm === 'TREAD' && ((iq & 3) >= tables.length || (iq >> 4) > 2)) return fail(S88L10n.t('ui-micro-at-value-yes-a-constant-out-error', { at: String(at), value: ((iq >> 4) > 2) ? 'yes' : 'no' }));
      if (nm === 'BUP') {
        // (74.1: UPs side by side at one rate, a signal each; the instructions they are for come after the last)
        if (inside && !(named[i - 1][0] === 'BUP' && iq === rate)) return fail(S88L10n.t('ui-micro-at-an-up-inside-an-up-error', { at: String(at) }));
        if (iq > 0 && v < 4) return fail(S88L10n.t('ui-micro-at-a-rate-of-a-later-error', { at: String(at) }));
        rate = iq; block += ratePrice(iq); continue;
      }
      if (nm === 'BDOWN') {
        const beside = !inside && i > 0 && named[i - 1][0] === 'BDOWN'; // (74.1: DOWNs side by side)
        if (!inside && !beside) return fail(S88L10n.t('ui-micro-at-a-down-without-an-up-error', { at: String(at) }));
        if (iq !== (beside ? named[i - 1][4] | 0 : rate)) return fail(S88L10n.t('ui-micro-at-a-down-at-another-rate-error', { at: String(at) }));
        rate = -1; block += ratePrice(iq); continue;
      }
      if (inside && (nm === 'DTAP' || nm === 'DCUBIC' || nm === 'DWRITE' || nm === 'DLOOP' || nm === 'BCOMB')) return fail(S88L10n.t('ui-micro-at-a-line-between-up-and-error', { at: String(at) }));
      if (inside && nm === 'BSLIDE') return fail(S88L10n.t('ui-micro-at-a-control-ramp-between-up-error', { at: String(at) }));
      if (inside && /^B(SIDE|CLOCK|RECV|SEND)$/.test(nm)) return fail(S88L10n.t('ui-micro-at-the-key-or-the-clock-error-2', { at: String(at) }));
      if (inside && (o[1] === 'V' || o[2] === 'V')) return fail(S88L10n.t('ui-micro-at-a-vector-between-up-and-error', { at: String(at) }));
      if (!FR && o[1] === 'F') return fail(S88L10n.t('ui-micro-at-no-such-instruction-error', { at: String(at) }));
      if (FR && FR.isFrameOp(nm)) { // (49.6: priced by its spectrum's size, or its impulse's length; at the song's rate)
        if (inside) return fail(S88L10n.t('ui-micro-at-a-spectrum-between-up-and-error', { at: String(at) }));
        const r = FR.frameCost(p, named, i);
        if (r.error) return fail(at + r.error);
        block += r.cost || 0;
        continue;
      }
      if (o[1] === 'V' || nm === 'VMIX') continue; // (priced by its lanes, below)
      if (region >= 0) { block += rateInside(rate, o[4] + REGION_STEP); continue; } // (a sample at a time: each sample, a scalar too)
      if (o[5]) scalar += o[4]; else block += rateInside(rate, o[4]);
    }
    if (rate >= 0) return fail(S88L10n.t('ui-micro-an-up-without-a-down-error'));
    if (region >= 0) return fail(S88L10n.t('ui-micro-a-sample-without-an-end-error'));
    block += linePrice(secs); // (version 4: more than 6.4 seconds of lines, priced by their size)
    const vl = vecLanes(code, nk);
    if (vl.error) return fail(vl.error);
    block += vl.cost;
    if (p.automation && p.automation!=='step') scalar *= CHUNK / p.automation;
    const cost = block + Math.ceil(scalar / SCALAR_PER_CYCLE);
    if (cost > capacity) return { ok: false, cost, error: S88L10n.t('ui-micro-over-budget-cost-cycles-error', { cost: String(cost) }) };
    return { ok: true, cost, error: '', latency: FR ? FR.frameLatency(p, named) : 0 };
  }

  // Direct register edges within a single pass. A write replaces the previous
  // definition after its inputs are read, including in-place arithmetic.

  function instructionRows(p) {
    const reg = (k, x) => k === 'B' ? 'B' + x : k === 'K' || k === 'W' ? kName(x) : k === 'Q' ? 'Q' + x : k === 'L' ? 'L' + x : k === 'V' ? 'V' + x : '';
    let inSample = false;
    const writers = new Map(), lanes = new Map();
    return (p.code || []).map((c, i) => {
      const o = OPS[typeof c[0] === 'string' ? IDX[c[0]] : c[0]] || OPS[0];
      if (o[0] === 'END') inSample = false;
      const nested = inSample;
      if (o[0] === 'SAMPLE') inSample = true;
      const fields = [1, 2, 3].map(q => reg(o[q], c[q] || 0));
      const args = fields.filter(Boolean);
      const inputs = fields.filter((name, j) => name && (o[j + 1] === 'K' || (j > 0 && (o[j + 1] === 'B' || o[j + 1] === 'Q' || o[j + 1] === 'V'))));
      if (o[0] === 'KIFNEG' || o[0] === 'KSEL') inputs.push(fields[0]);
      // BCLOCK reads the first register of its writable timing bank.
      if (o[0] === 'BCLOCK') inputs.push(fields[2]);
      if (o[1]==='V') lanes.set(c[1],o[0]==='VBANK' ? c[4]&63 : lanes.get(c[2]));
      const span=o[0]==='VBANK'?3:o[0]==='VENV'?2:o[0]==='VMIX' && c[4]?lanes.get(c[2]):0;
      for (let k=1;k<span;k++) inputs.push(kName(c[3]+k));
      if (o[0]==='BPOLES') inputs.push('B'+((c[4]>>8)&15));
      if (o[0]==='BCHASE') inputs.push('B'+(c[4]&15));
      if (o[0]==='BSVF' || o[0]==='BLADDER' || o[0]==='BDIODE' || o[0]==='BPOLES' || o[0]==='BPHASER' || o[0]==='BRING') inputs.push('B'+(c[4]&15),'B'+((c[4]>>4)&15));
      if (o[0]==='BQGATE') inputs.push('B'+(c[4]&15));
      if (o[0]==='BSEL' || o[0]==='BSH') inputs.push('B'+(c[4]||0));
      if (o[0]==='BVCO') inputs.push(kName(c[3]+3));
      if (o[0] === 'BFOLD') inputs.push('B'+(c[4]||0),kName(c[3]+1));
      if (o[0] === 'DLOOP') inputs.push('B'+(((c[4]||0)>>4)&15));
      if (o[0] === 'BENV' || o[0] === 'DLOOP') {
        if (o[0]!=='BENV' || !c[4]) inputs.push(kName(c[3]+1));
        inputs.push(kName(c[3]+2));
      }
      const sources = [...new Set(inputs.map(name => writers.get(name)).filter(k => k != null))];
      if (o[1] === 'W' || o[1] === 'Q' || o[1]==='V' || (o[1] === 'B' && !o[5])) writers.set(fields[0], i);
      if (o[0]==='VMIX' && c[4]) writers.set('B'+(c[1]+1),i);
      if (o[0]==='BCLOCK') for (let k=1;k<=3;k++) writers.set(kName(c[3]+k),i);
      if (o[0] === 'NATIVE') args.push(String((p.natives || [])[c[4] || 0] || 'N' + (c[4] || 0)));
      else if (o[0]==='KCMP' || o[0]==='BCMP') args.push(['<','<=','==','!='][c[4]||0]);
      else if (o[6]) args.push(String(+(c[4] || 0).toPrecision(6)));
      return { address: String(i + 1).padStart(3, '0'), op: o[0] + (c[5] ? '.F' : ''), args, nested, sources };
    });
  }

  function listing(p) {
    return instructionRows(p).map(row => row.address + '  ' + (row.nested ? '  ' : '') + row.op.padEnd(8) + row.args.join(', '));
  }

  // ---------------------------------------------------------------- the nodes a graph is made of
  // ins and outs: [name, 'a' (audio: a block) or 'c' (control: a value a chunk)]; params: [name, default, min, max]
  // (an input not wired takes the param of its name). A control wired to an audio input is held across the block.
  const STAGES = Array.from({ length: 16 }, (_, i) => i + 1); // (a sequencer: STEPS, ROW)
  const NODES = /** @type {Record<string, MicroNodeType>} */ (/** @type {any} */ ({
    IN: { group: 'IO', ins: [], outs: [['L', 'a'], ['R', 'a']], params: [], about: S88L10n.t('ui-micro-the-track-left-and-right-about') },
    OUT: { group: 'IO', ins: [['L', 'a'], ['R', 'a']], outs: [], params: [], about: S88L10n.t('ui-micro-what-comes-out-left-and-right-about') },
    KNOB: { group: 'CONTROL', ins: [['x', 'c']], outs: [['v', 'c']], params: [['knob', 0, 0, 21], ['lo', 0, -100000, 100000], ['hi', 1, -100000, 100000], ['curve', 0, 0, 1]], about: S88L10n.t('ui-micro-an-insert-knob-1-to-16-about') },
    // ---- (THE RACKS among the models: os/core/rack-net.js) a rack's own ways out to the patch it is a slot of and back
    SEND: { group: 'IO', ins: [['in', 'a']], outs: [], params: [['port', 0, 0, 7]], about: S88L10n.t('ui-micro-out-to-the-patch-this-rack-about') },
    RECEIVE: { group: 'IO', ins: [], outs: [['out', 'a']], params: [['port', 0, 0, 7]], about: S88L10n.t('ui-micro-what-the-patch-round-this-rack-about') },
    'AUX OUT': { group: 'IO', ins: [['L', 'a'], ['R', 'a']], outs: [], params: [['n', 1, 1, 4], ['amt', 1, 0, 16]], about: S88L10n.t('ui-micro-another-way-out-of-the-rack-about') },
    // (the parts of a model's module: never compiled, S88RackNet stands them beside the program)
    MODEL: { group: 'MODEL', ins: [], outs: [], params: [['patch', 0, 0, 63]], about: S88L10n.t('ui-micro-a-model-of-the-engine-beside-about') },
    'MODEL IN': { group: 'MODEL', ins: [['in', 'a']], outs: [], params: [['v', 0, -1e12, 1e12], ['amt', 1, -16, 16]], about: S88L10n.t('ui-micro-one-of-a-model-s-inputs-about') },
    'MODEL OUT': { group: 'MODEL', ins: [], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-one-of-a-model-s-outputs-about') },
    'JOINT IN': { group: 'MODEL', ins: [['joint', 'j']], outs: [], params: [['kind', 0, 0, 3], ['amount', 1, 0, 1], ['ratio', 1, 0.01, 100], ['stiff', 0.5, 0, 1], ['loss', 0.1, 0, 1]], about: S88L10n.t('ui-micro-where-a-model-is-joined-each-about') },
    'JOINT OUT': { group: 'MODEL', ins: [], outs: [['joint', 'j']], params: [], about: S88L10n.t('ui-micro-what-a-model-is-joined-to-about') },
    NUMBER: { group: 'CONTROL', ins: [], outs: [['v', 'c']], params: [['v', 1, -100000, 100000]], about: S88L10n.t('ui-micro-a-number-about') },
    BEATS: { group: 'CONTROL', ins: [], outs: [['secs', 'c']], params: [['beats', 1, 0.0625, 16]], about: S88L10n.t('ui-micro-a-length-in-beats-in-seconds-about') },
    'C+': { group: 'CONTROL', ins: [['a', 'c'], ['b', 'c']], outs: [['v', 'c']], params: [['a', 0, -100000, 100000], ['b', 0, -100000, 100000]], about: S88L10n.t('ui-micro-a-b-about') },
    'Cx': { group: 'CONTROL', ins: [['a', 'c'], ['b', 'c']], outs: [['v', 'c']], params: [['a', 1, -100000, 100000], ['b', 1, -100000, 100000]], about: S88L10n.t('ui-micro-a-x-b-about') },
    'C/': { group: 'CONTROL', ins: [['a', 'c'], ['b', 'c']], outs: [['v', 'c']], params: [['a', 1, -100000, 100000], ['b', 1, -100000, 100000]], about: S88L10n.t('ui-micro-a-b-0-when-b-is-about') },
    GAIN: { group: 'LEVEL', ins: [['in', 'a'], ['amt', 'c']], outs: [['out', 'a']], params: [['amt', 1, -16, 16]], about: S88L10n.t('ui-micro-the-signal-times-amt-about') },
    ADD: { group: 'LEVEL', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-two-signals-added-about') },
    MULT: { group: 'LEVEL', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-two-signals-multiplied-a-ring-modulator-about') },
    PAIR: { group: 'LEVEL', ins: [['in1', 'a'], ['in2', 'a'], ['amt1', 'c'], ['amt2', 'c']], outs: [['1', 'a'], ['2', 'a']], params: [['amt1', 0.6, -16, 16], ['amt2', 0.6, -16, 16]], about: S88L10n.t('ui-micro-two-signals-a-level-each-with-about') },
    PAN: { group: 'LEVEL', ins: [['in', 'a'], ['pan', 'c'], ['cv', 'a']], outs: [['L', 'a'], ['R', 'a']], params: [['pan', 0, -1, 1]], about: S88L10n.t('ui-micro-placed-between-left-1-and-right-about') },
    MIX: { group: 'LEVEL', ins: [['a', 'a'], ['b', 'a'], ['x', 'c']], outs: [['out', 'a']], params: [['x', 0.5, 0, 1]], about: S88L10n.t('ui-micro-a-to-b-by-x-about') },
    LOWPASS: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'c']], outs: [['out', 'a']], params: [['hz', 2000, 10, 20000], ['q', 0.707, 0.1, 40]], about: S88L10n.t('ui-micro-a-low-pass-filter-about') },
    HIGHPASS: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'c']], outs: [['out', 'a']], params: [['hz', 200, 10, 20000], ['q', 0.707, 0.1, 40]], about: S88L10n.t('ui-micro-a-high-pass-filter-about') },
    ALLPASS: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'c']], outs: [['out', 'a']], params: [['hz', 1000, 10, 20000], ['q', 0.707, 0.1, 40]], about: S88L10n.t('ui-micro-an-all-pass-the-phase-turned-about') },
    BANDPASS: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'c']], outs: [['out', 'a']], params: [['hz', 1000, 10, 20000], ['q', 2, 0.1, 40]], about: S88L10n.t('ui-micro-a-band-pass-filter-the-band-about') },
    // (spec 74) the library's steep filters and crossovers as blocks: each a cascade of the biquads (and a one-pole for an
    // odd order), its sections designed when the patch is built from ORDER, RIPPLE and STOP; HZ a control
    BUTTER: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'c']], outs: [['out', 'a']], params: [['hz', 1000, 10, 20000], ['order', 4, 1, 8], ['high', 0, 0, 1]], about: S88L10n.t('ui-micro-a-butterworth-filter-of-any-order-about') },
    ELLIPTIC: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'c']], outs: [['out', 'a']], params: [['hz', 1000, 10, 20000], ['order', 4, 2, 8], ['ripple', 0.5, 0.05, 3], ['stop', 60, 20, 100], ['high', 0, 0, 1]],
      about: S88L10n.t('ui-micro-the-steepest-filter-of-an-order-about') },
    XOVER: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'c']], outs: [['low', 'a'], ['high', 'a']], params: [['hz', 1000, 10, 20000], ['slope', 1, 0, 2]],
      about: S88L10n.t('ui-micro-a-crossover-the-signal-split-at-about') },
    DELAY: { group: 'TIME', ins: [['in', 'a'], ['secs', 'c']], outs: [['out', 'a']], params: [['secs', 0.25, 0.0015, 6.4], ['max', 1, 0.01, 6.4]], about: S88L10n.t('ui-micro-a-delay-line-max-its-memory-about') },
    LFO: { group: 'SOURCE', ins: [['hz', 'c'], ['depth', 'c']], outs: [['out', 'a']], params: [['hz', 1, 0, 2000], ['depth', 1, -16, 16]], about: S88L10n.t('ui-micro-a-sine-depth-to-depth-about') },
    NOISE: { group: 'SOURCE', ins: [], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-white-noise-about') },
    KEY: { group: 'SOURCE', ins: [], outs: [['key', 'a'], ['on', 'c']], params: [], about: S88L10n.t('ui-micro-the-second-input-the-track-the-about') },
    DRIVE: { group: 'SHAPE', ins: [['in', 'a'], ['drive', 'c']], outs: [['out', 'a']], params: [['drive', 2, 0, 100]], about: S88L10n.t('ui-micro-driven-into-a-soft-clip-tanh-about') },
    SATURATE: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-the-echo-s-gentle-cubic-about') },
    MIN: { group: 'SHAPE', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-the-smaller-of-two-signals-about') },
    MAX: { group: 'SHAPE', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-the-larger-of-two-signals-about') },
    ROUND: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-the-nearest-whole-number-about') },
    PICK: { group: 'SHAPE', ins: [['a', 'a'], ['b', 'a'], ['on', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-a-while-on-is-over-a-about') },
    CLIP: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [['level', 1, 0, 16]], about: S88L10n.t('ui-micro-clipped-hard-at-level-about') },
    SINE: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-sin-2-pi-x-in-a-about') },
    RECTIFY: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-the-signal-s-size-abs-about') },
    FLOOR: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-the-whole-number-at-or-below-about') },
    FOLLOW: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [['ms', 10, 0.1, 2000]], about: S88L10n.t('ui-micro-an-envelope-the-size-smoothed-over-about') },
    CONTROL: { group: 'CONTROL', ins: [['in', 'a']], outs: [['v', 'c']], params: [], about: S88L10n.t('ui-micro-a-signal-read-as-a-control-about') },
    SMOOTH: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [['ms', 10, 0.1, 2000]], about: S88L10n.t('ui-micro-a-one-pole-low-pass-over-about') },
    // (spec 74) first-order ambisonics: a sound field of four signals, W (all round) and X, Y, Z (front, left, up)
    ENCODE: { group: 'SPACE', ins: [['in', 'a'], ['az', 'c'], ['el', 'c']], outs: [['w', 'a'], ['x', 'a'], ['y', 'a'], ['z', 'a']], params: [['az', 0, -180, 180], ['el', 0, -90, 90]],
      about: S88L10n.t('ui-micro-a-sound-placed-in-a-field-about') },
    ROTATE: { group: 'SPACE', ins: [['w', 'a'], ['x', 'a'], ['y', 'a'], ['z', 'a'], ['yaw', 'c'], ['tilt', 'c']], outs: [['w', 'a'], ['x', 'a'], ['y', 'a'], ['z', 'a']], params: [['yaw', 0, -360, 360], ['tilt', 0, -180, 180]],
      about: S88L10n.t('ui-micro-the-whole-field-turned-yaw-degrees-about') },
    DECODE: { group: 'SPACE', ins: [['w', 'a'], ['x', 'a'], ['y', 'a'], ['z', 'a']], outs: [['l', 'a'], ['r', 'a']], params: [['width', 60, 0, 90], ['shape', 0.5, 0, 1]],
      about: S88L10n.t('ui-micro-the-field-heard-in-stereo-two-about') },
    // THE RACKS' blocks (roadmap 6): each one instruction, a loop over the samples inside. Their signal inputs take a
    // control too (held across the block); a time is in seconds or ms at 48 kHz, whatever the rate (as FOLLOW's), so an
    // envelope in a voice design lasts as long at any pitch; a Hz there is a harmonic, as LOWPASS's and LFO's
    VCO: { group: 'SOURCE', ins: [['hz', 'c'], ['pitch', 'a'], ['fm', 'a'], ['sync', 'a'], ['width', 'a']], outs: [['saw', 'a'], ['pulse', 'a'], ['tri', 'a']],
      params: [['hz', 110, 0, 20000], ['width', 0.5, 0.02, 0.98], ['fmamt', 1, 0, 16], ['steady', 0, 0, 1]],
      about: S88L10n.t('ui-micro-an-oscillator-without-aliasing-saw-pulse-about') },
    LADDER: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'a'], ['res', 'a']], outs: [['out', 'a']], params: [['hz', 1000, 0.1, 20000], ['res', 0.5, 0, 1.2], ['drive', 1, 0.1, 16]],
      about: S88L10n.t('ui-micro-the-ladder-filter-four-poles-24-about') },
    // the second batch (49.5): the filter library's filters, each one instruction
    SVF: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'a'], ['res', 'a']], outs: [['out', 'a']], params: [['hz', 1000, 0.1, 20000], ['res', 0.3, 0, 1], ['mode', 0, 0, 4], ['morph', 0.5, 0, 1]],
      about: S88L10n.t('ui-micro-the-state-variable-filter-12-d-about') },
    DIODE: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'a'], ['res', 'a']], outs: [['out', 'a']], params: [['hz', 1000, 0.1, 20000], ['res', 0.5, 0, 1], ['drive', 1, 0.1, 16], ['thin', 0, 0, 1]],
      about: S88L10n.t('ui-micro-the-diode-ladder-four-poles-solved-about') },
    POLES: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'a'], ['res', 'a'], ['morph', 'a']], outs: [['out', 'a']], params: [['hz', 1000, 0.1, 20000], ['res', 0.5, 0, 1.2], ['morph', 0, 0, 1], ['drive', 1, 0.1, 16], ['one', 0, 0, 7], ['two', 0, 0, 7]],
      about: S88L10n.t('ui-micro-the-ladder-with-its-stages-mixed-about') },
    PHASER: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'a'], ['fb', 'a']], outs: [['out', 'a']], params: [['hz', 700, 0.1, 20000], ['fb', 0, -0.98, 0.98], ['stages', 1, 0, 3], ['spread', 0, 0, 3]],
      about: S88L10n.t('ui-micro-all-pass-stages-in-a-row-about') },
    RING: { group: 'TIME', ins: [['in', 'a'], ['hz', 'a'], ['fb', 'a']], outs: [['out', 'a'], ['taps', 'a']], params: [['hz', 200, 0.1, 20000], ['fb', 0, -1.1, 1.1], ['tone', 8000, 200, 20000], ...[1, 2, 3, 4, 5, 6].map(k => ['tap' + k, 0, -1, 1])],
      about: S88L10n.t('ui-micro-a-short-line-the-one-delay-about') },
    CHASE: { group: 'SOURCE', ins: [['in', 'a'], ['hz', 'a']], outs: [['saw', 'a'], ['square', 'a'], ['error', 'a']], params: [['hz', 1, 0.0001, 20000], ['lag', 20, 0.1, 5000], ['range', 2, 0, 6], ['times', 1, 1, 32], ['type', 0, 0, 2]],
      about: S88L10n.t('ui-micro-an-oscillator-that-chases-the-pitch-about') },
    COMB: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'a']], outs: [['out', 'a']], params: [['hz', 220, 20, 20000], ['res', 0.7, 0, 1], ['mode', 0, 0, 2], ['damp', 0, 0, 1]],
      about: S88L10n.t('ui-micro-a-comb-the-signal-and-itself-about') },
    FOLD: { group: 'SHAPE', ins: [['in', 'a'], ['fold', 'a']], outs: [['out', 'a']], params: [['fold', 2, 0, 16], ['bias', 0, -1, 1]],
      about: S88L10n.t('ui-micro-the-wavefolder-the-signal-times-fold-about') },
    LPG: { group: 'FILTER', ins: [['in', 'a'], ['ctl', 'a']], outs: [['out', 'a']], params: [['mode', 0, 0, 2], ['attack', 2, 0.1, 200], ['fall', 250, 5, 5000], ['hz', 12000, 1, 20000], ['range', 9, 0, 12]],
      about: S88L10n.t('ui-micro-the-low-pass-gate-ctl-0-about') },
    FUNC: { group: 'SOURCE', ins: [['trig', 'a'], ['rise', 'c'], ['fall', 'c']], outs: [['out', 'a']], params: [['mode', 0, 0, 2], ['rise', 0.01, 0.0002, 60], ['fall', 0.3, 0.0002, 60], ['shape', 0, -1, 1]],
      about: S88L10n.t('ui-micro-a-function-generator-0-to-1-about') },
    SH: { group: 'SHAPE', ins: [['in', 'a'], ['trig', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-sample-and-hold-the-signal-as-about') },
    SLEW: { group: 'SHAPE', ins: [['in', 'a'], ['up', 'c'], ['down', 'c']], outs: [['out', 'a']], params: [['up', 0.05, 0, 60], ['down', 0.05, 0, 60]], about: S88L10n.t('ui-micro-a-slew-the-signal-followed-no-about') },
    STEPS: { group: 'SOURCE', ins: [['hz', 'c'], ['pulse', 'a'], ['reset', 'a'], ['count', 'c']], outs: [['at', 'a'], ['v', 'c']],
      params: [['hz', 4, 0, 1000], ['stages', 8, 1, 16], ['count', 16, 1, 16], ['once', 0, 0, 1], ['timing', 0, -4, 4], ...STAGES.map(k => ['play' + k, 1, 0, 1]), ...STAGES.map(k => ['v' + k, 0, -5, 5])],
      about: S88L10n.t('ui-micro-a-sequencer-s-stages-up-to-about') },
    ROW: { group: 'CONTROL', ins: [['at', 'a']], outs: [['v', 'c'], ['glide', 'c']], params: [['stages', 8, 1, 16], ...STAGES.map(k => ['v' + k, 0, -5, 5])],
      about: S88L10n.t('ui-micro-a-row-of-knobs-one-a-about') },
    GATES: { group: 'LOGIC', ins: [['at', 'a']], outs: [['out', 'a']], params: STAGES.map(k => ['v' + k, 0, 0, 1]),
      about: S88L10n.t('ui-micro-a-row-of-switches-one-a-about') },
    STAGE: { group: 'LOGIC', ins: [['at', 'a']], outs: [['out', 'a']], params: [['stage', 0, 0, 16]],
      about: S88L10n.t('ui-micro-a-gate-from-a-sequencer-1-about') },
    QUANT: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [['scale', 0, 0, 4095], ['key', 0, 0, 11], ['grid', 0, 0, 7]],
      about: S88L10n.t('ui-micro-a-quantiser-a-pitch-in-octaves-about') },
    AND: { group: 'LOGIC', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-1-while-a-and-b-are-about') },
    OR: { group: 'LOGIC', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-1-while-a-or-b-is-about') },
    GREATER: { group: 'LOGIC', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-1-while-a-is-more-than-about') },
    DRIFT: { group: 'SOURCE', ins: [], outs: [['out', 'a']], params: [['rate', 0.5, 0.01, 20], ['depth', 0.02, 0, 1], ['mode', 0, 0, 1]], about: S88L10n.t('ui-micro-a-slow-random-wander-depth-to-about') },
    // (VOICE DESIGN, played LIVE) the key that plays the voice, read as a control (KNOTE, microcode version 2): elsewhere 1
    GATE: { group: 'CONTROL', ins: [], outs: [['v', 'c']], params: [], about: S88L10n.t('ui-micro-the-key-1-while-it-is-about') },
    VELOCITY: { group: 'CONTROL', ins: [], outs: [['v', 'c']], params: [], about: S88L10n.t('ui-micro-how-hard-the-key-was-struck-about') },
    // (a voice's Hz are harmonics of its note: K4 is its samples a cycle) a frequency in real Hz made the harmonic that
    // sounds at it, so an LFO, a clock or a fixed filter in a rack is the same at every pitch (real time at 48 kHz, as
    // FUNC's seconds are); in an effect, Hz as they are at 48 kHz
    HERTZ: { group: 'CONTROL', ins: [['hz', 'c']], outs: [['v', 'c']], params: [['hz', 1, 0, 20000]], about: S88L10n.t('ui-micro-a-frequency-in-real-hz-in-about') },
    // one of the machine's own inserts, run in its C++ (fx: which, NATIVES' place; mode: FILTER's; p1..p4 its settings as
    // its slot keeps them, 0..100 or a list's place), at its own price. Four at most in a design
    NATIVE: { group: 'MACHINE', ins: [['L', 'a'], ['R', 'a'], ['p1', 'c'], ['p2', 'c'], ['p3', 'c'], ['p4', 'c']], outs: [['L', 'a'], ['R', 'a']],
      params: [['fx', 0, 0, NATIVES.length - 1], ['mode', 0, 0, 9], ['p1', 50, 0, 100], ['p2', 50, 0, 100], ['p3', 50, 0, 100], ['p4', 50, 0, 100]],
      about: S88L10n.t('ui-micro-one-of-the-machine-s-own-about') },
    // a block of your own (roadmap 4): a design saved as one, carried whole in the node (n.block: { name, graph }), so a
    // song needs nothing else. L and R in and out are its IN and OUT; K1..K4 turn its knobs 1..4 (0 to 1; not cabled,
    // the setting). Compiled as the nodes inside it (flatten): no op of its own
    BLOCK: { group: 'BLOCK', ins: [['L', 'a'], ['R', 'a'], ['K1', 'c'], ['K2', 'c'], ['K3', 'c'], ['K4', 'c']], outs: [['L', 'a'], ['R', 'a']],
      params: [['K1', 0.5, 0, 1], ['K2', 0.5, 0, 1], ['K3', 0.5, 0, 1], ['K4', 0.5, 0, 1]], about: S88L10n.t('ui-micro-a-block-of-your-own-a-about') },
    // a formula (roadmap 5, SPL's expressions): n.f, its text, written over A and B (what is cabled in) and the knobs K1..K4
    // (0 to 1). Compiled as the nodes it stands for (flatten: ADD, GAIN, LOWPASS ...): no op of its own
    EXPR: { group: 'FORMULA', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-a-formula-over-a-b-and-about') },
    // THE STUDIOS (roadmap 1b): a ramp (BPHASE alone), and a tape with four heads (one line, four DTAPs, each head's
    // time a signal: read a sample at a time, so a head may move, which is wow, flutter, a grain, a change of speed)
    RAMP: { group: 'SOURCE', ins: [['hz', 'c']], outs: [['out', 'a']], params: [['hz', 1, 0, 20000], ['phase', 0, 0, 1]], about: S88L10n.t('ui-micro-a-ramp-from-0-to-1-about') },
    // (spec 72) one sample late: a loop through it runs a sample at a time (the nodes on the loop in a SAMPLE region)
    Z1: { group: 'TIME', ins: [['in', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-one-sample-late-a-loop-may-about') },
    TAPE: { group: 'TIME', ins: [['in', 'a'], ['t1', 'a'], ['t2', 'a'], ['t3', 'a'], ['t4', 'a']], outs: [['h1', 'a'], ['h2', 'a'], ['h3', 'a'], ['h4', 'a']], params: [['t1', 0.25, 0.0015, 6.4], ['t2', 0.5, 0.0015, 6.4], ['t3', 0.75, 0.0015, 6.4], ['t4', 1, 0.0015, 6.4], ['max', 1, 0.01, 6.4]], about: S88L10n.t('ui-micro-a-tape-with-four-heads-each-about') },
    // ---- (49.6) SPECTRAL: a spectrum ('s', a frame register) made by FFT (a frame of SIZE points, a hop of a quarter),
    // worked on bin by bin, heard through IFFT a frame late. Every spectrum in a design is of one size
    FFT: { group: 'SPECTRAL', ins: [['in', 'a']], outs: [['spec', 's']], params: [['size', 1024, 256, 2048]], about: S88L10n.t('ui-micro-the-signal-as-a-spectrum-size-about') },
    IFFT: { group: 'SPECTRAL', ins: [['spec', 's']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-a-spectrum-heard-again-a-frame-about') },
    FREEZE: { group: 'SPECTRAL', ins: [['spec', 's'], ['hold', 'c']], outs: [['spec', 's']], params: [['hold', 0, 0, 1]], about: S88L10n.t('ui-micro-while-hold-is-over-a-half-about') },
    BLUR: { group: 'SPECTRAL', ins: [['spec', 's'], ['amt', 'c'], ['ms', 'c']], outs: [['spec', 's']], params: [['amt', 0.9, 0, 0.999], ['ms', 0, 0, 10000]], about: S88L10n.t('ui-micro-each-bin-s-level-smeared-over-about') },
    SHIFT: { group: 'SPECTRAL', ins: [['spec', 's'], ['bins', 'c'], ['hz', 'c']], outs: [['spec', 's']], params: [['bins', 4, -512, 512], ['hz', 0, -8000, 8000]], about: S88L10n.t('ui-micro-the-spectrum-moved-up-or-down-about') },
    MORPH: { group: 'SPECTRAL', ins: [['a', 's'], ['b', 's'], ['mag', 'c'], ['phase', 'c']], outs: [['spec', 's']], params: [['mag', 0.5, 0, 1], ['phase', 0.5, 0, 1]], about: S88L10n.t('ui-micro-a-toward-b-the-levels-by-about') },
    KEEP: { group: 'SPECTRAL', ins: [['spec', 's'], ['n', 'c']], outs: [['spec', 's']], params: [['n', 16, 0, 1025]], about: S88L10n.t('ui-micro-the-n-loudest-bins-the-rest-about') },
    ROBOT: { group: 'SPECTRAL', ins: [['spec', 's']], outs: [['spec', 's']], params: [['whisper', 0, 0, 1]], about: S88L10n.t('ui-micro-every-phase-zero-a-robot-whisper-about') },
    VOCODE: { group: 'SPECTRAL', ins: [['carrier', 's'], ['mod', 's'], ['width', 'c']], outs: [['spec', 's']], params: [['width', 8, 1, 64]], about: S88L10n.t('ui-micro-the-carrier-flattened-then-shaped-by-about') },
    BINS: { group: 'SPECTRAL', ins: [['spec', 's'], ['lo', 'c'], ['hi', 'c'], ['pass', 'c'], ['stop', 'c']], outs: [['spec', 's']],
      params: [['lo', 200, 0, 24000], ['hi', 2000, 0, 24000], ['pass', 1, 0, 16], ['stop', 0, 0, 16]], about: S88L10n.t('ui-micro-the-bins-from-lo-to-hi-about') },
    CURVE: { group: 'SPECTRAL', ins: [['spec', 's'], ['curve', 'a']], outs: [['spec', 's']], params: [], about: S88L10n.t('ui-micro-each-bin-times-a-curve-curve-about') },
    CONV: { group: 'SPECTRAL', ins: [['in', 'a']], outs: [['out', 'a']], params: [['ir', 3, 0, 4], ['ms', 20, 1, 50]], about: S88L10n.t('ui-micro-through-an-impulse-ir-room-sheet-about') },
    // ---- (spec 73) the newer instructions as nodes: the song's clock (BCLOCK), a loop through a line a sample at a time
    // (DLOOP), twice the rate (BUP .. BDOWN), a table (TREAD), and the band bank ('v': a vector register, its lanes)
    CLOCK: { group: 'TIME', ins: [['beats', 'c']], outs: [['phase', 'a']], params: [['beats', 4, 0.0625, 64], ['hold', 0, 0, 1]], about: S88L10n.t('ui-micro-the-song-s-clock-a-ramp-about') },
    FEEDBACK: { group: 'TIME', ins: [['in', 'a'], ['secs', 'a'], ['fb', 'c'], ['damp', 'c']], outs: [['out', 'a']], params: [['secs', 0.005, 0.00005, 1], ['fb', 0.5, -0.999, 0.999], ['damp', 0, 0, 0.99], ['max', 0.1, 0.01, 1], ['tap', 0, 0, 1]],
      about: S88L10n.t('ui-micro-a-loop-through-a-line-a-about') },
    UP: { group: 'RATE', ins: [['in', 'a']], outs: [['out', 'a']], params: [['rate', 0, 0, 4]], about: S88L10n.t('ui-micro-another-rate-the-nodes-from-here-about') },
    DOWN: { group: 'RATE', ins: [['in', 'a']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-back-to-the-song-s-rate-about') },
    TABLE: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [['wave', 0, 0, 5], ['mode', 0, 0, 1]],
      about: S88L10n.t('ui-micro-a-table-read-mode-0-a-about') },
    BANK: { group: 'BANK', ins: [['in', 'a'], ['lo', 'c'], ['hi', 'c']], outs: [['bands', 'v']], params: [['bands', 16, 1, 32], ['lo', 100, 20, 20000], ['hi', 8000, 20, 20000], ['q', 4, 0.5, 40], ['steep', 0, 0, 1]],
      about: S88L10n.t('ui-micro-a-bank-of-band-passes-even-about') },
    ENVS: { group: 'BANK', ins: [['bands', 'v'], ['fall', 'c']], outs: [['bands', 'v']], params: [['rise', 2, 0.1, 1000], ['fall', 50, 0.1, 5000]], about: S88L10n.t('ui-micro-each-band-s-level-rising-in-about') },
    TIMES: { group: 'BANK', ins: [['a', 'v'], ['b', 'v']], outs: [['bands', 'v']], params: [], about: S88L10n.t('ui-micro-two-banks-multiplied-band-by-band-about') },
    TURN: { group: 'BANK', ins: [['bands', 'v'], ['by', 'c']], outs: [['bands', 'v']], params: [['by', 1, -32, 32]], about: S88L10n.t('ui-micro-the-bands-moved-round-band-i-about') },
    SUM: { group: 'BANK', ins: [['bands', 'v']], outs: [['out', 'a']], params: [], about: S88L10n.t('ui-micro-the-bands-added-back-into-one-about') },
    SPREAD: { group: 'BANK', ins: [['bands', 'v'], ['width', 'c']], outs: [['L', 'a'], ['R', 'a']], params: [['width', 0.5, 0, 1]], about: S88L10n.t('ui-micro-the-bands-panned-left-and-right-about') },
    BAND: { group: 'BANK', ins: [['bands', 'v']], outs: [['out', 'a']], params: [['band', 0, 0, 31]], about: S88L10n.t('ui-micro-one-band-alone-0-the-lowest-about') },
  }));

  // ---------------------------------------------------------------- EXPR: a formula as the nodes it stands for
  // its functions: [node type, its inputs by place (a: a signal, c: a control, or a signal that may be left out; p: a
  // setting, a number only), a param's name for each p]. A missing last argument takes the node's default; a number into
  // a c with a setting of its name is that setting. THE RACKS' blocks are functions too: ladder(x, hz, res, drive), svf(x, hz, res, mode), diode(x, hz, res, drive), comb(x, hz, res, mode),
  // fold(x, fold, bias), slew(x, up, down: up if left out), quant(x, scale, key), sh(x, trig), lpg(x, ctl, fall),
  // func(trig, rise, fall, mode), vco(hz) (its saw), drift(rate, depth); and, in a voice, gate() and velocity()
  const FORMULA_FNS = /** @type {Record<string, [string, string[], string[]]>} */ ({
    sine: ['SINE', ['a'], []], abs: ['RECTIFY', ['a'], []], floor: ['FLOOR', ['a'], []], saturate: ['SATURATE', ['a'], []], noise: ['NOISE', [], []],
    drive: ['DRIVE', ['a', 'c'], []], clip: ['CLIP', ['a', 'p'], ['', 'level']],
    lowpass: ['LOWPASS', ['a', 'c', 'p'], ['', '', 'q']], highpass: ['HIGHPASS', ['a', 'c', 'p'], ['', '', 'q']], allpass: ['ALLPASS', ['a', 'c', 'p'], ['', '', 'q']],
    delay: ['DELAY', ['a', 'c', 'p'], ['', '', 'max']], smooth: ['SMOOTH', ['a', 'p'], ['', 'ms']], follow: ['FOLLOW', ['a', 'p'], ['', 'ms']],
    lfo: ['LFO', ['c', 'c'], []], mix: ['MIX', ['a', 'a', 'c'], []], control: ['CONTROL', ['a'], []],
    ladder: ['LADDER', ['a', 'c', 'c', 'p'], ['', '', '', 'drive']], svf: ['SVF', ['a', 'c', 'c', 'p'], ['', '', '', 'mode']],
    diode: ['DIODE', ['a', 'c', 'c', 'p'], ['', '', '', 'drive']], comb: ['COMB', ['a', 'c', 'p', 'p'], ['', '', 'res', 'mode']], fold: ['FOLD', ['a', 'c', 'p'], ['', '', 'bias']],
    slew: ['SLEW', ['a', 'p', 'p'], ['', 'up', 'down']], quant: ['QUANT', ['a', 'p', 'p'], ['', 'scale', 'key']], sh: ['SH', ['a', 'a'], []],
    lpg: ['LPG', ['a', 'c', 'p'], ['', '', 'fall']], func: ['FUNC', ['c', 'c', 'c', 'p'], ['', '', '', 'mode']], vco: ['VCO', ['c'], []],
    min: ['MIN', ['a', 'a'], []], max: ['MAX', ['a', 'a'], []], round: ['ROUND', ['a'], []], pick: ['PICK', ['a', 'a', 'a'], []],
    drift: ['DRIFT', ['p', 'p'], ['rate', 'depth']], gate: ['GATE', [], []], velocity: ['VELOCITY', [], []],
  });
  // QUANT's GRID: 0 the scale said (or the song's), octaves, fifths, a major chord, a minor, a major scale, a minor, all twelve
  const GRIDS = [0, 1, 129, 145, 137, 2741, 1453, 4095];
  const FORMULA_MAX = 200, FORMULA_NODES = 48;
  /**
   * A formula's text read: { e } its tree, or { error }. Numbers, A, B (IN for A), K1..K4, PI; + - * /, a minus before;
   * brackets; the functions of FORMULA_FNS. The same words and order as SPL's expressions. lang: another design tool's
   * words read by the same parser (a mangle's formulas, os/core/spl-mangle.js): its names, its functions (each [fewest,
   * most] arguments), and % and the comparisons beside + - * /
   * @param {string} src @param {{ name: (n: string) => boolean, fns: Record<string, number[]>, hint?: string }} [lang]
   */
  function formula(src, lang) {
    const s = String(src || '').trim(); if (!s) return { error: S88L10n.t('ui-micro-an-empty-formula-error') };
    if (s.length > FORMULA_MAX) return { error: S88L10n.t('ui-micro-a-formula-of-formula-max-characters-error', { FORMULA_MAX: String(FORMULA_MAX) }) };
    /** @type {{ t: string, v: any }[]} */ const tk = []; let i = 0;
    while (i < s.length) {
      if (/\s/.test(s[i])) { ++i; continue; }
      const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i)) || /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i)) || (lang ? /^(==|!=|<=|>=|[-+*/%<>(),])/ : /^[-+*/(),]/).exec(s.slice(i));
      if (!m) return { error: S88L10n.t('ui-micro-what-is-i-error', { i: String(s[i]) }) };
      tk.push({ t: /^[\d.]/.test(m[0]) ? 'num' : /^\w/.test(m[0]) ? 'id' : 'op', v: /^[\d.]/.test(m[0]) ? +m[0] : m[0] }); i += m[0].length;
    }
    let p = 0;
    const peek = () => tk[p], isOp = (/** @type {string} */ v) => !!tk[p] && tk[p].t === 'op' && tk[p].v === v;
    const want = (/** @type {string} */ v) => { if (!isOp(v)) throw new Error(tk[p] ? S88L10n.t('ui-micro-a-v-wanted-before-value-error', { v: String(v), value: String(String(tk[p].v).toUpperCase()) }) : S88L10n.t('ui-micro-a-v-wanted-at-the-end-error', { v: String(v) })); ++p; };
    /** @returns {any} */
    const atom = () => {
      const t = tk[p++]; if (!t) throw new Error(S88L10n.t('ui-micro-the-formula-stops-short-error'));
      if (t.t === 'num') return { k: 'num', v: t.v };
      if (t.t === 'op' && t.v === '-') return { k: 'neg', a: atom() };
      if (t.t === 'op' && t.v === '(') { const e = bin(0); want(')'); return e; }
      if (t.t === 'id') {
        const nm = t.v.toLowerCase();
        if (isOp('(')) {
          ++p; if (!(lang ? lang.fns : FORMULA_FNS)[nm]) throw new Error(S88L10n.t('ui-micro-no-function-called-value-error', { value: String(nm.toUpperCase()) }));
          const args = []; if (!isOp(')')) { args.push(bin(0)); while (isOp(',')) { ++p; args.push(bin(0)); } } want(')');
          if (lang) { const [lo, hi] = lang.fns[nm]; if (args.length < lo || args.length > hi) throw new Error(S88L10n.t('ui-micro-value-takes-hi-value2-yes-thing-error', { value: String(nm.toUpperCase()), hi: String(hi), value2: (hi === 1) ? 'yes' : 'no' })); return { k: 'fn', f: nm, args }; }
          const f = FORMULA_FNS[nm]; if (args.length > f[1].length) throw new Error(S88L10n.t('ui-micro-value-takes-length-value2-yes-thing-error', { value: String(nm.toUpperCase()), length: String(f[1].length), value2: (f[1].length === 1) ? 'yes' : 'no' }));
          const need = Math.max(f[1].filter(q => q === 'a').length, f[1].length ? 1 : 0); // (the signals; the rest take the node's settings)
          if (args.length < need) throw new Error(S88L10n.t('ui-micro-value-wants-need-value2-yes-thing-error', { value: String(nm.toUpperCase()), need: String(need), value2: (need === 1) ? 'yes' : 'no' }));
          return { k: 'fn', f: nm, args };
        }
        if (lang) { if (lang.name(nm)) return { k: 'var', n: nm }; throw new Error(S88L10n.t('ui-micro-no-name-value-value2-error', { value: String(nm.toUpperCase()), value2: String(lang.hint ? ': ' + lang.hint : '') })); }
        if (nm === 'a' || nm === 'in' || nm === 'b' || /^k[1-4]$/.test(nm) || nm === 'pi') return { k: 'var', n: nm === 'in' ? 'a' : nm };
        throw new Error(S88L10n.t('ui-micro-no-name-value-a-b-k1-error', { value: String(nm.toUpperCase()) }));
      }
      throw new Error(S88L10n.t('ui-micro-what-is-v-doing-there-error', { v: String(t.v) }));
    };
    const PR = /** @type {Record<string, number>} */ (lang ? { '==': 1, '!=': 1, '<': 2, '<=': 2, '>': 2, '>=': 2, '+': 3, '-': 3, '*': 4, '/': 4, '%': 4 } : { '+': 1, '-': 1, '*': 2, '/': 2 });
    /** @param {number} min @returns {any} */
    const bin = min => { let l = atom(); for (;;) { const t = peek(); if (!t || t.t !== 'op' || !(t.v in PR) || PR[t.v] <= min) return l; ++p; l = { k: 'bin', op: t.v, a: l, b: bin(PR[t.v]) }; } };
    try { const e = bin(0); if (p < tk.length) throw new Error(S88L10n.t('ui-micro-more-than-wanted-value-error', { value: String(String(tk[p].v).toUpperCase()) })); return { e }; }
    catch (x) { return { error: /** @type {Error} */ (x).message }; }
  }
  /**
   * An EXPR node as the nodes it stands for: { nodes, wires, out: { from, out } } (out null for a formula that is 0), or a
   * string, what is wrong. feed: what is cabled into its A and B ({ from, out }, or none: 0)
   * @param {MicroNode} n @param {Record<number, { from: string, out: string | number }>} feed
   */
  function formulaNodes(n, feed) {
    const r = formula(/** @type {any} */ (n).f); if (r.error) return S88L10n.t('ui-micro-formula-id-error-reason', { id: String(n.id), error: String(r.error) });
    /** @type {MicroNode[]} */ const nodes = []; /** @type {MicroWire[]} */ const wires = [];
    const add = (/** @type {string} */ type, /** @type {Record<string, number>} */ p) => { const id = n.id + '/' + type.toLowerCase().replace(/\W/g, '') + nodes.length; nodes.push({ id, type, x: 0, y: 0, p: p || {} }); if (nodes.length > FORMULA_NODES) throw new Error(S88L10n.t('ui-micro-a-formula-of-formula-nodes-nodes-error', { FORMULA_NODES: String(FORMULA_NODES) })); return id; };
    // a value: { v } a number; { from, out, c } a node's output, c true for a control
    /** @typedef {{ v: number } | { from: string, out: string | number, c: boolean }} Val */
    const num = (/** @type {Val} */ x) => 'v' in x;
    const wire = (/** @type {Val} */ x, /** @type {string} */ to, /** @type {string | number} */ inp, /** @type {boolean} */ ctl) => {
      if ('v' in x) { const k = add('NUMBER', { v: x.v }); wires.push({ from: k, out: 0, to, in: inp }); return; }
      if (ctl && !x.c) { const k = add('CONTROL', {}); wires.push({ from: x.from, out: x.out, to: k, in: 0 }); wires.push({ from: k, out: 0, to, in: inp }); return; }
      wires.push({ from: x.from, out: x.out, to, in: inp });
    };
    const node = (/** @type {string} */ type, /** @type {Val[]} */ ins, /** @type {Record<string, number>} */ p = {}) => {
      const id = add(type, p || {}), T = NODES[type];
      ins.forEach((x, k) => { if (x) wire(x, id, k, T.ins[k][1] === 'c'); });
      return /** @type {Val} */ ({ from: id, out: 0, c: T.outs[0][1] === 'c' });
    };
    /** @param {any} e @returns {Val} */
    const ev = e => {
      if (e.k === 'num') return { v: e.v };
      if (e.k === 'var') {
        if (e.n === 'pi') return { v: Math.PI };
        if (e.n === 'a' || e.n === 'b') { const f = feed[e.n === 'a' ? 0 : 1]; return f ? { from: f.from, out: f.out, c: false } : { v: 0 }; }
        return node('KNOB', [], { knob: +e.n[1] - 1, lo: 0, hi: 1 });
      }
      if (e.k === 'neg') { const a = ev(e.a); return 'v' in a ? { v: -a.v } : mul(a, { v: -1 }); }
      if (e.k === 'bin') {
        const a = ev(e.a), b = ev(e.b);
        if (e.op === '+') return plus(a, b);
        if (e.op === '-') return plus(a, 'v' in b ? { v: -b.v } : mul(b, { v: -1 }));
        if (e.op === '*') return mul(a, b);
        if (!('v' in b)) throw new Error(S88L10n.t('ui-micro-divide-only-by-a-number-error'));
        if (b.v === 0) throw new Error(S88L10n.t('ui-micro-a-division-by-0-error'));
        return mul(a, { v: 1 / b.v });
      }
      const f = FORMULA_FNS[e.f], T = NODES[f[0]], args = e.args.map(ev), p = /** @type {Record<string, number>} */ ({}), ins = /** @type {Val[]} */ ([]);
      f[1].forEach((kind, k) => {
        const x = args[k]; if (!x) return;
        if (kind === 'p') { if (!('v' in x)) throw new Error(S88L10n.t('ui-micro-value-s-value2-is-a-number-error', { value: String(e.f.toUpperCase()), value2: String(f[2][k].toUpperCase()) })); const q = /** @type {[string, number, number, number]} */ (T.params.find(z => z[0] === f[2][k])); p[q[0]] = Math.max(q[2], Math.min(q[3], x.v)); return; }
        // a number into a control input with a setting of its name: the setting (no node)
        const q = T.params.find(z => z[0] === T.ins[k][0]);
        if ('v' in x && kind === 'c' && q) { p[q[0]] = Math.max(q[2], Math.min(q[3], x.v)); return; }
        ins[k] = x;
      });
      if (f[0] === 'SLEW' && p.up != null && p.down == null) p.down = p.up; // (one time given: both ways)
      if (f[0] === 'DELAY' && p.max == null) { const s = args[1]; p.max = s && 'v' in s ? Math.max(0.01, Math.min(6.4, s.v * 1.25)) : 1; }
      return node(f[0], ins, p);
    };
    /** @param {Val} a @param {Val} b @returns {Val} */
    const plus = (a, b) => {
      if ('v' in a && 'v' in b) return { v: a.v + b.v };
      if ('v' in b && b.v === 0) return a; if ('v' in a && a.v === 0) return b;
      if (!('v' in a) && !('v' in b) && a.c && b.c) return node('C+', [a, b]);
      if ((num(a) || ('c' in a && a.c)) && (num(b) || ('c' in b && b.c))) return node('C+', [a, b]);
      return node('ADD', [a, b]);
    };
    /** @param {Val} a @param {Val} b @returns {Val} */
    const mul = (a, b) => {
      if ('v' in a && 'v' in b) return { v: a.v * b.v };
      if ('v' in a) [a, b] = [b, a];
      if ('v' in b) { if (b.v === 1) return a; if (b.v === 0) return { v: 0 };
        if (/** @type {any} */ (a).c) return node('Cx', [a, b]);
        if (Math.abs(b.v) <= 16) return node('GAIN', [a], { amt: b.v });
        return node('MULT', [a, b]); }
      const ac = /** @type {any} */ (a).c, bc = /** @type {any} */ (b).c;
      if (ac && bc) return node('Cx', [a, b]);
      if (ac !== bc) { const [s, k] = ac ? [b, a] : [a, b]; return node('GAIN', [s, k]); }
      return node('MULT', [a, b]);
    };
    try { const v = ev(r.e); return { nodes, wires, out: 'v' in v ? (v.v === 0 ? null : { from: add('NUMBER', { v: v.v }), out: 0 }) : { from: v.from, out: v.out } }; }
    catch (x) { return S88L10n.t('ui-micro-formula-id-message-reason', { id: String(n.id), message: String(/** @type {Error} */ (x).message) }); }
  }
  /** a graph with its formulas opened (EXPR nodes replaced by the nodes they stand for) @param {MicroGraph} graph @returns {MicroGraph | string} */
  function openFormulas(graph) {
    if (!graph.nodes.some(n => n && n.type === 'EXPR')) return graph;
    const port = (/** @type {[string, string][]} */ list, /** @type {string | number} */ x) => typeof x === 'number' ? (x >= 0 && x < list.length ? x : -1) : list.findIndex(p => p[0] === x);
    /** @type {MicroNode[]} */ const nodes = []; /** @type {MicroWire[]} */ let wires = (graph.wires || []).map(w => Object.assign({}, w));
    for (const n of graph.nodes) {
      if (!n || n.type !== 'EXPR') { nodes.push(n); continue; }
      /** @type {Record<number, MicroWire>} */ const feed = {};
      for (const w of wires) if (w.to === n.id) { const i = port(NODES.EXPR.ins, w.in); if (i < 0) return S88L10n.t('ui-micro-a-cable-to-a-socket-that-reason'); feed[i] = w; }
      const r = formulaNodes(n, feed); if (typeof r === 'string') return r;
      wires = wires.filter(w => w.to !== n.id);
      nodes.push(...r.nodes); wires.push(...r.wires);
      wires = wires.flatMap(w => w.from !== n.id ? [w] : r.out ? [Object.assign({}, w, r.out)] : []);
    }
    return Object.assign({}, graph, { nodes, wires });
  }
  // (spec 73) TABLE's tables: mode 0 a cycle of TABLE_N points (a wave by its phase), mode 1 TABLE_N + 1 across -1..1 (a curve)
  const TABLE_N = 512;
  const tableOf = (/** @type {number} */ w, /** @type {number} */ mode) => {
    const f = mode === 0
      ? [p => Math.sin(2 * Math.PI * p), p => p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4, p => p < 0.5 ? 2 * p : 2 * p - 2, p => p < 0.5 ? 1 : -1, p => 2 * Math.abs(Math.sin(Math.PI * p)) - 1, p => p < 0.25 ? 1 : -1][w]
      : [x => Math.sin(Math.PI / 2 * x), x => Math.tanh(3 * x) / Math.tanh(3), x => Math.sin(Math.PI * 1.5 * x), x => x * x * x, x => Math.round(4 * x) / 4, x => 4 * x * x * x - 3 * x][w];
    const n = mode === 0 ? TABLE_N : TABLE_N + 1;
    return Array.from({ length: n }, (_, i) => Math.round(f(mode === 0 ? i / TABLE_N : 2 * i / TABLE_N - 1) * 1e6) / 1e6);
  };
  const BLOCK_DEPTH = 4, LOOK = '_look';
  /**
   * A rack's graph with one cable at most into each input: where several are plugged into one, a chain of adders in their place
   * (C+ for controls, ADD for signals), as an adapter on that jack would add them. A signal plugged into a control goes through a CONTROL, so any output goes into any input. OUT with only its right side plugged
   * plays that on both sides, as it does with only its left. Any other graph comes back as it is.
   * @param {MicroGraph} graph @returns {MicroGraph}
   */
  function summed(graph) {
    if (!graph || !Array.isArray(graph.nodes) || !graph.nodes.some(n => n && (n.mod || n.type === 'RECEIVE'))) return graph;
    const by = new Map(graph.nodes.filter(Boolean).map(n => [n.id, n])), into = /** @type {Map<string, MicroWire[]>} */ (new Map()), rest = /** @type {MicroWire[]} */ ([]);
    const at = (/** @type {MicroWire} */ w) => { const T = NODES[(by.get(w.to) || { type: '' }).type]; return T ? typeof w.in === 'number' ? w.in : T.ins.findIndex((/** @type {any} */ q) => q[0] === w.in) : -1; };
    for (const w of graph.wires || []) { const i = at(w), t = by.get(w.to), kind = i >= 0 && t && NODES[t.type].ins[i] && NODES[t.type].ins[i][1]; if (kind !== 'a' && kind !== 'c') { rest.push(w); continue; } const k = w.to + ':' + i; into.set(k, (into.get(k) || []).concat(w)); }
    const out = graph.nodes.find(n => n && n.type === 'OUT'), lone = out && into.has(out.id + ':1') && !into.has(out.id + ':0');
    const raw = (/** @type {MicroWire} */ w) => { const a = by.get(w.from), T = a && NODES[a.type]; return !!T && ((typeof w.out === 'number' ? T.outs[w.out] : T.outs.find((/** @type {any} */ q) => q[0] === w.out)) || [])[1] === 'a'; }, steers = (/** @type {MicroWire} */ w) => NODES[(by.get(w.to) || { type: '' }).type].ins[at(w)][1] === 'c';
    if (!lone && ![...into.values()].some(l => l.length > 1 || steers(l[0]) && raw(l[0]))) return graph;
    /** @type {MicroNode[]} */ const more = [], wires = rest.slice();
    for (const [k, l] of into) {
      const t = /** @type {MicroNode} */ (by.get(l[0].to)), i = at(l[0]), type = NODES[t.type].ins[i][1] === 'c' ? 'C+' : 'ADD', to = lone && t === out ? 0 : i; if (type === 'C+') l.forEach((w, n) => { if (!raw(w)) return; const id = k + '~' + n; more.push(/** @type {any} */ ({ id, type: 'CONTROL', x: 0, y: 0, p: {} })); wires.push({ from: w.from, out: w.out, to: id, in: 0 }); l[n] = /** @type {any} */ ({ ...w, from: id, out: 0 }); });
      let last = l[0];
      l.slice(1).forEach((w, n) => { const id = k + '+' + n; more.push(/** @type {any} */ ({ id, type, x: 0, y: 0, p: {} })); wires.push({ from: last.from, out: last.out, to: id, in: 0 }, { from: w.from, out: w.out, to: id, in: 1 }); last = /** @type {any} */ ({ from: id, out: 0 }); });
      wires.push({ from: last.from, out: last.out, to: t.id, in: to });
    }
    return Object.assign({}, graph, { nodes: graph.nodes.concat(more), wires });
  }
  /**
   * A graph with its blocks opened (BLOCK nodes replaced by the nodes inside them, ids 'block/inner', its IN's cables
   * from what feeds the block, its OUT's to what the block feeds, each KNOB inside turned by what feeds K1..K4, or by the
   * block's setting); blocks within blocks too, BLOCK_DEPTH deep. A graph without blocks comes back as it is.
   * @param {MicroGraph} graph @returns {MicroGraph | string} the graph, or what is wrong
   */
  function flatten(graph, depth = 0) {
    if (!depth) graph = summed(graph);
    if (graph && Array.isArray(graph.nodes)) { const g = openFormulas(graph); if (typeof g === 'string') return g; graph = g; }
    if (!graph || !Array.isArray(graph.nodes) || !graph.nodes.some(n => n && n.type === 'BLOCK')) return graph;
    if (depth >= BLOCK_DEPTH) return S88L10n.t('ui-micro-blocks-block-depth-deep-at-most-reason', { BLOCK_DEPTH: String(BLOCK_DEPTH) });
    const port = (/** @type {[string, string][]} */ list, /** @type {string | number} */ x) => typeof x === 'number' ? (x >= 0 && x < list.length ? x : -1) : list.findIndex(p => p[0] === x);
    /** @type {MicroNode[]} */ const nodes = [];
    /** @type {MicroWire[]} */ let wires = (graph.wires || []).map(w => Object.assign({}, w));
    for (const n of graph.nodes) {
      if (!n || n.type !== 'BLOCK') { nodes.push(n); continue; }
      const blk = /** @type {{ name?: string, graph?: MicroGraph } | undefined} */ (/** @type {any} */ (n).block);
      const inner0 = blk && blk.graph; if (!inner0 || !Array.isArray(inner0.nodes)) return S88L10n.t('ui-micro-block-id-has-nothing-in-it-reason', { id: String(n.id) });
      const passes = typeof window !== 'undefined' && window.S88RackPasses;
      const prepared = /** @type {any} */ (passes ? passes.prepare(inner0) : inner0);
      if (prepared.error) return prepared.error;
      const inner = flatten(prepared, depth + 1);
      if (typeof inner === 'string') return inner;
      const id = (/** @type {string} */ x) => n.id + '/' + x;
      const ins = inner.nodes.filter(m => m.type === 'IN').map(m => m.id), outs = inner.nodes.filter(m => m.type === 'OUT').map(m => m.id);
      // what feeds the block: its L, R and K1..K4 by place
      /** @type {Record<number, MicroWire>} */ const feed = {};
      for (const w of wires) if (w.to === n.id) { const i = port(NODES.BLOCK.ins, w.in); if (i < 0) return S88L10n.t('ui-micro-a-cable-to-a-socket-that-reason'); feed[i] = w; }
      wires = wires.filter(w => w.to !== n.id);
      for (const m of inner.nodes) if (m.type !== 'IN' && m.type !== 'OUT') nodes.push(Object.assign({}, m, { id: id(m.id), p: Object.assign({}, m.p || {}) }));
      // the KNOBs inside: turned by K1..K4's cable, else by a NUMBER of the block's setting
      for (const m of inner.nodes) if (m.type === 'KNOB' && !(inner.wires || []).some(w => w.to === m.id)) {
        const k = Math.max(0, Math.round(+((m.p || {}).knob || 0)));
        if (k >= 4) continue; // Live rack slots pass through the block unchanged.
        const f = feed[2 + k];
        if (f) wires.push({ from: f.from, out: f.out, to: id(m.id), in: 0 });
        else { const v = (n.p || {})['K' + (k + 1)], num = id(m.id) + '#'; nodes.push({ id: num, type: 'NUMBER', x: 0, y: 0, p: { v: v != null ? +v : 0.5 } }); wires.push({ from: num, out: 0, to: id(m.id), in: 0 }); }
      }
      for (const w of inner.wires || []) {
        if (outs.includes(w.to)) continue;                                   // (into its OUT: below)
        if (ins.includes(w.from)) { const f = feed[port(NODES.IN.outs, w.out)]; if (f) wires.push({ from: f.from, out: f.out, to: id(w.to), in: w.in }); continue; }
        wires.push({ from: id(w.from), out: w.out, to: id(w.to), in: w.in });
      }
      // what the block feeds: from what feeds its OUT's L or R (its IN's, straight through: what feeds the block)
      const src = (/** @type {number} */ o) => { const w = (inner.wires || []).find(x => outs.includes(x.to) && port(NODES.OUT.ins, x.in) === o); if (!w) return null;
        if (ins.includes(w.from)) { const f = feed[port(NODES.IN.outs, w.out)]; return f ? { from: f.from, out: f.out } : null; } return { from: id(w.from), out: w.out }; };
      wires = wires.flatMap(w => { if (w.from !== n.id) return [w]; const s = src(port(NODES.BLOCK.outs, w.out)); return s ? [Object.assign({}, w, s)] : []; });
    }
    return flatten(Object.assign({}, graph, { nodes, wires }), depth + 1);
  }

  const P = (n, name) => { const d = NODES[n.type].params.find(p => p[0] === name); const v = n.p && n.p[name] != null ? +n.p[name] : d ? d[1] : 0; return d ? Math.min(d[3], Math.max(d[2], v)) : v; };
  // The panel reads exactly the same transfer curve as the compiler.
  function knobRange(n) {
    const lo=P(n,'lo'), hi=P(n,'hi');
    return {k:Math.round(P(n,'knob')),lo,hi,exp:P(n,'curve')>=0.5 && lo>0 && hi>0};
  }

  // design.dsp uses compact rows so a patch still looks like a patch in
  // Script. The catalog and Run both check it against the actual chip.
  /** @param {Record<string,any>} a @param {{list:string,index:number}} [trace] @returns {MicroGraph} */
  function patch(a,trace) {
    const {name,about,knobs,defaults,nodes,wires}=a;
    if (typeof name!=='string' || !name.trim() || name.length>24) throw Error(S88L10n.t('ui-micro-give-the-patch-a-name-of-error'));
    if (about!=null && (typeof about!=='string' || about.length>160)) throw Error(S88L10n.t('ui-micro-keep-the-patch-description-within-160-error'));
    if (!Array.isArray(knobs) || knobs.length<4 || knobs.length>NKNOB || knobs.some(k=>typeof k!=='string' || !k.trim() || k.length>10))
      throw Error(S88L10n.t('ui-micro-list-4-to-16-knob-labels-error'));
    if (defaults!=null && (!Array.isArray(defaults) || defaults.length!==knobs.length || defaults.some(k=>!Number.isInteger(k) || k<0 || k>100)))
      throw Error(S88L10n.t('ui-micro-give-each-knob-one-starting-value-error'));
    if (!Array.isArray(nodes) || !Array.isArray(wires)) throw Error(S88L10n.t('ui-micro-include-a-nodes-list-and-a-error'));
    const types=new Map();
    /** @type {MicroGraph} */
    const graph={knobs:knobs.slice(),nodes:[],wires:[]};
    if (defaults) graph.defaults=defaults.slice();
    for (const [i,row] of nodes.entries()) {
      if (trace) { trace.list='nodes'; trace.index=i; }
      if (!Array.isArray(row) || row.length<4 || row.length>5)
        throw Error(S88L10n.t('ui-micro-node-value-needs-id-type-x-error', { value: String((i+1)) }));
      const [id,type,x,y,settings={}]=row;
      if (typeof id!=='string' || !/^[A-Za-z0-9_.]{1,24}$/.test(id) || types.has(id))
        throw Error(S88L10n.t('ui-micro-node-value-needs-a-unique-id-error', { value: String((i+1)), id: String(id) }));
      if (typeof type!=='string' || !Object.hasOwn(NODES,type)) throw Error(S88L10n.t('ui-micro-unknown-dsp-node-type-on-id-error', { type: String(type), id: String(id) }));
      if (![x,y].every(v=>Number.isInteger(v) && v>=0)) throw Error(S88L10n.t('ui-micro-id-needs-whole-board-coordinates-at-error', { id: String(id) }));
      if (!settings || typeof settings!=='object' || Array.isArray(settings)) throw Error(S88L10n.t('ui-micro-use-a-map-of-settings-for-error', { id: String(id) }));
      const def=NODES[type], p={};
      for (const [key,value] of Object.entries(settings)) {
        const range=def.params.find(([k])=>k===key);
        if (!range) throw Error(S88L10n.t('ui-micro-id-has-no-key-setting-value-error', { id: String(id), key: String(key), value: String(def.params.length?'Choose '+def.params.map(r=>r[0]).join(', ')+'.':type+' has no settings.') }));
        let v=value;
        if (type==='NATIVE' && key==='fx' && typeof v==='string') {
          v=NATIVES.findIndex(([n])=>n===value);
          if (v<0) throw Error(S88L10n.t('ui-micro-unknown-native-insert-value-on-id-error', { value: String(value), id: String(id) }));
        }
        if (!Number.isFinite(v) || v<range[2] || v>range[3])
          throw Error(S88L10n.t('ui-micro-set-id-key-between-value-and-error', { id: String(id), key: String(key), value: String(range[2]), value2: String(range[3]) }));
        p[key]=v;
      }
      if (type==='KNOB' && p.knob!=null && (!Number.isInteger(p.knob) || p.knob>=knobs.length))
        throw Error(S88L10n.t('ui-micro-set-id-knob-to-a-label-error', { id: String(id), value: String((knobs.length-1)) }));
      types.set(id,def);
      graph.nodes.push({id,type,x,y,p});
    }
    const feeds=new Set();
    for (const [i,row] of wires.entries()) {
      if (trace) { trace.list='wires'; trace.index=i; }
      const label=S88L10n.t('ui-micro-wire-value-label', { value: String((i+1)) });
      if (!Array.isArray(row) || row.length!==4) throw Error(S88L10n.t('ui-micro-label-needs-from-output-to-input-error', { label: String(label) }));
      const [from,out,to,input]=row;
      for (const [id,socket,side] of [[from,out,'outs'],[to,input,'ins']]) {
        if (!types.has(id)) throw Error(S88L10n.t('ui-micro-label-names-an-unknown-node-id-error', { label: String(label), id: String(id) }));
        const names=types.get(id)[side].map(([key])=>key);
        if (!(Number.isInteger(socket) && socket>=0 && socket<names.length) && !names.includes(socket))
          throw Error(S88L10n.t('ui-micro-label-cannot-use-id-socket-value-error', { label: String(label), id: String(id), socket: String(socket), value: String(names.length?S88L10n.t('ui-micro-choose-value-label', { value: String(names.join(', ')) }):S88L10n.t('ui-micro-check-the-cable-direction-label')) }));
      }
      const port=typeof input==='number' ? input : types.get(to).ins.findIndex(([name])=>name===input);
      const key=to+':'+port;
      if (feeds.has(key)) throw Error(S88L10n.t('ui-micro-label-connects-a-second-cable-to-error', { label: String(label), to: String(to), input: String(input) }));
      feeds.add(key);
      graph.wires.push({from,out,to,in:input});
    }
    return graph;
  }

  /**
   * A graph compiled: { ok, prog, error, cost }. graph: { name, knobs, nodes: [{ id, type, x, y, p }], wires: [{ from, out,
   * to, in }] } (out and in: a port's name or its place). The program: { mc, name, knobs, lines, init, code }.
   */
  /** (docs/RACKS.md, Other outputs) a graph's AUX OUTs gathered: every one of a number added up, each a pair of SENDs past the eight
   * (KEEP: a voice's, which the engine takes to its groups), or added to OUT (an effect's, which has nowhere else to go) @param {any} graph @param {boolean} keep */
  const AUX_OUTS = 4, AUX_PORT = 8;
  const auxPairs = (/** @type {any} */ graph) => {
    const pairs = /** @type {{ n: number, L: any[], R: any[] }[]} */ ([]), side = (/** @type {any} */ n, /** @type {number} */ i) => (graph.wires || []).filter((/** @type {any} */ w) => w.to === n.id && (w.in === i || w.in === 'LR'[i])).map((/** @type {any} */ w) => ({ from: w.from, out: w.out, amt: Number((n.p && n.p.amt) ?? 1) }));
    for (const x of graph.nodes) if (x && x.type === 'AUX OUT') {
      const L = side(x, 0), R = side(x, 1), n = Math.max(1, Math.min(AUX_OUTS, Math.round((x.p && x.p.n) ?? 1))); if (!L.length && !R.length) continue;
      let q = pairs.find(z => z.n === n); if (!q) pairs.push(q = { n, L: [], R: [] }); q.L.push(...(L.length ? L : R)); q.R.push(...(R.length ? R : L));
    }
    return pairs.sort((a, b) => a.n - b.n);
  };
  /** has one of them two sides of its own @param {any} graph */
  const auxWide = graph => auxPairs(graph).some(q => JSON.stringify(q.L) !== JSON.stringify(q.R));
  const auxes = (/** @type {any} */ graph, /** @type {boolean} */ keep) => {
    if (!graph.nodes.some((/** @type {any} */ n) => n && n.type === 'AUX OUT')) return graph;
    const pairs = auxPairs(graph), wide = auxWide(graph), gone = new Set(graph.nodes.filter((/** @type {any} */ n) => n && n.type === 'AUX OUT').map((/** @type {any} */ n) => n.id));
    const g = { ...graph, nodes: graph.nodes.filter((/** @type {any} */ n) => !n || !gone.has(n.id)), wires: (graph.wires || []).filter((/** @type {any} */ w) => !gone.has(w.to)) }, out = g.nodes.find((/** @type {any} */ n) => n && n.type === 'OUT'); let k = 0;
    const at = (/** @type {any} */ w) => { if (w.amt === undefined) return w; const id = '_amt' + k++; g.nodes.push({ id, type: 'GAIN', x: 0, y: 0, p: { amt: w.amt } }); g.wires.push({ from: w.from, out: w.out, to: id, in: 0 }); return { from: id, out: 0 }; };
    const sum = (/** @type {any[]} */ list) => list.map(at).reduce((a, b) => { const id = '_aux' + k++; g.nodes.push({ id, type: 'ADD', x: 0, y: 0, p: {} }); g.wires.push({ ...a, to: id, in: 0 }, { ...b, to: id, in: 1 }); return { from: id, out: 0 }; });
    const mine = (/** @type {number} */ i) => g.wires.filter((/** @type {any} */ w) => out && w.to === out.id && (w.in === i || w.in === 'LR'[i])), was = [mine(0), mine(1)];
    if (wide && !was[1].length && was[0].length === 1) { const w = { ...was[0][0], in: 1 }; g.wires.push(w); was[1] = [w]; } // (a side of its own is added to the right: a main output in the middle is on both)
    if (keep) { pairs.forEach(q => { const L = sum(q.L), R = wide ? sum(q.R) : L; [L, R].forEach((s, i) => { const id = '_send' + k++; g.nodes.push({ id, type: 'SEND', x: 0, y: 0, p: {}, aux: AUX_PORT + 2 * (q.n - 1) + i }); g.wires.push({ ...s, to: id, in: 0 }); }); }); return g; }
    for (const i of wide || was[1].length ? [0, 1] : [0]) { // (a rack with a left alone stays one)
      const from = [...was[i].map((/** @type {any} */ w) => ({ from: w.from, out: w.out })), ...pairs.flatMap(q => (i ? q.R : q.L))]; if (!from.length || !out) continue;
      g.wires = g.wires.filter((/** @type {any} */ w) => !was[i].includes(w)); g.wires.push({ ...sum(from), to: out.id, in: i });
    }
    return g;
  };
  const LOOP_TOP = 4; // (1 is a cord's 5 V or so: a module's supply, near enough)
  /** @param {any} graph @param {string} [name] @param {boolean} [share] (a rack's knobs that are the same number in one register: when it runs out of them)
   * @param {boolean} [voice] (a voice's: its AUX OUTs are its own ways out, not added to OUT)
   * @param {{ node: string, port?: string | number, in?: number }[]} [looks] outputs, or what comes to an input, to be found in the program (a rack's lamps:
   *   src/stellate88/RackLook.h). They change nothing in it. Each comes back in places: the step after which it is
   *   there, that step's op, its register and whether that is a block's; or null, where nothing heard is made of it */
  function compile(graph, name, share = false, voice = false, looks = []) {
    const given = graph;
    const err = e => ({ ok: false, error: e, prog: null, cost: 0 });
    if (!graph || !Array.isArray(graph.nodes)) return err(S88L10n.t('ui-micro-no-graph-error'));
    if (looks.length) { // (each a SEND nothing hears, so whatever is done to the cables is done to its own)
      const known = new Set(graph.nodes.map(n => n && n.id)), seen = looks.map((l, i) => ({ l, id: LOOK + i })).filter(x => x.l.in == null && known.has(x.l.node));
      graph = Object.assign({}, graph, {
        nodes: graph.nodes.concat(seen.map(x => /** @type {any} */ ({ id: x.id, type: 'SEND', x: 0, y: 0, p: {} }))),
        wires: (graph.wires || []).concat(seen.map(x => ({ from: x.l.node, out: x.l.port, to: x.id, in: 0 }))),
      });
    }
    if (typeof window !== 'undefined' && window.S88RackPasses) graph = window.S88RackPasses.prepare(graph); // (a rack's matrix, cube, moves and models: os/core/rack-passes.js)
    if (graph.error) return err(graph.error);
    const flat = flatten(graph); if (typeof flat === 'string') return err(flat);
    graph = auxes(flat, voice);
    const nodes = new Map();
    for (const n of graph.nodes) {
      if (!n || !NODES[n.type]) return err(S88L10n.t('ui-micro-a-node-of-no-known-type-error', { value: String((n && n.type)) }));
      if (nodes.has(n.id)) return err(S88L10n.t('ui-micro-two-nodes-called-id-error', { id: String(n.id) }));
      nodes.set(n.id, n);
    }
    const port = (list, x) => typeof x === 'number' ? (x >= 0 && x < list.length ? x : -1) : list.findIndex(p => p[0] === x);
    const feeds = new Map(); // "id:in" -> { node, out }
    for (const w of graph.wires || []) {
      const a = nodes.get(w.from), b = nodes.get(w.to);
      if (!a || !b) return err(S88L10n.t('ui-micro-a-cable-to-nowhere-error'));
      const o = port(NODES[a.type].outs, w.out), i = port(NODES[b.type].ins, w.in);
      if (o < 0 || i < 0) return err(S88L10n.t('ui-micro-a-cable-to-a-socket-that-error'));
      if (NODES[a.type].outs[o][1] === 'a' && NODES[b.type].ins[i][1] === 'c') return err(S88L10n.t('ui-micro-type-s-value-takes-a-control-error', { type: String(b.type), value: String(NODES[b.type].ins[i][0].toUpperCase()) }));
      if ((NODES[a.type].outs[o][1] === 's') !== (NODES[b.type].ins[i][1] === 's')) return err(S88L10n.t('ui-micro-type-s-value-value2-yes-takes-error', { type: String(b.type), value: String(NODES[b.type].ins[i][0].toUpperCase()), value2: (NODES[b.type].ins[i][1] === 's') ? 'yes' : 'no' }));
      if ((NODES[a.type].outs[o][1] === 'v') !== (NODES[b.type].ins[i][1] === 'v')) return err(S88L10n.t('ui-micro-type-s-value-value2-yes-takes-error-2', { type: String(b.type), value: String(NODES[b.type].ins[i][0].toUpperCase()), value2: (NODES[b.type].ins[i][1] === 'v') ? 'yes' : 'no' })); // (spec 73)
      const key = b.id + ':' + i;
      if (feeds.has(key)) return err(S88L10n.t('ui-micro-two-cables-into-type-s-value-error', { type: String(b.type), value: String(NODES[b.type].ins[i][0].toUpperCase()) }));
      feeds.set(key, { node: a, out: o });
    }
    const looked = looks.map((l, i) => feeds.get(l.in != null ? l.node + ':' + l.in : LOOK + i + ':0'));
    looks.forEach((_, i) => { nodes.delete(LOOK + i); feeds.delete(LOOK + i + ':0'); });
    const outs = [...nodes.values()].filter(n => n.type === 'OUT');
    if (outs.length !== 1) return err(outs.length ? S88L10n.t('ui-micro-one-out-only-error') : S88L10n.t('ui-micro-no-out-error'));
    // what is heard: OUT and what feeds it, through delays too; the rest is left out of the program
    const live = new Set(), mark = n => { if (live.has(n.id)) return; live.add(n.id); NODES[n.type].ins.forEach((_, i) => { const f = feeds.get(n.id + ':' + i); if (f) mark(f.node); }); };
    mark(outs[0]); for (const n of nodes.values()) if (n.type === 'SEND') mark(n); // (what goes out to a model is heard)
    for (const [key] of [...feeds]) if (!live.has(key.slice(0, key.lastIndexOf(':')))) feeds.delete(key);
    for (const id of [...nodes.keys()]) if (!live.has(id)) nodes.delete(id);
    // the order: each node after what feeds it; a DELAY's output depends on nothing (it is read before it is written)
    // A rack's voice runs a sample at a time (LIVE), so a cable that closes a loop there is no trouble: what comes back is a
    // sample old, kept in a value of the voice's (the pair BK and KLAST), and held within +-LOOP_TOP as a real one's supply holds it
    const order = [], state = new Map(), rack = graph.nodes.some(n => n && n.mod), loops = /** @type {any[]} */ ([]);
    const visit = (n, path) => {
      const s = state.get(n.id);
      if (s === 2) return null;
      if (s === 1) return 'A LOOP WITHOUT A DELAY: ' + path.concat(n.type).join(' > ');
      state.set(n.id, 1);
      // (a DELAY or a TAPE: after what times it, not what it records: its write is last. A DELAY timed by a KNOB read the
      // knob's register before the knob was made, so it played at the value that register started at)
      for (let i = n.type === 'TAPE' || n.type === 'DELAY' ? 1 : n.type === 'Z1' ? NODES[n.type].ins.length : 0; i < NODES[n.type].ins.length; ++i) {
        let f = feeds.get(n.id + ':' + i);
        if (f && rack && state.get(f.node.id) === 1) { // (the cable that closes the loop; one node's output comes back once, however many read it)
          let z = loops.find(q => q.src.node === f.node && q.src.out === f.out);
          if (!z) { z = { id: '_loop' + loops.length, type: 'Z1', src: f, k: -1 }; loops.push(z); feeds.set(z.id + ':0', f); state.set(z.id, 2); order.unshift(z); }
          feeds.set(n.id + ':' + i, f = { node: z, out: 0 });
        }
        if (f) { const e = visit(f.node, path.concat(n.type)); if (e) return e; }
      }
      state.set(n.id, 2);
      order.push(n);
      return null;
    };
    for (const n of nodes.values()) { const e = visit(n, []); if (e) return err(e); }
    // a DELAY's input after everything it reads (its write is last)
    for (const n of nodes.values()) if (n.type === 'DELAY' || n.type === 'TAPE' || n.type === 'Z1') { const f = feeds.get(n.id + ':0'); if (f) { const e = visit(f.node, [n.type]); if (e) return err(e); } }
    // (spec 72) the SAMPLE region: a Z1 and every node on a path from a Z1's output to a Z1's input, together in the order
    // (what feeds them first, what they feed after: nothing outside is both)
    const inR = new Set(), z1s = [...nodes.values()].filter(n => n.type === 'Z1');
    if (z1s.length) {
      const fwd = new Map(); // id -> the nodes it feeds
      for (const [key, f] of feeds) { const to = key.slice(0, key.lastIndexOf(':')); if (!fwd.has(f.node.id)) fwd.set(f.node.id, []); fwd.get(f.node.id).push(to); }
      const down = new Set(), up = new Set();
      const goDown = id => { for (const t of fwd.get(id) || []) if (!down.has(t)) { down.add(t); if (nodes.get(t).type !== 'Z1') goDown(t); } };
      const goUp = id => { const n = nodes.get(id); NODES[n.type].ins.forEach((_, i) => { const f = feeds.get(id + ':' + i); if (f && !up.has(f.node.id)) { up.add(f.node.id); if (f.node.type !== 'Z1') goUp(f.node.id); } }); };
      for (const z of z1s) { goDown(z.id); goUp(z.id); inR.add(z.id); }
      for (const id of down) if (up.has(id)) inR.add(id);
      for (const id of inR) { const T = nodes.get(id).type; if (T === 'NATIVE' || T === 'KEY' || T === 'CLOCK' || T === 'SEND' || T === 'RECEIVE' || T === 'UP' || T === 'DOWN' || NODES[T].group === 'SPECTRAL' || NODES[T].group === 'BANK' || T === 'OUT' || T === 'IN') return err(S88L10n.t('ui-micro-t-on-a-one-sample-loop-error', { T: String(T) })); }
      const after = new Set(); // (downstream of the region, not in it)
      const mark2 = id => { for (const t of fwd.get(id) || []) if (!inR.has(t) && !after.has(t)) { after.add(t); mark2(t); } };
      for (const id of inR) mark2(id);
      const pre = order.filter(n => !inR.has(n.id) && !after.has(n.id)), reg = order.filter(n => inR.has(n.id)), post = order.filter(n => after.has(n.id));
      order.length = 0; order.push(...pre, ...reg, ...post);
    }

    // (spec 73) twice the rate: each UP, its DOWN and every node on a path between them, together in the order (BUP ..
    // BDOWN), a signal in only through the UP and out only through the DOWN; one UP to one DOWN, not nested, no lines
    const inUpR = new Map(); // id -> its UP's id
    const upNodes = [...nodes.values()].filter(n => n.type === 'UP');
    if (upNodes.length) {
      const fwd = new Map();
      for (const [key, f] of feeds) { const to = key.slice(0, key.lastIndexOf(':')); if (!fwd.has(f.node.id)) fwd.set(f.node.id, []); fwd.get(f.node.id).push(to); }
      const NOT2 = ['DELAY', 'TAPE', 'FEEDBACK', 'COMB', 'KEY', 'CLOCK', 'SEND', 'RECEIVE', 'NATIVE', 'UP', 'IN', 'OUT', 'CONV']; // (spec 74: a Z1 loop may sit inside, at the rate)
      for (const u of upNodes) {
        const down = new Set(), downs = new Set();
        const goDown = id => { for (const t of fwd.get(id) || []) if (!down.has(t)) { down.add(t); if (nodes.get(t).type === 'DOWN') downs.add(t); else goDown(t); } };
        goDown(u.id);
        if (downs.size !== 1) return err(downs.size ? S88L10n.t('ui-micro-one-down-for-each-up-error') : S88L10n.t('ui-micro-an-up-without-a-down-error'));
        const dn = [...downs][0], up = new Set([dn]);
        const goUp = id => { const n = nodes.get(id); NODES[n.type].ins.forEach((_, i) => { const f = feeds.get(id + ':' + i); if (f && f.node.id !== u.id && !up.has(f.node.id) && down.has(f.node.id)) { up.add(f.node.id); goUp(f.node.id); } }); };
        goUp(dn);
        const S = new Set([u.id, ...up]);
        for (const id of S) {
          if (inUpR.has(id)) return err(S88L10n.t('ui-micro-two-ups-on-one-path-error'));
          inUpR.set(id, u.id);
          const n = nodes.get(id), T = n.type;
          if (id !== u.id && id !== dn && (NOT2.includes(T) || NODES[T].group === 'SPECTRAL' || NODES[T].group === 'BANK')) return err(S88L10n.t('ui-micro-t-between-up-and-down-error', { T: String(T) }));
          if (id === u.id) continue;
          for (let i = 0; i < NODES[T].ins.length; ++i) { const f = feeds.get(id + ':' + i); if (f && NODES[f.node.type].outs[f.out][1] === 'a' && !S.has(f.node.id)) return err(S88L10n.t('ui-micro-a-signal-into-another-rate-not-error')); }
          if (id !== dn) for (const t of fwd.get(id) || []) if (!S.has(t)) { const ft = nodes.get(t); if (NODES[ft.type].ins.some((q, i) => { const f = feeds.get(t + ':' + i); return f && f.node.id === id && NODES[n.type].outs[f.out][1] === 'a'; })) return err(S88L10n.t('ui-micro-a-signal-out-of-another-rate-error')); }
        }
        // the order: what feeds the part first, the part (UP first, DOWN last), then the rest
        const after = new Set(), markA = id => { for (const t of fwd.get(id) || []) if (!S.has(t) && !after.has(t)) { after.add(t); markA(t); } };
        for (const id of S) markA(id);
        const part = order.filter(n => S.has(n.id)).sort((a, b) => (a.id === u.id ? -1 : b.id === u.id ? 1 : a.id === dn ? 1 : b.id === dn ? -1 : 0));
        const pre = order.filter(n => !S.has(n.id) && !after.has(n.id)), post = order.filter(n => after.has(n.id));
        order.length = 0; order.push(...pre, ...part, ...post);
      }
      // (each part still in one piece)
      for (const u of upNodes) { const at = order.map((n, i) => inUpR.get(n.id) === u.id ? i : -1).filter(i => i >= 0); if (at[at.length - 1] - at[0] + 1 !== at.length) return err(S88L10n.t('ui-micro-two-ups-tangled-error')); }
    }

    // ---- the machine's resources
    const code = [], init = new Array(NK).fill(0), lines = [], natives = [];
    const tables = /** @type {number[][]} */ ([]), tabKeys = /** @type {string[]} */ ([]); // (spec 73: TABLE's, one each wave and mode)
    const vFree = [3, 2, 1, 0]; // (spec 73: the vector registers V0..V3, taken and given back)
    const vTake = () => { if (!vFree.length) throw new Error(S88L10n.t('ui-micro-four-banks-at-once-at-most-error')); return /** @type {number} */ (vFree.pop()); };
    let inUp = false, upRate = 0;
    const frames = /** @type {number[]} */ ([]), irs = /** @type {[string, number][]} */ ([]); // (49.6)
    const fNew = (/** @type {number} */ size) => { if (frames.length >= 8) throw new Error(S88L10n.t('ui-micro-eight-spectra-at-most-error')); frames.push(size); return frames.length - 1; };
    let nextK = KIN, nextQ = 0;
    const KTOP = KP5 + NKNOB - 4; // (version 4: K128..K139 are the knobs P5..P16, stepped over)
    const kNew = (v = 0) => { if (nextK === KP5) nextK = KTOP; if (nextK >= NK) throw new Error(S88L10n.t('ui-micro-too-many-values-error')); init[nextK] = v; return nextK++; };
    // a run of values side by side (a rack block's memory and settings, from its K b), each at its start
    const kRun = (/** @type {number[]} */ vals) => { if (nextK < KP5 && nextK + vals.length > KP5) nextK = KTOP; const k0 = nextK === KP5 ? KTOP : nextK; if (k0 + vals.length > NK) throw new Error(S88L10n.t('ui-micro-too-many-values-error')); vals.forEach(v => kNew(v)); return k0; };
    const emit = (op, d = 0, a = 0, b = 0, imm, f) => { const c = [op, d, a, b]; if (imm != null || f) c.push(imm || 0); if (f) c.push(1); code.push(c); };
    // block registers: B0, B1 the input until their last use; the rest taken and given back
    const bFree = []; for (let r = NBUF - 1; r >= 2; --r) bFree.push(r);
    const uses = new Map(); // a block register's readers left
    const bTake = () => { if (!bFree.length) throw new Error(S88L10n.t('ui-micro-too-many-signals-at-once-error')); return bFree.pop(); };
    // two registers side by side (a NATIVE block's pair): the lowest free
    const bPair = () => {
      for (let r = 2; r + 1 < NBUF; ++r) if (bFree.includes(r) && bFree.includes(r + 1)) { bFree.splice(bFree.indexOf(r), 1); bFree.splice(bFree.indexOf(r + 1), 1); return r; }
      throw new Error(S88L10n.t('ui-micro-too-many-signals-at-once-error'));
    };
    // (spec 72) inside the SAMPLE region a register given back waits for its END: taken again there, a read of it before
    // the new write would be the region's own value a sample ago, not what came in
    let inRegion = false; const later = /** @type {number[]} */ ([]);
    const give = (/** @type {number} */ r) => { if (inRegion) later.push(r); else bFree.push(r); };
    const kConst = new Map();
    const constK = v => { if (!kConst.has(v)) { const k = kNew(); emit('KSET', k, 0, 0, v); kConst.set(v, k); } return kConst.get(v); };
    // a setting not wired: its number, one register for all that are the same. A knob on a rack's faceplate keeps one of
    // its own, so that turning it changes numbers only and the program can go on under a held note (Machine::retune)
    const paramK = (/** @type {any} */ n, /** @type {string} */ nm) => { if (share || !(n.mod && n.knobs && n.knobs[nm])) return constK(P(n, nm)); const k = kNew(); emit('KSET', k, 0, 0, P(n, nm)); return k; };
    // (spec 74) a biquad of its own designed (QLP, QHP) at the Hz in K hk and run from register a into d
    const biquad2 = (/** @type {string} */ kind, /** @type {number} */ hk, /** @type {number} */ q, /** @type {number} */ a, /** @type {number} */ d) => {
      if (nextQ >= NBQ * 2) throw new Error(S88L10n.t('ui-micro-32-filters-at-most-error'));
      const qi = nextQ >> 1, ch = nextQ & 1; nextQ++;
      emit(kind, qi, hk, 0, Math.min(40, Math.max(0.1, q))); emit('BQ', d, a, qi, ch);
    };
    // a hard curve: BCLEAN, free of false tones by itself; inside an UP, which is there for that, the plain one
    const hard = (/** @type {number} */ d, /** @type {number} */ a, /** @type {number} */ kind, level = 0) => {
      if (inUp && kind < 3) emit(['BTANH', 'BSAT', 'BCLIP'][kind], d, a, 0, kind === 2 ? level : 0);
      else emit('BCLEAN', d, a, kind === 2 ? kNew(level) : 0, kind);
    };
    const rateMul = () => !inUp ? 1 : upRate <= 2 ? 1 << (upRate + 1) : 1 / (1 << (upRate - 2)); // (inside an UP: its rate's)
    const val = new Map(); // "id:out" -> { a: B register } or { c: K register }, and the last step of the node it is from (after)
    try {
      const made = /** @type {any[]} */ ([]); // (those of the node before)
      // the readers of each output, so a block register is given back after its last
      const readers = new Map();
      for (const [key, f] of feeds) { const k = f.node.id + ':' + f.out; readers.set(k, (readers.get(k) || 0) + 1); }
      const release = (key, v) => {
        if (!v || (v.a == null && v.v == null)) return;
        const left = readers.get(key) - 1; readers.set(key, left);
        if (left === 0 && v.a != null && v.a >= 2) give(v.a);
        if (left === 0 && v.v != null) vFree.push(v.v); // (spec 73: a bank's register back)
      };
      let zero = -1;
      // (spec 72) the region's end: each Z1 takes what feeds it, the delays on the loop write, then END and the registers back
      const closeRegion = () => {
        for (const { n, z } of zs.splice(0)) { const x = input(n, 0, 'a'); emit('BMOV', z, x.a); done(x); later.push(z); }
        for (let i = delays.length - 1; i >= 0; --i) if (inR.has(delays[i].n.id)) { const { n, line } = delays.splice(i, 1)[0]; const x = input(n, 0, 'a'); emit('DWRITE', line, x.a); done(x); }
        emit('END'); inRegion = false; bFree.push(...later.splice(0));
      };
      // an input's value: what is wired to it, or its param as a constant; audio inputs may be held controls
      const input = (n, i, want) => {
        const [nm, kind] = NODES[n.type].ins[i];
        const f = feeds.get(n.id + ':' + i);
        if (!f) {
          if (kind === 'c') return { c: paramK(n, nm) };
          if (NODES[n.type].params.some(p => p[0] === nm)) { const b = bTake(); emit('BK', b, paramK(n, nm)); return { a: b, temp: true }; }
          if (kind === 'v') throw new Error(S88L10n.t('ui-micro-type-has-no-bands-in-error', { type: String(n.type) }));
          if (inUp) { const b = bTake(); emit('BSET', b, 0, 0, 0); return { a: b, temp: true }; } // (twice the rate: a silence of its own, all of its samples)
          if (zero < 0) { zero = bTake(); emit('BSET', zero, 0, 0, 0); readers.set('zero', Infinity); }
          return { a: zero, shared: true };
        }
        const key = f.node.id + ':' + f.out, v = val.get(key);
        if (want === 'a' && v.c != null) { const b = bTake(); emit('BK', b, v.c); return { a: b, temp: true, key }; }
        return Object.assign({ key }, v);
      };
      const done = (...ins) => { for (const v of ins) { if (!v) continue; if (v.temp) give(v.a); else if (v.key) release(v.key, v); } };
      const delays = [], zs = /** @type {{ n: any, z: number }[]} */ ([]);
      const lastR = order.reduce((at, n, i) => inR.has(n.id) ? i : at, -1);
      for (let oi = 0; oi < order.length; ++oi) {
        const n = order[oi];
        for (const v of made.splice(0)) v.after = code.length - 1;
        if (inR.has(n.id) && !inRegion) { emit('SAMPLE'); inRegion = true; }
        if (oi > lastR && inRegion) closeRegion();
        const T = n.type, out = (o, v) => { val.set(n.id + ':' + o, v); made.push(v); };
        if (T === 'Z1' && n.src) { n.k = kNew(); out(0, { c: n.k }); continue; } // (a rack's loop: written last, below)
        if (T === 'Z1') { const z = bTake(), b = bTake(); emit('BMOV', b, z); zs.push({ n, z }); out(0, { a: b }); continue; } // (z: read here before the END writes it, a sample old)
        if (T === 'IN') { out(0, { a: 0 }); out(1, { a: 1 }); continue; }
        // ---- (spec 73) the newer instructions' nodes
        if (T === 'UP' || T === 'DOWN') { // (BUP's twelve states, BDOWN's thirteen; spec 74: the DOWN at its UP's rate)
          const x = input(n, 0, 'a'), b = bTake(), r = T === 'UP' ? Math.round(P(n, 'rate')) : upRate;
          if (T === 'UP') upRate = r;
          emit(T === 'UP' ? 'BUP' : 'BDOWN', b, x.a, kRun(new Array(T === 'UP' ? 12 : 13).fill(0)), r || undefined); done(x);
          inUp = T === 'UP'; out(0, { a: b }); continue;
        }
        if (T === 'CLOCK') {
          const k0 = kRun([P(n, 'beats'), 0, 0, 0]), b = bTake();
          if (feeds.get(n.id + ':0')) { const bt = input(n, 0, 'c'); emit('KMOV', k0, bt.c); }
          emit('BCLOCK', b, 0, k0, P(n, 'hold') >= 0.5 ? 1 : 0); out(0, { a: b }); continue;
        }
        if (NODES[T].group === 'BANK') {
          const vin = (/** @type {number} */ i) => /** @type {{ v: number, lanes: number, key?: string }} */ (input(n, i, 'v'));
          if (T === 'BANK') {
            const x = input(n, 0, 'a'), lo = input(n, 1, 'c'), hi = input(n, 2, 'c'), lanes = Math.round(P(n, 'bands')), k0 = kRun([0, 0, P(n, 'q')]), v = vTake();
            emit('KMOV', k0, lo.c); emit('KMOV', k0 + 1, hi.c);
            emit('VBANK', v, x.a, k0, lanes + (P(n, 'steep') >= 0.5 ? 64 : 0)); done(x); out(0, { v, lanes }); continue;
          }
          const a = vin(0);
          if (T === 'ENVS') { // (a FALL cabled: its coefficient worked out each chunk, 1 - 2^(-log2 e / (ms x 48)))
            const co = (/** @type {number} */ ms) => 1 - Math.exp(-1 / (ms * 0.001 * 48000)), k0 = kRun([co(P(n, 'rise')), co(P(n, 'fall'))]), v = vTake();
            if (feeds.get(n.id + ':1')) { const f = input(n, 1, 'c'), t = k0 + 1; emit('KMULI', t, f.c, 0, 48); emit('KMAX', t, t, constK(1)); emit('KDIV', t, constK(-Math.LOG2E), t); emit('KFN', t, t, 0, 1); emit('KMULI', t, t, 0, -1); emit('KADDI', t, t, 0, 1); }
            emit('VENV', v, a.v, k0); done(a); out(0, { v, lanes: a.lanes }); continue;
          }
          if (T === 'TIMES') { const b = vin(1); if (b.lanes !== a.lanes) throw new Error(S88L10n.t('ui-micro-banks-of-different-bands-error')); const v = vTake(); emit('VMUL', v, a.v, b.v); done(a, b); out(0, { v, lanes: a.lanes }); continue; }
          if (T === 'TURN') { const by = input(n, 1, 'c'), v = vTake(); emit('VROT', v, a.v, by.c); done(a); out(0, { v, lanes: a.lanes }); continue; }
          if (T === 'SUM') { const b = bTake(); emit('VMIX', b, a.v, 0, 0); done(a); out(0, { a: b }); continue; }
          if (T === 'BAND') { const b = bTake(); emit('VLANE', b, a.v, 0, Math.min(a.lanes - 1, Math.round(P(n, 'band')))); done(a); out(0, { a: b }); continue; }
          if (T === 'SPREAD') { // (each band's pan, the odd ones the other way)
            const w = input(n, 1, 'c'), k0 = kRun(new Array(a.lanes).fill(0)), d = bPair();
            for (let i = 0; i < a.lanes; ++i) emit('KMULI', k0 + i, w.c, 0, i & 1 ? 1 : -1);
            emit('VMIX', d, a.v, k0, 1); done(a); out(0, { a: d }); out(1, { a: d + 1 }); continue;
          }
        }
        if (T === 'OUT') continue;
        if (T === 'SEND') { const x = input(n, 0, 'a'); emit('BSEND', 0, x.a, 0, n.aux ?? Math.round(P(n, 'port'))); done(x); continue; }
        if (T === 'RECEIVE') { const b = bTake(); emit('BRECV', b, 0, 0, Math.round(P(n, 'port'))); out(0, { a: b }); continue; }
        if (T === 'KNOB') { // (X cabled: X turns it, not the insert's knob)
          const fx = feeds.get(n.id + ':0'), xin = fx ? input(n, 0, 'c') : null;
          const {k:kk,lo,hi,exp}=knobRange(n), k = kNew(), knob = xin ? /** @type {number} */ (xin.c) : kk < 4 ? kk : KP5 + kk - 4; // (P5..P16: K128 on)
          if (exp) { emit('KPOW', k, constK(hi / lo), knob); emit('KMULI', k, k, 0, lo); }
          else { emit('KMULI', k, knob, 0, hi - lo); emit('KADDI', k, k, 0, lo); }
          out(0, { c: k }); continue;
        }
        if (T === 'NUMBER') { out(0, { c: paramK(n, 'v') }); continue; }
        if (T === 'GATE' || T === 'VELOCITY') { const k = kNew(); emit('KNOTE', k, 0, 0, T === 'GATE' ? 0 : 1); out(0, { c: k }); continue; }
        if (T === 'HERTZ') { // (its Hz times the samples a cycle over 48000: K4 is the rate, a voice's samples a cycle)
          const k = kNew();
          if (feeds.get(n.id + ':0')) { const hz = input(n, 0, 'c'); emit('KMUL', k, hz.c, 4); emit('KMULI', k, k, 0, 1 / 48000); }
          else emit('KMULI', k, 4, 0, P(n, 'hz') / 48000);
          out(0, { c: k }); continue;
        }
        if (T === 'BEATS') { const k = kNew(); emit('KDIV', k, constK(60 * P(n, 'beats')), 5); out(0, { c: k }); continue; }
        if (T === 'C+' || T === 'Cx' || T === 'C/') {
          const a = input(n, 0, 'c'), b = input(n, 1, 'c'), k = kNew();
          emit(T === 'C+' ? 'KADD' : T === 'Cx' ? 'KMUL' : 'KDIV', k, a.c, b.c); out(0, { c: k }); continue;
        }
        if (T === 'CONTROL') { const x = input(n, 0, 'a'), k = kNew(); emit('KLAST', k, x.a); done(x); out(0, { c: k }); continue; }
        if (T === 'KEY') { // (49.4: BSIDE) the second input, and whether there is one (its last sample, a chunk's)
          if (readers.get(n.id + ':0') > 0) { const b = bTake(); emit('BSIDE', b, 0, 0, 0); out(0, { a: b }); }
          if (readers.get(n.id + ':1') > 0) { const b = bTake(), k = kNew(); emit('BSIDE', b, 0, 0, 1); emit('KLAST', k, b); bFree.push(b); out(1, { c: k }); }
          continue;
        }
        if (T === 'NOISE') { const s = kNew(0x9E3779B9 >>> 0 ^ (nextK * 7919)), b = bTake(); emit('BNOISE', b, s); out(0, { a: b }); continue; }
        if (T === 'LFO') {
          const hz = input(n, 0, 'c'), dep = input(n, 1, 'c'), inc = kNew(), ph = kNew(), b = bTake();
          emit('KMUL', inc, hz.c, 6); emit('BPHASE', b, ph, inc); emit('BSIN', b, b);
          if (!(feeds.get(n.id + ':1') == null && P(n, 'depth') === 1)) emit('BMULK', b, b, dep.c);
          out(0, { a: b }); continue;
        }
        // ---- (spec 74) the crossover and the sound field: an output only where it is cabled
        if (T === 'XOVER') { // (Linkwitz-Riley: a Butterworth twice; 12 dB: the high turned over, so the two add flat)
          const x = input(n, 0, 'a'), hz = input(n, 1, 'c'), sl = Math.round(P(n, 'slope')), qs = sl === 0 ? [0.5] : sl === 1 ? [SQ1_2, SQ1_2] : [BW4[0], BW4[1], BW4[0], BW4[1]];
          for (const o of [0, 1]) {
            if (!(readers.get(n.id + ':' + o) > 0)) continue;
            const b = bTake();
            qs.forEach((q, i) => biquad2(o ? 'QHP' : 'QLP', hz.c, q, i ? b : x.a, b));
            if (o && sl === 0) emit('BMULI', b, b, 0, -1);
            out(o, { a: b });
          }
          done(x); continue;
        }
        if (T === 'ENCODE') { // W = x / sqrt 2, X = x cos az cos el, Y = x sin az cos el, Z = x sin el
          const x = input(n, 0, 'a'), az = input(n, 1, 'c'), el = input(n, 2, 'c'), ca = kNew(), sa = kNew(), ce = kNew(), se = kNew();
          emit('KMULI', ca, az.c, 0, 1 / 360); emit('KFN', sa, ca, 0, 4); emit('KFN', ca, ca, 0, 5);
          emit('KMULI', ce, el.c, 0, 1 / 360); emit('KFN', se, ce, 0, 4); emit('KFN', ce, ce, 0, 5);
          emit('KMUL', ca, ca, ce); emit('KMUL', sa, sa, ce);
          [null, ca, sa, se].forEach((g, o) => {
            if (!(readers.get(n.id + ':' + o) > 0)) return;
            const b = bTake();
            if (g == null) emit('BMULI', b, x.a, 0, SQ1_2); else emit('BMULK', b, x.a, g);
            out(o, { a: b });
          });
          done(x); continue;
        }
        if (T === 'ROTATE') { // yaw about Z (X, Y turned), then tilt about Y (X, Z turned)
          const v = [0, 1, 2, 3].map(i => input(n, i, 'a')), yw = input(n, 4, 'c'), tl = input(n, 5, 'c'), cy = kNew(), sy = kNew(), ct = kNew(), st = kNew();
          emit('KMULI', cy, yw.c, 0, 1 / 360); emit('KFN', sy, cy, 0, 4); emit('KFN', cy, cy, 0, 5);
          emit('KMULI', ct, tl.c, 0, 1 / 360); emit('KFN', st, ct, 0, 4); emit('KFN', ct, ct, 0, 5);
          const w = bTake(), x1 = bTake(), y = bTake(), x = bTake(), z = bTake(), t = bTake();
          emit('BMOV', w, v[0].a);
          emit('BMULK', x1, v[1].a, cy); emit('BMULK', t, v[2].a, sy); emit('BSUB', x1, x1, t); // (x1 = X cos - Y sin)
          emit('BMULK', y, v[1].a, sy); emit('BMULK', t, v[2].a, cy); emit('BADD', y, y, t);  // (Y' = X sin + Y cos)
          emit('BMULK', x, x1, ct); emit('BMULK', t, v[3].a, st); emit('BSUB', x, x, t);      // (X' = x1 cos - Z sin)
          emit('BMULK', z, x1, st); emit('BMULK', t, v[3].a, ct); emit('BADD', z, z, t);      // (Z' = x1 sin + Z cos)
          done(...v); give(x1); give(t);
          [w, x, y, z].forEach((b, o) => { if (readers.get(n.id + ':' + o) > 0) out(o, { a: b }); else give(b); });
          continue;
        }
        if (T === 'DECODE') { // a microphone at angle a: (1 - shape) sqrt 2 W + shape (X cos a + Y sin a)
          const v = [0, 1, 2, 3].map(i => input(n, i, 'a')), wd = P(n, 'width') / 180 * Math.PI, sh = P(n, 'shape');
          for (const o of [0, 1]) {
            if (!(readers.get(n.id + ':' + o) > 0)) continue;
            const b = bTake(), t = bTake(), an = o ? -wd : wd;
            emit('BMULI', b, v[0].a, 0, (1 - sh) * Math.SQRT2); emit('BMULI', t, v[1].a, 0, sh * Math.cos(an)); emit('BADD', b, b, t);
            emit('BMULI', t, v[2].a, 0, sh * Math.sin(an)); emit('BADD', b, b, t); give(t);
            out(o, { a: b });
          }
          done(...v); continue;
        }
        if (T === 'VCO') { // an instruction for each output that is cabled, in step (the same inputs, the same phase)
          const wired = (/** @type {number} */ i) => !!feeds.get(n.id + ':' + i);
          const hz = wired(0) ? input(n, 0, 'c') : null, pit = input(n, 1, 'a'), fm = input(n, 2, 'a'), sy = input(n, 3, 'a');
          const used = [0, 1, 2].filter(o => readers.get(n.id + ':' + o) > 0), pw = used.includes(1) ? input(n, 4, 'a') : null;
          for (const o of used) {
            const k0 = kRun([0, 0, 0, hz ? 0 : P(n, 'hz'), P(n, 'fmamt')]), b = bTake();
            if (hz) emit('KMOV', k0 + 3, hz.c);
            emit('BVCO', b, pit.a, k0, o + (P(n, 'steady') >= 0.5 ? 4 : 0) + 16 * fm.a + 256 * sy.a + 4096 * (o === 1 && pw ? pw.a : 0));
            out(o, { a: b });
          }
          done(pit, fm, sy, pw); continue;
        }
        if (T === 'STEPS') { // (its stage, and its own row at that stage)
          const hz = input(n, 0, 'c'), pu = input(n, 1, 'a'), rs = input(n, 2, 'a'), count = Math.round(P(n, 'stages')), on = STAGES.slice(0, count);
          const play = on.reduce((/** @type {number} */ m, k) => m + (P(n, 'play' + k) >= 0.5 && (+k <= Math.round(P(n, 'count')) || feeds.get(n.id + ':3')) ? 1 << (k - 1) : 0), 0);
          // (a pulse high as the note starts is not a step: the last one read as high)
          // (its row takes no values where nothing reads it: they are left to others, within the span the machine checks)
          const all = P(n, 'timing') !== 0 || readers.get(n.id + ':1') > 0 || nextK + 8 + count > NK || (nextK < KP5 && nextK + 8 + count > KP5);
          const k0 = kRun([0, 0, 1, 1, -1, 1, play, P(n, 'timing'), ...(all ? on.map(k => P(n, 'v' + k)) : [])]), pace = kNew(), r = bTake(), b = bTake();
          if (feeds.get(n.id + ':3')) { const c = input(n, 3, 'c'), q = kNew(); emit('KMAX', q, c.c, constK(1)); emit('KMIN', q, q, constK(count)); emit('KADDI', q, q, 0, 0.5); emit('KFLOOR', q, q); emit('KPOW', q, constK(2), q); emit('KADDI', k0 + 6, q, 0, -1); } // (the first COUNT stages, as bits)
          emit('KMUL', pace, hz.c, 6); emit('BK', r, pace);
          emit('BSTEP', b, r, k0, pu.a + 16 * rs.a + 256 * (count - 1) + (P(n, 'once') >= 0.5 ? 4096 : 0));
          give(r); done(pu, rs);
          if (readers.get(n.id + ':1') > 0) { const v = bTake(), k = kNew(); emit('BPICK', v, b, k0 + 8, count - 1); emit('KLAST', k, v); give(v); out(1, { c: k }); }
          if (readers.get(n.id + ':0') > 0) out(0, { a: b }); else give(b);
          continue;
        }
        if (T === 'ROW') { // (V and GLIDE off the one row)
          const x = input(n, 0, 'a'), count = Math.round(P(n, 'stages')), k0 = kRun(STAGES.slice(0, count).map(k => P(n, 'v' + k)));
          for (const o of [0, 1]) if (readers.get(n.id + ':' + o) > 0) { const v = bTake(), k = kNew(); emit('BPICK', v, x.a, k0, count - 1 + 16 * o); emit('KLAST', k, v); give(v); out(o, { c: k }); }
          done(x); continue;
        }
        if (T === 'GATES') { // (sixteen switches in one value)
          const x = input(n, 0, 'a'), k0 = kRun([STAGES.reduce((m, k) => m + (P(n, 'v' + k) >= 0.5 ? 1 << (k - 1) : 0), 0)]), b = bTake(); emit('BPICK', b, x.a, k0, 49); done(x); out(0, { a: b }); continue;
        }
        if (T === 'STAGE') { const x = input(n, 0, 'a'), s = Math.round(P(n, 'stage')), b = bTake(); emit('BPICK', b, x.a, 8, s > 0 ? 31 + s : 48); done(x); out(0, { a: b }); continue; }
        if (T === 'DRIFT') {
          // (MODE 1, an old oscillator: it starts at its first aim, an offset of its own each note, and wanders at a
          // fixed slow pace, a new aim every two seconds, never reaching one before the next: RATE is not read. It keeps
          // four values, not six, the two after them left to others but within the span the machine checks)
          const dep = P(n, 'depth'), kd = dep === 1 ? -1 : constK(dep), per = 48000 / P(n, 'rate'), old = P(n, 'mode') >= 0.5;
          const seed = (0x9E3779B9 ^ (nextK * 7919)) >>> 0, pad = !old || (nextK < KP5 && nextK + 6 > KP5) || nextK + 6 > NK;
          const k0 = kRun(old && !pad ? [seed, -2, 0, 0] : [seed, old ? -2 : -1, 0, 0, per, Math.min(1, 3 / per)]), b = bTake();
          emit('BDRIFT', b, 0, k0); if (kd >= 0) emit('BMULK', b, b, kd);
          out(0, { a: b }); continue;
        }
        if (T === 'DELAY') {
          const secs = P(n, 'max'), line = lines.length;
          if (line >= NLINE) throw new Error(S88L10n.t('ui-micro-eight-delays-at-most-error'));
          lines.push(secs);
          const t = input(n, 1, 'c'), s = kNew(), b = bTake(), d = bTake();
          emit('KMUL', s, t.c, 4); emit('BK', d, s); emit('DTAP', b, d, line); give(d);
          out(0, { a: b }); delays.push({ n, line });
          continue;
        }
        if (T === 'NATIVE') {
          if (natives.length >= NNAT) throw new Error(S88L10n.t('ui-micro-four-machine-blocks-at-most-error'));
          const fx = NATIVES[Math.round(P(n, 'fx'))][0], mode = Math.round(P(n, 'mode'));
          natives.push(fx + (mode ? ':' + mode : ''));
          const l = input(n, 0, 'a'), r = input(n, 1, 'a'), ps = [2, 3, 4, 5].map(i => input(n, i, 'c'));
          const k0 = nextK; ps.forEach(q => { const k = kNew(); emit('KMOV', k, q.c); });
          let a = l.a, pair = -1;
          if (r.a !== l.a + 1) { pair = bPair(); emit('BMOV', pair, l.a); emit('BMOV', pair + 1, r.a); a = pair; }
          done(l, r);
          const d = bPair();
          emit('NATIVE', d, a, k0, natives.length - 1);
          if (pair >= 0) bFree.push(pair, pair + 1);
          out(0, { a: d }); out(1, { a: d + 1 }); continue;
        }
        if (NODES[T].group === 'SPECTRAL' && T !== 'CONV') { // (49.6) a spectrum's value: { f: its frame register, size }
          const spec = (/** @type {number} */ i, size = 0) => {
            const f = feeds.get(n.id + ':' + i);
            if (!f && size) { const b = bTake(), k = fNew(size); emit('BSIDE', b, 0, 0, 0); emit('FFT', k, b); bFree.push(b); return { f: k, size }; } // (MORPH's B, VOCODE's MOD: the KEY)
            if (!f) throw new Error(S88L10n.t('ui-micro-t-has-no-spectrum-in-error', { T: String(T) }));
            return /** @type {{ f: number, size: number }} */ (val.get(f.node.id + ':' + f.out));
          };
          if (T === 'FFT') {
            const x = input(n, 0, 'a'), size = Math.min(2048, Math.max(256, Math.pow(2, Math.round(Math.log2(P(n, 'size')))))), f = fNew(size);
            emit('FFT', f, x.a); done(x); out(0, { f, size }); continue;
          }
          if (T === 'IFFT') { const sp = spec(0), b = bTake(); emit('IFFT', b, sp.f); out(0, { a: b }); continue; }
          const sp = spec(0), f = fNew(sp.size);
          if (T === 'MORPH' || T === 'VOCODE') {
            const o = spec(1, sp.size);
            if (o.size !== sp.size) throw new Error(S88L10n.t('ui-micro-spectra-of-two-sizes-error'));
            if (T === 'MORPH') { const m = input(n, 2, 'c'), ph = input(n, 3, 'c'), k0 = kRun([0, 0]); emit('KMOV', k0, m.c); emit('KMOV', k0 + 1, ph.c); emit('FMORPH', f, sp.f, k0, o.f); }
            else { const w = input(n, 2, 'c'); emit('FVOCODE', f, sp.f, w.c, o.f); }
          } else if (T === 'BINS') { const ks = [1, 2, 3, 4].map(i => input(n, i, 'c')), k0 = kRun([0, 0, 0, 0]); ks.forEach((q, i) => emit('KMOV', k0 + i, q.c)); emit('FBAND', f, sp.f, k0); }
          else if (T === 'CURVE') { const c = input(n, 1, 'a'); emit('FCURVE', f, sp.f, c.a); done(c); }
          else if (T === 'ROBOT') emit('FROBOT', f, sp.f, 0, P(n, 'whisper') >= 0.5 ? 1 : 0);
          else if ((T === 'SHIFT' || T === 'BLUR') && (feeds.get(n.id + ':2') || P(n, T === 'SHIFT' ? 'hz' : 'ms') !== 0)) { // (spec 74: in Hz, in ms)
            const k = input(n, 1, 'c'), u = input(n, 2, 'c'), t = kNew();
            if (T === 'SHIFT') { emit('KMULI', t, u.c, 0, sp.size); emit('KMUL', t, t, 6); emit('KADD', t, t, k.c); } // (bins + hz x size / SR)
            else { // the amount a hop that falls to 1/e over MS: 2^(-hop log2 e / (ms SR / 1000)), the larger of it and AMT
              emit('KMULI', t, u.c, 0, 0.001); emit('KMUL', t, t, 4); emit('KMAX', t, t, constK(1e-9)); emit('KDIV', t, constK(-sp.size / 4 * Math.LOG2E), t);
              emit('KFN', t, t, 0, 1); emit('KMAX', t, t, k.c); emit('KMIN', t, t, constK(0.999));
            }
            emit(T === 'SHIFT' ? 'FSHIFT' : 'FBLUR', f, sp.f, t);
          }
          else { const k = input(n, 1, 'c'); emit(T === 'FREEZE' ? 'FFREEZE' : T === 'BLUR' ? 'FBLUR' : T === 'SHIFT' ? 'FSHIFT' : 'FKEEP', f, sp.f, k.c); }
          out(0, { f, size: sp.size }); continue;
        }
        if (T === 'CONV') { // an impulse: a sample's (n.ir, its name) or the factory's (IR)
          if (irs.length >= 2) throw new Error(S88L10n.t('ui-micro-two-impulses-at-most-error'));
          const fac = ['@HOLLOW ROOM', '@SHEET', '@COIL', '@BOX 1X12', '@BOX 4X12'];
          irs.push([n.ir ? String(n.ir).slice(0, 40) : fac[Math.round(P(n, 'ir'))], P(n, 'ms') / 1000]);
          const x = input(n, 0, 'a'), b = bTake(); emit('CONV', b, x.a, 0, irs.length - 1); done(x); out(0, { a: b }); continue;
        }
        if (T === 'RAMP') { const hz = input(n, 0, 'c'), inc = kNew(), ph = kNew(P(n, 'phase')), b = bTake(); emit('KMUL', inc, hz.c, 6); emit('BPHASE', b, ph, inc); out(0, { a: b }); continue; }
        if (T === 'TAPE') { // one line; a head that is cabled to something: its time (seconds, a signal) in samples, then its tap
          const line = lines.length;
          if (line >= NLINE) throw new Error(S88L10n.t('ui-micro-eight-delays-at-most-error'));
          lines.push(P(n, 'max'));
          for (let h = 0; h < 4; ++h) {
            if (!readers.get(n.id + ':' + h)) continue;
            const t = input(n, 1 + h, 'a'), b = bTake();
            emit('BMULK', b, t.a, 4); emit('DTAP', b, b, line); done(t);
            out(h, { a: b });
          }
          delays.push({ n, line });
          continue;
        }
        if (T === 'PAIR') { // (which of the two has a cable is known here: the other takes after it)
          const has = [0, 1].map(i => feeds.has(n.id + ':' + i)), from = [has[0] || !has[1] ? 0 : 1, has[1] || !has[0] ? 1 : 0];
          const x = from[0] === from[1] ? [input(n, from[0], 'a')] : [input(n, 0, 'a'), input(n, 1, 'a')], k = [0, 1].map(o => input(n, 2 + from[o], 'c')), b = [bTake(), bTake()];
          for (const o of [0, 1]) emit('BMULK', b[o], (x[o] || x[0]).a, k[o].c);
          done(...x, ...k); for (const o of [0, 1]) if (readers.get(n.id + ':' + o)) out(o, { a: b[o] }); else give(b[o]);
          continue;
        }
        if (T === 'PAN') { // the angle, a quarter of a cycle from left to right: its sine the right, its cosine the left
          const x = input(n, 0, 'a'), p = input(n, 1, 'c'), r = bTake(), l = bTake();
          if (!feeds.has(n.id + ':2')) { // (a knob alone: two levels, worked out once a control step)
            const a = kNew(), b = kNew(); emit('KMIN', a, p.c, constK(1)); emit('KMAX', a, a, constK(-1));
            emit('KMULI', a, a, 0, 0.125); emit('KADDI', a, a, 0, 0.125); emit('KMULI', b, a, 0, -1); emit('KADDI', b, b, 0, 0.25);
            emit('KSIN', a, a); emit('KSIN', b, b); emit('BMULK', l, x.a, b); emit('BMULK', r, x.a, a);
            done(x, p); for (const [o, q] of [[0, l], [1, r]]) if (readers.get(n.id + ':' + o)) out(o, { a: q }); else give(q);
            continue;
          }
          { const c = input(n, 2, 'a'); emit('BADDK', r, c.a, p.c); done(c); }
          emit('BCLIP', r, r, 0, 1); emit('BMULI', r, r, 0, 0.125); emit('BADDI', r, r, 0, 0.125);
          emit('BMULI', l, r, 0, -1); emit('BADDI', l, l, 0, 0.25);
          emit('BSIN', l, l); emit('BSIN', r, r); emit('BMUL', l, l, x.a); emit('BMUL', r, r, x.a);
          done(x, p); for (const [o, b] of [[0, l], [1, r]]) if (readers.get(n.id + ':' + o)) out(o, { a: b }); else give(b);
          continue;
        }
        // the rest take a signal in and give one out (into a register of its own; its inputs given back after)
        const x = input(n, 0, 'a'), b = bTake(), more = [];
        if (T === 'GAIN') { const g = input(n, 1, 'c'); emit('BMULK', b, x.a, g.c); }
        else if (T === 'ADD' || T === 'MULT') { const y = input(n, 1, 'a'); more.push(y); emit(T === 'ADD' ? 'BADD' : 'BMUL', b, x.a, y.a); }
        else if (T === 'MIX') { // a + (b - a) x
          const y = input(n, 1, 'a'), m = input(n, 2, 'c'); more.push(y);
          emit('BSUB', b, y.a, x.a); emit('BMULK', b, b, m.c); emit('BADD', b, x.a, b);
        } else if (T === 'LOWPASS' || T === 'HIGHPASS' || T === 'ALLPASS' || T === 'BANDPASS') {
          if (nextQ >= NBQ * 2) throw new Error(S88L10n.t('ui-micro-32-filters-at-most-error'));
          const q = nextQ >> 1, ch = nextQ & 1; nextQ++;
          const hz = input(n, 1, 'c');
          emit(T === 'LOWPASS' ? 'QLP' : T === 'HIGHPASS' ? 'QHP' : T === 'BANDPASS' ? 'QBP' : 'QAP', q, hz.c, 0, P(n, 'q'));
          emit('BQ', b, x.a, q, ch);
        } else if (T === 'BUTTER' || T === 'ELLIPTIC') { // (spec 74) the sections, then the one-pole of an odd order
          const hz = input(n, 1, 'c'), N = Math.round(P(n, 'order')), hi = P(n, 'high') >= 0.5;
          const d = T === 'BUTTER' ? butterOf(N) : ellipticOf(N, P(n, 'ripple'), P(n, 'stop'));
          if (d.secs.some(q => q.Q > 40)) throw new Error(S88L10n.t('ui-micro-too-sharp-less-order-ripple-or-error'));
          let src = x.a;
          for (const sc of d.secs) { // (each at HZ x its w0, or HZ / w0 for a high-pass)
            const hk = kNew(); emit('KMULI', hk, hz.c, 0, hi ? 1 / sc.w0 : sc.w0);
            if (!sc.wz) { biquad2(hi ? 'QHP' : 'QLP', hk, sc.Q, src, b); src = b; continue; }
            const t = bTake(), r2 = (sc.w0 * sc.w0) / (sc.wz * sc.wz); // (a notch's pair: a HP and a LP of the same poles, a hp + b lp)
            biquad2('QHP', hk, sc.Q, src, t); biquad2('QLP', hk, sc.Q, src, b);
            emit('BMULI', hi ? b : t, hi ? b : t, 0, r2); emit('BADD', b, b, t); give(t); src = b;
          }
          if (d.real) { // a one-pole at HZ x real (or / real), trapezoidal, a sample at a time (in a region of its own, or the
            // loop's it sits in): v = (x - s) G, y = v + s, s = y + v, G = g / (1 + g), g = tan(pi f / SR); its state kept
            const G = kNew(); emit('KMULI', G, hz.c, 0, (hi ? 1 / d.real : d.real) / rateMul()); emit('KMUL', G, G, 6); emit('KMIN', G, G, constK(0.49));
            emit('KFN', G, G, 0, 7); const g1 = kNew(); emit('KADDI', g1, G, 0, 1); emit('KDIV', G, G, g1);
            const st = bTake(), v = bTake(), own = !inRegion; // (st never given back: the region keeps it from sample to sample)
            let xin = -1; // (a register the region writes is not copied in: what the sections gave, moved to one it only reads)
            if (src === b) { xin = bTake(); emit('BMOV', xin, b); src = xin; }
            if (own) emit('SAMPLE');
            emit('BSUB', v, src, st); emit('BMULK', v, v, G);
            if (hi) { emit('BADD', st, v, st); emit('BSUB', b, src, st); emit('BADD', st, st, v); } // (y = v + s; s = y + v; out x - y)
            else { emit('BADD', b, v, st); emit('BADD', st, b, v); }
            if (own) emit('END');
            give(v); if (xin >= 0) give(xin); src = b;
          }
          if (src !== b) emit('BMOV', b, src);
          if (d.gain !== 1) emit('BMULI', b, b, 0, d.gain);
        } else if (T === 'DRIVE') { const g = input(n, 1, 'c'); emit('BMULK', b, x.a, g.c); hard(b, b, 0); }
        else if (T === 'LADDER') { const hz = input(n, 1, 'a'), rs = input(n, 2, 'a'); more.push(hz, rs); emit('BLADDER', b, x.a, kRun([0, 0, 0, 0, 0, P(n, 'drive')]), hz.a + 16 * rs.a); }
        else if (T === 'POLES') { const hz = input(n, 1, 'a'), rs = input(n, 2, 'a'), mo = input(n, 3, 'a'); more.push(hz, rs, mo); emit('BPOLES', b, x.a, kRun([0, 0, 0, 0, 0, P(n, 'drive')]), hz.a + 16 * rs.a + 256 * mo.a + 4096 * Math.round(P(n, 'one')) + 32768 * Math.round(P(n, 'two'))); }
        else if (T === 'PHASER') { const hz = input(n, 1, 'a'), fb = input(n, 2, 'a'); more.push(hz, fb); emit('BPHASER', b, x.a, kRun([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, Math.pow(2, P(n, 'spread'))]), hz.a + 16 * fb.a + 256 * Math.round(P(n, 'stages'))); }
        else if (T === 'RING') {
          const hz = input(n, 1, 'a'), fb = input(n, 2, 'a'), tapped = readers.get(n.id + ':1') > 0; more.push(hz, fb);
          const k0 = kRun([0, 0, 0, 0, 0, 1 - Math.exp(-2 * Math.PI * P(n, 'tone') / 48000), ...[1, 2, 3, 4, 5, 6].map(k => (tapped ? P(n, 'tap' + k) : 0))]);
          emit('BRING', b, x.a, k0, hz.a + 16 * fb.a);
          if (tapped) { const b2 = bTake(); emit('BK', b2, k0 + 3); out(1, { a: b2 }); }
        }
        else if (T === 'CHASE') {
          const hz = input(n, 1, 'a'); more.push(hz); const k0 = kRun([0, 0, 0, 0, 0, 0, 1 - Math.exp(-1 / (P(n, 'lag') * 0.001 * 48000)), P(n, 'range'), Math.round(P(n, 'times'))]);
          emit('BCHASE', b, x.a, k0, hz.a + 16 * Math.round(P(n, 'type')));
          for (const [o, r] of [[1, 5], [2, 1]]) if (readers.get(n.id + ':' + o) > 0) { const b2 = bTake(); emit('BK', b2, k0 + r); out(o, { a: b2 }); }
        }
        else if (T === 'MIN' || T === 'MAX') { const y = input(n, 1, 'a'); more.push(y); emit(T === 'MIN' ? 'BMIN' : 'BMAX', b, x.a, y.a); }
        else if (T === 'ROUND') emit('BROUND', b, x.a);
        else if (T === 'PICK') { const y = input(n, 1, 'a'), on = input(n, 2, 'a'); more.push(y, on); emit('BSEL', b, x.a, y.a, on.a); }
        else if (T === 'SVF') { const hz = input(n, 1, 'a'), rs = input(n, 2, 'a'); more.push(hz, rs); emit('BSVF', b, x.a, kRun([0, 0, P(n, 'morph')]), hz.a + 16 * rs.a + 256 * Math.round(P(n, 'mode'))); }
        else if (T === 'DIODE') { const hz = input(n, 1, 'a'), rs = input(n, 2, 'a'); more.push(hz, rs); emit('BDIODE', b, x.a, kRun([0, 0, 0, 0, 0, P(n, 'thin'), P(n, 'drive')]), hz.a + 16 * rs.a); }
        else if (T === 'COMB') { // (a line of its own, long enough for 20 Hz)
          const line = lines.length;
          if (line >= NLINE) throw new Error(S88L10n.t('ui-micro-eight-delays-at-most-error'));
          lines.push(0.06);
          const hz = input(n, 1, 'a'); more.push(hz);
          emit('BCOMB', b, x.a, kRun([0, P(n, 'res'), P(n, 'damp')]), line + 16 * hz.a + 256 * Math.round(P(n, 'mode')));
        }
        else if (T === 'FOLD') { const g = input(n, 1, 'a'); more.push(g); if (inUp) emit('BFOLD', b, x.a, kRun([0, P(n, 'bias')]), g.a); else { emit('BMUL', b, x.a, g.a); if (P(n, 'bias')) emit('BADDK', b, b, kNew(P(n, 'bias'))); hard(b, b, 3); } }
        else if (T === 'FEEDBACK') { // (spec 73: DLOOP; its time a signal, in samples)
          const line = lines.length;
          if (line >= NLINE) throw new Error(S88L10n.t('ui-micro-eight-delays-at-most-error'));
          lines.push(P(n, 'max'));
          const t = input(n, 1, 'a'), sm = bTake(), fb = input(n, 2, 'c'), dm = input(n, 3, 'c'), k0 = kRun([0, 0, 0]);
          emit('BMULK', sm, t.a, 4); done(t); emit('KMOV', k0 + 1, fb.c); emit('KMOV', k0 + 2, dm.c);
          emit('DLOOP', b, x.a, k0, line + 16 * sm + (P(n, 'tap') >= 0.5 ? 256 : 0)); give(sm);
        }
        else if (T === 'TABLE') { // (spec 73: TREAD on a table made here, one for each wave and mode)
          const mode = Math.round(P(n, 'mode')), w = Math.round(P(n, 'wave')), key = mode + ':' + w;
          let t = tabKeys.indexOf(key);
          if (t < 0) { if (tables.length >= NTAB) throw new Error(S88L10n.t('ui-micro-four-tables-at-most-error')); t = tables.length; tables.push(tableOf(w, mode)); tabKeys.push(key); }
          if (mode === 0) emit('TREAD', b, x.a, x.a, t);
          else { emit('BCLIP', b, x.a, 0, 1); emit('BADDI', b, b, 0, 1); emit('BMULI', b, b, 0, (TABLE_N) / 2); emit('TREAD', b, b, b, t + 16); }
        }
        else if (T === 'LPG') {
          const c = input(n, 1, 'a'), co = (/** @type {number} */ ms) => 1 - Math.exp(-1 / (ms * 0.001 * 48000)); more.push(c);
          emit('BLPG', b, x.a, kRun([0, 0, 0, co(P(n, 'attack')), co(P(n, 'fall')), P(n, 'hz'), P(n, 'range')]), c.a + 16 * Math.round(P(n, 'mode')));
        } else if (T === 'FUNC') { // (a time cabled: its step a sample worked out each chunk)
          const rf = [1, 2].map(i => feeds.get(n.id + ':' + i) ? input(n, i, 'c') : null), one = rf[0] || rf[1] ? constK(1) : -1, least = one >= 0 ? constK(0.0002 * 48000) : -1;
          const sh = P(n, 'shape'), k0 = kRun([0, 0, 0, rf[0] ? 0 : 1 / (P(n, 'rise') * 48000), rf[1] ? 0 : 1 / (P(n, 'fall') * 48000), sh === 0 ? 0 : Math.pow(2, 4 * sh) - 1]);
          rf.forEach((c, i) => { if (c) { emit('KMULI', k0 + 3 + i, c.c, 0, 48000); emit('KMAX', k0 + 3 + i, k0 + 3 + i, least); emit('KDIV', k0 + 3 + i, one, k0 + 3 + i); } });
          emit('BFUNC', b, x.a, k0, Math.round(P(n, 'mode')));
        } else if (T === 'SH') { const t = input(n, 1, 'a'); more.push(t); emit('BSH', b, x.a, kRun([0, 0]), t.a); }
        else if (T === 'SLEW') {
          const st = (/** @type {number} */ secs) => secs > 0 ? 1 / (secs * 48000) : 1e9, f0 = feeds.get(n.id + ':0'), v0 = f0 ? val.get(f0.node.id + ':' + f0.out) : null;
          const run = (/** @type {number} */ from) => { // (a time cabled: its step a sample worked out as it moves, as FUNC's)
            const ts = [1, 2].map(i => feeds.get(n.id + ':' + i) ? input(n, i, 'c') : null), k0 = kRun([from, ts[0] ? 0 : st(P(n, 'up')), ts[1] ? 0 : st(P(n, 'down'))]);
            ts.forEach((c, i) => { if (c) { emit('KMULI', k0 + 1 + i, c.c, 0, 48000); emit('KMAX', k0 + 1 + i, k0 + 1 + i, constK(1)); emit('KDIV', k0 + 1 + i, constK(1), k0 + 1 + i); } }); return k0; };
          if (v0 && v0.c != null) { // a control in (a knob): it starts where the control is, not at 0, then moves no faster than set
            // (a million up, so the first-use test of KIFNEG, below zero, never meets a real value)
            const goal = kNew(), k0 = run(-1);
            emit('KADDI', goal, v0.c, 0, 1e6); emit('KIFNEG', k0, goal);
            emit('BADDI', b, x.a, 0, 1e6); emit('BSLEW', b, b, k0); emit('BADDI', b, b, 0, -1e6);
          } else emit('BSLEW', b, x.a, run(0));
        }
        else if (T === 'QUANT') emit('BQUANT', b, x.a, 0, (GRIDS[Math.round(P(n, 'grid'))] || Math.round(P(n, 'scale'))) + 4096 * Math.round(P(n, 'key')));
        else if (T === 'AND' || T === 'OR' || T === 'GREATER') { const y = input(n, 1, 'a'); more.push(y); emit(T === 'AND' ? 'BAND' : T === 'OR' ? 'BOR' : 'BGT', b, x.a, y.a); }
        else if (T === 'SATURATE') hard(b, x.a, 1);
        else if (T === 'CLIP') hard(b, x.a, 2, P(n, 'level'));
        else if (T === 'RECTIFY') emit('BABS', b, x.a);
        else if (T === 'FLOOR') emit('BFLOOR', b, x.a);
        else if (T === 'SINE') emit('BSIN', b, x.a);
        else if (T === 'FOLLOW' || T === 'SMOOTH') {
          const k = kNew(), coef = 1 - Math.exp(-1 / (P(n, 'ms') * 0.001 * 48000)); // (at 48 kHz)
          if (T === 'FOLLOW') { emit('BABS', b, x.a); emit('BLAG', b, b, k, coef); } else emit('BLAG', b, x.a, k, coef);
        }
        done(x, ...more);
        out(0, { a: b });
      }
      for (const v of made) v.after = code.length - 1;
      if (inRegion) closeRegion();
      // the delays' writes, last: each takes what feeds it (silence if nothing)
      for (const { n, line } of delays) { const x = input(n, 0, 'a'); emit('DWRITE', line, x.a); done(x); }
      for (const z of loops) { const x = input(z, 0, 'a'), b = bTake(); emit('BCLIP', b, x.a, 0, LOOP_TOP); emit('KLAST', z.k, b); give(b); done(x); }
      // the outputs to B0 and B1 (through a spare register where they would cross)
      const o = outs[0], l = input(o, 0, 'a'), r = input(o, 1, 'a');
      if (l.a === 1 && r.a === 0) { const t = bTake(); emit('BMOV', t, 1); emit('BMOV', 1, 0); emit('BMOV', 0, t); }
      else if (r.a === 0) { emit('BMOV', 1, 0); if (l.a !== 0) emit('BMOV', 0, l.a); }
      else { if (l.a !== 0) emit('BMOV', 0, l.a); if (r.a !== 1) emit('BMOV', 1, r.a); }
    } catch (e) { return !share && e.message === 'TOO MANY VALUES' ? compile(given, name, true, voice, looks) : err(e.message); }
    let used = init.length;
    while (used > KIN && init[used - 1] === 0) --used;
    // (the version: the earliest whose instructions and registers it uses, so an engine of that version plays it)
    const rated = code.some(c => c[0] === 'BUP' && c[4] > 0); // (spec 74: a rate but x2)
    const readsP5 = code.some(c => [1, 2, 3].some(q => (OPS[IDX[c[0]]][q] === 'K') && c[q] >= KP5 && c[q] < KTOP));
    const mcv = Math.max(nextK > NK3 || readsP5 || code.length > MAXCODE3 || lines.length > NLINE3 || lines.reduce((a, b) => a + b, 0) > LINE_FREE || rated ? 4 : nextK > NK1 ? 2 : 1,
      code.reduce((v, c) => Math.max(v, +(OPS[IDX[c[0]]][9] || 1)), 1)); // (past K63: version 2's registers; past K127, a knob past P4, more code or lines: version 4's)
    const prog = { mc: mcv, name: String(name || graph.name || 'USER').toUpperCase().slice(0, 24), knobs: (graph.knobs || ['P1', 'P2', 'P3', 'P4']).slice(0, NKNOB),
      lines, init: init.slice(0, used), code };
    if (natives.length) prog.natives = natives;
    if (frames.length) prog.frames = frames;
    if (irs.length) prog.irs = irs;
    if (tables.length) prog.tables = tables;
    const v = verify(prog);
    if (!v.ok) return { ok: false, error: v.error, prog, cost: v.cost };
    const places = looked.map(f => {
      const x = f && val.get(f.node.id + ':' + f.out); if (!x || (x.a == null && x.c == null)) return null;
      const after = Math.min(x.after ?? code.length - 1, code.length - 1);
      return after < 0 ? null : { after, op: IDX[code[after][0]], reg: x.a ?? x.c, block: x.a != null };
    });
    return { ok: true, error: '', prog, cost: v.cost, places };
  }


  // ---------------------------------------------------------------- the machine, run (as the engine's mc::Machine,
  // Micro.cpp): the same instructions on the same doubles, floats where it rounds to floats. Its biquads are designed with
  // the browser's sine and cosine (the engine's own are its s88m's), and a NATIVE block passes its pair through (the
  // machine's inserts are C++): VOICE DESIGN (which calls none) prints its waves with it; tests/voice.test.mjs holds it
  // to the engine's.
  const f32 = Math.fround, F497 = f32(4.97), F427 = f32(4 / 27);
  const padeTanh = x => {
    x = f32(x);
    if (x > F497) return 1;
    if (x < -F497) return -1;
    const x2 = f32(x * x);
    return f32(f32(x * f32(135135 + f32(x2 * f32(17325 + f32(x2 * f32(378 + x2))))))
      / f32(135135 + f32(x2 * f32(62370 + f32(x2 * f32(3150 + f32(x2 * 28)))))));
  };
  /** BFN, KFN: log2, 2^a, log10, 10^a, sin 2 pi a, cos 2 pi a, sqrt, tan pi a (as the engine's mc fn) */
  const fn = (k, x) => k === 0 ? Math.log2(Math.max(x, 1e-30)) : k === 1 ? Math.pow(2, Math.min(1000, Math.max(-1000, x))) : k === 2 ? Math.log10(Math.max(x, 1e-30))
    : k === 3 ? Math.pow(10, Math.min(300, Math.max(-300, x))) : k === 4 ? Math.sin(2 * Math.PI * x) : k === 5 ? Math.cos(2 * Math.PI * x) : k === 6 ? Math.sqrt(Math.max(x, 0)) : k === 7 ? Math.tan(Math.PI * x)
    : k === 8 ? (Math.imul(x>=0 && x<4294967296 ? x : 0,1664525)+1013904223)>>>0
    : k === 9 && x>=0 && x<4294967296 ? (x|0)/2147483648 : 0;
  const sin2pi = x => { x -= Math.floor(x); let y = x < 0.5 ? x : x - 0.5; const sg = x < 0.5 ? 1 : -1; y = y * 2; const t = y * (1 - y); return sg * 16 * t / (5 - 4 * t); };
  const sat3 = y => { y = f32(y); const v = y < -1.5 ? -1.5 : y > 1.5 ? 1.5 : y; return f32(v - f32(f32(f32(v * v) * v) * F427)); };
  // (std::min, std::max and std::clamp as C++ has them: a NaN goes where their comparisons send it, not everywhere)
  const mn = (a, b) => b < a ? b : a, mx = (a, b) => a < b ? b : a, cl = (v, lo, hi) => v < lo ? lo : hi < v ? hi : v;
  // THE RACKS' maths, as the engine's (Micro.cpp): doubles, with + - x / and floor alone, so the same bits
  const tanhD = x => { if (x > 4.97) return 1; if (x < -4.97) return -1; const x2 = x * x; return x * (135135 + x2 * (17325 + x2 * (378 + x2))) / (135135 + x2 * (62370 + x2 * (3150 + x2 * 28))); };
  const tanP = x => { const x2 = x * x; return x * (15 - x2) / (15 - 6 * x2); };
  const P2 = /** @type {number[]} */ ([]); { let v = 1; for (let i = 0; i < 24; ++i) v *= 0.5; for (let i = 0; i <= 48; ++i) { P2.push(v); v *= 2; } }
  const pow2 = x => {
    if (!(x >= -24)) x = -24;
    if (x > 24) x = 24;
    const n = Math.floor(x), y = (x - n - 0.5) * 0.6931471805599453;
    const e = 1 + y * (1 + y * (0.5 + y * (1.0 / 6 + y * (1.0 / 24 + y * (1.0 / 120 + y * (1.0 / 720 + y * (1.0 / 5040)))))));
    return e * 1.4142135623730951 * P2[n + 24];
  };
  const foldTri = x => { let t = (x + 1) / 4; t -= Math.floor(t); return t < 0.5 ? 4 * t - 1 : 3 - 4 * t; };
  const foldInt = x => { let t = (x + 1) / 4; t -= Math.floor(t); return t < 0.5 ? 4 * (2 * t * t - t) : 4 * (3 * t - 2 * t * t - 1); };
  // (BCLEAN) a hard curve without false tones: the engine's (Shaper.h, Near and its four curves), a lane at a time in its order
  const bendF = x => {
    const a = Math.abs(x), m = a < 4.97 ? a : 4.97, t = m * m * (1 / (4.97 * 4.97)), u = t * t, v = u * u, w = v * v;
    return t * ((((12.348298075653 + -50.344641951610 * t) + (307.84724422706 + -1810.1201256653 * t) * u) + ((8771.7698284571 + -32653.079473057 * t) + (90769.805824312 + -186151.92800126 * t) * u) * v)
      + (((278852.33424334 + -300342.66024310 * t) + (226009.04067697 + -112639.44181083 * t) * u) + (33378.248367465 + -4449.5432293733 * t) * v) * w) + (a - m);
  };
  const hold = (x, top) => { x = x < top ? x : top; return x > -top ? x : -top; };
  const place = x => { const t = (x + 1) * 0.25; return t - Math.floor(t); };
  /** @type {{ f: (x: number, top: number) => number, F: (x: number, top: number) => number }[]} */
  const CURVES = [
    { f: x => { x = hold(x, 4.97); const u = x * x; return x * (135135 + u * (17325 + u * (378 + u))) / (135135 + u * (62370 + u * (3150 + u * 28))); }, F: bendF },
    { f: x => { x = hold(x, 1.5); return x * (1 - x * x * (4.0 / 27)); }, F: x => { const a = Math.abs(x), m = a < 1.5 ? a : 1.5, u = m * m; return u * (0.5 - u * (1.0 / 27)) + (a - m); } },
    { f: hold, F: (x, top) => { const a = Math.abs(x), m = a < top ? a : top; return m * m * 0.5 + top * (a - m); } },
    { f: x => { const t = place(x); return t < 0.5 ? 4 * t - 1 : 3 - 4 * t; }, F: x => { const t = place(x); return t < 0.5 ? 4 * (2 * t * t - t) : 4 * (3 * t - 2 * t * t - 1); } }];
  const NEAR_U = [[0.138584296421, 1.03012301118, -0.243062081465, 0.099393617527, -0.025038843663], [0.357788163488, 0.868561009913, -0.334152540833, 0.145533644475, -0.037730277043], [0.650686558334, 0.514724041378, -0.24835587391, 0.112985870373, -0.030040596175], [1, 0, 0, 0, 0]];
  const NEAR_D = [[0.300719906793, 0.250299905989, 0.180533229258, 0.10441639245], [-0.107033897765, 0.004014289386, 0.113857034228, 0.202501611897], [0.06708629208, 0.000966991006, -0.048631164873, -0.068876015018], [-0.037072301433, -0.00527456394, 0.016991244569, 0.025501045373]];
  const near = () => { // (its x's, the last point worked out, the last three samples' quarters, how long it has stood still)
    const x = new Float64Array(5), v = [0, 1, 2].map(() => new Float64Array(4)), s = [0, 0, 0, 0]; let px = 0, still = 0, met = false;
    return (/** @type {number} */ kind, /** @type {number} */ z, /** @type {number} */ top) => {
      const { f, F } = CURVES[kind];
      z = Math.abs(z) < 1e6 ? (Math.abs(z) < 1e-30 ? 0 : z) : z > 0 ? 1e6 : z < 0 ? -1e6 : 0;
      if (!met) { met = true; still = 9; x[1] = z; }
      if (z === x[1]) { if (still >= 9) return f(z, top); ++still; }
      else { if (still >= 9) { x[2] = x[3] = x[4] = px = x[1]; const y = f(px, top); for (const q of v) q.fill(y); } still = 0; }
      x[0] = z; let p = px, P = F(p, top); const last = v[2];
      for (let l = 0; l < 4; ++l) {
        const U = NEAR_U[l], q = U[0] * z + U[1] * x[1] + U[2] * x[2] + U[3] * x[3] + U[4] * x[4], Q = F(q, top), h = q - p;
        const y = Math.abs(h) < 1e-4 ? f(0.5 * (q + p), top) : (Q - P) / h;
        s[l] = y * NEAR_D[0][l] + v[0][l] * NEAR_D[1][l] + v[1][l] * NEAR_D[2][l] + last[l] * NEAR_D[3][l];
        last[l] = y; p = q; P = Q;
      }
      px = p; x[4] = x[3]; x[3] = x[2]; x[2] = x[1]; x[1] = z; v.unshift(v.pop());
      return (s[0] + s[1]) + (s[2] + s[3]);
    };
  };
  // (BVCO) a step and a corner rounded over four samples: the engine's (Shaper.h, Corner), a row for each of the four
  const LAG = 0.2, STEP = [[0, 0, 0.283197500671, -0.181896768659, 0.371100554739, -0.150398092119], [-0.677996805368, 0.753116453728, 0.075448949518, 0.211636747536, -0.595663664116, 0.224202089211],
    [-0.00925622949, 0.277280384965, -0.394074270898, -0.100248703034, 0.295639938288, -0.081865971013], [-0.012524851183, -0.038384367847, 0.066399259112, 0.013171424522, -0.009378899078, -0.019282565526]];
  const BEND = [[0, 0, 0, 0.09439916689, -0.045474192165, 0.074220110948, -0.025066348686], [0.298078736987, -0.677996805368, 0.376558226864, 0.025149649839, 0.052909186884, -0.119132732823, 0.037367014869],
    [-0.007066722748, -0.00925622949, 0.138640192482, -0.131358090299, -0.025062175759, 0.059127987658, -0.013644328502], [0.011380633342, -0.012524851183, -0.019192183924, 0.022133086371, 0.003292856131, -0.001875779816, -0.003213760921]];
  // (BLADDER, BPOLES) the two ends of a filter run twice a sample, and its bend: the engine's (Shaper.h, Twice)
  const twice = () => {
    let x1 = 0, x2 = 0, x3 = 0, x4 = 0, px = 0, P = 0, a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, met = false; const { f: bend } = CURVES[0];
    return { before: 0, u: [0, 0],
      in(/** @type {number} */ x) {
        x = Math.abs(x) < 1e6 ? x : x > 0 ? 1e6 : x < 0 ? -1e6 : 0;
        if (!met) { met = true; x1 = x2 = x3 = x4 = x; }
        this.u[0] = 0.397165754457 * x + 0.798232423318 * x1 - 0.296162058516 * x2 + 0.148871621033 * x3 - 0.048107740292 * x4;
        this.u[1] = x; x4 = x3; x3 = x2; x2 = x1; x1 = x;
      },
      bend(/** @type {number} */ x) {
        if (!(Math.abs(x) < 1e9)) x = 0;
        const Q = bendF(x), step = x - px, y = Math.abs(step) < 1e-4 ? bend(0.5 * (x + px), 0) : (Q - P) / step;
        px = x; P = Q; return y;
      },
      out(/** @type {number} */ y0, /** @type {number} */ y1) {
        const s0 = y1 * 0.28752295568 + c * -0.165496630212, s1 = y0 * 0.589875755634 + d * 0.073769283899, s2 = a * 0.341149914435 + e * 0.06329879291, s3 = b * -0.14309291487 + f * -0.047027157476;
        e = c; f = d; c = a; d = b; a = y1; b = y0;
        return (s0 + s1) + (s2 + s3);
      } };
  };
  const RPI = 3.141592653589793;
  // the second batch's maths, as the engine's
  const csatD = x => { x = x > 1.5 ? 1.5 : x < -1.5 ? -1.5 : x; return x * (1 - x * x * (4.0 / 27)); };
  // (BRING, BPOLES, BPHASER) the machine's own short line, the ladder's mixtures, the all-pass stages: the engine's (MicroProg.h)
  const TAPS6 = [0.119, 0.199, 0.359, 0.519, 0.838, 1], STAGES4 = [4, 6, 8, 12];
  const POLES = [
    [0, 0, 0, 0, 1], [0, 0, 0, 1, 0], [0, 0, 1, 0, 0], [0, 1, 0, 0, 0], [0, 0, 4, -8, 4], [0, 2, -2, 0, 0], [0, 0, 0, 3, -3], [0, 3, -9, 9, -3],
    [1, -4, 6, -4, 1], [1, -3, 3, -1, 0], [1, -2, 1, 0, 0], [1, -1, 0, 0, 0], [1, -2, 2, 0, 0], [0, 1, -2, 2, 0], [1, -6, 12, -8, 0], [0, 1, -6, 12, -8]];
  const unit = x => !(x >= 0) ? 0 : x > 1 ? 1 : x;
  // ---- (spec 74) the steep filters' sections, designed when a patch is built: the analog low-pass prototype (its pass
  // band's edge at 1), each section a pole pair (w0, Q) and, for the elliptic, a zero pair on the axis (wz); an odd order's
  // real pole (real, its corner); the gain that puts the top of the ripple at 1
  const SQ1_2 = Math.SQRT1_2, BW4 = [1 / (2 * Math.cos(3 * Math.PI / 8)), 1 / (2 * Math.cos(Math.PI / 8))];
  /** @param {number} N */
  const butterOf = N => ({ secs: Array.from({ length: N >> 1 }, (_, i) => ({ w0: 1, Q: 1 / (2 * Math.cos(Math.PI * (N - 1 - 2 * i) / (2 * N))), wz: 0 })), real: N & 1 ? 1 : 0, gain: 1 });
  const agm = (/** @type {number} */ a, /** @type {number} */ b) => { for (let i = 0; i < 40 && Math.abs(a - b) > 1e-16 * a; ++i) [a, b] = [(a + b) / 2, Math.sqrt(a * b)]; return a; };
  const ellK = (/** @type {number} */ kc) => Math.PI / (2 * agm(1, kc)); // (the complete integral, from the complementary modulus)
  /** sn, cn, dn of a real u at modulus k (kc its complement), by the arithmetic-geometric mean @returns {[number, number, number]} */
  const jacobi = (/** @type {number} */ u, /** @type {number} */ k, /** @type {number} */ kc) => {
    if (k < 1e-12) return [Math.sin(u), Math.cos(u), 1];
    const a = [1], c = [k]; let b = kc, n = 0;
    while (Math.abs(c[n]) > 1e-16 && n < 30) { a.push((a[n] + b) / 2); c.push((a[n] - b) / 2); b = Math.sqrt(a[n] * b); ++n; }
    let ph = Math.pow(2, n) * a[n] * u;
    for (let i = n; i > 0; --i) ph = (ph + Math.asin(c[i] / a[i] * Math.sin(ph))) / 2;
    const s = Math.sin(ph); return [s, Math.cos(ph), Math.sqrt(1 - k * k * s * s)];
  };
  const ellF = (/** @type {number} */ phi, /** @type {number} */ k) => { const n = 2000, h = phi / n; let s = 0; for (let i = 0; i <= n; ++i) s += (i === 0 || i === n ? 1 : i & 1 ? 4 : 2) / Math.sqrt(1 - k * k * Math.sin(i * h) ** 2); return s * h / 3; };
  // the elliptic (Cauer) prototype by the classical method: the degree equation for the selectivity, the zeros at
  // j / (k cd(u K)), the poles at j cd((u - j v0) K) (the complex argument by the addition formulas)
  const ellipticOf = (/** @type {number} */ N, /** @type {number} */ Ap, /** @type {number} */ As) => {
    const ep = Math.sqrt(Math.pow(10, Ap / 10) - 1), es = Math.sqrt(Math.pow(10, As / 10) - 1), k1 = ep / es, k1c = Math.sqrt(1 - k1 * k1), L = N >> 1;
    let kc = Math.pow(k1c, N);
    for (let i = 1; i <= L; ++i) kc *= Math.pow(jacobi((2 * i - 1) / N * ellK(k1), k1c, k1)[0], 4);
    const k = Math.sqrt(1 - kc * kc), K = ellK(kc), v0 = ellF(Math.atan(1 / ep), k1c) / (N * ellK(k1c));
    const [s1, c1, d1] = jacobi(v0 * K, kc, k), secs = [];
    for (let i = 1; i <= L; ++i) {
      const [s, c, d] = jacobi((2 * i - 1) / N * K, k, kc), den = c1 * c1 + k * k * s * s * s1 * s1;
      const cr = c * c1 / den, ci = s * d * s1 * d1 / den, dr = d * c1 * d1 / den, di = k * k * s * c * s1 / den, q = dr * dr + di * di;
      const pr = -(ci * dr - cr * di) / q, pi = (cr * dr + ci * di) / q, w0 = Math.hypot(pr, pi);
      secs.push({ w0, Q: w0 / (-2 * pr), wz: d / (k * c) });
    }
    return { secs, real: N & 1 ? s1 / c1 : 0, gain: N & 1 ? 1 : 1 / Math.sqrt(1 + ep * ep), ws: 1 / k };
  };
  const HB = [0.04536216434896102, 0.16808748123450207, 0.33714968797907374, 0.5223778543083537, 0.7080641363635384, 0.8974455911727738];
  const hbPath = (x, s, o, p) => { for (let j = 0; j < 3; ++j) { const a = HB[p + 2 * j], y = a * (x - s[o + 2 * j + 1]) + s[o + 2 * j]; s[o + 2 * j] = x; s[o + 2 * j + 1] = y; x = y; } return x; };
  // (spec 74) a half-band stage in s from o (13 numbers): n samples up to 2n, or 2n down to n; tiny states zeroed
  const hbUp = (s, o, x, n, y) => { for (let i = 0; i < n; ++i) { const v = x[i]; y[2 * i] = hbPath(v, s, o, 0); y[2 * i + 1] = hbPath(v, s, o + 6, 1); } };
  const hbDown = (s, o, x, n, y) => { for (let i = 0; i < n; ++i) { const e = x[2 * i], od = x[2 * i + 1]; y[i] = 0.5 * (hbPath(e, s, o, 0) + hbPath(s[o + 12], s, o + 6, 1)); s[o + 12] = od; } };
  const flush = (s, o, n) => { for (let q = o; q < o + n; ++q) if (Math.abs(s[q]) < 1e-30) s[q] = 0; };
  const lineWrite = (l, v) => { let x = f32(v); if (!(Math.abs(x) <= 1e30)) x = 0; l.buf[l.w] = x; if (++l.w === l.buf.length) l.w = 0; };
  const biquad = () => ({ b0: 1, b1: 0, b2: 0, a1: 0, a2: 0, z1: [0, 0], z2: [0, 0] });
  const design = (q, kind, hz, Q, sr, floor) => {
    hz = Math.min(sr * 0.45, Math.max(floor || (sr < 8000 ? sr * 10 / 48000 : 10), hz)); // (a voice design's rate is 256, a Hz there a harmonic: a floor of 10 would be its tenth)
    const w = 2 * Math.PI * hz / sr, al = Math.sin(w) / (2 * Q), c = Math.cos(w), a0 = 1 + al;
    if (kind === 0) { q.b0 = (1 - c) / 2 / a0; q.b1 = (1 - c) / a0; q.b2 = q.b0; }
    else if (kind === 1) { q.b0 = (1 + c) / 2 / a0; q.b1 = -(1 + c) / a0; q.b2 = q.b0; }
    else if (kind === 2) { q.b0 = (1 - al) / a0; q.b1 = -2 * c / a0; q.b2 = (1 + al) / a0; }
    else { q.b0 = al / a0; q.b1 = 0; q.b2 = -al / a0; }
    q.a1 = -2 * c / a0; q.a2 = (1 - al) / a0;
  };
  /**
   * A program loaded at a rate: { ok, run(inL, inR, p, bpm?, pos16?, inc16?) -> { L, R } }, p its four knobs 0..100. A
   * refused program gives silence, as the engine's. opt (THE RACKS): { scale, key } the song's for QUANT (a bit a pitch
   * class above the key; all twelve if none), { voice } which voice it is, for DRIFT, { gate, vel } the voice's key for
   * GATE and VELOCITY (1 and 1 if not said; note(g, v) changes them between runs, as a key is let go).
   */
  function machine(prog, srate, opt) {
    const scaleMask = opt && (opt.scale & 0xFFF) ? opt.scale & 0xFFF : 0xFFF, scaleKey = opt && opt.key ? ((opt.key % 12) + 12) % 12 : 0, salt = opt && opt.voice ? opt.voice >>> 0 : 0;
    const floor = (opt && opt.floor) || 0; // (a filter's lowest Hz; 0: by the rate)
    let gate = opt && opt.gate != null ? +opt.gate : 1, vel = opt && opt.vel != null ? +opt.vel : 1; // (KNOTE: the voice's key; 1 and 1 until told)
    let side = opt && opt.side ? opt.side : null, tNote = opt && opt.note != null ? +opt.note : -1, running = !(opt && opt.running === false); // (49.4: BSIDE, KNOTE 2, BCLOCK)
    const ok = verify(prog).ok, code = ok ? (prog.code || []).map(c => [typeof c[0] === 'string' ? IDX[c[0]] : c[0], c[1] || 0, c[2] || 0, c[3] || 0, c[4] || 0, c[5] ? 1 : 0]) : [];
    let B = Array.from({ length: NBUF }, () => new Float64Array(CHUNK)); const K = new Float64Array(NK), Q = Array.from({ length: NBQ }, biquad);
    // (version 4) each SAMPLE region (by its SAMPLE's place): its END, the registers it reads and never writes (copied in
    // each sample), those it writes (copied out); RB its registers, a sample each, what it wrote last kept (its feedback)
    const RB = Array.from({ length: NBUF }, () => new Float64Array(1)), regions = code.map(() => null);
    for (let ci = 0; ci < code.length; ++ci) {
      if (OPS[code[ci][0]][0] !== 'SAMPLE') continue;
      let e = ci + 1; const rd = new Set(), wr = new Set();
      for (; e < code.length && OPS[code[e][0]][0] !== 'END'; ++e) { const x = blockAccess(code[e]); x.rd.forEach(r => rd.add(r)); x.wr.forEach(r => wr.add(r)); }
      regions[ci] = { end: e, in: [...rd].filter(r => !wr.has(r)).sort((x, y) => x - y), out: [...wr].sort((x, y) => x - y) };
    }
    const memo = code.map(() => [NaN, 0, 0, 0, 0, 0, 0, 0]);
    const tables = ok ? tablesOf(prog) : [];
    // (between BUP and BDOWN: its rate, 1 + BUP's imm (x2, x4, x8 the samples and the rate; /2, /4 the chunk's samples
    // at that rate); a program with BUP up runs chunks of 64 >> its highest shift, so the samples fit)
    const osf = code.map(() => 0); let upShift = 0;
    for (let ci = 0, in2 = 0; ci < code.length; ++ci) { const nm = OPS[code[ci][0]][0], r = Math.min(4, Math.max(0, code[ci][4] | 0)); if (nm === 'BUP') { in2 = 1 + r; if (r <= 2) upShift = Math.max(upShift, r + 1); } else if (nm === 'BDOWN') in2 = 0; else osf[ci] = in2; }
    const chunk = Math.min(CHUNK >> upShift, prog?.automation===16 || prog?.automation===32 ? prog.automation : CHUNK);
    const rmem = code.map(c => (OPS[c[0]][0] === 'BUP' || OPS[c[0]][0] === 'BDOWN') && c[4] > 0 ? new Float64Array(RMEM) : null); // (spec 74: the rates' half-bands)
    const ringN = code.map((c, i) => (OPS[c[0]][0] === 'BRING' ? code.slice(0, i).filter(q => OPS[q[0]][0] === 'BRING').length : 0)), nring = code.filter(c => OPS[c[0]][0] === 'BRING').length;
    const ring = nring ? new Float32Array(RING) : null, ringAt = [0, 0]; // (BRING)
    const clean = code.map(c => (OPS[c[0]][0] === 'BCLEAN' ? near() : null));
    const ends = code.map(c => (OPS[c[0]][0] === 'BLADDER' || OPS[c[0]][0] === 'BPOLES' ? twice() : null));
    const edges = code.map(c => (OPS[c[0]][0] === 'BVCO' ? { late: [0, 0], add: [0, 0, 0, 0] } : {})); // (what each oscillator's last steps still have to add; this sample's)
    let tick = 0, mlo = 0, inReg = false; // (the samples run since the start, mod 8; this chunk's at a rate down; in a region)
    let since = 0;
    (prog.init || []).forEach((v, i) => { if (i < NK) K[i] = +v || 0; });
    // (49.4) the vector registers and each vector instruction's memory: a bank's design and filters, an envelope, last gains
    const vec = ok ? vecLanes(code, nkOf(prog.mc == null ? VERSION : prog.mc)) : { lanes: [] }, vn = vec.lanes || [];
    const V = vn.some(n => n > 0) ? Array.from({ length: NVEC }, () => Array.from({ length: NLANE }, () => new Float64Array(CHUNK))) : [];
    // Only Script asks for individual bands. Track the first block's
    // filter centres through the same physical registers as their signals.
    const preview=opt?.bandPreview;
    const centres=preview ? Array.from({length:NVEC},()=>new Float64Array(NLANE)) : null;
    let captured=0;
    const vst = code.map((c, i) => { const nm = OPS[c[0]][0], n = vn[i] || 0; return new Float64Array(nm === 'VBANK' ? 4 + 3 * n + 2 * n * (c[4] >= 64 ? 2 : 1) : nm === 'VENV' ? n : nm === 'VMIX' && c[4] ? 2 * n : 0); });
    const L = (ok ? prog.lines || [] : []).map(s => ({ buf: new Float32Array(Math.max(Math.floor(s * srate), CHUNK) + 4), w: 0 })); // (a chunk long at least, as the engine's)
    const FR = window.S88MicroFrame, fm = ok && FR ? FR.makeFrames(prog, code.map(c => [OPS[c[0]][0], c[1], c[2], c[3], c[4], c[5]]), srate, opt && opt.impulse) : null; // (49.6)
    const latency = ok && FR ? FR.frameLatency(prog, code.map(c => [OPS[c[0]][0], c[1], c[2], c[3], c[4], c[5]])) : 0;
    const cubicTap = (l,d,off) => {
      const r=l.buf,n=r.length;
      const delay=!(d>=3)?3:Math.min(d,n-2),back=Math.ceil(delay),f=f32(back-delay);
      const i=(l.w+off+n-back)%n;
      const a=r[i?i-1:n-1],b=r[i],c=r[(i+1)%n],e=r[(i+2)%n];
      const c1=f32(.5*f32(c-a)), c2=f32(f32(f32(a-f32(2.5*b))+2*c)-.5*e);
      const c3=f32(.5*f32(e-a)+f32(1.5*f32(b-c)));
      return f32(f32(f32(f32(f32(f32(c3*f)+c2)*f)+c1)*f)+b);
    };
    const tap = (l, d, off) => {
      const n = l.buf.length; d = !(d >= 1) ? 1 : d > n - 2 ? n - 2 : d;
      const i = Math.floor(d), fr = f32(d - i); let wo = l.w + off; if (wo >= n) wo -= n;
      let ia = wo + n - i; if (ia >= n) ia -= n;
      const ib = ia === 0 ? n - 1 : ia - 1, a = l.buf[ia], b = l.buf[ib];
      return f32(a + f32(f32(b - a) * fr));
    };
    // one instruction over a chunk of m0 samples (in a SAMPLE region: one, and B is the region's RB)
    const compareValues = (a,b,mode) => +(mode===0 ? a<b : mode===1 ? a<=b : mode===2 ? a===b : a!==b);
    let renderLength = 0;
    const step = (ci, m0, i0, bpm, pos16, inc16) => {
        const [op, di, ai, bi, im, fl] = code[ci], cc = memo[ci], ip = ci; // (cc: what it worked out last, kept from call to call, as the engine's)
        const os = osf[ci], m = inReg ? 1 : os === 0 ? m0 : os <= 3 ? m0 << os : mlo, sr = os === 0 ? srate : os <= 3 ? srate * (1 << os) : srate / (1 << (os - 3));
        const o = OPS[op], name = o[0], d = o[1] === 'B' && !o[5] ? B[di] : null; // (a block destination: KNOTE's a scalar, a vector's a V)
        const a = o[2] === 'B' ? B[ai] : null, b = o[3] === 'B' ? B[bi] : null;
        const ka = o[2] === 'K' || o[2] === 'W' ? K[ai] : 0, kb = o[3] === 'K' || o[3] === 'W' ? K[bi] : 0, kd = di < NK ? di : 0;
        switch (name) {
          case 'KSET': K[kd] = im; break; case 'KMOV': K[kd] = ka; break; case 'KADD': K[kd] = ka + kb; break; case 'KSUB': K[kd] = ka - kb; break;
          case 'KMUL': K[kd] = ka * kb; break; case 'KDIV': K[kd] = kb === 0 ? 0 : ka / kb; break; case 'KMIN': K[kd] = mn(ka, kb); break;
          case 'KMAX': K[kd] = mx(ka, kb); break; case 'KADDI': K[kd] = ka + im; break; case 'KMULI': K[kd] = ka * im; break;
          case 'KPOW': K[kd] = ka < 0 ? 0 : Math.pow(ka, kb); break; case 'KSIN': K[kd] = sin2pi(ka); break; case 'KFLOOR': K[kd] = Math.floor(ka); break;
          case 'KCMP': K[kd]=compareValues(ka,kb,im); break;
          case 'BCMP': for (let i=0;i<m;i++) d[i]=compareValues(a[i],b[i],im); break;
          case 'KSEL': if (kb>0.5) K[kd]=ka; break;
          case 'KIFNEG': if (K[kd] < 0) K[kd] = ka; break; case 'KLEN': K[kd] = L[ai] ? L[ai].buf.length : 0; break; case 'KLAST': if (m > 0) K[kd] = B[ai][m - 1]; break;
          case 'QLP': design(Q[di], 0, ka, im, sr, floor); break; case 'QHP': design(Q[di], 1, ka, im, sr, floor); break; case 'QAP': design(Q[di], 2, ka, im, sr, floor); break;
          case 'BSET': for (let i = 0; i < m; ++i) d[i] = im; break;
          case 'BK': for (let i = 0; i < m; ++i) d[i] = ka; break;
          case 'BMOV': for (let i = 0; i < m; ++i) d[i] = a[i]; break;
          case 'BADD': for (let i = 0; i < m; ++i) d[i] = a[i] + b[i]; break;
          case 'BSUB': for (let i = 0; i < m; ++i) d[i] = a[i] - b[i]; break;
          case 'BMUL': for (let i = 0; i < m; ++i) d[i] = a[i] * b[i]; break;
          case 'BADDK': for (let i = 0; i < m; ++i) d[i] = a[i] + kb; break;
          case 'BMULK': for (let i = 0; i < m; ++i) d[i] = a[i] * kb; break;
          case 'BADDI': for (let i = 0; i < m; ++i) d[i] = a[i] + im; break;
          case 'BMULI': for (let i = 0; i < m; ++i) d[i] = a[i] * im; break;
          case 'BMIN': for (let i = 0; i < m; ++i) d[i] = mn(a[i], b[i]); break;
          case 'BMAX': for (let i = 0; i < m; ++i) d[i] = mx(a[i], b[i]); break;
          case 'BCLIP': { const c = Math.abs(im); for (let i = 0; i < m; ++i) d[i] = cl(a[i], -c, c); break; }
          case 'BABS': for (let i = 0; i < m; ++i) d[i] = Math.abs(a[i]); break;
          case 'BTANH': for (let i = 0; i < m; ++i) d[i] = padeTanh(a[i]); break;
          case 'BSAT': for (let i = 0; i < m; ++i) d[i] = sat3(a[i]); break;
          case 'BSIN': for (let i = 0; i < m; ++i) d[i] = sin2pi(a[i]); break;
          case 'BPHASE': { let ph = K[ai]; for (let i = 0; i < m; ++i) { ph += kb; if (ph >= 1) ph -= 1; d[i] = ph; } if (!(ph >= 0 && ph < 1)) ph = 0; K[ai] = ph; break; }
          case 'BSLIDE': {
            for (let i=0;i<m;i++) d[i]=ka+(kb-ka)*((i0+i+1)/renderLength);
            if (i0+m===renderLength) d[m-1]=K[ai]=kb;
            break;
          }
          case 'BGLIDE': { let g = K[ai]; for (let i = 0; i < m; ++i) { g += (kb - g) * im; d[i] = g; } K[ai] = g; break; }
          case 'BNOISE': { const v = K[ai]; let sd = v >= 0 && v < 4294967296 ? v >>> 0 : 0; for (let i = 0; i < m; ++i) { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; d[i] = (sd >>> 8) / (1 << 23) - 1; } K[ai] = sd; break; }
          case 'BLAG': { let g = K[bi]; for (let i = 0; i < m; ++i) { g += (a[i] - g) * im; d[i] = g; } K[bi] = g; break; }
          case 'BQGATE': case 'BQ': {
            const gate=name==='BQGATE'?B[im&15]:null, q=Q[bi], c=gate?im>>4:im;
            for (let i=0;i<m;++i) {
              if (gate && !(gate[i]>0)) { d[i]=a[i]; continue; }
              const x=f32(a[i]), y=q.b0*x+q.z1[c];
              q.z1[c]=q.b1*x-q.a1*y+q.z2[c]; q.z2[c]=q.b2*x-q.a2*y; d[i]=f32(y);
            }
            break;
          }
          case 'DCUBIC': { const l=L[bi]; for (let i=0;i<m;++i) d[i]=cubicTap(l,a[i],i); break; }
          case 'DTAP': { const l = L[bi]; for (let i = 0; i < m; ++i) d[i] = tap(l, a[i], i); break; }
          case 'DWRITE': { const l = L[di], N = l.buf.length; for (let i = 0; i < m; ++i) { let x = f32(a[i]); if (!(Math.abs(x) <= 1e30)) x = 0; l.buf[l.w] = x; if (++l.w === N) l.w = 0; } break; }
          case 'BDIV': for (let i = 0; i < m; ++i) d[i] = b[i] === 0 ? 0 : a[i] / b[i]; break;
          case 'BFLOOR': for (let i = 0; i < m; ++i) d[i] = Math.floor(a[i]); break;
          case 'BROUND': for (let i = 0; i < m; ++i) d[i] = a[i] < 0 ? -Math.round(-a[i]) : Math.round(a[i]); break;
          case 'BSEL': { const c = B[im & 15]; for (let i = 0; i < m; ++i) d[i] = c[i] > 0.5 ? a[i] : b[i]; break; }
          case 'BFN': for (let i = 0; i < m; ++i) d[i] = fn(im, a[i]); break;
          case 'KFN': K[kd] = fn(im, ka); break;
          case 'BENV': {
            let e = K[bi]; const up = K[bi + 1], dn = K[bi + 2];
            if (im) for (let i = 0; i < m; ++i) { e = a[i] > e ? a[i] : e * dn; d[i] = e; }
            else for (let i = 0; i < m; ++i) { e += (a[i] - e) * (a[i] > e ? up : dn); d[i] = e; }
            K[bi] = Math.abs(e) < 1e-30 ? 0 : e; break;
          }
          case 'QVAR': design(Q[di], im, ka, Math.max(.1,Math.min(128,kb)), sr, floor); break;
          case 'QBP': design(Q[di], 3, ka, im, sr, floor); break;
          case 'NATIVE': { const a1 = B[ai + 1], d1 = B[di + 1]; for (let i = 0; i < m; ++i) { const x = f32(a[i]), y = f32(a1[i]); d[i] = x; d1[i] = y; } break; }
          case 'BVCO': {
            const q = im | 0, wave = q & 3, fm = B[(q >> 4) & 15], sy = B[(q >> 8) & 15], pw = B[(q >> 12) & 15];
            const { late, add } = edges[ci]; if (!late) break;
            let ph = K[bi], z = K[bi + 1], sp = K[bi + 2];
            const base = K[bi + 3] / sr, amt = K[bi + 4];
            for (let i = 0; i < m; ++i) {
              const pit = a[i], s = sy[i];
              let inc = (pit === 0 ? base : base * pow2(pit)) * (1 + fm[i] * amt), w = pw[i];
              if (!(inc <= 0.5)) inc = 0.5;
              if (inc < -0.5) inc = -0.5;
              w = !(w >= 0.02) ? 0.02 : w > 0.98 ? 0.98 : w;
              add[0] = add[1] = add[2] = add[3] = 0; // (what the steps since the last sample put on it, and on the three to come)
              const step = (h, t) => { for (let l = 0; l < 4; ++l) { const S = STEP[l]; add[l] += h * (((((S[5] * t + S[4]) * t + S[3]) * t + S[2]) * t + S[1]) * t + S[0]); } }; // a step of h, a corner of dl, t of a sample ago
              const ramp = (dl, t) => { for (let l = 0; l < 4; ++l) { const R = BEND[l]; add[l] += dl * ((((((R[6] * t + R[5]) * t + R[4]) * t + R[3]) * t + R[2]) * t + R[1]) * t + R[0]); } };
              const naive = p => wave === 1 ? (p < w ? 1 : -1) : wave === 2 ? (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) : 2 * p - 1;
              // the phase from P on by BY, over the edges in its way, AFTER of a sample before now
              const walk = (p, by, after) => {
                let p1 = p + by;
                if (inc > 0) {
                  if (wave === 1 && p < w && p1 >= w) step(-2, after + (p1 - w) / inc);
                  if (wave === 2 && p < 0.5 && p1 >= 0.5) ramp(-8 * inc, after + (p1 - 0.5) / inc);
                  if (p1 >= 1) {
                    p1 -= 1;
                    const t = after + p1 / inc;
                    if (wave === 1) { step(2, t); if (p1 >= w) step(-2, after + (p1 - w) / inc); }
                    else if (wave === 2) ramp(8 * inc, t);
                    else step(-2, t);
                  }
                } else if (inc < 0) {
                  if (wave === 1 && p >= w && p1 < w) step(2, after + (p1 - w) / inc);
                  if (wave === 2 && p >= 0.5 && p1 < 0.5) ramp(8 * inc, after + (p1 - 0.5) / inc);
                  if (p1 < 0) {
                    p1 += 1;
                    const t = after + (p1 - 1) / inc;
                    if (wave === 1) { step(-2, t); if (p1 < w) step(2, after + (p1 - w) / inc); }
                    else if (wave === 2) ramp(-8 * inc, t);
                    else step(2, t);
                  }
                }
                return p1;
              };
              if (s > 0 && !(sp > 0)) { // hard sync: the phase starts over where the input crossed zero
                const al = s / (s - sp), px = walk(ph, inc * (1 - al), al);
                const v0 = naive(px), v1 = wave === 1 ? (inc >= 0 ? 1 : -1) : wave === 2 ? -1 : (inc >= 0 ? -1 : 1);
                step(v1 - v0, al);
                if (wave === 2) ramp((inc >= 0 ? 4 * inc : -4 * inc) - (px < 0.5 ? 4 * inc : -4 * inc), al);
                ph = walk(inc < 0 ? 1 : 0, inc * al, 0);
              } else ph = walk(ph, inc, 0);
              sp = s;
              d[i] = z + add[0];
              z = naive(ph) - LAG * (wave === 1 ? 0 : wave === 2 ? (ph < 0.5 ? 4 * inc : -4 * inc) : 2 * inc) + late[0] + add[1];
              late[0] = late[1] + add[2]; late[1] = add[3];
          }
            if (!(ph >= 0 && ph <= 1)) ph = 0;
            K[bi] = ph; K[bi + 1] = z; K[bi + 2] = sp;
            break;
          }
          case 'BPOLES': {
            const en = ends[ci]; if (!en) break;
            const q = im | 0, hz = B[q & 15], rs = B[(q >> 4) & 15], mo = B[(q >> 8) & 15], A = POLES[(q >> 12) & 7], Z = POLES[8 + ((q >> 15) & 7)];
            let s1 = K[bi], s2 = K[bi + 1], s3 = K[bi + 2], s4 = K[bi + 3], y = K[bi + 4];
            const drive = K[bi + 5], w = RPI / (2 * sr), top = 0.45 * sr, low = 0.0001 * sr;
            let G = cc[3], kf = cc[4];
            for (let i = 0; i < m; ++i) {
              let f = hz[i], r = rs[i], t2 = mo[i];
              if (!(f === cc[0] && r === cc[1] && sr === cc[2])) {
                cc[0] = f; cc[1] = r; cc[2] = sr;
                f = !(f >= low) ? low : f > top ? top : f;
                r = !(r >= 0) ? 0 : r > 1.2 ? 1.2 : r;
                const x = f * w, x2 = x * x, t = tanP(x * (0.5 + 0.4 * x2)), rho = (1 - t) / (1 + t), r2 = 1 + rho * rho;
                let xc = x / rho;
                if (xc > 1.2) xc = 1.2;
                const g = tanP(xc);
                G = cc[3] = g / (1 + g); kf = cc[4] = 1.15 * r * r2 * r2 / (1 + x2 * (0.48 - 0.81 * x2));
              }
              t2 = !(t2 >= 0) ? 0 : t2 > 1 ? 1 : t2;
              en.in(a[i] * drive); let z0 = 0, z1 = 0;
              const e0 = A[0] + (Z[0] - A[0]) * t2, e1 = A[1] + (Z[1] - A[1]) * t2, e2 = A[2] + (Z[2] - A[2]) * t2, e3 = A[3] + (Z[3] - A[3]) * t2, e4 = A[4] + (Z[4] - A[4]) * t2;
              for (let o2 = 0; o2 < 2; ++o2) {
                const x0 = en.bend(en.u[o2] - kf * (y + 0.5 * (y - en.before))); en.before = y;
                let v = (x0 - s1) * G;
                const y1 = v + s1; s1 = y1 + v;
                v = (y1 - s2) * G;
                const y2 = v + s2; s2 = y2 + v;
                v = (y2 - s3) * G;
                const y3 = v + s3; s3 = y3 + v;
                v = (y3 - s4) * G;
                y = v + s4; s4 = y + v;
                const z = e0 * x0 + e1 * y1 + e2 * y2 + e3 * y3 + e4 * y; if (o2) z1 = z; else z0 = z;
              }
              d[i] = en.out(z0, z1);
            }
            K[bi] = Math.abs(s1) < 1e-30 ? 0 : s1; K[bi + 1] = Math.abs(s2) < 1e-30 ? 0 : s2; K[bi + 2] = Math.abs(s3) < 1e-30 ? 0 : s3; K[bi + 3] = Math.abs(s4) < 1e-30 ? 0 : s4; K[bi + 4] = Math.abs(y) < 1e-30 ? 0 : y;
            break;
          }
          case 'BPHASER': {
            const q = im | 0, hz = B[q & 15], fb = B[(q >> 4) & 15], n = STAGES4[(q >> 8) & 3], half = n / 2, far = K[bi + 13], w = RPI / sr, top = 0.45 * sr, low = 0.0001 * sr;
            let y = K[bi + 12];
            for (let i = 0; i < m; ++i) {
              const f = hz[i];
              if (!(f === cc[0] && far === cc[1] && sr === cc[2])) {
                cc[0] = f; cc[1] = far; cc[2] = sr;
                for (let h = 0; h < 2; ++h) { let fh = h ? f * far : f; fh = !(fh >= low) ? low : fh > top ? top : fh; const g = tanP(fh * w); cc[3 + h] = g / (1 + g); }
              }
              let r = fb[i]; r = !(r >= -0.98) ? -0.98 : r > 0.98 ? 0.98 : r;
              let x = a[i] + r * tanhD(y);
              for (let j = 0; j < n; ++j) { const v = (x - K[bi + j]) * cc[j < half ? 3 : 4], lo = v + K[bi + j]; K[bi + j] = lo + v; x = 2 * lo - x; }
              d[i] = y = x;
            }
            flush(K, bi, 12); K[bi + 12] = Math.abs(y) < 1e-30 ? 0 : y;
            break;
          }
          case 'BRING': {
            const q = im | 0, hz = B[q & 15], fb = B[(q >> 4) & 15], me = ringN[ip], len = nring > 1 ? RING / 2 : RING, mask = len - 1, off = me * (RING / 2), buf = /** @type {Float32Array} */ (ring);
            let lp = K[bi], hx = K[bi + 1], hy = K[bi + 2], sum = 0, at = ringAt[me];
            const tone = K[bi + 5], late = tone > 1e-6 ? (1 - tone) / tone : 0, dc = 0.0013;
            let taps = false; for (let j = 0; j < 6; ++j) taps = taps || K[bi + 6 + j] !== 0;
            const read = (/** @type {number} */ back) => {
              const n0 = Math.floor(back), t = back - n0, p0 = buf[off + ((at - n0 + 1) & mask)], p1 = buf[off + ((at - n0) & mask)], p2 = buf[off + ((at - n0 - 1) & mask)], p3 = buf[off + ((at - n0 - 2) & mask)];
              return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
            };
            for (let i = 0; i < m; ++i) {
              const f = hz[i], far = f > 0 ? sr / f : len;
              let back = far - late; back = !(back >= 2) ? 2 : back > len - 4 ? len - 4 : back;
              const o2 = read(back);
              lp += tone * (o2 - lp); hy = (1 - dc) * (hy + lp - hx); hx = lp;
              let r = fb[i]; r = !(r >= -1.1) ? -1.1 : r > 1.1 ? 1.1 : r;
              if (taps) { sum = 0; for (let j = 0; j < 6; ++j) if (K[bi + 6 + j] !== 0) { const b2 = back * TAPS6[j]; sum += K[bi + 6 + j] * read(b2 < 2 ? 2 : b2); } }
              let v = f32(a[i] + tanhD(r * hy)); if (!(Math.abs(v) <= f32(1e30)) || Math.abs(v) < f32(1e-25)) v = 0;
              buf[off + (at & mask)] = v; at = (at + 1) & mask; d[i] = o2;
            }
            K[bi] = Math.abs(lp) < 1e-30 ? 0 : lp; K[bi + 1] = hx; K[bi + 2] = Math.abs(hy) < 1e-30 ? 0 : hy; K[bi + 3] = sum; ringAt[me] = at;
            break;
          }
          case 'BCHASE': {
            const q = im | 0, hz = B[q & 15], type = q >> 4, lag = K[bi + 6], reach = K[bi + 7];
            let ph = K[bi], s = K[bi + 1], st = K[bi + 2], in1 = K[bi + 3], own = K[bi + 4], sq = K[bi + 5], times = Math.floor(K[bi + 8] + 0.5); times = !(times >= 1) ? 1 : times > 32 ? 32 : times;
            const blep = (/** @type {number} */ p, /** @type {number} */ dt) => { if (p < dt) { const t = p / dt; return t + t - t * t - 1; } if (p > 1 - dt) { const t = (p - 1) / dt; return t * t + t + t + 1; } return 0; };
            for (let i = 0; i < m; ++i) {
              const was = in1, mine = own; in1 = a[i] > 0.02 ? 1 : a[i] < -0.02 ? 0 : in1; own = ph < 0.5 * times ? 1 : 0;
              const up = in1 > was, ours = own > mine; let err;
              if (type === 0) err = in1 !== own ? 1 : -1;
              else if (type === 1) { if (up) st += 1; if (ours) st -= 1; st = st > 1 ? 1 : st < -1 ? -1 : st; err = st; }
              else { if (up) st = 1; else if (ours) st = -1; err = st; }
              s += lag * (err - s);
              let inc = hz[i] * pow2(reach * (s + 0.1 * err)) / sr; inc = !(inc > 0) ? 0 : inc > 0.45 ? 0.45 : inc;
              const p = ph - Math.floor(ph), h = p < 0.5 ? p + 0.5 : p - 0.5;
              d[i] = 2 * p - 1 - blep(p, inc); sq = (p < 0.5 ? 1 : -1) + blep(p, inc) - blep(h, inc);
              ph += inc; if (ph >= times) ph -= times; if (!(ph >= 0 && ph < times)) ph = 0;
            }
            K[bi] = ph; K[bi + 1] = s; K[bi + 2] = st; K[bi + 3] = in1; K[bi + 4] = own; K[bi + 5] = sq;
            break;
          }
          case 'BLADDER': {
            const en = ends[ci]; if (!en) break;
            const q = im | 0, hz = B[q & 15], rs = B[(q >> 4) & 15];
            let s1 = K[bi], s2 = K[bi + 1], s3 = K[bi + 2], s4 = K[bi + 3], y = K[bi + 4];
            const drive = K[bi + 5], w = RPI / (2 * sr), top = 0.45 * sr, low = 0.0001 * sr;
            let G = cc[3], kf = cc[4];
            for (let i = 0; i < m; ++i) {
              let f = hz[i], r = rs[i];
              if (!(f === cc[0] && r === cc[1] && sr === cc[2])) {
                cc[0] = f; cc[1] = r; cc[2] = sr;
                f = !(f >= low) ? low : f > top ? top : f;
                r = !(r >= 0) ? 0 : r > 1.2 ? 1.2 : r;
                const x = f * w, x2 = x * x, t = tanP(x * (0.5 + 0.4 * x2)), rho = (1 - t) / (1 + t), r2 = 1 + rho * rho;
                let xc = x / rho;
                if (xc > 1.2) xc = 1.2;
                const g = tanP(xc);
                G = cc[3] = g / (1 + g); kf = cc[4] = 1.15 * r * r2 * r2 / (1 + x2 * (0.48 - 0.81 * x2));
              }
              en.in(a[i] * drive); let z0 = 0, z1 = 0;
              for (let o2 = 0; o2 < 2; ++o2) {
                const x0 = en.bend(en.u[o2] - kf * (y + 0.5 * (y - en.before))); en.before = y;
                let v = (x0 - s1) * G;
                const y1 = v + s1; s1 = y1 + v;
                v = (y1 - s2) * G;
                const y2 = v + s2; s2 = y2 + v;
                v = (y2 - s3) * G;
                const y3 = v + s3; s3 = y3 + v;
                v = (y3 - s4) * G;
                y = v + s4; s4 = y + v; if (o2) z1 = y; else z0 = y;
              }
              d[i] = en.out(z0, z1);
            }
            if (Math.abs(s1) < 1e-30) s1 = 0;
            if (Math.abs(s2) < 1e-30) s2 = 0;
            if (Math.abs(s3) < 1e-30) s3 = 0;
            if (Math.abs(s4) < 1e-30) s4 = 0;
            if (Math.abs(y) < 1e-30) y = 0;
            K[bi] = s1; K[bi + 1] = s2; K[bi + 2] = s3; K[bi + 3] = s4; K[bi + 4] = y;
            break;
          }
          case 'BFOLD': {
            const g = B[(im | 0) & 15], bias = K[bi + 1];
            let x0 = K[bi];
            for (let i = 0; i < m; ++i) {
              const x1 = a[i] * g[i] + bias, dx = x1 - x0;
              d[i] = Math.abs(dx) > 1e-6 ? (foldInt(x1) - foldInt(x0)) / dx : foldTri(0.5 * (x1 + x0));
              x0 = x1;
            }
            K[bi] = x0;
            break;
          }
          case 'BCLEAN': { const run = clean[ci], top = Math.abs(kb); if (run) for (let i = 0; i < m; ++i) d[i] = run(im, a[i], top); break; }
          case 'BLPG': {
            const q = im | 0, mode = (q >> 4) & 3, c = B[q & 15];
            let v = K[bi], s1 = K[bi + 1], s2 = K[bi + 2];
            const up = K[bi + 3], dn = K[bi + 4], hz = K[bi + 5], oct = K[bi + 6], w = RPI / sr, top = 0.45 * sr;
            let G = cc[4];
            for (let i = 0; i < m; ++i) {
              let t = c[i];
              t = !(t >= 0) ? 0 : t > 1 ? 1 : t;
              if (t > v) v += (t - v) * up;
              else v += (t - v) * dn * (0.25 + 1.5 * v);
              let y = a[i];
              if (mode !== 1) {
                if (!(v === cc[0] && hz === cc[1] && oct === cc[2] && sr === cc[3])) {
                  cc[0] = v; cc[1] = hz; cc[2] = oct; cc[3] = sr;
                  let f = hz * pow2((v - 1) * oct);
                  if (f > top) f = top;
                  const g = tanP(f * w);
                  G = cc[4] = g / (1 + g);
                }
                let e = (y - s1) * G;
                const y1 = e + s1; s1 = y1 + e;
                e = (y1 - s2) * G;
                y = e + s2; s2 = y + e;
              }
              d[i] = mode === 2 ? y : y * v;
            }
            if (v < 1e-12) v = 0;
            if (Math.abs(s1) < 1e-30) s1 = 0;
            if (Math.abs(s2) < 1e-30) s2 = 0;
            K[bi] = v; K[bi + 1] = s1; K[bi + 2] = s2;
            break;
          }
          case 'BFUNC': {
            const mode = im | 0, ri = K[bi + 3], fi = K[bi + 4], sk = K[bi + 5];
            let y = K[bi], st = K[bi + 1], tp = K[bi + 2];
            for (let i = 0; i < m; ++i) {
              const t = a[i], hi = t > 0.5;
              if (hi && !(tp > 0.5)) st = 1;
              else if (mode === 1 && st !== 1 && st !== 2) st = 1;
              tp = t;
              if (st === 1) {
                if (mode === 2 && !hi) st = 2;
                else { y += ri; if (!(y < 1)) { y = 1; if (mode !== 2) st = 2; } }
              } else if (st === 2) {
                y -= fi;
                if (!(y > 0)) { y = 0; st = mode === 1 ? 1 : 0; }
              }
              d[i] = sk === 0 ? y : y * (1 + sk) / (1 + sk * y);
            }
            K[bi] = y; K[bi + 1] = st; K[bi + 2] = tp;
            break;
          }
          case 'BSH': {
            const tr = B[(im | 0) & 15];
            let h = K[bi], tp = K[bi + 1];
            for (let i = 0; i < m; ++i) {
              const t = tr[i], x = a[i];
              if (t > 0.5 && !(tp > 0.5)) h = x;
              tp = t;
              d[i] = h;
            }
            K[bi] = h; K[bi + 1] = tp;
            break;
          }
          case 'BSTEP': {
            const pu = B[im & 15], rs = B[(im >> 4) & 15], n = ((im >> 8) & 15) + 1, once = (im & 4096) !== 0, play = K[bi + 6] | 0, timing = K[bi + 7];
            let ph = K[bi], lp = K[bi + 2], lr = K[bi + 3], at = K[bi + 4], pace = K[bi + 5], st = cl(K[bi + 1] | 0, 0, n - 1), first = 0;
            while (first < n - 1 && !((play >> first) & 1)) ++first;
            if (!((play >> first) & 1)) first = 0; // (none plays: it rests on the first)
            const next = () => { for (let s = st + 1; s < n; ++s) if ((play >> s) & 1) return s; return -1; };
            if (at < 0) { st = first; ph = 0; }
            for (let i = 0; i < m; ++i) {
              const p = pu[i], r = rs[i];
              if (r > 0.5 && !(lr > 0.5)) { st = first; ph = 0; }
              else if (p > 0.5 && !(lp > 0.5)) { const s = next(); st = s < 0 ? first : s; ph = 0; }
              lp = p; lr = r;
              if (at !== st) { at = st; pace = timing === 0 ? 1 : pow2(timing * K[bi + 8 + st]); }
              const inc0 = a[i] * pace, inc = !(inc0 > 0) ? 0 : inc0 > 0.5 ? 0.5 : inc0;
              d[i] = st + ph;
              ph += inc;
              if (ph >= 1) {
                const s = next();
                if (s < 0 && once) ph = 0.999999; // (it stays at the end of its last stage)
                else { ph -= 1; st = s < 0 ? first : s; }
              }
            }
            K[bi] = ph; K[bi + 1] = st; K[bi + 2] = lp; K[bi + 3] = lr; K[bi + 4] = at; K[bi + 5] = pace;
            break;
          }
          case 'BPICK': {
            const n = (im & 15) + 1;
            for (let i = 0; i < m; ++i) {
              const x = a[i], fl = Math.floor(x);
              if (im === 49) { d[i] = fl >= 0 && fl < 16 ? (Math.trunc(K[bi]) >> fl) & 1 : 0; continue; }
              if (im === 48) { d[i] = x - fl < 0.5 ? 1 : 0; continue; }
              if (im >= 32) { d[i] = fl === im - 32 ? 1 : 0; continue; }
              const s = !(fl > 0) ? 0 : fl > n - 1 ? n - 1 : fl, k = K[bi + s];
              d[i] = im < 16 ? k : k + (K[bi + (s + 1 < n ? s + 1 : 0)] - k) * (x - fl);
            }
            break;
          }
          case 'BSLEW': {
            const up = K[bi + 1], dn = K[bi + 2];
            let y = K[bi];
            for (let i = 0; i < m; ++i) {
              let dv = a[i] - y;
              if (dv > up) dv = up;
              else if (dv < -dn) dv = -dn;
              y += dv;
              d[i] = y;
            }
            K[bi] = y;
            break;
          }
          case 'BQUANT': {
            const q = im | 0, own = q & 0xFFF, mask = own ? own : scaleMask, key = own ? (q >> 12) % 12 : scaleKey;
            let lx = 0, ly = 0, have = false;
            for (let i = 0; i < m; ++i) {
              const x = a[i];
              if (!have || x !== lx) {
                const s = x * 12 - key;
                let c = Math.floor(s + 0.5);
                if (!(c >= -240)) c = -240;
                if (c > 240) c = 240;
                const n = c | 0, up = s >= c ? 1 : -1;
                let pick = n;
                for (let r = 0; r < 12; ++r) {
                  const n1 = n + up * r, n2 = n - up * r;
                  if ((mask >> (((n1 % 12) + 12) % 12)) & 1) { pick = n1; break; }
                  if ((mask >> (((n2 % 12) + 12) % 12)) & 1) { pick = n2; break; }
                }
                lx = x; ly = (pick + key) / 12; have = true;
              }
              d[i] = ly;
            }
            break;
          }
          case 'BAND': for (let i = 0; i < m; ++i) d[i] = a[i] > 0.5 && b[i] > 0.5 ? 1 : 0; break;
          case 'BOR': for (let i = 0; i < m; ++i) d[i] = a[i] > 0.5 || b[i] > 0.5 ? 1 : 0; break;
          case 'BGT': for (let i = 0; i < m; ++i) d[i] = a[i] > b[i] ? 1 : 0; break;
          case 'BDRIFT': { // (mode 1, an old oscillator's: K b+1 below -1.5, its pace fixed, four values; as the engine's)
            const c1 = K[bi + 1], old = c1 < -1.5, per = old ? 96000 : K[bi + 4], co = old ? 0.3 / 96000 : K[bi + 5];
            let sd = K[bi] >= 0 && K[bi] < 4294967296 ? K[bi] >>> 0 : 0, cnt = old ? (c1 < -2.5 ? -3 - c1 : -1) : c1, tg = K[bi + 2], y = K[bi + 3];
            if (cnt < 0) { sd = (sd ^ Math.imul(salt, 2654435761)) >>> 0; cnt = 0;
              if (old) { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; tg = (sd >>> 8) / (1 << 23) - 1; y = tg; cnt = per; } }
            for (let i = 0; i < m; ++i) {
              if (!(cnt > 0)) { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; tg = (sd >>> 8) / (1 << 23) - 1; cnt = per; }
              cnt -= 1;
              y += (tg - y) * co;
              d[i] = y;
            }
            K[bi] = sd; K[bi + 1] = old ? -3 - cnt : cnt; K[bi + 2] = tg; K[bi + 3] = y;
            break;
          }
          case 'KNOTE': K[kd] = im === 2 ? tNote : im !== 0 ? vel : gate; break;
          // ---- the second batch (49.5), as the engine's
          case 'DLOOP': {
            const l = L[im & 3], dl = B[(im >> 4) & 15], fb = K[bi + 1], dm = 1 - K[bi + 2], tapOut = (im >> 8) & 1;
            let z = K[bi];
            for (let i = 0; i < m; ++i) {
              const t = tap(l, dl[i], 0);
              z += (t - z) * dm;
              const v = a[i] + fb * z;
              lineWrite(l, v);
              d[i] = tapOut ? t : v;
            }
            K[bi] = Math.abs(z) < 1e-30 ? 0 : z;
            break;
          }
          case 'BCOMB': {
            const l = L[im & 3], hz = B[(im >> 4) & 15], mode = (im >> 8) & 3;
            let z = K[bi];
            const r = unit(K[bi + 1]), sh = unit(K[bi + 2]), top = l.buf.length - 3, mxs = 2 * sh - 1;
            const fb = mode === 2 ? (mxs < 0 ? -0.9 : 0.9) * r : (mode === 1 ? -0.985 : 0.985) * r;
            const dm = 1 - 0.92 * sh, mg = 1 / (1 + Math.abs(mxs)), og = Math.sqrt(1 - fb * fb * 0.9);
            let D = cc[1];
            for (let i = 0; i < m; ++i) {
              const f = hz[i];
              if (!(f === cc[0] && sr === cc[2])) {
                cc[0] = f; cc[2] = sr;
                const dd = mode === 1 ? sr / (2 * f) : sr / f;
                D = cc[1] = !(dd >= 1) ? 1 : dd > top ? top : dd;
              }
              const t = tap(l, D, 0), x = a[i];
              let v, out;
              if (mode === 2) { v = x + fb * t; out = (x + mxs * t) * mg; }
              else { z += (t - z) * dm; v = x + fb * tanhD(z); out = v * og; }
              lineWrite(l, Math.abs(v) < 1e-15 ? 0 : v);
              d[i] = out;
            }
            K[bi] = Math.abs(z) < 1e-30 ? 0 : z;
            break;
          }
          case 'BSVF': {
            const hz = B[im & 15], rs = B[(im >> 4) & 15], mode = (im >> 8) & 7, clean = (im >> 11) & 1;
            let s0 = K[bi], s1 = K[bi + 1];
            const sh = unit(K[bi + 2]), mg = 1 / (sh > 0.5 ? sh : 1 - sh), w = RPI / sr, top = 0.45 * sr, low = 0.0001 * sr;
            for (let i = 0; i < m; ++i) {
              let f = hz[i]; const r = rs[i];
              if (!(f === cc[0] && r === cc[1] && sr === cc[2])) {
                cc[0] = f; cc[1] = r; cc[2] = sr;
                f = !(f >= low) ? low : f > top ? top : f;
                const g = tanP(f * w), kk = 2 - 1.9 * unit(r), a1 = 1 / (1 + g * (g + kk));
                cc[3] = a1; cc[4] = g * a1; cc[5] = g * cc[4]; cc[6] = kk;
              }
              const x = a[i], v3 = x - s1, v1 = cc[3] * s0 + cc[4] * v3, v2 = s1 + cc[4] * s0 + cc[5] * v3;
              s0 = clean ? 2 * v1 - s0 : 2.5 * csatD((2 * v1 - s0) * 0.4); // (clean: the band state not clipped)
              s1 = 2 * v2 - s1;
              const lp = v2, bp = v1, hp = x - cc[6] * bp - lp;
              d[i] = mode === 0 ? lp : mode === 1 ? bp : mode === 2 ? hp : mode === 3 ? lp + hp : ((1 - sh) * lp + sh * hp) * mg;
            }
            K[bi] = Math.abs(s0) < 1e-30 ? 0 : s0;
            K[bi + 1] = Math.abs(s1) < 1e-30 ? 0 : s1;
            break;
          }
          case 'BDIODE': {
            const hz = B[im & 15], rs = B[(im >> 4) & 15];
            let z0 = K[bi], z1 = K[bi + 1], z2 = K[bi + 2], z3 = K[bi + 3], z4 = K[bi + 4];
            const thin = unit(K[bi + 5]), drive = K[bi + 6], w = RPI / sr, top = 0.45 * sr, low = 0.0001 * sr;
            let lf = 0, lr = 0, i1 = 0, i2 = 0, i3 = 0, i4 = 0, c1 = 0, c2 = 0, c3 = 0, o = 0, q8 = 0, q9 = 0, q10 = 0, q11 = 0, Gh = 0, Kh = 0, og = 0, iu = 0, have = false;
            for (let i = 0; i < m; ++i) {
              let f = hz[i]; const r = rs[i];
              if (!have || f !== lf || r !== lr) {
                lf = f; lr = r; have = true;
                f = !(f >= low) ? low : f > top ? top : f;
                const g = tanP(f * w), gd = g / 1.195, dg = 1 + 2 * gd;
                o = -gd;
                i1 = 1 / dg; c1 = o * i1;
                i2 = 1 / (dg - o * c1); c2 = o * i2;
                i3 = 1 / (dg - o * c2); c3 = o * i3;
                i4 = 1 / (1 + gd - o * c3);
                const r1 = gd * i1, r2 = -o * r1 * i2, r3 = -o * r2 * i3, r4 = -o * r3 * i4;
                q11 = r4; q10 = r3 - c3 * q11; q9 = r2 - c2 * q10; q8 = r1 - c1 * q9;
                const gh = g * 0.6 * thin;
                Gh = gh / (1 + gh); Kh = 18.4 * 1.04 * unit(r) * (1 - Gh); og = 1 + Kh * 0.35; iu = 1 / (1 + Kh * q11);
              }
              const p1 = z0 * i1, p2 = (z1 - o * p1) * i2, p3 = (z2 - o * p2) * i3, p4 = (z3 - o * p3) * i4;
              const s4 = p4, s3 = p3 - c3 * s4, s2 = p2 - c2 * s3, s1 = p1 - c1 * s2;
              const u = tanhD((a[i] * drive - Kh * (s4 - z4)) * iu);
              const y1 = s1 + u * q8, y2 = s2 + u * q9, y3 = s3 + u * q10, y4 = s4 + u * q11;
              z0 = 2 * y1 - z0; z1 = 2 * y2 - z1; z2 = 2 * y3 - z2; z3 = 2 * y4 - z3;
              const v = (y4 - z4) * Gh, yh = v + z4;
              z4 = yh + v;
              d[i] = y4 * og;
            }
            const zs = [z0, z1, z2, z3, z4];
            for (let q = 0; q < 5; ++q) K[bi + q] = Math.abs(zs[q]) < 1e-30 ? 0 : zs[q];
            break;
          }
          case 'BUP': {
            if (!im) {
              const x = Float64Array.from(a.subarray(0, m)); // (d may be a: twice as long)
              for (let i = 0; i < m; ++i) { d[2 * i] = hbPath(x[i], K, bi, 0); d[2 * i + 1] = hbPath(x[i], K, bi + 6, 1); }
              for (let q = 0; q < 12; ++q) if (Math.abs(K[bi + q]) < 1e-30) K[bi + q] = 0;
              break;
            }
            const s = /** @type {Float64Array} */ (rmem[ci]);
            if (im <= 2) { // (spec 74) x4, x8: half-bands in cascade
              let nn = m, /** @type {Float64Array} */ x = Float64Array.from(a.subarray(0, m));
              for (let st = 0; st <= im; ++st, nn *= 2) {
                const o = st === im ? d : new Float64Array(2 * nn);
                hbUp(s, 13 * st, x, nn, o); flush(s, 13 * st, 13);
                if (st < im) x = /** @type {Float64Array} */ (o);
              }
              break;
            }
            const four = im === 4; let k = 0; // (spec 74) /2, /4: every other sample (every fourth), on its place since the start
            for (let i = 0; i < m; ++i) {
              const c = tick + i; let v = a[i];
              if (c & 1) { s[12] = v; continue; }
              v = 0.5 * (hbPath(v, s, 0, 0) + hbPath(s[12], s, 6, 1));
              if (four) { if ((c >> 1) & 1) { s[25] = v; continue; } v = 0.5 * (hbPath(v, s, 13, 0) + hbPath(s[25], s, 19, 1)); }
              d[k++] = v;
            }
            flush(s, 0, 26); mlo = k;
            break;
          }
          case 'BDOWN': {
            if (!im) {
              for (let i = 0; i < m; ++i) {
                const e = a[2 * i], od = a[2 * i + 1];
                d[i] = 0.5 * (hbPath(e, K, bi, 0) + hbPath(K[bi + 12], K, bi + 6, 1));
                K[bi + 12] = od;
              }
              for (let q = 0; q < 13; ++q) if (Math.abs(K[bi + q]) < 1e-30) K[bi + q] = 0;
              break;
            }
            const s = /** @type {Float64Array} */ (rmem[ci]);
            if (im <= 2) { // (spec 74) x4, x8: down a half-band at a time, from the top
              let nn = m << (im + 1), /** @type {Float64Array} */ x = Float64Array.from(a.subarray(0, nn));
              for (let st = 0; st <= im; ++st) {
                nn /= 2;
                const o = st === im ? d : new Float64Array(nn);
                hbDown(s, 13 * st, x, nn, o); flush(s, 13 * st, 13);
                if (st < im) x = /** @type {Float64Array} */ (o);
              }
              break;
            }
            const four = im === 4, msk = four ? 3 : 1, nl = mlo, x = Float64Array.from(a.subarray(0, nl)); let k = 0; // (/2, /4: each sample made two or four, in turn)
            for (let i = 0; i < m; ++i) {
              const c = tick + i;
              if ((c & msk) === 0) {
                const v = k < nl ? x[k++] : 0;
                if (!four) { s[39] = hbPath(v, s, 0, 0); s[40] = hbPath(v, s, 6, 1); }
                else { const m0 = hbPath(v, s, 13, 0), m1 = hbPath(v, s, 19, 1); s[39] = hbPath(m0, s, 0, 0); s[40] = hbPath(m0, s, 6, 1); s[41] = hbPath(m1, s, 0, 0); s[42] = hbPath(m1, s, 6, 1); }
              }
              d[i] = s[39 + (c & msk)];
            }
            flush(s, 0, 26);
            break;
          }
          case 'TREAD': {
            const t = tables[im & 3], T = t.data, fr = t.frames, np = T.length, len = np / fr, mode = (im >> 4) & 3;
            for (let i = 0; i < m; ++i) {
              if (mode === 0) {
                let ph = a[i] - Math.floor(a[i]);
                if (!(ph >= 0 && ph < 1)) ph = 0;
                const xp = ph * len, yf = unit(b[i]) * (fr - 1);
                let p0 = Math.trunc(xp), f0 = Math.trunc(yf);
                if (p0 >= len) p0 = len - 1;
                if (f0 >= fr - 1) f0 = fr > 1 ? fr - 2 : 0;
                const p1 = p0 + 1 === len ? 0 : p0 + 1, f1 = fr > 1 ? f0 + 1 : 0, fx = xp - p0, fy = yf - f0, r0 = f0 * len, r1 = f1 * len;
                const v0 = T[r0 + p0] + (T[r0 + p1] - T[r0 + p0]) * fx, v1 = T[r1 + p0] + (T[r1 + p1] - T[r1 + p0]) * fx;
                d[i] = v0 + (v1 - v0) * fy;
              } else {
                let xp = a[i];
                if (mode === 2) { xp -= Math.floor(xp / np) * np; if (!(xp >= 0 && xp < np)) xp = 0; }
                if (!(xp >= 0 && xp <= np - 1)) { d[i] = 0; continue; }
                const p0 = Math.trunc(xp), p1 = p0 + 1 < np ? p0 + 1 : mode === 2 ? 0 : p0;
                d[i] = T[p0] + (T[p1] - T[p0]) * (xp - p0);
              }
            }
            break;
          }
          case 'BRECV': for (let i = 0; i < m; ++i) d[i] = 0; break; // (what a model makes is the engine's to say)
          case 'BSEND': if (im >= AUX_PORT) { const q = aux[im & 1]; for (let i = 0; i < m; ++i) q[i] += a[i]; auxed = true; } break; // (an AUX OUT with no group: into the main output)
          case 'BSIDE': for (let i = 0; i < m; ++i) d[i] = im ? (side ? 1 : 0) : side ? (+side[i0 + i] || 0) : 0; break;
          case 'BCLOCK': {
            const nb = mx(K[bi], 1 / 16), go = running || im === 0;
            const p0 = running ? pos16 + inc16 * i0 : K[bi + 3], st = go ? inc16 : 0, pos = p0 + st * (m - 1);
            for (let i = 0; i < m; ++i) { const c = (p0 + st * i) / (4 * nb); d[i] = im === 2 && (!running || c < 0) ? -1 : c - Math.floor(c); }
            K[bi + 1] = Math.floor(pos / (4 * nb)); K[bi + 2] = Math.floor(pos / 4); K[bi + 3] = go ? pos + inc16 : pos; break;
          }
          case 'VBANK': {
            const n = vn[ip], st = im >= 64 ? 2 : 1, s0 = vst[ip];
            const lo = cl(K[bi], 10, sr * 0.45), hi = cl(K[bi + 1], 10, sr * 0.45), q = cl(K[bi + 2], 0.1, 40);
            if (s0[0] !== lo || s0[1] !== hi || s0[2] !== q || s0[3] !== sr) {
              s0[0] = lo; s0[1] = hi; s0[2] = q; s0[3] = sr;
              for (let l = 0; l < n; ++l) {
                const hz = n > 1 ? lo * Math.pow(hi / lo, l / (n - 1)) : lo, w = 2 * Math.PI * hz / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al;
                if (centres && !captured) centres[di][l]=hz;
                s0[4 + 3 * l] = al / a0; s0[5 + 3 * l] = -2 * Math.cos(w) / a0; s0[6 + 3 * l] = (1 - al) / a0;
              }
            }
            const z0 = 4 + 3 * n;
            for (let l = 0; l < n; ++l) {
              const b0 = s0[4 + 3 * l], a1 = s0[5 + 3 * l], a2 = s0[6 + 3 * l], y = V[di][l]; let x = a;
              for (let g = 0; g < st; ++g) {
                const zi = z0 + (l * st + g) * 2; let z1 = s0[zi], z2 = s0[zi + 1];
                for (let i = 0; i < m; ++i) { const xi = x[i], yi = b0 * xi + z1; z1 = z2 - a1 * yi; z2 = -b0 * xi - a2 * yi; y[i] = yi; }
                s0[zi] = Number.isFinite(z1) ? z1 : 0; s0[zi + 1] = Number.isFinite(z2) ? z2 : 0; x = y;
              }
            }
            break;
          }
          case 'VENV': {
            if (centres && !captured) centres[di].set(centres[ai]);
            const e = vst[ip], up = K[bi], dn = K[bi + 1];
            for (let l = 0; l < vn[ip]; ++l) {
              const x = V[ai][l], y = V[di][l]; let v = e[l];
              for (let i = 0; i < m; ++i) { const ax = Math.abs(x[i]); v += (ax - v) * (ax > v ? up : dn); y[i] = v; }
              e[l] = Number.isFinite(v) && Math.abs(v) > 1e-30 ? v : 0;
            }
            break;
          }
          case 'VMUL':
            // The first input carries the sound, the second its gain.
            if (centres && !captured) centres[di].set(centres[ai]);
            for (let l = 0; l < vn[ip]; ++l) { const x = V[ai][l], w = V[bi][l], y = V[di][l]; for (let i = 0; i < m; ++i) y[i] = x[i] * w[i]; } break;
          case 'VROT': {
            const n = vn[ip], r = Math.round(K[bi]), sh = Number.isFinite(r) ? ((r % n) + n) % n : 0;
            if (centres && !captured) for (let l=0;l<n;l++) centres[di][l]=centres[ai][(l+sh)%n];
            for (let l = 0; l < n; ++l) V[di][l].set(V[ai][(l + sh) % n].subarray(0, m));
            break;
          }
          case 'VMIX': {
            const n = vn[ip];
            if (!im) { for (let i = 0; i < m; ++i) d[i] = 0; for (let l = 0; l < n; ++l) { const x = V[ai][l]; for (let i = 0; i < m; ++i) d[i] += x[i]; } break; }
            const dr = B[di + 1], g = vst[ip], tl = new Float64Array(m), tr = new Float64Array(m);
            for (let l = 0; l < n; ++l) {
              const pv = K[bi + l], pn = cl(Number.isFinite(pv) ? pv : 0, -1, 1), th = (pn + 1) * Math.PI / 4;
              const gl = Math.cos(th) * Math.SQRT2, gr = Math.sin(th) * Math.SQRT2, gl0 = g[2 * l], gr0 = g[2 * l + 1], dl = (gl - gl0) / m, dg = (gr - gr0) / m, x = V[ai][l];
              // Listen before the dry signal and high-pass are added.
              if (opt?.bandMeter || preview) {
                const lane=preview && centres && captured<preview.length ?
                  (preview.lanes[l]??={hz:centres[ai][l],left:new Float32Array(preview.length),right:new Float32Array(preview.length)}) : null;
                let pl=opt.bandMeter?.[0][l]||0, pr=opt.bandMeter?.[1][l]||0;
                for (let i=0;i<m;i++) {
                  const a=x[i]*(gl0+dl*(i+1)), b=x[i]*(gr0+dg*(i+1));
                  tl[i]+=a; tr[i]+=b;
                  pl=Math.max(pl,Math.abs(a)); pr=Math.max(pr,Math.abs(b));
                  if (lane && captured+i<lane.left.length) {
                    lane.left[captured+i]=a; lane.right[captured+i]=b;
                  }
                }
                if (opt.bandMeter) { opt.bandMeter[0][l]=pl; opt.bandMeter[1][l]=pr; }
              } else for (let i = 0; i < m; ++i) { tl[i] += x[i] * (gl0 + dl * (i + 1)); tr[i] += x[i] * (gr0 + dg * (i + 1)); }
              g[2 * l] = gl; g[2 * l + 1] = gr;
            }
            if (preview) captured+=m;
            for (let i = 0; i < m; ++i) { d[i] = tl[i]; dr[i] = tr[i]; }
            break;
          }
          case 'VLANE': { const x = V[ai][im]; for (let i = 0; i < m; ++i) d[i] = x[i]; break; }
          default: if (fm && FR.isFrameOp(String(name))) FR.run(fm, ci, String(name), di, ai, bi, im, B, K, m); break; // (49.6)
        }
        if (fl) { if (o[5]) { if (o[1] === 'W') K[kd] = f32(K[kd]); } else if (d) for (let i = 0, mf = name === 'BUP' ? (!im ? 2 * m : im <= 2 ? m << (im + 1) : mlo) : m; i < mf; ++i) d[i] = f32(d[i]); }
    };
    const aux = [new Float64Array(CHUNK), new Float64Array(CHUNK)]; let auxed = false;
    const run = (inL, inR, p, bpm = 120, pos16 = 0, inc16 = 0) => {
      const n = inL.length, outL = new Float32Array(n), outR = new Float32Array(n);
      if (!ok) return { L: outL, R: outR };
      renderLength = n;
      for (let i0 = 0; i0 < n; i0 += chunk) {
        const m0 = Math.min(chunk, n - i0);
        for (let q = 0; q < NKNOB; ++q) K[q < 4 ? q : KP5 + q - 4] = f32(f32(Math.min(100, Math.max(0, q >= 4 && p[q] == null ? 50 : +p[q] || 0))) / 100); // (P5..P16 not given: 50, as a slot's)
        K[4] = srate; K[5] = bpm; K[6] = 1 / srate; K[7] = pos16 + inc16 * i0;
        for (let i = 0; i < m0; ++i) { B[0][i] = f32(inL[i0 + i]); B[1][i] = f32(inR[i0 + i]); }
        if (fm) FR.chunk(fm); // (49.6: last chunk's spectra no longer new)
        for (let ci = 0; ci < code.length; ++ci) {
          const rg = regions[ci];
          if (rg) { // (version 4) a SAMPLE region, a sample at a time: its registers copied into RB, run, copied out
            const Bm = B, os = osf[ci], mr = os === 0 ? m0 : os <= 3 ? m0 << os : mlo; // (spec 74: inside an UP, its samples)
            inReg = true;
            for (let i = 0; i < mr; ++i) {
              for (const q of rg.in) RB[q][0] = Bm[q][i];
              B = RB;
              for (let cj = ci + 1; cj < rg.end; ++cj) step(cj, 1, i0 + i, bpm, pos16, inc16);
              B = Bm;
              for (const q of rg.out) Bm[q][i] = RB[q][0];
            }
            inReg = false;
            ci = rg.end;
            continue;
          }
          step(ci, m0, i0, bpm, pos16, inc16);
        }
        for (let i = 0; i < m0; ++i) { outL[i0 + i] = B[0][i]; outR[i0 + i] = B[1][i]; }
        if (auxed) { for (let i = 0; i < m0; ++i) { outL[i0 + i] += aux[0][i]; outR[i0 + i] += aux[1][i]; } aux[0].fill(0); aux[1].fill(0); auxed = false; }
        tick = (tick + m0) & 7;
      }
      if ((since += n) < CHUNK) return { L: outL, R: outR }; // (looked at once a chunk's worth has run: a voice, a sample a call, every 64th)
      since = 0;
      for (let i = KIN; i < NK; ++i) if (!Number.isFinite(K[i])) K[i] = 0;
      for (const q of Q) if (!Number.isFinite(q.z1[0] + q.z1[1] + q.z2[0] + q.z2[1])) { q.z1 = [0, 0]; q.z2 = [0, 0]; }
      for (const v of vst) for (let i = 0; i < v.length; ++i) if (!Number.isFinite(v[i])) v[i] = 0; // (49.4: the vectors' memory)
      for (const r of RB) if (!Number.isFinite(r[0])) r[0] = 0; // (version 4: a region's feedback)
      for (const r of rmem) if (r) for (let i = 0; i < r.length; ++i) if (!Number.isFinite(r[i])) r[i] = 0; // (spec 74: the rates' half-bands)
      return { L: outL, R: outR };
    };
    /** (THE RACKS) the voice's key from here on: its gate (1 held, 0 let go) and velocity, as the engine's Machine::setNote */
    const note = (/** @type {number} */ g, /** @type {number} */ v) => { gate = +g; vel = +v; };
    /** (49.4) the KEY for the next run (mono, as long as its input; null: none), as Machine::setSide; the track's newest
     * note (KNOTE 2) and whether the song plays (BCLOCK), as Machine::setTrack */
    const setSide = (/** @type {ArrayLike<number> | null} */ s) => { side = s || null; };
    const setTrack = (/** @type {number} */ nt, /** @type {boolean} */ r) => { tNote = +nt; running = !!r; };
    return { ok, latency, run, note, setSide, setTrack };
  }

  // ---------------------------------------------------------------- VOICE DESIGN (section 49): a wave of your own
  // A voice design is a DSP-88 patch run over one cycle: IN's L and R are the cycle's phase, 0 to 1 across 256 points
  // (the rate is 256, so an LFO at 3 Hz is the third harmonic, and a filter's Hz is a harmonic), KNOB 1 is SHAPE (0 to 1
  // along the frames), KNOBs 2 to 4 the design's three settings, and OUT's L the wave. It is printed into a wavetable
  // set of the song's (16 frames along SHAPE when the patch reads KNOB 1, else one) that a TABLE operator plays: run
  // twice a frame from silence and the second cycle kept (a filter or a delay settled), its average taken out, and the
  // set scaled so its loudest point is full. The engine plays the set; the program is kept to print it again.
  const VOICE_PTS = 256, VOICE_FRAMES = 16;
  /** does a graph read KNOB 1 (SHAPE)? */
  const readsShape = g => !!(g && (g.cube || (g.nodes || []).some(n => n.type === 'KNOB' && [0, 16].includes(Math.round(+((n.p || {}).knob || 0))))));
  /** has a program a loop a sample long: a value read before the KLAST that writes it (compile: a rack's cable that closes one) */
  const looped = prog => prog.code.some((c, i) => c[0] === 'KLAST' && prog.code.slice(0, i).some(q => [1, 2, 3].some(j => q[j] === c[1] && OPS[IDX[q[0]]][j] === 'K')));
  /** a machine run a sample a call, as the engine runs a voice */
  const one = m => (l, r, p) => { const L = new Float32Array(l.length), R = new Float32Array(l.length); for (let i = 0; i < l.length; ++i) { const o = m.run(l.subarray(i, i + 1), r.subarray(i, i + 1), p); L[i] = o.L[0]; R[i] = o.R[0]; } return { L, R }; };
  /** a voice run for each of its frames, both cycles and both sides. Its loudness on the left and on the right and its
   * print are all read from the same runs, one after another, so the last voice's are kept (by its code, which is made new
   * by each compile and never written to) */
  let ranFor = /** @type {any} */ (null);
  const SETTLED = 8; // (cycles before the print of a design with a filter in it: one tuned low rings for a few)
  function voiceRuns(prog, shape, knobs, rack) {
    const nf = shape ? VOICE_FRAMES : 1, N = VOICE_PTS, k = knobs || [50, 50, 50], as = [nf, prog.mc, k[0], k[1], k[2], JSON.stringify(prog.lines), JSON.stringify(prog.init), !!rack].join('|');
    if (ranFor && ranFor.code === prog.code && ranFor.tables === prog.tables && ranFor.as === as) return ranFor.runs;
    const loop = looped(prog), len = (!rack && prog.code.some(c => /^Q/.test(c[0])) ? SETTLED : 2) * N, ph = new Float32Array(len); for (let i = 0; i < len; ++i) ph[i] = (i % N) / N;
    const runs = Array.from({ length: nf }, (_, f) => { const m = machine(prog, N, rack ? { floor: 10 } : undefined), r = (loop ? one(m) : m.run)(ph, ph, [nf > 1 ? f / (nf - 1) * 100 : 0, k[0], k[1], k[2]]); return { L: r.L.slice(-2 * N), R: r.R.slice(-2 * N) }; });
    ranFor = { code: prog.code, tables: prog.tables, as, runs }; return runs;
  }
  /** a voice design's frames: an array of Float32Array(256), each -1..1 */
  function voiceFrames(prog, shape, knobs, raw, side, rack) {
    const N = VOICE_PTS, runs = voiceRuns(prog, shape, knobs, rack), nf = runs.length, out = [];
    for (let f = 0; f < nf; ++f) {
      const r = runs[f], w = r[side === 'R' ? 'R' : 'L'].slice(N); if (prog.wide && !side) for (let i = 0; i < N; ++i) w[i] = (w[i] + r.R[N + i]) / 2; // (the print is one side: the middle)
      let mean = 0; for (let i = 0; i < N; ++i) mean += Number.isFinite(w[i]) ? w[i] : 0; mean /= N;
      for (let i = 0; i < N; ++i) w[i] = Number.isFinite(w[i]) ? w[i] - mean : 0;
      out.push(w);
    }
    if (raw) return out;
    const peak = peakOf(out);
    if (peak > 1e-9) for (const w of out) for (let i = 0; i < N; ++i) w[i] /= peak;
    return out;
  }
  /** @param {Float32Array[]} fs */
  const peakOf = fs => { let peak = 0; for (const w of fs) for (let i = 0; i < w.length; ++i) peak = Math.max(peak, Math.abs(w[i])); return peak; };
  /** (52, LIVE) the gain the print scales a design by (its loudest point full), for the engine to play it LIVE as loud */
  // (RACK: a rack of modules is levelled by its first two cycles with no filter under the tenth harmonic, which every rack's LEVEL was set against)
  const voiceGain = (prog, shape, knobs, rack) => { const p = Math.max(...(prog.wide ? ['L', 'R'] : ['L']).map(s => peakOf(voiceFrames(prog, shape, knobs, true, s, rack)))); return p > 1e-9 ? 1 / p : 1; };
  // ---- THE BLOCKS (roadmap 4): a sound to hear each block by. A test sound (four plucked saw notes, a click on each)
  // through a small patch round the block, rendered here by the interpreter (machine): no engine, no track touched.
  // [id, type, params] and [from, out, to, in]; the block is 'b'. NATIVE has none (its C++ is the engine's)
  const DEMO_SECS = 2;
  /** @param {[string, string, Record<string, number>?][]} nodes @param {[string, string | number, string, string | number][]} wires */
  const DG = (nodes, wires) => ({ knobs: ['K1', 'K2', 'K3', 'K4'], defaults: [50, 50, 50, 50],
    nodes: /** @type {[string, string, Record<string, number>?][]} */ ([['in', 'IN'], ['out', 'OUT']]).concat(nodes).map(([id, type, p], i) => ({ id, type, x: 30 + 120 * i, y: 150, p: Object.assign({}, p || {}) })),
    wires: wires.map(([from, out, to, inp]) => ({ from, out, to, in: inp })) });
  /** the block's own patch: through it, or (a control) steering a filter the test sound goes through @param {string} type */
  function demo(type) {
    const d = NODES[type]; if (!d || type === 'NATIVE' || type === 'BLOCK') return null;
    const thru = (/** @type {Record<string, number>} */ p) => DG([['b', type, p]], [['in', 'L', 'b', 0], ['b', 0, 'out', 'L'], ['b', 0, 'out', 'R']]);
    const steer = (/** @type {[string, string, Record<string, number>?][]} */ ctl, /** @type {[string, string | number, string, string | number][]} */ w) => DG(ctl.concat([['f', 'LOWPASS', { q: 4 }]]),
      w.concat([['in', 'L', 'f', 'in'], ['f', 0, 'out', 'L'], ['f', 0, 'out', 'R']]));
    switch (type) {
      case 'IN': case 'OUT': return DG([], [['in', 'L', 'out', 'L'], ['in', 'R', 'out', 'R']]);
      case 'LFO': return DG([['b', 'LFO', { hz: 220, depth: 0.4 }]], [['b', 0, 'out', 'L'], ['b', 0, 'out', 'R']]);
      case 'NOISE': return DG([['b', 'NOISE'], ['g', 'GAIN', { amt: 0.25 }]], [['b', 0, 'g', 'in'], ['g', 0, 'out', 'L'], ['g', 0, 'out', 'R']]);
      case 'ADD': return DG([['o', 'LFO', { hz: 330, depth: 0.2 }], ['b', 'ADD']], [['in', 'L', 'b', 'a'], ['o', 0, 'b', 'b'], ['b', 0, 'out', 'L'], ['b', 0, 'out', 'R']]);
      case 'MULT': return DG([['o', 'LFO', { hz: 6, depth: 1 }], ['b', 'MULT']], [['in', 'L', 'b', 'a'], ['o', 0, 'b', 'b'], ['b', 0, 'out', 'L'], ['b', 0, 'out', 'R']]);
      case 'MIX': return DG([['n', 'NOISE'], ['b', 'MIX', { x: 0.3 }]], [['in', 'L', 'b', 'a'], ['n', 0, 'b', 'b'], ['b', 0, 'out', 'L'], ['b', 0, 'out', 'R']]);
      case 'DELAY': return DG([['b', 'DELAY', { secs: 0.18, max: 1 }], ['g', 'GAIN', { amt: 0.6 }], ['a', 'ADD']], [['in', 'L', 'b', 'in'], ['b', 0, 'g', 'in'], ['in', 'L', 'a', 'a'], ['g', 0, 'a', 'b'], ['a', 0, 'out', 'L'], ['a', 0, 'out', 'R']]);
      case 'GAIN': return thru({ amt: 0.5 });
      case 'PAIR': return DG([['b', 'PAIR']], [['in', 'L', 'b', 0], ['b', 0, 'out', 'L'], ['b', 1, 'out', 'R']]);
      case 'PAN': return DG([['o', 'LFO', { hz: 1, depth: 1 }], ['b', 'PAN']], [['in', 'L', 'b', 'in'], ['o', 0, 'b', 'cv'], ['b', 0, 'out', 'L'], ['b', 1, 'out', 'R']]);
      case 'Z1': return DG([['a', 'ADD'], ['g', 'GAIN', { amt: -0.9 }], ['b', 'Z1'], ['h', 'GAIN', { amt: 0.2 }]], // (a loop a sample long: a one-pole high-pass, the test sound made thin)
        [['in', 'L', 'a', 'a'], ['a', 0, 'g', 'in'], ['g', 0, 'b', 'in'], ['b', 0, 'a', 'b'], ['a', 0, 'h', 'in'], ['h', 0, 'out', 'L'], ['h', 0, 'out', 'R']]);
      case 'DRIVE': return thru({ drive: 8 });
      case 'CLIP': return thru({ level: 0.15 });
      case 'SINE': return DG([['g', 'GAIN', { amt: 2 }], ['b', 'SINE'], ['h', 'GAIN', { amt: 0.4 }]], [['in', 'L', 'g', 'in'], ['g', 0, 'b', 'in'], ['b', 0, 'h', 'in'], ['h', 0, 'out', 'L'], ['h', 0, 'out', 'R']]);
      case 'LOWPASS': return thru({ hz: 600, q: 4 });
      case 'HIGHPASS': return thru({ hz: 1500, q: 2 });
      case 'BANDPASS': return thru({ hz: 800, q: 3 });
      case 'FOLLOW': case 'SMOOTH': return DG([['b', type, { ms: type === 'FOLLOW' ? 30 : 2 }], ['o', 'LFO', { hz: 220, depth: 1 }], ['m', 'MULT']],
        type === 'FOLLOW' ? [['in', 'L', 'b', 'in'], ['b', 0, 'm', 'a'], ['o', 0, 'm', 'b'], ['m', 0, 'out', 'L'], ['m', 0, 'out', 'R']] : [['in', 'L', 'b', 'in'], ['b', 0, 'out', 'L'], ['b', 0, 'out', 'R']]);
      case 'KNOB': return steer([['b', 'KNOB', { knob: 0, lo: 200, hi: 4000 }]], [['b', 0, 'f', 'hz']]);
      case 'NUMBER': return steer([['b', 'NUMBER', { v: 400 }]], [['b', 0, 'f', 'hz']]);
      case 'C+': return steer([['b', 'C+', { a: 300, b: 500 }]], [['b', 0, 'f', 'hz']]);
      case 'Cx': return steer([['b', 'Cx', { a: 300, b: 4 }]], [['b', 0, 'f', 'hz']]);
      case 'C/': return steer([['b', 'C/', { a: 4000, b: 4 }]], [['b', 0, 'f', 'hz']]);
      case 'HERTZ': return steer([['b', 'HERTZ', { hz: 400 }]], [['b', 0, 'f', 'hz']]);
      case 'BEATS': return DG([['b', 'BEATS', { beats: 0.5 }], ['d', 'DELAY', { max: 1 }], ['g', 'GAIN', { amt: 0.6 }], ['a', 'ADD']],
        [['b', 0, 'd', 'secs'], ['in', 'L', 'd', 'in'], ['d', 0, 'g', 'in'], ['in', 'L', 'a', 'a'], ['g', 0, 'a', 'b'], ['a', 0, 'out', 'L'], ['a', 0, 'out', 'R']]);
      case 'CONTROL': return steer([['e', 'FOLLOW', { ms: 40 }], ['b', 'CONTROL'], ['x', 'Cx', { b: 6000 }]], [['in', 'L', 'e', 'in'], ['e', 0, 'b', 'in'], ['b', 0, 'x', 'a'], ['x', 0, 'f', 'hz']]);
      // THE RACKS' blocks: an oscillator heard as itself; a filter, a folder and a gate on the test sound; a control
      // block playing an oscillator's pitch or opening a gate
      case 'VCO': return DG([['b', 'VCO', { hz: 110 }], ['g', 'GAIN', { amt: 0.3 }]], [['b', 'saw', 'g', 'in'], ['g', 0, 'out', 'L'], ['g', 0, 'out', 'R']]);
      case 'LADDER': return DG([['e', 'FUNC', { mode: 1, rise: 0.25, fall: 0.25 }], ['k', 'NUMBER', { v: 3000 }], ['x', 'MULT'], ['c', 'NUMBER', { v: 150 }], ['a', 'ADD'], ['b', 'LADDER', { res: 0.8 }]],
        [['e', 0, 'x', 'a'], ['k', 0, 'x', 'b'], ['x', 0, 'a', 'a'], ['c', 0, 'a', 'b'], ['a', 0, 'b', 'hz'], ['in', 'L', 'b', 'in'], ['b', 0, 'out', 'L'], ['b', 0, 'out', 'R']]);
      case 'SVF': case 'DIODE': return DG([['e', 'FUNC', { mode: 1, rise: 0.25, fall: 0.25 }], ['k', 'NUMBER', { v: 3000 }], ['x', 'MULT'], ['c', 'NUMBER', { v: 150 }], ['a', 'ADD'], ['b', type, { res: 0.8 }]],
        [['e', 0, 'x', 'a'], ['k', 0, 'x', 'b'], ['x', 0, 'a', 'a'], ['c', 0, 'a', 'b'], ['a', 0, 'b', 'hz'], ['in', 'L', 'b', 'in'], ['b', 0, 'out', 'L'], ['b', 0, 'out', 'R']]);
      case 'COMB': return DG([['b', 'COMB', { hz: 220, res: 0.8 }], ['g', 'GAIN', { amt: 0.5 }]], [['in', 'L', 'b', 'in'], ['b', 0, 'g', 'in'], ['g', 0, 'out', 'L'], ['g', 0, 'out', 'R']]);
      case 'FOLD': return DG([['e', 'FUNC', { mode: 1, rise: 0.5, fall: 0.5 }], ['x', 'GAIN', { amt: 8 }], ['c', 'NUMBER', { v: 1 }], ['a', 'ADD'], ['b', 'FOLD'], ['g', 'GAIN', { amt: 0.4 }]],
        [['e', 0, 'x', 'in'], ['x', 0, 'a', 'a'], ['c', 0, 'a', 'b'], ['a', 0, 'b', 'fold'], ['in', 'L', 'b', 'in'], ['b', 0, 'g', 'in'], ['g', 0, 'out', 'L'], ['g', 0, 'out', 'R']]);
      case 'LPG': return DG([['v', 'VCO', { hz: 220 }], ['e', 'FUNC', { mode: 1, rise: 0.005, fall: 0.245 }], ['q', 'GREATER'], ['h', 'NUMBER', { v: 0.5 }], ['b', 'LPG', { fall: 150 }], ['g', 'GAIN', { amt: 0.5 }]],
        [['e', 0, 'q', 'a'], ['h', 0, 'q', 'b'], ['q', 0, 'b', 'ctl'], ['v', 'saw', 'b', 'in'], ['b', 0, 'g', 'in'], ['g', 0, 'out', 'L'], ['g', 0, 'out', 'R']]);
      case 'FUNC': return DG([['v', 'VCO', { hz: 165 }], ['b', 'FUNC', { mode: 1, rise: 0.01, fall: 0.24, shape: -0.5 }], ['m', 'MULT'], ['g', 'GAIN', { amt: 0.4 }]],
        [['v', 'saw', 'm', 'a'], ['b', 0, 'm', 'b'], ['m', 0, 'g', 'in'], ['g', 0, 'out', 'L'], ['g', 0, 'out', 'R']]);
      case 'SH': case 'SLEW': case 'QUANT': { // a random pitch four times a second: held; then glided; then moved onto a scale
        const tail = /** @type {[string, string | number, string, string | number][]} */ ([['b', 0, 'v', 'pitch'], ['v', 'saw', 'g', 'in'], ['g', 0, 'out', 'L'], ['g', 0, 'out', 'R']]);
        const src = /** @type {[string, string, Record<string, number>?][]} */ ([['n', 'NOISE'], ['c', 'FUNC', { mode: 1, rise: 0.125, fall: 0.125 }], ['v', 'VCO', { hz: 220 }], ['g', 'GAIN', { amt: 0.3 }]]);
        if (type === 'SH') return DG(src.concat([['b', 'SH']]), tail.concat([['n', 0, 'b', 'in'], ['c', 0, 'b', 'trig']]));
        return DG(src.concat([['s', 'SH'], ['b', type, type === 'SLEW' ? { up: 0.15, down: 0.15 } : { scale: 1 | 8 | 32 | 128 | 1024 }]]), tail.concat([['n', 0, 's', 'in'], ['c', 0, 's', 'trig'], ['s', 0, 'b', 'in']]));
      }
      // (two slow triangles, one every tenth of a second, one every quarter, as the gates: the test sound let through by them)
      case 'AND': case 'OR': case 'GREATER': return DG([['p', 'FUNC', { mode: 1, rise: 0.05, fall: 0.05 }], ['q', 'FUNC', { mode: 1, rise: 0.125, fall: 0.125 }], ['b', type], ['m', 'MULT']],
        [['p', 0, 'b', 'a'], ['q', 0, 'b', 'b'], ['in', 'L', 'm', 'a'], ['b', 0, 'm', 'b'], ['m', 0, 'out', 'L'], ['m', 0, 'out', 'R']]);
      // (a sequencer eight stages a second, a tune in its row; and a gate a stage letting the test sound through)
      case 'STEPS': case 'ROW': return DG([['s', 'STEPS', { hz: 8, v1: 0, v2: 0.583, v3: 1, v4: 0.25, v5: 0, v6: 0.833, v7: 0.417, v8: 1.25 }], ['w', 'ROW', { v1: 0, v2: 1, v3: 0.583, v4: 0, v5: 0.25, v6: 1.25, v7: 1, v8: 0.583 }], ['v', 'VCO', { hz: 220 }], ['g', 'GAIN', { amt: 0.3 }]],
        [['s', 'at', 'w', 'at'], type === 'ROW' ? ['w', 'v', 'v', 'pitch'] : ['s', 'v', 'v', 'pitch'], ['v', 'saw', 'g', 'in'], ['g', 0, 'out', 'L'], ['g', 0, 'out', 'R']]);
      case 'STAGE': return DG([['s', 'STEPS', { hz: 8, stages: 4 }], ['b', 'STAGE', { stage: 1 }], ['m', 'MULT']], [['s', 'at', 'b', 'at'], ['in', 'L', 'm', 'a'], ['b', 0, 'm', 'b'], ['m', 0, 'out', 'L'], ['m', 0, 'out', 'R']]);
      case 'DRIFT': return DG([['b', 'DRIFT', { rate: 3, depth: 0.25 }], ['v', 'VCO', { hz: 220 }], ['g', 'GAIN', { amt: 0.3 }]], [['b', 0, 'v', 'pitch'], ['v', 'saw', 'g', 'in'], ['g', 0, 'out', 'L'], ['g', 0, 'out', 'R']]);
      case 'RAMP': return DG([['b', 'RAMP', { hz: 220 }], ['s', 'SINE'], ['g', 'GAIN', { amt: 0.4 }]], [['b', 0, 's', 'in'], ['s', 0, 'g', 'in'], ['g', 0, 'out', 'L'], ['g', 0, 'out', 'R']]);
      case 'TAPE': return DG([['b', 'TAPE', { t1: 0.12, t2: 0.31, max: 1 }], ['m', 'ADD'], ['g', 'GAIN', { amt: 0.5 }], ['a', 'ADD']], [['in', 'L', 'b', 'in'], ['b', 'h1', 'm', 'a'], ['b', 'h2', 'm', 'b'], ['m', 0, 'g', 'in'], ['in', 'L', 'a', 'a'], ['g', 0, 'a', 'b'], ['a', 0, 'out', 'L'], ['a', 0, 'out', 'R']]);
      // (49.6) a spectral node between an FFT and an IFFT; MORPH and VOCODE between the left and a noise
      case 'FFT': case 'IFFT': return DG([['a', 'FFT'], ['z', 'IFFT']], [['in', 'L', 'a', 'in'], ['a', 0, 'z', 'spec'], ['z', 0, 'out', 'L'], ['z', 0, 'out', 'R']]);
      case 'FREEZE': case 'BLUR': case 'SHIFT': case 'KEEP': case 'ROBOT': case 'BINS': case 'CURVE': {
        const p = /** @type {Record<string, number>} */ ({ FREEZE: { hold: 0 }, BLUR: { amt: 0.97 }, SHIFT: { bins: 12 }, KEEP: { n: 8 }, ROBOT: {}, BINS: { lo: 300, hi: 1500, stop: 0 }, CURVE: {} }[type]);
        const w = /** @type {[string, string | number, string, string | number][]} */ ([['in', 'L', 'a', 'in'], ['a', 0, 'b', 'spec'], ['b', 0, 'z', 'spec'], ['z', 0, 'out', 'L'], ['z', 0, 'out', 'R']]);
        if (type === 'CURVE') w.push(['in', 'L', 'b', 'curve']);
        return DG([['a', 'FFT'], ['b', type, p], ['z', 'IFFT']], w);
      }
      case 'MORPH': case 'VOCODE': return DG([['n', 'NOISE'], ['a', 'FFT'], ['c', 'FFT'], ['b', type], ['z', 'IFFT'], ['g', 'GAIN', { amt: 0.5 }]],
        [['in', 'L', 'a', 'in'], ['n', 0, 'c', 'in'], [type === 'MORPH' ? 'a' : 'c', 0, 'b', 0], [type === 'MORPH' ? 'c' : 'a', 0, 'b', 1], ['b', 0, 'z', 'spec'], ['z', 0, 'g', 'in'], ['g', 0, 'out', 'L'], ['g', 0, 'out', 'R']]);
      case 'CONV': return thru({ ir: 0, ms: 50 });
      default: return d.ins.length && d.ins[0][1] === 'a' && d.outs.length ? thru({}) : null;
    }
  }
  /** the test sound: four plucked saw notes, A2 E3 C3 A3, half a second each, a click on each @param {number} sr */
  function testSound(sr) {
    const n = Math.round(DEMO_SECS * sr), x = new Float32Array(n), notes = [110, 164.81, 130.81, 220]; let seed = 7, ph = 0;
    for (let i = 0; i < n; ++i) { const k = Math.min(3, Math.floor(i / (sr / 2))), t = i / sr - k / 2; ph = (ph + notes[k] / sr) % 1;
      seed = (seed * 1103515245 + 12345) >>> 0; const click = t < 0.004 ? ((seed >>> 8) / 8388608 - 1) * 0.5 : 0;
      x[i] = (0.5 * (2 * ph - 1) + click) * Math.exp(-t * 4); }
    return x;
  }
  /** the block's sound: { L, R } for DEMO_SECS at sr, or null (none for it, or it does not compile) @param {string} type @param {number} sr */
  function demoSound(type, sr) {
    const g = demo(type); if (!g) return null;
    const c = compile(g, 'HEAR ' + type); if (!c.ok || !c.prog) return null;
    const x = testSound(sr), r = machine(c.prog, sr).run(x, x, [50, 50, 50, 50], 120, 0, 0);
    let peak = 0; for (const ch of [r.L, r.R]) for (let i = 0; i < ch.length; ++i) { if (!Number.isFinite(ch[i])) ch[i] = 0; peak = Math.max(peak, Math.abs(ch[i])); }
    if (peak > 0.9) for (const ch of [r.L, r.R]) for (let i = 0; i < ch.length; ++i) ch[i] *= 0.9 / peak;
    return { L: Float32Array.from(r.L), R: Float32Array.from(r.R) };
  }
  // Filled by micro-voices.js from the editable designs in ui/spl/voices.
  /** @type {Record<string, { about: string; graph: MicroGraph }>} */
  const VOICES = {};

  window.S88Micro = { testSound, AUX_OUTS, auxPairs, auxWide, patch, halfBand:Object.freeze(HB), knobRange, butterOf, ellipticOf, RATES, ratePrice, VERSION, CHUNK, NBUF, NK, NK1, NK3, nkOf, KIN, KP5, NKNOB, isInput, kName, linePrice, blockAccess, MAXLIVE, REGION_STEP, NBQ, NLINE, LINE_SECS, LINE_FREE, NTAB, TAB_POINTS, MAXCODE, CAPACITY, NNAT, NVEC, NLANE, OPS, NATIVES, INPUTS, NODES, nativeCost, verify, lateOf, lateSamples, LATE_MS, instructionRows, listing, compile, machine, formula, FORMULA_FNS, VOICES, VOICE_PTS, flatten, demo, demoSound, DEMO_SECS, VOICE_FRAMES, voiceFrames, voiceGain, readsShape, readsSide };
})();
