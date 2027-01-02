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
  /** @typedef {[string, string, string, string, number, number, number, number?, number?, number?]} OpDef */
  /** @type {OpDef[]} */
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
    ["BSVF","B","B","W",20,0,1,3,7423,2],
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
    ["BCLEAN","B","B","K",24,0,1,0,3,4],
    ["BSLOPE","B","B","W",14,0,1,6,16383,4],
    ["BRIDE","B","B","W",14,0,1,14,255,4]
  ]/*END*/;
  // the native blocks a program may call (NATIVE): the machine's own inserts, each at its price, in the engine's order
  // (USER and MULTIMODE left out; Model.cpp INSERT_NAMES and INS_COST, held to them by tests/s88micro.cpp). A name may end in ":m", the slot's mode.
  /** @type {[string, number][]} */
  const NATIVES = /*NATIVE*/[
    ["LAUGH TRACK", 160],
    ["EXT HW", 0],
    ["WEATHER", 224],
    ["ADVANCE NOTICE", 300],
    ["FUZZLAB", 575],
    ["VERBLAB", 392]
  ]/*NEND*/;
  const NNAT = 4;
  /** a native block's price in cycles a sample, or -1 for a name that is none (as the engine's mc::nativeCost) @param {string} name */
  const nativeCost = name => {
    const match = /^(.*?)(?::([0-9]))?$/.exec(String(name));
    const entry = match && NATIVES.find(x => x[0] === match[1]);
    return entry ? entry[1] : -1;
  };
  const NTAB = 4, TAB_POINTS = 262144; // (TREAD's tables: T0..T3, their points in all)
  /** a program's tables as the engine reads them: [{ frames, data: Float32Array }] (a table is [points] or { frames, data }) @param {Partial<MicroProg>} p */
  const tablesOf = p => (Array.isArray(p.tables) ? p.tables : []).map(t => {
    const pts = Array.isArray(t) ? t : t && Array.isArray(t.data) ? t.data : [], fr = Array.isArray(t) ? 1 : t && typeof t.frames === 'number' && Number.isFinite(t.frames) ? Math.round(t.frames) : 1;
    return { frames: fr, data: Float32Array.from(pts, x => typeof x === 'number' ? x : 0) };
  });
  const NVEC = 4, NLANE = 32; // (49.4) the vector registers V0..V3, each up to 32 lanes
  // (version 4, spec 72: SAMPLE ... END; sixteen knobs, P5..P16 in K128..K139; 256 registers, 8 lines, 1024 instructions)
  const VERSION = 4, CHUNK = 64, NBUF = 16, NK = 256, NK1 = 64, NK3 = 128, KIN = 8, KP5 = 128, NKNOB = 16, NBQ = 16, NLINE = 8, RING = 4096, NRING = 2, NLINE3 = 4, LINE_SECS = 25.6, LINE_FREE = 6.4, LINE_STEP = 0.4;
  // (a program's times) what it holds in samples is written for 48 kHz, and `timed` says where: [place, kind, log?], PLACE an
  // instruction's number, or a starting value's -1 - K. A machine at another rate reads each anew as it loads: STEP a
  // step a sample, STEP2 one squared, SPAN a count of samples, LAG a one-pole's coefficient (LOG: log2 of what it keeps)
  const T_STEP = 1, T_STEP2 = 2, T_SPAN = 3, T_LAG = 4, MAXTIMED = 512;
  const NCLEAN = 48, MAXCODE = 1024, MAXCODE3 = 256, MAXLIVE = 512, REGION_STEP = 2, SCALAR_PER_CYCLE = 8, CAPACITY = 1536;
  /** @type {Record<string, number>} */
  const IDX = Object.fromEntries(OPS.map((o, i) => [o[0], i]));
  const opId = (/** @type {string | number | undefined} */ x) => typeof x === 'string' ? (IDX[x] ?? -1) : typeof x === 'number' ? x : -1;
  const opDef = (/** @type {string | number | undefined} */ x) => { const id = opId(x); return id >= 0 ? OPS[id] : undefined; };
  const nArg = (/** @type {ArrayLike<string | number>} */ c, /** @type {number} */ i) => Number(c[i] ?? 0);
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
  const spanOf = (/** @type {OpDef} */ o, /** @type {number} */ imm) => o[0] === 'BSTEP' ? 9 + ((imm >> 8) & 15) : o[0] === 'BPICK' ? (imm >= 32 ? 1 : 1 + (imm & 15)) : o[7] || 0;
  /** (version 4) the block registers an instruction reads and writes (mc::blockAccess): a region's copies in and out @param {number[]} c */
  function blockAccess(c) {
    const o = OPS[c[0] ?? -1];
    /** @type {number[]} */ const rd = [];
    /** @type {number[]} */ const wr = [];
    if (!o) throw new TypeError('Unknown opcode');
    const q = o[8] ? (c[4] ?? 0) | 0 : 0;
    if (o[2] === 'B') rd.push(c[2] ?? 0); if (o[3] === 'B') rd.push(c[3] ?? 0);
    switch (o[0]) {
      case 'BVCO': rd.push((q >> 4) & 15, (q >> 8) & 15, (q >> 12) & 15); break;
      case 'BSTEP': case 'BLADDER': case 'BSVF': case 'BDIODE': case 'BPHASER': case 'BRING': rd.push(q & 15, (q >> 4) & 15); break;
      case 'BPOLES': rd.push(q & 15, (q >> 4) & 15, (q >> 8) & 15); break;
      case 'BCHASE': rd.push(q & 15); break;
      case 'BSLOPE': rd.push(q & 15, (q >> 4) & 15, (q >> 8) & 15); break;
      case 'BRIDE': rd.push(q & 15, (q >> 4) & 15); break;
      case 'BFOLD': case 'BSH': case 'BLPG': case 'BSEL': case 'BQGATE': rd.push(q & 15); break;
      case 'DLOOP': case 'BCOMB': rd.push((q >> 4) & 15); break;
    }
    if (o[1] === 'B' && !o[5]) wr.push(c[1] ?? 0);
    return { rd, wr };
  }

  /** (49.4) the vector instructions' lanes, as the engine's mc::vecLanes: each instruction's (0 for the rest), their price
   * @param {(string | number)[][]} code @param {number} nk @returns {{ cost: number, lanes: number[], error: string }} */
  function vecLanes(code, nk) {
    const vl = [0, 0, 0, 0], lanes = code.map(() => 0); let cost = 0;
    for (let i = 0; i < code.length; ++i) {
      const c = code[i]; if (!c) continue;
      const o = opDef(c[0]) ?? OPS[0], name = o ? o[0] : 'NOP', at = 'STEP ' + (i + 1) + ': ';
      const d = nArg(c, 1), a = nArg(c, 2), b = nArg(c, 3), im = nArg(c, 4);
      if (!/^V(BANK|ENV|MUL|ROT|MIX|LANE)$/.test(name)) continue;
      let n = 0;
      if (name === 'VBANK') {
        n = im & 63;
        if (n < 1 || n > NLANE) return { cost: 0, lanes: [], error: at + 'A BANK HAS 1 TO 32 BANDS' };
        cost += 10 * n * (im >= 64 ? 2 : 1); vl[d] = n;
      } else {
        n = vl[a] ?? 0;
        if (!n) return { cost: 0, lanes: [], error: at + 'A VECTOR NOT YET WRITTEN' };
        if (name === 'VMUL' && vl[b] !== n) return { cost: 0, lanes: [], error: at + 'VECTORS OF DIFFERENT LANES' };
        if (name === 'VROT' && d === a) return { cost: 0, lanes: [], error: at + 'A VECTOR TURNED INTO ITSELF' };
        if (name === 'VMIX' && im && (d + 1 >= NBUF || b + n > nk)) return { cost: 0, lanes: [], error: at + 'AN OPERAND OUT OF RANGE' };
        if (name === 'VLANE' && im >= n) return { cost: 0, lanes: [], error: at + 'NO SUCH LANE' };
        if (o) {
          cost += name === 'VLANE' ? 0 : o[4] * n * (name === 'VMIX' && im ? 2 : 1);
          if (o[1] === 'V') vl[d] = n;
        }
      }
      lanes[i] = n;
    }
    return { cost, lanes, error: '' };
  }

  // ---- (spec 69) the delay a program declares, its own on purpose (a look-ahead's line), as mc::Prog::late: "late" ms
  // fixed, or { k, lo, hi }: lo..hi ms along knob k (0: P1 .. 15: P16). Read as the engine's fromJson reads it
  // (74.1) { samples }, alone or with those: a delay the same in samples at every rate (the half-bands round a faster part)
  const LATE_MS = 50, LATE_SAMPLES = 256;
  /** @param {unknown} x @param {number} d */
  const jnum = (x, d) => typeof x === 'number' ? x : typeof x === 'boolean' ? +x : d;
  /** @param {Partial<MicroProg> | null | undefined} p @returns {{ k: number, lo: number, hi: number, bad: boolean, samples: number }} */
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
   * @param {Partial<MicroProg> | null | undefined} p @param {number[] | null} knobs @param {number} sr */
  const lateSamples = (p, knobs, sr) => {
    const L = lateOf(p);
    if (L.k < 0 && !(L.lo > 0)) return Math.max(0, L.samples);
    const kv = L.k >= 0 && knobs ? knobs[L.k] : undefined;
    const u0 = L.k >= 0 && knobs ? Math.fround(Math.min(100, Math.max(0, Math.fround(kv == null ? 50 : +kv || 0))) / 100) : 0;
    const ms = L.k >= 0 ? u0 * (L.hi - L.lo) + L.lo : L.lo;
    return Math.max(0, Math.floor(ms * 0.001 * sr + 0.5)) + Math.max(0, L.samples);
  };

  /** a program checked and priced, as the engine checks it: { ok, cost, error } @param {Partial<MicroProg>} p @param {number} [capacity] */
  function verify(p, capacity = CAPACITY) {
    /** @param {string} e */
    const fail = e => ({ ok: false, cost: 0, error: e });
    if (!p || typeof p !== 'object') return fail('NOT A PROGRAM');
    const v = p.mc == null ? VERSION : p.mc;
    if (!(v >= 1 && v <= VERSION)) return fail('MICROCODE VERSION ' + v + ' NOT KNOWN');
    if (p.automation !== undefined && p.automation !== 'step' && p.automation !== 16 && p.automation !== 32)
      return fail('AUTOMATION NEEDS STEP, 16 OR 32');
    const code = p.code || [], lines = p.lines || [];
    if (code.length > maxCodeOf(v)) return fail('TOO LONG');
    if (lines.length > nlineOf(v)) return fail('TOO MANY LINES');
    let secs = 0;
    for (const s of lines) { if (!(Number.isFinite(s) && s > 0)) return fail("A LINE'S LENGTH"); secs += s; }
    if (secs > lineSecsOf(v)) return fail('TOO MUCH LINE MEMORY');
    for (const x of p.init || []) if (!Number.isFinite(x)) return fail('AN INITIAL VALUE');
    const natives = p.natives || [];
    if (natives.length > NNAT) return fail('TOO MANY NATIVE BLOCKS');
    for (const nm of natives) if (nativeCost(nm) < 0) return fail('NO SUCH NATIVE BLOCK: ' + nm);
    if (Array.isArray(p.tables) && p.tables.length > NTAB) return fail('TOO MANY TABLES');
    const tables = tablesOf(p);
    let points = 0;
    for (const t of tables) {
      const n = t.data.length;
      if (t.frames < 1 || n < 2 * t.frames || n % t.frames) return fail("A TABLE'S SIZE");
      for (const x of t.data) if (!Number.isFinite(x)) return fail("A TABLE'S VALUE");
      points += n;
    }
    if (points > TAB_POINTS) return fail('TOO MUCH TABLE MEMORY');
    const FR = window.S88MicroFrame, frames = p.frames || [];
    if ((frames.length || (p.irs || []).length) && FR) { const e = FR.verifyFrames(p); if (e) return fail(e); } // (49.6: its spectra and impulses)
    if (p.timed !== undefined && !(Array.isArray(p.timed) && p.timed.length <= MAXTIMED && p.timed.every(t => Array.isArray(t) && Number.isInteger(t[0]) && t[0] < code.length && t[0] >= -nkOf(v) && !(t[0] < 0 && isInput(-1 - t[0])) && Number.isInteger(t[1]) && t[1] >= T_STEP && t[1] <= T_LAG && (t[1] !== T_LAG || (Number.isFinite(t[2]) && Number(t[2]) <= 0))))) return fail("A TIME'S PLACE");
    { const L = lateOf(p); if (L.bad || L.k < -1 || L.k >= (v >= 4 ? NKNOB : 4) || !Number.isFinite(L.lo) || !Number.isFinite(L.hi) || L.lo < 0 || L.hi < 0 || L.lo > LATE_MS || L.hi > LATE_MS) return fail('A LATENCY OF 0 TO 50 MS ON A KNOB'); // (spec 69)
      if (L.samples < 0) return fail('A LATENCY OF 0 TO ' + LATE_SAMPLES + ' SAMPLES'); } // (74.1)
    /** @type {[string, number, number, number, number, number][]} */
    const named = code.map(c => {
      const od = opDef(c[0]);
      return [od ? od[0] : '', nArg(c, 1), nArg(c, 2), nArg(c, 3), c[4] == null ? 0 : Number(c[4]), c[5] ? 1 : 0];
    });
    let block = 0, rings = 0, curves = 0, ladders = 0, vcos = 0, scalar = 0, rate = -1; // (rate: between BUP and BDOWN its rate, each block instruction priced by it; -1 outside)
    let region = -1, nreg = 0; const lineAt = new Array(NLINE).fill(-2); // (version 4: the SAMPLE region it is in; each line's: -2 unused, -1 outside, else its region)
    const nk = nkOf(v); // (version 1: K0..K63)
    for (let i = 0; i < code.length; ++i) {
      const c = code[i]; if (!c) continue;
      const at = 'STEP ' + (i + 1) + ': ';
      const o = opDef(c[0]);
      if (!o) return fail('NO SUCH INSTRUCTION');
      const d1 = nArg(c, 1), a1 = nArg(c, 2), b1 = nArg(c, 3);
      for (let q = 0; q < 3; ++q) {
        const x = c[q + 1] == null ? 0 : Number(c[q + 1]), k = o[q + 1];
        const ok = Number.isInteger(x) && x >= 0 && (k === '-' ? x === 0 : k === 'B' ? x < NBUF : k === 'K' ? x < nk : k === 'W' ? !isInput(x) && x < nk : k === 'Q' ? x < NBQ : k === 'L' ? x < lines.length : k === 'V' ? x < NVEC : k === 'F' ? x < frames.length : false);
        if (!ok) return fail(at + 'AN OPERAND OUT OF RANGE');
      }
      const imm = c[4] == null ? 0 : Number(c[4]);
      if (!Number.isFinite(imm)) return fail(at + 'A CONSTANT');
      if (/^Q(LP|HP|AP|BP)$/.test(o[0]) && !(imm >= 0.1 && imm <= 40)) return fail(at + 'A Q OUT OF RANGE');
      if (o[0] === 'BQ' && imm !== 0 && imm !== 1) return fail(at + 'A CHANNEL IS 0 OR 1');
      if (nArg(c, 5) > 1 || (o[1] === 'V' && c[5])) return fail(at + 'A FLAG');
      if ((o[9] || 1) > v) return fail(at + 'AN INSTRUCTION OF A LATER MICROCODE');
      if ((o[8] || 0) > 0 && !(Number.isInteger(imm) && imm >= 0 && imm <= (o[8] || 0))) return fail(at + 'A CONSTANT OUT OF RANGE');
      if ((o[7] || 0) > 0 && b1 + spanOf(o, imm) > nk) return fail(at + 'AN OPERAND OUT OF RANGE');
      if (o[0] === 'BPICK' && imm > 49) return fail(at + 'A CONSTANT OUT OF RANGE');
      const inside = rate >= 0;
      if (o[0] === 'SAMPLE') { // (spec 74: inside an UP, a sample of its rate at a time)
        if (region >= 0) return fail(at + 'A SAMPLE REGION INSIDE A SAMPLE REGION');
        region = nreg++; block += rateInside(rate, o[4]); continue;
      }
      if (o[0] === 'END') { if (region < 0) return fail(at + 'AN END WITHOUT A SAMPLE'); region = -1; continue; }
      if (region >= 0) { // (what a sample at a time cannot do)
        if (o[0] === 'NATIVE') return fail(at + 'A NATIVE BLOCK IN A SAMPLE REGION');
        if (o[0] === 'BUP' || o[0] === 'BDOWN') return fail(at + 'AN UP OR DOWN IN A SAMPLE REGION');
        if (o[0] === 'BSLIDE') return fail(at + 'A CONTROL RAMP IN A SAMPLE REGION');
        if (/^B(SIDE|CLOCK|RECV|SEND)$/.test(o[0])) return fail(at + 'THE KEY OR THE CLOCK IN A SAMPLE REGION');
        if (o[1] === 'V' || o[2] === 'V' || o[3] === 'V') return fail(at + 'A VECTOR IN A SAMPLE REGION');
        if (o[1] === 'F' || o[2] === 'F' || o[0] === 'CONV') return fail(at + 'A SPECTRUM IN A SAMPLE REGION');
      }
      { // (a line used inside a region is that region's alone)
        const ln = (o[0] === 'DTAP' || o[0] === 'DCUBIC') ? b1 : o[0] === 'DWRITE' ? d1 : o[0] === 'DLOOP' || o[0] === 'BCOMB' ? (imm | 0) & 3 : -1;
        if (ln >= 0 && ln < NLINE) { if (lineAt[ln] !== -2 && lineAt[ln] !== region) return fail(at + 'A LINE IN AND OUT OF A SAMPLE REGION'); lineAt[ln] = region; }
      }
      if (o[0] === 'NATIVE') {
        if (inside) return fail(at + 'A NATIVE BLOCK BETWEEN UP AND DOWN');
        if (d1 + 1 >= NBUF || a1 + 1 >= NBUF || b1 + 3 >= nk) return fail(at + 'AN OPERAND OUT OF RANGE');
        if (!(Number.isInteger(imm) && imm >= 0 && imm < natives.length)) return fail(at + 'NO SUCH NATIVE BLOCK');
        if (c[5]) return fail(at + 'A FLAG');
        block += nativeCost(natives[imm] ?? '');
        continue;
      }
      const iq = imm | 0, nm = o[0];
      if ((nm === 'DLOOP' || nm === 'BCOMB') && (iq & 3) >= lines.length) return fail(at + 'A LINE IT DID NOT ASK FOR');
      if (nm === 'BCOMB' && (iq >> 8) > 2) return fail(at + 'A CONSTANT OUT OF RANGE');
      if (nm === 'BSVF' && ((iq >> 8) & 7) > 4) return fail(at + 'A CONSTANT OUT OF RANGE');
      if (nm === 'BCHASE' && (iq >> 4) > 2) return fail(at + 'A CONSTANT OUT OF RANGE');
      if (nm === 'BRING' && ++rings > NRING) return fail(at + 'TWO SHORT LINES AT MOST');
      if (nm === 'BCLEAN' && ++curves > NCLEAN) return fail(at + NCLEAN + ' HARD CURVES AT MOST');
      if ((nm === 'BLADDER' || nm === 'BPOLES') && ++ladders > NCLEAN) return fail(at + NCLEAN + ' LADDERS AT MOST');
      if (nm === 'BVCO' && ++vcos > NCLEAN) return fail(at + '48 OSCILLATORS AT MOST');
      if (nm === 'TREAD' && ((iq & 3) >= tables.length || (iq >> 4) > 2)) return fail(at + ((iq >> 4) > 2 ? 'A CONSTANT OUT OF RANGE' : 'A TABLE IT DID NOT ASK FOR'));
      const prev = i > 0 ? named[i - 1] : undefined;
      if (nm === 'BUP') {
        // (74.1: UPs side by side at one rate, a signal each; the instructions they are for come after the last)
        if (inside && !(prev && prev[0] === 'BUP' && iq === rate)) return fail(at + 'AN UP INSIDE AN UP');
        if (iq > 0 && v < 4) return fail(at + 'A RATE OF A LATER MICROCODE');
        rate = iq; block += ratePrice(iq); continue;
      }
      if (nm === 'BDOWN') {
        const beside = !inside && !!prev && prev[0] === 'BDOWN'; // (74.1: DOWNs side by side)
        if (!inside && !beside) return fail(at + 'A DOWN WITHOUT AN UP');
        if (iq !== (beside && prev ? prev[4] | 0 : rate)) return fail(at + 'A DOWN AT ANOTHER RATE THAN ITS UP');
        rate = -1; block += ratePrice(iq); continue;
      }
      if (inside && (nm === 'DTAP' || nm === 'DCUBIC' || nm === 'DWRITE' || nm === 'DLOOP' || nm === 'BCOMB')) return fail(at + 'A LINE BETWEEN UP AND DOWN');
      if (inside && nm === 'BSLIDE') return fail(at + 'A CONTROL RAMP BETWEEN UP AND DOWN');
      if (inside && /^B(SIDE|CLOCK|RECV|SEND)$/.test(nm)) return fail(at + 'THE KEY OR THE CLOCK BETWEEN UP AND DOWN');
      if (inside && (o[1] === 'V' || o[2] === 'V')) return fail(at + 'A VECTOR BETWEEN UP AND DOWN');
      if (!FR && o[1] === 'F') return fail(at + 'NO SUCH INSTRUCTION');
      if (FR && FR.isFrameOp(nm)) { // (49.6: priced by its spectrum's size, or its impulse's length; at the song's rate)
        if (inside) return fail(at + 'A SPECTRUM BETWEEN UP AND DOWN');
        const r = FR.frameCost(p, named, i);
        if (r.error) return fail(at + r.error);
        block += r.cost || 0;
        continue;
      }
      if (o[1] === 'V' || nm === 'VMIX') continue; // (priced by its lanes, below)
      if (region >= 0) { block += rateInside(rate, o[4] + REGION_STEP); continue; } // (a sample at a time: each sample, a scalar too)
      if (o[5]) scalar += o[4]; else block += rateInside(rate, o[4]);
    }
    if (rate >= 0) return fail('AN UP WITHOUT A DOWN');
    if (region >= 0) return fail('A SAMPLE WITHOUT AN END');
    block += linePrice(secs); // (version 4: more than 6.4 seconds of lines, priced by their size)
    const vl = vecLanes(code, nk);
    if (vl.error) return fail(vl.error);
    block += vl.cost;
    if (p.automation && p.automation!=='step') scalar *= CHUNK / p.automation;
    const cost = block + Math.ceil(scalar / SCALAR_PER_CYCLE);
    if (cost > capacity) return { ok: false, cost, error: 'OVER BUDGET: ' + cost + ' CYCLES' };
    return { ok: true, cost, error: '', latency: FR ? FR.frameLatency(p, named) : 0 };
  }

  // Direct register edges within a single pass. A write replaces the previous
  // definition after its inputs are read, including in-place arithmetic.
  /** @param {Partial<MicroProg>} p */
  function instructionRows(p) {
    /** @param {string} k @param {number} x */
    const reg = (k, x) => k === 'B' ? 'B' + x : k === 'K' || k === 'W' ? kName(x) : k === 'Q' ? 'Q' + x : k === 'L' ? 'L' + x : k === 'V' ? 'V' + x : '';
    let inSample = false;
    /** @type {Map<string | undefined, number>} */ const writers = new Map();
    /** @type {Map<number, number>} */ const lanes = new Map();
    return (p.code || []).map((c, i) => {
      const o = opDef(c[0]) ?? OPS[0];
      if (!o) return { address: String(i + 1).padStart(3, '0'), op: 'NOP', args: [], nested: inSample, sources: [] };
      const c1 = nArg(c, 1), c2 = nArg(c, 2), c3 = nArg(c, 3), c4 = nArg(c, 4);
      if (o[0] === 'END') inSample = false;
      const nested = inSample;
      if (o[0] === 'SAMPLE') inSample = true;
      const fields = [reg(o[1], c1), reg(o[2], c2), reg(o[3], c3)];
      const args = fields.filter(/** @returns {x is string} */ x => !!x);
      const inputs = fields.filter((name, j) => name && (o[j + 1] === 'K' || (j > 0 && (o[j + 1] === 'B' || o[j + 1] === 'Q' || o[j + 1] === 'V'))));
      const f0 = fields[0] ?? '', f2 = fields[2] ?? '';
      if (o[0] === 'KIFNEG' || o[0] === 'KSEL') inputs.push(f0);
      // BCLOCK reads the first register of its writable timing bank.
      if (o[0] === 'BCLOCK') inputs.push(f2);
      if (o[1]==='V') lanes.set(c1, o[0]==='VBANK' ? c4&63 : (lanes.get(c2) ?? 0));
      const span=o[0]==='VBANK'?3:o[0]==='VENV'?2:o[0]==='VMIX' && c4?(lanes.get(c2) ?? 0):0;
      for (let k=1;k<span;k++) inputs.push(kName(c3+k));
      if (o[0]==='BPOLES') inputs.push('B'+((c4>>8)&15));
      if (o[0]==='BCHASE') inputs.push('B'+(c4&15));
      if (o[0]==='BSVF' || o[0]==='BLADDER' || o[0]==='BDIODE' || o[0]==='BPOLES' || o[0]==='BPHASER' || o[0]==='BRING') inputs.push('B'+(c4&15),'B'+((c4>>4)&15));
      if (o[0]==='BQGATE') inputs.push('B'+(c4&15));
      if (o[0]==='BSEL' || o[0]==='BSH') inputs.push('B'+c4);
      if (o[0]==='BVCO') inputs.push(kName(c3+3));
      if (o[0] === 'BFOLD') inputs.push('B'+c4,kName(c3+1));
      if (o[0] === 'DLOOP') inputs.push('B'+((c4>>4)&15));
      if (o[0] === 'BENV' || o[0] === 'DLOOP') {
        if (o[0]!=='BENV' || !c4) inputs.push(kName(c3+1));
        inputs.push(kName(c3+2));
      }
      /** @type {number[]} */
      const sources = [...new Set(inputs.map(name => writers.get(name)).filter((k) => k !== undefined))];
      if (o[1] === 'W' || o[1] === 'Q' || o[1]==='V' || (o[1] === 'B' && !o[5])) writers.set(f0, i);
      if (o[0]==='VMIX' && c4) writers.set('B'+(c1+1),i);
      if (o[0]==='BCLOCK') for (let k=1;k<=3;k++) writers.set(kName(c3+k),i);
      if (o[0] === 'NATIVE') args.push(String((p.natives || [])[c4] || 'N' + c4));
      else if (o[0]==='KCMP' || o[0]==='BCMP') args.push(['<','<=','==','!='][c4] || '<');
      else if (o[6]) args.push(String(+c4.toPrecision(6)));
      return { address: String(i + 1).padStart(3, '0'), op: o[0] + (c[5] ? '.F' : ''), args, nested, sources };
    });
  }

  /** @param {Partial<MicroProg>} p */
  function listing(p) {
    return instructionRows(p).map(row => row.address + '  ' + (row.nested ? '  ' : '') + row.op.padEnd(8) + row.args.join(', '));
  }

  // ---------------------------------------------------------------- the nodes a graph is made of
  // ins and outs: [name, 'a' (audio: a block) or 'c' (control: a value a chunk)]; params: [name, default, min, max]
  // (an input not wired takes the param of its name). A control wired to an audio input is held across the block.
  const STAGES = Array.from({ length: 16 }, (_, i) => i + 1); // (a sequencer: STEPS, ROW)
  /** @param {string} n @param {number} d @param {number} lo @param {number} hi @returns {[string, number, number, number]} */
  const prm = (n, d, lo, hi) => [n, d, lo, hi];
  /** @type {Record<string, MicroNodeType>} */
  const NODES = {
    IN: { group: 'IO', ins: [], outs: [['L', 'a'], ['R', 'a']], params: [], about: 'THE TRACK, LEFT AND RIGHT' },
    OUT: { group: 'IO', ins: [['L', 'a'], ['R', 'a']], outs: [], params: [], about: 'WHAT COMES OUT, LEFT AND RIGHT' },
    KNOB: { group: 'CONTROL', ins: [['x', 'c']], outs: [['v', 'c']], params: [['knob', 0, 0, 21], ['lo', 0, -100000, 100000], ['hi', 1, -100000, 100000], ['curve', 0, 0, 1]], about: 'AN INSERT KNOB (1 TO 16: KNOB 0 TO 15), FROM LO TO HI (CURVE 1 IS EXPONENTIAL); X CABLED, X (0 TO 1) TURNS IT INSTEAD. IN A RACK 16 TO 18 ARE THE CUBE\'S X, Y AND Z, 19 PRESSURE, 20 THE MOD WHEEL, 21 HOW FAST THE KEY WAS LET GO' },
    // ---- (THE RACKS among the models: os/core/rack-net.js) a rack's own ways out to the patch it is a slot of and back
    SEND: { group: 'IO', ins: [['in', 'a']], outs: [], params: [['port', 0, 0, 7]], about: 'OUT TO THE PATCH THIS RACK IS A SLOT OF, BY ONE OF EIGHT' },
    RECEIVE: { group: 'IO', ins: [], outs: [['out', 'a']], params: [['port', 0, 0, 7]], about: 'WHAT THE PATCH ROUND THIS RACK SENDS IT, BY ONE OF EIGHT' },
    'AUX OUT': { group: 'IO', ins: [['L', 'a'], ['R', 'a']], outs: [], params: [['n', 1, 1, 4], ['amt', 1, 0, 16]], about: 'ANOTHER WAY OUT OF THE RACK, ONE OF FOUR: TIMES AMT, TO THE GROUP ITS TRACK CHOOSES, OR INTO THE MAIN OUTPUT. L OR R ALONE IS BOTH' },
    // (the parts of a model's module: never compiled, S88RackNet stands them beside the program)
    MODEL: { group: 'MODEL', ins: [], outs: [], params: [['patch', 0, 0, 63]], about: 'A MODEL OF THE ENGINE, BESIDE THE RACK\'S OWN PROGRAM' },
    'MODEL IN': { group: 'MODEL', ins: [['in', 'a']], outs: [], params: [['v', 0, -1e12, 1e12], ['amt', 1, -16, 16]], about: 'ONE OF A MODEL\'S INPUTS: ITS KNOB, AND HOW FAR A CORD MOVES IT' },
    'MODEL OUT': { group: 'MODEL', ins: [], outs: [['out', 'a']], params: [], about: 'ONE OF A MODEL\'S OUTPUTS' },
    'JOINT IN': { group: 'MODEL', ins: [['joint', 'j']], outs: [], params: [['kind', 0, 0, 3], ['amount', 1, 0, 1], ['ratio', 1, 0.01, 100], ['stiff', 0.5, 0, 1], ['loss', 0.1, 0, 1]], about: 'WHERE A MODEL IS JOINED: EACH END FEELS THE OTHER' },
    'JOINT OUT': { group: 'MODEL', ins: [], outs: [['joint', 'j']], params: [], about: 'WHAT A MODEL IS JOINED TO ANOTHER BY' },
    NUMBER: { group: 'CONTROL', ins: [], outs: [['v', 'c']], params: [['v', 1, -100000, 100000]], about: 'A NUMBER' },
    BEATS: { group: 'CONTROL', ins: [], outs: [['secs', 'c']], params: [['beats', 1, 0.0625, 16]], about: 'A LENGTH IN BEATS, IN SECONDS AT THE SONG\'S TEMPO' },
    'C+': { group: 'CONTROL', ins: [['a', 'c'], ['b', 'c']], outs: [['v', 'c']], params: [['a', 0, -100000, 100000], ['b', 0, -100000, 100000]], about: 'A + B' },
    'Cx': { group: 'CONTROL', ins: [['a', 'c'], ['b', 'c']], outs: [['v', 'c']], params: [['a', 1, -100000, 100000], ['b', 1, -100000, 100000]], about: 'A x B' },
    'C/': { group: 'CONTROL', ins: [['a', 'c'], ['b', 'c']], outs: [['v', 'c']], params: [['a', 1, -100000, 100000], ['b', 1, -100000, 100000]], about: 'A / B (0 WHEN B IS 0): A RATE OVER A COUNT, A FREQUENCY OVER A RATIO' },
    GAIN: { group: 'LEVEL', ins: [['in', 'a'], ['amt', 'c']], outs: [['out', 'a']], params: [['amt', 1, -16, 16]], about: 'THE SIGNAL TIMES AMT' },
    ADD: { group: 'LEVEL', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: 'TWO SIGNALS ADDED' },
    MULT: { group: 'LEVEL', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: 'TWO SIGNALS MULTIPLIED (A RING MODULATOR)' },
    PAIR: { group: 'LEVEL', ins: [['in1', 'a'], ['in2', 'a'], ['amt1', 'c'], ['amt2', 'c']], outs: [['1', 'a'], ['2', 'a']], params: [['amt1', 0.6, -16, 16], ['amt2', 0.6, -16, 16]], about: 'TWO SIGNALS, A LEVEL EACH. WITH A CABLE IN ONE ONLY, THAT ONE COMES OUT OF BOTH, AT ITS OWN LEVEL' },
    PAN: { group: 'LEVEL', ins: [['in', 'a'], ['pan', 'c'], ['cv', 'a']], outs: [['L', 'a'], ['R', 'a']], params: [['pan', 0, -1, 1]], about: 'PLACED BETWEEN LEFT (-1) AND RIGHT (1), AS LOUD ALL THE WAY. CV ADDS TO PAN' },
    MIX: { group: 'LEVEL', ins: [['a', 'a'], ['b', 'a'], ['x', 'c']], outs: [['out', 'a']], params: [['x', 0.5, 0, 1]], about: 'A TO B BY X' },
    LOWPASS: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'c']], outs: [['out', 'a']], params: [['hz', 2000, 10, 20000], ['q', 0.707, 0.1, 40]], about: 'A LOW-PASS FILTER' },
    HIGHPASS: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'c']], outs: [['out', 'a']], params: [['hz', 200, 10, 20000], ['q', 0.707, 0.1, 40]], about: 'A HIGH-PASS FILTER' },
    ALLPASS: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'c']], outs: [['out', 'a']], params: [['hz', 1000, 10, 20000], ['q', 0.707, 0.1, 40]], about: 'AN ALL-PASS: THE PHASE TURNED, THE LEVEL KEPT' },
    BANDPASS: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'c']], outs: [['out', 'a']], params: [['hz', 1000, 10, 20000], ['q', 2, 0.1, 40]], about: 'A BAND-PASS FILTER: THE BAND ROUND HZ KEPT AT ITS LEVEL, Q ITS NARROWNESS' },
    // (spec 74) the library's steep filters and crossovers as blocks: each a cascade of the biquads (and a one-pole for an
    // odd order), its sections designed when the patch is built from ORDER, RIPPLE and STOP; HZ a control
    BUTTER: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'c']], outs: [['out', 'a']], params: [['hz', 1000, 10, 20000], ['order', 4, 1, 8], ['high', 0, 0, 1]], about: 'A BUTTERWORTH FILTER OF ANY ORDER, 1 TO 8 (6 DB AN OCTAVE EACH): FLAT, 3 DB DOWN AT HZ. HIGH 1: A HIGH-PASS' },
    ELLIPTIC: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'c']], outs: [['out', 'a']], params: [['hz', 1000, 10, 20000], ['order', 4, 2, 8], ['ripple', 0.5, 0.05, 3], ['stop', 60, 20, 100], ['high', 0, 0, 1]],
      about: 'THE STEEPEST FILTER OF AN ORDER, 2 TO 8: RIPPLE DB IN THE PASS BAND TO HZ, THE STOP BAND STOP DB DOWN, NOTCHES BETWEEN. HIGH 1: A HIGH-PASS' },
    XOVER: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'c']], outs: [['low', 'a'], ['high', 'a']], params: [['hz', 1000, 10, 20000], ['slope', 1, 0, 2]],
      about: 'A CROSSOVER: THE SIGNAL SPLIT AT HZ INTO LOW AND HIGH THAT ADD BACK FLAT. SLOPE 0 12 DB AN OCTAVE, 1 24, 2 48 (LINKWITZ-RILEY)' },
    DELAY: { group: 'TIME', ins: [['in', 'a'], ['secs', 'c']], outs: [['out', 'a']], params: [['secs', 0.25, 0.0015, 6.4], ['max', 1, 0.01, 6.4]], about: 'A DELAY LINE (MAX: ITS MEMORY). A LOOP MUST GO THROUGH ONE' },
    LFO: { group: 'SOURCE', ins: [['hz', 'c'], ['depth', 'c']], outs: [['out', 'a']], params: [['hz', 1, 0, 2000], ['depth', 1, -16, 16]], about: 'A SINE, -DEPTH TO DEPTH' },
    NOISE: { group: 'SOURCE', ins: [], outs: [['out', 'a']], params: [], about: 'WHITE NOISE' },
    KEY: { group: 'SOURCE', ins: [], outs: [['key', 'a'], ['on', 'c']], params: [], about: 'THE SECOND INPUT: THE TRACK THE INSERT\'S KEY NAMES, MONO (SILENT WITH NONE). ON: 1 WHILE IT HAS ONE, ELSE 0' },
    DRIVE: { group: 'SHAPE', ins: [['in', 'a'], ['drive', 'c']], outs: [['out', 'a']], params: [['drive', 2, 0, 100]], about: 'DRIVEN INTO A SOFT CLIP (TANH)' },
    SATURATE: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [], about: 'THE ECHO\'S GENTLE CUBIC' },
    MIN: { group: 'SHAPE', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: 'THE SMALLER OF TWO SIGNALS' },
    MAX: { group: 'SHAPE', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: 'THE LARGER OF TWO SIGNALS' },
    ROUND: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [], about: 'THE NEAREST WHOLE NUMBER' },
    PICK: { group: 'SHAPE', ins: [['a', 'a'], ['b', 'a'], ['on', 'a']], outs: [['out', 'a']], params: [], about: 'A WHILE ON IS OVER A HALF, ELSE B: A SWITCH' },
    CLIP: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [['level', 1, 0, 16]], about: 'CLIPPED HARD AT LEVEL' },
    SINE: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [], about: 'SIN(2 PI x IN): A CYCLE EACH TIME THE SIGNAL CLIMBS 1 (BHASKARA\'S, WITHIN 0.2%)' },
    RECTIFY: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [], about: 'THE SIGNAL\'S SIZE (ABS)' },
    FLOOR: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [], about: 'THE WHOLE NUMBER AT OR BELOW THE SIGNAL: STEPS FROM A SLOPE' },
    FOLLOW: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [['ms', 10, 0.1, 2000]], about: 'AN ENVELOPE: THE SIZE, SMOOTHED OVER MS' },
    CONTROL: { group: 'CONTROL', ins: [['in', 'a']], outs: [['v', 'c']], params: [], about: 'A SIGNAL READ AS A CONTROL (ITS LAST VALUE, EVERY 64 SAMPLES): AN ENVELOPE STEERING A FILTER' },
    SMOOTH: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [['ms', 10, 0.1, 2000]], about: 'A ONE-POLE LOW-PASS OVER MS' },
    // (spec 74) first-order ambisonics: a sound field of four signals, W (all round) and X, Y, Z (front, left, up)
    ENCODE: { group: 'SPACE', ins: [['in', 'a'], ['az', 'c'], ['el', 'c']], outs: [['w', 'a'], ['x', 'a'], ['y', 'a'], ['z', 'a']], params: [['az', 0, -180, 180], ['el', 0, -90, 90]],
      about: 'A SOUND PLACED IN A FIELD: AZ DEGREES ROUND (90 LEFT, -90 RIGHT, 180 BEHIND), EL UP. OUT: W X Y Z (FIRST-ORDER AMBISONICS)' },
    ROTATE: { group: 'SPACE', ins: [['w', 'a'], ['x', 'a'], ['y', 'a'], ['z', 'a'], ['yaw', 'c'], ['tilt', 'c']], outs: [['w', 'a'], ['x', 'a'], ['y', 'a'], ['z', 'a']], params: [['yaw', 0, -360, 360], ['tilt', 0, -180, 180]],
      about: 'THE WHOLE FIELD TURNED: YAW DEGREES ROUND (TO THE LEFT), THEN TILT (THE FRONT UP)' },
    DECODE: { group: 'SPACE', ins: [['w', 'a'], ['x', 'a'], ['y', 'a'], ['z', 'a']], outs: [['l', 'a'], ['r', 'a']], params: [['width', 60, 0, 90], ['shape', 0.5, 0, 1]],
      about: 'THE FIELD HEARD IN STEREO: TWO MICROPHONES AT WIDTH DEGREES LEFT AND RIGHT. SHAPE 0 ALL ROUND, 0.5 A CARDIOID, 1 A FIGURE OF EIGHT' },
    // THE RACKS' blocks (roadmap 6): each one instruction, a loop over the samples inside. Their signal inputs take a
    // control too (held across the block); a time is in seconds or ms at 48 kHz, whatever the rate (as FOLLOW's), so an
    // envelope in a voice design lasts as long at any pitch; a Hz there is a harmonic, as LOWPASS's and LFO's
    VCO: { group: 'SOURCE', ins: [['hz', 'c'], ['pitch', 'a'], ['fm', 'a'], ['sync', 'a'], ['width', 'a']], outs: [['saw', 'a'], ['pulse', 'a'], ['tri', 'a']],
      params: [['hz', 110, 0, 20000], ['width', 0.5, 0.02, 0.98], ['fmamt', 1, 0, 16], ['steady', 0, 0, 1]],
      about: 'AN OSCILLATOR WITHOUT ALIASING: SAW, PULSE (ITS WIDTH) AND TRIANGLE AT HZ, RAISED PITCH OCTAVES. SYNC STARTS ITS CYCLE OVER EACH TIME THAT SIGNAL RISES THROUGH 0; FM x FMAMT BENDS ITS FREQUENCY, THROUGH ZERO AND BACKWARDS' },
    LADDER: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'a'], ['res', 'a']], outs: [['out', 'a']], params: [['hz', 1000, 0.1, 20000], ['res', 0.5, 0, 1.2], ['drive', 1, 0.1, 16]],
      about: 'THE LADDER FILTER: FOUR POLES, 24 dB AN OCTAVE, THE FEEDBACK SOFTLY CLIPPED. AT RES 1 IT SINGS ON ITS OWN AT HZ. HZ AND RES TAKE SIGNALS: AN ENVELOPE SWEEPS IT' },
    // the second batch (49.5): the filter library's filters, each one instruction
    SVF: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'a'], ['res', 'a']], outs: [['out', 'a']], params: [['hz', 1000, 0.1, 20000], ['res', 0.3, 0, 1], ['mode', 0, 0, 4], ['morph', 0.5, 0, 1], ['ring', 0, 0, 1]],
      about: 'THE STATE-VARIABLE FILTER, 12 dB AN OCTAVE, ITS BAND SOFTLY CLIPPED. MODE 0 LOW-PASS, 1 BAND, 2 HIGH, 3 NOTCH, 4 LOW TO HIGH BY MORPH. HZ AND RES TAKE SIGNALS. RING 1: RES GOES ON UNTIL A KNOCK IS A BELL' },
    DIODE: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'a'], ['res', 'a']], outs: [['out', 'a']], params: [['hz', 1000, 0.1, 20000], ['res', 0.5, 0, 1], ['drive', 1, 0.1, 16], ['thin', 0, 0, 1]],
      about: 'THE DIODE LADDER: FOUR POLES SOLVED TOGETHER, RUBBERY AND SQUELCHY, THE INPUT DRIVEN INTO ITS DIODES. THIN TAKES THE BASS OUT OF ITS FEEDBACK. HZ AND RES TAKE SIGNALS' },
    POLES: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'a'], ['res', 'a'], ['morph', 'a']], outs: [['out', 'a']], params: [['hz', 1000, 0.1, 20000], ['res', 0.5, 0, 1.2], ['morph', 0, 0, 1], ['drive', 1, 0.1, 16], ['one', 0, 0, 7], ['two', 0, 0, 7]],
      about: 'THE LADDER WITH ITS STAGES MIXED, FROM ONE FILTER TO ANOTHER BY MORPH. ONE: LOW 24, 18, 12, 6 dB; BAND 24, 12; A BAND STEEP ABOVE, STEEP BELOW. TWO: HIGH 24, 18, 12, 6; NOTCH; NOTCH AND LOW; PHASE; PHASE AND LOW. HZ, RES AND MORPH TAKE SIGNALS' },
    PHASER: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'a'], ['fb', 'a']], outs: [['out', 'a']], params: [['hz', 700, 0.1, 20000], ['fb', 0, -0.98, 0.98], ['stages', 1, 0, 3], ['spread', 0, 0, 3]],
      about: 'ALL-PASS STAGES IN A ROW (STAGES 0: 4, 1: 6, 2: 8, 3: 12), FED BACK BY FB. THE SECOND HALF STANDS SPREAD OCTAVES ABOVE HZ. MIX IT WITH WHAT WENT IN FOR A PHASER\'S NOTCHES. HZ AND FB TAKE SIGNALS' },
    RING: { group: 'TIME', ins: [['in', 'a'], ['hz', 'a'], ['fb', 'a']], outs: [['out', 'a'], ['taps', 'a']], params: [['hz', 200, 0.1, 20000], ['fb', 0, -1.1, 1.1], ['tone', 8000, 200, 20000], ...[1, 2, 3, 4, 5, 6].map(k => prm('tap' + k, 0, -1, 1))],
      about: 'A SHORT LINE, THE ONE DELAY A VOICE MAY HAVE: WHAT WENT IN 1/HZ AGO, UP TO 85 MS (TWO IN ONE DESIGN: 42 EACH), FED BACK BY FB THROUGH TONE. A FLANGER, A CHORUS, A PLUCKED STRING IN TUNE AT HZ. TAPS: SIX PLACES ALONG IT, EACH AT ITS LEVEL. HZ AND FB TAKE SIGNALS' },
    CHASE: { group: 'SOURCE', ins: [['in', 'a'], ['hz', 'a']], outs: [['saw', 'a'], ['square', 'a'], ['error', 'a']], params: [['hz', 1, 0.0001, 20000], ['lag', 20, 0.1, 5000], ['range', 2, 0, 6], ['times', 1, 1, 32], ['type', 0, 0, 2]],
      about: 'AN OSCILLATOR THAT CHASES THE PITCH OF WHAT GOES IN, FROM HZ, UP TO RANGE OCTAVES EITHER WAY, LAG MS BEHIND, AT TIMES IT: A PHASE-LOCKED LOOP. TYPE 0 COMPARES THE TWO WAVES, 1 THEIR EDGES, 2 A FLIP-FLOP THE EDGES TURN. ERROR IS HOW FAR IT IS PULLED' },
    COMB: { group: 'FILTER', ins: [['in', 'a'], ['hz', 'a']], outs: [['out', 'a']], params: [['hz', 220, 20, 20000], ['res', 0.7, 0, 1], ['mode', 0, 0, 2], ['damp', 0, 0, 1]],
      about: 'A COMB: THE SIGNAL AND ITSELF 1/HZ AGO, FED BACK BY RES, SO IT RINGS AT HZ. MODE 0 PLUS, 1 MINUS (HOLLOW, ODD HARMONICS), 2 FLANGE (DAMP: THE MIX). DAMP DARKENS THE RING' },
    FOLD: { group: 'SHAPE', ins: [['in', 'a'], ['fold', 'a']], outs: [['out', 'a']], params: [['fold', 2, 0, 16], ['bias', 0, -1, 1]],
      about: 'THE WAVEFOLDER: THE SIGNAL TIMES FOLD, PLUS BIAS, TURNED BACK EACH TIME IT PASSES 1 OR -1. MORE FOLD, MORE HARMONICS' },
    LPG: { group: 'FILTER', ins: [['in', 'a'], ['ctl', 'a']], outs: [['out', 'a']], params: [['mode', 0, 0, 2], ['attack', 2, 0.1, 200], ['fall', 250, 5, 5000], ['hz', 12000, 1, 20000], ['range', 9, 0, 12]],
      about: 'THE LOW-PASS GATE: CTL (0 TO 1) OPENS A FILTER AND THE LEVEL TOGETHER, AT ONCE (ATTACK MS), AND LETS GO SLOWLY (FALL MS), QUICK FROM THE TOP AND LONG AT THE BOTTOM: A PLUCK FROM A PULSE. HZ: FULLY OPEN, RANGE OCTAVES DOWN WHEN SHUT. MODE 0 BOTH, 1 THE LEVEL ALONE, 2 THE FILTER ALONE' },
    FUNC: { group: 'SOURCE', ins: [['trig', 'a'], ['rise', 'c'], ['fall', 'c']], outs: [['out', 'a']], params: [['mode', 0, 0, 2], ['rise', 0.01, 0.0002, 60], ['fall', 0.3, 0.0002, 60], ['shape', 0, -1, 1]],
      about: 'A FUNCTION GENERATOR, 0 TO 1: IT RISES (SECONDS) AND FALLS. MODE 0: FIRED EACH TIME TRIG RISES OVER A HALF. MODE 1: IT CYCLES, AN LFO. MODE 2: HELD AT THE TOP WHILE TRIG IS HIGH, A GATE\'S ENVELOPE. SHAPE BENDS IT: -1 SLOW AT FIRST, 1 QUICK AT FIRST' },
    SLOPE: { group: 'SOURCE', ins: [['in', 'a'], ['trig', 'a'], ['up', 'a'], ['down', 'a']], outs: [['out', 'a'], ['end', 'a']], params: [['rise', 0.05, 0.00001, 60], ['fall', 0.3, 0.00001, 60]],
      about: 'A SLOPE. IT FOLLOWS IN, NO FASTER THAN 1 IN RISE SECONDS UP AND FALL SECONDS DOWN: A LAG. EACH TIME TRIG RISES OVER A HALF IT GOES TO 1 AND BACK, AND HEARS NO OTHER TRIG UNTIL IT IS BACK: AN ENVELOPE, AND A DIVIDER. END IS 1 WHILE IT RESTS WHERE IN IS: INTO ITS OWN TRIG, AN LFO OR AN OSCILLATOR IN TUNE. UP AND DOWN: OCTAVES FASTER' },
    RIDE: { group: 'SOURCE', ins: [['push', 'a'], ['brake', 'a'], ['start', 'a']], outs: [['height', 'a'], ['down', 'a'], ['speed', 'c'], ['at', 'a']],
      params: [['gravity', 1, 0, 16], ['drag', 0.1, 0, 10], ['chain', 1, 0, 50], ...STAGES.slice(0, 8).map(k => prm('h' + k, (8 - k) / 7, 0, 1))],
      about: 'A CAR LET GO ON A TRACK OF EIGHT POSTS. GRAVITY DOES THE REST: FAST IN THE VALLEYS, SLOW OVER THE TOPS. A CHAIN PULLS IT FROM THE LAST POST BACK TO THE FIRST, POSTS A SECOND. TOO SLOW FOR A HILL, IT ROCKS IN THE VALLEY. PUSH DRIVES IT, BRAKE (0 TO 1) SLOWS IT, START PUTS IT ON THE FIRST POST. HEIGHT: HOW HIGH IT IS. DOWN: 1 WHILE IT GOES DOWNHILL, SO IT RISES AT EVERY TOP. SPEED: POSTS A SECOND OVER 10. AT: THE POST IT IS PAST, INTO ROW, GATES OR STAGE' },
    SH: { group: 'SHAPE', ins: [['in', 'a'], ['trig', 'a']], outs: [['out', 'a']], params: [], about: 'SAMPLE AND HOLD: THE SIGNAL AS IT WAS WHEN TRIG LAST ROSE OVER A HALF. NOISE IN: A NEW RANDOM VALUE EACH TIME' },
    SLEW: { group: 'SHAPE', ins: [['in', 'a'], ['up', 'c'], ['down', 'c']], outs: [['out', 'a']], params: [['up', 0.05, 0, 60], ['down', 0.05, 0, 60]], about: 'A SLEW: THE SIGNAL FOLLOWED NO FASTER THAN 1 IN UP SECONDS RISING, DOWN SECONDS FALLING. A GLIDE BETWEEN NOTES; A GATE MADE AN ENVELOPE. A KNOB IN STARTS WHERE THE KNOB IS' },
    STEPS: { group: 'SOURCE', ins: [['hz', 'c'], ['pulse', 'a'], ['reset', 'a'], ['count', 'c']], outs: [['at', 'a'], ['v', 'c']],
      params: [['hz', 4, 0, 1000], ['stages', 8, 1, 16], ['count', 16, 1, 16], ['once', 0, 0, 1], ['timing', 0, -4, 4], ...STAGES.map(k => prm('play' + k, 1, 0, 1)), ...STAGES.map(k => prm('v' + k, 0, -5, 5))],
      about: 'A SEQUENCER\'S STAGES, UP TO SIXTEEN: HZ STAGES A CYCLE OF THE NOTE (HERTZ IN: A SECOND), OR A STAGE EACH TIME PULSE RISES OVER A HALF; RESET BACK TO THE FIRST. AT: THE STAGE AND ITS PLACE IN IT, INTO ROW AND STAGE. COUNT PLAYS THE FIRST SO MANY OF THEM, AND TAKES A CONTROL. PLAY 0 SKIPS A STAGE, ONCE STOPS AT THE LAST. V: A KNOB A STAGE; TIMING, OCTAVES OF PACE A UNIT OF IT' },
    ROW: { group: 'CONTROL', ins: [['at', 'a']], outs: [['v', 'c'], ['glide', 'c']], params: [['stages', 8, 1, 16], ...STAGES.map(k => prm('v' + k, 0, -5, 5))],
      about: 'A ROW OF KNOBS, ONE A STAGE OF THE SEQUENCER CABLED TO AT. V: THE STAGE\'S. GLIDE: EACH SLOPING TO THE NEXT' },
    GATES: { group: 'LOGIC', ins: [['at', 'a']], outs: [['out', 'a']], params: STAGES.map(k => prm('v' + k, 0, 0, 1)),
      about: 'A ROW OF SWITCHES, ONE A STAGE OF THE SEQUENCER CABLED TO AT: 1 WHILE A STAGE THAT IS ON PLAYS' },
    STAGE: { group: 'LOGIC', ins: [['at', 'a']], outs: [['out', 'a']], params: [['stage', 0, 0, 16]],
      about: 'A GATE FROM A SEQUENCER: 1 WHILE STAGE PLAYS, ELSE 0. STAGE 0 IS ITS CLOCK, 1 FOR THE FIRST HALF OF EVERY STAGE' },
    QUANT: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [['scale', 0, 0, 4095], ['key', 0, 0, 11], ['grid', 0, 0, 7]],
      about: 'A QUANTISER: A PITCH IN OCTAVES MOVED TO THE NEAREST NOTE OF THE SONG\'S KEY AND SCALE (SCALE 0), OR OF YOUR OWN: SCALE A SUM OF 1, 2, 4 ... 2048 FOR EACH SEMITONE ABOVE KEY (MAJOR 2741)' },
    AND: { group: 'LOGIC', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: '1 WHILE A AND B ARE BOTH OVER A HALF, ELSE 0' },
    OR: { group: 'LOGIC', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: '1 WHILE A OR B IS OVER A HALF, ELSE 0' },
    GREATER: { group: 'LOGIC', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: '1 WHILE A IS MORE THAN B, ELSE 0: A COMPARATOR' },
    DRIFT: { group: 'SOURCE', ins: [], outs: [['out', 'a']], params: [['rate', 0.5, 0.01, 20], ['depth', 0.02, 0, 1], ['mode', 0, 0, 1]], about: 'A SLOW RANDOM WANDER, -DEPTH TO DEPTH, A NEW AIM RATE TIMES A SECOND, DIFFERENT IN EVERY NOTE (MODE 1: AN OLD OSCILLATOR, STARTING OFF TUNE AND WANDERING SLOWER): INTO A VCO\'S PITCH, AN OSCILLATOR NEVER QUITE IN TUNE' },
    // (VOICE DESIGN, played LIVE) the key that plays the voice, read as a control (KNOTE, microcode version 2): elsewhere 1
    GATE: { group: 'CONTROL', ins: [], outs: [['v', 'c']], params: [], about: 'THE KEY: 1 WHILE IT IS HELD, 0 ONCE IT IS LET GO. INTO A FUNC\'S TRIG (MODE 2), AN ENVELOPE THAT LETS GO WITH THE KEY' },
    VELOCITY: { group: 'CONTROL', ins: [], outs: [['v', 'c']], params: [], about: 'HOW HARD THE KEY WAS STRUCK, 0 TO 1: INTO A GAIN, A LOUDER NOTE; INTO A FILTER, A BRIGHTER ONE' },
    // (a voice's Hz are harmonics of its note: K4 is its samples a cycle) a frequency in real Hz made the harmonic that
    // sounds at it, so an LFO, a clock or a fixed filter in a rack is the same at every pitch (real time at 48 kHz, as
    // FUNC's seconds are); in an effect, Hz as they are at 48 kHz
    NOTE: { group: 'CONTROL', ins: [], outs: [['v', 'c']], params: [], about: 'THE KEY\'S PITCH, IN OCTAVES ABOVE MIDDLE C: INTO A SLOPE\'S UP AND DOWN, AN OSCILLATOR THE KEYBOARD PLAYS' },
    HERTZ: { group: 'CONTROL', ins: [['hz', 'c']], outs: [['v', 'c']], params: [['hz', 1, 0, 20000]], about: 'A FREQUENCY IN REAL HZ. IN A VOICE, THE HARMONIC THAT SOUNDS AT IT: INTO A VCO, AN LFO THE SAME AT EVERY PITCH' },
    // one of the machine's own inserts, run in its C++ (fx: which, NATIVES' place; mode: FILTER's; p1..p4 its settings as
    // its slot keeps them, 0..100 or a list's place), at its own price. Four at most in a design
    NATIVE: { group: 'MACHINE', ins: [['L', 'a'], ['R', 'a'], ['p1', 'c'], ['p2', 'c'], ['p3', 'c'], ['p4', 'c']], outs: [['L', 'a'], ['R', 'a']],
      params: [['fx', 0, 0, NATIVES.length - 1], ['mode', 0, 0, 9], ['p1', 50, 0, 100], ['p2', 50, 0, 100], ['p3', 50, 0, 100], ['p4', 50, 0, 100]],
      about: 'ONE OF THE MACHINE\'S OWN INSERTS, IN ITS C++: P1..P4 ITS FOUR SETTINGS' },
    // a block of your own (roadmap 4): a design saved as one, carried whole in the node (n.block: { name, graph }), so a
    // song needs nothing else. L and R in and out are its IN and OUT; K1..K4 turn its knobs 1..4 (0 to 1; not cabled,
    // the setting). Compiled as the nodes inside it (flatten): no op of its own
    BLOCK: { group: 'BLOCK', ins: [['L', 'a'], ['R', 'a'], ['K1', 'c'], ['K2', 'c'], ['K3', 'c'], ['K4', 'c']], outs: [['L', 'a'], ['R', 'a']],
      params: [['K1', 0.5, 0, 1], ['K2', 0.5, 0, 1], ['K3', 0.5, 0, 1], ['K4', 0.5, 0, 1]], about: 'A BLOCK OF YOUR OWN: A DESIGN SAVED AS ONE. L AND R ITS IN AND OUT, K1 TO K4 ITS KNOBS' },
    // a formula (roadmap 5, SPL's expressions): n.f, its text, written over A and B (what is cabled in) and the knobs K1..K4
    // (0 to 1). Compiled as the nodes it stands for (flatten: ADD, GAIN, LOWPASS ...): no op of its own
    EXPR: { group: 'FORMULA', ins: [['a', 'a'], ['b', 'a']], outs: [['out', 'a']], params: [], about: 'A FORMULA OVER A, B AND THE KNOBS K1 TO K4: A * (1 + LFO(5) * K1)' },
    // THE STUDIOS (roadmap 1b): a ramp (BPHASE alone), and a tape with four heads (one line, four DTAPs, each head's
    // time a signal: read a sample at a time, so a head may move, which is wow, flutter, a grain, a change of speed)
    RAMP: { group: 'SOURCE', ins: [['hz', 'c']], outs: [['out', 'a']], params: [['hz', 1, 0, 20000], ['phase', 0, 0, 1]], about: 'A RAMP FROM 0 TO 1, HZ TIMES A SECOND, STARTING AT PHASE: INTO SINE AN OSCILLATOR, INTO A HEAD\'S TIME A GRAIN' },
    // (spec 72) one sample late: a loop through it runs a sample at a time (the nodes on the loop in a SAMPLE region)
    Z1: { group: 'TIME', ins: [['in', 'a']], outs: [['out', 'a']], params: [], about: 'ONE SAMPLE LATE. A LOOP MAY GO THROUGH IT: THE NODES ON THE LOOP RUN A SAMPLE AT A TIME (A HAND-MADE FILTER, A STRING)' },
    TAPE: { group: 'TIME', ins: [['in', 'a'], ['t1', 'a'], ['t2', 'a'], ['t3', 'a'], ['t4', 'a']], outs: [['h1', 'a'], ['h2', 'a'], ['h3', 'a'], ['h4', 'a']], params: [['t1', 0.25, 0.0015, 6.4], ['t2', 0.5, 0.0015, 6.4], ['t3', 0.75, 0.0015, 6.4], ['t4', 1, 0.0015, 6.4], ['max', 1, 0.01, 6.4]], about: 'A TAPE WITH FOUR HEADS: EACH PLAYS WHAT WENT IN ITS T SECONDS AGO, AND T MAY MOVE (MAX: ITS MEMORY). A LOOP MAY GO THROUGH IT' },
    // ---- (49.6) SPECTRAL: a spectrum ('s', a frame register) made by FFT (a frame of SIZE points, a hop of a quarter),
    // worked on bin by bin, heard through IFFT a frame late. Every spectrum in a design is of one size
    FFT: { group: 'SPECTRAL', ins: [['in', 'a']], outs: [['spec', 's']], params: [['size', 1024, 256, 2048]], about: 'THE SIGNAL AS A SPECTRUM: SIZE POINTS (256, 512, 1024 OR 2048), A NEW ONE EVERY QUARTER' },
    IFFT: { group: 'SPECTRAL', ins: [['spec', 's']], outs: [['out', 'a']], params: [], about: 'A SPECTRUM HEARD AGAIN, A FRAME LATE' },
    FREEZE: { group: 'SPECTRAL', ins: [['spec', 's'], ['hold', 'c']], outs: [['spec', 's']], params: [['hold', 0, 0, 1]], about: 'WHILE HOLD IS OVER A HALF: THE SPECTRUM HELD, EACH BIN STILL TURNING' },
    BLUR: { group: 'SPECTRAL', ins: [['spec', 's'], ['amt', 'c'], ['ms', 'c']], outs: [['spec', 's']], params: [['amt', 0.9, 0, 0.999], ['ms', 0, 0, 10000]], about: 'EACH BIN\'S LEVEL SMEARED OVER TIME: BY AMT EACH HOP, OR OVER MS (THE LONGER OF THE TWO)' },
    SHIFT: { group: 'SPECTRAL', ins: [['spec', 's'], ['bins', 'c'], ['hz', 'c']], outs: [['spec', 's']], params: [['bins', 4, -512, 512], ['hz', 0, -8000, 8000]], about: 'THE SPECTRUM MOVED UP (OR DOWN) BY BINS PLUS HZ (A BIN IS THE RATE OVER THE SIZE)' },
    MORPH: { group: 'SPECTRAL', ins: [['a', 's'], ['b', 's'], ['mag', 'c'], ['phase', 'c']], outs: [['spec', 's']], params: [['mag', 0.5, 0, 1], ['phase', 0.5, 0, 1]], about: 'A TOWARD B: THE LEVELS BY MAG, THE PHASES BY PHASE. B NOT CABLED: THE KEY\'S SPECTRUM' },
    KEEP: { group: 'SPECTRAL', ins: [['spec', 's'], ['n', 'c']], outs: [['spec', 's']], params: [['n', 16, 0, 1025]], about: 'THE N LOUDEST BINS, THE REST SILENT' },
    ROBOT: { group: 'SPECTRAL', ins: [['spec', 's']], outs: [['spec', 's']], params: [['whisper', 0, 0, 1]], about: 'EVERY PHASE ZERO: A ROBOT. WHISPER 1: EVERY PHASE AT RANDOM' },
    VOCODE: { group: 'SPECTRAL', ins: [['carrier', 's'], ['mod', 's'], ['width', 'c']], outs: [['spec', 's']], params: [['width', 8, 1, 64]], about: 'THE CARRIER FLATTENED, THEN SHAPED BY MOD\'S ENVELOPE (SMOOTHED OVER WIDTH BINS). MOD NOT CABLED: THE KEY\'S SPECTRUM' },
    BINS: { group: 'SPECTRAL', ins: [['spec', 's'], ['lo', 'c'], ['hi', 'c'], ['pass', 'c'], ['stop', 'c']], outs: [['spec', 's']],
      params: [['lo', 200, 0, 24000], ['hi', 2000, 0, 24000], ['pass', 1, 0, 16], ['stop', 0, 0, 16]], about: 'THE BINS FROM LO TO HI TIMES PASS, THE REST TIMES STOP' },
    CURVE: { group: 'SPECTRAL', ins: [['spec', 's'], ['curve', 'a']], outs: [['spec', 's']], params: [], about: 'EACH BIN TIMES A CURVE: CURVE\'S 64 SAMPLES SPREAD ACROSS THE BINS, LOW TO HIGH' },
    CONV: { group: 'SPECTRAL', ins: [['in', 'a']], outs: [['out', 'a']], params: [['ir', 3, 0, 4], ['ms', 20, 1, 50]], about: 'THROUGH AN IMPULSE (IR: ROOM, SHEET, COIL, BOX 1X12, BOX 4X12), ITS FIRST MS. NONE LATE' },
    // ---- (spec 73) the newer instructions as nodes: the song's clock (BCLOCK), a loop through a line a sample at a time
    // (DLOOP), twice the rate (BUP .. BDOWN), a table (TREAD), and the band bank ('v': a vector register, its lanes)
    CLOCK: { group: 'TIME', ins: [['beats', 'c']], outs: [['phase', 'a']], params: [['beats', 4, 0.0625, 64], ['hold', 0, 0, 1]], about: 'THE SONG\'S CLOCK: A RAMP FROM 0 TO 1 EVERY BEATS, LOCKED TO THE BAR. HOLD 1: IT STOPS WITH THE SONG' },
    FEEDBACK: { group: 'TIME', ins: [['in', 'a'], ['secs', 'a'], ['fb', 'c'], ['damp', 'c']], outs: [['out', 'a']], params: [['secs', 0.005, 0.00005, 1], ['fb', 0.5, -0.999, 0.999], ['damp', 0, 0, 0.99], ['max', 0.1, 0.01, 1], ['tap', 0, 0, 1]],
      about: 'A LOOP THROUGH A LINE, A SAMPLE AT A TIME: THE SIGNAL PLUS WHAT CAME OUT SECS AGO TIMES FB (DAMP DARKENS IT): A COMB, A FLANGER. SECS TAKES A SIGNAL. TAP 1: THE ECHO ALONE' },
    UP: { group: 'RATE', ins: [['in', 'a']], outs: [['out', 'a']], params: [['rate', 0, 0, 4]], about: 'ANOTHER RATE: THE NODES FROM HERE TO ITS DOWN RUN AT IT. RATE 0 X2, 1 X4, 2 X8 (A CLIP OR A FOLD ALIASES LESS, AT TWO, FOUR, EIGHT TIMES THE PRICE), 3 /2, 4 /4 (A SLOW PART AT HALF OR A QUARTER THE PRICE). A ONE-SAMPLE LOOP INSIDE RUNS AT IT' },
    DOWN: { group: 'RATE', ins: [['in', 'a']], outs: [['out', 'a']], params: [], about: 'BACK TO THE SONG\'S RATE FROM ITS UP' },
    TABLE: { group: 'SHAPE', ins: [['in', 'a']], outs: [['out', 'a']], params: [['wave', 0, 0, 5], ['mode', 0, 0, 1]],
      about: 'A TABLE READ. MODE 0: A WAVE PLAYED BY A PHASE (A RAMP IN): SINE, TRIANGLE, SAW, SQUARE, HALF SINE, PULSE. MODE 1: THE SIGNAL (-1 TO 1) THROUGH A CURVE: SINE, TANH, FOLD, CUBE, STEPS, THIRD HARMONIC' },
    BANK: { group: 'BANK', ins: [['in', 'a'], ['lo', 'c'], ['hi', 'c']], outs: [['bands', 'v']], params: [['bands', 16, 1, 32], ['lo', 100, 20, 20000], ['hi', 8000, 20, 20000], ['q', 4, 0.5, 40], ['steep', 0, 0, 1]],
      about: 'A BANK OF BAND-PASSES, EVEN IN OCTAVES FROM LO TO HI: THE SIGNAL AS BANDS. STEEP 1: TWO A BAND' },
    ENVS: { group: 'BANK', ins: [['bands', 'v'], ['fall', 'c']], outs: [['bands', 'v']], params: [['rise', 2, 0.1, 1000], ['fall', 50, 0.1, 5000]], about: 'EACH BAND\'S LEVEL, RISING IN RISE MS AND FALLING IN FALL MS' },
    TIMES: { group: 'BANK', ins: [['a', 'v'], ['b', 'v']], outs: [['bands', 'v']], params: [], about: 'TWO BANKS MULTIPLIED BAND BY BAND: ONE\'S LEVELS ON THE OTHER\'S BANDS, A VOCODER' },
    TURN: { group: 'BANK', ins: [['bands', 'v'], ['by', 'c']], outs: [['bands', 'v']], params: [['by', 1, -32, 32]], about: 'THE BANDS MOVED ROUND: BAND I TAKES BAND I + BY' },
    SUM: { group: 'BANK', ins: [['bands', 'v']], outs: [['out', 'a']], params: [], about: 'THE BANDS ADDED BACK INTO ONE SIGNAL' },
    SPREAD: { group: 'BANK', ins: [['bands', 'v'], ['width', 'c']], outs: [['L', 'a'], ['R', 'a']], params: [['width', 0.5, 0, 1]], about: 'THE BANDS PANNED LEFT AND RIGHT IN TURN, BY WIDTH' },
    BAND: { group: 'BANK', ins: [['bands', 'v']], outs: [['out', 'a']], params: [['band', 0, 0, 31]], about: 'ONE BAND ALONE (0 THE LOWEST)' },
  };

  // ---------------------------------------------------------------- EXPR: a formula as the nodes it stands for
  // its functions: [node type, its inputs by place (a: a signal, c: a control, or a signal that may be left out; p: a
  // setting, a number only), a param's name for each p]. A missing last argument takes the node's default; a number into
  // a c with a setting of its name is that setting. THE RACKS' blocks are functions too: ladder(x, hz, res, drive), svf(x, hz, res, mode), diode(x, hz, res, drive), comb(x, hz, res, mode),
  // fold(x, fold, bias), slew(x, up, down: up if left out), quant(x, scale, key), sh(x, trig), lpg(x, ctl, fall),
  // func(trig, rise, fall, mode), vco(hz) (its saw), drift(rate, depth); and, in a voice, gate() and velocity()
  /** @type {Record<string, [string, string[], string[]]>} */
  const FORMULA_FNS = {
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
  };
  // QUANT's GRID: 0 the scale said (or the song's), octaves, fifths, a major chord, a minor, a major scale, a minor, all twelve
  const GRIDS = [0, 1, 129, 145, 137, 2741, 1453, 4095];
  const FORMULA_MAX = 200, FORMULA_NODES = 48;
  /**
   * A formula's text read: { e } its tree, or { error }. Numbers, A, B (IN for A), K1..K4, PI; + - * /, a minus before;
   * brackets; the functions of FORMULA_FNS. The same words and order as SPL's expressions. lang: another design tool's
   * words read by the same parser (a mangle's formulas, os/core/spl-mangle.js): its names, its functions (each [fewest,
   * most] arguments), and % and the comparisons beside + - * /
   * @param {string} src @param {{ name: (n: string) => boolean, fns: Record<string, number[]>, hint?: string }} [lang]
   * @returns {{ e?: MicroFormulaExpr, error?: string }}
   */
  function formula(src, lang) {
    const s = String(src || '').trim(); if (!s) return { error: 'An empty formula' };
    if (s.length > FORMULA_MAX) return { error: 'A formula of ' + FORMULA_MAX + ' characters at most' };
    /** @typedef {{ t: 'num', v: number } | { t: 'id' | 'op', v: string }} FTok */
    /** @type {FTok[]} */ const tk = []; let i = 0;
    while (i < s.length) {
      const ch = s[i] || '';
      if (/\s/.test(ch)) { ++i; continue; }
      const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i)) || /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i)) || (lang ? /^(==|!=|<=|>=|[-+*/%<>(),])/ : /^[-+*/(),]/).exec(s.slice(i));
      if (!m) return { error: 'What is ' + ch + '?' };
      const w = m[0];
      tk.push(/^[\d.]/.test(w) ? { t: 'num', v: +w } : /^\w/.test(w) ? { t: 'id', v: w } : { t: 'op', v: w });
      i += w.length;
    }
    let p = 0;
    const peek = () => tk[p];
    const isOp = (/** @type {string} */ v) => { const t = tk[p]; return !!t && t.t === 'op' && t.v === v; };
    const want = (/** @type {string} */ v) => { const t = tk[p]; if (!isOp(v)) throw new Error(t ? 'A ' + v + ' wanted before ' + String(t.v) : 'A ' + v + ' wanted at the end'); ++p; };
    /** @returns {MicroFormulaExpr} */
    const atom = () => {
      const t = tk[p++]; if (!t) throw new Error('The formula stops short');
      if (t.t === 'num') return { k: 'num', v: t.v };
      if (t.t === 'op' && t.v === '-') return { k: 'neg', a: atom() };
      if (t.t === 'op' && t.v === '(') { const e = bin(0); want(')'); return e; }
      if (t.t === 'id') {
        const nm = t.v.toLowerCase();
        if (isOp('(')) {
          ++p;
          const lf = lang ? lang.fns[nm] : undefined, ff = lang ? undefined : FORMULA_FNS[nm];
          if (!lf && !ff) throw new Error('There is no function called ' + nm);
          /** @type {MicroFormulaExpr[]} */ const args = [];
          if (!isOp(')')) { args.push(bin(0)); while (isOp(',')) { ++p; args.push(bin(0)); } } want(')');
          if (lf) { const lo = lf[0] ?? 0, hi = lf[1] ?? lo; if (args.length < lo || args.length > hi) throw new Error(nm + ' takes ' + hi + (hi === 1 ? ' thing' : ' things')); return { k: 'fn', f: nm, args }; }
          if (!ff) throw new Error('There is no function called ' + nm);
          if (args.length > ff[1].length) throw new Error(nm + ' takes ' + ff[1].length + (ff[1].length === 1 ? ' thing' : ' things'));
          const need = Math.max(ff[1].filter(q => q === 'a').length, ff[1].length ? 1 : 0); // (the signals; the rest take the node's settings)
          if (args.length < need) throw new Error(nm + ' wants ' + need + (need === 1 ? ' thing' : ' things'));
          return { k: 'fn', f: nm, args };
        }
        if (lang) { if (lang.name(nm)) return { k: 'var', n: nm }; throw new Error('There is no name ' + nm + (lang.hint ? ': ' + lang.hint : '')); }
        if (nm === 'a' || nm === 'in' || nm === 'b' || /^k[1-4]$/.test(nm) || nm === 'pi') return { k: 'var', n: nm === 'in' ? 'a' : nm };
        throw new Error('There is no name ' + nm + ': a, b, k1 to k4 or pi');
      }
      throw new Error('What is ' + t.v + ' doing there?');
    };
    /** @type {Record<string, number>} */
    const PR = lang ? { '==': 1, '!=': 1, '<': 2, '<=': 2, '>': 2, '>=': 2, '+': 3, '-': 3, '*': 4, '/': 4, '%': 4 } : { '+': 1, '-': 1, '*': 2, '/': 2 };
    /** @param {number} min @returns {MicroFormulaExpr} */
    const bin = min => { let l = atom(); for (;;) { const t = peek(); const pr = t && t.t === 'op' ? PR[t.v] : undefined; if (!t || t.t !== 'op' || pr === undefined || pr <= min) return l; ++p; l = { k: 'bin', op: t.v, a: l, b: bin(pr) }; } };
    try { const e = bin(0); const extra = tk[p]; if (extra) throw new Error('More than wanted: ' + String(extra.v)); return { e }; }
    catch (x) { return { error: x instanceof Error ? x.message : String(x) }; }
  }
  /**
   * An EXPR node as the nodes it stands for: { nodes, wires, out: { from, out } } (out null for a formula that is 0), or a
   * string, what is wrong. feed: what is cabled into its A and B ({ from, out }, or none: 0)
   * @param {MicroNode} n @param {Record<number, { from: string, out: string | number }>} feed
   */
  function formulaNodes(n, feed) {
    const r = formula(n.f || ''); if (r.error || !r.e) return 'FORMULA ' + n.id + ': ' + (r.error || 'An empty formula');
    /** @type {MicroNode[]} */ const nodes = [];
    /** @type {MicroWire[]} */ const wires = [];
    const add = (/** @type {string} */ type, /** @type {Record<string, number>} */ p) => { const id = n.id + '/' + type.toLowerCase().replace(/\W/g, '') + nodes.length; nodes.push({ id, type, x: 0, y: 0, p: p || {} }); if (nodes.length > FORMULA_NODES) throw new Error('A formula of ' + FORMULA_NODES + ' nodes at most'); return id; };
    // a value: { v } a number; { from, out, c } a node's output, c true for a control
    /** @typedef {{ v: number } | { from: string, out: string | number, c: boolean }} Val */
    const num = (/** @type {Val} */ x) => 'v' in x;
    const wire = (/** @type {Val} */ x, /** @type {string} */ to, /** @type {string | number} */ inp, /** @type {boolean} */ ctl) => {
      if ('v' in x) { const k = add('NUMBER', { v: x.v }); wires.push({ from: k, out: 0, to, in: inp }); return; }
      if (ctl && !x.c) { const k = add('CONTROL', {}); wires.push({ from: x.from, out: x.out, to: k, in: 0 }); wires.push({ from: k, out: 0, to, in: inp }); return; }
      wires.push({ from: x.from, out: x.out, to, in: inp });
    };
    /** @param {string} type @param {(Val | undefined)[]} ins @param {Record<string, number>} [p] @returns {Val} */
    const node = (type, ins, p = {}) => {
      const id = add(type, p || {}), T = NODES[type];
      ins.forEach((x, k) => { if (x) wire(x, id, k, T?.ins[k]?.[1] === 'c'); });
      return { from: id, out: 0, c: T?.outs[0]?.[1] === 'c' };
    };
    /** @param {MicroFormulaExpr} e @returns {Val} */
    const ev = e => {
      if (e.k === 'num') return { v: e.v };
      if (e.k === 'var') {
        if (e.n === 'pi') return { v: Math.PI };
        if (e.n === 'a' || e.n === 'b') { const f = feed[e.n === 'a' ? 0 : 1]; return f ? { from: f.from, out: f.out, c: false } : { v: 0 }; }
        return node('KNOB', [], { knob: +(e.n[1] || 1) - 1, lo: 0, hi: 1 });
      }
      if (e.k === 'neg') { const a = ev(e.a); return 'v' in a ? { v: -a.v } : mul(a, { v: -1 }); }
      if (e.k === 'bin') {
        const a = ev(e.a), b = ev(e.b);
        if (e.op === '+') return plus(a, b);
        if (e.op === '-') return plus(a, 'v' in b ? { v: -b.v } : mul(b, { v: -1 }));
        if (e.op === '*') return mul(a, b);
        if (!('v' in b)) throw new Error('Divide only by a number');
        if (b.v === 0) throw new Error('A division by 0');
        return mul(a, { v: 1 / b.v });
      }
      const f = FORMULA_FNS[e.f];
      if (!f) throw new Error('There is no function called ' + e.f);
      const T = NODES[f[0]];
      if (!T) throw new Error('There is no node ' + f[0]);
      const args = e.args.map(ev);
      /** @type {Record<string, number>} */ const p = {};
      /** @type {(Val | undefined)[]} */ const ins = [];
      f[1].forEach((kind, k) => {
        const x = args[k]; if (!x) return;
        if (kind === 'p') {
          if (!('v' in x)) throw new Error(e.f + '\'s ' + (f[2][k] ?? '') + ' is a number');
          const q = T.params.find(z => z[0] === f[2][k]);
          if (q) p[q[0]] = Math.max(q[2], Math.min(q[3], x.v));
          return;
        }
        // a number into a control input with a setting of its name: the setting (no node)
        const inName = T.ins[k]?.[0];
        const q = inName ? T.params.find(z => z[0] === inName) : undefined;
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
        if ('c' in a && a.c) return node('Cx', [a, b]);
        if (Math.abs(b.v) <= 16) return node('GAIN', [a], { amt: b.v });
        return node('MULT', [a, b]); }
      const ac = 'c' in a && a.c, bc = 'c' in b && b.c;
      if (ac && bc) return node('Cx', [a, b]);
      if (ac !== bc) { const [s, k] = ac ? [b, a] : [a, b]; return node('GAIN', [s, k]); }
      return node('MULT', [a, b]);
    };
    try { const v = ev(r.e); return { nodes, wires, out: 'v' in v ? (v.v === 0 ? null : { from: add('NUMBER', { v: v.v }), out: 0 }) : { from: v.from, out: v.out } }; }
    catch (x) { return 'FORMULA ' + n.id + ': ' + (x instanceof Error ? x.message : String(x)); }
  }
  /** a graph with its formulas opened (EXPR nodes replaced by the nodes they stand for) @param {MicroGraph} graph @returns {MicroGraph | string} */
  function openFormulas(graph) {
    if (!graph.nodes.some(n => n && n.type === 'EXPR')) return graph;
    const exprIns = NODES.EXPR?.ins || [];
    const port = (/** @type {[string, string][]} */ list, /** @type {string | number} */ x) => typeof x === 'number' ? (x >= 0 && x < list.length ? x : -1) : list.findIndex(p => p[0] === x);
    /** @type {MicroNode[]} */ const nodes = [];
    /** @type {MicroWire[]} */ let wires = (graph.wires || []).map(w => Object.assign({}, w));
    for (const n of graph.nodes) {
      if (!n || n.type !== 'EXPR') { nodes.push(n); continue; }
      /** @type {Record<number, MicroWire>} */ const feed = {};
      for (const w of wires) if (w.to === n.id) { const i = port(exprIns, w.in); if (i < 0) return 'A CABLE TO A SOCKET THAT IS NOT THERE'; feed[i] = w; }
      const r = formulaNodes(n, feed); if (typeof r === 'string') return r;
      wires = wires.filter(w => w.to !== n.id);
      nodes.push(...r.nodes); wires.push(...r.wires);
      wires = wires.flatMap(w => w.from !== n.id ? [w] : r.out ? [Object.assign({}, w, r.out)] : []);
    }
    return Object.assign({}, graph, { nodes, wires });
  }
  // (spec 73) TABLE's tables: mode 0 a cycle of TABLE_N points (a wave by its phase), mode 1 TABLE_N + 1 across -1..1 (a curve)
  const TABLE_N = 512;
  /** @type {((p: number) => number)[]} */
  const TABLE_WAVES = [p => Math.sin(2 * Math.PI * p), p => p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4, p => p < 0.5 ? 2 * p : 2 * p - 2, p => p < 0.5 ? 1 : -1, p => 2 * Math.abs(Math.sin(Math.PI * p)) - 1, p => p < 0.25 ? 1 : -1];
  /** @type {((x: number) => number)[]} */
  const TABLE_CURVES = [x => Math.sin(Math.PI / 2 * x), x => Math.tanh(3 * x) / Math.tanh(3), x => Math.sin(Math.PI * 1.5 * x), x => x * x * x, x => Math.round(4 * x) / 4, x => 4 * x * x * x - 3 * x];
  const tableOf = (/** @type {number} */ w, /** @type {number} */ mode) => {
    const f = (mode === 0 ? TABLE_WAVES[w] : TABLE_CURVES[w]) ?? (p => p);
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
    const by = new Map(graph.nodes.filter(Boolean).map(n => [n.id, n]));
    /** @type {Map<string, MicroWire[]>} */ const into = new Map();
    /** @type {MicroWire[]} */ const rest = [];
    const at = (/** @type {MicroWire} */ w) => { const T = NODES[(by.get(w.to) || { type: '' }).type]; return T ? typeof w.in === 'number' ? w.in : T.ins.findIndex(q => q[0] === w.in) : -1; };
    for (const w of graph.wires || []) { const i = at(w), t = by.get(w.to), kind = i >= 0 && t ? NODES[t.type]?.ins[i]?.[1] : undefined; if (kind !== 'a' && kind !== 'c') { rest.push(w); continue; } const k = w.to + ':' + i; into.set(k, (into.get(k) || []).concat(w)); }
    const out = graph.nodes.find(n => n && n.type === 'OUT'), lone = out && into.has(out.id + ':1') && !into.has(out.id + ':0');
    const raw = (/** @type {MicroWire} */ w) => { const a = by.get(w.from), T = a && NODES[a.type]; return !!T && (typeof w.out === 'number' ? T.outs[w.out] : T.outs.find(q => q[0] === w.out))?.[1] === 'a'; };
    const steers = (/** @type {MicroWire} */ w) => NODES[(by.get(w.to) || { type: '' }).type]?.ins[at(w)]?.[1] === 'c';
    if (!lone && ![...into.values()].some(l => { const w0 = l[0]; return l.length > 1 || (!!w0 && steers(w0) && raw(w0)); })) return graph;
    /** @type {MicroNode[]} */ const more = [];
    /** @type {MicroWire[]} */ const wires = rest.slice();
    for (const [k, l] of into) {
      const w0 = l[0]; if (!w0) continue;
      const t = by.get(w0.to); if (!t) continue;
      const i = at(w0), type = NODES[t.type]?.ins[i]?.[1] === 'c' ? 'C+' : 'ADD', to = lone && t === out ? 0 : i;
      if (type === 'C+') l.forEach((w, n) => { if (!raw(w)) return; const id = k + '~' + n; more.push({ id, type: 'CONTROL', x: 0, y: 0, p: {} }); wires.push({ from: w.from, out: w.out, to: id, in: 0 }); l[n] = { ...w, from: id, out: 0 }; });
      const first = l[0]; if (!first) continue;
      /** @type {{ from: string, out: string | number }} */
      let last = { from: first.from, out: first.out };
      l.slice(1).forEach((w, n) => { const id = k + '+' + n; more.push({ id, type, x: 0, y: 0, p: {} }); wires.push({ from: last.from, out: last.out, to: id, in: 0 }, { from: w.from, out: w.out, to: id, in: 1 }); last = { from: id, out: 0 }; });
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
    if (depth >= BLOCK_DEPTH) return 'BLOCKS ' + BLOCK_DEPTH + ' DEEP AT MOST';
    const port = (/** @type {[string, string][]} */ list, /** @type {string | number} */ x) => typeof x === 'number' ? (x >= 0 && x < list.length ? x : -1) : list.findIndex(p => p[0] === x);
    const blkIns = NODES.BLOCK?.ins || [], blkOuts = NODES.BLOCK?.outs || [], inOuts = NODES.IN?.outs || [], outIns = NODES.OUT?.ins || [];
    /** @type {MicroNode[]} */ const nodes = [];
    /** @type {MicroWire[]} */ let wires = (graph.wires || []).map(w => Object.assign({}, w));
    for (const n of graph.nodes) {
      if (!n || n.type !== 'BLOCK') { nodes.push(n); continue; }
      const inner0 = n.block && n.block.graph; if (!inner0 || !Array.isArray(inner0.nodes)) return 'BLOCK ' + n.id + ' HAS NOTHING IN IT';
      const passes = typeof window !== 'undefined' && window.S88RackPasses;
      const prepared = passes ? passes.prepare(inner0) : inner0;
      if ('error' in prepared && typeof prepared.error === 'string' && prepared.error) return prepared.error;
      const inner = flatten(prepared, depth + 1);
      if (typeof inner === 'string') return inner;
      const id = (/** @type {string} */ x) => n.id + '/' + x;
      const ins = inner.nodes.filter(m => m.type === 'IN').map(m => m.id), outs = inner.nodes.filter(m => m.type === 'OUT').map(m => m.id);
      // what feeds the block: its L, R and K1..K4 by place
      /** @type {Record<number, MicroWire>} */ const feed = {};
      for (const w of wires) if (w.to === n.id) { const i = port(blkIns, w.in); if (i < 0) return 'A CABLE TO A SOCKET THAT IS NOT THERE'; feed[i] = w; }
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
        if (ins.includes(w.from)) { const f = feed[port(inOuts, w.out)]; if (f) wires.push({ from: f.from, out: f.out, to: id(w.to), in: w.in }); continue; }
        wires.push({ from: id(w.from), out: w.out, to: id(w.to), in: w.in });
      }
      // what the block feeds: from what feeds its OUT's L or R (its IN's, straight through: what feeds the block)
      const src = (/** @type {number} */ o) => { const w = (inner.wires || []).find(x => outs.includes(x.to) && port(outIns, x.in) === o); if (!w) return null;
        if (ins.includes(w.from)) { const f = feed[port(inOuts, w.out)]; return f ? { from: f.from, out: f.out } : null; } return { from: id(w.from), out: w.out }; };
      wires = wires.flatMap(w => { if (w.from !== n.id) return [w]; const s = src(port(blkOuts, w.out)); return s ? [Object.assign({}, w, s)] : []; });
    }
    return flatten(Object.assign({}, graph, { nodes, wires }), depth + 1);
  }

  /** @param {MicroNode} n @param {string} name */
  const P = (n, name) => { const type = NODES[n.type]; if (!type) throw new TypeError("Cannot read properties of undefined (reading 'params')"); const d = type.params.find(p => p[0] === name); const v = n.p && n.p[name] != null ? +n.p[name] : d ? d[1] : 0; return d ? Math.min(d[3], Math.max(d[2], v)) : v; };
  // The panel reads exactly the same transfer curve as the compiler.
  /** @param {MicroNode} n */
  function knobRange(n) {
    const lo=P(n,'lo'), hi=P(n,'hi');
    return {k:Math.round(P(n,'knob')),lo,hi,exp:P(n,'curve')>=0.5 && lo>0 && hi>0};
  }

  // design.dsp uses compact rows so a patch still looks like a patch in
  // Script. The catalog and Run both check it against the actual chip.
  /** @param {{name?:unknown, about?:unknown, knobs?:unknown, defaults?:unknown, nodes?:unknown, wires?:unknown}} a @param {{list:string,index:number}} [trace] @returns {MicroGraph} */
  function patch(a,trace) {
    const {name, about, knobs, defaults, nodes, wires} = a;
    if (typeof name!=='string' || !name.trim() || name.length>24) throw Error('Give the patch a name of 1 to 24 characters.');
    if (about!=null && (typeof about!=='string' || about.length>160)) throw Error('Keep the patch description within 160 characters.');
    if (!Array.isArray(knobs) || knobs.length<4 || knobs.length>NKNOB || knobs.some(k=>typeof k!=='string' || !k.trim() || k.length>10))
      throw Error('List 4 to 16 knob labels of 1 to 10 characters.');
    /** @type {string[]} */ const knobList = knobs.map(String);
    /** @type {number[] | null} */ let defList = null;
    if (defaults!=null) {
      if (!Array.isArray(defaults) || defaults.length!==knobs.length || defaults.some(k=>typeof k!=='number' || !Number.isInteger(k) || k<0 || k>100))
        throw Error('Give each knob one starting value from 0 to 100.');
      defList = defaults.map(Number);
    }
    if (!Array.isArray(nodes) || !Array.isArray(wires)) throw Error('Include a nodes list and a wires list.');
    /** @type {Map<string, MicroNodeType>} */ const types=new Map();
    /** @type {MicroGraph} */
    const graph={knobs:knobList,nodes:[],wires:[]};
    if (defList) graph.defaults=defList;
    for (const [i,row] of nodes.entries()) {
      if (trace) { trace.list='nodes'; trace.index=i; }
      if (!Array.isArray(row) || row.length<4 || row.length>5)
        throw Error('Node '+(i+1)+' needs [id, type, x, y] and optional settings.');
      const id = row[0], type = row[1], x = row[2], y = row[3], settings = row.length === 5 ? row[4] : {};
      if (typeof id!=='string' || !/^[A-Za-z0-9_.]{1,24}$/.test(id) || types.has(id))
        throw Error('Node '+(i+1)+' needs a unique id. Check "'+String(id)+'".');
      const def = typeof type==='string' && Object.hasOwn(NODES,type) ? NODES[type] : undefined;
      if (!def || typeof type!=='string') throw Error('Unknown DSP node "'+String(type)+'" on '+id+'.');
      if (typeof x!=='number' || typeof y!=='number' || !Number.isInteger(x) || !Number.isInteger(y) || x<0 || y<0) throw Error(id+' needs whole board coordinates at or above zero.');
      if (!settings || typeof settings!=='object' || Array.isArray(settings)) throw Error('Use a map of settings for '+id+'.');
      /** @type {Record<string, number>} */ const p={};
      for (const [key,value] of Object.entries(settings)) {
        const range=def.params.find(([k])=>k===key);
        if (!range) throw Error(id+' has no '+key+' setting. '+(def.params.length?'Choose '+def.params.map(r=>r[0]).join(', ')+'.':type+' has no settings.'));
        /** @type {unknown} */ let v=value;
        if (type==='NATIVE' && key==='fx' && typeof v==='string') {
          v=NATIVES.findIndex(([n])=>n===value);
          if (typeof v==='number' && v<0) throw Error('Unknown native insert "'+String(value)+'" on '+id+'.');
        }
        if (typeof v!=='number' || !Number.isFinite(v) || v<range[2] || v>range[3])
          throw Error('Set '+id+'.'+key+' between '+range[2]+' and '+range[3]+'.');
        p[key]=v;
      }
      if (type==='KNOB' && p.knob!=null && (!Number.isInteger(p.knob) || p.knob>=knobs.length))
        throw Error('Set '+id+'.knob to a label index from 0 to '+(knobs.length-1)+'.');
      types.set(id,def);
      graph.nodes.push({id,type,x,y,p});
    }
    /** @type {Set<string>} */ const feeds=new Set();
    for (const [i,row] of wires.entries()) {
      if (trace) { trace.list='wires'; trace.index=i; }
      const label='Wire '+(i+1);
      if (!Array.isArray(row) || row.length!==4) throw Error(label+' needs [from, output, to, input].');
      const from = row[0], out = row[1], to = row[2], input = row[3];
      /** @type {[unknown, unknown, 'outs' | 'ins'][]} */
      const ends = [[from,out,'outs'],[to,input,'ins']];
      for (const [id,socket,side] of ends) {
        const td = typeof id==='string' ? types.get(id) : undefined;
        if (!td || typeof id!=='string') throw Error(label+' names an unknown node "'+String(id)+'".');
        const names=td[side].map(([key])=>key);
        if (!(typeof socket==='number' && Number.isInteger(socket) && socket>=0 && socket<names.length) && !(typeof socket==='string' && names.includes(socket)))
          throw Error(label+' cannot use '+id+'.'+String(socket)+'. '+(names.length?'Choose '+names.join(', ')+'.':'Check the cable direction.'));
      }
      const toDef = typeof to==='string' ? types.get(to) : undefined;
      if (typeof from!=='string' || typeof to!=='string' || !toDef || (typeof out!=='string' && typeof out!=='number') || (typeof input!=='string' && typeof input!=='number')) continue;
      const port=typeof input==='number' ? input : toDef.ins.findIndex(([nm])=>nm===input);
      const key=to+':'+port;
      if (feeds.has(key)) throw Error(label+' connects a second cable to '+to+'.'+String(input)+'.');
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
   * (KEEP: a voice's, which the engine takes to its groups), or added to OUT (an effect's, which has nowhere else to go) */
  const AUX_OUTS = 4, AUX_PORT = 8;
  /** @typedef {{ from: string, out: string | number, amt: number }} AuxTap
   * @typedef {{ n: number, L: AuxTap[], R: AuxTap[] }} AuxPair
   * @typedef {MicroNode & { aux?: number, src?: { node: CompNode, out: number }, k?: number }} CompNode */
  /** @param {MicroGraph} graph @returns {AuxPair[]} */
  const auxPairs = graph => {
    /** @type {AuxPair[]} */ const pairs = [];
    const side = (/** @type {MicroNode} */ n, /** @type {number} */ i) => (graph.wires || []).filter(w => w.to === n.id && (w.in === i || w.in === 'LR'[i])).map(w => ({ from: w.from, out: w.out, amt: Number((n.p && n.p.amt) ?? 1) }));
    for (const x of graph.nodes) if (x && x.type === 'AUX OUT') {
      const L = side(x, 0), R = side(x, 1), n = Math.max(1, Math.min(AUX_OUTS, Math.round((x.p && x.p.n) ?? 1))); if (!L.length && !R.length) continue;
      let q = pairs.find(z => z.n === n); if (!q) pairs.push(q = { n, L: [], R: [] }); q.L.push(...(L.length ? L : R)); q.R.push(...(R.length ? R : L));
    }
    return pairs.sort((a, b) => a.n - b.n);
  };
  /** has one of them two sides of its own @param {MicroGraph} graph */
  const auxWide = graph => auxPairs(graph).some(q => JSON.stringify(q.L) !== JSON.stringify(q.R));
  /** @param {MicroGraph} graph @param {boolean} keep @returns {MicroGraph & { nodes: CompNode[] }} */
  const auxes = (graph, keep) => {
    if (!graph.nodes.some(n => n && n.type === 'AUX OUT')) return graph;
    const pairs = auxPairs(graph), wide = auxWide(graph), gone = new Set(graph.nodes.filter(n => n && n.type === 'AUX OUT').map(n => n.id));
    /** @type {CompNode[]} */ const gNodes = graph.nodes.filter(n => !n || !gone.has(n.id));
    /** @type {MicroGraph & { nodes: CompNode[] }} */
    const g = { ...graph, nodes: gNodes, wires: (graph.wires || []).filter(w => !gone.has(w.to)) };
    const out = g.nodes.find(n => n && n.type === 'OUT'); let k = 0;
    /** @param {{ from: string, out: string | number, amt?: number }} w @returns {{ from: string, out: string | number }} */
    const at = w => { if (w.amt === undefined) return { from: w.from, out: w.out }; const id = '_amt' + k++; g.nodes.push({ id, type: 'GAIN', x: 0, y: 0, p: { amt: w.amt } }); g.wires.push({ from: w.from, out: w.out, to: id, in: 0 }); return { from: id, out: 0 }; };
    /** @param {{ from: string, out: string | number, amt?: number }[]} list @returns {{ from: string, out: string | number }} */
    const sum = list => list.map(at).reduce((a, b) => { const id = '_aux' + k++; g.nodes.push({ id, type: 'ADD', x: 0, y: 0, p: {} }); g.wires.push({ ...a, to: id, in: 0 }, { ...b, to: id, in: 1 }); return { from: id, out: 0 }; });
    const mine = (/** @type {number} */ i) => g.wires.filter(w => out && w.to === out.id && (w.in === i || w.in === 'LR'[i]));
    /** @type {[MicroWire[], MicroWire[]]} */ const was = [mine(0), mine(1)];
    if (wide && !was[1].length && was[0].length === 1 && was[0][0]) { const w = { ...was[0][0], in: 1 }; g.wires.push(w); was[1] = [w]; } // (a side of its own is added to the right: a main output in the middle is on both)
    if (keep) { pairs.forEach(q => { const L = sum(q.L), R = wide ? sum(q.R) : L; [L, R].forEach((s, i) => { const id = '_send' + k++; g.nodes.push({ id, type: 'SEND', x: 0, y: 0, p: {}, aux: AUX_PORT + 2 * (q.n - 1) + i }); g.wires.push({ ...s, to: id, in: 0 }); }); }); return g; }
    for (const i of wide || was[1].length ? [0, 1] : [0]) { // (a rack with a left alone stays one)
      const sideWas = was[i] || [];
      /** @type {{ from: string, out: string | number, amt?: number }[]} */
      const from = [...sideWas.map(w => ({ from: w.from, out: w.out })), ...pairs.flatMap(q => (i ? q.R : q.L))];
      if (!from.length || !out) continue;
      g.wires = g.wires.filter(w => !sideWas.includes(w)); g.wires.push({ ...sum(from), to: out.id, in: i });
    }
    return g;
  };
  const LOOP_TOP = 4; // (1 is a cord's 5 V or so: a module's supply, near enough)
  /** @param {MicroGraph} graph @param {string} [name] @param {boolean} [share] (a rack's knobs that are the same number in one register: when it runs out of them)
   * @param {boolean} [voice] (a voice's: its AUX OUTs are its own ways out, not added to OUT)
   * @param {{ node: string, port?: string | number, in?: number }[]} [looks] outputs, or what comes to an input, to be found in the program (a rack's lamps:
   *   src/stellate88/RackLook.h). They change nothing in it. Each comes back in places: the step after which it is
   *   there, that step's op, its register and whether that is a block's; or null, where nothing heard is made of it
   * @returns {{ ok: boolean, error: string, prog: MicroProg | null, cost: number, places?: ({ after: number, op: number, reg: number, block: boolean } | null)[] }} */
  function compile(graph, name, share = false, voice = false, looks = []) {
    const given = graph;
    /** @param {string} e */
    const err = e => ({ ok: false, error: e, prog: null, cost: 0 });
    if (!graph || !Array.isArray(graph.nodes)) return err('There is no graph');
    if (looks.length) { // (each a SEND nothing hears, so whatever is done to the cables is done to its own)
      const known = new Set(graph.nodes.map(n => n && n.id)), seen = looks.map((l, i) => ({ l, id: LOOK + i })).filter(x => x.l.in == null && known.has(x.l.node));
      /** @type {MicroNode[]} */ const extraNodes = seen.map(x => ({ id: x.id, type: 'SEND', x: 0, y: 0, p: {} }));
      /** @type {MicroWire[]} */ const extraWires = seen.map(x => ({ from: x.l.node, out: x.l.port ?? 0, to: x.id, in: 0 }));
      graph = Object.assign({}, graph, {
        nodes: graph.nodes.concat(extraNodes),
        wires: (graph.wires || []).concat(extraWires),
      });
    }
    if (typeof window !== 'undefined' && window.S88RackPasses) {
      const prep = window.S88RackPasses.prepare(graph); // (a rack's matrix, cube, moves and models: os/core/rack-passes.js)
      if ('error' in prep && typeof prep.error === 'string' && prep.error) return err(prep.error);
      graph = prep;
    }
    const flat = flatten(graph); if (typeof flat === 'string') return err(flat);
    const auxGraph = auxes(flat, voice);
    /** @type {Map<string, CompNode>} */ const nodes = new Map();
    for (const n of auxGraph.nodes) {
      if (!n || !NODES[n.type]) return err('A node of no known type: ' + (n && n.type));
      if (nodes.has(n.id)) return err('Two nodes called ' + n.id);
      nodes.set(n.id, n);
    }
    /** @param {string} type */
    const ndef = type => { const d = NODES[type]; if (!d) throw new Error('A node of no known type: ' + type); return d; };
    const port = (/** @type {[string, string][]} */ list, /** @type {string | number} */ x) => typeof x === 'number' ? (x >= 0 && x < list.length ? x : -1) : list.findIndex(p => p[0] === x);
    /** @type {Map<string, { node: CompNode, out: number }>} */ const feeds = new Map(); // "id:in" -> { node, out }
    for (const w of auxGraph.wires || []) {
      const a = nodes.get(w.from), b = nodes.get(w.to);
      if (!a || !b) return err('A cable to nowhere');
      const ta = NODES[a.type], tb = NODES[b.type];
      if (!ta || !tb) return err('A node of no known type');
      const o = port(ta.outs, w.out), i = port(tb.ins, w.in);
      const outP = o >= 0 ? ta.outs[o] : undefined, inP = i >= 0 ? tb.ins[i] : undefined;
      if (!outP || !inP) return err('A cable to a socket that is not there');
      if (outP[1] === 'a' && inP[1] === 'c') return err(b.type + "'s " + inP[0].toUpperCase() + ' TAKES A CONTROL, NOT A SIGNAL');
      if ((outP[1] === 's') !== (inP[1] === 's')) return err(b.type + "'s " + inP[0].toUpperCase() + (inP[1] === 's' ? ' TAKES A SPECTRUM' : ' TAKES NO SPECTRUM'));
      if ((outP[1] === 'v') !== (inP[1] === 'v')) return err(b.type + "'s " + inP[0].toUpperCase() + (inP[1] === 'v' ? ' TAKES BANDS' : ' TAKES NO BANDS')); // (spec 73)
      const key = b.id + ':' + i;
      if (feeds.has(key)) return err('Two cables into ' + b.type + "'s " + inP[0]);
      feeds.set(key, { node: a, out: o });
    }
    const looked = looks.map((l, i) => feeds.get(l.in != null ? l.node + ':' + l.in : LOOK + i + ':0'));
    looks.forEach((_, i) => { nodes.delete(LOOK + i); feeds.delete(LOOK + i + ':0'); });
    const outs = [...nodes.values()].filter(n => n.type === 'OUT');
    const out0 = outs[0];
    if (outs.length !== 1 || !out0) return err(outs.length ? 'One OUT only' : 'There is no OUT');
    // what is heard: OUT and what feeds it, through delays too; the rest is left out of the program
    /** @type {Set<string>} */ const live = new Set();
    /** @param {CompNode} n */
    const mark = n => { if (live.has(n.id)) return; live.add(n.id); ndef(n.type).ins.forEach((_, i) => { const f = feeds.get(n.id + ':' + i); if (f) mark(f.node); }); };
    mark(out0); for (const n of nodes.values()) if (n.type === 'SEND') mark(n); // (what goes out to a model is heard)
    for (const [key] of [...feeds]) if (!live.has(key.slice(0, key.lastIndexOf(':')))) feeds.delete(key);
    for (const id of [...nodes.keys()]) if (!live.has(id)) nodes.delete(id);
    // the order: each node after what feeds it; a DELAY's output depends on nothing (it is read before it is written)
    // A rack's voice runs a sample at a time (LIVE), so a cable that closes a loop there is no trouble: what comes back is a
    // sample old, kept in a value of the voice's (the pair BK and KLAST), and held within +-LOOP_TOP as a real one's supply holds it
    /** @type {CompNode[]} */ const order = [];
    /** @type {Map<string, number>} */ const state = new Map();
    const rack = auxGraph.nodes.some(n => n && n.mod);
    /** @type {(CompNode & { src: { node: CompNode, out: number }, k: number })[]} */ const loops = [];
    /** @param {CompNode} n @param {string[]} path @returns {string | null} */
    const visit = (n, path) => {
      const s = state.get(n.id);
      if (s === 2) return null;
      if (s === 1) return 'A LOOP WITHOUT A DELAY: ' + path.concat(n.type).join(' > ');
      state.set(n.id, 1);
      // (a DELAY or a TAPE: after what times it, not what it records: its write is last. A DELAY timed by a KNOB read the
      // knob's register before the knob was made, so it played at the value that register started at)
      const insLen = ndef(n.type).ins.length;
      for (let i = n.type === 'TAPE' || n.type === 'DELAY' ? 1 : n.type === 'Z1' ? insLen : 0; i < insLen; ++i) {
        let f = feeds.get(n.id + ':' + i);
        if (f && rack && state.get(f.node.id) === 1) { // (the cable that closes the loop; one node's output comes back once, however many read it)
          let z = loops.find(q => q.src.node === f?.node && q.src.out === f?.out);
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
    /** @type {Set<string>} */ const inR = new Set();
    const z1s = [...nodes.values()].filter(n => n.type === 'Z1');
    if (z1s.length) {
      /** @type {Map<string, string[]>} */ const fwd = new Map(); // id -> the nodes it feeds
      for (const [key, f] of feeds) { const to = key.slice(0, key.lastIndexOf(':')); const lst = fwd.get(f.node.id) || []; lst.push(to); fwd.set(f.node.id, lst); }
      /** @type {Set<string>} */ const down = new Set();
      /** @type {Set<string>} */ const up = new Set();
      const goDown = (/** @type {string} */ id) => { for (const t of fwd.get(id) || []) if (!down.has(t)) { down.add(t); if (nodes.get(t)?.type !== 'Z1') goDown(t); } };
      const goUp = (/** @type {string} */ id) => { const n = nodes.get(id); if (!n) return; ndef(n.type).ins.forEach((_, i) => { const f = feeds.get(id + ':' + i); if (f && !up.has(f.node.id)) { up.add(f.node.id); if (f.node.type !== 'Z1') goUp(f.node.id); } }); };
      for (const z of z1s) { goDown(z.id); goUp(z.id); inR.add(z.id); }
      for (const id of down) if (up.has(id)) inR.add(id);
      for (const id of inR) { const n = nodes.get(id); if (!n) continue; const T = n.type, grp = ndef(T).group; if (T === 'NATIVE' || T === 'KEY' || T === 'CLOCK' || T === 'SEND' || T === 'RECEIVE' || T === 'UP' || T === 'DOWN' || grp === 'SPECTRAL' || grp === 'BANK' || T === 'OUT' || T === 'IN') return err(T + ' on a one-sample loop'); }
      /** @type {Set<string>} */ const after = new Set(); // (downstream of the region, not in it)
      const mark2 = (/** @type {string} */ id) => { for (const t of fwd.get(id) || []) if (!inR.has(t) && !after.has(t)) { after.add(t); mark2(t); } };
      for (const id of inR) mark2(id);
      const pre = order.filter(n => !inR.has(n.id) && !after.has(n.id)), reg = order.filter(n => inR.has(n.id)), post = order.filter(n => after.has(n.id));
      order.length = 0; order.push(...pre, ...reg, ...post);
    }

    // (spec 73) twice the rate: each UP, its DOWN and every node on a path between them, together in the order (BUP ..
    // BDOWN), a signal in only through the UP and out only through the DOWN; one UP to one DOWN, not nested, no lines
    /** @type {Map<string, string>} */ const inUpR = new Map(); // id -> its UP's id
    const upNodes = [...nodes.values()].filter(n => n.type === 'UP');
    if (upNodes.length) {
      /** @type {Map<string, string[]>} */ const fwd = new Map();
      for (const [key, f] of feeds) { const to = key.slice(0, key.lastIndexOf(':')); const lst = fwd.get(f.node.id) || []; lst.push(to); fwd.set(f.node.id, lst); }
      const NOT2 = ['DELAY', 'TAPE', 'FEEDBACK', 'COMB', 'KEY', 'CLOCK', 'SEND', 'RECEIVE', 'NATIVE', 'UP', 'IN', 'OUT', 'CONV']; // (spec 74: a Z1 loop may sit inside, at the rate)
      for (const uNode of upNodes) {
        /** @type {Set<string>} */ const down = new Set();
        /** @type {Set<string>} */ const downs = new Set();
        const goDown = (/** @type {string} */ id) => { for (const t of fwd.get(id) || []) if (!down.has(t)) { down.add(t); if (nodes.get(t)?.type === 'DOWN') downs.add(t); else goDown(t); } };
        goDown(uNode.id);
        const dn = [...downs][0];
        if (downs.size !== 1 || !dn) return err(downs.size ? 'One down for each up' : 'An up without a down');
        const up = new Set([dn]);
        const goUp = (/** @type {string} */ id) => { const n = nodes.get(id); if (!n) return; ndef(n.type).ins.forEach((_, i) => { const f = feeds.get(id + ':' + i); if (f && f.node.id !== uNode.id && !up.has(f.node.id) && down.has(f.node.id)) { up.add(f.node.id); goUp(f.node.id); } }); };
        goUp(dn);
        const S = new Set([uNode.id, ...up]);
        for (const id of S) {
          if (inUpR.has(id)) return err('Two ups on one path');
          inUpR.set(id, uNode.id);
          const n = nodes.get(id); if (!n) continue;
          const T = n.type, nd = ndef(T);
          if (id !== uNode.id && id !== dn && (NOT2.includes(T) || nd.group === 'SPECTRAL' || nd.group === 'BANK')) return err(T + ' between up and down');
          if (id === uNode.id) continue;
          for (let i = 0; i < nd.ins.length; ++i) { const f = feeds.get(id + ':' + i); if (f && ndef(f.node.type).outs[f.out]?.[1] === 'a' && !S.has(f.node.id)) return err('A signal into another rate not through its up'); }
          if (id !== dn) for (const t of fwd.get(id) || []) if (!S.has(t)) { const ft = nodes.get(t); if (ft && ndef(ft.type).ins.some((_, i) => { const f = feeds.get(t + ':' + i); return !!f && f.node.id === id && nd.outs[f.out]?.[1] === 'a'; })) return err('A signal out of another rate not through its down'); }
        }
        // the order: what feeds the part first, the part (UP first, DOWN last), then the rest
        /** @type {Set<string>} */ const after = new Set();
        const markA = (/** @type {string} */ id) => { for (const t of fwd.get(id) || []) if (!S.has(t) && !after.has(t)) { after.add(t); markA(t); } };
        for (const id of S) markA(id);
        const part = order.filter(n => S.has(n.id)).sort((a, b) => (a.id === uNode.id ? -1 : b.id === uNode.id ? 1 : a.id === dn ? 1 : b.id === dn ? -1 : 0));
        const pre = order.filter(n => !S.has(n.id) && !after.has(n.id)), post = order.filter(n => after.has(n.id));
        order.length = 0; order.push(...pre, ...part, ...post);
      }
      // (each part still in one piece)
      for (const uNode of upNodes) { const at = order.map((n, i) => inUpR.get(n.id) === uNode.id ? i : -1).filter(i => i >= 0); if ((at[at.length - 1] ?? 0) - (at[0] ?? 0) + 1 !== at.length) return err('Two ups tangled'); }
    }

    // ---- the machine's resources
    /** @type {(string | number)[][]} */ const code = [];
    /** @type {number[]} */ const init = new Array(NK).fill(0);
    /** @type {number[]} */ const lines = [];
    /** @type {string[]} */ const natives = [];
    /** @type {number[][]} */ const tables = [];
    /** @type {string[]} */ const tabKeys = []; // (spec 73: TABLE's, one each wave and mode)
    const vFree = [3, 2, 1, 0]; // (spec 73: the vector registers V0..V3, taken and given back)
    const vTake = () => { const r = vFree.pop(); if (r === undefined) throw new Error('Four banks at once at most'); return r; };
    let inUp = false, upRate = 0;
    /** @type {number[]} */ const frames = [];
    /** @type {[string, number][]} */ const irs = []; // (49.6)
    const fNew = (/** @type {number} */ size) => { if (frames.length >= 8) throw new Error('Eight spectra at most'); frames.push(size); return frames.length - 1; };
    let nextK = KIN, nextQ = 0;
    const KTOP = KP5 + NKNOB - 4; // (version 4: K128..K139 are the knobs P5..P16, stepped over)
    const kNew = (v = 0) => { if (nextK === KP5) nextK = KTOP; if (nextK >= NK) throw Object.assign(new Error('Too many values'), { full: true }); init[nextK] = v; return nextK++; };
    // a run of values side by side (a rack block's memory and settings, from its K b), each at its start
    const kRun = (/** @type {number[]} */ vals) => { if (nextK < KP5 && nextK + vals.length > KP5) nextK = KTOP; const k0 = nextK === KP5 ? KTOP : nextK; if (k0 + vals.length > NK) throw Object.assign(new Error('Too many values'), { full: true }); vals.forEach(v => kNew(v)); return k0; };
    /** @param {string} op @param {number} [d] @param {number} [a] @param {number} [b] @param {number} [imm] @param {number} [f] */
    const emit = (op, d = 0, a = 0, b = 0, imm, f) => { /** @type {(string | number)[]} */ const c = [op, d, a, b]; if (imm != null || f) c.push(imm || 0); if (f) c.push(1); code.push(c); };
    // block registers: B0, B1 the input until their last use; the rest taken and given back
    /** @type {number[]} */ const bFree = []; for (let r = NBUF - 1; r >= 2; --r) bFree.push(r);
    const bTake = () => { const r = bFree.pop(); if (r === undefined) throw new Error('Too many signals at once'); return r; };
    // two registers side by side (a NATIVE block's pair): the lowest free
    const bPair = () => {
      for (let r = 2; r + 1 < NBUF; ++r) if (bFree.includes(r) && bFree.includes(r + 1)) { bFree.splice(bFree.indexOf(r), 1); bFree.splice(bFree.indexOf(r + 1), 1); return r; }
      throw new Error('Too many signals at once');
    };
    // (spec 72) inside the SAMPLE region a register given back waits for its END: taken again there, a read of it before
    // the new write would be the region's own value a sample ago, not what came in
    let inRegion = false;
    /** @type {number[]} */ const later = [];
    const give = (/** @type {number} */ r) => { if (inRegion) later.push(r); else bFree.push(r); };
    /** @type {Map<number, number>} */ const kConst = new Map(), kSpan = new Map();
    // what of the program is a time, written for 48 kHz: a machine at another rate reads each anew when it loads (atRate)
    /** @type {[number, number, number?][]} */ const timed = [];
    /** a register holds a time of KIND @param {number} k @param {number} kind @param {number} [log] */
    const timedK = (k, kind, log) => { timed.push(log === undefined ? [-1 - k, kind] : [-1 - k, kind, log]); };
    /** the instruction just written has a time of KIND for its number @param {number} kind @param {number} [log] */
    const timedI = (kind, log) => { timed.push(log === undefined ? [code.length - 1, kind] : [code.length - 1, kind, log]); };
    /** log2 of what a one-pole of MS keeps each sample @param {number} ms */
    const keeps = ms => -Math.LOG2E / (ms * 0.001 * 48000);
    const constK = (/** @type {number} */ v) => { let k = kConst.get(v); if (k === undefined) { k = kNew(); emit('KSET', k, 0, 0, v); kConst.set(v, k); } return k; };
    /** a constant number of samples, one register for all that are the same @param {number} v */
    const spanK = v => { let k = kSpan.get(v); if (k === undefined) { k = kNew(); emit('KSET', k, 0, 0, v); timedI(T_SPAN); kSpan.set(v, k); } return k; };
    // a setting not wired: its number, one register for all that are the same. A knob on a rack's faceplate keeps one of
    // its own, so that turning it changes numbers only and the program can go on under a held note (Machine::retune)
    const paramK = (/** @type {CompNode} */ n, /** @type {string} */ nm) => { if (share || !(n.mod && n.knobs && n.knobs[nm])) return constK(P(n, nm)); const k = kNew(); emit('KSET', k, 0, 0, P(n, nm)); return k; };
    // (spec 74) a biquad of its own designed (QLP, QHP) at the Hz in K hk and run from register a into d
    const biquad2 = (/** @type {string} */ kind, /** @type {number} */ hk, /** @type {number} */ q, /** @type {number} */ a, /** @type {number} */ d) => {
      if (nextQ >= NBQ * 2) throw new Error('32 filters at most');
      const qi = nextQ >> 1, ch = nextQ & 1; nextQ++;
      emit(kind, qi, hk, 0, Math.min(40, Math.max(0.1, q))); emit('BQ', d, a, qi, ch);
    };
    // a hard curve: BCLEAN, free of false tones by itself; inside an UP, which is there for that, the plain one
    const hard = (/** @type {number} */ d, /** @type {number} */ a, /** @type {number} */ kind, level = 0) => {
      const hardOp = ['BTANH', 'BSAT', 'BCLIP'][kind];
      if (inUp && hardOp) emit(hardOp, d, a, 0, kind === 2 ? level : 0);
      else emit('BCLEAN', d, a, kind === 2 ? kNew(level) : 0, kind);
    };
    const rateMul = () => !inUp ? 1 : upRate <= 2 ? 1 << (upRate + 1) : 1 / (1 << (upRate - 2)); // (inside an UP: its rate's)
    /** @typedef {{ a?: number, c?: number, v?: number, lanes?: number, f?: number, size?: number, after?: number, temp?: boolean, shared?: boolean, key?: string }} CompVal */
    /** @type {Map<string, CompVal>} */ const val = new Map(); // "id:out" -> { a: B register } or { c: K register }, and the last step of the node it is from (after)
    try {
      /** @type {CompVal[]} */ const made = []; // (those of the node before)
      // the readers of each output, so a block register is given back after its last
      /** @type {Map<string, number>} */ const readers = new Map();
      for (const [, f] of feeds) { const k = f.node.id + ':' + f.out; readers.set(k, (readers.get(k) || 0) + 1); }
      const rcount = (/** @type {string} */ k) => readers.get(k) || 0;
      const release = (/** @type {string} */ key, /** @type {CompVal | null | undefined} */ v) => {
        if (!v || (v.a == null && v.v == null)) return;
        const left = rcount(key) - 1; readers.set(key, left);
        if (left === 0 && v.a != null && v.a >= 2) give(v.a);
        if (left === 0 && v.v != null) vFree.push(v.v); // (spec 73: a bank's register back)
      };
      let zero = -1;
      /** @type {{ n: CompNode, line: number }[]} */ const delays = [];
      /** @type {{ n: CompNode, z: number }[]} */ const zs = [];
      // (spec 72) the region's end: each Z1 takes what feeds it, the delays on the loop write, then END and the registers back
      const closeRegion = () => {
        for (const { n, z } of zs.splice(0)) { const x = inputA(n, 0); emit('BMOV', z, x.a); done(x); later.push(z); }
        for (let i = delays.length - 1; i >= 0; --i) {
          const dl = delays[i];
          if (dl && inR.has(dl.n.id)) { delays.splice(i, 1); const x = inputA(dl.n, 0); emit('DWRITE', dl.line, x.a); done(x); }
        }
        emit('END'); inRegion = false; bFree.push(...later.splice(0));
      };
      // an input's value: what is wired to it, or its param as a constant; audio inputs may be held controls
      /** @param {CompNode} n @param {number} i @param {'a' | 'c' | 'v'} want @returns {CompVal} */
      const input = (n, i, want) => {
        const nd = ndef(n.type), specIn = nd.ins[i];
        const nm = specIn ? specIn[0] : '', kind = specIn ? specIn[1] : 'a';
        const f = feeds.get(n.id + ':' + i);
        if (!f) {
          if (kind === 'c') return { c: paramK(n, nm) };
          if (nd.params.some(p => p[0] === nm)) { const b = bTake(); emit('BK', b, paramK(n, nm)); return { a: b, temp: true }; }
          if (kind === 'v') throw new Error(n.type + ' has no bands in');
          if (inUp) { const b = bTake(); emit('BSET', b, 0, 0, 0); return { a: b, temp: true }; } // (twice the rate: a silence of its own, all of its samples)
          if (zero < 0) { zero = bTake(); emit('BSET', zero, 0, 0, 0); readers.set('zero', Infinity); }
          return { a: zero, shared: true };
        }
        const key = f.node.id + ':' + f.out, v = val.get(key);
        if (!v) throw new Error(n.type + ' has no input');
        if (want === 'a' && v.c != null) { const b = bTake(); emit('BK', b, v.c); return { a: b, temp: true, key }; }
        return Object.assign({ key }, v);
      };
      /** @param {CompNode} n @param {number} i @returns {CompVal & { a: number }} */
      const inputA = (n, i) => { const v = input(n, i, 'a'); return { ...v, a: v.a ?? 0 }; };
      /** @param {CompNode} n @param {number} i @returns {CompVal & { c: number }} */
      const inputC = (n, i) => { const v = input(n, i, 'c'); return { ...v, c: v.c ?? 0 }; };
      /** @param {CompNode} n @param {number} i @returns {CompVal & { v: number, lanes: number }} */
      const inputV = (n, i) => { const v = input(n, i, 'v'); return { ...v, v: v.v ?? 0, lanes: v.lanes ?? 0 }; };
      /** @param {...(CompVal | null | undefined)} ins */
      const done = (...ins) => { for (const v of ins) { if (!v) continue; if (v.temp && v.a != null) give(v.a); else if (v.key) release(v.key, v); } };
      const lastR = order.reduce((at, n, i) => inR.has(n.id) ? i : at, -1);
      for (let oi = 0; oi < order.length; ++oi) {
        const n = order[oi]; if (!n) continue;
        for (const v of made.splice(0)) v.after = code.length - 1;
        if (inR.has(n.id) && !inRegion) { emit('SAMPLE'); inRegion = true; }
        if (oi > lastR && inRegion) closeRegion();
        const T = n.type, nd = ndef(T);
        /** @param {number} o @param {CompVal} v */
        const out = (o, v) => { val.set(n.id + ':' + o, v); made.push(v); };
        if (T === 'Z1' && n.src) { n.k = kNew(); out(0, { c: n.k }); continue; } // (a rack's loop: written last, below)
        if (T === 'Z1') { const z = bTake(), b = bTake(); emit('BMOV', b, z); zs.push({ n, z }); out(0, { a: b }); continue; } // (z: read here before the END writes it, a sample old)
        if (T === 'IN') { out(0, { a: 0 }); out(1, { a: 1 }); continue; }
        // ---- (spec 73) the newer instructions' nodes
        if (T === 'UP' || T === 'DOWN') { // (BUP's twelve states, BDOWN's thirteen; spec 74: the DOWN at its UP's rate)
          const x = inputA(n, 0), b = bTake(), r = T === 'UP' ? Math.round(P(n, 'rate')) : upRate;
          if (T === 'UP') upRate = r;
          emit(T === 'UP' ? 'BUP' : 'BDOWN', b, x.a, kRun(new Array(T === 'UP' ? 12 : 13).fill(0)), r || undefined); done(x);
          inUp = T === 'UP'; out(0, { a: b }); continue;
        }
        if (T === 'CLOCK') {
          const k0 = kRun([P(n, 'beats'), 0, 0, 0]), b = bTake();
          if (feeds.get(n.id + ':0')) { const bt = inputC(n, 0); emit('KMOV', k0, bt.c); }
          emit('BCLOCK', b, 0, k0, P(n, 'hold') >= 0.5 ? 1 : 0); out(0, { a: b }); continue;
        }
        if (nd.group === 'BANK') {
          if (T === 'BANK') {
            const x = inputA(n, 0), lo = inputC(n, 1), hi = inputC(n, 2), lanes = Math.round(P(n, 'bands')), k0 = kRun([0, 0, P(n, 'q')]), v = vTake();
            emit('KMOV', k0, lo.c); emit('KMOV', k0 + 1, hi.c);
            emit('VBANK', v, x.a, k0, lanes + (P(n, 'steep') >= 0.5 ? 64 : 0)); done(x); out(0, { v, lanes }); continue;
          }
          const a = inputV(n, 0);
          if (T === 'ENVS') { // (a FALL cabled: its coefficient worked out each chunk, 1 - 2^(-log2 e / (ms x 48)))
            const co = (/** @type {number} */ ms) => 1 - Math.exp(-1 / (ms * 0.001 * 48000)), k0 = kRun([co(P(n, 'rise')), co(P(n, 'fall'))]), v = vTake();
            timedK(k0, T_LAG, keeps(P(n, 'rise'))); if (!feeds.get(n.id + ':1')) timedK(k0 + 1, T_LAG, keeps(P(n, 'fall')));
            if (feeds.get(n.id + ':1')) { const f = inputC(n, 1), t = k0 + 1; emit('KMULI', t, f.c, 0, 48); timedI(T_SPAN); emit('KMAX', t, t, constK(1)); emit('KDIV', t, constK(-Math.LOG2E), t); emit('KFN', t, t, 0, 1); emit('KMULI', t, t, 0, -1); emit('KADDI', t, t, 0, 1); }
            emit('VENV', v, a.v, k0); done(a); out(0, { v, lanes: a.lanes }); continue;
          }
          if (T === 'TIMES') { const b = inputV(n, 1); if (b.lanes !== a.lanes) throw new Error('Banks of different bands'); const v = vTake(); emit('VMUL', v, a.v, b.v); done(a, b); out(0, { v, lanes: a.lanes }); continue; }
          if (T === 'TURN') { const by = inputC(n, 1), v = vTake(); emit('VROT', v, a.v, by.c); done(a); out(0, { v, lanes: a.lanes }); continue; }
          if (T === 'SUM') { const b = bTake(); emit('VMIX', b, a.v, 0, 0); done(a); out(0, { a: b }); continue; }
          if (T === 'BAND') { const b = bTake(); emit('VLANE', b, a.v, 0, Math.min(a.lanes - 1, Math.round(P(n, 'band')))); done(a); out(0, { a: b }); continue; }
          if (T === 'SPREAD') { // (each band's pan, the odd ones the other way)
            const w = inputC(n, 1), k0 = kRun(new Array(a.lanes).fill(0)), d = bPair();
            for (let i = 0; i < a.lanes; ++i) emit('KMULI', k0 + i, w.c, 0, i & 1 ? 1 : -1);
            emit('VMIX', d, a.v, k0, 1); done(a); out(0, { a: d }); out(1, { a: d + 1 }); continue;
          }
        }
        if (T === 'OUT') continue;
        if (T === 'SEND') { const x = inputA(n, 0); emit('BSEND', 0, x.a, 0, n.aux ?? Math.round(P(n, 'port'))); done(x); continue; }
        if (T === 'RECEIVE') { const b = bTake(); emit('BRECV', b, 0, 0, Math.round(P(n, 'port'))); out(0, { a: b }); continue; }
        if (T === 'KNOB') { // (X cabled: X turns it, not the insert's knob)
          const fx = feeds.get(n.id + ':0'), xin = fx ? inputC(n, 0) : null;
          const {k:kk,lo,hi,exp}=knobRange(n), k = kNew(), knob = xin ? xin.c : kk < 4 ? kk : KP5 + kk - 4; // (P5..P16: K128 on)
          if (exp) { emit('KPOW', k, constK(hi / lo), knob); emit('KMULI', k, k, 0, lo); }
          else { emit('KMULI', k, knob, 0, hi - lo); emit('KADDI', k, k, 0, lo); }
          out(0, { c: k }); continue;
        }
        if (T === 'NUMBER') { out(0, { c: paramK(n, 'v') }); continue; }
        if (T === 'GATE' || T === 'VELOCITY') { const k = kNew(); emit('KNOTE', k, 0, 0, T === 'GATE' ? 0 : 1); out(0, { c: k }); continue; }
        if (T === 'NOTE') { const k = kNew(); emit('KMULI', k, 4, 0, 261.6255653 / 48000); timedI(T_STEP); emit('KFN', k, k, 0, 0); emit('KMULI', k, k, 0, -1); out(0, { c: k }); continue; } // (K4: a voice's samples a cycle)
        if (T === 'HERTZ') { // (its Hz times the samples a cycle over the samples a second: K4 is the rate, a voice's samples a cycle)
          const k = kNew();
          if (feeds.get(n.id + ':0')) { const hz = inputC(n, 0); emit('KMUL', k, hz.c, 4); emit('KMULI', k, k, 0, 1 / 48000); }
          else emit('KMULI', k, 4, 0, P(n, 'hz') / 48000);
          timedI(T_STEP);
          out(0, { c: k }); continue;
        }
        if (T === 'BEATS') { const k = kNew(); emit('KDIV', k, constK(60 * P(n, 'beats')), 5); out(0, { c: k }); continue; }
        if (T === 'C+' || T === 'Cx' || T === 'C/') {
          const a = inputC(n, 0), b = inputC(n, 1), k = kNew();
          emit(T === 'C+' ? 'KADD' : T === 'Cx' ? 'KMUL' : 'KDIV', k, a.c, b.c); out(0, { c: k }); continue;
        }
        if (T === 'CONTROL') { const x = inputA(n, 0), k = kNew(); emit('KLAST', k, x.a); done(x); out(0, { c: k }); continue; }
        if (T === 'KEY') { // (49.4: BSIDE) the second input, and whether there is one (its last sample, a chunk's)
          if (rcount(n.id + ':0') > 0) { const b = bTake(); emit('BSIDE', b, 0, 0, 0); out(0, { a: b }); }
          if (rcount(n.id + ':1') > 0) { const b = bTake(), k = kNew(); emit('BSIDE', b, 0, 0, 1); emit('KLAST', k, b); bFree.push(b); out(1, { c: k }); }
          continue;
        }
        if (T === 'NOISE') { const s = kNew(0x9E3779B9 >>> 0 ^ (nextK * 7919)), b = bTake(); emit('BNOISE', b, s); out(0, { a: b }); continue; }
        if (T === 'LFO') {
          const hz = inputC(n, 0), dep = inputC(n, 1), inc = kNew(), ph = kNew(), b = bTake();
          emit('KMUL', inc, hz.c, 6); emit('BPHASE', b, ph, inc); emit('BSIN', b, b);
          if (!(feeds.get(n.id + ':1') == null && P(n, 'depth') === 1)) emit('BMULK', b, b, dep.c);
          out(0, { a: b }); continue;
        }
        // ---- (spec 74) the crossover and the sound field: an output only where it is cabled
        if (T === 'XOVER') { // (Linkwitz-Riley: a Butterworth twice; 12 dB: the high turned over, so the two add flat)
          const x = inputA(n, 0), hz = inputC(n, 1), sl = Math.round(P(n, 'slope')), qs = sl === 0 ? [0.5] : sl === 1 ? [SQ1_2, SQ1_2] : [BW4[0], BW4[1], BW4[0], BW4[1]];
          for (const o of [0, 1]) {
            if (!(rcount(n.id + ':' + o) > 0)) continue;
            const b = bTake();
            qs.forEach((q, i) => biquad2(o ? 'QHP' : 'QLP', hz.c, q, i ? b : x.a, b));
            if (o && sl === 0) emit('BMULI', b, b, 0, -1);
            out(o, { a: b });
          }
          done(x); continue;
        }
        if (T === 'ENCODE') { // W = x / sqrt 2, X = x cos az cos el, Y = x sin az cos el, Z = x sin el
          const x = inputA(n, 0), az = inputC(n, 1), el = inputC(n, 2), ca = kNew(), sa = kNew(), ce = kNew(), se = kNew();
          emit('KMULI', ca, az.c, 0, 1 / 360); emit('KFN', sa, ca, 0, 4); emit('KFN', ca, ca, 0, 5);
          emit('KMULI', ce, el.c, 0, 1 / 360); emit('KFN', se, ce, 0, 4); emit('KFN', ce, ce, 0, 5);
          emit('KMUL', ca, ca, ce); emit('KMUL', sa, sa, ce);
          [null, ca, sa, se].forEach((g, o) => {
            if (!(rcount(n.id + ':' + o) > 0)) return;
            const b = bTake();
            if (g == null) emit('BMULI', b, x.a, 0, SQ1_2); else emit('BMULK', b, x.a, g);
            out(o, { a: b });
          });
          done(x); continue;
        }
        if (T === 'ROTATE') { // yaw about Z (X, Y turned), then tilt about Y (X, Z turned)
          const v0 = inputA(n, 0), v1 = inputA(n, 1), v2 = inputA(n, 2), v3 = inputA(n, 3);
          const yw = inputC(n, 4), tl = inputC(n, 5), cy = kNew(), sy = kNew(), ct = kNew(), st = kNew();
          emit('KMULI', cy, yw.c, 0, 1 / 360); emit('KFN', sy, cy, 0, 4); emit('KFN', cy, cy, 0, 5);
          emit('KMULI', ct, tl.c, 0, 1 / 360); emit('KFN', st, ct, 0, 4); emit('KFN', ct, ct, 0, 5);
          const w = bTake(), x1 = bTake(), y = bTake(), x = bTake(), z = bTake(), t = bTake();
          emit('BMOV', w, v0.a);
          emit('BMULK', x1, v1.a, cy); emit('BMULK', t, v2.a, sy); emit('BSUB', x1, x1, t); // (x1 = X cos - Y sin)
          emit('BMULK', y, v1.a, sy); emit('BMULK', t, v2.a, cy); emit('BADD', y, y, t);  // (Y' = X sin + Y cos)
          emit('BMULK', x, x1, ct); emit('BMULK', t, v3.a, st); emit('BSUB', x, x, t);      // (X' = x1 cos - Z sin)
          emit('BMULK', z, x1, st); emit('BMULK', t, v3.a, ct); emit('BADD', z, z, t);      // (Z' = x1 sin + Z cos)
          done(v0, v1, v2, v3); give(x1); give(t);
          [w, x, y, z].forEach((b, o) => { if (rcount(n.id + ':' + o) > 0) out(o, { a: b }); else give(b); });
          continue;
        }
        if (T === 'DECODE') { // a microphone at angle a: (1 - shape) sqrt 2 W + shape (X cos a + Y sin a)
          const v0 = inputA(n, 0), v1 = inputA(n, 1), v2 = inputA(n, 2), v3 = inputA(n, 3);
          const wd = P(n, 'width') / 180 * Math.PI, sh = P(n, 'shape');
          for (const o of [0, 1]) {
            if (!(rcount(n.id + ':' + o) > 0)) continue;
            const b = bTake(), t = bTake(), an = o ? -wd : wd;
            emit('BMULI', b, v0.a, 0, (1 - sh) * Math.SQRT2); emit('BMULI', t, v1.a, 0, sh * Math.cos(an)); emit('BADD', b, b, t);
            emit('BMULI', t, v2.a, 0, sh * Math.sin(an)); emit('BADD', b, b, t); give(t);
            out(o, { a: b });
          }
          done(v0, v1, v2, v3); continue;
        }
        if (T === 'VCO') { // an instruction for each output that is cabled, in step (the same inputs, the same phase)
          const wired = (/** @type {number} */ i) => !!feeds.get(n.id + ':' + i);
          const hz = wired(0) ? inputC(n, 0) : null, pit = inputA(n, 1), fm = inputA(n, 2), sy = inputA(n, 3);
          const used = [0, 1, 2].filter(o => rcount(n.id + ':' + o) > 0), pw = used.includes(1) ? inputA(n, 4) : null;
          for (const o of used) {
            const k0 = kRun([0, 0, 0, hz ? 0 : P(n, 'hz'), P(n, 'fmamt')]), b = bTake();
            if (hz) emit('KMOV', k0 + 3, hz.c);
            emit('BVCO', b, pit.a, k0, o + (P(n, 'steady') >= 0.5 ? 4 : 0) + 16 * fm.a + 256 * sy.a + 4096 * (o === 1 && pw ? pw.a : 0));
            out(o, { a: b });
          }
          done(pit, fm, sy, pw); continue;
        }
        if (T === 'STEPS') { // (its stage, and its own row at that stage)
          const hz = inputC(n, 0), pu = inputA(n, 1), rs = inputA(n, 2), count = Math.round(P(n, 'stages')), on = STAGES.slice(0, count);
          const play = on.reduce((/** @type {number} */ m, k) => m + (P(n, 'play' + k) >= 0.5 && (+k <= Math.round(P(n, 'count')) || feeds.get(n.id + ':3')) ? 1 << (k - 1) : 0), 0);
          // (a pulse high as the note starts is not a step: the last one read as high)
          // (its row takes no values where nothing reads it: they are left to others, within the span the machine checks)
          const all = P(n, 'timing') !== 0 || rcount(n.id + ':1') > 0 || nextK + 8 + count > NK || (nextK < KP5 && nextK + 8 + count > KP5);
          const k0 = kRun([0, 0, 1, 1, -1, 1, play, P(n, 'timing'), ...(all ? on.map(k => P(n, 'v' + k)) : [])]), pace = kNew(), r = bTake(), b = bTake();
          if (feeds.get(n.id + ':3')) { const c = inputC(n, 3), q = kNew(); emit('KMAX', q, c.c, constK(1)); emit('KMIN', q, q, constK(count)); emit('KADDI', q, q, 0, 0.5); emit('KFLOOR', q, q); emit('KPOW', q, constK(2), q); emit('KADDI', k0 + 6, q, 0, -1); } // (the first COUNT stages, as bits)
          emit('KMUL', pace, hz.c, 6); emit('BK', r, pace);
          emit('BSTEP', b, r, k0, pu.a + 16 * rs.a + 256 * (count - 1) + (P(n, 'once') >= 0.5 ? 4096 : 0));
          give(r); done(pu, rs);
          if (rcount(n.id + ':1') > 0) { const v = bTake(), k = kNew(); emit('BPICK', v, b, k0 + 8, count - 1); emit('KLAST', k, v); give(v); out(1, { c: k }); }
          if (rcount(n.id + ':0') > 0) out(0, { a: b }); else give(b);
          continue;
        }
        if (T === 'ROW') { // (V and GLIDE off the one row)
          const x = inputA(n, 0), count = Math.round(P(n, 'stages')), k0 = kRun(STAGES.slice(0, count).map(k => P(n, 'v' + k)));
          for (const o of [0, 1]) if (rcount(n.id + ':' + o) > 0) { const v = bTake(), k = kNew(); emit('BPICK', v, x.a, k0, count - 1 + 16 * o); emit('KLAST', k, v); give(v); out(o, { c: k }); }
          done(x); continue;
        }
        if (T === 'GATES') { // (sixteen switches in one value)
          const x = inputA(n, 0), k0 = kRun([STAGES.reduce((m, k) => m + (P(n, 'v' + k) >= 0.5 ? 1 << (k - 1) : 0), 0)]), b = bTake(); emit('BPICK', b, x.a, k0, 49); done(x); out(0, { a: b }); continue;
        }
        if (T === 'STAGE') { const x = inputA(n, 0), s = Math.round(P(n, 'stage')), b = bTake(); emit('BPICK', b, x.a, 8, s > 0 ? 31 + s : 48); done(x); out(0, { a: b }); continue; }
        if (T === 'DRIFT') {
          // (MODE 1, an old oscillator: it starts at its first aim, an offset of its own each note, and wanders at a
          // fixed slow pace, a new aim every two seconds, never reaching one before the next: RATE is not read. It keeps
          // four values, not six, the two after them left to others but within the span the machine checks)
          const dep = P(n, 'depth'), kd = dep === 1 ? -1 : constK(dep), per = 48000 / P(n, 'rate'), old = P(n, 'mode') >= 0.5;
          const seed = (0x9E3779B9 ^ (nextK * 7919)) >>> 0, pad = !old || (nextK < KP5 && nextK + 6 > KP5) || nextK + 6 > NK;
          const k0 = kRun(old && !pad ? [seed, -2, 0, 0] : [seed, old ? -2 : -1, 0, 0, per, Math.min(1, 3 / per)]), b = bTake();
          if (!old) { timedK(k0 + 4, T_SPAN); timedK(k0 + 5, T_STEP); }
          emit('BDRIFT', b, 0, k0); if (kd >= 0) emit('BMULK', b, b, kd);
          out(0, { a: b }); continue;
        }
        if (T === 'DELAY') {
          const secs = P(n, 'max'), line = lines.length;
          if (line >= NLINE) throw new Error('Eight delays at most');
          lines.push(secs);
          const t = inputC(n, 1), s = kNew(), b = bTake(), d = bTake();
          emit('KMUL', s, t.c, 4); emit('BK', d, s); emit('DTAP', b, d, line); give(d);
          out(0, { a: b }); delays.push({ n, line });
          continue;
        }
        if (T === 'NATIVE') {
          if (natives.length >= NNAT) throw new Error('Four machine blocks at most');
          const nat = NATIVES[Math.round(P(n, 'fx'))] ?? NATIVES[0];
          const fx = nat ? nat[0] : '', mode = Math.round(P(n, 'mode'));
          natives.push(fx + (mode ? ':' + mode : ''));
          const l = inputA(n, 0), r = inputA(n, 1), ps = [2, 3, 4, 5].map(i => inputC(n, i));
          const k0 = nextK; ps.forEach(q => { const k = kNew(); emit('KMOV', k, q.c); });
          let a = l.a, pair = -1;
          if (r.a !== l.a + 1) { pair = bPair(); emit('BMOV', pair, l.a); emit('BMOV', pair + 1, r.a); a = pair; }
          done(l, r);
          const d = bPair();
          emit('NATIVE', d, a, k0, natives.length - 1);
          if (pair >= 0) bFree.push(pair, pair + 1);
          out(0, { a: d }); out(1, { a: d + 1 }); continue;
        }
        if (nd.group === 'SPECTRAL' && T !== 'CONV') { // (49.6) a spectrum's value: { f: its frame register, size }
          /** @param {number} i @param {number} [size] @returns {{ f: number, size: number }} */
          const spec = (i, size = 0) => {
            const f = feeds.get(n.id + ':' + i);
            if (!f && size) { const b = bTake(), k = fNew(size); emit('BSIDE', b, 0, 0, 0); emit('FFT', k, b); bFree.push(b); return { f: k, size }; } // (MORPH's B, VOCODE's MOD: the KEY)
            if (!f) throw new Error(T + ' has no spectrum in');
            const v = val.get(f.node.id + ':' + f.out);
            if (!v || v.f == null || v.size == null) throw new Error(T + ' has no spectrum in');
            return { f: v.f, size: v.size };
          };
          if (T === 'FFT') {
            const x = inputA(n, 0), size = Math.min(2048, Math.max(256, Math.pow(2, Math.round(Math.log2(P(n, 'size')))))), f = fNew(size);
            emit('FFT', f, x.a); done(x); out(0, { f, size }); continue;
          }
          if (T === 'IFFT') { const sp = spec(0), b = bTake(); emit('IFFT', b, sp.f); out(0, { a: b }); continue; }
          const sp = spec(0), f = fNew(sp.size);
          if (T === 'MORPH' || T === 'VOCODE') {
            const o = spec(1, sp.size);
            if (o.size !== sp.size) throw new Error('Spectra of two sizes');
            if (T === 'MORPH') { const m = inputC(n, 2), ph = inputC(n, 3), k0 = kRun([0, 0]); emit('KMOV', k0, m.c); emit('KMOV', k0 + 1, ph.c); emit('FMORPH', f, sp.f, k0, o.f); }
            else { const w = inputC(n, 2); emit('FVOCODE', f, sp.f, w.c, o.f); }
          } else if (T === 'BINS') { const ks = [1, 2, 3, 4].map(i => inputC(n, i)), k0 = kRun([0, 0, 0, 0]); ks.forEach((q, i) => emit('KMOV', k0 + i, q.c)); emit('FBAND', f, sp.f, k0); }
          else if (T === 'CURVE') { const c = inputA(n, 1); emit('FCURVE', f, sp.f, c.a); done(c); }
          else if (T === 'ROBOT') emit('FROBOT', f, sp.f, 0, P(n, 'whisper') >= 0.5 ? 1 : 0);
          else if ((T === 'SHIFT' || T === 'BLUR') && (feeds.get(n.id + ':2') || P(n, T === 'SHIFT' ? 'hz' : 'ms') !== 0)) { // (spec 74: in Hz, in ms)
            const k = inputC(n, 1), uc = inputC(n, 2), t = kNew();
            if (T === 'SHIFT') { emit('KMULI', t, uc.c, 0, sp.size); emit('KMUL', t, t, 6); emit('KADD', t, t, k.c); } // (bins + hz x size / SR)
            else { // the amount a hop that falls to 1/e over MS: 2^(-hop log2 e / (ms SR / 1000)), the larger of it and AMT
              emit('KMULI', t, uc.c, 0, 0.001); emit('KMUL', t, t, 4); emit('KMAX', t, t, constK(1e-9)); emit('KDIV', t, constK(-sp.size / 4 * Math.LOG2E), t);
              emit('KFN', t, t, 0, 1); emit('KMAX', t, t, k.c); emit('KMIN', t, t, constK(0.999));
            }
            emit(T === 'SHIFT' ? 'FSHIFT' : 'FBLUR', f, sp.f, t);
          }
          else { const k = inputC(n, 1); emit(T === 'FREEZE' ? 'FFREEZE' : T === 'BLUR' ? 'FBLUR' : T === 'SHIFT' ? 'FSHIFT' : 'FKEEP', f, sp.f, k.c); }
          out(0, { f, size: sp.size }); continue;
        }
        if (T === 'CONV') { // an impulse: a sample's (n.ir, its name) or the factory's (IR)
          if (irs.length >= 2) throw new Error('Two impulses at most');
          const fac = ['@HOLLOW ROOM', '@SHEET', '@COIL', '@BOX 1X12', '@BOX 4X12'];
          irs.push([n.ir ? String(n.ir).slice(0, 40) : (fac[Math.round(P(n, 'ir'))] ?? '@HOLLOW ROOM'), P(n, 'ms') / 1000]);
          const x = inputA(n, 0), b = bTake(); emit('CONV', b, x.a, 0, irs.length - 1); done(x); out(0, { a: b }); continue;
        }
        if (T === 'RAMP') { const hz = inputC(n, 0), inc = kNew(), ph = kNew(P(n, 'phase')), b = bTake(); emit('KMUL', inc, hz.c, 6); emit('BPHASE', b, ph, inc); out(0, { a: b }); continue; }
        if (T === 'TAPE') { // one line; a head that is cabled to something: its time (seconds, a signal) in samples, then its tap
          const line = lines.length;
          if (line >= NLINE) throw new Error('Eight delays at most');
          lines.push(P(n, 'max'));
          for (let h = 0; h < 4; ++h) {
            if (!rcount(n.id + ':' + h)) continue;
            const t = inputA(n, 1 + h), b = bTake();
            emit('BMULK', b, t.a, 4); emit('DTAP', b, b, line); done(t);
            out(h, { a: b });
          }
          delays.push({ n, line });
          continue;
        }
        if (T === 'PAIR') { // (which of the two has a cable is known here: the other takes after it)
          const has0 = feeds.has(n.id + ':0'), has1 = feeds.has(n.id + ':1');
          const f0 = has0 || !has1 ? 0 : 1, f1 = has1 || !has0 ? 1 : 0;
          const x0 = inputA(n, f0), x1 = f0 === f1 ? x0 : inputA(n, 1);
          const k0 = inputC(n, 2 + f0), k1 = inputC(n, 2 + f1), b0 = bTake(), b1 = bTake();
          emit('BMULK', b0, x0.a, k0.c); emit('BMULK', b1, x1.a, k1.c);
          done(x0, ...(f0 === f1 ? [] : [x1]), k0, k1);
          if (rcount(n.id + ':0')) out(0, { a: b0 }); else give(b0);
          if (rcount(n.id + ':1')) out(1, { a: b1 }); else give(b1);
          continue;
        }
        if (T === 'PAN') { // the angle, a quarter of a cycle from left to right: its sine the right, its cosine the left
          const x = inputA(n, 0), p = inputC(n, 1), r = bTake(), l = bTake();
          /** @type {[number, number][]} */ const lr = [[0, l], [1, r]];
          if (!feeds.has(n.id + ':2')) { // (a knob alone: two levels, worked out once a control step)
            const a = kNew(), b = kNew(); emit('KMIN', a, p.c, constK(1)); emit('KMAX', a, a, constK(-1));
            emit('KMULI', a, a, 0, 0.125); emit('KADDI', a, a, 0, 0.125); emit('KMULI', b, a, 0, -1); emit('KADDI', b, b, 0, 0.25);
            emit('KSIN', a, a); emit('KSIN', b, b); emit('BMULK', l, x.a, b); emit('BMULK', r, x.a, a);
            done(x, p); for (const [o, q] of lr) if (rcount(n.id + ':' + o)) out(o, { a: q }); else give(q);
            continue;
          }
          { const c = inputA(n, 2); emit('BADDK', r, c.a, p.c); done(c); }
          emit('BCLIP', r, r, 0, 1); emit('BMULI', r, r, 0, 0.125); emit('BADDI', r, r, 0, 0.125);
          emit('BMULI', l, r, 0, -1); emit('BADDI', l, l, 0, 0.25);
          emit('BSIN', l, l); emit('BSIN', r, r); emit('BMUL', l, l, x.a); emit('BMUL', r, r, x.a);
          done(x, p); for (const [o, b] of lr) if (rcount(n.id + ':' + o)) out(o, { a: b }); else give(b);
          continue;
        }
        // the rest take a signal in and give one out (into a register of its own; its inputs given back after)
        const x = inputA(n, 0), b = bTake();
        /** @type {CompVal[]} */ const more = [];
        if (T === 'GAIN') { const g = inputC(n, 1); emit('BMULK', b, x.a, g.c); }
        else if (T === 'ADD' || T === 'MULT') { const y = inputA(n, 1); more.push(y); emit(T === 'ADD' ? 'BADD' : 'BMUL', b, x.a, y.a); }
        else if (T === 'MIX') { // a + (b - a) x
          const y = inputA(n, 1), m = inputC(n, 2); more.push(y);
          emit('BSUB', b, y.a, x.a); emit('BMULK', b, b, m.c); emit('BADD', b, x.a, b);
        } else if (T === 'LOWPASS' || T === 'HIGHPASS' || T === 'ALLPASS' || T === 'BANDPASS') {
          if (nextQ >= NBQ * 2) throw new Error('32 filters at most');
          const q = nextQ >> 1, ch = nextQ & 1; nextQ++;
          const hz = inputC(n, 1);
          emit(T === 'LOWPASS' ? 'QLP' : T === 'HIGHPASS' ? 'QHP' : T === 'BANDPASS' ? 'QBP' : 'QAP', q, hz.c, 0, P(n, 'q'));
          emit('BQ', b, x.a, q, ch);
        } else if (T === 'BUTTER' || T === 'ELLIPTIC') { // (spec 74) the sections, then the one-pole of an odd order
          const hz = inputC(n, 1), N = Math.round(P(n, 'order')), hi = P(n, 'high') >= 0.5;
          const d = T === 'BUTTER' ? butterOf(N) : ellipticOf(N, P(n, 'ripple'), P(n, 'stop'));
          if (d.secs.some(q => q.Q > 40)) throw new Error('Too sharp: less order, ripple or stop');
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
        } else if (T === 'DRIVE') { const g = inputC(n, 1); emit('BMULK', b, x.a, g.c); hard(b, b, 0); }
        else if (T === 'LADDER') { const hz = inputA(n, 1), rs = inputA(n, 2); more.push(hz, rs); emit('BLADDER', b, x.a, kRun([0, 0, 0, 0, 0, P(n, 'drive')]), hz.a + 16 * rs.a); }
        else if (T === 'POLES') { const hz = inputA(n, 1), rs = inputA(n, 2), mo = inputA(n, 3); more.push(hz, rs, mo); emit('BPOLES', b, x.a, kRun([0, 0, 0, 0, 0, P(n, 'drive')]), hz.a + 16 * rs.a + 256 * mo.a + 4096 * Math.round(P(n, 'one')) + 32768 * Math.round(P(n, 'two'))); }
        else if (T === 'PHASER') { const hz = inputA(n, 1), fb = inputA(n, 2); more.push(hz, fb); emit('BPHASER', b, x.a, kRun([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, Math.pow(2, P(n, 'spread'))]), hz.a + 16 * fb.a + 256 * Math.round(P(n, 'stages'))); }
        else if (T === 'RING') {
          const hz = inputA(n, 1), fb = inputA(n, 2), tapped = rcount(n.id + ':1') > 0; more.push(hz, fb);
          const k0 = kRun([0, 0, 0, 0, 0, 1 - Math.exp(-2 * Math.PI * P(n, 'tone') / 48000), ...[1, 2, 3, 4, 5, 6].map(k => (tapped ? P(n, 'tap' + k) : 0))]);
          timedK(k0 + 5, T_LAG, -2 * Math.PI * P(n, 'tone') / 48000 * Math.LOG2E);
          emit('BRING', b, x.a, k0, hz.a + 16 * fb.a);
          if (tapped) { const b2 = bTake(); emit('BK', b2, k0 + 3); out(1, { a: b2 }); }
        }
        else if (T === 'CHASE') {
          const hz = inputA(n, 1); more.push(hz); const k0 = kRun([0, 0, 0, 0, 0, 0, 1 - Math.exp(-1 / (P(n, 'lag') * 0.001 * 48000)), P(n, 'range'), Math.round(P(n, 'times'))]);
          timedK(k0 + 6, T_LAG, keeps(P(n, 'lag')));
          emit('BCHASE', b, x.a, k0, hz.a + 16 * Math.round(P(n, 'type')));
          /** @type {[number, number][]} */ const chaseOuts = [[1, 5], [2, 1]];
          for (const [o, r] of chaseOuts) if (rcount(n.id + ':' + o) > 0) { const b2 = bTake(); emit('BK', b2, k0 + r); out(o, { a: b2 }); }
        }
        else if (T === 'MIN' || T === 'MAX') { const y = inputA(n, 1); more.push(y); emit(T === 'MIN' ? 'BMIN' : 'BMAX', b, x.a, y.a); }
        else if (T === 'ROUND') emit('BROUND', b, x.a);
        else if (T === 'PICK') { const y = inputA(n, 1), on = inputA(n, 2); more.push(y, on); emit('BSEL', b, x.a, y.a, on.a); }
        else if (T === 'SVF') { const hz = inputA(n, 1), rs = inputA(n, 2); more.push(hz, rs); emit('BSVF', b, x.a, kRun([0, 0, P(n, 'morph')]), hz.a + 16 * rs.a + 256 * Math.round(P(n, 'mode')) + (P(n, 'ring') > 0.5 ? 4096 : 0)); }
        else if (T === 'DIODE') { const hz = inputA(n, 1), rs = inputA(n, 2); more.push(hz, rs); emit('BDIODE', b, x.a, kRun([0, 0, 0, 0, 0, P(n, 'thin'), P(n, 'drive')]), hz.a + 16 * rs.a); }
        else if (T === 'COMB') { // (a line of its own, long enough for 20 Hz)
          const line = lines.length;
          if (line >= NLINE) throw new Error('Eight delays at most');
          lines.push(0.06);
          const hz = inputA(n, 1); more.push(hz);
          emit('BCOMB', b, x.a, kRun([0, P(n, 'res'), P(n, 'damp')]), line + 16 * hz.a + 256 * Math.round(P(n, 'mode')));
        }
        else if (T === 'FOLD') { const g = inputA(n, 1); more.push(g); if (inUp) emit('BFOLD', b, x.a, kRun([0, P(n, 'bias')]), g.a); else { emit('BMUL', b, x.a, g.a); if (P(n, 'bias')) emit('BADDK', b, b, kNew(P(n, 'bias'))); hard(b, b, 3); } }
        else if (T === 'FEEDBACK') { // (spec 73: DLOOP; its time a signal, in samples)
          const line = lines.length;
          if (line >= NLINE) throw new Error('Eight delays at most');
          lines.push(P(n, 'max'));
          const t = inputA(n, 1), sm = bTake(), fb = inputC(n, 2), dm = inputC(n, 3), k0 = kRun([0, 0, 0]);
          emit('BMULK', sm, t.a, 4); done(t); emit('KMOV', k0 + 1, fb.c); emit('KMOV', k0 + 2, dm.c);
          emit('DLOOP', b, x.a, k0, line + 16 * sm + (P(n, 'tap') >= 0.5 ? 256 : 0)); give(sm);
        }
        else if (T === 'TABLE') { // (spec 73: TREAD on a table made here, one for each wave and mode)
          const mode = Math.round(P(n, 'mode')), w = Math.round(P(n, 'wave')), key = mode + ':' + w;
          let t = tabKeys.indexOf(key);
          if (t < 0) { if (tables.length >= NTAB) throw new Error('Four tables at most'); t = tables.length; tables.push(tableOf(w, mode)); tabKeys.push(key); }
          if (mode === 0) emit('TREAD', b, x.a, x.a, t);
          else { emit('BCLIP', b, x.a, 0, 1); emit('BADDI', b, b, 0, 1); emit('BMULI', b, b, 0, (TABLE_N) / 2); emit('TREAD', b, b, b, t + 16); }
        }
        else if (T === 'LPG') {
          const c = inputA(n, 1), co = (/** @type {number} */ ms) => 1 - Math.exp(-1 / (ms * 0.001 * 48000)); more.push(c);
          const k0 = kRun([0, 0, 0, co(P(n, 'attack')), co(P(n, 'fall')), P(n, 'hz'), P(n, 'range')]); timedK(k0 + 3, T_LAG, keeps(P(n, 'attack'))); timedK(k0 + 4, T_LAG, keeps(P(n, 'fall')));
          emit('BLPG', b, x.a, k0, c.a + 16 * Math.round(P(n, 'mode')));
        } else if (T === 'FUNC') { // (a time cabled: its step a sample worked out each chunk)
          const rf = [1, 2].map(i => feeds.get(n.id + ':' + i) ? inputC(n, i) : null), one = rf[0] || rf[1] ? constK(1) : -1, least = one >= 0 ? spanK(0.0002 * 48000) : -1;
          const sh = P(n, 'shape'), k0 = kRun([0, 0, 0, rf[0] ? 0 : 1 / (P(n, 'rise') * 48000), rf[1] ? 0 : 1 / (P(n, 'fall') * 48000), sh === 0 ? 0 : Math.pow(2, 4 * sh) - 1]);
          rf.forEach((c, i) => { if (!c) timedK(k0 + 3 + i, T_STEP); else { emit('KMULI', k0 + 3 + i, c.c, 0, 48000); timedI(T_SPAN); emit('KMAX', k0 + 3 + i, k0 + 3 + i, least); emit('KDIV', k0 + 3 + i, one, k0 + 3 + i); } });
          emit('BFUNC', b, x.a, k0, Math.round(P(n, 'mode')));
        } else if (T === 'SLOPE') {
          const t = inputA(n, 1), o = [2, 3].map(i => (feeds.get(n.id + ':' + i) ? inputA(n, i) : null)), st = (/** @type {string} */ k) => 1 / (P(n, k) * 48000); more.push(t); for (const c of o) if (c) more.push(c);
          const k0 = kRun([0, 0, 0, 0, st('rise'), st('fall')]); timedK(k0 + 4, T_STEP); timedK(k0 + 5, T_STEP);
          emit('BSLOPE', b, x.a, k0, t.a + 16 * (o[0] ? o[0].a : t.a) + 256 * (o[1] ? o[1].a : t.a) + (o[0] ? 4096 : 0) + (o[1] ? 8192 : 0));
          if (rcount(n.id + ':1') > 0) { const e = bTake(); emit('BCMP', e, b, x.a, 2); out(1, { a: e }); } // (it rests where its input is, to the bit)
        } else if (T === 'RIDE') {
          const br = inputA(n, 1), go = inputA(n, 2), sec = 1 / 48000; more.push(br, go);
          const k0 = kRun([0, Math.max(P(n, 'chain'), 2 * Math.sqrt(P(n, 'gravity'))) * sec, 1, 16 * P(n, 'gravity') * sec * sec, P(n, 'drag') * sec, P(n, 'chain') * sec, ...STAGES.slice(0, 8).map(k => P(n, 'h' + k))]), at = bTake();
          timedK(k0 + 1, T_STEP); timedK(k0 + 3, T_STEP2); timedK(k0 + 4, T_STEP); timedK(k0 + 5, T_STEP);
          emit('BRIDE', at, x.a, k0, br.a + 16 * go.a);
          const wants = [0, 1, 2, 3].map(i => rcount(n.id + ':' + i) > 0), f = wants[0] || wants[1] ? bTake() : -1;
          if (f >= 0) { // (from the post, how far to the next one's height: a straight line less the post's own, and then bent to the track's curve)
            const lin = bTake(); emit('BPICK', lin, at, k0 + 6, 7 + 16); emit('BPICK', b, at, k0 + 6, 7); emit('BSUB', lin, lin, b);
            if (wants[1]) { const dn = bTake(), v = kNew(), no = bTake(); emit('KMOV', v, k0 + 1); emit('BMULK', dn, lin, v); emit('BSET', no, 0, 0, 0); emit('BGT', dn, no, dn); give(no); out(1, { a: dn }); }
            emit('BFLOOR', f, at); emit('BSUB', f, at, f); emit('BMUL', lin, lin, f); emit('BMUL', lin, lin, f); emit('BMULI', f, f, 0, -2); emit('BADDI', f, f, 0, 3); emit('BMUL', lin, lin, f); emit('BADD', b, b, lin); give(lin); give(f);
          }
          if (wants[2]) { const k = kNew(); emit('KMULI', k, k0 + 1, 0, 4800); timedI(T_SPAN); out(2, { c: k }); }
          if (wants[3]) out(3, { a: at }); else give(at);
        } else if (T === 'SH') { const t = inputA(n, 1); more.push(t); emit('BSH', b, x.a, kRun([0, 0]), t.a); }
        else if (T === 'SLEW') {
          const st = (/** @type {number} */ secs) => secs > 0 ? 1 / (secs * 48000) : 1e9, f0 = feeds.get(n.id + ':0'), v0 = f0 ? val.get(f0.node.id + ':' + f0.out) : null;
          const run = (/** @type {number} */ from) => { // (a time cabled: its step a sample worked out as it moves, as FUNC's)
            const ts = [1, 2].map(i => feeds.get(n.id + ':' + i) ? inputC(n, i) : null), k0 = kRun([from, ts[0] ? 0 : st(P(n, 'up')), ts[1] ? 0 : st(P(n, 'down'))]);
            ts.forEach((c, i) => { if (!c) timedK(k0 + 1 + i, T_STEP); else { emit('KMULI', k0 + 1 + i, c.c, 0, 48000); timedI(T_SPAN); emit('KMAX', k0 + 1 + i, k0 + 1 + i, constK(1)); emit('KDIV', k0 + 1 + i, constK(1), k0 + 1 + i); } }); return k0; };
          if (v0 && v0.c != null) { // a control in (a knob): it starts where the control is, not at 0, then moves no faster than set
            // (a million up, so the first-use test of KIFNEG, below zero, never meets a real value)
            const goal = kNew(), k0 = run(-1);
            emit('KADDI', goal, v0.c, 0, 1e6); emit('KIFNEG', k0, goal);
            emit('BADDI', b, x.a, 0, 1e6); emit('BSLEW', b, b, k0); emit('BADDI', b, b, 0, -1e6);
          } else emit('BSLEW', b, x.a, run(0));
        }
        else if (T === 'QUANT') emit('BQUANT', b, x.a, 0, (GRIDS[Math.round(P(n, 'grid'))] || Math.round(P(n, 'scale'))) + 4096 * Math.round(P(n, 'key')));
        else if (T === 'AND' || T === 'OR' || T === 'GREATER') { const y = inputA(n, 1); more.push(y); emit(T === 'AND' ? 'BAND' : T === 'OR' ? 'BOR' : 'BGT', b, x.a, y.a); }
        else if (T === 'SATURATE') hard(b, x.a, 1);
        else if (T === 'CLIP') hard(b, x.a, 2, P(n, 'level'));
        else if (T === 'RECTIFY') emit('BABS', b, x.a);
        else if (T === 'FLOOR') emit('BFLOOR', b, x.a);
        else if (T === 'SINE') emit('BSIN', b, x.a);
        else if (T === 'FOLLOW' || T === 'SMOOTH') {
          const k = kNew(), coef = 1 - Math.exp(-1 / (P(n, 'ms') * 0.001 * 48000));
          if (T === 'FOLLOW') { emit('BABS', b, x.a); emit('BLAG', b, b, k, coef); } else emit('BLAG', b, x.a, k, coef);
          timedI(T_LAG, keeps(P(n, 'ms')));
        }
        done(x, ...more);
        out(0, { a: b });
      }
      for (const v of made) v.after = code.length - 1;
      if (inRegion) closeRegion();
      // the delays' writes, last: each takes what feeds it (silence if nothing)
      for (const { n, line } of delays) { const x = inputA(n, 0); emit('DWRITE', line, x.a); done(x); }
      for (const z of loops) { const x = inputA(z, 0), b = bTake(); emit('BCLIP', b, x.a, 0, LOOP_TOP); emit('KLAST', z.k, b); give(b); done(x); }
      // the outputs to B0 and B1 (through a spare register where they would cross)
      const l = inputA(out0, 0), r = inputA(out0, 1);
      if (l.a === 1 && r.a === 0) { const t = bTake(); emit('BMOV', t, 1); emit('BMOV', 1, 0); emit('BMOV', 0, t); }
      else if (r.a === 0) { emit('BMOV', 1, 0); if (l.a !== 0) emit('BMOV', 0, l.a); }
      else { if (l.a !== 0) emit('BMOV', 0, l.a); if (r.a !== 1) emit('BMOV', 1, r.a); }
    } catch (e) {
      if (!share && e && typeof e === 'object' && Reflect.get(e, 'full')) return compile(given, name, true, voice, looks);
      return err(e instanceof Error ? e.message : String(e));
    }
    let used = init.length;
    while (used > KIN && init[used - 1] === 0) --used;
    // (the version: the earliest whose instructions and registers it uses, so an engine of that version plays it)
    const rated = code.some(c => c[0] === 'BUP' && nArg(c, 4) > 0); // (spec 74: a rate but x2)
    const readsP5 = code.some(c => { const od = opDef(c[0]); return !!od && [1, 2, 3].some(q => od[q] === 'K' && nArg(c, q) >= KP5 && nArg(c, q) < KTOP); });
    const mcv = Math.max(nextK > NK3 || readsP5 || code.length > MAXCODE3 || lines.length > NLINE3 || lines.reduce((a, b) => a + b, 0) > LINE_FREE || rated ? 4 : nextK > NK1 ? 2 : 1,
      code.reduce((v, c) => Math.max(v, +(opDef(c[0])?.[9] || 1)), 1)); // (past K63: version 2's registers; past K127, a knob past P4, more code or lines: version 4's)
    /** @type {MicroProg} */
    const prog = { mc: mcv, name: String(name || auxGraph.name || 'USER').toUpperCase().slice(0, 24), knobs: (auxGraph.knobs || ['P1', 'P2', 'P3', 'P4']).slice(0, NKNOB),
      lines, init: init.slice(0, used), code };
    if (natives.length) prog.natives = natives;
    if (frames.length) prog.frames = frames;
    if (irs.length) prog.irs = irs;
    if (tables.length) prog.tables = tables;
    if (timed.length) prog.timed = timed;
    const v = verify(prog);
    if (!v.ok) return { ok: false, error: v.error, prog, cost: v.cost };
    const places = looked.map(f => {
      const x = f && val.get(f.node.id + ':' + f.out); if (!x || (x.a == null && x.c == null)) return null;
      const after = Math.min(x.after ?? code.length - 1, code.length - 1);
      const stepIns = after >= 0 ? code[after] : undefined;
      return after < 0 || !stepIns ? null : { after, op: opId(stepIns[0]), reg: x.a ?? x.c ?? 0, block: x.a != null };
    });
    return { ok: true, error: '', prog, cost: v.cost, places };
  }


  // ---------------------------------------------------------------- the machine, run (as the engine's mc::Machine,
  // Micro.cpp): the same instructions on the same doubles, floats where it rounds to floats. Its biquads are designed with
  // the browser's sine and cosine (the engine's own are its s88m's), and a NATIVE block passes its pair through (the
  // machine's inserts are C++): VOICE DESIGN (which calls none) prints its waves with it; tests/voice.test.mjs holds it
  // to the engine's.
  const f32 = Math.fround, F497 = f32(4.97), F427 = f32(4 / 27);
  /** @param {number} x */
  const padeTanh = x => {
    x = f32(x);
    if (x > F497) return 1;
    if (x < -F497) return -1;
    const x2 = f32(x * x);
    return f32(f32(x * f32(135135 + f32(x2 * f32(17325 + f32(x2 * f32(378 + x2))))))
      / f32(135135 + f32(x2 * f32(62370 + f32(x2 * f32(3150 + f32(x2 * 28)))))));
  };
  /** BFN, KFN: log2, 2^a, log10, 10^a, sin 2 pi a, cos 2 pi a, sqrt, tan pi a (as the engine's mc fn) @param {number} k @param {number} x */
  const fn = (k, x) => k === 0 ? Math.log2(Math.max(x, 1e-30)) : k === 1 ? Math.pow(2, Math.min(1000, Math.max(-1000, x))) : k === 2 ? Math.log10(Math.max(x, 1e-30))
    : k === 3 ? Math.pow(10, Math.min(300, Math.max(-300, x))) : k === 4 ? Math.sin(2 * Math.PI * x) : k === 5 ? Math.cos(2 * Math.PI * x) : k === 6 ? Math.sqrt(Math.max(x, 0)) : k === 7 ? Math.tan(Math.PI * x)
    : k === 8 ? (Math.imul(x>=0 && x<4294967296 ? x : 0,1664525)+1013904223)>>>0
    : k === 9 && x>=0 && x<4294967296 ? (x|0)/2147483648 : 0;
  /** @param {number} x */
  const sin2pi = x => { x -= Math.floor(x); let y = x < 0.5 ? x : x - 0.5; const sg = x < 0.5 ? 1 : -1; y = y * 2; const t = y * (1 - y); return sg * 16 * t / (5 - 4 * t); };
  /** @param {number} y */
  const sat3 = y => { y = f32(y); const v = y < -1.5 ? -1.5 : y > 1.5 ? 1.5 : y; return f32(v - f32(f32(f32(v * v) * v) * F427)); };
  // (std::min, std::max and std::clamp as C++ has them: a NaN goes where their comparisons send it, not everywhere)
  /** @param {number} a @param {number} b */
  const mn = (a, b) => b < a ? b : a;
  /** @param {number} a @param {number} b */
  const mx = (a, b) => a < b ? b : a;
  /** @param {number} v @param {number} lo @param {number} hi */
  const cl = (v, lo, hi) => v < lo ? lo : hi < v ? hi : v;
  // THE RACKS' maths, as the engine's (Micro.cpp): doubles, with + - x / and floor alone, so the same bits
  /** @param {number} x */
  const tanhD = x => { if (x > 4.97) return 1; if (x < -4.97) return -1; const x2 = x * x; return x * (135135 + x2 * (17325 + x2 * (378 + x2))) / (135135 + x2 * (62370 + x2 * (3150 + x2 * 28))); };
  /** @param {number} x */
  const tanP = x => { const x2 = x * x; return x * (15 - x2) / (15 - 6 * x2); };
  /** @type {number[]} */ const P2 = []; { let v = 1; for (let i = 0; i < 24; ++i) v *= 0.5; for (let i = 0; i <= 48; ++i) { P2.push(v); v *= 2; } }
  /** @param {number} x */
  const pow2 = x => {
    if (!(x >= -24)) x = -24;
    if (x > 24) x = 24;
    const n = Math.floor(x), y = (x - n - 0.5) * 0.6931471805599453;
    const e = 1 + y * (1 + y * (0.5 + y * (1.0 / 6 + y * (1.0 / 24 + y * (1.0 / 120 + y * (1.0 / 720 + y * (1.0 / 5040)))))));
    return e * 1.4142135623730951 * Number(P2[n + 24]);
  };
  /** @param {number} x */
  const foldTri = x => { let t = (x + 1) / 4; t -= Math.floor(t); return t < 0.5 ? 4 * t - 1 : 3 - 4 * t; };
  /** @param {number} x */
  const foldInt = x => { let t = (x + 1) / 4; t -= Math.floor(t); return t < 0.5 ? 4 * (2 * t * t - t) : 4 * (3 * t - 2 * t * t - 1); };
  // (BCLEAN) a hard curve without false tones: the engine's (Shaper.h, Near and its four curves), a lane at a time in its order
  /** @param {number} x */
  const bendF = x => {
    const a = Math.abs(x), m = a < 4.97 ? a : 4.97, t = m * m * (1 / (4.97 * 4.97)), u0 = t * t, v = u0 * u0, w = v * v;
    return t * ((((12.348298075653 + -50.344641951610 * t) + (307.84724422706 + -1810.1201256653 * t) * u0) + ((8771.7698284571 + -32653.079473057 * t) + (90769.805824312 + -186151.92800126 * t) * u0) * v)
      + (((278852.33424334 + -300342.66024310 * t) + (226009.04067697 + -112639.44181083 * t) * u0) + (33378.248367465 + -4449.5432293733 * t) * v) * w) + (a - m);
  };
  /** @param {number} x @param {number} top */
  const hold = (x, top) => { x = x < top ? x : top; return x > -top ? x : -top; };
  /** @param {number} x */
  const place = x => { const t = (x + 1) * 0.25; return t - Math.floor(t); };
  /** @type {{ f: (x: number, top: number) => number, F: (x: number, top: number) => number }[]} */
  const CURVES = [
    { f: x => { x = hold(x, 4.97); const u0 = x * x; return x * (135135 + u0 * (17325 + u0 * (378 + u0))) / (135135 + u0 * (62370 + u0 * (3150 + u0 * 28))); }, F: bendF },
    { f: x => { x = hold(x, 1.5); return x * (1 - x * x * (4.0 / 27)); }, F: x => { const a = Math.abs(x), m = a < 1.5 ? a : 1.5, u0 = m * m; return u0 * (0.5 - u0 * (1.0 / 27)) + (a - m); } },
    { f: hold, F: (x, top) => { const a = Math.abs(x), m = a < top ? a : top; return m * m * 0.5 + top * (a - m); } },
    { f: x => { const t = place(x); return t < 0.5 ? 4 * t - 1 : 3 - 4 * t; }, F: x => { const t = place(x); return t < 0.5 ? 4 * (2 * t * t - t) : 4 * (3 * t - 2 * t * t - 1); } }];
  /** @type {[number, number, number, number, number][]} */
  const NEAR_U = [[0.138584296421, 1.03012301118, -0.243062081465, 0.099393617527, -0.025038843663], [0.357788163488, 0.868561009913, -0.334152540833, 0.145533644475, -0.037730277043], [0.650686558334, 0.514724041378, -0.24835587391, 0.112985870373, -0.030040596175], [1, 0, 0, 0, 0]];
  /** @type {[number, number, number, number][]} */
  const NEAR_D = [[0.300719906793, 0.250299905989, 0.180533229258, 0.10441639245], [-0.107033897765, 0.004014289386, 0.113857034228, 0.202501611897], [0.06708629208, 0.000966991006, -0.048631164873, -0.068876015018], [-0.037072301433, -0.00527456394, 0.016991244569, 0.025501045373]];
  const near = () => { // (its x's, the last point worked out, the last three samples' quarters, how long it has stood still)
    const x = new Float64Array(5), v = [new Float64Array(4), new Float64Array(4), new Float64Array(4)], s = [0, 0, 0, 0]; let px = 0, still = 0, met = false;
    return (/** @type {number} */ kind, /** @type {number} */ z, /** @type {number} */ top) => {
      const curve = CURVES[kind] ?? CURVES[0];
      if (!curve) return 0;
      const { f, F } = curve;
      z = Math.abs(z) < 1e6 ? (Math.abs(z) < 1e-30 ? 0 : z) : z > 0 ? 1e6 : z < 0 ? -1e6 : 0;
      if (!met) { met = true; still = 9; x[1] = z; }
      if (z === x[1]) { if (still >= 9) return f(z, top); ++still; }
      else { if (still >= 9) { x[2] = x[3] = x[4] = px = Number(x[1]); const y = f(px, top); for (const q of v) q.fill(y); } still = 0; }
      x[0] = z; let p = px, P = F(p, top); const v0 = v[0], v1 = v[1], last = v[2];
      if (!v0 || !v1 || !last) return 0;
      const d0 = NEAR_D[0], d1 = NEAR_D[1], d2 = NEAR_D[2], d3 = NEAR_D[3];
      for (let l = 0; l < 4; ++l) {
        const U = NEAR_U[l]; if (!U || !d0 || !d1 || !d2 || !d3) continue;
        const q = U[0] * z + U[1] * Number(x[1]) + U[2] * Number(x[2]) + U[3] * Number(x[3]) + U[4] * Number(x[4]), Q = F(q, top), h = q - p;
        const y = Math.abs(h) < 1e-4 ? f(0.5 * (q + p), top) : (Q - P) / h;
        s[l] = y * Number(d0[l]) + Number(v0[l]) * Number(d1[l]) + Number(v1[l]) * Number(d2[l]) + Number(last[l]) * Number(d3[l]);
        last[l] = y; p = q; P = Q;
      }
      px = p; x[4] = Number(x[3]); x[3] = Number(x[2]); x[2] = Number(x[1]); x[1] = z; const popped = v.pop(); if (popped) v.unshift(popped);
      return (Number(s[0]) + Number(s[1])) + (Number(s[2]) + Number(s[3]));
    };
  };
  // (BVCO) a step and a corner rounded over four samples: the engine's (Shaper.h, Corner), a row for each of the four
  const LAG = 0.2;
  /** @type {[number, number, number, number, number, number][]} */
  const STEP = [[0, 0, 0.283197500671, -0.181896768659, 0.371100554739, -0.150398092119], [-0.677996805368, 0.753116453728, 0.075448949518, 0.211636747536, -0.595663664116, 0.224202089211],
    [-0.00925622949, 0.277280384965, -0.394074270898, -0.100248703034, 0.295639938288, -0.081865971013], [-0.012524851183, -0.038384367847, 0.066399259112, 0.013171424522, -0.009378899078, -0.019282565526]];
  /** @type {[number, number, number, number, number, number, number][]} */
  const BEND = [[0, 0, 0, 0.09439916689, -0.045474192165, 0.074220110948, -0.025066348686], [0.298078736987, -0.677996805368, 0.376558226864, 0.025149649839, 0.052909186884, -0.119132732823, 0.037367014869],
    [-0.007066722748, -0.00925622949, 0.138640192482, -0.131358090299, -0.025062175759, 0.059127987658, -0.013644328502], [0.011380633342, -0.012524851183, -0.019192183924, 0.022133086371, 0.003292856131, -0.001875779816, -0.003213760921]];
  // (BLADDER, BPOLES) the two ends of a filter run twice a sample, and its bend: the engine's (Shaper.h, Twice)
  const twice = () => {
    let x1 = 0, x2 = 0, x3 = 0, x4 = 0, px = 0, P = 0, a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, met = false;
    const bend = CURVES[0]?.f ?? hold;
    return { before: 0, /** @type {[number, number]} */ u: [0, 0],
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
  /** @param {number} x */
  const csatD = x => { x = x > 1.5 ? 1.5 : x < -1.5 ? -1.5 : x; return x * (1 - x * x * (4.0 / 27)); };
  // (BRING, BPOLES, BPHASER) the machine's own short line, the ladder's mixtures, the all-pass stages: the engine's (MicroProg.h)
  const TAPS6 = [0.119, 0.199, 0.359, 0.519, 0.838, 1], STAGES4 = [4, 6, 8, 12];
  /** @type {[number, number, number, number, number][]} */
  const POLES = [
    [0, 0, 0, 0, 1], [0, 0, 0, 1, 0], [0, 0, 1, 0, 0], [0, 1, 0, 0, 0], [0, 0, 4, -8, 4], [0, 2, -2, 0, 0], [0, 0, 0, 3, -3], [0, 3, -9, 9, -3],
    [1, -4, 6, -4, 1], [1, -3, 3, -1, 0], [1, -2, 1, 0, 0], [1, -1, 0, 0, 0], [1, -2, 2, 0, 0], [0, 1, -2, 2, 0], [1, -6, 12, -8, 0], [0, 1, -6, 12, -8]];
  /** @param {number} x */
  const unit = x => !(x >= 0) ? 0 : x > 1 ? 1 : x;
  // ---- (spec 74) the steep filters' sections, designed when a patch is built: the analog low-pass prototype (its pass
  // band's edge at 1), each section a pole pair (w0, Q) and, for the elliptic, a zero pair on the axis (wz); an odd order's
  // real pole (real, its corner); the gain that puts the top of the ripple at 1
  const SQ1_2 = Math.SQRT1_2;
  /** @type {[number, number]} */
  const BW4 = [1 / (2 * Math.cos(3 * Math.PI / 8)), 1 / (2 * Math.cos(Math.PI / 8))];
  /** @param {number} N */
  const butterOf = N => ({ secs: Array.from({ length: N >> 1 }, (_, i) => ({ w0: 1, Q: 1 / (2 * Math.cos(Math.PI * (N - 1 - 2 * i) / (2 * N))), wz: 0 })), real: N & 1 ? 1 : 0, gain: 1 });
  const agm = (/** @type {number} */ a, /** @type {number} */ b) => { for (let i = 0; i < 40 && Math.abs(a - b) > 1e-16 * a; ++i) [a, b] = [(a + b) / 2, Math.sqrt(a * b)]; return a; };
  const ellK = (/** @type {number} */ kc) => Math.PI / (2 * agm(1, kc)); // (the complete integral, from the complementary modulus)
  /** sn, cn, dn of a real u at modulus k (kc its complement), by the arithmetic-geometric mean @returns {[number, number, number]} */
  const jacobi = (/** @type {number} */ u0, /** @type {number} */ k, /** @type {number} */ kc) => {
    if (k < 1e-12) return [Math.sin(u0), Math.cos(u0), 1];
    const a = [1], c = [k]; let b = kc, n = 0;
    while (Math.abs(Number(c[n])) > 1e-16 && n < 30) { const an = Number(a[n]); a.push((an + b) / 2); c.push((an - b) / 2); b = Math.sqrt(an * b); ++n; }
    let ph = Math.pow(2, n) * Number(a[n]) * u0;
    for (let i = n; i > 0; --i) ph = (ph + Math.asin(Number(c[i]) / Number(a[i]) * Math.sin(ph))) / 2;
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
    const [s1, c1, d1] = jacobi(v0 * K, kc, k);
    /** @type {{ w0: number, Q: number, wz: number }[]} */ const secs = [];
    for (let i = 1; i <= L; ++i) {
      const [s, c, d] = jacobi((2 * i - 1) / N * K, k, kc), den = c1 * c1 + k * k * s * s * s1 * s1;
      const cr = c * c1 / den, ci = s * d * s1 * d1 / den, dr = d * c1 * d1 / den, di = k * k * s * c * s1 / den, q = dr * dr + di * di;
      const pr = -(ci * dr - cr * di) / q, pi = (cr * dr + ci * di) / q, w0 = Math.hypot(pr, pi);
      secs.push({ w0, Q: w0 / (-2 * pr), wz: d / (k * c) });
    }
    return { secs, real: N & 1 ? s1 / c1 : 0, gain: N & 1 ? 1 : 1 / Math.sqrt(1 + ep * ep), ws: 1 / k };
  };
  const HB = [0.04536216434896102, 0.16808748123450207, 0.33714968797907374, 0.5223778543083537, 0.7080641363635384, 0.8974455911727738];
  /** @param {number} x @param {Float64Array} s @param {number} o @param {number} p */
  const hbPath = (x, s, o, p) => { for (let j = 0; j < 3; ++j) { const a = Number(HB[p + 2 * j]), y = a * (x - Number(s[o + 2 * j + 1])) + Number(s[o + 2 * j]); s[o + 2 * j] = x; s[o + 2 * j + 1] = y; x = y; } return x; };
  // (spec 74) a half-band stage in s from o (13 numbers): n samples up to 2n, or 2n down to n; tiny states zeroed
  /** @param {Float64Array} s @param {number} o @param {Float64Array} x @param {number} n @param {Float64Array} y */
  const hbUp = (s, o, x, n, y) => { for (let i = 0; i < n; ++i) { const v = Number(x[i]); y[2 * i] = hbPath(v, s, o, 0); y[2 * i + 1] = hbPath(v, s, o + 6, 1); } };
  /** @param {Float64Array} s @param {number} o @param {Float64Array} x @param {number} n @param {Float64Array} y */
  const hbDown = (s, o, x, n, y) => { for (let i = 0; i < n; ++i) { const e = Number(x[2 * i]), od = Number(x[2 * i + 1]); y[i] = 0.5 * (hbPath(e, s, o, 0) + hbPath(Number(s[o + 12]), s, o + 6, 1)); s[o + 12] = od; } };
  /** @param {Float64Array} s @param {number} o @param {number} n */
  const flush = (s, o, n) => { for (let q = o; q < o + n; ++q) if (Math.abs(Number(s[q])) < 1e-30) s[q] = 0; };
  /** a machine's own short line at a rate, in samples: as long in seconds, and a power of two @param {number} hz */
  const ringAtRate = hz => { let n = RING; while (n < RING * (hz / 48000) && n < RING * 16) n *= 2; return n; };
  /** a program as a machine at HERTZ samples a second runs it: its times read anew, to the bit as the engine reads them (timeAt)
   * @template {Partial<MicroProg>} P @param {P} p @param {number} hertz @returns {P} */
  const atRate = (p, hertz) => {
    if (!p?.timed?.length || hertz === 48000 || !(hertz > 0)) return p;
    const s = 48000 / hertz, init = (p.init || []).slice(), code = (p.code || []).slice();
    for (const [at, kind, log] of p.timed) {
      const read = (/** @type {number} */ v) => (kind === T_STEP ? v * s : kind === T_STEP2 ? v * s * s : kind === T_SPAN ? v / s : 1 - pow2(Number(log) * s));
      if (at < 0) { if (-1 - at < init.length) init[-1 - at] = read(Number(init[-1 - at]) || 0); continue; }
      const c = code[at]; if (c) { const q = c.slice(); q[4] = read(Number(c[4]) || 0); code[at] = q; }
    }
    return { ...p, init, code };
  };
  /** @typedef {{ buf: Float32Array, w: number }} DelayLine
   * @typedef {{ b0: number, b1: number, b2: number, a1: number, a2: number, z1: [number, number], z2: [number, number] }} Biquad */
  /** @param {DelayLine} l @param {number} v */
  const lineWrite = (l, v) => { let x = f32(v); if (!(Math.abs(x) <= 1e30)) x = 0; l.buf[l.w] = x; if (++l.w === l.buf.length) l.w = 0; };
  /** @returns {Biquad} */
  const biquad = () => ({ b0: 1, b1: 0, b2: 0, a1: 0, a2: 0, z1: [0, 0], z2: [0, 0] });
  /** @param {Biquad} q @param {number} kind @param {number} hz @param {number} Q @param {number} sr @param {number} floor @param {number} hertz */
  const design = (q, kind, hz, Q, sr, floor, hertz) => {
    hz = Math.min(sr * 0.45, Math.max(floor || (sr < 8000 ? sr * 10 / hertz : 10), hz)); // (a voice design's rate is 256, a Hz there a harmonic: a floor of 10 would be its tenth)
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
   * @type {S88MicroApi['machine']}
   */
  function machine(prog, srate, opt) {
    const hertz = opt?.hz || 48000, sec = 48000 / hertz; // (the samples a second: SRATE is a voice's samples a cycle)
    prog = atRate(prog, hertz);
    const scaleMask = opt?.scale && (opt.scale & 0xFFF) ? opt.scale & 0xFFF : 0xFFF, scaleKey = opt?.key ? ((opt.key % 12) + 12) % 12 : 0, salt = opt?.voice ? opt.voice >>> 0 : 0;
    const floor = opt?.floor || 0; // (a filter's lowest Hz; 0: by the rate)
    let gate = opt && opt.gate != null ? +opt.gate : 1, vel = opt && opt.vel != null ? +opt.vel : 1; // (KNOTE: the voice's key; 1 and 1 until told)
    /** @type {ArrayLike<number> | null} */
    let side = opt && opt.side ? opt.side : null;
    let tNote = opt && opt.note != null ? +opt.note : -1, running = !(opt && opt.running === false); // (49.4: BSIDE, KNOTE 2, BCLOCK)
    const ok = verify(prog).ok;
    /** @type {[number, number, number, number, number, number][]} */
    const code = ok ? (prog.code || []).map(c => [opId(c[0]), nArg(c, 1), nArg(c, 2), nArg(c, 3), nArg(c, 4), c[5] ? 1 : 0]) : [];
    const ZERO_BUF = new Float64Array(CHUNK), Q0 = biquad(), L0 = { buf: new Float32Array(4), w: 0 };
    let B = Array.from({ length: NBUF }, () => new Float64Array(CHUNK)); const K = new Float64Array(NK), Q = Array.from({ length: NBQ }, biquad);
    const buf = (/** @type {number} */ r) => B[r] || ZERO_BUF;
    const qAt = (/** @type {number} */ r) => Q[r] || Q0;
    // (version 4) each SAMPLE region (by its SAMPLE's place): its END, the registers it reads and never writes (copied in
    // each sample), those it writes (copied out); RB its registers, a sample each, what it wrote last kept (its feedback)
    const RB = Array.from({ length: NBUF }, () => new Float64Array(1));
    /** @type {({ end: number, in: number[], out: number[] } | null)[]} */
    const regions = code.map(() => null);
    for (let ci = 0; ci < code.length; ++ci) {
      const c = code[ci];
      if (!c || OPS[c[0]]?.[0] !== 'SAMPLE') continue;
      let e = ci + 1;
      /** @type {Set<number>} */ const rd = new Set();
      /** @type {Set<number>} */ const wr = new Set();
      for (; e < code.length; ++e) {
        const ce = code[e];
        if (!ce || OPS[ce[0]]?.[0] === 'END') break;
        const x = blockAccess(ce); x.rd.forEach(r => rd.add(r)); x.wr.forEach(r => wr.add(r));
      }
      regions[ci] = { end: e, in: [...rd].filter(r => !wr.has(r)).sort((x, y) => x - y), out: [...wr].sort((x, y) => x - y) };
    }
    const memo = code.map(() => [NaN, 0, 0, 0, 0, 0, 0, 0]);
    const tables = ok ? tablesOf(prog) : [];
    // (between BUP and BDOWN: its rate, 1 + BUP's imm (x2, x4, x8 the samples and the rate; /2, /4 the chunk's samples
    // at that rate); a program with BUP up runs chunks of 64 >> its highest shift, so the samples fit)
    const osf = code.map(() => 0); let upShift = 0;
    for (let ci = 0, in2 = 0; ci < code.length; ++ci) {
      const c = code[ci]; if (!c) continue;
      const nm = OPS[c[0]]?.[0], r = Math.min(4, Math.max(0, c[4] | 0));
      if (nm === 'BUP') { in2 = 1 + r; if (r <= 2) upShift = Math.max(upShift, r + 1); }
      else if (nm === 'BDOWN') in2 = 0;
      else osf[ci] = in2;
    }
    const chunk = Math.min(CHUNK >> upShift, prog?.automation===16 || prog?.automation===32 ? prog.automation : CHUNK);
    const rmem = code.map(c => { const nm = OPS[c[0]]?.[0]; return (nm === 'BUP' || nm === 'BDOWN') && c[4] > 0 ? new Float64Array(RMEM) : null; }); // (spec 74: the rates' half-bands)
    const ringN = code.map((c, i) => (OPS[c[0]]?.[0] === 'BRING' ? code.slice(0, i).filter(q => OPS[q[0]]?.[0] === 'BRING').length : 0)), nring = code.filter(c => OPS[c[0]]?.[0] === 'BRING').length;
    const ring = nring ? new Float32Array(ringAtRate(hertz)) : null, ringAt = [0, 0]; // (BRING)
    const clean = code.map(c => (OPS[c[0]]?.[0] === 'BCLEAN' ? near() : null));
    const ends = code.map(c => { const nm = OPS[c[0]]?.[0]; return nm === 'BLADDER' || nm === 'BPOLES' ? twice() : null; });
    /** @type {({ late: [number, number], add: [number, number, number, number] } | null)[]} */
    const edges = code.map(c => (OPS[c[0]]?.[0] === 'BVCO' ? { late: [0, 0], add: [0, 0, 0, 0] } : null)); // (what each oscillator's last steps still have to add; this sample's)
    let tick = 0, mlo = 0, inReg = false; // (the samples run since the start, mod 8; this chunk's at a rate down; in a region)
    let since = 0;
    (prog.init || []).forEach((v, i) => { if (i < NK) K[i] = +v || 0; });
    // (49.4) the vector registers and each vector instruction's memory: a bank's design and filters, an envelope, last gains
    const vec = ok ? vecLanes(code, nkOf(prog.mc == null ? VERSION : prog.mc)) : { lanes: [] }, vn = vec.lanes || [];
    const V = vn.some(n => n > 0) ? Array.from({ length: NVEC }, () => Array.from({ length: NLANE }, () => new Float64Array(CHUNK))) : [];
    const vAt = (/** @type {number} */ r, /** @type {number} */ l) => V[r]?.[l] || ZERO_BUF;
    // Only Script asks for individual bands. Track the first block's
    // filter centres through the same physical registers as their signals.
    const preview=opt?.bandPreview;
    const centres=preview ? Array.from({length:NVEC},()=>new Float64Array(NLANE)) : null;
    let captured=0;
    const vst = code.map((c, i) => { const nm = OPS[c[0]]?.[0], n = vn[i] || 0; return new Float64Array(nm === 'VBANK' ? 4 + 3 * n + 2 * n * (c[4] >= 64 ? 2 : 1) : nm === 'VENV' ? n : nm === 'VMIX' && c[4] ? 2 * n : 0); });
    const L = (ok ? prog.lines || [] : []).map(s => ({ buf: new Float32Array(Math.max(Math.floor(s * srate), CHUNK) + 4), w: 0 })); // (a chunk long at least, as the engine's)
    const lAt = (/** @type {number} */ r) => L[r] || L0;
    const FR = window.S88MicroFrame;
    /** @type {[string, number, number, number, number, number][]} */
    const frameCode = ok && FR ? code.map(c => [OPS[c[0]]?.[0] || '', c[1], c[2], c[3], c[4], c[5]]) : [];
    const fm = ok && FR ? FR.makeFrames(prog, frameCode, srate, opt && opt.impulse) : null; // (49.6)
    const latency = ok && FR ? FR.frameLatency(prog, frameCode) : 0;
    /** @param {DelayLine} l @param {number} d @param {number} off */
    const cubicTap = (l,d,off) => {
      const r=l.buf,n=r.length;
      const delay=!(d>=3)?3:Math.min(d,n-2),back=Math.ceil(delay),f=f32(back-delay);
      const i=(l.w+off+n-back)%n;
      const a=Number(r[i?i-1:n-1]),b=Number(r[i]),c=Number(r[(i+1)%n]),e=Number(r[(i+2)%n]);
      const c1=f32(.5*f32(c-a)), c2=f32(f32(f32(a-f32(2.5*b))+2*c)-.5*e);
      const c3=f32(.5*f32(e-a)+f32(1.5*f32(b-c)));
      return f32(f32(f32(f32(f32(f32(c3*f)+c2)*f)+c1)*f)+b);
    };
    /** @param {DelayLine} l @param {number} d @param {number} off */
    const tap = (l, d, off) => {
      const n = l.buf.length; d = !(d >= 1) ? 1 : d > n - 2 ? n - 2 : d;
      const i = Math.floor(d), fr = f32(d - i); let wo = l.w + off; if (wo >= n) wo -= n;
      let ia = wo + n - i; if (ia >= n) ia -= n;
      const ib = ia === 0 ? n - 1 : ia - 1, a = Number(l.buf[ia]), b = Number(l.buf[ib]);
      return f32(a + f32(f32(b - a) * fr));
    };
    // one instruction over a chunk of m0 samples (in a SAMPLE region: one, and B is the region's RB)
    /** @param {number} a @param {number} b @param {number} mode */
    const compareValues = (a,b,mode) => +(mode===0 ? a<b : mode===1 ? a<=b : mode===2 ? a===b : a!==b);
    let renderLength = 0;
    const aux = [new Float64Array(CHUNK), new Float64Array(CHUNK)]; let auxed = false;
    /** @param {number} ci @param {number} m0 @param {number} i0 @param {number} _bpm @param {number} pos16 @param {number} inc16 */
    const step = (ci, m0, i0, _bpm, pos16, inc16) => {
        const ins = code[ci], cc = memo[ci]; if (!ins || !cc) return;
        const [op, di, ai, bi, im, fl] = ins, ip = ci; // (cc: what it worked out last, kept from call to call, as the engine's)
        const os = Number(osf[ci]), m = inReg ? 1 : os === 0 ? m0 : os <= 3 ? m0 << os : mlo, sr = os === 0 ? srate : os <= 3 ? srate * (1 << os) : srate / (1 << (os - 3));
        const o = OPS[op]; if (!o) return;
        const name = o[0], d = o[1] === 'B' && !o[5] ? buf(di) : ZERO_BUF; // (a block destination: KNOTE's a scalar, a vector's a V)
        const a = o[2] === 'B' ? buf(ai) : ZERO_BUF, b = o[3] === 'B' ? buf(bi) : ZERO_BUF;
        const ka = o[2] === 'K' || o[2] === 'W' ? Number(K[ai]) : 0, kb = o[3] === 'K' || o[3] === 'W' ? Number(K[bi]) : 0, kd = di < NK ? di : 0;
        switch (name) {
          case 'KSET': K[kd] = im; break; case 'KMOV': K[kd] = ka; break; case 'KADD': K[kd] = ka + kb; break; case 'KSUB': K[kd] = ka - kb; break;
          case 'KMUL': K[kd] = ka * kb; break; case 'KDIV': K[kd] = kb === 0 ? 0 : ka / kb; break; case 'KMIN': K[kd] = mn(ka, kb); break;
          case 'KMAX': K[kd] = mx(ka, kb); break; case 'KADDI': K[kd] = ka + im; break; case 'KMULI': K[kd] = ka * im; break;
          case 'KPOW': K[kd] = ka < 0 ? 0 : Math.pow(ka, kb); break; case 'KSIN': K[kd] = sin2pi(ka); break; case 'KFLOOR': K[kd] = Math.floor(ka); break;
          case 'KCMP': K[kd]=compareValues(ka,kb,im); break;
          case 'BCMP': for (let i=0;i<m;i++) d[i]=compareValues(Number(a[i]),Number(b[i]),im); break;
          case 'KSEL': if (kb>0.5) K[kd]=ka; break;
          case 'KIFNEG': if (Number(K[kd]) < 0) K[kd] = ka; break; case 'KLEN': K[kd] = L[ai] ? L[ai].buf.length : 0; break; case 'KLAST': if (m > 0) K[kd] = Number(buf(ai)[m - 1]); break;
          case 'QLP': design(qAt(di), 0, ka, im, sr, floor, hertz); break; case 'QHP': design(qAt(di), 1, ka, im, sr, floor, hertz); break; case 'QAP': design(qAt(di), 2, ka, im, sr, floor, hertz); break;
          case 'BSET': for (let i = 0; i < m; ++i) d[i] = im; break;
          case 'BK': for (let i = 0; i < m; ++i) d[i] = ka; break;
          case 'BMOV': for (let i = 0; i < m; ++i) d[i] = Number(a[i]); break;
          case 'BADD': for (let i = 0; i < m; ++i) d[i] = Number(a[i]) + Number(b[i]); break;
          case 'BSUB': for (let i = 0; i < m; ++i) d[i] = Number(a[i]) - Number(b[i]); break;
          case 'BMUL': for (let i = 0; i < m; ++i) d[i] = Number(a[i]) * Number(b[i]); break;
          case 'BADDK': for (let i = 0; i < m; ++i) d[i] = Number(a[i]) + kb; break;
          case 'BMULK': for (let i = 0; i < m; ++i) d[i] = Number(a[i]) * kb; break;
          case 'BADDI': for (let i = 0; i < m; ++i) d[i] = Number(a[i]) + im; break;
          case 'BMULI': for (let i = 0; i < m; ++i) d[i] = Number(a[i]) * im; break;
          case 'BMIN': for (let i = 0; i < m; ++i) d[i] = mn(Number(a[i]), Number(b[i])); break;
          case 'BMAX': for (let i = 0; i < m; ++i) d[i] = mx(Number(a[i]), Number(b[i])); break;
          case 'BCLIP': { const c = Math.abs(im); for (let i = 0; i < m; ++i) d[i] = cl(Number(a[i]), -c, c); break; }
          case 'BABS': for (let i = 0; i < m; ++i) d[i] = Math.abs(Number(a[i])); break;
          case 'BTANH': for (let i = 0; i < m; ++i) d[i] = padeTanh(Number(a[i])); break;
          case 'BSAT': for (let i = 0; i < m; ++i) d[i] = sat3(Number(a[i])); break;
          case 'BSIN': for (let i = 0; i < m; ++i) d[i] = sin2pi(Number(a[i])); break;
          case 'BPHASE': { let ph = Number(K[ai]); for (let i = 0; i < m; ++i) { ph += kb; if (ph >= 1) ph -= 1; d[i] = ph; } if (!(ph >= 0 && ph < 1)) ph = 0; K[ai] = ph; break; }
          case 'BSLIDE': {
            for (let i=0;i<m;i++) d[i]=ka+(kb-ka)*((i0+i+1)/renderLength);
            if (i0+m===renderLength) d[m-1]=K[ai]=kb;
            break;
          }
          case 'BGLIDE': { let g = Number(K[ai]); for (let i = 0; i < m; ++i) { g += (kb - g) * im; d[i] = g; } K[ai] = g; break; }
          case 'BNOISE': { const v = Number(K[ai]); let sd = v >= 0 && v < 4294967296 ? v >>> 0 : 0; for (let i = 0; i < m; ++i) { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; d[i] = (sd >>> 8) / (1 << 23) - 1; } K[ai] = sd; break; }
          case 'BLAG': { let g = Number(K[bi]); for (let i = 0; i < m; ++i) { g += (Number(a[i]) - g) * im; d[i] = g; } K[bi] = g; break; }
          case 'BQGATE': case 'BQ': {
            const gBuf=name==='BQGATE'?buf(im&15):null, q=qAt(bi), c=(gBuf?im>>4:im)&1;
            for (let i=0;i<m;++i) {
              if (gBuf && !(Number(gBuf[i])>0)) { d[i]=Number(a[i]); continue; }
              const x=f32(Number(a[i])), y=q.b0*x+Number(q.z1[c]);
              q.z1[c]=q.b1*x-q.a1*y+Number(q.z2[c]); q.z2[c]=q.b2*x-q.a2*y; d[i]=f32(y);
            }
            break;
          }
          case 'DCUBIC': { const l=lAt(bi); for (let i=0;i<m;++i) d[i]=cubicTap(l,Number(a[i]),i); break; }
          case 'DTAP': { const l = lAt(bi); for (let i = 0; i < m; ++i) d[i] = tap(l, Number(a[i]), i); break; }
          case 'DWRITE': { const l = lAt(di), N = l.buf.length; for (let i = 0; i < m; ++i) { let x = f32(Number(a[i])); if (!(Math.abs(x) <= 1e30)) x = 0; l.buf[l.w] = x; if (++l.w === N) l.w = 0; } break; }
          case 'BDIV': for (let i = 0; i < m; ++i) { const bv = Number(b[i]); d[i] = bv === 0 ? 0 : Number(a[i]) / bv; } break;
          case 'BFLOOR': for (let i = 0; i < m; ++i) d[i] = Math.floor(Number(a[i])); break;
          case 'BROUND': for (let i = 0; i < m; ++i) { const av = Number(a[i]); d[i] = av < 0 ? -Math.round(-av) : Math.round(av); } break;
          case 'BSEL': { const c = buf(im & 15); for (let i = 0; i < m; ++i) d[i] = Number(c[i]) > 0.5 ? Number(a[i]) : Number(b[i]); break; }
          case 'BFN': for (let i = 0; i < m; ++i) d[i] = fn(im, Number(a[i])); break;
          case 'KFN': K[kd] = fn(im, ka); break;
          case 'BENV': {
            let e = Number(K[bi]); const up = Number(K[bi + 1]), dn = Number(K[bi + 2]);
            if (im) for (let i = 0; i < m; ++i) { const av = Number(a[i]); e = av > e ? av : e * dn; d[i] = e; }
            else for (let i = 0; i < m; ++i) { const av = Number(a[i]); e += (av - e) * (av > e ? up : dn); d[i] = e; }
            K[bi] = Math.abs(e) < 1e-30 ? 0 : e; break;
          }
          case 'QVAR': design(qAt(di), im, ka, Math.max(.1,Math.min(128,kb)), sr, floor, hertz); break;
          case 'QBP': design(qAt(di), 3, ka, im, sr, floor, hertz); break;
          case 'NATIVE': { const a1 = buf(ai + 1), d1 = buf(di + 1); for (let i = 0; i < m; ++i) { const x = f32(Number(a[i])), y = f32(Number(a1[i])); d[i] = x; d1[i] = y; } break; }
          case 'BVCO': {
            const q = im | 0, wave = q & 3, fmB = buf((q >> 4) & 15), sy = buf((q >> 8) & 15), pw = buf((q >> 12) & 15);
            const ed = edges[ci]; if (!ed) break;
            const { late, add } = ed;
            let ph = Number(K[bi]), z = Number(K[bi + 1]), sp = Number(K[bi + 2]);
            const base = Number(K[bi + 3]) / sr, amt = Number(K[bi + 4]);
            for (let i = 0; i < m; ++i) {
              const pit = Number(a[i]), s = Number(sy[i]);
              let inc = (pit === 0 ? base : base * pow2(pit)) * (1 + Number(fmB[i]) * amt), w = Number(pw[i]);
              if (!(inc <= 0.5)) inc = 0.5;
              if (inc < -0.5) inc = -0.5;
              w = !(w >= 0.02) ? 0.02 : w > 0.98 ? 0.98 : w;
              add[0] = add[1] = add[2] = add[3] = 0; // (what the steps since the last sample put on it, and on the three to come)
              const addStep = (/** @type {number} */ h, /** @type {number} */ t) => { for (let l = 0; l < 4; ++l) { const S = STEP[l]; if (S) add[l] = Number(add[l]) + h * (((((S[5] * t + S[4]) * t + S[3]) * t + S[2]) * t + S[1]) * t + S[0]); } }; // a step of h, a corner of dl, t of a sample ago
              const ramp = (/** @type {number} */ dl, /** @type {number} */ t) => { for (let l = 0; l < 4; ++l) { const R = BEND[l]; if (R) add[l] = Number(add[l]) + dl * ((((((R[6] * t + R[5]) * t + R[4]) * t + R[3]) * t + R[2]) * t + R[1]) * t + R[0]); } };
              const naive = (/** @type {number} */ p) => wave === 1 ? (p < w ? 1 : -1) : wave === 2 ? (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) : 2 * p - 1;
              // the phase from P on by BY, over the edges in its way, AFTER of a sample before now
              const walk = (/** @type {number} */ p, /** @type {number} */ by, /** @type {number} */ after) => {
                let p1 = p + by;
                if (inc > 0) {
                  if (wave === 1 && p < w && p1 >= w) addStep(-2, after + (p1 - w) / inc);
                  if (wave === 2 && p < 0.5 && p1 >= 0.5) ramp(-8 * inc, after + (p1 - 0.5) / inc);
                  if (p1 >= 1) {
                    p1 -= 1;
                    const t = after + p1 / inc;
                    if (wave === 1) { addStep(2, t); if (p1 >= w) addStep(-2, after + (p1 - w) / inc); }
                    else if (wave === 2) ramp(8 * inc, t);
                    else addStep(-2, t);
                  }
                } else if (inc < 0) {
                  if (wave === 1 && p >= w && p1 < w) addStep(2, after + (p1 - w) / inc);
                  if (wave === 2 && p >= 0.5 && p1 < 0.5) ramp(8 * inc, after + (p1 - 0.5) / inc);
                  if (p1 < 0) {
                    p1 += 1;
                    const t = after + (p1 - 1) / inc;
                    if (wave === 1) { addStep(-2, t); if (p1 < w) addStep(2, after + (p1 - w) / inc); }
                    else if (wave === 2) ramp(-8 * inc, t);
                    else addStep(2, t);
                  }
                }
                return p1;
              };
              if (s > 0 && !(sp > 0)) { // hard sync: the phase starts over where the input crossed zero
                const al = s / (s - sp), px = walk(ph, inc * (1 - al), al);
                const v0 = naive(px), v1 = wave === 1 ? (inc >= 0 ? 1 : -1) : wave === 2 ? -1 : (inc >= 0 ? -1 : 1);
                addStep(v1 - v0, al);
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
            const q = im | 0, hz = buf(q & 15), rs = buf((q >> 4) & 15), mo = buf((q >> 8) & 15), A = POLES[(q >> 12) & 7], Z = POLES[8 + ((q >> 15) & 7)];
            if (!A || !Z) break;
            let s1 = Number(K[bi]), s2 = Number(K[bi + 1]), s3 = Number(K[bi + 2]), s4 = Number(K[bi + 3]), y = Number(K[bi + 4]);
            const drive = Number(K[bi + 5]), w = RPI / (2 * sr), top = 0.45 * sr, low = 0.0001 * sr;
            let G = Number(cc[3]), kf = Number(cc[4]);
            for (let i = 0; i < m; ++i) {
              let f = Number(hz[i]), r = Number(rs[i]), t2 = Number(mo[i]);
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
              en.in(Number(a[i]) * drive); let z0 = 0, z1 = 0;
              const e0 = A[0] + (Z[0] - A[0]) * t2, e1 = A[1] + (Z[1] - A[1]) * t2, e2 = A[2] + (Z[2] - A[2]) * t2, e3 = A[3] + (Z[3] - A[3]) * t2, e4 = A[4] + (Z[4] - A[4]) * t2;
              for (let o2 = 0; o2 < 2; ++o2) {
                const x0 = en.bend(Number(en.u[o2]) - kf * (y + 0.5 * (y - en.before))); en.before = y;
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
            const q = im | 0, hz = buf(q & 15), fb = buf((q >> 4) & 15), n = Number(STAGES4[(q >> 8) & 3]), half = n / 2, far = Number(K[bi + 13]), w = RPI / sr, top = 0.45 * sr, low = 0.0001 * sr;
            let y = Number(K[bi + 12]);
            for (let i = 0; i < m; ++i) {
              const f = Number(hz[i]);
              if (!(f === cc[0] && far === cc[1] && sr === cc[2])) {
                cc[0] = f; cc[1] = far; cc[2] = sr;
                for (let h = 0; h < 2; ++h) { let fh = h ? f * far : f; fh = !(fh >= low) ? low : fh > top ? top : fh; const g = tanP(fh * w); cc[3 + h] = g / (1 + g); }
              }
              let r = Number(fb[i]); r = !(r >= -0.98) ? -0.98 : r > 0.98 ? 0.98 : r;
              let x = Number(a[i]) + r * tanhD(y);
              for (let j = 0; j < n; ++j) { const kj = Number(K[bi + j]), v = (x - kj) * Number(cc[j < half ? 3 : 4]), lo = v + kj; K[bi + j] = lo + v; x = 2 * lo - x; }
              d[i] = y = x;
            }
            flush(K, bi, 12); K[bi + 12] = Math.abs(y) < 1e-30 ? 0 : y;
            break;
          }
          case 'BRING': {
            const q = im | 0, hz = buf(q & 15), fb = buf((q >> 4) & 15), me = Number(ringN[ip]), rBuf = ring;
            if (!rBuf) break;
            const half = rBuf.length / 2, len = nring > 1 ? half : 2 * half, mask = len - 1, off = me * half, most = Math.min(len, (nring > 1 ? RING / 2 : RING) * (hertz / 48000)) - 4;
            let lp = Number(K[bi]), hx = Number(K[bi + 1]), hy = Number(K[bi + 2]), sum = 0, at = Number(ringAt[me]);
            const tone = Number(K[bi + 5]), late = tone > 1e-6 ? (1 - tone) / tone : 0, dc = 0.0013 * sec;
            let taps = false; for (let j = 0; j < 6; ++j) taps = taps || Number(K[bi + 6 + j]) !== 0;
            const read = (/** @type {number} */ back) => {
              const n0 = Math.floor(back), t = back - n0, p0 = Number(rBuf[off + ((at - n0 + 1) & mask)]), p1 = Number(rBuf[off + ((at - n0) & mask)]), p2 = Number(rBuf[off + ((at - n0 - 1) & mask)]), p3 = Number(rBuf[off + ((at - n0 - 2) & mask)]);
              return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
            };
            for (let i = 0; i < m; ++i) {
              const f = Number(hz[i]), far = f > 0 ? sr / f : len;
              let back = far - late; back = !(back >= 2) ? 2 : back > most ? most : back;
              const o2 = read(back);
              lp += tone * (o2 - lp); hy = (1 - dc) * (hy + lp - hx); hx = lp;
              let r = Number(fb[i]); r = !(r >= -1.1) ? -1.1 : r > 1.1 ? 1.1 : r;
              if (taps) { sum = 0; for (let j = 0; j < 6; ++j) { const kj = Number(K[bi + 6 + j]); if (kj !== 0) { const b2 = back * Number(TAPS6[j]); sum += kj * read(b2 < 2 ? 2 : b2); } } }
              let v = f32(Number(a[i]) + tanhD(r * hy)); if (!(Math.abs(v) <= f32(1e30)) || Math.abs(v) < f32(1e-25)) v = 0;
              rBuf[off + (at & mask)] = v; at = (at + 1) & mask; d[i] = o2;
            }
            K[bi] = Math.abs(lp) < 1e-30 ? 0 : lp; K[bi + 1] = hx; K[bi + 2] = Math.abs(hy) < 1e-30 ? 0 : hy; K[bi + 3] = sum; ringAt[me] = at;
            break;
          }
          case 'BCHASE': {
            const q = im | 0, hz = buf(q & 15), type = q >> 4, lag = Number(K[bi + 6]), reach = Number(K[bi + 7]);
            let ph = Number(K[bi]), s = Number(K[bi + 1]), st = Number(K[bi + 2]), in1 = Number(K[bi + 3]), own = Number(K[bi + 4]), sq = Number(K[bi + 5]), times = Math.floor(Number(K[bi + 8]) + 0.5); times = !(times >= 1) ? 1 : times > 32 ? 32 : times;
            const blep = (/** @type {number} */ p, /** @type {number} */ dt) => { if (p < dt) { const t = p / dt; return t + t - t * t - 1; } if (p > 1 - dt) { const t = (p - 1) / dt; return t * t + t + t + 1; } return 0; };
            for (let i = 0; i < m; ++i) {
              const was = in1, mine = own, ai0 = Number(a[i]); in1 = ai0 > 0.02 ? 1 : ai0 < -0.02 ? 0 : in1; own = ph < 0.5 * times ? 1 : 0;
              const up = in1 > was, ours = own > mine; let err;
              if (type === 0) err = in1 !== own ? 1 : -1;
              else if (type === 1) { if (up) st += 1; if (ours) st -= 1; st = st > 1 ? 1 : st < -1 ? -1 : st; err = st; }
              else { if (up) st = 1; else if (ours) st = -1; err = st; }
              s += lag * (err - s);
              let inc = Number(hz[i]) * pow2(reach * (s + 0.1 * err)) / sr; inc = !(inc > 0) ? 0 : inc > 0.45 ? 0.45 : inc;
              const p = ph - Math.floor(ph), h = p < 0.5 ? p + 0.5 : p - 0.5;
              d[i] = 2 * p - 1 - blep(p, inc); sq = (p < 0.5 ? 1 : -1) + blep(p, inc) - blep(h, inc);
              ph += inc; if (ph >= times) ph -= times; if (!(ph >= 0 && ph < times)) ph = 0;
            }
            K[bi] = ph; K[bi + 1] = s; K[bi + 2] = st; K[bi + 3] = in1; K[bi + 4] = own; K[bi + 5] = sq;
            break;
          }
          case 'BLADDER': {
            const en = ends[ci]; if (!en) break;
            const q = im | 0, hz = buf(q & 15), rs = buf((q >> 4) & 15);
            let s1 = Number(K[bi]), s2 = Number(K[bi + 1]), s3 = Number(K[bi + 2]), s4 = Number(K[bi + 3]), y = Number(K[bi + 4]);
            const drive = Number(K[bi + 5]), w = RPI / (2 * sr), top = 0.45 * sr, low = 0.0001 * sr;
            let G = Number(cc[3]), kf = Number(cc[4]);
            for (let i = 0; i < m; ++i) {
              let f = Number(hz[i]), r = Number(rs[i]);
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
              en.in(Number(a[i]) * drive); let z0 = 0, z1 = 0;
              for (let o2 = 0; o2 < 2; ++o2) {
                const x0 = en.bend(Number(en.u[o2]) - kf * (y + 0.5 * (y - en.before))); en.before = y;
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
            const g = buf((im | 0) & 15), bias = Number(K[bi + 1]);
            let x0 = Number(K[bi]);
            for (let i = 0; i < m; ++i) {
              const x1 = Number(a[i]) * Number(g[i]) + bias, dx = x1 - x0;
              d[i] = Math.abs(dx) > 1e-6 ? (foldInt(x1) - foldInt(x0)) / dx : foldTri(0.5 * (x1 + x0));
              x0 = x1;
            }
            K[bi] = x0;
            break;
          }
          case 'BCLEAN': { const runClean = clean[ci], top = Math.abs(kb); if (runClean) for (let i = 0; i < m; ++i) d[i] = runClean(im, Number(a[i]), top); break; }
          case 'BLPG': {
            const q = im | 0, mode = (q >> 4) & 3, c = buf(q & 15);
            let v = Number(K[bi]), s1 = Number(K[bi + 1]), s2 = Number(K[bi + 2]);
            const up = Number(K[bi + 3]), dn = Number(K[bi + 4]), hz = Number(K[bi + 5]), oct = Number(K[bi + 6]), w = RPI / sr, top = 0.45 * sr;
            let G = Number(cc[4]);
            for (let i = 0; i < m; ++i) {
              let t = Number(c[i]);
              t = !(t >= 0) ? 0 : t > 1 ? 1 : t;
              if (t > v) v += (t - v) * up;
              else v += (t - v) * dn * (0.25 + 1.5 * v);
              let y = Number(a[i]);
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
            const mode = im | 0, ri = Number(K[bi + 3]), fi = Number(K[bi + 4]), sk = Number(K[bi + 5]);
            let y = Number(K[bi]), st = Number(K[bi + 1]), tp = Number(K[bi + 2]);
            for (let i = 0; i < m; ++i) {
              const t = Number(a[i]), hi = t > 0.5;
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
            const tr = buf((im | 0) & 15);
            let h = Number(K[bi]), tp = Number(K[bi + 1]);
            for (let i = 0; i < m; ++i) {
              const t = Number(tr[i]), x = Number(a[i]);
              if (t > 0.5 && !(tp > 0.5)) h = x;
              tp = t;
              d[i] = h;
            }
            K[bi] = h; K[bi + 1] = tp;
            break;
          }
          case 'BSLOPE': { // (the engine's slopeStep, line for line)
            const tr = buf(im & 15), uo = buf((im >> 4) & 15), fo = buf((im >> 8) & 15), hasUp = (im & 4096) !== 0, hasDn = (im & 8192) !== 0, ri = Number(K[bi + 4]), fi = Number(K[bi + 5]);
            let y = Number(K[bi]), st = Number(K[bi + 1]), tp = Number(K[bi + 2]), left = Number(K[bi + 3]), up = ri, dn = fi, ou = 0, od = 0;
            for (let i = 0; i < m; ++i) {
              if (hasUp && Number(uo[i]) !== ou) { ou = Number(uo[i]); up = ri * pow2(ou); }
              if (hasDn && Number(fo[i]) !== od) { od = Number(fo[i]); dn = fi * pow2(od); }
              const x = Number(a[i]), t = Number(tr[i]), hit = t > 0.5 && !(tp > 0.5), was = y;
              tp = t;
              if (st === 0 && !hit) { const dv = x - y; y = dv > up ? y + up : dv < -dn ? y - dn : x; left = 0; }
              else {
                if (st === 0) { st = 1; y += up * (1 + left); left = 0; } else if (st === 1) y += up; else y -= dn;
                if (st === 1 && !(y < 1)) {
                  const over = Math.min(1, (y - 1) / up);
                  y = 1 - over * dn; st = 2;
                  if (!(y > x)) { if (!(x < 1)) y = 1; else { left = (x - y) / dn; y = x; } st = 0; }
                } else if (st === 2 && !(y > x)) { if (was >= x) { left = (x - y) / dn; y = x; } else y = was; st = 0; }
              }
              d[i] = y;
            }
            K[bi] = y; K[bi + 1] = st; K[bi + 2] = tp; K[bi + 3] = left;
            break;
          }
          case 'BRIDE': { // (the engine's rideStep)
            const br = buf(im & 15), go = buf((im >> 4) & 15), h = [0, 1, 2, 3, 4, 5, 6, 7].map(j => Number(K[bi + 6 + j])), grav = Number(K[bi + 3]), drag = Number(K[bi + 4]), chain = Number(K[bi + 5]), brakes = 0.01 * sec;
            let at = Number(K[bi]), v = Number(K[bi + 1]), last = Number(K[bi + 2]);
            for (let i = 0; i < m; ++i) {
              const g = Number(go[i]), k = Number(br[i]);
              if (g > 0.5 && !(last > 0.5)) { const off = 0.5 * Math.sqrt(grav > 0 ? grav : 0); at = 0; v = chain > off ? chain : off; } // (shoved off: a post is flat on top)
              last = g;
              let s = Math.trunc(at); if (s < 0 || s > 7) { s = 0; at = 0; }
              const f = at - s, slope = (Number(h[s + 1 < 8 ? s + 1 : 0]) - Number(h[s])) * 6 * f * (1 - f), b = !(k > 0) ? 0 : k > 1 ? 1 : k;
              v += grav * (Number(a[i]) - slope);
              v -= v * (drag + b * b * brakes);
              if (s === 7 && v < chain) v = chain;
              v = !(v > -0.25) ? -0.25 : v > 0.25 ? 0.25 : v;
              d[i] = at;
              at += v;
              if (at >= 8) at -= 8;
              if (at < 0) at += 8;
              if (!(at >= 0 && at < 8)) at = 0;
            }
            K[bi] = at; K[bi + 1] = v; K[bi + 2] = last;
            break;
          }
          case 'BSTEP': {
            const pu = buf(im & 15), rs = buf((im >> 4) & 15), n = ((im >> 8) & 15) + 1, once = (im & 4096) !== 0, play = Number(K[bi + 6]) | 0, timing = Number(K[bi + 7]);
            let ph = Number(K[bi]), lp = Number(K[bi + 2]), lr = Number(K[bi + 3]), at = Number(K[bi + 4]), pace = Number(K[bi + 5]), st = cl(Number(K[bi + 1]) | 0, 0, n - 1), first = 0;
            while (first < n - 1 && !((play >> first) & 1)) ++first;
            if (!((play >> first) & 1)) first = 0; // (none plays: it rests on the first)
            const next = () => { for (let s = st + 1; s < n; ++s) if ((play >> s) & 1) return s; return -1; };
            if (at < 0) { st = first; ph = 0; }
            for (let i = 0; i < m; ++i) {
              const p = Number(pu[i]), r = Number(rs[i]);
              if (r > 0.5 && !(lr > 0.5)) { st = first; ph = 0; }
              else if (p > 0.5 && !(lp > 0.5)) { const s = next(); st = s < 0 ? first : s; ph = 0; }
              lp = p; lr = r;
              if (at !== st) { at = st; pace = timing === 0 ? 1 : pow2(timing * Number(K[bi + 8 + st])); }
              const inc0 = Number(a[i]) * pace, inc = !(inc0 > 0) ? 0 : inc0 > 0.5 ? 0.5 : inc0;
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
              const x = Number(a[i]), fl0 = Math.floor(x);
              if (im === 49) { d[i] = fl0 >= 0 && fl0 < 16 ? (Math.trunc(Number(K[bi])) >> fl0) & 1 : 0; continue; }
              if (im === 48) { d[i] = x - fl0 < 0.5 ? 1 : 0; continue; }
              if (im >= 32) { d[i] = fl0 === im - 32 ? 1 : 0; continue; }
              const s = !(fl0 > 0) ? 0 : fl0 > n - 1 ? n - 1 : fl0, k = Number(K[bi + s]);
              d[i] = im < 16 ? k : k + (Number(K[bi + (s + 1 < n ? s + 1 : 0)]) - k) * (x - fl0);
            }
            break;
          }
          case 'BSLEW': {
            const up = Number(K[bi + 1]), dn = Number(K[bi + 2]);
            let y = Number(K[bi]);
            for (let i = 0; i < m; ++i) {
              let dv = Number(a[i]) - y;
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
              const x = Number(a[i]);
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
          case 'BAND': for (let i = 0; i < m; ++i) d[i] = Number(a[i]) > 0.5 && Number(b[i]) > 0.5 ? 1 : 0; break;
          case 'BOR': for (let i = 0; i < m; ++i) d[i] = Number(a[i]) > 0.5 || Number(b[i]) > 0.5 ? 1 : 0; break;
          case 'BGT': for (let i = 0; i < m; ++i) d[i] = Number(a[i]) > Number(b[i]) ? 1 : 0; break;
          case 'BDRIFT': { // (mode 1, an old oscillator's: K b+1 below -1.5, its pace fixed, four values; as the engine's)
            const c1 = Number(K[bi + 1]), old = c1 < -1.5, per = old ? 2 * hertz : Number(K[bi + 4]), co = old ? 0.3 / (2 * hertz) : Number(K[bi + 5]);
            const kb0 = Number(K[bi]);
            let sd = kb0 >= 0 && kb0 < 4294967296 ? kb0 >>> 0 : 0, cnt = old ? (c1 < -2.5 ? -3 - c1 : -1) : c1, tg = Number(K[bi + 2]), y = Number(K[bi + 3]);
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
            const l = lAt(im & 3), dl = buf((im >> 4) & 15), fb = Number(K[bi + 1]), dm = 1 - Number(K[bi + 2]), tapOut = (im >> 8) & 1;
            let z = Number(K[bi]);
            for (let i = 0; i < m; ++i) {
              const t = tap(l, Number(dl[i]), 0);
              z += (t - z) * dm;
              const v = Number(a[i]) + fb * z;
              lineWrite(l, v);
              d[i] = tapOut ? t : v;
            }
            K[bi] = Math.abs(z) < 1e-30 ? 0 : z;
            break;
          }
          case 'BCOMB': {
            const l = lAt(im & 3), hz = buf((im >> 4) & 15), mode = (im >> 8) & 3;
            let z = Number(K[bi]);
            const r = unit(Number(K[bi + 1])), sh = unit(Number(K[bi + 2])), top = l.buf.length - 3, mxs = 2 * sh - 1;
            const fb = mode === 2 ? (mxs < 0 ? -0.9 : 0.9) * r : (mode === 1 ? -0.985 : 0.985) * r;
            const dm = 1 - 0.92 * sh, mg = 1 / (1 + Math.abs(mxs)), og = Math.sqrt(1 - fb * fb * 0.9);
            let D = Number(cc[1]);
            for (let i = 0; i < m; ++i) {
              const f = Number(hz[i]);
              if (!(f === cc[0] && sr === cc[2])) {
                cc[0] = f; cc[2] = sr;
                const dd = mode === 1 ? sr / (2 * f) : sr / f;
                D = cc[1] = !(dd >= 1) ? 1 : dd > top ? top : dd;
              }
              const t = tap(l, D, 0), x = Number(a[i]);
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
            const hz = buf(im & 15), rs = buf((im >> 4) & 15), mode = (im >> 8) & 7, cleanS = (im >> 11) & 1, ring = (im >> 12) & 1;
            let s0 = Number(K[bi]), s1 = Number(K[bi + 1]);
            const sh = unit(Number(K[bi + 2])), mg = 1 / (sh > 0.5 ? sh : 1 - sh), w = RPI / sr, top = 0.45 * sr, low = 0.0001 * sr;
            for (let i = 0; i < m; ++i) {
              let f = Number(hz[i]); const r = Number(rs[i]);
              if (!(f === cc[0] && r === cc[1] && sr === cc[2])) {
                cc[0] = f; cc[1] = r; cc[2] = sr;
                f = !(f >= low) ? low : f > top ? top : f;
                const g = tanP(f * w), kk = ring ? 0.002 + 1.998 * ((1 - unit(r)) * (1 - unit(r))) : 2 - 1.9 * unit(r), a1 = 1 / (1 + g * (g + kk));
                cc[3] = a1; cc[4] = g * a1; cc[5] = g * cc[4]; cc[6] = kk;
              }
              const x = Number(a[i]), v3 = x - s1, v1 = Number(cc[3]) * s0 + Number(cc[4]) * v3, v2 = s1 + Number(cc[4]) * s0 + Number(cc[5]) * v3;
              const y = 2 * v1 - s0, far = Math.abs(y) - 1;
              s0 = cleanS ? y : ring ? far > 0 ? (y < 0 ? -1 : 1) * (1 + 1.5 * csatD(far / 1.5)) : y : 2.5 * csatD(y * 0.4); // (clean: the band state not clipped; ring: only past 1, or it would eat the ring)
              s1 = 2 * v2 - s1;
              const lp = v2, bp = v1, hp = x - Number(cc[6]) * bp - lp;
              d[i] = mode === 0 ? lp : mode === 1 ? bp : mode === 2 ? hp : mode === 3 ? lp + hp : ((1 - sh) * lp + sh * hp) * mg;
            }
            K[bi] = Math.abs(s0) < 1e-30 ? 0 : s0;
            K[bi + 1] = Math.abs(s1) < 1e-30 ? 0 : s1;
            break;
          }
          case 'BDIODE': {
            const hz = buf(im & 15), rs = buf((im >> 4) & 15);
            let z0 = Number(K[bi]), z1 = Number(K[bi + 1]), z2 = Number(K[bi + 2]), z3 = Number(K[bi + 3]), z4 = Number(K[bi + 4]);
            const thin = unit(Number(K[bi + 5])), drive = Number(K[bi + 6]), w = RPI / sr, top = 0.45 * sr, low = 0.0001 * sr;
            let lf = 0, lr = 0, i1 = 0, i2 = 0, i3 = 0, i4 = 0, c1 = 0, c2 = 0, c3 = 0, o1 = 0, q8 = 0, q9 = 0, q10 = 0, q11 = 0, Gh = 0, Kh = 0, og = 0, iu = 0, have = false;
            for (let i = 0; i < m; ++i) {
              let f = Number(hz[i]); const r = Number(rs[i]);
              if (!have || f !== lf || r !== lr) {
                lf = f; lr = r; have = true;
                f = !(f >= low) ? low : f > top ? top : f;
                const g = tanP(f * w), gd = g / 1.195, dg = 1 + 2 * gd;
                o1 = -gd;
                i1 = 1 / dg; c1 = o1 * i1;
                i2 = 1 / (dg - o1 * c1); c2 = o1 * i2;
                i3 = 1 / (dg - o1 * c2); c3 = o1 * i3;
                i4 = 1 / (1 + gd - o1 * c3);
                const r1 = gd * i1, r2 = -o1 * r1 * i2, r3 = -o1 * r2 * i3, r4 = -o1 * r3 * i4;
                q11 = r4; q10 = r3 - c3 * q11; q9 = r2 - c2 * q10; q8 = r1 - c1 * q9;
                const gh = g * 0.6 * thin;
                Gh = gh / (1 + gh); Kh = 18.4 * 1.04 * unit(r) * (1 - Gh); og = 1 + Kh * 0.35; iu = 1 / (1 + Kh * q11);
              }
              const p1 = z0 * i1, p2 = (z1 - o1 * p1) * i2, p3 = (z2 - o1 * p2) * i3, p4 = (z3 - o1 * p3) * i4;
              const s4 = p4, s3 = p3 - c3 * s4, s2 = p2 - c2 * s3, s1 = p1 - c1 * s2;
              const u0 = tanhD((Number(a[i]) * drive - Kh * (s4 - z4)) * iu);
              const y1 = s1 + u0 * q8, y2 = s2 + u0 * q9, y3 = s3 + u0 * q10, y4 = s4 + u0 * q11;
              z0 = 2 * y1 - z0; z1 = 2 * y2 - z1; z2 = 2 * y3 - z2; z3 = 2 * y4 - z3;
              const v = (y4 - z4) * Gh, yh = v + z4;
              z4 = yh + v;
              d[i] = y4 * og;
            }
            const zs = [z0, z1, z2, z3, z4];
            for (let q = 0; q < 5; ++q) { const zv = Number(zs[q]); K[bi + q] = Math.abs(zv) < 1e-30 ? 0 : zv; }
            break;
          }
          case 'BUP': {
            if (!im) {
              const x = Float64Array.from(a.subarray(0, m)); // (d may be a: twice as long)
              for (let i = 0; i < m; ++i) { const xi = Number(x[i]); d[2 * i] = hbPath(xi, K, bi, 0); d[2 * i + 1] = hbPath(xi, K, bi + 6, 1); }
              for (let q = 0; q < 12; ++q) if (Math.abs(Number(K[bi + q])) < 1e-30) K[bi + q] = 0;
              break;
            }
            const s = rmem[ci];
            if (!s) break;
            if (im <= 2) { // (spec 74) x4, x8: half-bands in cascade
              let nn = m;
              /** @type {Float64Array} */ let x = Float64Array.from(a.subarray(0, m));
              for (let st = 0; st <= im; ++st, nn *= 2) {
                const o1 = st === im ? d : new Float64Array(2 * nn);
                hbUp(s, 13 * st, x, nn, o1); flush(s, 13 * st, 13);
                if (st < im) x = o1;
              }
              break;
            }
            const four = im === 4; let k = 0; // (spec 74) /2, /4: every other sample (every fourth), on its place since the start
            for (let i = 0; i < m; ++i) {
              const c = tick + i; let v = Number(a[i]);
              if (c & 1) { s[12] = v; continue; }
              v = 0.5 * (hbPath(v, s, 0, 0) + hbPath(Number(s[12]), s, 6, 1));
              if (four) { if ((c >> 1) & 1) { s[25] = v; continue; } v = 0.5 * (hbPath(v, s, 13, 0) + hbPath(Number(s[25]), s, 19, 1)); }
              d[k++] = v;
            }
            flush(s, 0, 26); mlo = k;
            break;
          }
          case 'BDOWN': {
            if (!im) {
              for (let i = 0; i < m; ++i) {
                const e = Number(a[2 * i]), od = Number(a[2 * i + 1]);
                d[i] = 0.5 * (hbPath(e, K, bi, 0) + hbPath(Number(K[bi + 12]), K, bi + 6, 1));
                K[bi + 12] = od;
              }
              for (let q = 0; q < 13; ++q) if (Math.abs(Number(K[bi + q])) < 1e-30) K[bi + q] = 0;
              break;
            }
            const s = rmem[ci];
            if (!s) break;
            if (im <= 2) { // (spec 74) x4, x8: down a half-band at a time, from the top
              let nn = m << (im + 1);
              /** @type {Float64Array} */ let x = Float64Array.from(a.subarray(0, nn));
              for (let st = 0; st <= im; ++st) {
                nn /= 2;
                const o1 = st === im ? d : new Float64Array(nn);
                hbDown(s, 13 * st, x, nn, o1); flush(s, 13 * st, 13);
                if (st < im) x = o1;
              }
              break;
            }
            const four = im === 4, msk = four ? 3 : 1, nl = mlo, x = Float64Array.from(a.subarray(0, nl)); let k = 0; // (/2, /4: each sample made two or four, in turn)
            for (let i = 0; i < m; ++i) {
              const c = tick + i;
              if ((c & msk) === 0) {
                const v = k < nl ? Number(x[k++]) : 0;
                if (!four) { s[39] = hbPath(v, s, 0, 0); s[40] = hbPath(v, s, 6, 1); }
                else { const m0s = hbPath(v, s, 13, 0), m1s = hbPath(v, s, 19, 1); s[39] = hbPath(m0s, s, 0, 0); s[40] = hbPath(m0s, s, 6, 1); s[41] = hbPath(m1s, s, 0, 0); s[42] = hbPath(m1s, s, 6, 1); }
              }
              d[i] = Number(s[39 + (c & msk)]);
            }
            flush(s, 0, 26);
            break;
          }
          case 'TREAD': {
            const t = tables[im & 3]; if (!t) break;
            const T = t.data, fr = t.frames, np = T.length, len = np / fr, mode = (im >> 4) & 3;
            for (let i = 0; i < m; ++i) {
              if (mode === 0) {
                const ai0 = Number(a[i]);
                let ph = ai0 - Math.floor(ai0);
                if (!(ph >= 0 && ph < 1)) ph = 0;
                const xp = ph * len, yf = unit(Number(b[i])) * (fr - 1);
                let p0 = Math.trunc(xp), f0 = Math.trunc(yf);
                if (p0 >= len) p0 = len - 1;
                if (f0 >= fr - 1) f0 = fr > 1 ? fr - 2 : 0;
                const p1 = p0 + 1 === len ? 0 : p0 + 1, f1 = fr > 1 ? f0 + 1 : 0, fx = xp - p0, fy = yf - f0, r0 = f0 * len, r1 = f1 * len;
                const v0 = Number(T[r0 + p0]) + (Number(T[r0 + p1]) - Number(T[r0 + p0])) * fx, v1 = Number(T[r1 + p0]) + (Number(T[r1 + p1]) - Number(T[r1 + p0])) * fx;
                d[i] = v0 + (v1 - v0) * fy;
              } else {
                let xp = Number(a[i]);
                if (mode === 2) { xp -= Math.floor(xp / np) * np; if (!(xp >= 0 && xp < np)) xp = 0; }
                if (!(xp >= 0 && xp <= np - 1)) { d[i] = 0; continue; }
                const p0 = Math.trunc(xp), p1 = p0 + 1 < np ? p0 + 1 : mode === 2 ? 0 : p0;
                d[i] = Number(T[p0]) + (Number(T[p1]) - Number(T[p0])) * (xp - p0);
              }
            }
            break;
          }
          case 'BRECV': for (let i = 0; i < m; ++i) d[i] = 0; break; // (what a model makes is the engine's to say)
          case 'BSEND': if (im >= AUX_PORT) { const q = aux[im & 1]; if (q) for (let i = 0; i < m; ++i) q[i] = Number(q[i]) + Number(a[i]); auxed = true; } break; // (an AUX OUT with no group: into the main output)
          case 'BSIDE': for (let i = 0; i < m; ++i) d[i] = im ? (side ? 1 : 0) : side ? (+(side[i0 + i] ?? 0) || 0) : 0; break;
          case 'BCLOCK': {
            const nb = mx(Number(K[bi]), 1 / 16), go = running || im === 0;
            const p0 = running ? pos16 + inc16 * i0 : Number(K[bi + 3]), st = go ? inc16 : 0, pos = p0 + st * (m - 1);
            for (let i = 0; i < m; ++i) { const c = (p0 + st * i) / (4 * nb); d[i] = im === 2 && (!running || c < 0) ? -1 : c - Math.floor(c); }
            K[bi + 1] = Math.floor(pos / (4 * nb)); K[bi + 2] = Math.floor(pos / 4); K[bi + 3] = go ? pos + inc16 : pos; break;
          }
          case 'VBANK': {
            const n = Number(vn[ip]), st = im >= 64 ? 2 : 1, s0 = vst[ip]; if (!s0) break;
            const lo = cl(Number(K[bi]), 10, sr * 0.45), hi = cl(Number(K[bi + 1]), 10, sr * 0.45), q = cl(Number(K[bi + 2]), 0.1, 40);
            if (s0[0] !== lo || s0[1] !== hi || s0[2] !== q || s0[3] !== sr) {
              s0[0] = lo; s0[1] = hi; s0[2] = q; s0[3] = sr;
              const cd = centres?.[di];
              for (let l = 0; l < n; ++l) {
                const hz = n > 1 ? lo * Math.pow(hi / lo, l / (n - 1)) : lo, w = 2 * Math.PI * hz / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al;
                if (cd && !captured) cd[l]=hz;
                s0[4 + 3 * l] = al / a0; s0[5 + 3 * l] = -2 * Math.cos(w) / a0; s0[6 + 3 * l] = (1 - al) / a0;
              }
            }
            const z0 = 4 + 3 * n;
            for (let l = 0; l < n; ++l) {
              const b0 = Number(s0[4 + 3 * l]), a1 = Number(s0[5 + 3 * l]), a2 = Number(s0[6 + 3 * l]), y = vAt(di, l); let x = a;
              for (let g = 0; g < st; ++g) {
                const zi = z0 + (l * st + g) * 2; let z1 = Number(s0[zi]), z2 = Number(s0[zi + 1]);
                for (let i = 0; i < m; ++i) { const xi = Number(x[i]), yi = b0 * xi + z1; z1 = z2 - a1 * yi; z2 = -b0 * xi - a2 * yi; y[i] = yi; }
                s0[zi] = Number.isFinite(z1) ? z1 : 0; s0[zi + 1] = Number.isFinite(z2) ? z2 : 0; x = y;
              }
            }
            break;
          }
          case 'VENV': {
            const cd = centres?.[di], ca = centres?.[ai];
            if (cd && ca && !captured) cd.set(ca);
            const e = vst[ip]; if (!e) break;
            const up = Number(K[bi]), dn = Number(K[bi + 1]);
            for (let l = 0; l < Number(vn[ip]); ++l) {
              const x = vAt(ai, l), y = vAt(di, l); let v = Number(e[l]);
              for (let i = 0; i < m; ++i) { const ax = Math.abs(Number(x[i])); v += (ax - v) * (ax > v ? up : dn); y[i] = v; }
              e[l] = Number.isFinite(v) && Math.abs(v) > 1e-30 ? v : 0;
            }
            break;
          }
          case 'VMUL': {
            // The first input carries the sound, the second its gain.
            const cd = centres?.[di], ca = centres?.[ai];
            if (cd && ca && !captured) cd.set(ca);
            for (let l = 0; l < Number(vn[ip]); ++l) { const x = vAt(ai, l), w = vAt(bi, l), y = vAt(di, l); for (let i = 0; i < m; ++i) y[i] = Number(x[i]) * Number(w[i]); }
            break;
          }
          case 'VROT': {
            const n = Number(vn[ip]), r = Math.round(Number(K[bi])), sh = n > 0 && Number.isFinite(r) ? ((r % n) + n) % n : 0;
            const cd = centres?.[di], ca = centres?.[ai];
            if (cd && ca && !captured) for (let l=0;l<n;l++) cd[l]=Number(ca[(l+sh)%n]);
            for (let l = 0; l < n; ++l) vAt(di, l).set(vAt(ai, (l + sh) % n).subarray(0, m));
            break;
          }
          case 'VMIX': {
            const n = Number(vn[ip]);
            if (!im) { for (let i = 0; i < m; ++i) d[i] = 0; for (let l = 0; l < n; ++l) { const x = vAt(ai, l); for (let i = 0; i < m; ++i) d[i] = Number(d[i]) + Number(x[i]); } break; }
            const dr = buf(di + 1), g = vst[ip]; if (!g) break;
            const tl = new Float64Array(m), tr = new Float64Array(m), bm = opt?.bandMeter, ca = centres?.[ai];
            for (let l = 0; l < n; ++l) {
              const pv = Number(K[bi + l]), pn = cl(Number.isFinite(pv) ? pv : 0, -1, 1), th = (pn + 1) * Math.PI / 4;
              const gl = Math.cos(th) * Math.SQRT2, gr = Math.sin(th) * Math.SQRT2, gl0 = Number(g[2 * l]), gr0 = Number(g[2 * l + 1]), dl = (gl - gl0) / m, dg = (gr - gr0) / m, x = vAt(ai, l);
              // Listen before the dry signal and high-pass are added.
              if (bm || preview) {
                const lane=preview && ca && captured<preview.length ?
                  (preview.lanes[l]??={hz:Number(ca[l]),left:new Float32Array(preview.length),right:new Float32Array(preview.length)}) : null;
                let pl=bm ? (bm[0][l] || 0) : 0, pr=bm ? (bm[1][l] || 0) : 0;
                for (let i=0;i<m;i++) {
                  const xi=Number(x[i]), va=xi*(gl0+dl*(i+1)), vb=xi*(gr0+dg*(i+1));
                  tl[i]=Number(tl[i])+va; tr[i]=Number(tr[i])+vb;
                  pl=Math.max(pl,Math.abs(va)); pr=Math.max(pr,Math.abs(vb));
                  if (lane && captured+i<lane.left.length) {
                    lane.left[captured+i]=va; lane.right[captured+i]=vb;
                  }
                }
                if (bm) { bm[0][l]=pl; bm[1][l]=pr; }
              } else for (let i = 0; i < m; ++i) { const xi = Number(x[i]); tl[i] = Number(tl[i]) + xi * (gl0 + dl * (i + 1)); tr[i] = Number(tr[i]) + xi * (gr0 + dg * (i + 1)); }
              g[2 * l] = gl; g[2 * l + 1] = gr;
            }
            if (preview) captured+=m;
            for (let i = 0; i < m; ++i) { d[i] = Number(tl[i]); dr[i] = Number(tr[i]); }
            break;
          }
          case 'VLANE': { const x = vAt(ai, im); for (let i = 0; i < m; ++i) d[i] = Number(x[i]); break; }
          default: if (fm && FR && FR.isFrameOp(String(name))) FR.run(fm, ci, String(name), di, ai, bi, im, B, K, m); break; // (49.6)
        }
        if (fl) { if (o[5]) { if (o[1] === 'W') K[kd] = f32(Number(K[kd])); } else if (o[1] === 'B') for (let i = 0, mf = name === 'BUP' ? (!im ? 2 * m : im <= 2 ? m << (im + 1) : mlo) : m; i < mf; ++i) d[i] = f32(Number(d[i])); }
    };
    /** @param {ArrayLike<number>} inL @param {ArrayLike<number>} inR @param {number[]} p @param {number} [bpm] @param {number} [pos16] @param {number} [inc16] */
    const run = (inL, inR, p, bpm = 120, pos16 = 0, inc16 = 0) => {
      const n = inL.length, outL = new Float32Array(n), outR = new Float32Array(n);
      if (!ok) return { L: outL, R: outR };
      renderLength = n;
      const b0 = buf(0), b1 = buf(1), aux0 = aux[0], aux1 = aux[1];
      for (let i0 = 0; i0 < n; i0 += chunk) {
        const m0 = Math.min(chunk, n - i0);
        for (let q = 0; q < NKNOB; ++q) { const pq = p[q]; K[q < 4 ? q : KP5 + q - 4] = f32(f32(Math.min(100, Math.max(0, q >= 4 && pq == null ? 50 : +(pq ?? 0) || 0))) / 100); } // (P5..P16 not given: 50, as a slot's)
        K[4] = srate; K[5] = bpm; K[6] = 1 / srate; K[7] = pos16 + inc16 * i0;
        for (let i = 0; i < m0; ++i) { b0[i] = f32(Number(inL[i0 + i])); b1[i] = f32(Number(inR[i0 + i])); }
        if (fm && FR) FR.chunk(fm); // (49.6: last chunk's spectra no longer new)
        for (let ci = 0; ci < code.length; ++ci) {
          const rg = regions[ci];
          if (rg) { // (version 4) a SAMPLE region, a sample at a time: its registers copied into RB, run, copied out
            const Bm = B, os = Number(osf[ci]), mr = os === 0 ? m0 : os <= 3 ? m0 << os : mlo; // (spec 74: inside an UP, its samples)
            inReg = true;
            for (let i = 0; i < mr; ++i) {
              for (const q of rg.in) { const rq = RB[q], mq = Bm[q]; if (rq && mq) rq[0] = Number(mq[i]); }
              B = RB;
              for (let cj = ci + 1; cj < rg.end; ++cj) step(cj, 1, i0 + i, bpm, pos16, inc16);
              B = Bm;
              for (const q of rg.out) { const rq = RB[q], mq = Bm[q]; if (rq && mq) mq[i] = Number(rq[0]); }
            }
            inReg = false;
            ci = rg.end;
            continue;
          }
          step(ci, m0, i0, bpm, pos16, inc16);
        }
        for (let i = 0; i < m0; ++i) { outL[i0 + i] = Number(b0[i]); outR[i0 + i] = Number(b1[i]); }
        if (auxed && aux0 && aux1) { for (let i = 0; i < m0; ++i) { outL[i0 + i] = Number(outL[i0 + i]) + Number(aux0[i]); outR[i0 + i] = Number(outR[i0 + i]) + Number(aux1[i]); } aux0.fill(0); aux1.fill(0); auxed = false; }
        tick = (tick + m0) & 7;
      }
      if ((since += n) < CHUNK) return { L: outL, R: outR }; // (looked at once a chunk's worth has run: a voice, a sample a call, every 64th)
      since = 0;
      for (let i = KIN; i < NK; ++i) if (!Number.isFinite(Number(K[i]))) K[i] = 0;
      for (const q of Q) if (!Number.isFinite(q.z1[0] + q.z1[1] + q.z2[0] + q.z2[1])) { q.z1 = [0, 0]; q.z2 = [0, 0]; }
      for (const v of vst) for (let i = 0; i < v.length; ++i) if (!Number.isFinite(Number(v[i]))) v[i] = 0; // (49.4: the vectors' memory)
      for (const r of RB) if (!Number.isFinite(Number(r[0]))) r[0] = 0; // (version 4: a region's feedback)
      for (const r of rmem) if (r) for (let i = 0; i < r.length; ++i) if (!Number.isFinite(Number(r[i]))) r[i] = 0; // (spec 74: the rates' half-bands)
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
  // along the frames), KNOBs 2 to 4 the design's three settings, and OUT's L the wave. It is printed into a wave cube
  // set of the song's (16 frames along SHAPE when the patch reads KNOB 1, else one) that a TABLE operator plays: run
  // twice a frame from silence and the second cycle kept (a filter or a delay settled), its average taken out, and the
  // set scaled so its loudest point is full. The engine plays the set; the program is kept to print it again.
  const VOICE_PTS = 256, VOICE_FRAMES = 16;
  /** does a graph read KNOB 1 (SHAPE)? @param {MicroGraph | null | undefined} g */
  const readsShape = g => !!(g && (g.cube || (g.nodes || []).some(n => n.type === 'KNOB' && [0, 16].includes(Math.round(+((n.p || {}).knob || 0))))));
  /** has a program a loop a sample long: a value read before the KLAST that writes it (compile: a rack's cable that closes one) @param {Partial<MicroProg>} prog */
  const looped = prog => { if (!prog.code) throw new TypeError('Missing code'); return prog.code.some((c, i, all) => c[0] === 'KLAST' && all.slice(0, i).some(q => { const od = opDef(q[0]); return !!od && [1, 2, 3].some(j => q[j] === c[1] && od[j] === 'K'); })); };
  /** a machine run a sample a call, as the engine runs a voice @param {ReturnType<S88MicroApi['machine']>} m */
  const one = m => (/** @type {Float32Array} */ l, /** @type {Float32Array} */ r, /** @type {number[]} */ p) => { const L = new Float32Array(l.length), R = new Float32Array(l.length); for (let i = 0; i < l.length; ++i) { const o = m.run(l.subarray(i, i + 1), r.subarray(i, i + 1), p); L[i] = Number(o.L[0]); R[i] = Number(o.R[0]); } return { L, R }; };
  /** a voice run for each of its frames, both cycles and both sides. Its loudness on the left and on the right and its
   * print are all read from the same runs, one after another, so the last voice's are kept (by its code, which is made new
   * by each compile and never written to) */
  /** @type {{ code: (string | number)[][] | undefined, tables: MicroProg['tables'], as: string, runs: { L: Float32Array, R: Float32Array }[] } | null} */
  let ranFor = null;
  const SETTLED = 8; // (cycles before the print of a design with a filter in it: one tuned low rings for a few)
  /** @param {Partial<MicroProg>} prog @param {boolean} shape @param {number[]} [knobs] @param {boolean} [rack] */
  function voiceRuns(prog, shape, knobs, rack) {
    const nf = shape ? VOICE_FRAMES : 1, N = VOICE_PTS, k = knobs || [50, 50, 50], as = [nf, prog.mc, k[0], k[1], k[2], JSON.stringify(prog.lines), JSON.stringify(prog.init), !!rack].join('|');
    if (ranFor && ranFor.code === prog.code && ranFor.tables === prog.tables && ranFor.as === as) return ranFor.runs;
    const pcode = prog.code || [];
    const loop = looped(prog), len = (!rack && pcode.some(c => /^Q/.test(String(c[0] ?? ''))) ? SETTLED : 2) * N, ph = new Float32Array(len); for (let i = 0; i < len; ++i) ph[i] = (i % N) / N;
    const runs = Array.from({ length: nf }, (_, f) => { const m = machine(prog, N, rack ? { floor: 10 } : undefined), r = (loop ? one(m) : m.run)(ph, ph, [nf > 1 ? f / (nf - 1) * 100 : 0, k[0] ?? 50, k[1] ?? 50, k[2] ?? 50]); return { L: r.L.slice(-2 * N), R: r.R.slice(-2 * N) }; });
    ranFor = { code: prog.code, tables: prog.tables, as, runs }; return runs;
  }
  /** a voice design's frames: an array of Float32Array(256), each -1..1
   * @param {Partial<MicroProg>} prog @param {boolean} shape @param {number[]} [knobs] @param {boolean} [raw] @param {string} [side] @param {boolean} [rack] */
  function voiceFrames(prog, shape, knobs, raw, side, rack) {
    const N = VOICE_PTS, runs = voiceRuns(prog, shape, knobs, rack), nf = runs.length;
    /** @type {Float32Array[]} */ const out = [];
    for (let f = 0; f < nf; ++f) {
      const r = runs[f]; if (!r) continue;
      const w = r[side === 'R' ? 'R' : 'L'].slice(N);
      if (prog.wide && !side) for (let i = 0; i < N; ++i) w[i] = (Number(w[i]) + Number(r.R[N + i])) / 2; // (the print is one side: the middle)
      let mean = 0; for (let i = 0; i < N; ++i) { const wi = Number(w[i]); mean += Number.isFinite(wi) ? wi : 0; } mean /= N;
      for (let i = 0; i < N; ++i) { const wi = Number(w[i]); w[i] = Number.isFinite(wi) ? wi - mean : 0; }
      out.push(w);
    }
    if (raw) return out;
    const peak = peakOf(out);
    if (peak > 1e-9) for (const w of out) for (let i = 0; i < N; ++i) w[i] = Number(w[i]) / peak;
    return out;
  }
  /** @param {Float32Array[]} fs */
  const peakOf = fs => { let peak = 0; for (const w of fs) for (let i = 0; i < w.length; ++i) peak = Math.max(peak, Math.abs(Number(w[i]))); return peak; };
  /** (52, LIVE) the gain the print scales a design by (its loudest point full), for the engine to play it LIVE as loud
   * @param {Partial<MicroProg>} prog @param {boolean} shape @param {number[]} [knobs] @param {boolean} [rack] */
  // (RACK: a rack of modules is levelled by its first two cycles with no filter under the tenth harmonic, which every rack's LEVEL was set against)
  const voiceGain = (prog, shape, knobs, rack) => { const p = Math.max(...(prog.wide ? ['L', 'R'] : ['L']).map(s => peakOf(voiceFrames(prog, shape, knobs, true, s, rack)))); return p > 1e-9 ? 1 / p : 1; };
  // ---- THE BLOCKS (roadmap 4): a sound to hear each block by. A test sound (four plucked saw notes, a click on each)
  // through a small patch round the block, rendered here by the interpreter (machine): no engine, no track touched.
  // [id, type, params] and [from, out, to, in]; the block is 'b'. NATIVE has none (its C++ is the engine's)
  const DEMO_SECS = 2;
  /** @typedef {[string, string, Record<string, number>?]} DemoNodeSpec
   * @typedef {[string, string | number, string, string | number]} DemoWireSpec */
  /** @param {DemoNodeSpec[]} nodes @param {DemoWireSpec[]} wires @returns {MicroGraph} */
  const DG = (nodes, wires) => {
    /** @type {DemoNodeSpec[]} */ const head = [['in', 'IN'], ['out', 'OUT']];
    return { knobs: ['K1', 'K2', 'K3', 'K4'], defaults: [50, 50, 50, 50],
      nodes: head.concat(nodes).map(([id, type, p], i) => ({ id, type, x: 30 + 120 * i, y: 150, p: Object.assign({}, p || {}) })),
      wires: wires.map(([from, out, to, inp]) => ({ from, out, to, in: inp })) };
  };
  /** the block's own patch: through it, or (a control) steering a filter the test sound goes through @param {string} type */
  function demo(type) {
    const d = NODES[type]; if (!d || type === 'NATIVE' || type === 'BLOCK') return null;
    const thru = (/** @type {Record<string, number>} */ p) => DG([['b', type, p]], [['in', 'L', 'b', 0], ['b', 0, 'out', 'L'], ['b', 0, 'out', 'R']]);
    const steer = (/** @type {DemoNodeSpec[]} */ ctl, /** @type {DemoWireSpec[]} */ w) => DG(ctl.concat([['f', 'LOWPASS', { q: 4 }]]),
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
        /** @type {DemoWireSpec[]} */ const tail = [['b', 0, 'v', 'pitch'], ['v', 'saw', 'g', 'in'], ['g', 0, 'out', 'L'], ['g', 0, 'out', 'R']];
        /** @type {DemoNodeSpec[]} */ const src = [['n', 'NOISE'], ['c', 'FUNC', { mode: 1, rise: 0.125, fall: 0.125 }], ['v', 'VCO', { hz: 220 }], ['g', 'GAIN', { amt: 0.3 }]];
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
        /** @type {Record<string, Record<string, number>>} */
        const specP = { FREEZE: { hold: 0 }, BLUR: { amt: 0.97 }, SHIFT: { bins: 12 }, KEEP: { n: 8 }, ROBOT: {}, BINS: { lo: 300, hi: 1500, stop: 0 }, CURVE: {} };
        const p = specP[type] || {};
        /** @type {DemoWireSpec[]} */ const w = [['in', 'L', 'a', 'in'], ['a', 0, 'b', 'spec'], ['b', 0, 'z', 'spec'], ['z', 0, 'out', 'L'], ['z', 0, 'out', 'R']];
        if (type === 'CURVE') w.push(['in', 'L', 'b', 'curve']);
        return DG([['a', 'FFT'], ['b', type, p], ['z', 'IFFT']], w);
      }
      case 'MORPH': case 'VOCODE': return DG([['n', 'NOISE'], ['a', 'FFT'], ['c', 'FFT'], ['b', type], ['z', 'IFFT'], ['g', 'GAIN', { amt: 0.5 }]],
        [['in', 'L', 'a', 'in'], ['n', 0, 'c', 'in'], [type === 'MORPH' ? 'a' : 'c', 0, 'b', 0], [type === 'MORPH' ? 'c' : 'a', 0, 'b', 1], ['b', 0, 'z', 'spec'], ['z', 0, 'g', 'in'], ['g', 0, 'out', 'L'], ['g', 0, 'out', 'R']]);
      case 'CONV': return thru({ ir: 0, ms: 50 });
      default: return d.ins[0]?.[1] === 'a' && d.outs.length ? thru({}) : null;
    }
  }
  /** the test sound: four plucked saw notes, A2 E3 C3 A3, half a second each, a click on each @param {number} sr */
  function testSound(sr) {
    const n = Math.round(DEMO_SECS * sr), x = new Float32Array(n), notes = [110, 164.81, 130.81, 220]; let seed = 7, ph = 0;
    for (let i = 0; i < n; ++i) { const k = Math.min(3, Math.floor(i / (sr / 2))), t = i / sr - k / 2; ph = (ph + Number(notes[k]) / sr) % 1;
      seed = (seed * 1103515245 + 12345) >>> 0; const click = t < 0.004 ? ((seed >>> 8) / 8388608 - 1) * 0.5 : 0;
      x[i] = (0.5 * (2 * ph - 1) + click) * Math.exp(-t * 4); }
    return x;
  }
  /** the block's sound: { L, R } for DEMO_SECS at sr, or null (none for it, or it does not compile) @param {string} type @param {number} sr */
  function demoSound(type, sr) {
    const g = demo(type); if (!g) return null;
    const c = compile(g, 'HEAR ' + type); if (!c.ok || !c.prog) return null;
    const x = testSound(sr), r = machine(c.prog, sr).run(x, x, [50, 50, 50, 50], 120, 0, 0);
    let peak = 0; for (const ch of [r.L, r.R]) for (let i = 0; i < ch.length; ++i) { const v = Number(ch[i]); if (!Number.isFinite(v)) ch[i] = 0; else peak = Math.max(peak, Math.abs(v)); }
    if (peak > 0.9) for (const ch of [r.L, r.R]) for (let i = 0; i < ch.length; ++i) ch[i] = Number(ch[i]) * (0.9 / peak);
    return { L: Float32Array.from(r.L), R: Float32Array.from(r.R) };
  }
  // Filled by micro-voices.js from the editable designs in ui/spl/voices.
  /** @type {Record<string, { about: string; graph: MicroGraph }>} */
  const VOICES = {};

  window.S88Micro = { testSound, AUX_OUTS, auxPairs, auxWide, patch, halfBand:Object.freeze(HB), knobRange, butterOf, ellipticOf, RATES, ratePrice, VERSION, CHUNK, NBUF, NK, NK1, NK3, nkOf, KIN, KP5, NKNOB, isInput, kName, linePrice, blockAccess, MAXLIVE, REGION_STEP, LINE_FREE, NBQ, NLINE, LINE_SECS, NTAB, TAB_POINTS, MAXCODE, CAPACITY, NNAT, NVEC, NLANE, OPS, NATIVES, INPUTS, NODES, nativeCost, verify, lateOf, lateSamples, LATE_MS, instructionRows, listing, compile, machine, atRate, formula, FORMULA_FNS, VOICES, VOICE_PTS, flatten, demo, demoSound, DEMO_SECS, VOICE_FRAMES, voiceFrames, voiceGain, readsShape, readsSide };
})();
