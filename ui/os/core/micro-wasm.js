// S88MicroWasm: zero-dependency binary WebAssembly emitter for verified straight-line DSP-88 programs.
// Compiles scalar K ops, block ALU/math/shaper/logic ops, biquads (QLP/QHP/QAP/QBP/QVAR/BQ/BQGATE),
// BSVF, delay lines (DTAP/DCUBIC/DWRITE/DLOOP/KLEN), BPHASE/BGLIDE/BLAG/BNOISE/BENV/BSH/BSLIDE/BCLOCK,
// and SAMPLE ... END regions (with optional v128 SIMD128 f64x2/f32x4 loops) into valid .wasm bytes
// instantiated via WebAssembly.Module + WebAssembly.Instance (zero eval, zero Function, zero JIT).
'use strict';
(function () {
  const MC = window.S88Micro;
  /** @type {Record<string, number>} */
  const IDX = Object.fromEntries((MC ? MC.OPS : []).map((o, i) => [o[0], i]));
  /** @typedef {[string, number, number, number, number, number]} NormIns */
  /** @typedef {{ KNOB_OFF: number, INL_OFF: number, INR_OFF: number, OUTL_OFF: number, OUTR_OFF: number, IO_CAP: number, simd: boolean }} WasmLayout */
  /** @type {WeakMap<Uint8Array, WasmLayout>} */
  const layouts = new WeakMap();
  const CHUNK = MC ? MC.CHUNK : 64;
  const NBUF = MC ? MC.NBUF : 16;
  const NK = MC ? MC.NK : 256;
  const KIN = MC ? MC.KIN : 8;
  const KP5 = MC ? MC.KP5 : 128;
  const NKNOB = MC ? MC.NKNOB : 16;
  const NBQ = MC ? MC.NBQ : 16;
  const IO_CAP = 4096;
  const RPI = 3.141592653589793;

  const SUPPORTED_OPS = new Set([
    'NOP',
    'KSET', 'KMOV', 'KADD', 'KSUB', 'KMUL', 'KDIV', 'KMIN', 'KMAX', 'KADDI', 'KMULI',
    'KPOW', 'KSIN', 'KFLOOR', 'KIFNEG', 'KLEN', 'KLAST', 'KCMP', 'KSEL', 'KFN', 'KNOTE',
    'QLP', 'QHP', 'QAP', 'QBP', 'QVAR',
    'BSET', 'BK', 'BMOV', 'BADD', 'BSUB', 'BMUL', 'BADDK', 'BMULK', 'BADDI', 'BMULI',
    'BMIN', 'BMAX', 'BCLIP', 'BABS', 'BTANH', 'BSAT', 'BSIN', 'BDIV', 'BFLOOR', 'BROUND',
    'BSEL', 'BAND', 'BOR', 'BGT', 'BCMP', 'BFN',
    'BPHASE', 'BGLIDE', 'BLAG', 'BNOISE', 'BENV', 'BSLIDE', 'BSH',
    'BQ', 'BQGATE', 'BSVF',
    'DTAP', 'DCUBIC', 'DWRITE', 'DLOOP',
    'BSIDE', 'BCLOCK', 'BRECV', 'BSEND',
    'SAMPLE', 'END',
  ]);

  /** @param {readonly (string | number)[]} c @returns {string} */
  const opNameOf = c => {
    const c0 = c[0];
    if (typeof c0 === 'string') return c0;
    const op = typeof c0 === 'number' && MC ? MC.OPS[c0] : undefined;
    return op && typeof op[0] === 'string' ? op[0] : '';
  };

  /** @param {Partial<MicroProg>} prog @returns {{ prog: Partial<MicroProg>, code: NormIns[] } | null} */
  function normProg(prog) {
    if (!prog || !MC) return null;
    const v = MC.verify(prog);
    if (!v.ok) return null;
    /** @type {NormIns[]} */
    const code = (prog.code || []).map(c => {
      const nm = opNameOf(c);
      return [nm, Number(c[1]) || 0, Number(c[2]) || 0, Number(c[3]) || 0, c[4] == null ? 0 : +c[4], c[5] ? 1 : 0];
    });
    return { prog, code };
  }

  /** @param {Partial<MicroProg>} prog @returns {boolean} */
  function canCompile(prog) {
    const np = normProg(prog);
    if (!np) return false;
    if ((prog.natives || []).length || (prog.tables || []).length || (prog.frames || []).length || (prog.irs || []).length) return false;
    for (const c of np.code) {
      if (!SUPPORTED_OPS.has(c[0])) return false;
      if (c[0] === 'BSEND' && c[4] >= 8) return false;
    }
    return true;
  }

  // ---- Low-level WebAssembly binary encoder ----
  const T_I32 = 0x7f, T_F32 = 0x7d, T_F64 = 0x7c, T_V128 = 0x7b, T_VOID = 0x40;
  const OP = {
    BLOCK: 0x02, LOOP: 0x03, IF: 0x04, ELSE: 0x05, END: 0x0b, BR: 0x0c, BR_IF: 0x0d, CALL: 0x10,
    DROP: 0x1a, SELECT: 0x1b,
    LOCAL_GET: 0x20, LOCAL_SET: 0x21, LOCAL_TEE: 0x22,
    GLOBAL_GET: 0x23, GLOBAL_SET: 0x24,
    I32_LOAD: 0x28, F32_LOAD: 0x2a, F64_LOAD: 0x2b,
    I32_STORE: 0x36, F32_STORE: 0x38, F64_STORE: 0x39,
    I32_CONST: 0x41, F32_CONST: 0x43, F64_CONST: 0x44,
    I32_EQZ: 0x45, I32_EQ: 0x46, I32_NE: 0x47, I32_LT_S: 0x48, I32_LT_U: 0x49, I32_GT_S: 0x4a, I32_LE_S: 0x4c, I32_GE_S: 0x4e, I32_GE_U: 0x4f,
    F32_EQ: 0x5b, F32_LT: 0x5d, F32_GT: 0x5e,
    F64_EQ: 0x61, F64_NE: 0x62, F64_LT: 0x63, F64_GT: 0x64, F64_LE: 0x65, F64_GE: 0x66,
    I32_ADD: 0x6a, I32_SUB: 0x6b, I32_MUL: 0x6c, I32_SHL: 0x74, I32_SHR_U: 0x76, I32_AND: 0x71, I32_OR: 0x72,
    F32_ADD: 0x92, F32_SUB: 0x93, F32_MUL: 0x94, F32_DIV: 0x95,
    F64_ABS: 0x99, F64_NEG: 0x9a, F64_CEIL: 0x9b, F64_FLOOR: 0x9c, F64_TRUNC: 0x9d, F64_SQRT: 0x9f,
    F64_ADD: 0xa0, F64_SUB: 0xa1, F64_MUL: 0xa2, F64_DIV: 0xa3, F64_COPYSIGN: 0xa6,
    I32_TRUNC_F64_S: 0xaa, I32_TRUNC_F64_U: 0xab,
    F64_CONVERT_I32_S: 0xb7, F64_CONVERT_I32_U: 0xb8,
    F32_DEMOTE_F64: 0xb6, F64_PROMOTE_F32: 0xbb,
    MISC: 0xfc, SIMD: 0xfd,
  };
  const SIMD = {
    LOAD: 0x00, STORE: 0x0b, CONST: 0x0c,
    F32X4_SPLAT: 0x13, F64X2_SPLAT: 0x14,
    F32X4_LT: 0x43, F32X4_GT: 0x44,
    F64X2_LT: 0x49, F64X2_GT: 0x4a,
    BITSELECT: 0x52,
    F32X4_DEMOTE_F64X2_ZERO: 0x5e, F64X2_PROMOTE_LOW_F32X4: 0x5f,
    F32X4_ADD: 228, F32X4_SUB: 229, F32X4_MUL: 230, F32X4_DIV: 231,
    F64X2_ABS: 236,
    F64X2_ADD: 240, F64X2_SUB: 241, F64X2_MUL: 242, F64X2_DIV: 243,
  };

  const _f64Buf = new ArrayBuffer(8), _f64View = new DataView(_f64Buf), _u8View = new Uint8Array(_f64Buf);
  const _f32Buf = new ArrayBuffer(4), _f32View = new DataView(_f32Buf), _f32Bytes = new Uint8Array(_f32Buf);

  /** @param {number[]} out @param {number} v */
  function uleb(out, v) {
    let x = v >>> 0;
    do { let b = x & 0x7f; x >>>= 7; if (x) b |= 0x80; out.push(b); } while (x);
  }
  /** @param {number[]} out @param {number} v */
  function sleb(out, v) {
    let x = v | 0;
    for (;;) {
      const b = x & 0x7f;
      x >>= 7;
      if ((x === 0 && (b & 0x40) === 0) || (x === -1 && (b & 0x40) !== 0)) { out.push(b); break; }
      out.push(b | 0x80);
    }
  }
  /** @param {string} s @returns {number[]} */
  function strBytes(s) {
    /** @type {number[]} */
    const out = [];
    for (let i = 0; i < s.length; ++i) out.push(s.charCodeAt(i) & 0x7f);
    return out;
  }
  /** @param {number[]} out @param {string} s */
  function emitStr(out, s) {
    const b = strBytes(s);
    uleb(out, b.length);
    for (const byte of b) out.push(byte);
  }
  /** @param {number} id @param {number[]} body @returns {number[]} */
  function section(id, body) {
    const s = [id];
    uleb(s, body.length);
    for (const byte of body) s.push(byte);
    return s;
  }

  class CodeBuf {
    /** @param {boolean} simd */
    constructor(simd) {
      /** @type {number[]} */
      this.b = [];
      this.simd = !!simd;
    }
    /** @param {number} x */ u8(x) { this.b.push(x & 0xff); }
    /** @param {number} x */ u(x) { uleb(this.b, x); }
    /** @param {number} x */ s(x) { sleb(this.b, x); }
    /** @param {number} x */ i32c(x) { this.u8(OP.I32_CONST); this.s(x); }
    /** @param {number} x */
    f32c(x) {
      this.u8(OP.F32_CONST);
      _f32View.setFloat32(0, x, true);
      for (let i = 0; i < 4; ++i) this.b.push(_f32Bytes[i] ?? 0);
    }
    /** @param {number} x */
    f64c(x) {
      this.u8(OP.F64_CONST);
      _f64View.setFloat64(0, x, true);
      for (let i = 0; i < 8; ++i) this.b.push(_u8View[i] ?? 0);
    }
    /** @param {number} i */ lget(i) { this.u8(OP.LOCAL_GET); this.u(i); }
    /** @param {number} i */ lset(i) { this.u8(OP.LOCAL_SET); this.u(i); }
    /** @param {number} i */ ltee(i) { this.u8(OP.LOCAL_TEE); this.u(i); }
    /** @param {number} i */ gget(i) { this.u8(OP.GLOBAL_GET); this.u(i); }
    /** @param {number} i */ gset(i) { this.u8(OP.GLOBAL_SET); this.u(i); }
    loadI32(off = 0) { this.u8(OP.I32_LOAD); this.u(2); this.u(off); }
    storeI32(off = 0) { this.u8(OP.I32_STORE); this.u(2); this.u(off); }
    loadF32(off = 0) { this.u8(OP.F32_LOAD); this.u(2); this.u(off); }
    storeF32(off = 0) { this.u8(OP.F32_STORE); this.u(2); this.u(off); }
    loadF64(off = 0) { this.u8(OP.F64_LOAD); this.u(3); this.u(off); }
    storeF64(off = 0) { this.u8(OP.F64_STORE); this.u(3); this.u(off); }
    /** @param {number} code */ simdOp(code) { this.u8(OP.SIMD); this.u(code); }
    vload(off = 0) { this.simdOp(SIMD.LOAD); this.u(3); this.u(off); }
    vstore(off = 0) { this.simdOp(SIMD.STORE); this.u(3); this.u(off); }
    memFill() { this.u8(OP.MISC); this.u(11); this.u8(0); }
    memCopy() { this.u8(OP.MISC); this.u(10); this.u8(0); this.u8(0); }
    /** @param {number} fnIdx */ call(fnIdx) { this.u8(OP.CALL); this.u(fnIdx); }
    block(bt = T_VOID) { this.u8(OP.BLOCK); this.u8(bt); }
    loop(bt = T_VOID) { this.u8(OP.LOOP); this.u8(bt); }
    if_(bt = T_VOID) { this.u8(OP.IF); this.u8(bt); }
    else_() { this.u8(OP.ELSE); }
    end() { this.u8(OP.END); }
    /** @param {number} d */ br(d) { this.u8(OP.BR); this.u(d); }
    /** @param {number} d */ brIf(d) { this.u8(OP.BR_IF); this.u(d); }
    drop() { this.u8(OP.DROP); }
    select() { this.u8(OP.SELECT); }
    /** @param {() => void} aFn @param {() => void} bFn @param {number} tmpA @param {number} tmpB */
    emitF64Min(aFn, bFn, tmpA, tmpB) {
      aFn(); this.lset(tmpA); bFn(); this.lset(tmpB);
      this.lget(tmpB); this.lget(tmpA);
      this.lget(tmpB); this.lget(tmpA); this.u8(OP.F64_LT);
      this.select();
    }
    /** @param {() => void} aFn @param {() => void} bFn @param {number} tmpA @param {number} tmpB */
    emitF64Max(aFn, bFn, tmpA, tmpB) {
      aFn(); this.lset(tmpA); bFn(); this.lset(tmpB);
      this.lget(tmpB); this.lget(tmpA);
      this.lget(tmpA); this.lget(tmpB); this.u8(OP.F64_LT);
      this.select();
    }
    /** @param {() => void} vFn @param {() => void} loFn @param {() => void} hiFn @param {number} tmpV @param {number} tmpLo @param {number} tmpHi */
    emitF64Clamp(vFn, loFn, hiFn, tmpV, tmpLo, tmpHi) {
      vFn(); this.lset(tmpV); loFn(); this.lset(tmpLo); hiFn(); this.lset(tmpHi);
      this.lget(tmpLo);
      this.lget(tmpHi); this.lget(tmpV);
      this.lget(tmpHi); this.lget(tmpV); this.u8(OP.F64_LT);
      this.select();
      this.lget(tmpV); this.lget(tmpLo); this.u8(OP.F64_LT);
      this.select();
    }
  }

  /** @returns {WebAssembly.Imports} */
  function makeImports() {
    return {
      env: {
        pow: (/** @type {number} */ a, /** @type {number} */ b) => Math.pow(a, b),
        log2: (/** @type {number} */ x) => Math.log2(Math.max(x, 1e-30)),
        exp2: (/** @type {number} */ x) => Math.pow(2, Math.min(1000, Math.max(-1000, x))),
        log10: (/** @type {number} */ x) => Math.log10(Math.max(x, 1e-30)),
        pow10: (/** @type {number} */ x) => Math.pow(10, Math.min(300, Math.max(-300, x))),
        sin2pi: (/** @type {number} */ x) => Math.sin(2 * RPI * x),
        cos2pi: (/** @type {number} */ x) => Math.cos(2 * RPI * x),
        tanpi: (/** @type {number} */ x) => Math.tan(RPI * x),
        sin: (/** @type {number} */ x) => Math.sin(x),
        cos: (/** @type {number} */ x) => Math.cos(x),
      },
    };
  }

  /** @param {Partial<MicroProg>} prog @param {{ srate?: number, simd?: boolean }} [opts] @returns {Uint8Array} */
  function emit(prog, opts) {
    const np = normProg(prog);
    if (!np || !MC) throw new Error('S88MicroWasm: program failed verify');
    const mc = MC;
    const code = np.code;
    for (const c of code) {
      if (!SUPPORTED_OPS.has(c[0])) throw new Error('S88MicroWasm: unsupported opcode ' + c[0]);
      if (c[0] === 'BSEND' && c[4] >= 8) throw new Error('S88MicroWasm: unsupported BSEND aux port ' + c[4]);
    }
    const useSimd = !!(opts && opts.simd);
    const srate = opts && opts.srate ? +opts.srate : 48000;
    const linesSec = prog.lines || [];
    const nLines = linesSec.length;

    // Linear memory layout (all offsets 16-byte aligned for SIMD128)
    const B_OFF = 0;                                   // 16 * 64 * 8 = 8192
    const S_OFF = B_OFF + NBUF * CHUNK * 8;            // 8192, size 128
    const K_OFF = S_OFF + NBUF * 8;                    // 8320, size 2048
    const Q_OFF = K_OFF + NK * 8;                      // 10368, size 16 * 72 = 1152
    const CACHE_STRIDE = 7 * 8;                        // 56 bytes per BSVF
    const cacheAt = new Int32Array(code.length).fill(-1);
    let nCache = 0;
    for (let i = 0; i < code.length; ++i) {
      if (code[i]?.[0] === 'BSVF') { cacheAt[i] = nCache * CACHE_STRIDE; ++nCache; }
    }
    const CACHE_OFF = Q_OFF + NBQ * 72;                // 11520
    const CACHE_BYTES = nCache * CACHE_STRIDE;
    const STATE_ZERO_END = CACHE_OFF + CACHE_BYTES;
    const align16 = (/** @type {number} */ x) => (x + 15) & ~15;
    const K_INIT_OFF = align16(STATE_ZERO_END);
    const KNOB_OFF = K_INIT_OFF + NK * 8;
    const INL_OFF = KNOB_OFF + NKNOB * 4;
    const INR_OFF = INL_OFF + IO_CAP * 4;
    const OUTL_OFF = INR_OFF + IO_CAP * 4;
    const OUTR_OFF = OUTL_OFF + IO_CAP * 4;
    const LMETA_OFF = OUTR_OFF + IO_CAP * 4;           // 12 bytes per line: w, len, byteOff
    let lineDataCur = align16(LMETA_OFF + nLines * 12);
    /** @type {{ len: number, byteOff: number }[]} */
    const lineInfo = [];
    for (let i = 0; i < nLines; ++i) {
      const len = Math.max(Math.floor((linesSec[i] ?? 0) * srate), CHUNK) + 4;
      const byteOff = lineDataCur;
      lineInfo.push({ len, byteOff });
      lineDataCur = align16(lineDataCur + len * 4);
    }
    const TOTAL_BYTES = lineDataCur;
    const PAGES = Math.max(1, Math.ceil(TOTAL_BYTES / 65536));

    // Imported function indices (0..9)
    const FN_POW = 0, FN_LOG2 = 1, FN_EXP2 = 2, FN_LOG10 = 3, FN_POW10 = 4,
      FN_SIN2PI = 5, FN_COS2PI = 6, FN_TANPI = 7, FN_SIN = 8, FN_COS = 9;
    // Defined function indices
    const FN_RUN = 10, FN_RESET = 11, FN_DESIGN = 12, FN_LINE_WRITE = 13,
      FN_TAP = 14, FN_CUBIC = 15, FN_TANH_F32 = 16, FN_SAT3_F32 = 17,
      FN_SIN2PI_BHASKARA = 18, FN_ROUND_AWAY = 19, FN_BFN_CALL = 20, FN_TANP = 21;

    // Globals:
    // 0: srate (f64, mut), 1: tick (i32, mut), 2: since (i32, mut),
    // 3: gate (f64, mut), 4: vel (f64, mut), 5: note (f64, mut), 6: running (i32, mut)
    const G_SRATE = 0, G_TICK = 1, G_SINCE = 2, G_GATE = 3, G_VEL = 4, G_NOTE = 5, G_RUN = 6;

    // Scan program properties
    let hasRegion = false;
    const qused = new Uint8Array(NBQ);
    const kWritten = new Uint8Array(NK);
    /** @type {({ end: number, in: number[], out: number[] } | undefined)[]} */
    const regions = [];
    for (let i = 0; i < code.length; ++i) {
      const c = code[i];
      if (!c) continue;
      const nm = c[0], opIdx = IDX[nm], o = opIdx !== undefined ? mc.OPS[opIdx] : undefined;
      if (!o) continue;
      if (o[1] === 'W') kWritten[c[1]] = 1;
      if (nm === 'BPHASE' || nm === 'BGLIDE' || nm === 'BNOISE' || nm === 'BSLIDE') kWritten[c[2]] = 1;
      if (nm === 'BLAG' || nm === 'BENV') kWritten[c[3]] = 1;
      if (nm === 'BSVF') { kWritten[c[3]] = 1; kWritten[c[3] + 1] = 1; }
      if (nm === 'BCLOCK') { kWritten[c[3] + 1] = 1; kWritten[c[3] + 2] = 1; kWritten[c[3] + 3] = 1; }
      if (nm === 'DLOOP') kWritten[c[3]] = 1;
      if (o[1] === 'Q') qused[c[1]] = 1;
      if (o[3] === 'Q') qused[c[3]] = 1;
      if (nm === 'SAMPLE') {
        hasRegion = true;
        let e = i + 1;
        /** @type {Set<number>} */
        const rd = new Set();
        /** @type {Set<number>} */
        const wr = new Set();
        for (; e < code.length; ++e) {
          const ce = code[e];
          if (!ce || ce[0] === 'END') break;
          const x = mc.blockAccess([IDX[ce[0]] ?? 0, ce[1], ce[2], ce[3], ce[4], ce[5]]);
          for (const r of x.rd) rd.add(r);
          for (const r of x.wr) wr.add(r);
        }
        regions[i] = {
          end: e,
          in: [...rd].filter(r => !wr.has(r)).sort((a, b) => a - b),
          out: [...wr].sort((a, b) => a - b),
        };
      }
    }

    // ---- Types ----
    /** @type {[number[], number[]][]} */
    const types = [
      [[T_F64, T_F64], [T_F64]],                     // 0: (f64,f64)->f64
      [[T_F64], [T_F64]],                            // 1: (f64)->f64
      [[T_I32, T_F64, T_F64, T_F64], []],            // 2: run(n, bpm, pos16, inc16)
      [[], []],                                      // 3: reset()
      [[T_I32, T_I32, T_F64, T_F64, T_F64], []],     // 4: design(q, kind, hz, Q, sr)
      [[T_I32, T_F64], []],                          // 5: lineWrite(line, v)
      [[T_I32, T_F64, T_I32], [T_F64]],              // 6: tap/cubic(line, d, off)->f64
      [[T_F32], [T_F32]],                            // 7: (f32)->f32
      [[T_I32, T_F64], [T_F64]],                     // 8: bfn(k, x)->f64
    ];
    /** @type {number[]} */
    const typeBody = [];
    uleb(typeBody, types.length);
    for (const [ps, rs] of types) {
      typeBody.push(0x60);
      uleb(typeBody, ps.length); for (const t of ps) typeBody.push(t);
      uleb(typeBody, rs.length); for (const t of rs) typeBody.push(t);
    }

    // ---- Imports ----
    const impNames = ['pow', 'log2', 'exp2', 'log10', 'pow10', 'sin2pi', 'cos2pi', 'tanpi', 'sin', 'cos'];
    /** @type {number[]} */
    const impBody = [];
    uleb(impBody, impNames.length);
    for (let i = 0; i < impNames.length; ++i) {
      emitStr(impBody, 'env');
      emitStr(impBody, impNames[i] ?? '');
      impBody.push(0x00); // func
      uleb(impBody, i === 0 ? 0 : 1);
    }

    // ---- Function types ----
    const fnTypeIds = [2, 3, 4, 5, 6, 6, 7, 7, 1, 1, 8, 1];
    /** @type {number[]} */
    const fnBody = [];
    uleb(fnBody, fnTypeIds.length);
    for (const tid of fnTypeIds) uleb(fnBody, tid);

    // ---- Memory ----
    const memBody = [1, 0x00];
    uleb(memBody, PAGES);

    // ---- Globals ----
    /** @type {number[]} */
    const globBody = [];
    uleb(globBody, 7);
    /** @param {number} type @param {number} mut @param {(c: CodeBuf) => void} initFn */
    const addGlob = (type, mut, initFn) => {
      globBody.push(type, mut);
      const cb = new CodeBuf(false); initFn(cb); cb.end();
      for (const x of cb.b) globBody.push(x);
    };
    addGlob(T_F64, 1, c => c.f64c(srate));
    addGlob(T_I32, 1, c => c.i32c(0));
    addGlob(T_I32, 1, c => c.i32c(0));
    addGlob(T_F64, 1, c => c.f64c(1));
    addGlob(T_F64, 1, c => c.f64c(1));
    addGlob(T_F64, 1, c => c.f64c(-1));
    addGlob(T_I32, 1, c => c.i32c(1));

    // ---- Exports ----
    /** @type {number[]} */
    const expBody = [];
    /** @type {[string, number, number][]} */
    const exps = [['memory', 2, 0], ['run', 0, FN_RUN], ['reset', 0, FN_RESET]];
    uleb(expBody, exps.length);
    for (const [nm, kind, idx] of exps) { emitStr(expBody, nm); expBody.push(kind); uleb(expBody, idx); }

    // ---- Data segment: K_INIT + line metadata ----
    const kInitBytes = new Uint8Array(NK * 8);
    const kInitView = new DataView(kInitBytes.buffer);
    const pInit = prog.init || [];
    for (let i = 0; i < Math.min(NK, pInit.length); ++i) kInitView.setFloat64(i * 8, +(pInit[i] ?? 0) || 0, true);
    const metaBytes = new Uint8Array(nLines * 12);
    const metaView = new DataView(metaBytes.buffer);
    for (let i = 0; i < nLines; ++i) {
      const li = lineInfo[i];
      if (!li) continue;
      metaView.setInt32(i * 12, 0, true);
      metaView.setInt32(i * 12 + 4, li.len, true);
      metaView.setInt32(i * 12 + 8, li.byteOff, true);
    }
    const segs = [{ off: K_INIT_OFF, data: kInitBytes }];
    if (nLines > 0) segs.push({ off: LMETA_OFF, data: metaBytes });
    /** @type {number[]} */
    const dataBody = [];
    uleb(dataBody, segs.length);
    for (const sg of segs) {
      dataBody.push(0x00); // active, mem 0
      const cb = new CodeBuf(false); cb.i32c(sg.off); cb.end();
      for (const x of cb.b) dataBody.push(x);
      uleb(dataBody, sg.data.length);
      for (const byte of sg.data) dataBody.push(byte);
    }

    // ---- Helper function bodies ----
    /** @param {[number, number][]} localGroups @param {(c: CodeBuf) => void} emitBody @returns {number[]} */
    const encodeFunc = (localGroups, emitBody) => {
      const cb = new CodeBuf(useSimd);
      emitBody(cb);
      cb.end();
      /** @type {number[]} */
      const out = [];
      uleb(out, localGroups.length);
      for (const [cnt, ty] of localGroups) { uleb(out, cnt); out.push(ty); }
      for (const byte of cb.b) out.push(byte);
      /** @type {number[]} */
      const wrapped = [];
      uleb(wrapped, out.length);
      for (const byte of out) wrapped.push(byte);
      return wrapped;
    };

    // FN_DESIGN(q:0, kind:1, hz:2, Q:3, sr:4)
    const fnDesign = encodeFunc([[5, T_F64], [1, T_I32]], c => {
      // locals: 5=w, 6=al, 7=cs, 8=a0, 9=tmp, 10=qOff
      c.i32c(Q_OFF); c.lget(0); c.i32c(72); c.u8(OP.I32_MUL); c.u8(OP.I32_ADD); c.lset(10);
      // (its floor is 10 Hz at 48 kHz's numbers for a voice's rate, micro.js design)
      c.emitF64Clamp(() => c.lget(2), () => { c.lget(4); c.f64c(10 / 48000); c.u8(OP.F64_MUL); c.f64c(10); c.lget(4); c.f64c(8000); c.u8(OP.F64_LT); c.u8(OP.SELECT); }, () => { c.lget(4); c.f64c(0.45); c.u8(OP.F64_MUL); }, 5, 6, 7);
      c.lset(2);
      // w = 2 * PI * hz / sr
      c.f64c(2 * RPI); c.lget(2); c.u8(OP.F64_MUL); c.lget(4); c.u8(OP.F64_DIV); c.lset(5);
      // al = sin(w) / (2 * Q)
      c.lget(5); c.call(FN_SIN); c.f64c(2); c.lget(3); c.u8(OP.F64_MUL); c.u8(OP.F64_DIV); c.lset(6);
      // cs = cos(w)
      c.lget(5); c.call(FN_COS); c.lset(7);
      // a0 = 1 + al
      c.f64c(1); c.lget(6); c.u8(OP.F64_ADD); c.lset(8);
      // if kind == 0 (LP)
      c.lget(1); c.u8(OP.I32_EQZ); c.if_();
      c.f64c(1); c.lget(7); c.u8(OP.F64_SUB); c.f64c(2); c.u8(OP.F64_DIV); c.lget(8); c.u8(OP.F64_DIV); c.lset(9);
      c.lget(10); c.lget(9); c.storeF64(0);
      c.lget(10); c.f64c(1); c.lget(7); c.u8(OP.F64_SUB); c.lget(8); c.u8(OP.F64_DIV); c.storeF64(8);
      c.lget(10); c.lget(9); c.storeF64(16);
      c.else_();
      // if kind == 1 (HP)
      c.lget(1); c.i32c(1); c.u8(OP.I32_EQ); c.if_();
      c.f64c(1); c.lget(7); c.u8(OP.F64_ADD); c.f64c(2); c.u8(OP.F64_DIV); c.lget(8); c.u8(OP.F64_DIV); c.lset(9);
      c.lget(10); c.lget(9); c.storeF64(0);
      c.lget(10); c.f64c(1); c.lget(7); c.u8(OP.F64_ADD); c.u8(OP.F64_NEG); c.lget(8); c.u8(OP.F64_DIV); c.storeF64(8);
      c.lget(10); c.lget(9); c.storeF64(16);
      c.else_();
      // if kind == 2 (AP)
      c.lget(1); c.i32c(2); c.u8(OP.I32_EQ); c.if_();
      c.lget(10); c.f64c(1); c.lget(6); c.u8(OP.F64_SUB); c.lget(8); c.u8(OP.F64_DIV); c.storeF64(0);
      c.lget(10); c.f64c(-2); c.lget(7); c.u8(OP.F64_MUL); c.lget(8); c.u8(OP.F64_DIV); c.storeF64(8);
      c.lget(10); c.f64c(1); c.lget(6); c.u8(OP.F64_ADD); c.lget(8); c.u8(OP.F64_DIV); c.storeF64(16);
      c.else_();
      // kind == 3 (BP)
      c.lget(6); c.lget(8); c.u8(OP.F64_DIV); c.lset(9);
      c.lget(10); c.lget(9); c.storeF64(0);
      c.lget(10); c.f64c(0); c.storeF64(8);
      c.lget(10); c.lget(9); c.u8(OP.F64_NEG); c.storeF64(16);
      c.end(); c.end(); c.end();
      // a1 = -2 * cs / a0, a2 = (1 - al) / a0
      c.lget(10); c.f64c(-2); c.lget(7); c.u8(OP.F64_MUL); c.lget(8); c.u8(OP.F64_DIV); c.storeF64(24);
      c.lget(10); c.f64c(1); c.lget(6); c.u8(OP.F64_SUB); c.lget(8); c.u8(OP.F64_DIV); c.storeF64(32);
    });

    // FN_LINE_WRITE(line:0, v:1)
    const fnLineWrite = encodeFunc([[4, T_I32], [1, T_F32]], c => {
      // 2=meta, 3=w, 4=len, 5=boff, 6=xf
      c.i32c(LMETA_OFF); c.lget(0); c.i32c(12); c.u8(OP.I32_MUL); c.u8(OP.I32_ADD); c.lset(2);
      c.lget(2); c.loadI32(0); c.lset(3);
      c.lget(2); c.loadI32(4); c.lset(4);
      c.lget(2); c.loadI32(8); c.lset(5);
      c.lget(1); c.u8(OP.F32_DEMOTE_F64); c.lset(6);
      // if (!(fabs(x) <= 1e30f)) x = 0
      c.lget(6); c.u8(OP.F64_PROMOTE_F32); c.u8(OP.F64_ABS); c.f64c(Math.fround(1e30)); c.u8(OP.F64_LE); c.u8(OP.I32_EQZ);
      c.if_(); c.f32c(0); c.lset(6); c.end();
      // buf[w] = x
      c.lget(5); c.lget(3); c.i32c(2); c.u8(OP.I32_SHL); c.u8(OP.I32_ADD); c.lget(6); c.storeF32(0);
      // if (++w == len) w = 0
      c.lget(3); c.i32c(1); c.u8(OP.I32_ADD); c.ltee(3); c.lget(4); c.u8(OP.I32_EQ);
      c.if_(); c.i32c(0); c.lset(3); c.end();
      c.lget(2); c.lget(3); c.storeI32(0);
    });

    // FN_TAP(line:0, d:1, off:2) -> f64
    const fnTap = encodeFunc([[7, T_I32], [2, T_F32], [1, T_F64]], c => {
      // 3=meta, 4=w, 5=len, 6=boff, 7=i, 8=ia, 9=ib, 10=a, 11=fr, 12=tmpF64
      c.i32c(LMETA_OFF); c.lget(0); c.i32c(12); c.u8(OP.I32_MUL); c.u8(OP.I32_ADD); c.lset(3);
      c.lget(3); c.loadI32(0); c.lset(4);
      c.lget(3); c.loadI32(4); c.lset(5);
      c.lget(3); c.loadI32(8); c.lset(6);
      // d = !(d >= 1) ? 1 : d > n - 2 ? n - 2 : d
      c.lget(1); c.f64c(1); c.u8(OP.F64_GE); c.u8(OP.I32_EQZ);
      c.if_(); c.f64c(1); c.lset(1);
      c.else_();
      c.lget(1); c.lget(5); c.i32c(2); c.u8(OP.I32_SUB); c.u8(OP.F64_CONVERT_I32_S); c.ltee(12); c.u8(OP.F64_GT);
      c.if_(); c.lget(12); c.lset(1); c.end();
      c.end();
      // i = floor(d), fr = f32(d - i)
      c.lget(1); c.u8(OP.F64_FLOOR); c.ltee(12); c.u8(OP.I32_TRUNC_F64_S); c.lset(7);
      c.lget(1); c.lget(12); c.u8(OP.F64_SUB); c.u8(OP.F32_DEMOTE_F64); c.lset(11);
      // wo = w + off; if (wo >= n) wo -= n;  (reuse local 4)
      c.lget(4); c.lget(2); c.u8(OP.I32_ADD); c.ltee(4); c.lget(5); c.u8(OP.I32_GE_S);
      c.if_(); c.lget(4); c.lget(5); c.u8(OP.I32_SUB); c.lset(4); c.end();
      // ia = wo + n - i; if (ia >= n) ia -= n;
      c.lget(4); c.lget(5); c.u8(OP.I32_ADD); c.lget(7); c.u8(OP.I32_SUB); c.ltee(8); c.lget(5); c.u8(OP.I32_GE_S);
      c.if_(); c.lget(8); c.lget(5); c.u8(OP.I32_SUB); c.lset(8); c.end();
      // ib = ia == 0 ? n - 1 : ia - 1
      c.lget(8); c.u8(OP.I32_EQZ);
      c.if_(T_I32); c.lget(5); c.i32c(1); c.u8(OP.I32_SUB);
      c.else_(); c.lget(8); c.i32c(1); c.u8(OP.I32_SUB);
      c.end(); c.lset(9);
      // a = buf[ia], b = buf[ib]; return f64(f32(a + f32(f32(b - a) * fr)))
      c.lget(6); c.lget(8); c.i32c(2); c.u8(OP.I32_SHL); c.u8(OP.I32_ADD); c.loadF32(0); c.lset(10);
      c.lget(6); c.lget(9); c.i32c(2); c.u8(OP.I32_SHL); c.u8(OP.I32_ADD); c.loadF32(0);
      c.lget(10); c.u8(OP.F32_SUB); c.lget(11); c.u8(OP.F32_MUL);
      c.lget(10); c.u8(OP.F32_ADD); c.u8(OP.F64_PROMOTE_F32);
    });

    // FN_CUBIC(line:0, d:1, off:2) -> f64
    const fnCubic = encodeFunc([[6, T_I32], [8, T_F32], [1, T_F64]], c => {
      // i32: 3=meta, 4=w, 5=len, 6=boff, 7=back, 8=i
      // f32: 9=f, 10=a, 11=b, 12=c1, 13=c2, 14=c3, 15=cc, 16=ee
      // f64: 17=tmp
      c.i32c(LMETA_OFF); c.lget(0); c.i32c(12); c.u8(OP.I32_MUL); c.u8(OP.I32_ADD); c.lset(3);
      c.lget(3); c.loadI32(0); c.lset(4);
      c.lget(3); c.loadI32(4); c.lset(5);
      c.lget(3); c.loadI32(8); c.lset(6);
      // d = !(d >= 3) ? 3 : min(d, n - 2)
      c.lget(1); c.f64c(3); c.u8(OP.F64_GE); c.u8(OP.I32_EQZ);
      c.if_(); c.f64c(3); c.lset(1);
      c.else_();
      c.lget(1); c.lget(5); c.i32c(2); c.u8(OP.I32_SUB); c.u8(OP.F64_CONVERT_I32_S); c.ltee(17); c.u8(OP.F64_GT);
      c.if_(); c.lget(17); c.lset(1); c.end();
      c.end();
      // back = ceil(d), f = f32(back - d)
      c.lget(1); c.u8(OP.F64_CEIL); c.ltee(17); c.u8(OP.I32_TRUNC_F64_S); c.lset(7);
      c.lget(17); c.lget(1); c.u8(OP.F64_SUB); c.u8(OP.F32_DEMOTE_F64); c.lset(9);
      // i = w + off + n - back; wrap twice
      c.lget(4); c.lget(2); c.u8(OP.I32_ADD); c.lget(5); c.u8(OP.I32_ADD); c.lget(7); c.u8(OP.I32_SUB); c.lset(8);
      c.lget(8); c.lget(5); c.u8(OP.I32_GE_S); c.if_(); c.lget(8); c.lget(5); c.u8(OP.I32_SUB); c.lset(8); c.end();
      c.lget(8); c.lget(5); c.u8(OP.I32_GE_S); c.if_(); c.lget(8); c.lget(5); c.u8(OP.I32_SUB); c.lset(8); c.end();
      // load a = r[i?i-1:n-1], b = r[i], cc = r[(i+1)%n], ee = r[(i+2)%n]
      const loadAt = (/** @type {() => void} */ idxEmit) => { c.lget(6); idxEmit(); c.i32c(2); c.u8(OP.I32_SHL); c.u8(OP.I32_ADD); c.loadF32(0); };
      loadAt(() => { c.lget(8); c.if_(T_I32); c.lget(8); c.i32c(1); c.u8(OP.I32_SUB); c.else_(); c.lget(5); c.i32c(1); c.u8(OP.I32_SUB); c.end(); }); c.lset(10);
      loadAt(() => c.lget(8)); c.lset(11);
      // i1 = i+1 >= n ? i+1-n : i+1
      c.lget(8); c.i32c(1); c.u8(OP.I32_ADD); c.ltee(7); c.lget(5); c.u8(OP.I32_GE_S);
      c.if_(); c.lget(7); c.lget(5); c.u8(OP.I32_SUB); c.lset(7); c.end();
      loadAt(() => c.lget(7)); c.lset(15);
      // i2 = i1+1 >= n ? 0 : i1+1
      c.lget(7); c.i32c(1); c.u8(OP.I32_ADD); c.ltee(7); c.lget(5); c.u8(OP.I32_GE_S);
      c.if_(); c.i32c(0); c.lset(7); c.end();
      loadAt(() => c.lget(7)); c.lset(16);
      // c1 = 0.5 * (cc - a)
      c.f32c(0.5); c.lget(15); c.lget(10); c.u8(OP.F32_SUB); c.u8(OP.F32_MUL); c.lset(12);
      // c2 = ((a - 2.5 * b) + 2 * cc) - 0.5 * ee
      c.lget(10); c.f32c(2.5); c.lget(11); c.u8(OP.F32_MUL); c.u8(OP.F32_SUB);
      c.f32c(2); c.lget(15); c.u8(OP.F32_MUL); c.u8(OP.F32_ADD);
      c.f32c(0.5); c.lget(16); c.u8(OP.F32_MUL); c.u8(OP.F32_SUB); c.lset(13);
      // c3 = 0.5 * (ee - a) + 1.5 * (b - cc)
      c.f32c(0.5); c.lget(16); c.lget(10); c.u8(OP.F32_SUB); c.u8(OP.F32_MUL);
      c.f32c(1.5); c.lget(11); c.lget(15); c.u8(OP.F32_SUB); c.u8(OP.F32_MUL); c.u8(OP.F32_ADD); c.lset(14);
      // ((c3 * f + c2) * f + c1) * f + b
      c.lget(14); c.lget(9); c.u8(OP.F32_MUL); c.lget(13); c.u8(OP.F32_ADD);
      c.lget(9); c.u8(OP.F32_MUL); c.lget(12); c.u8(OP.F32_ADD);
      c.lget(9); c.u8(OP.F32_MUL); c.lget(11); c.u8(OP.F32_ADD);
      c.u8(OP.F64_PROMOTE_F32);
    });

    // FN_TANH_F32(x:0) -> f32
    const fnTanhF32 = encodeFunc([[1, T_F32]], c => {
      c.lget(0); c.f32c(4.97); c.u8(OP.F32_GT); c.if_(); c.f32c(1); c.u8(0x0f); c.end();
      c.lget(0); c.f32c(-4.97); c.u8(OP.F32_LT); c.if_(); c.f32c(-1); c.u8(0x0f); c.end();
      c.lget(0); c.lget(0); c.u8(OP.F32_MUL); c.lset(1);
      // num = x * (135135 + x2 * (17325 + x2 * (378 + x2)))
      c.lget(0);
      c.f32c(135135); c.lget(1); c.f32c(17325); c.lget(1); c.f32c(378); c.lget(1);
      c.u8(OP.F32_ADD); c.u8(OP.F32_MUL); c.u8(OP.F32_ADD); c.u8(OP.F32_MUL); c.u8(OP.F32_ADD);
      c.u8(OP.F32_MUL);
      // den = 135135 + x2 * (62370 + x2 * (3150 + x2 * 28))
      c.f32c(135135); c.lget(1); c.f32c(62370); c.lget(1); c.f32c(3150); c.lget(1); c.f32c(28);
      c.u8(OP.F32_MUL); c.u8(OP.F32_ADD); c.u8(OP.F32_MUL); c.u8(OP.F32_ADD); c.u8(OP.F32_MUL); c.u8(OP.F32_ADD);
      c.u8(OP.F32_DIV);
    });

    // FN_SAT3_F32(y:0) -> f32
    const fnSat3F32 = encodeFunc([[1, T_F32]], c => {
      c.lget(0); c.lset(1);
      c.lget(0); c.f32c(-1.5); c.u8(OP.F32_LT); c.if_(); c.f32c(-1.5); c.lset(1);
      c.else_(); c.lget(0); c.f32c(1.5); c.u8(OP.F32_GT); c.if_(); c.f32c(1.5); c.lset(1); c.end(); c.end();
      c.lget(1);
      c.lget(1); c.lget(1); c.u8(OP.F32_MUL); c.lget(1); c.u8(OP.F32_MUL); c.f32c(4 / 27); c.u8(OP.F32_MUL);
      c.u8(OP.F32_SUB);
    });

    // FN_SIN2PI_BHASKARA(x:0) -> f64
    const fnSin2pi = encodeFunc([[3, T_F64]], c => {
      // 1=y, 2=sgn, 3=t
      c.lget(0); c.lget(0); c.u8(OP.F64_FLOOR); c.u8(OP.F64_SUB); c.lset(0);
      c.lget(0); c.f64c(0.5); c.u8(OP.F64_LT);
      c.if_(); c.lget(0); c.lset(1); c.f64c(1); c.lset(2);
      c.else_(); c.lget(0); c.f64c(0.5); c.u8(OP.F64_SUB); c.lset(1); c.f64c(-1); c.lset(2);
      c.end();
      c.lget(1); c.f64c(2); c.u8(OP.F64_MUL); c.lset(1);
      c.lget(1); c.f64c(1); c.lget(1); c.u8(OP.F64_SUB); c.u8(OP.F64_MUL); c.lset(3);
      c.lget(2); c.f64c(16); c.u8(OP.F64_MUL); c.lget(3); c.u8(OP.F64_MUL);
      c.f64c(5); c.f64c(4); c.lget(3); c.u8(OP.F64_MUL); c.u8(OP.F64_SUB); c.u8(OP.F64_DIV);
    });

    // FN_ROUND_AWAY(x:0) -> f64 (exact half away from zero for all finite doubles)
    const fnRoundAway = encodeFunc([[2, T_F64]], c => {
      // 1=t, 2=f
      c.lget(0); c.u8(OP.F64_ABS); c.ltee(1); c.u8(OP.F64_FLOOR); c.lset(2);
      c.lget(2); c.f64c(1); c.u8(OP.F64_ADD); c.lget(2);
      c.lget(1); c.lget(2); c.u8(OP.F64_SUB); c.f64c(0.5); c.u8(OP.F64_GE);
      c.select();
      c.lget(0); c.u8(OP.F64_COPYSIGN);
    });

    // FN_BFN_CALL(k:0, x:1) -> f64
    const fnBfn = encodeFunc([[1, T_I32]], c => {
      // dispatch k: 0 log2, 1 exp2, 2 log10, 3 pow10, 4 sin2pi, 5 cos2pi, 6 sqrt, 7 tanpi, 8 next seed, 9 signed noise
      const cases = [
        () => { c.lget(1); c.call(FN_LOG2); },
        () => { c.lget(1); c.call(FN_EXP2); },
        () => { c.lget(1); c.call(FN_LOG10); },
        () => { c.lget(1); c.call(FN_POW10); },
        () => { c.lget(1); c.call(FN_SIN2PI); },
        () => { c.lget(1); c.call(FN_COS2PI); },
        () => {
          c.f64c(0); c.lget(1);
          c.lget(1); c.f64c(0); c.u8(OP.F64_LT); c.select();
          c.u8(OP.F64_SQRT);
        },
        () => { c.lget(1); c.call(FN_TANPI); },
        () => {
          // seed = x >= 0 && x < 4294967296 ? uint32(x) : 0; return (seed * 1664525 + 1013904223) >>> 0
          c.lget(1); c.f64c(0); c.u8(OP.F64_GE);
          c.lget(1); c.f64c(4294967296.0); c.u8(OP.F64_LT);
          c.u8(OP.I32_AND);
          c.if_(T_I32); c.lget(1); c.u8(OP.I32_TRUNC_F64_U); c.else_(); c.i32c(0); c.end();
          c.i32c(1664525); c.u8(OP.I32_MUL); c.i32c(1013904223); c.u8(OP.I32_ADD);
          c.u8(OP.F64_CONVERT_I32_U);
        },
        () => {
          // signed noise from seed (as signed int32 / 2147483648.0)
          c.lget(1); c.f64c(0); c.u8(OP.F64_GE);
          c.lget(1); c.f64c(4294967296.0); c.u8(OP.F64_LT);
          c.u8(OP.I32_AND);
          c.if_(T_F64);
          c.lget(1); c.u8(OP.I32_TRUNC_F64_U); c.u8(OP.F64_CONVERT_I32_S); c.f64c(2147483648.0); c.u8(OP.F64_DIV);
          c.else_(); c.f64c(0); c.end();
        },
      ];
      for (let k = 0; k < cases.length; ++k) {
        c.lget(0); c.i32c(k); c.u8(OP.I32_EQ); c.if_(T_F64); cases[k]?.(); c.else_();
      }
      c.f64c(0);
      for (let k = 0; k < cases.length; ++k) c.end();
    });

    // FN_TANP(x:0) -> f64
    const fnTanP = encodeFunc([[1, T_F64]], c => {
      c.lget(0); c.lget(0); c.u8(OP.F64_MUL); c.lset(1);
      c.lget(0); c.f64c(15); c.lget(1); c.u8(OP.F64_SUB); c.u8(OP.F64_MUL);
      c.f64c(15); c.f64c(6); c.lget(1); c.u8(OP.F64_MUL); c.u8(OP.F64_SUB);
      c.u8(OP.F64_DIV);
    });

    // FN_RESET()
    const fnReset = encodeFunc([], c => {
      if (STATE_ZERO_END > 0) {
        c.i32c(0); c.i32c(0); c.i32c(STATE_ZERO_END); c.memFill();
      }
      c.i32c(K_OFF); c.i32c(K_INIT_OFF); c.i32c(NK * 8); c.memCopy();
      for (let q = 0; q < NBQ; ++q) {
        c.i32c(Q_OFF + q * 72); c.f64c(1); c.storeF64(0);
      }
      for (let l = 0; l < nLines; ++l) {
        const li = lineInfo[l];
        if (!li) continue;
        c.i32c(LMETA_OFF + l * 12); c.i32c(0); c.storeI32(0);
        c.i32c(li.byteOff); c.i32c(0); c.i32c(li.len * 4); c.memFill();
      }
      c.i32c(0); c.gset(G_TICK);
      c.i32c(0); c.gset(G_SINCE);
    });

    // FN_RUN(n:0, bpm:1, pos16:2, inc16:3)
    // Locals:
    // i32: 4=i0, 5=m, 6=i, 7=q, 8=seed, 9=tmpI, 10=cOff
    // f64: 11..19 = t0..t8
    // v128: 20=v0, 21=v1, 22=v2 (only when useSimd)
    const L_N = 0, L_BPM = 1, L_POS = 2, L_INC = 3;
    const L_I0 = 4, L_M = 5, L_I = 6, L_SEED = 8, L_TMPI = 9, L_COFF = 10;
    const L_T0 = 11, L_T1 = 12, L_T2 = 13, L_T3 = 14, L_T4 = 15, L_T5 = 16, L_T6 = 17, L_T7 = 18, L_T8 = 19;
    const L_V0 = 20, L_V1 = 21, L_V2 = 22;

    const kOff = (/** @type {number} */ r) => K_OFF + r * 8;
    const bOff = (/** @type {number} */ r, /** @type {boolean} */ inReg) => inReg ? S_OFF + r * 8 : B_OFF + r * CHUNK * 8;
    const emitLoadK = (/** @type {CodeBuf} */ c, /** @type {number} */ r) => { c.i32c(kOff(r)); c.loadF64(0); };
    const emitStoreK = (/** @type {CodeBuf} */ c, /** @type {number} */ r, /** @type {() => void} */ valFn) => { c.i32c(kOff(r)); valFn(); c.storeF64(0); };
    const emitBAddr = (/** @type {CodeBuf} */ c, /** @type {number} */ r, /** @type {boolean} */ inReg, /** @type {number} */ idxLocal) => {
      if (inReg) { c.i32c(S_OFF + r * 8); }
      else { c.i32c(B_OFF + r * CHUNK * 8); c.lget(idxLocal); c.i32c(3); c.u8(OP.I32_SHL); c.u8(OP.I32_ADD); }
    };
    const emitLoadB = (/** @type {CodeBuf} */ c, /** @type {number} */ r, /** @type {boolean} */ inReg, /** @type {number} */ idxLocal) => { emitBAddr(c, r, inReg, idxLocal); c.loadF64(0); };
    const emitStoreB = (/** @type {CodeBuf} */ c, /** @type {number} */ r, /** @type {boolean} */ inReg, /** @type {number} */ idxLocal, /** @type {() => void} */ valFn) => { emitBAddr(c, r, inReg, idxLocal); valFn(); c.storeF64(0); };

    const emitLoop = (/** @type {CodeBuf} */ c, /** @type {boolean} */ inReg, /** @type {() => void} */ bodyFn, idxLocal = L_I) => {
      if (inReg) { bodyFn(); return; }
      c.i32c(0); c.lset(idxLocal);
      c.block(); c.loop();
      c.lget(idxLocal); c.lget(L_M); c.u8(OP.I32_GE_S); c.brIf(1);
      bodyFn();
      c.lget(idxLocal); c.i32c(1); c.u8(OP.I32_ADD); c.lset(idxLocal);
      c.br(0); c.end(); c.end();
    };

    // Vector loop helper for f64x2 (2 lanes per step, scalar tail for remainder)
    const emitSimdLoop = (/** @type {CodeBuf} */ c, /** @type {() => void} */ vecBodyFn, /** @type {() => void} */ scalarBodyFn) => {
      c.i32c(0); c.lset(L_I);
      c.block(); c.loop();
      c.lget(L_I); c.i32c(2); c.u8(OP.I32_ADD); c.lget(L_M); c.u8(OP.I32_GT_S); c.brIf(1);
      vecBodyFn();
      c.lget(L_I); c.i32c(2); c.u8(OP.I32_ADD); c.lset(L_I);
      c.br(0); c.end(); c.end();
      c.block(); c.loop();
      c.lget(L_I); c.lget(L_M); c.u8(OP.I32_GE_S); c.brIf(1);
      scalarBodyFn();
      c.lget(L_I); c.i32c(1); c.u8(OP.I32_ADD); c.lset(L_I);
      c.br(0); c.end(); c.end();
    };

    const emitRoundF = (/** @type {CodeBuf} */ c, /** @type {string} */ nm, /** @type {number} */ di, /** @type {number} */ fl, /** @type {boolean} */ inReg) => {
      if (!fl) return;
      const opIdx = IDX[nm], o = opIdx !== undefined ? mc.OPS[opIdx] : undefined;
      if (!o) return;
      if (o[5]) {
        if (o[1] === 'W') {
          emitStoreK(c, di, () => { emitLoadK(c, di); c.u8(OP.F32_DEMOTE_F64); c.u8(OP.F64_PROMOTE_F32); });
        }
      } else if (o[1] === 'B') {
        emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => {
          emitLoadB(c, di, inReg, L_I); c.u8(OP.F32_DEMOTE_F64); c.u8(OP.F64_PROMOTE_F32);
        }));
      }
    };

    const emitIns = (/** @type {CodeBuf} */ c, /** @type {number} */ idx, /** @type {boolean} */ inReg) => {
      const ins = code[idx];
      if (!ins) return;
      const [nm, di, ai, bi, im, fl] = ins;
      const s = !inReg && useSimd;
      switch (nm) {
        case 'NOP': case 'END': break;
        case 'KSET': emitStoreK(c, di, () => c.f64c(im)); break;
        case 'KMOV': emitStoreK(c, di, () => emitLoadK(c, ai)); break;
        case 'KADD': emitStoreK(c, di, () => { emitLoadK(c, ai); emitLoadK(c, bi); c.u8(OP.F64_ADD); }); break;
        case 'KSUB': emitStoreK(c, di, () => { emitLoadK(c, ai); emitLoadK(c, bi); c.u8(OP.F64_SUB); }); break;
        case 'KMUL': emitStoreK(c, di, () => { emitLoadK(c, ai); emitLoadK(c, bi); c.u8(OP.F64_MUL); }); break;
        case 'KDIV':
          emitStoreK(c, di, () => {
            emitLoadK(c, bi); c.ltee(L_T0); c.f64c(0); c.u8(OP.F64_EQ);
            c.if_(T_F64); c.f64c(0); c.else_(); emitLoadK(c, ai); c.lget(L_T0); c.u8(OP.F64_DIV); c.end();
          });
          break;
        case 'KMIN': emitStoreK(c, di, () => c.emitF64Min(() => emitLoadK(c, ai), () => emitLoadK(c, bi), L_T0, L_T1)); break;
        case 'KMAX': emitStoreK(c, di, () => c.emitF64Max(() => emitLoadK(c, ai), () => emitLoadK(c, bi), L_T0, L_T1)); break;
        case 'KADDI': emitStoreK(c, di, () => { emitLoadK(c, ai); c.f64c(im); c.u8(OP.F64_ADD); }); break;
        case 'KMULI': emitStoreK(c, di, () => { emitLoadK(c, ai); c.f64c(im); c.u8(OP.F64_MUL); }); break;
        case 'KPOW':
          emitStoreK(c, di, () => {
            emitLoadK(c, ai); c.ltee(L_T0); c.f64c(0); c.u8(OP.F64_LT);
            c.if_(T_F64); c.f64c(0); c.else_(); c.lget(L_T0); emitLoadK(c, bi); c.call(FN_POW); c.end();
          });
          break;
        case 'KSIN': emitStoreK(c, di, () => { emitLoadK(c, ai); c.call(FN_SIN2PI_BHASKARA); }); break;
        case 'KFLOOR': emitStoreK(c, di, () => { emitLoadK(c, ai); c.u8(OP.F64_FLOOR); }); break;
        case 'KCMP': {
          const cmpOp = im === 0 ? OP.F64_LT : im === 1 ? OP.F64_LE : im === 2 ? OP.F64_EQ : OP.F64_NE;
          emitStoreK(c, di, () => { emitLoadK(c, ai); emitLoadK(c, bi); c.u8(cmpOp); c.u8(OP.F64_CONVERT_I32_S); });
          break;
        }
        case 'KSEL':
          emitLoadK(c, bi); c.f64c(0.5); c.u8(OP.F64_GT); c.if_(); emitStoreK(c, di, () => emitLoadK(c, ai)); c.end();
          break;
        case 'KIFNEG':
          emitLoadK(c, di); c.f64c(0); c.u8(OP.F64_LT); c.if_(); emitStoreK(c, di, () => emitLoadK(c, ai)); c.end();
          break;
        case 'KLEN':
          emitStoreK(c, di, () => { c.i32c(LMETA_OFF + ai * 12 + 4); c.loadI32(0); c.u8(OP.F64_CONVERT_I32_S); });
          break;
        case 'KLAST':
          emitStoreK(c, di, () => {
            if (inReg) emitLoadB(c, ai, true, L_I);
            else { c.lget(L_M); c.i32c(1); c.u8(OP.I32_SUB); c.lset(L_TMPI); emitLoadB(c, ai, false, L_TMPI); }
          });
          break;
        case 'KFN':
          emitStoreK(c, di, () => { c.i32c(im | 0); emitLoadK(c, ai); c.call(FN_BFN_CALL); });
          break;
        case 'KNOTE':
          emitStoreK(c, di, () => c.gget(im === 2 ? G_NOTE : im !== 0 ? G_VEL : G_GATE));
          break;
        case 'QLP': case 'QHP': case 'QAP': case 'QBP': {
          const kind = nm === 'QLP' ? 0 : nm === 'QHP' ? 1 : nm === 'QAP' ? 2 : 3;
          c.i32c(di); c.i32c(kind); emitLoadK(c, ai); c.f64c(im); c.gget(G_SRATE); c.call(FN_DESIGN);
          break;
        }
        case 'QVAR':
          c.i32c(di); c.i32c(im | 0); emitLoadK(c, ai);
          c.emitF64Clamp(() => emitLoadK(c, bi), () => c.f64c(0.1), () => c.f64c(128.0), L_T0, L_T1, L_T2);
          c.gget(G_SRATE); c.call(FN_DESIGN);
          break;
        case 'BSET':
          if (s) emitSimdLoop(c, () => { emitBAddr(c, di, false, L_I); c.f64c(im); c.simdOp(SIMD.F64X2_SPLAT); c.vstore(0); }, () => emitStoreB(c, di, false, L_I, () => c.f64c(im)));
          else emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => c.f64c(im)));
          break;
        case 'BK':
          if (s) {
            emitLoadK(c, ai); c.simdOp(SIMD.F64X2_SPLAT); c.lset(L_V0);
            emitSimdLoop(c, () => { emitBAddr(c, di, false, L_I); c.lget(L_V0); c.vstore(0); }, () => emitStoreB(c, di, false, L_I, () => emitLoadK(c, ai)));
          } else emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => emitLoadK(c, ai)));
          break;
        case 'BMOV':
          if (di !== ai) {
            if (inReg) emitStoreB(c, di, true, L_I, () => emitLoadB(c, ai, true, L_I));
            else { c.i32c(bOff(di, false)); c.i32c(bOff(ai, false)); c.lget(L_M); c.i32c(3); c.u8(OP.I32_SHL); c.memCopy(); }
          }
          break;
        case 'BADD': case 'BSUB': case 'BMUL': {
          const sop = nm === 'BADD' ? OP.F64_ADD : nm === 'BSUB' ? OP.F64_SUB : OP.F64_MUL;
          const vop = nm === 'BADD' ? SIMD.F64X2_ADD : nm === 'BSUB' ? SIMD.F64X2_SUB : SIMD.F64X2_MUL;
          if (s) emitSimdLoop(c, () => {
            emitBAddr(c, di, false, L_I);
            emitBAddr(c, ai, false, L_I); c.vload(0);
            emitBAddr(c, bi, false, L_I); c.vload(0);
            c.simdOp(vop); c.vstore(0);
          }, () => emitStoreB(c, di, false, L_I, () => { emitLoadB(c, ai, false, L_I); emitLoadB(c, bi, false, L_I); c.u8(sop); }));
          else emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => { emitLoadB(c, ai, inReg, L_I); emitLoadB(c, bi, inReg, L_I); c.u8(sop); }));
          break;
        }
        case 'BADDK': case 'BMULK': {
          const sop = nm === 'BADDK' ? OP.F64_ADD : OP.F64_MUL;
          const vop = nm === 'BADDK' ? SIMD.F64X2_ADD : SIMD.F64X2_MUL;
          if (s) {
            emitLoadK(c, bi); c.simdOp(SIMD.F64X2_SPLAT); c.lset(L_V0);
            emitSimdLoop(c, () => {
              emitBAddr(c, di, false, L_I);
              emitBAddr(c, ai, false, L_I); c.vload(0);
              c.lget(L_V0); c.simdOp(vop); c.vstore(0);
            }, () => emitStoreB(c, di, false, L_I, () => { emitLoadB(c, ai, false, L_I); emitLoadK(c, bi); c.u8(sop); }));
          } else emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => { emitLoadB(c, ai, inReg, L_I); emitLoadK(c, bi); c.u8(sop); }));
          break;
        }
        case 'BADDI': case 'BMULI': {
          const sop = nm === 'BADDI' ? OP.F64_ADD : OP.F64_MUL;
          const vop = nm === 'BADDI' ? SIMD.F64X2_ADD : SIMD.F64X2_MUL;
          if (s) {
            c.f64c(im); c.simdOp(SIMD.F64X2_SPLAT); c.lset(L_V0);
            emitSimdLoop(c, () => {
              emitBAddr(c, di, false, L_I);
              emitBAddr(c, ai, false, L_I); c.vload(0);
              c.lget(L_V0); c.simdOp(vop); c.vstore(0);
            }, () => emitStoreB(c, di, false, L_I, () => { emitLoadB(c, ai, false, L_I); c.f64c(im); c.u8(sop); }));
          } else emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => { emitLoadB(c, ai, inReg, L_I); c.f64c(im); c.u8(sop); }));
          break;
        }
        case 'BMIN':
          if (s) emitSimdLoop(c, () => {
            emitBAddr(c, di, false, L_I);
            emitBAddr(c, ai, false, L_I); c.vload(0); c.lset(L_V0);
            emitBAddr(c, bi, false, L_I); c.vload(0); c.lset(L_V1);
            c.lget(L_V1); c.lget(L_V0); c.lget(L_V1); c.lget(L_V0); c.simdOp(SIMD.F64X2_LT);
            c.simdOp(SIMD.BITSELECT); c.vstore(0);
          }, () => emitStoreB(c, di, false, L_I, () => c.emitF64Min(() => emitLoadB(c, ai, false, L_I), () => emitLoadB(c, bi, false, L_I), L_T0, L_T1)));
          else emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => c.emitF64Min(() => emitLoadB(c, ai, inReg, L_I), () => emitLoadB(c, bi, inReg, L_I), L_T0, L_T1)));
          break;
        case 'BMAX':
          if (s) emitSimdLoop(c, () => {
            emitBAddr(c, di, false, L_I);
            emitBAddr(c, ai, false, L_I); c.vload(0); c.lset(L_V0);
            emitBAddr(c, bi, false, L_I); c.vload(0); c.lset(L_V1);
            c.lget(L_V1); c.lget(L_V0); c.lget(L_V0); c.lget(L_V1); c.simdOp(SIMD.F64X2_LT);
            c.simdOp(SIMD.BITSELECT); c.vstore(0);
          }, () => emitStoreB(c, di, false, L_I, () => c.emitF64Max(() => emitLoadB(c, ai, false, L_I), () => emitLoadB(c, bi, false, L_I), L_T0, L_T1)));
          else emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => c.emitF64Max(() => emitLoadB(c, ai, inReg, L_I), () => emitLoadB(c, bi, inReg, L_I), L_T0, L_T1)));
          break;
        case 'BCLIP': {
          const lim = Math.abs(im);
          if (s) {
            c.f64c(-lim); c.simdOp(SIMD.F64X2_SPLAT); c.lset(L_V1);
            c.f64c(lim); c.simdOp(SIMD.F64X2_SPLAT); c.lset(L_V2);
            emitSimdLoop(c, () => {
              emitBAddr(c, di, false, L_I);
              emitBAddr(c, ai, false, L_I); c.vload(0); c.lset(L_V0);
              c.lget(L_V1);
              c.lget(L_V2); c.lget(L_V0); c.lget(L_V2); c.lget(L_V0); c.simdOp(SIMD.F64X2_LT); c.simdOp(SIMD.BITSELECT);
              c.lget(L_V0); c.lget(L_V1); c.simdOp(SIMD.F64X2_LT); c.simdOp(SIMD.BITSELECT);
              c.vstore(0);
            }, () => emitStoreB(c, di, false, L_I, () => c.emitF64Clamp(() => emitLoadB(c, ai, false, L_I), () => c.f64c(-lim), () => c.f64c(lim), L_T0, L_T1, L_T2)));
          } else emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => c.emitF64Clamp(() => emitLoadB(c, ai, inReg, L_I), () => c.f64c(-lim), () => c.f64c(lim), L_T0, L_T1, L_T2)));
          break;
        }
        case 'BABS':
          if (s) emitSimdLoop(c, () => { emitBAddr(c, di, false, L_I); emitBAddr(c, ai, false, L_I); c.vload(0); c.simdOp(SIMD.F64X2_ABS); c.vstore(0); }, () => emitStoreB(c, di, false, L_I, () => { emitLoadB(c, ai, false, L_I); c.u8(OP.F64_ABS); }));
          else emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => { emitLoadB(c, ai, inReg, L_I); c.u8(OP.F64_ABS); }));
          break;
        case 'BTANH':
          if (s) emitSimdLoop(c, () => {
            emitBAddr(c, di, false, L_I);
            // v0 = f32x4.demote_f64x2_zero(a[i..i+1]); v1 = x2 = v0 * v0
            emitBAddr(c, ai, false, L_I); c.vload(0); c.simdOp(SIMD.F32X4_DEMOTE_F64X2_ZERO); c.ltee(L_V0);
            c.lget(L_V0); c.simdOp(SIMD.F32X4_MUL); c.lset(L_V1);
            // num = v0 * (135135 + x2 * (17325 + x2 * (378 + x2)))
            c.lget(L_V0);
            c.f32c(135135); c.simdOp(SIMD.F32X4_SPLAT);
            c.lget(L_V1);
            c.f32c(17325); c.simdOp(SIMD.F32X4_SPLAT);
            c.lget(L_V1);
            c.f32c(378); c.simdOp(SIMD.F32X4_SPLAT); c.lget(L_V1); c.simdOp(SIMD.F32X4_ADD);
            c.simdOp(SIMD.F32X4_MUL); c.simdOp(SIMD.F32X4_ADD);
            c.simdOp(SIMD.F32X4_MUL); c.simdOp(SIMD.F32X4_ADD);
            c.simdOp(SIMD.F32X4_MUL);
            // den = 135135 + x2 * (62370 + x2 * (3150 + x2 * 28))
            c.f32c(135135); c.simdOp(SIMD.F32X4_SPLAT);
            c.lget(L_V1);
            c.f32c(62370); c.simdOp(SIMD.F32X4_SPLAT);
            c.lget(L_V1);
            c.f32c(3150); c.simdOp(SIMD.F32X4_SPLAT);
            c.lget(L_V1); c.f32c(28); c.simdOp(SIMD.F32X4_SPLAT); c.simdOp(SIMD.F32X4_MUL); c.simdOp(SIMD.F32X4_ADD);
            c.simdOp(SIMD.F32X4_MUL); c.simdOp(SIMD.F32X4_ADD);
            c.simdOp(SIMD.F32X4_MUL); c.simdOp(SIMD.F32X4_ADD);
            c.simdOp(SIMD.F32X4_DIV); c.lset(L_V2);
            // clamp via bitselect on x < -4.97 and x > 4.97
            c.f32c(-1); c.simdOp(SIMD.F32X4_SPLAT); c.lget(L_V2); c.lget(L_V0); c.f32c(-4.97); c.simdOp(SIMD.F32X4_SPLAT); c.simdOp(SIMD.F32X4_LT); c.simdOp(SIMD.BITSELECT); c.lset(L_V2);
            c.f32c(1); c.simdOp(SIMD.F32X4_SPLAT); c.lget(L_V2); c.lget(L_V0); c.f32c(4.97); c.simdOp(SIMD.F32X4_SPLAT); c.simdOp(SIMD.F32X4_GT); c.simdOp(SIMD.BITSELECT);
            c.simdOp(SIMD.F64X2_PROMOTE_LOW_F32X4); c.vstore(0);
          }, () => emitStoreB(c, di, false, L_I, () => { emitLoadB(c, ai, false, L_I); c.u8(OP.F32_DEMOTE_F64); c.call(FN_TANH_F32); c.u8(OP.F64_PROMOTE_F32); }));
          else emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => { emitLoadB(c, ai, inReg, L_I); c.u8(OP.F32_DEMOTE_F64); c.call(FN_TANH_F32); c.u8(OP.F64_PROMOTE_F32); }));
          break;
        case 'BSAT':
          if (s) emitSimdLoop(c, () => {
            emitBAddr(c, di, false, L_I);
            emitBAddr(c, ai, false, L_I); c.vload(0); c.simdOp(SIMD.F32X4_DEMOTE_F64X2_ZERO); c.lset(L_V0);
            c.f32c(-1.5); c.simdOp(SIMD.F32X4_SPLAT); c.lget(L_V0); c.lget(L_V0); c.f32c(-1.5); c.simdOp(SIMD.F32X4_SPLAT); c.simdOp(SIMD.F32X4_LT); c.simdOp(SIMD.BITSELECT); c.lset(L_V1);
            c.f32c(1.5); c.simdOp(SIMD.F32X4_SPLAT); c.lget(L_V1); c.lget(L_V0); c.f32c(1.5); c.simdOp(SIMD.F32X4_SPLAT); c.simdOp(SIMD.F32X4_GT); c.simdOp(SIMD.BITSELECT); c.lset(L_V1);
            c.lget(L_V1);
            c.lget(L_V1); c.lget(L_V1); c.simdOp(SIMD.F32X4_MUL); c.lget(L_V1); c.simdOp(SIMD.F32X4_MUL); c.f32c(4 / 27); c.simdOp(SIMD.F32X4_SPLAT); c.simdOp(SIMD.F32X4_MUL);
            c.simdOp(SIMD.F32X4_SUB);
            c.simdOp(SIMD.F64X2_PROMOTE_LOW_F32X4); c.vstore(0);
          }, () => emitStoreB(c, di, false, L_I, () => { emitLoadB(c, ai, false, L_I); c.u8(OP.F32_DEMOTE_F64); c.call(FN_SAT3_F32); c.u8(OP.F64_PROMOTE_F32); }));
          else emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => { emitLoadB(c, ai, inReg, L_I); c.u8(OP.F32_DEMOTE_F64); c.call(FN_SAT3_F32); c.u8(OP.F64_PROMOTE_F32); }));
          break;
        case 'BSIN':
          emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => { emitLoadB(c, ai, inReg, L_I); c.call(FN_SIN2PI_BHASKARA); }));
          break;
        case 'BDIV':
          emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => {
            emitLoadB(c, bi, inReg, L_I); c.ltee(L_T0); c.f64c(0); c.u8(OP.F64_EQ);
            c.if_(T_F64); c.f64c(0); c.else_(); emitLoadB(c, ai, inReg, L_I); c.lget(L_T0); c.u8(OP.F64_DIV); c.end();
          }));
          break;
        case 'BFLOOR':
          emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => { emitLoadB(c, ai, inReg, L_I); c.u8(OP.F64_FLOOR); }));
          break;
        case 'BROUND':
          emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => { emitLoadB(c, ai, inReg, L_I); c.call(FN_ROUND_AWAY); }));
          break;
        case 'BSEL':
          emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => {
            emitLoadB(c, ai, inReg, L_I);
            emitLoadB(c, bi, inReg, L_I);
            emitLoadB(c, im & 15, inReg, L_I); c.f64c(0.5); c.u8(OP.F64_GT);
            c.select();
          }));
          break;
        case 'BAND':
          emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => {
            emitLoadB(c, ai, inReg, L_I); c.f64c(0.5); c.u8(OP.F64_GT);
            emitLoadB(c, bi, inReg, L_I); c.f64c(0.5); c.u8(OP.F64_GT);
            c.u8(OP.I32_AND); c.u8(OP.F64_CONVERT_I32_S);
          }));
          break;
        case 'BOR':
          emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => {
            emitLoadB(c, ai, inReg, L_I); c.f64c(0.5); c.u8(OP.F64_GT);
            emitLoadB(c, bi, inReg, L_I); c.f64c(0.5); c.u8(OP.F64_GT);
            c.u8(OP.I32_OR); c.u8(OP.F64_CONVERT_I32_S);
          }));
          break;
        case 'BGT':
          emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => {
            emitLoadB(c, ai, inReg, L_I); emitLoadB(c, bi, inReg, L_I); c.u8(OP.F64_GT); c.u8(OP.F64_CONVERT_I32_S);
          }));
          break;
        case 'BCMP': {
          const cmpOp = im === 0 ? OP.F64_LT : im === 1 ? OP.F64_LE : im === 2 ? OP.F64_EQ : OP.F64_NE;
          emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => {
            emitLoadB(c, ai, inReg, L_I); emitLoadB(c, bi, inReg, L_I); c.u8(cmpOp); c.u8(OP.F64_CONVERT_I32_S);
          }));
          break;
        }
        case 'BFN':
          emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => {
            c.i32c(im | 0); emitLoadB(c, ai, inReg, L_I); c.call(FN_BFN_CALL);
          }));
          break;
        case 'BPHASE':
          emitLoadK(c, ai); c.lset(L_T0);
          emitLoadK(c, bi); c.lset(L_T1);
          emitLoop(c, inReg, () => {
            c.lget(L_T0); c.lget(L_T1); c.u8(OP.F64_ADD); c.ltee(L_T0);
            c.f64c(1); c.u8(OP.F64_GE); c.if_(); c.lget(L_T0); c.f64c(1); c.u8(OP.F64_SUB); c.lset(L_T0); c.end();
            emitStoreB(c, di, inReg, L_I, () => c.lget(L_T0));
          });
          c.lget(L_T0); c.f64c(0); c.u8(OP.F64_GE); c.lget(L_T0); c.f64c(1); c.u8(OP.F64_LT); c.u8(OP.I32_AND);
          c.u8(OP.I32_EQZ); c.if_(); c.f64c(0); c.lset(L_T0); c.end();
          emitStoreK(c, ai, () => c.lget(L_T0));
          break;
        case 'BGLIDE':
          emitLoadK(c, ai); c.lset(L_T0);
          emitLoadK(c, bi); c.lset(L_T1);
          emitLoop(c, inReg, () => {
            c.lget(L_T0); c.lget(L_T1); c.lget(L_T0); c.u8(OP.F64_SUB); c.f64c(im); c.u8(OP.F64_MUL); c.u8(OP.F64_ADD); c.lset(L_T0);
            emitStoreB(c, di, inReg, L_I, () => c.lget(L_T0));
          });
          emitStoreK(c, ai, () => c.lget(L_T0));
          break;
        case 'BLAG':
          emitLoadK(c, bi); c.lset(L_T0);
          emitLoop(c, inReg, () => {
            c.lget(L_T0); emitLoadB(c, ai, inReg, L_I); c.lget(L_T0); c.u8(OP.F64_SUB); c.f64c(im); c.u8(OP.F64_MUL); c.u8(OP.F64_ADD); c.lset(L_T0);
            emitStoreB(c, di, inReg, L_I, () => c.lget(L_T0));
          });
          emitStoreK(c, bi, () => c.lget(L_T0));
          break;
        case 'BNOISE':
          emitLoadK(c, ai); c.ltee(L_T0); c.f64c(0); c.u8(OP.F64_GE);
          c.lget(L_T0); c.f64c(4294967296.0); c.u8(OP.F64_LT); c.u8(OP.I32_AND);
          c.if_(T_I32); c.lget(L_T0); c.u8(OP.I32_TRUNC_F64_U); c.else_(); c.i32c(0); c.end();
          c.lset(L_SEED);
          emitLoop(c, inReg, () => {
            c.lget(L_SEED); c.i32c(1664525); c.u8(OP.I32_MUL); c.i32c(1013904223); c.u8(OP.I32_ADD); c.ltee(L_SEED);
            c.i32c(8); c.u8(OP.I32_SHR_U); c.u8(OP.F64_CONVERT_I32_U);
            c.f64c(1 << 23); c.u8(OP.F64_DIV); c.f64c(1); c.u8(OP.F64_SUB); c.lset(L_T1);
            emitStoreB(c, di, inReg, L_I, () => c.lget(L_T1));
          });
          emitStoreK(c, ai, () => { c.lget(L_SEED); c.u8(OP.F64_CONVERT_I32_U); });
          break;
        case 'BENV':
          emitLoadK(c, bi); c.lset(L_T0);
          emitLoadK(c, bi + 1); c.lset(L_T1);
          emitLoadK(c, bi + 2); c.lset(L_T2);
          emitLoop(c, inReg, () => {
            emitLoadB(c, ai, inReg, L_I); c.lset(L_T3);
            if (im !== 0) {
              c.lget(L_T3); c.lget(L_T0); c.lget(L_T2); c.u8(OP.F64_MUL);
              c.lget(L_T3); c.lget(L_T0); c.u8(OP.F64_GT); c.select(); c.lset(L_T0);
            } else {
              c.lget(L_T0); c.lget(L_T3); c.lget(L_T0); c.u8(OP.F64_SUB);
              c.lget(L_T1); c.lget(L_T2); c.lget(L_T3); c.lget(L_T0); c.u8(OP.F64_GT); c.select();
              c.u8(OP.F64_MUL); c.u8(OP.F64_ADD); c.lset(L_T0);
            }
            emitStoreB(c, di, inReg, L_I, () => c.lget(L_T0));
          });
          c.lget(L_T0); c.u8(OP.F64_ABS); c.f64c(1e-30); c.u8(OP.F64_LT); c.if_(); c.f64c(0); c.lset(L_T0); c.end();
          emitStoreK(c, bi, () => c.lget(L_T0));
          break;
        case 'BSLIDE':
          emitLoadK(c, ai); c.lset(L_T0);
          emitLoadK(c, bi); c.lset(L_T1);
          c.lget(L_T1); c.lget(L_T0); c.u8(OP.F64_SUB); c.lset(L_T2);
          emitLoop(c, inReg, () => {
            emitStoreB(c, di, inReg, L_I, () => {
              c.lget(L_T0); c.lget(L_T2);
              c.lget(L_I0); c.lget(L_I); c.u8(OP.I32_ADD); c.i32c(1); c.u8(OP.I32_ADD); c.u8(OP.F64_CONVERT_I32_S);
              c.lget(L_N); c.u8(OP.F64_CONVERT_I32_S); c.u8(OP.F64_DIV);
              c.u8(OP.F64_MUL); c.u8(OP.F64_ADD);
            });
          });
          c.lget(L_I0); c.lget(L_M); c.u8(OP.I32_ADD); c.lget(L_N); c.u8(OP.I32_EQ);
          c.if_();
          c.lget(L_M); c.i32c(1); c.u8(OP.I32_SUB); c.lset(L_TMPI);
          emitStoreB(c, di, inReg, L_TMPI, () => c.lget(L_T1));
          emitStoreK(c, ai, () => c.lget(L_T1));
          c.end();
          break;
        case 'BSH':
          emitLoadK(c, bi); c.lset(L_T0);
          emitLoadK(c, bi + 1); c.lset(L_T1);
          emitLoop(c, inReg, () => {
            emitLoadB(c, im & 15, inReg, L_I); c.lset(L_T2);
            c.lget(L_T2); c.f64c(0.5); c.u8(OP.F64_GT);
            c.lget(L_T1); c.f64c(0.5); c.u8(OP.F64_GT); c.u8(OP.I32_EQZ);
            c.u8(OP.I32_AND);
            c.if_(); emitLoadB(c, ai, inReg, L_I); c.lset(L_T0); c.end();
            c.lget(L_T2); c.lset(L_T1);
            emitStoreB(c, di, inReg, L_I, () => c.lget(L_T0));
          });
          emitStoreK(c, bi, () => c.lget(L_T0));
          emitStoreK(c, bi + 1, () => c.lget(L_T1));
          break;
        case 'BQ': case 'BQGATE': {
          const isGate = nm === 'BQGATE';
          const ch = isGate ? (im >> 4) : (im !== 0 ? 1 : 0);
          const qBase = Q_OFF + bi * 72;
          const z1Off = qBase + 40 + ch * 8, z2Off = qBase + 56 + ch * 8;
          c.i32c(qBase); c.loadF64(0); c.lset(L_T2);  // b0
          c.i32c(qBase); c.loadF64(8); c.lset(L_T3);  // b1
          c.i32c(qBase); c.loadF64(16); c.lset(L_T4); // b2
          c.i32c(qBase); c.loadF64(24); c.lset(L_T5); // a1
          c.i32c(qBase); c.loadF64(32); c.lset(L_T6); // a2
          c.i32c(z1Off); c.loadF64(0); c.lset(L_T0);  // z1
          c.i32c(z2Off); c.loadF64(0); c.lset(L_T1);  // z2
          emitLoop(c, inReg, () => {
            if (isGate) {
              emitLoadB(c, im & 15, inReg, L_I); c.f64c(0); c.u8(OP.F64_GT); c.if_();
            }
            // x = f32(a[i]); y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; d[i] = f32(y)
            emitLoadB(c, ai, inReg, L_I); c.u8(OP.F32_DEMOTE_F64); c.u8(OP.F64_PROMOTE_F32); c.lset(L_T7);
            c.lget(L_T2); c.lget(L_T7); c.u8(OP.F64_MUL); c.lget(L_T0); c.u8(OP.F64_ADD); c.lset(L_T8); // y
            c.lget(L_T3); c.lget(L_T7); c.u8(OP.F64_MUL);
            c.lget(L_T5); c.lget(L_T8); c.u8(OP.F64_MUL); c.u8(OP.F64_SUB);
            c.lget(L_T1); c.u8(OP.F64_ADD); c.lset(L_T0); // z1
            c.lget(L_T4); c.lget(L_T7); c.u8(OP.F64_MUL);
            c.lget(L_T6); c.lget(L_T8); c.u8(OP.F64_MUL); c.u8(OP.F64_SUB); c.lset(L_T1); // z2
            emitStoreB(c, di, inReg, L_I, () => { c.lget(L_T8); c.u8(OP.F32_DEMOTE_F64); c.u8(OP.F64_PROMOTE_F32); });
            if (isGate) {
              c.else_();
              emitStoreB(c, di, inReg, L_I, () => emitLoadB(c, ai, inReg, L_I));
              c.end();
            }
          });
          c.i32c(z1Off); c.lget(L_T0); c.storeF64(0);
          c.i32c(z2Off); c.lget(L_T1); c.storeF64(0);
          break;
        }
        case 'DTAP':
          emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => {
            c.i32c(bi); emitLoadB(c, ai, inReg, L_I); if (inReg) c.i32c(0); else c.lget(L_I); c.call(FN_TAP);
          }));
          break;
        case 'DCUBIC':
          emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => {
            c.i32c(bi); emitLoadB(c, ai, inReg, L_I); if (inReg) c.i32c(0); else c.lget(L_I); c.call(FN_CUBIC);
          }));
          break;
        case 'DWRITE':
          emitLoop(c, inReg, () => {
            c.i32c(di); emitLoadB(c, ai, inReg, L_I); c.call(FN_LINE_WRITE);
          });
          break;
        case 'DLOOP': {
          const line = im & 3, dlReg = (im >> 4) & 15, tapOut = (im >> 8) & 1;
          emitLoadK(c, bi); c.lset(L_T0); // z
          emitLoadK(c, bi + 1); c.lset(L_T1); // fb
          c.f64c(1); emitLoadK(c, bi + 2); c.u8(OP.F64_SUB); c.lset(L_T2); // dm = 1 - damp
          emitLoop(c, inReg, () => {
            c.i32c(line); emitLoadB(c, dlReg, inReg, L_I); c.i32c(0); c.call(FN_TAP); c.lset(L_T3); // t
            c.lget(L_T0); c.lget(L_T3); c.lget(L_T0); c.u8(OP.F64_SUB); c.lget(L_T2); c.u8(OP.F64_MUL); c.u8(OP.F64_ADD); c.lset(L_T0); // z
            emitLoadB(c, ai, inReg, L_I); c.lget(L_T1); c.lget(L_T0); c.u8(OP.F64_MUL); c.u8(OP.F64_ADD); c.lset(L_T4); // v
            c.i32c(line); c.lget(L_T4); c.call(FN_LINE_WRITE);
            emitStoreB(c, di, inReg, L_I, () => c.lget(tapOut ? L_T3 : L_T4));
          });
          c.lget(L_T0); c.u8(OP.F64_ABS); c.f64c(1e-30); c.u8(OP.F64_LT); c.if_(); c.f64c(0); c.lset(L_T0); c.end();
          emitStoreK(c, bi, () => c.lget(L_T0));
          break;
        }
        case 'BSVF': {
          const hzReg = im & 15, rsReg = (im >> 4) & 15, mode = (im >> 8) & 7, clean = (im >> 11) & 1;
          const co = CACHE_OFF + (cacheAt[idx] ?? 0);
          c.i32c(co); c.lset(L_COFF);
          emitLoadK(c, bi); c.lset(L_T0); // s0
          emitLoadK(c, bi + 1); c.lset(L_T1); // s1
          c.emitF64Clamp(() => emitLoadK(c, bi + 2), () => c.f64c(0), () => c.f64c(1), L_T2, L_T3, L_T4); c.lset(L_T2); // sh
          // mg = 1 / (sh > 0.5 ? sh : 1 - sh)
          c.f64c(1); c.lget(L_T2); c.f64c(1); c.lget(L_T2); c.u8(OP.F64_SUB); c.lget(L_T2); c.f64c(0.5); c.u8(OP.F64_GT); c.select(); c.u8(OP.F64_DIV); c.lset(L_T3); // mg
          emitLoop(c, inReg, () => {
            emitLoadB(c, hzReg, inReg, L_I); c.lset(L_T4); // f
            emitLoadB(c, rsReg, inReg, L_I); c.lset(L_T5); // r
            // if (!(f == c[0] && r == c[1] && sr == c[2]))
            c.lget(L_T4); c.lget(L_COFF); c.loadF64(0); c.u8(OP.F64_EQ);
            c.lget(L_T5); c.lget(L_COFF); c.loadF64(8); c.u8(OP.F64_EQ); c.u8(OP.I32_AND);
            c.gget(G_SRATE); c.lget(L_COFF); c.loadF64(16); c.u8(OP.F64_EQ); c.u8(OP.I32_AND);
            c.u8(OP.I32_EQZ);
            c.if_();
            c.lget(L_COFF); c.lget(L_T4); c.storeF64(0);
            c.lget(L_COFF); c.lget(L_T5); c.storeF64(8);
            c.lget(L_COFF); c.gget(G_SRATE); c.storeF64(16);
            // f clamped to [0.0001*sr, 0.45*sr]
            c.lget(L_T4); c.gget(G_SRATE); c.f64c(0.0001); c.u8(OP.F64_MUL); c.ltee(L_T6); c.u8(OP.F64_GE); c.u8(OP.I32_EQZ);
            c.if_(); c.lget(L_T6); c.lset(L_T4);
            c.else_(); c.lget(L_T4); c.gget(G_SRATE); c.f64c(0.45); c.u8(OP.F64_MUL); c.ltee(L_T6); c.u8(OP.F64_GT); c.if_(); c.lget(L_T6); c.lset(L_T4); c.end(); c.end();
            // g = tanP(f * PI / sr)
            c.lget(L_T4); c.f64c(RPI); c.u8(OP.F64_MUL); c.gget(G_SRATE); c.u8(OP.F64_DIV); c.call(FN_TANP); c.lset(L_T6); // g
            // kk = 2 - 1.9 * unit(r)
            c.f64c(2); c.f64c(1.9);
            c.lget(L_T5); c.f64c(0); c.u8(OP.F64_GE); c.if_(T_F64);
            c.lget(L_T5); c.f64c(1); c.u8(OP.F64_GT); c.if_(T_F64); c.f64c(1); c.else_(); c.lget(L_T5); c.end();
            c.else_(); c.f64c(0); c.end();
            c.u8(OP.F64_MUL); c.u8(OP.F64_SUB); c.lset(L_T7); // kk
            // a1 = 1 / (1 + g * (g + kk))
            c.f64c(1); c.f64c(1); c.lget(L_T6); c.lget(L_T6); c.lget(L_T7); c.u8(OP.F64_ADD); c.u8(OP.F64_MUL); c.u8(OP.F64_ADD); c.u8(OP.F64_DIV); c.lset(L_T8); // a1
            c.lget(L_COFF); c.lget(L_T8); c.storeF64(24);
            c.lget(L_COFF); c.lget(L_T6); c.lget(L_T8); c.u8(OP.F64_MUL); c.ltee(L_T8); c.storeF64(32); // a2
            c.lget(L_COFF); c.lget(L_T6); c.lget(L_T8); c.u8(OP.F64_MUL); c.storeF64(40); // a3
            c.lget(L_COFF); c.lget(L_T7); c.storeF64(48); // kk
            c.end();
            // x = a[i]; v3 = x - s1; v1 = a1*s0 + a2*v3; v2 = s1 + a2*s0 + a3*v3
            emitLoadB(c, ai, inReg, L_I); c.lset(L_T4); // x
            c.lget(L_T4); c.lget(L_T1); c.u8(OP.F64_SUB); c.lset(L_T5); // v3
            c.lget(L_COFF); c.loadF64(24); c.lget(L_T0); c.u8(OP.F64_MUL);
            c.lget(L_COFF); c.loadF64(32); c.lget(L_T5); c.u8(OP.F64_MUL); c.u8(OP.F64_ADD); c.lset(L_T6); // v1 (bp)
            c.lget(L_T1);
            c.lget(L_COFF); c.loadF64(32); c.lget(L_T0); c.u8(OP.F64_MUL); c.u8(OP.F64_ADD);
            c.lget(L_COFF); c.loadF64(40); c.lget(L_T5); c.u8(OP.F64_MUL); c.u8(OP.F64_ADD); c.lset(L_T7); // v2 (lp)
            // s0 update
            c.f64c(2); c.lget(L_T6); c.u8(OP.F64_MUL); c.lget(L_T0); c.u8(OP.F64_SUB); c.lset(L_T0);
            if (!clean) {
              // s0 = 2.5 * csatD(s0 * 0.4)
              c.lget(L_T0); c.f64c(0.4); c.u8(OP.F64_MUL); c.lset(L_T8);
              c.emitF64Clamp(() => c.lget(L_T8), () => c.f64c(-1.5), () => c.f64c(1.5), L_T5, L_T8, L_T0);
              c.ltee(L_T8);
              c.f64c(1); c.lget(L_T8); c.lget(L_T8); c.u8(OP.F64_MUL); c.f64c(4 / 27); c.u8(OP.F64_MUL); c.u8(OP.F64_SUB);
              c.u8(OP.F64_MUL); c.f64c(2.5); c.u8(OP.F64_MUL); c.lset(L_T0);
            }
            // s1 = 2 * v2 - s1
            c.f64c(2); c.lget(L_T7); c.u8(OP.F64_MUL); c.lget(L_T1); c.u8(OP.F64_SUB); c.lset(L_T1);
            // output
            emitStoreB(c, di, inReg, L_I, () => {
              if (mode === 0) c.lget(L_T7);
              else if (mode === 1) c.lget(L_T6);
              else if (mode === 2) { c.lget(L_T4); c.lget(L_COFF); c.loadF64(48); c.lget(L_T6); c.u8(OP.F64_MUL); c.u8(OP.F64_SUB); c.lget(L_T7); c.u8(OP.F64_SUB); }
              else if (mode === 3) { c.lget(L_T7); c.lget(L_T4); c.lget(L_COFF); c.loadF64(48); c.lget(L_T6); c.u8(OP.F64_MUL); c.u8(OP.F64_SUB); c.lget(L_T7); c.u8(OP.F64_SUB); c.u8(OP.F64_ADD); }
              else {
                // hp in T8
                c.lget(L_T4); c.lget(L_COFF); c.loadF64(48); c.lget(L_T6); c.u8(OP.F64_MUL); c.u8(OP.F64_SUB); c.lget(L_T7); c.u8(OP.F64_SUB); c.lset(L_T8);
                c.f64c(1); c.lget(L_T2); c.u8(OP.F64_SUB); c.lget(L_T7); c.u8(OP.F64_MUL);
                c.lget(L_T2); c.lget(L_T8); c.u8(OP.F64_MUL); c.u8(OP.F64_ADD);
                c.lget(L_T3); c.u8(OP.F64_MUL);
              }
            });
          });
          c.lget(L_T0); c.u8(OP.F64_ABS); c.f64c(1e-30); c.u8(OP.F64_LT); c.if_(); c.f64c(0); c.lset(L_T0); c.end();
          c.lget(L_T1); c.u8(OP.F64_ABS); c.f64c(1e-30); c.u8(OP.F64_LT); c.if_(); c.f64c(0); c.lset(L_T1); c.end();
          emitStoreK(c, bi, () => c.lget(L_T0));
          emitStoreK(c, bi + 1, () => c.lget(L_T1));
          break;
        }
        case 'BSIDE':
          emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => c.f64c(0)));
          break;
        case 'BRECV':
          emitLoop(c, inReg, () => emitStoreB(c, di, inReg, L_I, () => c.f64c(0)));
          break;
        case 'BSEND':
          break;
        case 'BCLOCK': {
          // nb = max(K[b], 1/16); go = running || im == 0; p0 = running ? pos16 + inc16*i0 : K[b+3]; st = go ? inc16 : 0
          c.emitF64Max(() => emitLoadK(c, bi), () => c.f64c(1 / 16), L_T0, L_T1); c.lset(L_T0); // nb
          c.f64c(4); c.lget(L_T0); c.u8(OP.F64_MUL); c.lset(L_T4); // 4 * nb
          if (im === 0) { c.i32c(1); } else { c.gget(G_RUN); } c.lset(L_TMPI); // go
          c.gget(G_RUN); c.if_(T_F64);
          c.lget(L_POS); c.lget(L_INC); c.lget(L_I0); c.u8(OP.F64_CONVERT_I32_S); c.u8(OP.F64_MUL); c.u8(OP.F64_ADD);
          c.else_(); emitLoadK(c, bi + 3); c.end(); c.lset(L_T1); // p0
          c.lget(L_TMPI); c.if_(T_F64); c.lget(L_INC); c.else_(); c.f64c(0); c.end(); c.lset(L_T2); // st
          emitLoop(c, inReg, () => {
            // cc = (p0 + st * i) / (4 * nb)
            c.lget(L_T1); c.lget(L_T2); c.lget(L_I); c.u8(OP.F64_CONVERT_I32_S); c.u8(OP.F64_MUL); c.u8(OP.F64_ADD);
            c.lget(L_T4); c.u8(OP.F64_DIV); c.lset(L_T3);
            emitStoreB(c, di, inReg, L_I, () => {
              if (im === 2) {
                c.gget(G_RUN); c.u8(OP.I32_EQZ); c.lget(L_T3); c.f64c(0); c.u8(OP.F64_LT); c.u8(OP.I32_OR);
                c.if_(T_F64); c.f64c(-1); c.else_(); c.lget(L_T3); c.lget(L_T3); c.u8(OP.F64_FLOOR); c.u8(OP.F64_SUB); c.end();
              } else {
                c.lget(L_T3); c.lget(L_T3); c.u8(OP.F64_FLOOR); c.u8(OP.F64_SUB);
              }
            });
          });
          // pos = p0 + st * (m - 1); K[b+1] = floor(pos / (4*nb)); K[b+2] = floor(pos / 4); K[b+3] = go ? pos + inc16 : pos
          c.lget(L_T1); c.lget(L_T2); c.lget(L_M); c.i32c(1); c.u8(OP.I32_SUB); c.u8(OP.F64_CONVERT_I32_S); c.u8(OP.F64_MUL); c.u8(OP.F64_ADD); c.lset(L_T5);
          emitStoreK(c, bi + 1, () => { c.lget(L_T5); c.lget(L_T4); c.u8(OP.F64_DIV); c.u8(OP.F64_FLOOR); });
          emitStoreK(c, bi + 2, () => { c.lget(L_T5); c.f64c(4); c.u8(OP.F64_DIV); c.u8(OP.F64_FLOOR); });
          emitStoreK(c, bi + 3, () => { c.lget(L_TMPI); c.if_(T_F64); c.lget(L_T5); c.lget(L_INC); c.u8(OP.F64_ADD); c.else_(); c.lget(L_T5); c.end(); });
          break;
        }
        default: break;
      }
      emitRoundF(c, nm, di, fl, inReg);
    };

    /** @type {[number, number][]} */
    const runLocals = useSimd ? [[7, T_I32], [9, T_F64], [3, T_V128]] : [[7, T_I32], [9, T_F64]];
    const fnRun = encodeFunc(runLocals, c => {
      // for (i0 = 0; i0 < n; i0 += CHUNK)
      c.i32c(0); c.lset(L_I0);
      c.block(); c.loop();
      c.lget(L_I0); c.lget(L_N); c.u8(OP.I32_GE_S); c.brIf(1);
      // m = min(CHUNK, n - i0)
      c.lget(L_N); c.lget(L_I0); c.u8(OP.I32_SUB); c.ltee(L_M);
      c.i32c(CHUNK); c.u8(OP.I32_GT_S); c.if_(); c.i32c(CHUNK); c.lset(L_M); c.end();
      // Load knobs P1..P4 -> K[0..3], P5..P16 -> K[128..139]
      for (let q = 0; q < NKNOB; ++q) {
        const destK = q < 4 ? q : KP5 + q - 4;
        emitStoreK(c, destK, () => {
          c.emitF64Clamp(() => { c.i32c(KNOB_OFF + q * 4); c.loadF32(0); c.u8(OP.F64_PROMOTE_F32); }, () => c.f64c(0), () => c.f64c(100), L_T0, L_T1, L_T2);
          c.u8(OP.F32_DEMOTE_F64); c.f32c(100); c.u8(OP.F32_DIV); c.u8(OP.F64_PROMOTE_F32);
        });
      }
      // K[4] = srate, K[5] = bpm, K[6] = 1/srate, K[7] = pos16 + inc16 * i0
      emitStoreK(c, 4, () => c.gget(G_SRATE));
      emitStoreK(c, 5, () => c.lget(L_BPM));
      emitStoreK(c, 6, () => { c.f64c(1); c.gget(G_SRATE); c.u8(OP.F64_DIV); });
      emitStoreK(c, 7, () => { c.lget(L_POS); c.lget(L_INC); c.lget(L_I0); c.u8(OP.F64_CONVERT_I32_S); c.u8(OP.F64_MUL); c.u8(OP.F64_ADD); });
      // Copy input floats -> B[0], B[1]
      emitLoop(c, false, () => {
        emitStoreB(c, 0, false, L_I, () => {
          c.i32c(INL_OFF); c.lget(L_I0); c.lget(L_I); c.u8(OP.I32_ADD); c.i32c(2); c.u8(OP.I32_SHL); c.u8(OP.I32_ADD); c.loadF32(0); c.u8(OP.F64_PROMOTE_F32);
        });
        emitStoreB(c, 1, false, L_I, () => {
          c.i32c(INR_OFF); c.lget(L_I0); c.lget(L_I); c.u8(OP.I32_ADD); c.i32c(2); c.u8(OP.I32_SHL); c.u8(OP.I32_ADD); c.loadF32(0); c.u8(OP.F64_PROMOTE_F32);
        });
      });
      // Execute instructions
      for (let ci = 0; ci < code.length; ++ci) {
        if (code[ci]?.[0] === 'SAMPLE') {
          const rg = regions[ci];
          if (!rg) continue;
          c.i32c(0); c.lset(L_I);
          c.block(); c.loop();
          c.lget(L_I); c.lget(L_M); c.u8(OP.I32_GE_S); c.brIf(1);
          for (const r of rg.in) emitStoreB(c, r, true, L_I, () => emitLoadB(c, r, false, L_I));
          for (let cj = ci + 1; cj < rg.end; ++cj) emitIns(c, cj, true);
          for (const r of rg.out) emitStoreB(c, r, false, L_I, () => emitLoadB(c, r, true, L_I));
          c.lget(L_I); c.i32c(1); c.u8(OP.I32_ADD); c.lset(L_I);
          c.br(0); c.end(); c.end();
          ci = rg.end;
          continue;
        }
        emitIns(c, ci, false);
      }
      // Copy B[0], B[1] -> outL, outR (float32)
      emitLoop(c, false, () => {
        c.i32c(OUTL_OFF); c.lget(L_I0); c.lget(L_I); c.u8(OP.I32_ADD); c.i32c(2); c.u8(OP.I32_SHL); c.u8(OP.I32_ADD);
        emitLoadB(c, 0, false, L_I); c.u8(OP.F32_DEMOTE_F64); c.storeF32(0);
        c.i32c(OUTR_OFF); c.lget(L_I0); c.lget(L_I); c.u8(OP.I32_ADD); c.i32c(2); c.u8(OP.I32_SHL); c.u8(OP.I32_ADD);
        emitLoadB(c, 1, false, L_I); c.u8(OP.F32_DEMOTE_F64); c.storeF32(0);
      });
      // tick = (tick + m) & 7
      c.gget(G_TICK); c.lget(L_M); c.u8(OP.I32_ADD); c.i32c(7); c.u8(OP.I32_AND); c.gset(G_TICK);
      // i0 += CHUNK
      c.lget(L_I0); c.i32c(CHUNK); c.u8(OP.I32_ADD); c.lset(L_I0);
      c.br(0); c.end(); c.end();
      // NaN/Inf sanitization every CHUNK samples
      c.gget(G_SINCE); c.lget(L_N); c.u8(OP.I32_ADD); c.ltee(L_TMPI); c.gset(G_SINCE);
      c.lget(L_TMPI); c.i32c(CHUNK); c.u8(OP.I32_GE_S); c.if_();
      c.i32c(0); c.gset(G_SINCE);
      const isInput = mc.isInput;
      for (let r = KIN; r < NK; ++r) {
        if (!kWritten[r] || isInput(r)) continue;
        emitLoadK(c, r); c.ltee(L_T0); c.lget(L_T0); c.u8(OP.F64_SUB); c.f64c(0); c.u8(OP.F64_NE);
        c.if_(); emitStoreK(c, r, () => c.f64c(0)); c.end();
      }
      for (let q = 0; q < NBQ; ++q) {
        if (!qused[q]) continue;
        const qb = Q_OFF + q * 72;
        c.i32c(qb); c.loadF64(40);
        c.i32c(qb); c.loadF64(48); c.u8(OP.F64_ADD);
        c.i32c(qb); c.loadF64(56); c.u8(OP.F64_ADD);
        c.i32c(qb); c.loadF64(64); c.u8(OP.F64_ADD);
        c.ltee(L_T0); c.lget(L_T0); c.u8(OP.F64_SUB); c.f64c(0); c.u8(OP.F64_NE);
        c.if_();
        c.i32c(qb); c.f64c(0); c.storeF64(40);
        c.i32c(qb); c.f64c(0); c.storeF64(48);
        c.i32c(qb); c.f64c(0); c.storeF64(56);
        c.i32c(qb); c.f64c(0); c.storeF64(64);
        c.end();
      }
      if (hasRegion) {
        for (let r = 0; r < NBUF; ++r) {
          emitLoadB(c, r, true, L_I); c.ltee(L_T0); c.lget(L_T0); c.u8(OP.F64_SUB); c.f64c(0); c.u8(OP.F64_NE);
          c.if_(); emitStoreB(c, r, true, L_I, () => c.f64c(0)); c.end();
        }
      }
      c.end();
    });

    const bodies = [fnRun, fnReset, fnDesign, fnLineWrite, fnTap, fnCubic, fnTanhF32, fnSat3F32, fnSin2pi, fnRoundAway, fnBfn, fnTanP];
    /** @type {number[]} */
    const codeBody = [];
    uleb(codeBody, bodies.length);
    for (const bd of bodies) for (const byte of bd) codeBody.push(byte);

    const wasm = [0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00];
    const pushSec = (/** @type {number[]} */ s) => { for (const byte of s) wasm.push(byte); };
    pushSec(section(1, typeBody));
    pushSec(section(2, impBody));
    pushSec(section(3, fnBody));
    pushSec(section(5, memBody));
    pushSec(section(6, globBody));
    pushSec(section(7, expBody));
    pushSec(section(10, codeBody));
    pushSec(section(11, dataBody));

    const bytes = new Uint8Array(wasm);
    /** @type {WasmLayout} */
    const layout = { KNOB_OFF, INL_OFF, INR_OFF, OUTL_OFF, OUTR_OFF, IO_CAP, simd: useSimd };
    layouts.set(bytes, layout);
    // Attach layout metadata on non-enumerable prop for compile()
    Object.defineProperty(bytes, '_layout', { value: layout, enumerable: false });
    return bytes;
  }

  /** @param {Partial<MicroProg>} prog @param {number} [sr] @param {{ simd?: boolean, hz?: number }} [opts] @returns {MicroWasmInstance} */
  function compile(prog, sr, opts) {
    const srate = sr != null && sr > 0 ? +sr : 48000;
    if (MC && opts && opts.hz) prog = MC.atRate(prog, opts.hz); // (its times, read at the real rate)
    const reqSimd = !!(opts && opts.simd);
    let useSimd = reqSimd;
    let wasmBytes = emit(prog, { srate, simd: useSimd });
    if (useSimd && !WebAssembly.validate(wasmBytes)) {
      useSimd = false;
      wasmBytes = emit(prog, { srate, simd: false });
    }
    const mod = new WebAssembly.Module(wasmBytes);
    const inst = new WebAssembly.Instance(mod, makeImports());
    const exMem = Reflect.get(inst.exports, 'memory');
    const exRun = Reflect.get(inst.exports, 'run');
    const exReset = Reflect.get(inst.exports, 'reset');
    if (!(exMem instanceof WebAssembly.Memory) || typeof exRun !== 'function' || typeof exReset !== 'function') {
      throw new Error('S88MicroWasm: missing exports');
    }
    const lay = layouts.get(wasmBytes);
    if (!lay) throw new Error('S88MicroWasm: missing layout');
    let memBuf = exMem.buffer;
    let f32 = new Float32Array(memBuf);
    const syncMem = () => { if (exMem.buffer !== memBuf) { memBuf = exMem.buffer; f32 = new Float32Array(memBuf); } };
    exReset();
    const knobBase = lay.KNOB_OFF >> 2;
    const inLBase = lay.INL_OFF >> 2, inRBase = lay.INR_OFF >> 2;
    const outLBase = lay.OUTL_OFF >> 2, outRBase = lay.OUTR_OFF >> 2;
    /** @type {MicroWasmInstance['run']} */
    const run = (inL, inR, outL, outR, n, knobs, bpm, pos16, inc16) => {
      syncMem();
      const total = n | 0;
      if (total <= 0) return;
      const tempo = bpm == null ? 120 : +bpm;
      const p0 = pos16 == null ? 0 : +pos16;
      const inc = inc16 == null ? 0 : +inc16;
      for (let q = 0; q < NKNOB; ++q) {
        const raw = knobs ? knobs[q] : undefined;
        const kv = raw != null ? +raw : (q >= 4 ? 50 : 0);
        f32[knobBase + q] = Math.fround(Number.isFinite(kv) ? kv : 0);
      }
      // Handle arbitrary n (including n > IO_CAP) and in-place buffers safely
      for (let off = 0; off < total; off += IO_CAP) {
        const len = Math.min(IO_CAP, total - off);
        for (let i = 0; i < len; ++i) {
          f32[inLBase + i] = inL ? Math.fround(Number(inL[off + i]) || 0) : 0;
          f32[inRBase + i] = inR ? Math.fround(Number(inR[off + i]) || 0) : 0;
        }
        exRun(len, tempo, p0 + inc * off, inc);
        if (outL) for (let i = 0; i < len; ++i) outL[off + i] = f32[outLBase + i] ?? 0;
        if (outR) for (let i = 0; i < len; ++i) outR[off + i] = f32[outRBase + i] ?? 0;
      }
    };
    return { run, reset: () => { exReset(); }, wasmBytes, simdUsed: useSimd };
  }

  window.S88MicroWasm = { canCompile, emit, compile, SUPPORTED_OPS: [...SUPPORTED_OPS] };
})();

