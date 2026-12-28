// S88Pix: the VSE-88's pixel microcode in the core (docs/STELLATE88.md 43.20): its instructions (src/vse88/Pix.h, in
// the same order: tests/vse88.test.mjs holds the two together), the verifier and price (as Pix.cpp's), an interpreter
// (every pixel as the chip gets it: DESIGN's preview and the tests), and the compiler from a graph of nodes (VIDEO
// EFFECT DESIGN's and WIPE DESIGN's patch) to a program. No drawing, no chip: a graph in, a program (data) out.
'use strict';
(function () {
  // name, what imm is ('-' none, 'n' a number, 'in' an input, 's' a shift, 'r' a register, 'w' a ROM wipe)
  const OPS = /** @type {[string, string][]} */ ([
    ['CONST', 'n'], ['IN', 'in'], ['ADD', '-'], ['SUB', '-'], ['MUL', '-'], ['MULS', '-'], ['DIV', '-'], ['MOD', '-'], ['AND', '-'], ['OR', '-'],
    ['XOR', '-'], ['SHL', 's'], ['SHR', 's'], ['SHRU', 's'], ['MIN', '-'], ['MAX', '-'], ['ABS', '-'], ['SIN', '-'], ['DIST', '-'], ['ANGLE', '-'],
    ['HASH', '-'], ['LT', '-'], ['SEL', 'r'], ['READ', '-'], ['WIPE', 'w'], ['BOX2', '-'], ['ROLL', 'draw'], ['AVG', '-'], ['HASHLOW', '-'], ['FIT', '-'], ['HASHMOD', 'limit'], ['RAMP', 'ramp']]);
  const IDX = Object.fromEntries(OPS.map((o, i) => [o[0], i]));
  const INS = ['X', 'Y', 'T', 'NOTE', 'SPEED', 'W', 'H', 'SEED', 'K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7', 'K8'];
  const KINDS = ['GEN', 'FX', 'WIPE'];
  const REGS = 16, MAX = 64;
  // the palettes a USER source may name (Vse88.cpp namedPalette; 0 the seed's own)
  const PALETTES = ['OWN'];
  const stops=/** @type {number[][]} */ ([]);
  /** Loaded from libraries/palettes.spl before compiling the first picture.
   * @param {string[][]} rows */
  function loadPalettes(rows) {
    if (!Array.isArray(rows) || rows.length!==8) throw Error(S88L10n.t('ui-micro-pix-supply-eight-video-palettes-error'));
    const names=new Set(['OWN']);
    for (const row of rows) {
      if (!Array.isArray(row) || row.length!==5 || row.some(v=>typeof v!=='string') ||
          !/^[A-Z]{1,12}$/.test(row[0]) || names.has(row[0]) || row.slice(1).some(v=>!/^[0-9A-F]{3}$/.test(v)))
        throw Error(S88L10n.t('ui-micro-pix-each-palette-needs-a-unique-uppercase-error'));
      names.add(row[0]);
    }
    PALETTES.splice(0,PALETTES.length,...names);
    stops.splice(0,stops.length,...rows.map(row=>row.slice(1).map(v=>parseInt(v,16))));
  }

  // ---- the arithmetic, as Pix.cpp's (32-bit, wrapping; a division by zero 0; MOD floored)
  const sin8 = (/** @type {number} */ ph) => { const p = ph & 255, h = p & 127; let v = (h * (128 - h)) >> 5; if (v > 127) v = 127; return p < 128 ? v : -v; };
  const isqrt = (/** @type {number} */ v) => { let r = 0; for (let b = 1 << 28; b; b >>= 2) { if (v >= r + b) { v -= r + b; r = (r >> 1) + b; } else r >>= 1; } return r; };
  const angle = (/** @type {number} */ dx, /** @type {number} */ dy) => {
    if (dx === 0 && dy === 0) return 0;
    const ax = Math.abs(dx), ay = Math.abs(dy), oct = ax >= ay ? Math.trunc(32 * ay / ax) : 64 - Math.trunc(32 * ax / ay);
    return (dx >= 0 ? (dy < 0 ? 64 - oct : 64 + oct) : (dy >= 0 ? 192 - oct : 192 + oct)) & 255;
  };
  // Same integer rounding as namedPalette and smoothPalette in Vse88.cpp.
  /** @param {number} id @param {number} seed */
  function palette(id,seed) {
    const row=stops[id-1], colours=new Uint16Array(256);
    if (id && !row) throw Error(S88L10n.t('ui-micro-pix-no-such-video-palette-error'));
    if (!row) {
      let state=seed||1;
      for (const shift of [8,4,0]) {
        state^=state<<13; state^=state>>>17; state^=state<<5;
        for (let i=0;i<256;i++) colours[i]|=(8+Math.trunc(sin8(i+state)/16))<<shift;
      }
    } else for (let i=0;i<128;i++) {
      const u=i*2, seg=Math.floor(u/86), fr=u%86;
      for (const shift of [8,4,0]) {
        const a=(row[seg]>>shift)&15, b=(row[seg+1]>>shift)&15;
        colours[i]|=Math.floor((a*(85-fr)+b*fr)/85)<<shift;
      }
      colours[255-i]=colours[i];
    }
    // The display expands each four-bit gun to five bits before RGBA output.
    return Array.from(colours,c=>[8,4,0].map(shift=>{
      const gun=(c>>shift)&15, wide=(gun<<1)|(gun>>3);
      return (wide<<3)|(wide>>2);
    }));
  }
  const hash = (/** @type {number} */ x, /** @type {number} */ y) => {
    let h = (Math.imul(x, 0x9E3779B1) ^ Math.imul((y + 0x7F4A7C15) | 0, 0x85EBCA77)) >>> 0;
    h = (h ^ (h >>> 15)) >>> 0; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h = (h ^ (h >>> 12)) >>> 0;
    return h;
  };
  const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => v < lo ? lo : v > hi ? hi : v;

  /** a program checked, as Pix.cpp's pixVerify: { ok, cost, error } */
  function verify(/** @type {any} */ p, /** @type {number} */ wipes = 1e9) {
    const fail = (/** @type {string} */ e) => ({ ok: false, cost: 0, error: e });
    if (!p || !Array.isArray(p.px)) return fail(S88L10n.t('ui-micro-pix-not-a-picture-program-error'));
    const kind = KINDS.indexOf(p.kind), code = p.px;
    if (p.black != null && (typeof p.black !== 'boolean' || (p.black && kind !== 0))) return fail(S88L10n.t('ui-micro-pix-only-a-source-can-reserve-black-error'));
    if (kind < 0) return fail(S88L10n.t('ui-micro-pix-no-such-kind-error'));
    if (!code.length) return fail(S88L10n.t('ui-micro-pix-no-instructions-error'));
    if (code.length > MAX) return fail(S88L10n.t('ui-micro-pix-more-than-64-instructions-error'));
    if (!(Number.isInteger(p.pal || 0) && (p.pal || 0) >= 0 && (p.pal || 0) <= 8)) return fail(S88L10n.t('ui-micro-pix-no-such-palette-error'));
    for (let i = 0; i < code.length; ++i) {
      const [op, d, a, b, imm = 0] = code[i], at = 'STEP ' + (i + 1) + ': ';
      if (!OPS[op]) return fail(S88L10n.t('ui-micro-pix-at-no-such-instruction-error', { at: String(at) }));
      if (![d, a, b].every(r => Number.isInteger(r) && r >= 0 && r < REGS)) return fail(S88L10n.t('ui-micro-pix-at-no-such-register-error', { at: String(at) }));
      if (!Number.isInteger(imm) || imm !== (imm | 0)) return fail(S88L10n.t('ui-micro-pix-at-a-number-out-of-range-error', { at: String(at) }));
      const k = OPS[op][1];
      if (op === IDX.FIT && (kind !== 2 || d !== 0 || i !== code.length-1)) return fail(S88L10n.t('ui-micro-pix-at-fit-must-end-a-wipe-error', { at: String(at) }));
      if (k === 'limit' && (imm < 1 || imm > 1000000)) return fail(S88L10n.t('ui-micro-pix-at-hashmod-needs-a-limit-of-error', { at: String(at) }));
      if (k === 'draw' && (imm < 1 || imm > 8 || kind === 2)) return fail(S88L10n.t('ui-micro-pix-at-roll-needs-draw-1-to-error', { at: String(at) }));
      if (k === 'in') {
        if (imm < 0 || imm >= INS.length) return fail(S88L10n.t('ui-micro-pix-at-no-such-input-error', { at: String(at) }));
        if (kind === 2 && !['X', 'Y', 'W', 'H'].includes(INS[imm])) return fail(S88L10n.t('ui-micro-pix-at-a-wipe-reads-the-pixel-error', { at: String(at) }));
      }
      if (k === 's' && (imm < 0 || imm > 31)) return fail(S88L10n.t('ui-micro-pix-at-a-shift-of-0-to-error', { at: String(at) }));
      if (k === 'r' && (imm < 0 || imm >= REGS)) return fail(S88L10n.t('ui-micro-pix-at-no-such-register-error', { at: String(at) }));
      if (OPS[op][0] === 'BOX2' && (d !== 0 || i !== code.length-1)) return fail(S88L10n.t('ui-micro-pix-at-connect-box2-directly-to-out-error', { at: String(at) }));
      if ((OPS[op][0] === 'READ' || OPS[op][0] === 'BOX2') && kind !== 1) return fail(S88L10n.t('ui-micro-pix-at-only-an-effect-reads-the-error', { at: String(at) }));
      if (k === 'w' && (imm < 0 || imm >= wipes)) return fail(S88L10n.t('ui-micro-pix-at-no-such-wipe-error', { at: String(at) }));
    }
    return { ok: true, cost: cost(p), error: '' };
  }
  /** cycles a pixel: four instructions a cycle, rounded up */
  // Match Pix.cpp. Track X and Y dependencies through register reuse.
  // Frame, row and column work together reserve one instruction per pixel.
  const schedule = (/** @type {any} */ p, detail = false) => {
    const steps = /** @type {{scope:string,sources:number[]}[]} */ ([]);
    const last = detail ? new Int16Array(REGS).fill(-1) : null;
    const reg = new Uint8Array(REGS);
    let hot = 0, setup = 0;
    for (const [op,d,a,b,k=0] of p?.px || []) {
      let dep = reg[a] | reg[b], count = 2;
      switch (op) {
        case IDX.CONST: count = 0; dep = 0; break;
        case IDX.IN: count = 0; dep = k === 0 ? 1 : k === 1 ? 2 : 0; break;
        case IDX.WIPE: count = 0; dep = 3; break;
        case IDX.SHL: case IDX.SHR: case IDX.SHRU: case IDX.ABS: case IDX.SIN: case IDX.FIT: case IDX.RAMP: case IDX.ROLL: count = 1; dep = reg[a]; break;
        case IDX.SEL: count = 3; dep |= reg[k]; break;
      }
      if (last) {
        const inputs = count === 3 ? [k,a,b] : [a,b].slice(0,count);
        const sources = [...new Set(inputs.map(r=>last[r]).filter(i=>i>=0))];
        last[d] = steps.length;
        steps.push({scope:['FRAME','COL','ROW','PIXEL'][dep],sources});
      }
      reg[d] = dep;
      if (dep === 3) hot += op === IDX.BOX2 ? 4 : 1;
      else setup = 1;
    }
    return {steps, cost:Math.max(1, Math.ceil((hot + setup) / 4))};
  };
  const cost = (/** @type {any} */ p) => schedule(p).cost;
  /** the chip's integers: [kind, pal (bit 4 reserves black), n, n x (op, d, a, b, imm)] (S88Vse.prog) */
  const encode = (/** @type {any} */ p) => [KINDS.indexOf(p.kind), (p.pal || 0) | (p.black ? 16 : 0), p.px.length].concat(...p.px.map((/** @type {number[]} */ q) => [q[0], q[1], q[2], q[3], q[4] || 0]));

  /**
   * One pixel, as the chip's pixRun. ctx: { t, note, speed, seed, k (8 settings), w, h, src(x, y) (READ: the picture's
   * index there, in range), wipe(id, x, y) (WIPE: the ROM's ramp) }
   */
  function run(/** @type {any} */ p, /** @type {any} */ c, /** @type {number} */ x, /** @type {number} */ y) {
    const value=raw(p,c,x,y);
    if (p.px[p.px.length-1]?.[0]!==IDX.FIT) return value;
    const w=c.w||320, h=c.h||200;
    let range=ranges.get(p.px);
    if (!range || range.w!==w || range.h!==h || range.wipe!==c.wipe) {
      let lo=Infinity, hi=-Infinity;
      for (let j=0;j<h;j++) for (let i=0;i<w;i++) {
        const n=raw(p,c,i,j);
        lo=Math.min(lo,n); hi=Math.max(hi,n);
      }
      range={lo,hi,w,h,wipe:c.wipe};
      ranges.set(p.px,range);
    }
    return range.lo===range.hi ? 0 : Math.trunc((value-range.lo)*255/(range.hi-range.lo));
  }
  const ranges = new WeakMap();
  function raw(/** @type {any} */ p, /** @type {any} */ c, /** @type {number} */ x, /** @type {number} */ y) {
    const R = new Int32Array(REGS), W = c.w || 320, H = c.h || 200;
    for (const q of p.px) {
      const op = q[0], a = R[q[2]], b = R[q[3]], imm = q[4] || 0;
      let v = 0;
      switch (OPS[op][0]) {
        case 'CONST': v = imm; break;
        case 'IN': v = [x, y, c.t | 0, c.note == null ? -1 : c.note, c.speed == null ? 64 : c.speed, W, H, (c.seed == null ? 1 : c.seed) & 0x7FFFFFFF][imm]; if (imm >= 8) v = c.k ? c.k[imm - 8] | 0 : 0; break;
        case 'ROLL': {
          let state = (c.seed >>> 0) || 1;
          for (let i = 0; i < imm; i++) { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; }
          v = a > 0 ? (state >>> 0) % a : 0;
          break;
        }
        case 'AVG': v = Math.trunc((a + b) / 2) | 0; break;
        case 'ADD': v = (a + b) | 0; break;
        case 'SUB': v = (a - b) | 0; break;
        case 'MUL': v = Math.imul(a, b); break;
        case 'MULS': v = Number((BigInt(a) * BigInt(b)) >> 8n) | 0; break;
        case 'DIV': v = b === 0 ? 0 : b === -1 ? (-a) | 0 : Math.trunc(a / b) | 0; break;
        case 'MOD': if (b === 0 || b === -1) v = 0; else { v = a % b; if (v !== 0 && ((v < 0) !== (b < 0))) v += b; } break;
        case 'AND': v = a & b; break;
        case 'OR': v = a | b; break;
        case 'XOR': v = a ^ b; break;
        case 'SHL': v = a << imm; break;
        case 'SHR': v = a >> imm; break;
        case 'SHRU': v = (a >>> imm) | 0; break;
        case 'MIN': v = Math.min(a, b); break;
        case 'MAX': v = Math.max(a, b); break;
        case 'ABS': v = a < 0 ? (-a) | 0 : a; break;
        case 'SIN': v = sin8(a & 255); break;
        case 'DIST': { const dx = clamp(a, -23170, 23170), dy = clamp(b, -23170, 23170); v = isqrt(dx * dx + dy * dy); break; }
        case 'ANGLE': v = angle(clamp(a, -65535, 65535), clamp(b, -65535, 65535)); break;
        case 'HASH': v = hash(a, b) >>> 24; break;
        case 'FIT': return a;
        case 'RAMP': {
          const start=imm&255, length=((imm>>>8)&255)+1, rise=imm>>16;
          v=Math.trunc(clamp(a-start,0,length)*rise/length)|0; break;
        }
        case 'HASHMOD': v = hash(a,b) % imm; break;
        case 'HASHLOW': v = hash(a, b) & 255; break;
        case 'LT': v = a < b ? 1 : 0; break;
        case 'SEL': v = R[imm] ? a : b; break;
        case 'READ': v = c.src && a >= 0 && a < W && b >= 0 && b < H ? c.src(a, b) : 0; break;
        case 'BOX2':
          for (let j=0; j<4; j++) {
            const sx=a+(j&1), sy=b+(j>>1);
            if (c.src && sx>=0 && sx<W && sy>=0 && sy<H) v |= (c.src(sx,sy)&255) << (8*j);
          }
          break;
        case 'WIPE': v = c.wipe ? c.wipe(imm, x, y) | 0 : 0; break;
      }
      R[q[1]] = v;
    }
    return R[0];
  }

  /** the program, one line a step: what each register becomes */
  function listing(/** @type {any} */ p) {
    if (!p || !Array.isArray(p.px)) return [];
    const r = (/** @type {number} */ i) => 'R' + i;
    const SYM = /** @type {Record<string, string>} */ ({ ADD: '+', SUB: '-', MUL: 'x', DIV: '/', MOD: 'MOD', AND: 'AND', OR: 'OR', XOR: 'XOR', MIN: 'MIN', MAX: 'MAX', LT: '<' });
    return p.px.map((/** @type {number[]} */ q, /** @type {number} */ i) => {
      const [op, d, a, b, imm = 0] = q, nm = OPS[op] ? OPS[op][0] : '?';
      let e;
      if (nm === 'CONST') e = String(imm);
      else if (nm === 'IN') e = INS[imm] || '?';
      else if (SYM[nm]) e = r(a) + ' ' + SYM[nm] + ' ' + r(b);
      else if (nm === 'MULS') e = r(a) + ' x ' + r(b) + ' / 256';
      else if (nm === 'SHL' || nm === 'SHR' || nm === 'SHRU') e = r(a) + (nm === 'SHL' ? ' << ' : nm === 'SHR' ? ' >> ' : ' >>> ') + imm;
      else if (nm === 'SEL') e = 'R' + imm + ' ? ' + r(a) + ' : ' + r(b);
      else if (nm === 'ABS' || nm === 'SIN' || nm === 'FIT') e = nm + ' ' + r(a);
      else if (nm === 'RAMP') e = 'RAMP '+r(a)+' FROM '+(imm&255)+' FOR '+(((imm>>>8)&255)+1)+' BY '+(imm>>16);
      else if (nm === 'HASHMOD') e = 'HASH ' + r(a) + ', ' + r(b) + ' MOD ' + imm;
      else if (nm === 'ROLL') e = 'ROLL ' + imm + ', ' + r(a);
      else if (nm === 'WIPE') e = 'WIPE ' + imm;
      else e = nm + ' ' + r(a) + ', ' + r(b);
      return String(i + 1).padStart(2, ' ') + '  ' + r(d) + ' = ' + e;
    });
  }

  // ---- the nodes. Each has one output (v) but OUT; an input not wired takes the param of its name, or 0.
  /** @type {(group: string, ins: string[], about: string, params?: [string, number, number, number][]) => MicroNodeType} */
  const N = (group, ins, about, params = []) => ({ group, ins: ins.map(i => /** @type {[string, 'a']} */ ([i, 'a'])), outs: group === 'IO' ? [] : [['v', 'a']], params, about });
  const BIG = 1000000;
  const two = /** @type {[string, number, number, number][]} */ ([['a', 0, -BIG, BIG], ['b', 0, -BIG, BIG]]);
  const NODES = /** @type {Record<string, MicroNodeType>} */ ({
    OUT: N('IO', ['v'], S88L10n.t('ui-micro-pix-what-the-pixel-becomes-a-colour-about')),
    X: N('PIXEL', [], S88L10n.t('ui-micro-pix-the-pixel-s-column-0-at-about')),
    Y: N('PIXEL', [], S88L10n.t('ui-micro-pix-the-pixel-s-row-0-at-about')),
    WIDTH: N('PIXEL', [], S88L10n.t('ui-micro-pix-the-picture-s-width-320-or-about')),
    HEIGHT: N('PIXEL', [], S88L10n.t('ui-micro-pix-the-picture-s-height-200-or-about')),
    TIME: N('CHANNEL', [], S88L10n.t('ui-micro-pix-the-frame-periods-since-the-start-about')),
    NOTE: N('CHANNEL', [], S88L10n.t('ui-micro-pix-the-channel-s-last-note-1-about')),
    SPEED: N('CHANNEL', [], S88L10n.t('ui-micro-pix-the-channel-s-speed-64-is-about')),
    SEED: N('CHANNEL', [], S88L10n.t('ui-micro-pix-the-channel-s-seed-about')),
    SETTING: N('CHANNEL', [], S88L10n.t('ui-micro-pix-one-of-the-channel-s-eight-about'), [['k', 0, 0, 7]]),
    ROLL: N('CHANNEL', ['limit'], S88L10n.t('ui-micro-pix-draw-1-to-8-from-the-about'), [['limit', 256, 1, BIG], ['draw', 1, 1, 8]]),
    AVG: N('MATHS', ['a', 'b'], S88L10n.t('ui-micro-pix-halfway-between-a-and-b-rounded-about'), two),
    NUMBER: N('PIXEL', [], S88L10n.t('ui-micro-pix-a-number-about'), [['v', 1, -BIG, BIG]]),
    ADD: N('MATHS', ['a', 'b'], S88L10n.t('ui-micro-pix-a-b-about'), two), SUB: N('MATHS', ['a', 'b'], S88L10n.t('ui-micro-pix-a-b-about-2'), two), MULT: N('MATHS', ['a', 'b'], S88L10n.t('ui-micro-pix-a-x-b-about'), two),
    SCALE: N('MATHS', ['a', 'b'], S88L10n.t('ui-micro-pix-a-x-b-256-a-scaled-about'), [['a', 0, -BIG, BIG], ['b', 256, -BIG, BIG]]),
    DIV: N('MATHS', ['a', 'b'], S88L10n.t('ui-micro-pix-a-b-whole-0-for-b-about'), [['a', 0, -BIG, BIG], ['b', 1, -BIG, BIG]]),
    MOD: N('MATHS', ['a', 'b'], S88L10n.t('ui-micro-pix-a-mod-b-what-is-left-about'), [['a', 0, -BIG, BIG], ['b', 256, -BIG, BIG]]),
    MIN: N('MATHS', ['a', 'b'], S88L10n.t('ui-micro-pix-the-smaller-about'), two), MAX: N('MATHS', ['a', 'b'], S88L10n.t('ui-micro-pix-the-larger-about'), two),
    ABS: N('MATHS', ['a'], S88L10n.t('ui-micro-pix-the-size-never-below-0-about')),
    LESS: N('LOGIC', ['a', 'b'], S88L10n.t('ui-micro-pix-1-where-a-is-below-b-about'), two),
    PICK: N('LOGIC', ['if', 'a', 'b'], S88L10n.t('ui-micro-pix-a-where-if-is-not-0-about'), [['if', 0, -BIG, BIG], ['a', 0, -BIG, BIG], ['b', 0, -BIG, BIG]]),
    AND: N('LOGIC', ['a', 'b'], S88L10n.t('ui-micro-pix-the-bits-in-both-about'), two), OR: N('LOGIC', ['a', 'b'], S88L10n.t('ui-micro-pix-the-bits-in-either-about'), two), XOR: N('LOGIC', ['a', 'b'], S88L10n.t('ui-micro-pix-the-bits-in-one-the-munching-about'), two),
    SHIFT: N('LOGIC', ['a'], S88L10n.t('ui-micro-pix-a-moved-n-bits-left-for-about'), [['n', 1, -31, 31]]),
    SIN: N('SHAPE', ['phase'], S88L10n.t('ui-micro-pix-a-sine-127-to-127-256-about')),
    DIST: N('SHAPE', ['dx', 'dy'], S88L10n.t('ui-micro-pix-how-far-the-square-root-of-about')),
    ANGLE: N('SHAPE', ['dx', 'dy'], S88L10n.t('ui-micro-pix-which-way-0-to-255-round-about')),
    RAMP: N('SHAPE', ['a'], S88L10n.t('ui-micro-pix-rise-from-zero-by-the-given-about'),
      [['start',0,0,255],['span',16,1,256],['rise',64,-32768,32767]]),
    FIT: N('SHAPE', ['a'], S88L10n.t('ui-micro-pix-spread-a-wipe-from-0-to-about')),
    HASHMOD: N('SHAPE', ['a', 'b'], S88L10n.t('ui-micro-pix-repeatable-noise-below-limit-about'), [...two, ['limit', 256, 1, BIG]]),
    HASHLOW: N('SHAPE', ['a', 'b'], S88L10n.t('ui-micro-pix-the-low-byte-of-the-same-about'), two),
    HASH: N('SHAPE', ['a', 'b'], S88L10n.t('ui-micro-pix-a-random-0-to-255-the-about')),
    BOX2: N('PICTURE', ['x', 'y'], S88L10n.t('ui-micro-pix-blend-four-pixels-starting-at-x-about')),
    READ: N('PICTURE', ['x', 'y'], S88L10n.t('ui-micro-pix-the-channel-s-picture-at-x-about')),
    WIPE: N('PICTURE', [], S88L10n.t('ui-micro-pix-one-of-the-wipe-rom-s-about'), [['wipe', 0, 0, 9999]]),
  });
  const SOURCE_IN = /** @type {Record<string, number>} */ ({ X: 0, Y: 1, TIME: 2, NOTE: 3, SPEED: 4, WIDTH: 5, HEIGHT: 6, SEED: 7 });
  const BIN = /** @type {Record<string, string>} */ ({ AVG: 'AVG', ADD: 'ADD', SUB: 'SUB', MULT: 'MUL', SCALE: 'MULS', DIV: 'DIV', MOD: 'MOD', MIN: 'MIN', MAX: 'MAX', LESS: 'LT', AND: 'AND', OR: 'OR', XOR: 'XOR', DIST: 'DIST', ANGLE: 'ANGLE', HASH: 'HASH', HASHLOW: 'HASHLOW', READ: 'READ' });

  /**
   * A graph compiled: { ok, prog, error, cost }. kind: 'WIPE' for WIPE DESIGN; otherwise an effect (FX) if it READs the
   * picture, else a source (GEN). The program: { pix: 1, kind, pal, px, name }.
   */
  function compile(/** @type {MicroGraph} */ graph, /** @type {string} */ name, /** @type {string=} */ want, /** @type {PixelTrace|undefined} */ trace=undefined) {
    const err = (/** @type {string} */ e, /** @type {string|undefined} */ node=undefined) => {
      if (trace && node) trace.node=node;
      return {ok:false,error:e,prog:null,cost:0};
    };
    if (!graph || !Array.isArray(graph.nodes)) return err(S88L10n.t('ui-micro-pix-no-graph-error'));
    const nodes = new Map();
    for (const n of graph.nodes) {
      if (!n || !NODES[n.type]) return err(S88L10n.t('ui-micro-pix-a-node-of-no-known-type-error', { value: String((n && n.type)) }));
      if (nodes.has(n.id)) return err(S88L10n.t('ui-micro-pix-two-nodes-called-id-error', { id: String(n.id) }));
      nodes.set(n.id, n);
    }
    const outs = graph.nodes.filter(n => n.type === 'OUT');
    if (outs.length !== 1) return err(outs.length ? S88L10n.t('ui-micro-pix-one-out-at-most-error') : S88L10n.t('ui-micro-pix-no-out-error'),outs[1]?.id);
    const feeds = new Map(); // 'id:i' -> the node feeding that input
    for (const w of graph.wires || []) {
      const a = nodes.get(w.from), b = nodes.get(w.to);
      if (!a || !b) {
        if (!trace || !b) return err(S88L10n.t('ui-micro-pix-a-cable-to-nowhere-error'));
        const guess=window.S88Spl.nearby(w.from,[...nodes.keys()]);
        return err(S88L10n.t('ui-micro-pix-id-in-reads-missing-node-from-error', { id: String(b.id), in: String(w.in), from: String(w.from), value: String(guess?' Try "'+guess+'".':'') }),b.id);
      }
      const i = typeof w.in === 'number' ? w.in : NODES[b.type].ins.findIndex(q => q[0] === w.in);
      if (i < 0 || i >= NODES[b.type].ins.length || !NODES[a.type].outs.length) return err(S88L10n.t('ui-micro-pix-a-cable-to-no-socket-error'),b.id);
      if (feeds.has(b.id + ':' + i)) return err(S88L10n.t('ui-micro-pix-two-cables-into-type-s-value-error', { type: String(b.type), value: String(NODES[b.type].ins[i][0].toUpperCase()) }));
      feeds.set(b.id + ':' + i, a);
    }
    // the order: what OUT needs, each before what reads it; a loop is refused (a pixel has no past)
    /** @type {MicroNode[]} */ const order = [];
    const state = new Map();
    const visit = (/** @type {MicroNode} */ n) => {
      if (state.get(n.id) === 2) return;
      if (state.get(n.id) === 1) {
        if (trace) trace.node=n.id;
        throw new Error(S88L10n.t('ui-micro-pix-a-loop-a-pixel-cannot-read-error'));
      }
      state.set(n.id, 1);
      NODES[n.type].ins.forEach((_, i) => { const f = feeds.get(n.id + ':' + i); if (f) visit(f); });
      state.set(n.id, 2); order.push(n);
    };
    try { visit(outs[0]); } catch (e) { return err(/** @type {Error} */ (e).message); }
    const fit=order.find(n=>n.type==='FIT' && (want!=='WIPE' || feeds.get(outs[0].id+':0')!==n));
    if (fit) return err(S88L10n.t('ui-micro-pix-connect-fit-directly-to-a-wipe-error'),fit.id);
    const reads = order.some(n => n.type === 'READ' || n.type === 'BOX2');
    const box=order.find(n=>n.type==='BOX2' && feeds.get(outs[0].id+':0')!==n);
    if (box) return err(S88L10n.t('ui-micro-pix-connect-box2-directly-to-out-error'),box.id);
    const kind = want === 'WIPE' ? 'WIPE' : reads ? 'FX' : 'GEN';
    if (kind === 'WIPE') {
      const bad = order.find(n => ['TIME', 'NOTE', 'SPEED', 'SEED', 'SETTING', 'ROLL', 'READ', 'BOX2'].includes(n.type));
      if (bad) return err(S88L10n.t('ui-micro-pix-a-wipe-is-drawn-once-it-error', { type: String(bad.type) }),bad.id);
    }
    // registers: one a node's value, given back once the last node to read it has; R0 the last
    const P = (/** @type {MicroNode} */ n, /** @type {string} */ nm) => { const d = NODES[n.type].params.find(q => q[0] === nm); const v = n.p && n.p[nm] != null ? +n.p[nm] : d ? d[1] : 0; return Math.round(d ? clamp(v, d[2], d[3]) : v); };
    const uses = new Map();
    for (const n of order) NODES[n.type].ins.forEach((_, i) => { const f = feeds.get(n.id + ':' + i); if (f) uses.set(f.id, (uses.get(f.id) || 0) + 1); });
    /** @type {number[][]} */ const px = [];
    const free = Array.from({ length: REGS - 1 }, (_, i) => REGS - 1 - i); // (R1..R15; R0 for the end)
    const regOf = new Map();
    const take = () => { const r = free.pop(); if (r == null) throw new Error(S88L10n.t('ui-micro-pix-too-many-values-at-once-15-error')); return r; };
    const emit = (/** @type {string} */ op, /** @type {number} */ d, a = 0, b = 0, imm = 0) => {
      if (px.length >= MAX) {
        if (!trace) throw new Error(S88L10n.t('ui-micro-pix-more-than-64-steps-error'));
        const problem=trace.node+' needs step '+(MAX+1)+' of '+MAX+'. ';
        // Each unwired, nonzero input costs a CONST. A reachable fixed
        // NUMBER with that value can supply it without another instruction.
        const fixed=new Map(order.filter(n=>n.type==='NUMBER' && !n.slider).map(n=>[P(n,'v'),n.id]));
        for (const n of order) {
          for (const [i,[key]] of NODES[n.type].ins.entries()) {
            if (feeds.has(n.id+':'+i)) continue;
            const value=P(n,key), other=fixed.get(value);
            if (!value || !other) continue;
            trace.node=n.id;
            throw new Error(S88L10n.t('ui-micro-pix-problem-use-other-for-id-key-error', { problem: String(problem), other: String(other), id: String(n.id), key: String(key), value: String(value) }));
          }
        }
        throw new Error(S88L10n.t('ui-micro-pix-problem-try-sharing-a-number-node-error', { problem: String(problem) }));
      }
      if (trace) trace.steps.push(trace.node);
      px.push([IDX[op], d, a, b, imm | 0]);
    };
    try {
      for (const n of order) {
        if (trace) trace.node=n.id;
        const T = n.type, temps = /** @type {number[]} */ ([]);
        // an input: the register of what feeds it, or its param as a number now
        const input = (/** @type {number} */ i) => {
          const f = feeds.get(n.id + ':' + i);
          if (f) return regOf.get(f.id);
          const literal = P(n, NODES[T].ins[i][0]);
          // R0 starts at zero and is only written by the final instruction.
          if (literal === 0 && T !== 'OUT') return 0;
          const r = take(); temps.push(r); emit('CONST', r, 0, 0, literal); return r;
        };
        const ins = NODES[T].ins.map((_, i) => input(i));
        // what this node read is given back when nothing else will read it
        const release = () => {
          temps.forEach(r => free.push(r));
          NODES[T].ins.forEach((_, i) => { const f = feeds.get(n.id + ':' + i); if (!f) return; const u = uses.get(f.id) - 1; uses.set(f.id, u); if (!u) free.push(regOf.get(f.id)); });
        };
        if (T === 'BOX2') { emit('BOX2', 0, ins[0], ins[1]); break; }
        // The last producer feeds OUT and has no later readers. Write R0
        // directly instead of spending another instruction copying the value.
        if (T === 'OUT') { px[px.length - 1][1] = 0; break; }
        let d;
        if (SOURCE_IN[T] != null) { d = take(); emit('IN', d, 0, 0, SOURCE_IN[T]); }
        else if (T === 'SETTING') { d = take(); emit('IN', d, 0, 0, 8 + P(n, 'k')); }
        else if (T === 'NUMBER') { d = take(); emit('CONST', d, 0, 0, P(n, 'v')); }
        else if (T === 'WIPE') { d = take(); emit('WIPE', d, 0, 0, P(n, 'wipe')); }
        else {
          release(); d = take(); // (an input's register may be the answer's: each step reads before it writes)
          if (BIN[T]) emit(BIN[T], d, ins[0], ins[1]);
          else if (T === 'RAMP') emit('RAMP',d,ins[0],0,P(n,'start') | ((P(n,'span')-1)<<8) | (P(n,'rise')<<16));
          else if (T === 'HASHMOD') emit('HASHMOD', d, ins[0], ins[1], P(n,'limit'));
          else if (T === 'ROLL') emit('ROLL', d, ins[0], 0, P(n, 'draw'));
          else if (T === 'ABS' || T === 'SIN' || T === 'FIT') emit(T, d, ins[0]);
          else if (T === 'PICK') emit('SEL', d, ins[1], ins[2], ins[0]);
          else if (T === 'SHIFT') { const k = P(n, 'n'); emit(k >= 0 ? 'SHL' : 'SHR', d, ins[0], 0, Math.abs(k)); }
          regOf.set(n.id, d);
          if (!uses.get(n.id)) free.push(d);
          continue;
        }
        release(); regOf.set(n.id, d);
        if (!uses.get(n.id)) free.push(d);
      }
    } catch (e) { return err(/** @type {Error} */ (e).message); }
    const prog = { pix: 1, name: String(name || 'PICTURE').toUpperCase().slice(0, 24), kind, ...(graph.black ? {black:true} : {}), pal: clamp(Math.round(+(graph.pal || 0)), 0, 8), px };
    const v = verify(prog);
    if (!v.ok) return { ok: false, error: v.error, prog, cost: 0 };
    return { ok: true, error: '', prog, cost: v.cost };
  }

  // A pixel row names one node. Numbers set parameters, names connect sockets.
  /** @typedef {{node:string,row:number,steps:string[],hints?:Map<number,string>}} PixelTrace */
  /** @param {Record<string,any>} a @param {PixelTrace} [trace] @returns {MicroGraph} */
  function patch(a,trace) {
    const {name,nodes,knobs=[]}=a;
    const palette=typeof a.palette==='string' ? PALETTES.indexOf(a.palette.toUpperCase()) : a.palette===undefined ? 0 : a.palette;
    if (typeof name!=='string' || !name.trim() || name.length>24 || name==='__proto__') throw Error(S88L10n.t('ui-micro-pix-give-the-picture-a-name-up-error'));
    if (!Array.isArray(nodes) || !nodes.length) throw Error(S88L10n.t('ui-micro-pix-give-the-picture-1-to-64-error'));
    if (nodes.length>MAX) {
      if (trace) trace.row=MAX;
      throw Error(S88L10n.t('ui-micro-pix-the-picture-has-length-nodes-keep-error', { length: String(nodes.length), MAX: String(MAX) }));
    }
    if (!Array.isArray(knobs) || knobs.length>8 || knobs.some(k=>typeof k!=='string' || !k.trim() || k.length>16)) throw Error(S88L10n.t('ui-micro-pix-use-up-to-eight-short-knob-error'));
    if (a.black != null && typeof a.black !== 'boolean') throw Error(S88L10n.t('ui-micro-pix-use-black-true-to-reserve-colour-error'));
    if (!Number.isInteger(palette) || palette<0 || palette>8) throw Error(S88L10n.t('ui-micro-pix-choose-a-palette-from-0-to-error', { value: String(PALETTES.join(', ')) }));
    /** @type {MicroGraph} */
    const graph={pal:palette,...(a.black ? {black:true} : {}),knobs:Array.from({length:8},(_,i)=>knobs[i] || 'K'+(i+1)),nodes:[],wires:[]};
    const ids=new Set();
    let sliders=0;
    for (const [i,row] of nodes.entries()) {
      if (trace) trace.row=i;
      if (!Array.isArray(row) || row.length<4 || row.length>6) throw Error(S88L10n.t('ui-micro-pix-expected-name-type-x-y-settings-error'));
      const [id,type,x,y,settings={}]=row;
      if (typeof id!=='string' || !/^[a-zA-Z][a-zA-Z0-9_]{0,23}$/.test(id)) throw Error(S88L10n.t('ui-micro-pix-use-a-short-node-name-starting-error'));
      if (ids.has(id)) throw Error(S88L10n.t('ui-micro-pix-two-nodes-called-id-rename-this-error', { id: String(id) }));
      ids.add(id);
      if (typeof type!=='string' || !Object.hasOwn(NODES,type)) {
        const guess=trace && typeof type==='string' && window.S88Spl.nearby(type,Object.keys(NODES));
        throw Error(S88L10n.t('ui-micro-pix-unknown-pixel-node-at-id-value-error', { id: String(id), value: String(guess?' Try "'+guess+'".':'') }));
      }
      if (![x,y].every(v=>Number.isInteger(v) && v>=0 && v<=2000)) throw Error(S88L10n.t('ui-micro-pix-check-the-position-of-id-error', { id: String(id) }));
      if (!settings || typeof settings!=='object' || Array.isArray(settings)) throw Error(S88L10n.t('ui-micro-pix-expected-settings-for-id-error', { id: String(id) }));
      const def=NODES[type], p=/** @type {Record<string,number>} */ ({});
      for (const [key,v] of Object.entries(settings)) {
        if (typeof v==='string' && def.ins.some(s=>s[0]===key)) {
          graph.wires.push({from:v,out:'v',to:id,in:key});
        } else {
          const param=def.params.find(s=>s[0]===key);
          if (!param) {
            const keys=[...def.ins,...def.params].map(port=>port[0]);
            const guess=trace && window.S88Spl.nearby(key,keys);
            throw Error(S88L10n.t('ui-micro-pix-id-has-no-key-value-error', { id: String(id), key: String(key), value: String(guess?' Try "'+guess+'".':keys.length?' Use '+[...new Set(keys)].join(', ')+'.':'') }));
          }
          if (!Number.isInteger(v) || v<param[2] || v>param[3]) throw Error(S88L10n.t('ui-micro-pix-id-key-needs-a-whole-number-error', { id: String(id), key: String(key), value: String(param[2]), value2: String(param[3]) }));
          p[key]=v;
        }
      }
      const slider=row[5];
      if (row.length===6) {
        if (!a.wipe || type!=='NUMBER' || ++sliders>3 || !Array.isArray(slider) || slider.length!==3)
          throw Error(S88L10n.t('ui-micro-pix-give-up-to-three-wipe-number-error'));
        const [label,lo,hi]=slider;
        if (typeof label!=='string' || !label.trim() || label.length>12 ||
            !Number.isInteger(lo) || !Number.isInteger(hi) || lo < -BIG || hi > BIG ||
            lo>=hi || !('v' in p) || p.v<lo || p.v>hi) throw Error(S88L10n.t('ui-micro-pix-check-the-slider-for-id-error', { id: String(id) }));
      }
      graph.nodes.push({id,type,x,y,p,...(slider ? {slider} : {})});
    }
    if (trace) trace.row=-1;
    const result=compile(graph,name,a.wipe?'WIPE':undefined,trace);
    if (!result.ok) throw Error(result.error);
    if (trace?.hints && result.prog) {
      const hints=trace.hints;
      const {px}=result.prog, {steps}=schedule(result.prog,true);
      const last=new Map(trace.steps.map((name,i)=>[name,i]));
      const budget=px.length+'/'+MAX+' steps  '+result.cost+' cyc/px';
      graph.nodes.forEach((n,i)=>{
        const j=last.get(n.id) ?? -1;
        hints.set(i,n.type==='OUT'?'OUT  '+budget : j<0?n.id+' does not feed OUT' :
          n.id+'  '+(j+1)+' '+OPS[px[j][0]][0]+'  '+steps[j].scope+'  '+budget);
      });
    }
    return graph;
  }

  // Preview and indexing never evaluate script expressions.
  /** @param {any} e @returns {any} */
  function literal(e) {
    if (e.k==='lit') return e.v;
    if (e.k==='neg' && e.a.k==='lit' && typeof e.a.v==='number') return -e.a.v;
    if (e.k==='list') return e.items.map(literal);
    if (e.k==='map') return Object.fromEntries(e.kv.map((/** @type {any[]} */ pair)=>[pair[0],literal(pair[1])]));
    throw Error(S88L10n.t('ui-micro-pix-use-literal-values-in-a-pixel-error'));
  }
  /** @param {Record<string,any>} args */
  const literalArgs=args=>Object.fromEntries(Object.entries(args).map(([k,v])=>[k,literal(v)]));

  /** @param {MicroProg} p @returns {Record<number,number>} */
  function starts(p) {
    const values=/** @type {Record<number,number>} */ ({});
    if (p.kind==='GEN') for (const q of p.px || []) {
      const k=q[4]-8, start=p.graph?.controls?.[k]?.start;
      if (q[0]===IDX.IN && k>=0 && k<8 && start!=null && Number.isInteger(start) && start>=0 && start<=255) values[k]=start;
    }
    return values;
  }

  // Associate compiler order with physical SPL rows, including forward
  // references. Leave expressions and generated graphs to the runtime.
  /** @param {ReturnType<S88SplApi['parse']>} parsed @param {Map<number,string>} [hints] */
  function inspectPictures(parsed,hints) {
    for (const cmd of parsed.prog || []) {
      if (cmd.id!=='design.pixel') continue;
      let args;
      try { args=literalArgs(cmd.args); } catch { continue; }
      const rows=cmd.args.nodes?.items || [];
      const trace=/** @type {PixelTrace} */ ({node:'',row:-1,steps:[],hints:hints ? new Map() : undefined});
      try { patch(args,trace); }
      catch (e) {
        const i=trace.node ? args.nodes.findIndex((/** @type {any[]} */ row)=>row[0]===trace.node) : trace.row;
        return {line:rows[i]?.line || cmd.line,error:/** @type {Error} */ (e).message};
      }
      if (hints && trace.hints) for (const [i,hint] of trace.hints) {
        const line=rows[i]?.line || cmd.line;
        // No single node owns a compact line with several declarations.
        hints.set(line,hints.has(line)?'':hint);
      }
    }
    return null;
  }

  // Filled by micro-pictures.js from the editable graphs in ui/spl/pictures.
  /** @type {S88PixApi['GEN_OWN']} */
  const GEN_OWN={};
  /** @type {S88PixApi['FX_OWN']} */
  const FX_OWN={};
  /** @type {S88PixApi['WIPE_OWN']} */
  const WIPE_OWN={};

  // A ROM wipe is data, not a script (ui/wipes/NN-name.json): its title, about, family, tile names, the graph's nodes
  // and, for a family, the NUMBER nodes' variants ({"origin": [4, 0, 1, 2, 3]}: the first value the node's own). The
  // variants form a product in node order, the last changing fastest; each is a wipe of its own, named by its tile.
  // wipeScripts makes each the script Script edits and the catalogue compiles: the graph with the four commands that
  // put it on a channel.
  /** @param {{ title: string, about: string, family?: string, name: string, tiles?: string[], variants?: Record<string, number[]>, nodes: any[][] }} w */
  function wipeScripts(w) {
    const nodes=(w.nodes||[]).map(n=>JSON.parse(JSON.stringify(n)));
    let variants=[nodes];
    for (const [id,values] of Object.entries(w.variants||{})) {
      const at=nodes.findIndex(n=>n[0]===id), node=nodes[at];
      if (!node || node[1]!=='NUMBER') throw Error(S88L10n.t('ui-micro-pix-give-variants-to-a-number-node-error', { id: String(id) }));
      if (!values.length || new Set(values).size!==values.length || values[0]!==node[4]?.v ||
          values.some(v=>!Number.isInteger(v) || Math.abs(v)>BIG))
        throw Error(S88L10n.t('ui-micro-pix-list-distinct-integer-variants-starting-with-error'));
      if (variants.length*values.length>128) throw Error(S88L10n.t('ui-micro-pix-a-family-holds-at-most-128-error'));
      variants=variants.flatMap(base=>values.map(v=>{ const copy=base.slice(); copy[at]=[...node.slice(0,4),{...node[4],v},...node.slice(5)]; return copy; }));
    }
    const tiles=w.tiles||[];
    // one node a line, spaced as written by hand
    const line=(/** @type {any[]} */ n)=>'  '+JSON.stringify(n).replace(/("(?:[^"\\]|\\.)*")|([,:])/g,(m,str,p)=>str||p+' ');
    return variants.map((ns,i)=>{
      const label=variants.length>1 && tiles[i] ? tiles[i] : '';
      return ['# @title '+(label||w.title),'# @about '+w.about,'','design.tool value=4',
        'design.pixel name='+JSON.stringify(label||w.name)+' wipe=true nodes=[',ns.map(line).join(',\n'),']','vid.sel ch=0','design.use',''].join('\n');
    });
  }
  // A backdrop is data (ui/backdrops/NN-name.json: name, icon, about, preset?, gen, speed, knobs, seed?); Script
  // shows it as the one command that makes the scene
  /** @param {{ name: string, about?: string, gen: string, speed: number, knobs: number[], seed?: number }} d */
  function backdropScript(d) {
    return (d.about ? '# @about '+d.about+'\n\n' : '')+'vid.backdrop name='+JSON.stringify(d.name)+' gen='+JSON.stringify(d.gen)+' speed='+Number(d.speed)+
      ' knobs=['+d.knobs.map(Number).join(', ')+']'+(d.seed!=null ? ' seed='+Number(d.seed) : '')+'\n';
  }
  // The Script command and the catalogue accept the same VSE register values.
  /** @param {Record<string,any>} a */
  function backdropError(a) {
    if (Object.keys(a).some(k=>!['name','gen','speed','knobs','seed'].includes(k))) return S88L10n.t('ui-micro-pix-use-name-gen-speed-knobs-and-notice');
    if (typeof a.name!=='string' || !a.name.trim() || a.name.trim().toUpperCase().length>24 || /[\r\n]/.test(a.name))
      return S88L10n.t('ui-micro-pix-give-the-scene-a-name-of-notice');
    if (!['BARS','PLASMA','CYCLE','TUNNEL','STARS','NOISE','CUBE','GRID','SWOOP','GLOBE','FLARE','LASER'].includes(a.gen))
      return S88L10n.t('ui-micro-pix-choose-a-built-in-picture-generator-notice');
    return registerError(a);
  }
  /** @param {Record<string,any>} a */
  function registerError(a) {
    if (a.seed!==undefined && (!Number.isInteger(a.seed) || a.seed<1 || a.seed>9999)) return S88L10n.t('ui-micro-pix-choose-a-seed-from-1-to-notice');
    const byte=(/** @type {number} */ v)=>Number.isInteger(v) && v>=0 && v<=255;
    if (!byte(a.speed)) return S88L10n.t('ui-micro-pix-set-speed-to-an-integer-from-notice');
    if (!Array.isArray(a.knobs) || a.knobs.length>8 || !a.knobs.every(byte)) return S88L10n.t('ui-micro-pix-supply-up-to-eight-knob-values-notice');
    return '';
  }

  window.S88Pix = { inspectPictures, loadPalettes, palette, backdropError, registerError, starts, wipeScripts, backdropScript, OPS, INS, KINDS, REGS, MAX, PALETTES, NODES, verify, cost, schedule, encode, run, listing, compile, patch, literalArgs, WIPE_OWN, FX_OWN, GEN_OWN };
})();
