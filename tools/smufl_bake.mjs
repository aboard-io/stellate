#!/usr/bin/env node
// Pure-Node SMuFL glyph baker (zero external dependencies).
// Reads Bravura.otf (OpenType CFF), bravura_metadata.json, and W3C SMuFL glyphnames.json,
// decodes Type 2 charstrings directly to compact integer SVG path strings, validates every
// glyph's computed bounding box against glyphBBoxes in bravura_metadata.json, and writes the
// embedded SMUFL table between `// @smufl:begin` and `// @smufl:end` in ui/os/doc/score-engrave.js.
//
// Usage:
//   node tools/smufl_bake.mjs [--dir tools/fonts/bravura] [--out ui/os/doc/score-engrave.js]
//   node tools/smufl_bake.mjs --font F.otf --meta F.json --names glyphnames.json --json out.json [--allow-missing] [--bbox-tol 0.15]
import fs from 'node:fs';
import path from 'node:path';

/** @template T @param {T | undefined} value @returns {T} */
function required(value) {
  if (value === undefined) throw Error('Incomplete font data');
  return value;
}

/** @typedef {Map<string, Buffer>} Tables */
/** @typedef {{ b: number[], d: string, u?: number[], n?: number[], o?: number[] }} Glyph */
const args = process.argv.slice(2);
/** @param {string} flag @param {string} fallback */
const argVal = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] || fallback : fallback;
};
const srcDir = path.resolve(argVal('--dir', 'tools/fonts/bravura'));
const outFile = path.resolve(argVal('--out', 'ui/os/doc/score-engrave.js'));
const fontArg = argVal('--font', '');
const metaArg = argVal('--meta', '');
const namesArg = argVal('--names', '');
const jsonOut = argVal('--json', '');
const allowMissing = args.includes('--allow-missing');
const bboxTol = parseFloat(argVal('--bbox-tol', '0.03'));
const dryRun = args.includes('--dry');

const GLYPHS = [
  // Clefs
  'gClef', 'gClef8vb', 'gClef8va', 'fClef', 'fClef8vb', 'fClef8va', 'cClef', 'unpitchedPercussionClef1',
  // Noteheads
  'noteheadWhole', 'noteheadHalf', 'noteheadBlack',
  'noteheadXBlack', 'noteheadCircleX', 'noteheadDiamondBlack', 'noteheadDiamondWhite',
  'noteheadTriangleUpBlack', 'noteheadTriangleUpWhite',
  // Flags
  'flag8thUp', 'flag8thDown', 'flag16thUp', 'flag16thDown', 'flag32ndUp', 'flag32ndDown',
  // Accidentals
  'accidentalFlat', 'accidentalNatural', 'accidentalSharp', 'accidentalDoubleSharp', 'accidentalDoubleFlat',
  'accidentalParensLeft', 'accidentalParensRight',
  // Rests
  'restWhole', 'restHalf', 'restQuarter', 'rest8th', 'rest16th', 'rest32nd',
  // Time signature digits
  'timeSig0', 'timeSig1', 'timeSig2', 'timeSig3', 'timeSig4',
  'timeSig5', 'timeSig6', 'timeSig7', 'timeSig8', 'timeSig9',
  // Articulations & bowings
  'articAccentAbove', 'articAccentBelow', 'articStaccatoAbove', 'articStaccatoBelow',
  'articTenutoAbove', 'articTenutoBelow', 'articStaccatissimoAbove', 'articStaccatissimoBelow',
  'articMarcatoAbove', 'articMarcatoBelow', 'fermataAbove',
  'stringsDownBow', 'stringsUpBow', 'stringsHarmonic',
  // Ornaments
  'ornamentTrill', 'ornamentTurn', 'ornamentShortTrill',
  // Navigation
  'segno', 'coda',
  // Dynamics
  'dynamicPiano', 'dynamicMezzo', 'dynamicForte', 'dynamicSforzando',
  'dynamicPPP', 'dynamicPP', 'dynamicMP', 'dynamicMF', 'dynamicFF', 'dynamicFFF',
  'dynamicFortePiano', 'dynamicSforzato', 'dynamicSforzando1', 'dynamicForzando',
  // Dots & brackets
  'augmentationDot', 'bracketTop', 'bracketBottom',
];

const DEFAULTS_KEYS = [
  'staffLineThickness', 'stemThickness', 'beamThickness', 'beamSpacing',
  'legerLineThickness', 'legerLineExtension', 'thinBarlineThickness',
  'thickBarlineThickness', 'barlineSeparation', 'repeatBarlineDotSeparation',
  'tupletBracketThickness', 'tieEndpointThickness', 'tieMidpointThickness',
  'slurEndpointThickness', 'slurMidpointThickness', 'hairpinThickness',
  'bracketThickness', 'repeatEndingLineThickness',
];

// ======================================================================= SFNT + CFF Parser
/** @param {Buffer} buf */
function readTables(buf) {
  const numTables = buf.readUInt16BE(4);
  /** @type {Tables} */
  const tables = new Map();
  for (let i = 0; i < numTables; i++) {
    const o = 12 + i * 16;
    const tag = buf.subarray(o, o + 4).toString('latin1');
    const offset = buf.readUInt32BE(o + 8);
    const length = buf.readUInt32BE(o + 12);
    tables.set(tag, buf.subarray(offset, offset + length));
  }
  return tables;
}

/** @param {Buffer} cmap */
function readCmap(cmap) {
  const numSub = cmap.readUInt16BE(2);
  let best12 = -1, best4 = -1;
  for (let i = 0; i < numSub; i++) {
    const o = 4 + i * 8;
    const pid = cmap.readUInt16BE(o), eid = cmap.readUInt16BE(o + 2), off = cmap.readUInt32BE(o + 4);
    const fmt = cmap.readUInt16BE(off);
    if (fmt === 12 && (pid === 0 || (pid === 3 && eid === 10))) best12 = off;
    else if (fmt === 4 && (pid === 0 || (pid === 3 && eid === 1))) best4 = off;
  }
  /** @type {Map<number, number>} */
  const map = new Map();
  if (best12 >= 0) {
    const nGroups = cmap.readUInt32BE(best12 + 12);
    for (let i = 0; i < nGroups; i++) {
      const o = best12 + 16 + i * 12;
      const start = cmap.readUInt32BE(o), end = cmap.readUInt32BE(o + 4), startGid = cmap.readUInt32BE(o + 8);
      for (let c = start; c <= end; c++) map.set(c, startGid + (c - start));
    }
    return map;
  }
  if (best4 >= 0) {
    const segCount = cmap.readUInt16BE(best4 + 6) / 2;
    const endOff = best4 + 14;
    const startOff = endOff + segCount * 2 + 2;
    const deltaOff = startOff + segCount * 2;
    const rangeOff = deltaOff + segCount * 2;
    for (let i = 0; i < segCount; i++) {
      const end = cmap.readUInt16BE(endOff + i * 2);
      const start = cmap.readUInt16BE(startOff + i * 2);
      const delta = cmap.readInt16BE(deltaOff + i * 2);
      const ro = cmap.readUInt16BE(rangeOff + i * 2);
      if (start === 0xFFFF) break;
      for (let c = start; c <= end; c++) {
        let gid = 0;
        if (ro === 0) gid = (c + delta) & 0xFFFF;
        else {
          const p = rangeOff + i * 2 + ro + (c - start) * 2;
          gid = cmap.readUInt16BE(p);
          if (gid !== 0) gid = (gid + delta) & 0xFFFF;
        }
        if (gid) map.set(c, gid);
      }
    }
  }
  return map;
}

/** @param {Buffer} buf @param {number} pos @param {number} size */
function readOff(buf, pos, size) {
  let v = 0;
  for (let i = 0; i < size; i++) v = (v << 8) | buf.readUInt8(pos + i);
  return v;
}

/** @param {Buffer} buf @param {number} pos */
function readIndex(buf, pos) {
  const count = buf.readUInt16BE(pos);
  if (count === 0) return { items: [], end: pos + 2 };
  const offSize = buf.readUInt8(pos + 2);
  const offStart = pos + 3;
  const dataStart = offStart + (count + 1) * offSize - 1;
  const items = [];
  for (let i = 0; i < count; i++) {
    const a = readOff(buf, offStart + i * offSize, offSize);
    const b = readOff(buf, offStart + (i + 1) * offSize, offSize);
    items.push(buf.subarray(dataStart + a, dataStart + b));
  }
  const end = dataStart + readOff(buf, offStart + count * offSize, offSize);
  return { items, end };
}

/** @param {Buffer} buf */
function readDict(buf) {
  /** @type {Map<number, number[]>} */
  const out = new Map();
  /** @type {number[]} */
  let stack = [];
  let i = 0;
  while (i < buf.length) {
    const b0 = buf.readUInt8(i);
    if (b0 <= 21) {
      let op = b0;
      i++;
      if (b0 === 12) { op = 1200 + buf.readUInt8(i++); }
      out.set(op, stack);
      stack = [];
    } else if (b0 === 28) {
      stack.push(buf.readInt16BE(i + 1));
      i += 3;
    } else if (b0 === 29) {
      stack.push(buf.readInt32BE(i + 1));
      i += 5;
    } else if (b0 === 30) {
      // Real number operand
      i++;
      let s = '';
      const nibbles = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.', 'E', 'E-', '', '-', ''];
      while (i < buf.length) {
        const byte = buf.readUInt8(i++);
        const n1 = byte >> 4, n2 = byte & 0xF;
        if (n1 === 0xF) break;
        s += nibbles[n1];
        if (n2 === 0xF) break;
        s += nibbles[n2];
      }
      stack.push(parseFloat(s));
    } else if (b0 >= 32 && b0 <= 246) {
      stack.push(b0 - 139);
      i++;
    } else if (b0 >= 247 && b0 <= 250) {
      stack.push((b0 - 247) * 256 + buf.readUInt8(i + 1) + 108);
      i += 2;
    } else if (b0 >= 251 && b0 <= 254) {
      stack.push(-(b0 - 251) * 256 - buf.readUInt8(i + 1) - 108);
      i += 2;
    } else {
      throw new Error(`Unexpected CFF DICT byte ${b0} at ${i}`);
    }
  }
  return out;
}

/** @param {number} n */
function subrBias(n) {
  return n < 1240 ? 107 : n < 33900 ? 1131 : 32768;
}

/** @param {Buffer} cff */
function parseCFF(cff) {
  const hdrSize = cff.readUInt8(2);
  const nameIdx = readIndex(cff, hdrSize);
  const topDictIdx = readIndex(cff, nameIdx.end);
  const strIdx = readIndex(cff, topDictIdx.end);
  const gsubrIdx = readIndex(cff, strIdx.end);
  const topDict = readDict(required(topDictIdx.items[0]));
  const csOff = topDict.get(17)?.[0];
  if (csOff == null) throw new Error('Missing CFF CharStrings offset');
  const charStrings = readIndex(cff, csOff);

  const readLocalSubrs = (/** @type {number[] | undefined} */ privSpec) => {
    if (!privSpec || privSpec.length < 2) return [];
    const [size = 0, off = 0] = privSpec;
    if (size <= 0) return [];
    const pd = readDict(cff.subarray(off, off + size));
    const subrRel = pd.get(19)?.[0];
    if (subrRel == null) return [];
    return readIndex(cff, off + subrRel).items;
  };

  let fdSubrs = null;
  let fdSelect = null;
  const fdArrayOff = topDict.get(1236)?.[0];
  const fdSelOff = topDict.get(1237)?.[0];
  if (fdArrayOff != null && fdSelOff != null) {
    const fdIdx = readIndex(cff, fdArrayOff);
    fdSubrs = fdIdx.items.map(it => readLocalSubrs(readDict(it).get(18)));
    const fmt = cff.readUInt8(fdSelOff);
    fdSelect = (/** @type {number} */ gid) => {
      if (fmt === 0) return cff.readUInt8(fdSelOff + 1 + gid);
      if (fmt === 3) {
        const nRanges = cff.readUInt16BE(fdSelOff + 1);
        for (let r = 0; r < nRanges; r++) {
          const o = fdSelOff + 3 + r * 3;
          const first = cff.readUInt16BE(o);
          const fd = cff.readUInt8(o + 2);
          const next = cff.readUInt16BE(o + 3);
          if (gid >= first && gid < next) return fd;
        }
      }
      throw new Error(`Unsupported FDSelect format ${fmt}`);
    };
  }
  const topLocalSubrs = readLocalSubrs(topDict.get(18));
  return { charStrings: charStrings.items, gsubrs: gsubrIdx.items, topLocalSubrs, fdSubrs, fdSelect };
}

// ======================================================================= Type 2 CharString -> SVG path
/** @param {ReturnType<typeof parseCFF>} cff @param {number} gid */
function decodeType2(cff, gid) {
  const cs = cff.charStrings[gid];
  if (!cs) throw new Error(`Missing charstring for gid ${gid}`);
  const gsubrs = cff.gsubrs;
  const lsubrs = cff.fdSubrs && cff.fdSelect ? required(cff.fdSubrs[cff.fdSelect(gid)]) : cff.topLocalSubrs;
  const gbias = subrBias(gsubrs.length);
  const lbias = subrBias(lsubrs.length);

  /** @type {number[]} */
  const stack = [];
  const take = () => required(stack.shift());
  let x = 0, y = 0;
  let hasWidth = false;
  let nStems = 0;
  let pathOpen = false;
  /** @type {string[]} */
  const cmds = [];
  const fmt = (/** @type {number} */ v) => {
    const r = Math.round(v * 10) / 10;
    return String(r);
  };
  const closeIfOpen = () => {
    if (pathOpen) { cmds.push('Z'); pathOpen = false; }
  };
  /** @param {number} nx @param {number} ny */
  const moveTo = (nx, ny) => {
    closeIfOpen();
    x = nx; y = ny;
    cmds.push(`M${fmt(x)} ${fmt(y)}`);
    pathOpen = true;
  };
  /** @param {number} nx @param {number} ny */
  const lineTo = (nx, ny) => {
    x = nx; y = ny;
    cmds.push(`L${fmt(x)} ${fmt(y)}`);
  };
  /** @param {number} x1 @param {number} y1 @param {number} x2 @param {number} y2 @param {number} x3 @param {number} y3 */
  const curveTo = (x1, y1, x2, y2, x3, y3) => {
    x = x3; y = y3;
    cmds.push(`C${fmt(x1)} ${fmt(y1)} ${fmt(x2)} ${fmt(y2)} ${fmt(x3)} ${fmt(y3)}`);
  };
  /** @param {boolean} even */
  const checkWidth = (even) => {
    if (!hasWidth) {
      if ((stack.length % 2 === 1) === even) { take(); }
      hasWidth = true;
    }
  };

  /** @param {Buffer} buf */
  function run(buf) {
    let i = 0;
    while (i < buf.length) {
      const b0 = buf.readUInt8(i);
      if (b0 >= 32 && b0 <= 246) { stack.push(b0 - 139); i++; continue; }
      if (b0 >= 247 && b0 <= 250) { stack.push((b0 - 247) * 256 + buf.readUInt8(i + 1) + 108); i += 2; continue; }
      if (b0 >= 251 && b0 <= 254) { stack.push(-(b0 - 251) * 256 - buf.readUInt8(i + 1) - 108); i += 2; continue; }
      if (b0 === 28) { stack.push(buf.readInt16BE(i + 1)); i += 3; continue; }
      if (b0 === 255) { stack.push(buf.readInt32BE(i + 1) / 65536); i += 5; continue; }

      i++;
      switch (b0) {
        case 1: case 3: case 18: case 23: // hstem, vstem, hstemhm, vstemhm
          checkWidth(true);
          nStems += stack.length >> 1;
          stack.length = 0;
          break;
        case 19: case 20: // hintmask, cntrmask
          if (!hasWidth) {
            if (stack.length % 2 === 1) take();
            hasWidth = true;
          }
          nStems += stack.length >> 1;
          stack.length = 0;
          i += (nStems + 7) >> 3;
          break;
        case 21: // rmoveto
          checkWidth(true);
          { const dx = take(), dy = take(); moveTo(x + dx, y + dy); }
          stack.length = 0;
          break;
        case 22: // hmoveto
          checkWidth(false);
          moveTo(x + take(), y);
          stack.length = 0;
          break;
        case 4: // vmoveto
          checkWidth(false);
          moveTo(x, y + take());
          stack.length = 0;
          break;
        case 5: // rlineto
          while (stack.length >= 2) {
            const dx = take(), dy = take();
            lineTo(x + dx, y + dy);
          }
          break;
        case 6: // hlineto
          while (stack.length >= 1) {
            lineTo(x + take(), y);
            if (stack.length >= 1) lineTo(x, y + take());
          }
          break;
        case 7: // vlineto
          while (stack.length >= 1) {
            lineTo(x, y + take());
            if (stack.length >= 1) lineTo(x + take(), y);
          }
          break;
        case 8: // rrcurveto
          while (stack.length >= 6) {
            const dx1 = take(), dy1 = take();
            const dx2 = take(), dy2 = take();
            const dx3 = take(), dy3 = take();
            const x1 = x + dx1, y1 = y + dy1;
            const x2 = x1 + dx2, y2 = y1 + dy2;
            curveTo(x1, y1, x2, y2, x2 + dx3, y2 + dy3);
          }
          break;
        case 24: // rcurveline
          while (stack.length >= 8) {
            const dx1 = take(), dy1 = take();
            const dx2 = take(), dy2 = take();
            const dx3 = take(), dy3 = take();
            const x1 = x + dx1, y1 = y + dy1;
            const x2 = x1 + dx2, y2 = y1 + dy2;
            curveTo(x1, y1, x2, y2, x2 + dx3, y2 + dy3);
          }
          if (stack.length >= 2) lineTo(x + take(), y + take());
          break;
        case 25: // rlinecurve
          while (stack.length >= 8) lineTo(x + take(), y + take());
          if (stack.length >= 6) {
            const dx1 = take(), dy1 = take();
            const dx2 = take(), dy2 = take();
            const dx3 = take(), dy3 = take();
            const x1 = x + dx1, y1 = y + dy1;
            const x2 = x1 + dx2, y2 = y1 + dy2;
            curveTo(x1, y1, x2, y2, x2 + dx3, y2 + dy3);
          }
          break;
        case 26: // vvcurveto
          {
            let dx1 = 0;
            if (stack.length % 2 === 1) dx1 = take();
            while (stack.length >= 4) {
              const dy1 = take(), dx2 = take(), dy2 = take(), dy3 = take();
              const x1 = x + dx1, y1 = y + dy1;
              const x2 = x1 + dx2, y2 = y1 + dy2;
              curveTo(x1, y1, x2, y2, x2, y2 + dy3);
              dx1 = 0;
            }
          }
          break;
        case 27: // hhcurveto
          {
            let dy1 = 0;
            if (stack.length % 2 === 1) dy1 = take();
            while (stack.length >= 4) {
              const dx1 = take(), dx2 = take(), dy2 = take(), dx3 = take();
              const x1 = x + dx1, y1 = y + dy1;
              const x2 = x1 + dx2, y2 = y1 + dy2;
              curveTo(x1, y1, x2, y2, x2 + dx3, y2);
              dy1 = 0;
            }
          }
          break;
        case 30: // vhcurveto
          while (stack.length >= 4) {
            const dy1 = take(), dx2 = take(), dy2 = take(), dx3 = take();
            const dy3 = stack.length === 1 ? take() : 0;
            const x1 = x, y1 = y + dy1;
            const x2 = x1 + dx2, y2 = y1 + dy2;
            curveTo(x1, y1, x2, y2, x2 + dx3, y2 + dy3);
            if (stack.length >= 4) {
              const dx1b = take(), dx2b = take(), dy2b = take(), dy3b = take();
              const dx3b = stack.length === 1 ? take() : 0;
              const x1b = x + dx1b, y1b = y;
              const x2b = x1b + dx2b, y2b = y1b + dy2b;
              curveTo(x1b, y1b, x2b, y2b, x2b + dx3b, y2b + dy3b);
            }
          }
          break;
        case 31: // hvcurveto
          while (stack.length >= 4) {
            const dx1 = take(), dx2 = take(), dy2 = take(), dy3 = take();
            const dx3 = stack.length === 1 ? take() : 0;
            const x1 = x + dx1, y1 = y;
            const x2 = x1 + dx2, y2 = y1 + dy2;
            curveTo(x1, y1, x2, y2, x2 + dx3, y2 + dy3);
            if (stack.length >= 4) {
              const dy1b = take(), dx2b = take(), dy2b = take(), dx3b = take();
              const dy3b = stack.length === 1 ? take() : 0;
              const x1b = x, y1b = y + dy1b;
              const x2b = x1b + dx2b, y2b = y1b + dy2b;
              curveTo(x1b, y1b, x2b, y2b, x2b + dx3b, y2b + dy3b);
            }
          }
          break;
        case 10: // callsubr
          run(required(lsubrs[required(stack.pop()) + lbias]));
          break;
        case 29: // callgsubr
          run(required(gsubrs[required(stack.pop()) + gbias]));
          break;
        case 11: // return
          return;
        case 14: // endchar
          closeIfOpen();
          return;
        case 12: {
          const op2 = buf.readUInt8(i++);
          if (op2 === 34) { // hflex
            const dx1 = take(), dx2 = take(), dy2 = take(), dx3 = take(), dx4 = take(), dx5 = take(), dx6 = take();
            const x1 = x + dx1, y1 = y;
            const x2 = x1 + dx2, y2 = y1 + dy2;
            const x3 = x2 + dx3, y3 = y2;
            const x4 = x3 + dx4, y4 = y3;
            const x5 = x4 + dx5, y5 = y4 - dy2;
            curveTo(x1, y1, x2, y2, x3, y3);
            curveTo(x4, y4, x5, y5, x5 + dx6, y5);
          } else if (op2 === 35) { // flex
            const x1 = x + take(), y1 = y + take();
            const x2 = x1 + take(), y2 = y1 + take();
            const x3 = x2 + take(), y3 = y2 + take();
            const x4 = x3 + take(), y4 = y3 + take();
            const x5 = x4 + take(), y5 = y4 + take();
            curveTo(x1, y1, x2, y2, x3, y3);
            curveTo(x4, y4, x5, y5, x5 + take(), y5 + take());
            take(); // flex depth
          } else if (op2 === 36) { // hflex1
            const startY = y;
            const x1 = x + take(), y1 = y + take();
            const x2 = x1 + take(), y2 = y1 + take();
            const x3 = x2 + take(), y3 = y2;
            const x4 = x3 + take(), y4 = y3;
            const x5 = x4 + take(), y5 = y4 + take();
            curveTo(x1, y1, x2, y2, x3, y3);
            curveTo(x4, y4, x5, y5, x5 + take(), startY);
          } else if (op2 === 37) { // flex1
            const sx = x, sy = y;
            const x1 = x + take(), y1 = y + take();
            const x2 = x1 + take(), y2 = y1 + take();
            const x3 = x2 + take(), y3 = y2 + take();
            const x4 = x3 + take(), y4 = y3 + take();
            const x5 = x4 + take(), y5 = y4 + take();
            const dx = x5 - sx, dy = y5 - sy;
            const x6 = Math.abs(dx) > Math.abs(dy) ? x5 + take() : sx;
            const y6 = Math.abs(dx) > Math.abs(dy) ? sy : y5 + take();
            curveTo(x1, y1, x2, y2, x3, y3);
            curveTo(x4, y4, x5, y5, x6, y6);
          } else {
            throw new Error(`Unsupported Type 2 escape op 12 ${op2} in gid ${gid}`);
          }
          break;
        }
        default:
          throw new Error(`Unsupported Type 2 op ${b0} in gid ${gid}`);
      }
    }
  }

  run(cs);
  closeIfOpen();
  return cmds.join('');
}

// ======================================================================= TrueType glyf/loca Parser
/** @param {Tables} tables */
function parseGlyf(tables) {
  const head = required(tables.get('head'));
  const glyf = required(tables.get('glyf'));
  const loca = required(tables.get('loca'));
  const maxp = required(tables.get('maxp'));
  const isLong = head.readInt16BE(50) === 1;
  const numGlyphs = maxp.readUInt16BE(4);
  const offsetOf = (/** @type {number} */ gid) => isLong ? loca.readUInt32BE(gid * 4) : loca.readUInt16BE(gid * 2) * 2;
  const r = (/** @type {number} */ v) => Math.round(v);
  /** @param {number} gid */
  function decode(gid, depth = 0) {
    if (gid < 0 || gid >= numGlyphs || depth > 8) return '';
    const start = offsetOf(gid), end = offsetOf(gid + 1);
    if (end <= start) return '';
    const nContours = glyf.readInt16BE(start);
    let pos = start + 10;
    /** @type {string[]} */
  const cmds = [];
    if (nContours >= 0) {
      const endPts = [];
      for (let i = 0; i < nContours; i++) { endPts.push(glyf.readUInt16BE(pos)); pos += 2; }
      const nPts = nContours ? required(endPts[nContours - 1]) + 1 : 0;
      const instrLen = glyf.readUInt16BE(pos); pos += 2 + instrLen;
      const flags = [];
      while (flags.length < nPts) {
        const f = glyf.readUInt8(pos++); flags.push(f);
        if (f & 0x08) { const rep = glyf.readUInt8(pos++); for (let k = 0; k < rep; k++) flags.push(f); }
      }
      /** @type {number[]} */ const xs = [];
      /** @type {number[]} */ const ys = [];
      let x = 0, y = 0;
      for (let i = 0; i < nPts; i++) {
        const f = required(flags[i]);
        if (f & 0x02) { const d = glyf.readUInt8(pos++); x += (f & 0x10) ? d : -d; }
        else if (!(f & 0x10)) { x += glyf.readInt16BE(pos); pos += 2; }
        xs[i] = x;
      }
      for (let i = 0; i < nPts; i++) {
        const f = required(flags[i]);
        if (f & 0x04) { const d = glyf.readUInt8(pos++); y += (f & 0x20) ? d : -d; }
        else if (!(f & 0x20)) { y += glyf.readInt16BE(pos); pos += 2; }
        ys[i] = y;
      }
      let first = 0;
      for (let c = 0; c < nContours; c++) {
        const last = required(endPts[c]);
        if (last < first) { first = last + 1; continue; }
        const pts = [];
        for (let i = first; i <= last; i++) pts.push({ x: required(xs[i]), y: required(ys[i]), on: !!(required(flags[i]) & 0x01) });
        const len = pts.length;
        const startPt = required(pts[0]).on ? required(pts[0]) : (required(pts[len - 1]).on ? required(pts[len - 1]) : { x: (required(pts[0]).x + required(pts[len - 1]).x) / 2, y: (required(pts[0]).y + required(pts[len - 1]).y) / 2, on: true });
        const sIdx = required(pts[0]).on ? 1 : 0;
        cmds.push(`M${r(startPt.x)} ${r(startPt.y)}`);
        let i = sIdx;
        while (i < len) {
          const p = required(pts[i]);
          if (p.on) { cmds.push(`L${r(p.x)} ${r(p.y)}`); i++; }
          else {
            const nxt = required(pts[(i + 1) % len]);
            const ex = nxt.on ? nxt.x : (p.x + nxt.x) / 2;
            const ey = nxt.on ? nxt.y : (p.y + nxt.y) / 2;
            cmds.push(`Q${r(p.x)} ${r(p.y)} ${r(ex)} ${r(ey)}`);
            i += nxt.on ? 2 : 1;
          }
        }
        cmds.push('Z');
        first = last + 1;
      }
      return cmds.join('');
    }
    // Composite glyph
    let more = true;
    while (more) {
      const f = glyf.readUInt16BE(pos); pos += 2;
      const cg = glyf.readUInt16BE(pos); pos += 2;
      let dx = 0, dy = 0;
      if (f & 0x0001) { // ARG_1_AND_2_ARE_WORDS
        dx = (f & 0x0002) ? glyf.readInt16BE(pos) : 0;
        dy = (f & 0x0002) ? glyf.readInt16BE(pos + 2) : 0;
        pos += 4;
      } else {
        dx = (f & 0x0002) ? glyf.readInt8(pos) : 0;
        dy = (f & 0x0002) ? glyf.readInt8(pos + 1) : 0;
        pos += 2;
      }
      let a = 1, b = 0, c = 0, d = 1;
      if (f & 0x0008) { a = d = glyf.readInt16BE(pos) / 16384; pos += 2; }
      else if (f & 0x0040) { a = glyf.readInt16BE(pos) / 16384; d = glyf.readInt16BE(pos + 2) / 16384; pos += 4; }
      else if (f & 0x0080) {
        a = glyf.readInt16BE(pos) / 16384; b = glyf.readInt16BE(pos + 2) / 16384;
        c = glyf.readInt16BE(pos + 4) / 16384; d = glyf.readInt16BE(pos + 6) / 16384; pos += 8;
      }
      const sub = decode(cg, depth + 1);
      if (sub) {
        const toks = sub.match(/[MLQZ]|-?\d+(?:\.\d+)?/g) || [];
        let ti = 0;
        while (ti < toks.length) {
          const cmd = required(toks[ti++]);
          if (cmd === 'Z') cmds.push('Z');
          else if (cmd === 'M' || cmd === 'L') {
            const px = +required(toks[ti++]), py = +required(toks[ti++]);
            cmds.push(`${cmd}${r(a * px + c * py + dx)} ${r(b * px + d * py + dy)}`);
          } else if (cmd === 'Q') {
            const x1 = +required(toks[ti++]), y1 = +required(toks[ti++]), x2 = +required(toks[ti++]), y2 = +required(toks[ti++]);
            cmds.push(`Q${r(a * x1 + c * y1 + dx)} ${r(b * x1 + d * y1 + dy)} ${r(a * x2 + c * y2 + dx)} ${r(b * x2 + d * y2 + dy)}`);
          }
        }
      }
      more = !!(f & 0x0020);
    }
    return cmds.join('');
  }
  return decode;
}

// Compute exact bounding box by sampling quadratic/cubic Beziers along path d
/** @param {string} d @param {number} spUnits */
function pathBBox(d, spUnits) {
  let xMin = Infinity, yMin = Infinity, xMax = -Infinity, yMax = -Infinity;
  /** @param {number} px @param {number} py */
  const pt = (px, py) => {
    if (px < xMin) xMin = px;
    if (py < yMin) yMin = py;
    if (px > xMax) xMax = px;
    if (py > yMax) yMax = py;
  };
  let cx = 0, cy = 0;
  const tokens = d.match(/[MLQCZ]|-?\d+(?:\.\d+)?/g) || [];
  let i = 0;
  while (i < tokens.length) {
    const t = required(tokens[i++]);
    if (t === 'M' || t === 'L') {
      cx = +required(tokens[i++]); cy = +required(tokens[i++]);
      pt(cx, cy);
    } else if (t === 'Q') {
      const x1 = +required(tokens[i++]), y1 = +required(tokens[i++]);
      const x2 = +required(tokens[i++]), y2 = +required(tokens[i++]);
      for (let s = 1; s <= 16; s++) {
        const u = s / 16, m = 1 - u;
        pt(m * m * cx + 2 * m * u * x1 + u * u * x2, m * m * cy + 2 * m * u * y1 + u * u * y2);
      }
      cx = x2; cy = y2;
    } else if (t === 'C') {
      const x1 = +required(tokens[i++]), y1 = +required(tokens[i++]);
      const x2 = +required(tokens[i++]), y2 = +required(tokens[i++]);
      const x3 = +required(tokens[i++]), y3 = +required(tokens[i++]);
      for (let s = 1; s <= 16; s++) {
        const u = s / 16, m = 1 - u;
        pt(
          m * m * m * cx + 3 * m * m * u * x1 + 3 * m * u * u * x2 + u * u * u * x3,
          m * m * m * cy + 3 * m * m * u * y1 + 3 * m * u * u * y2 + u * u * u * y3,
        );
      }
      cx = x3; cy = y3;
    }
  }
  return [xMin / spUnits, yMin / spUnits, xMax / spUnits, yMax / spUnits];
}

// ======================================================================= Main
/** @param {string} dir @param {(f:string)=>boolean} pred @param {string} label */
function autoFind(dir, pred, label) {
  const hit = fs.readdirSync(dir).find(pred);
  if (!hit) throw new Error(`Could not auto-detect ${label} in ${dir}`);
  return path.join(dir, hit);
}
const fontPath = fontArg ? path.resolve(fontArg) : autoFind(srcDir, f => /\.(otf|ttf)$/i.test(f), 'font file');
const metaPath = metaArg ? path.resolve(metaArg) : autoFind(srcDir, f => /_metadata\.json$/i.test(f) || (/\.json$/i.test(f) && f !== 'glyphnames.json'), 'metadata JSON');
const namesPath = namesArg ? path.resolve(namesArg) : path.join(srcDir, 'glyphnames.json');

const otf = fs.readFileSync(fontPath);
/** @type {{fontName?: string, fontVersion?: number|string, engravingDefaults?: Record<string, number>,
 * glyphBBoxes?: Record<string, { bBoxSW: [number,number], bBoxNE: [number,number] }>,
 * glyphsWithAnchors?: Record<string, {stemUpSE?: number[], stemDownNW?: number[], opticalCenter?: number[]}>}} */
const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
/** @type {Record<string, {codepoint: string}>} */
const names = JSON.parse(fs.readFileSync(namesPath, 'utf8'));

const tables = readTables(otf);
const unitsPerEm = required(tables.get('head')).readUInt16BE(18);
const spUnits = unitsPerEm / 4;
const cmap = readCmap(required(tables.get('cmap')));
let decodeGlyph;
if (tables.has('CFF ')) {
  const cff = parseCFF(required(tables.get('CFF ')));
  decodeGlyph = (/** @type {number} */ gid) => decodeType2(cff, gid);
} else if (tables.has('glyf') && tables.has('loca') && tables.has('maxp')) {
  decodeGlyph = parseGlyf(tables);
} else {
  throw new Error(`Font ${fontPath} has neither CFF nor glyf table`);
}

const r3 = (/** @type {number} */ v) => Math.round(v * 1000) / 1000;
/** @type {Record<string, number>} */
const defaults = {};
for (const k of DEFAULTS_KEYS) {
  if (typeof meta.engravingDefaults?.[k] !== 'number') {
    if (allowMissing) { console.warn(`warn: missing engravingDefaults.${k}`); continue; }
    throw new Error(`Missing engravingDefaults.${k}`);
  }
  defaults[k] = r3(meta.engravingDefaults[k]);
}

/** @type {Record<string, Glyph>} */
const gOut = {};
let maxErr = 0, skipped = 0;
for (const name of GLYPHS) {
  const info = names[name];
  if (!info || !info.codepoint) {
    if (allowMissing) { console.warn(`warn: unknown SMuFL glyph ${name}`); skipped++; continue; }
    throw new Error(`Unknown SMuFL glyph: ${name}`);
  }
  const cp = parseInt(info.codepoint.replace('U+', ''), 16);
  const gid = cmap.get(cp);
  if (!gid) {
    if (allowMissing) { console.warn(`warn: ${name} (${info.codepoint}) missing from cmap`); skipped++; continue; }
    throw new Error(`Glyph ${name} (${info.codepoint}) not found in ${path.basename(fontPath)} cmap`);
  }
  const d = decodeGlyph(gid);
  if (!d) {
    if (allowMissing) { console.warn(`warn: empty path for ${name}`); skipped++; continue; }
    throw new Error(`Empty path for glyph ${name}`);
  }

  const computed = pathBBox(d, spUnits);
  const bb = meta.glyphBBoxes?.[name];
  let expected = computed;
  if (bb?.bBoxSW && bb?.bBoxNE) {
    expected = [bb.bBoxSW[0], bb.bBoxSW[1], bb.bBoxNE[0], bb.bBoxNE[1]];
    for (let k = 0; k < 4; k++) {
      const err = Math.abs(required(computed[k]) - required(expected[k]));
      if (err > maxErr) maxErr = err;
      if (err > bboxTol) {
        throw new Error(`BBox mismatch for ${name}[${k}]: got ${required(computed[k]).toFixed(3)}, want ${required(expected[k]).toFixed(3)} (tol=${bboxTol})`);
      }
    }
  } else if (allowMissing) {
    console.warn(`warn: ${name} missing from glyphBBoxes, using computed bbox`);
  } else {
    throw new Error(`Glyph ${name} missing from ${path.basename(metaPath)} glyphBBoxes`);
  }

  /** @type {Glyph} */
  const entry = {
    b: expected.map(r3),
    d,
  };
  const anch = meta.glyphsWithAnchors?.[name];
  if (anch?.stemUpSE) entry.u = anch.stemUpSE.map(r3);
  if (anch?.stemDownNW) entry.n = anch.stemDownNW.map(r3);
  if (anch?.opticalCenter) entry.o = anch.opticalCenter.map(r3);
  gOut[name] = entry;
}

const payload = {
  font: meta.fontName || path.basename(fontPath, path.extname(fontPath)),
  version: meta.fontVersion || '',
  spUnits,
  d: defaults,
  g: gOut,
};

const jsonStr = JSON.stringify(payload);
console.log(`baked ${Object.keys(gOut).length}/${GLYPHS.length} ${payload.font} ${payload.version} glyphs (spUnits=${spUnits}, maxBBoxErr=${maxErr.toFixed(4)} sp, skipped=${skipped}, ${(jsonStr.length / 1024).toFixed(1)} KB)`);

if (!dryRun) {
  if (jsonOut) {
    const absJson = path.resolve(jsonOut);
    fs.mkdirSync(path.dirname(absJson), { recursive: true });
    fs.writeFileSync(absJson, jsonStr, 'utf8');
    console.log(`wrote ${absJson}`);
  } else {
    const jsBlock = `// @smufl:begin\n`
      + `// Baked from ${payload.font} ${payload.version} (SIL Open Font License 1.1; tools/fonts/${payload.font}-OFL.txt)\n`
      + `// Generated by tools/smufl_bake.mjs — do not hand-edit.\n`
      + `/** @satisfies {{g: Record<string,Glyph>, d:Record<string,number>, font:string, version:number|string, spUnits:number}} */\n`
      + `const SMUFL = ${jsonStr};\n`
      + `// @smufl:end`;
    let src = fs.readFileSync(outFile, 'utf8');
    const start = src.indexOf('// @smufl:begin');
    const end = src.indexOf('// @smufl:end');
    if (start < 0 || end < start) {
      throw new Error(`Missing // @smufl:begin ... // @smufl:end markers in ${outFile}`);
    }
    src = src.slice(0, start) + jsBlock + src.slice(end + '// @smufl:end'.length);
    fs.writeFileSync(outFile, src, 'utf8');
    console.log(`wrote ${outFile}`);
  }
}
