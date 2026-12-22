// STELLATE 88 system software: an instrument from files (docs/STELLATE88.md section 42). Bring your own: a folder of
// WAVs named by note, an SFZ with its samples, or a SoundFont (.sf2), made one zoned, velocity-layered instrument of
// the machine's own samples (the user's: in the song's RAM, the EXPANDED card's when it has one).
//
//   I.noteIn(name) / I.velIn(name)   a note (MIDI, middle C C4 = 60) and a dynamic (1 soft .. 7 loud) in a file name
//   I.readWav(bytes)                 a PCM or float WAV -> {rate, data: Float32Array mono, loop: [s, e] | null} | null
//   I.fromNamed(files)               files whose names hold notes -> {name, parts}
//   I.fromSFZ(text, files, name)     an SFZ's regions, its samples among the files -> {name, parts}
//   I.fromSF2(bytes, name)           a SoundFont's first preset -> {name, parts}
//   I.plan(files)                    which of these, for dropped files: {name, parts} | null
//   I.load(plan)                     each part imported and made a zone (M.importSample, M.sampleZone)
//     a part: {name, wav (bytes), root, lo, hi, vel (layer 1..), rr, tune (cents above its root), loop, peak}
// Loaded after png.js. Defines window.S88Inst.
(function () {
'use strict';
const I = window.S88Inst = /** @type {S88InstApi} */ ({});
const P = () => window.S88PNG;
const M = () => window.S88;
const MAX_S = 12; // seconds a sample (the engine's import: engine.js)
// a part before its keys and layer are set (zoneUp sets them)
/** @typedef {Omit<InstPart, 'lo' | 'hi' | 'vel'> & { lo?: number, hi?: number, vel?: number }} RawPart */
// a SoundFont generator: its amount as a range (lo, hi) or a number (v); a zone's generators, by op
/** @typedef {{ op: number, lo: number, hi: number, v: number }} Gen */
/** @typedef {Record<number, Gen>} Zone */

// ======================================================================= names
/** @type {Record<string, number>} */
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** @param {string | null | undefined} n */
const base = n => String(n || '').replace(/^.*[\\/]/, '').replace(/\.[a-z0-9]+$/i, '');
// the last note name in it (C4, C#4, Db4, F#-1, a4), else a MIDI number 0..127 standing alone; null for none
I.noteIn = name => {
  const b = base(name), re = /(?:^|[^A-Za-z0-9])([A-Ga-g])(#|s|b|♯|♭)?(-?[0-9])(?![0-9])/g;
  let m, last = null;
  while ((m = re.exec(b))) last = m;
  if (last) {
    const acc = last[2] === '#' || last[2] === 's' || last[2] === '♯' ? 1 : last[2] === 'b' || last[2] === '♭' ? -1 : 0;
    const n = STEP[last[1].toUpperCase()] + acc + (parseInt(last[3], 10) + 1) * 12;
    return n >= 0 && n <= 127 ? n : null;
  }
  const nums = [...b.matchAll(/(?:^|[^0-9A-Za-z])([0-9]{1,3})(?=$|[^0-9A-Za-z])/g)].map(x => parseInt(x[1], 10)).filter(x => x >= 12 && x <= 120);
  return nums.length ? nums[0] : null;
};
/** @type {Record<string, number>} */
const DYN = { ppp: 1, pp: 2, p: 3, mp: 4, mf: 5, f: 6, ff: 7, fff: 8 };
// a dynamic: v3, vel2, layer1, L4, or pp..fff as a word of its own; null for none
I.velIn = name => {
  const b = base(name);
  let m = /(?:^|[^A-Za-z])(?:v|vel|velocity|layer|l)[_-]?([0-9]{1,3})(?![0-9])/i.exec(b);
  if (m) return parseInt(m[1], 10);
  m = /(?:^|[^A-Za-z])(ppp|pp|p|mp|mf|f|ff|fff)(?![A-Za-z])/.exec(b);
  return m ? DYN[m[1]] : null;
};
/** @param {string} name */
const rrIn = name => { const m = /(?:^|[^A-Za-z])rr[_-]?([0-9]{1,2})(?![0-9])/i.exec(base(name)); return m ? parseInt(m[1], 10) : 1; };
// the instrument's name: what the files' names share, less notes and dynamics (else the folder's), 14 letters
/** @param {{ name: string, path?: string }[]} files @param {string} [fallback] */
const nameOf = (files, fallback) => {
  const words = files.map(f => base(f.name).toUpperCase().replace(/[_\-.]+/g, ' ').split(' ').filter(w => w && !/^[A-G](#|S|B)?-?[0-9]$/.test(w) && !/^[0-9]+$/.test(w) && !/^(V|VEL|L|RR)[0-9]+$/.test(w) && !DYN[w.toLowerCase()]));
  const shared = (words[0] || []).filter(w => words.every(ws => ws.includes(w)));
  const dir = (files[0] && /([^\\/]+)[\\/][^\\/]+$/.exec(files[0].path || '') || [])[1];
  return (shared.join(' ') || (dir || '').toUpperCase() || fallback || 'INSTRUMENT').slice(0, 14).trim();
};

// ======================================================================= a WAV, read here (its level and its loop)
I.readWav = bytes => {
  if (!bytes || bytes.length < 44) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), tag = /** @param {number} o */ o => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;
  /** @type {{ code: number, ch: number, rate: number, bits: number } | null} */
  let fmt = null;
  /** @type {number[] | null} */
  let data = null, loop = null;
  for (let o = 12; o + 8 <= bytes.length;) {
    const id = tag(o), n = dv.getUint32(o + 4, true), b = o + 8;
    if (id === 'fmt ') { fmt = { code: dv.getUint16(b, true), ch: dv.getUint16(b + 2, true), rate: dv.getUint32(b + 4, true), bits: dv.getUint16(b + 14, true) }; if (fmt.code === 0xfffe && n >= 26) fmt.code = dv.getUint16(b + 24, true); } // (extensible: its subformat)
    else if (id === 'data') data = [b, Math.min(n, bytes.length - b)];
    else if (id === 'smpl' && n >= 36 + 24 && dv.getUint32(b + 28, true) > 0) loop = [dv.getUint32(b + 36 + 8, true), dv.getUint32(b + 36 + 12, true) + 1];
    o = b + n + (n & 1);
  }
  if (!fmt || !data || !fmt.ch) return null;
  const code = fmt.code;
  const w = fmt.bits / 8, frames = Math.floor(data[1] / (w * fmt.ch)), out = new Float32Array(frames);
  if (!(code === 1 && (w === 1 || w === 2 || w === 3 || w === 4)) && !(code === 3 && w === 4)) return null;
  for (let i = 0; i < frames; ++i) {
    let sum = 0;
    for (let c = 0; c < fmt.ch; ++c) {
      const o = data[0] + (i * fmt.ch + c) * w;
      sum += code === 3 ? dv.getFloat32(o, true) : w === 1 ? (bytes[o] - 128) / 128 : w === 2 ? dv.getInt16(o, true) / 32768 : w === 3 ? ((bytes[o] | bytes[o + 1] << 8 | bytes[o + 2] << 16) << 8 >> 8) / 8388608 : dv.getInt32(o, true) / 2147483648;
    }
    out[i] = sum / fmt.ch;
  }
  return { rate: fmt.rate, data: out, loop: loop && loop[1] - loop[0] >= 8 && loop[1] <= frames ? loop : null };
};
/** @param {Float32Array} d */
const peakOf = d => { let p = 0; for (let i = 0; i < d.length; ++i) p = Math.max(p, Math.abs(d[i])); return p; };

// ======================================================================= zones and layers
// each root's keys run halfway to the next root's (the lowest down to 0, the highest up to 127); a sample's own range
// when it has one. The layers: its distinct dynamics, soft to loud, numbered 1..
/** @param {RawPart[]} parts @returns {InstPart[]} */
const zoneUp = parts => {
  const roots = [...new Set(parts.filter(p => p.lo == null).map(p => p.root))].sort((a, b) => a - b);
  for (const p of parts) if (p.lo == null) {
    const k = roots.indexOf(p.root);
    p.lo = k === 0 ? 0 : Math.floor((roots[k - 1] + p.root) / 2) + 1;
    p.hi = k === roots.length - 1 ? 127 : Math.floor((p.root + roots[k + 1]) / 2);
  }
  const dyns = [...new Set(parts.map(p => p.dyn))].sort((a, b) => a - b);
  for (const p of parts) p.vel = dyns.indexOf(p.dyn) + 1;
  return /** @type {InstPart[]} */ (parts); // (every part's lo, hi and vel set now)
};
// the levels as recorded: each part's peak over the loudest's (an import is normalised, so this puts them back)
/** @param {InstPart[]} parts */
const level = parts => {
  const known = parts.filter(p => /** @type {number} */ (p.peak) > 0), top = known.length ? Math.max(...known.map(p => /** @type {number} */ (p.peak))) : 0; // (the known: numbers)
  for (const p of parts) { const pk = /** @type {number} */ (p.peak); p.peak = top > 0 && pk > 0 ? 0.95 * pk / top : null; } // (before this, every peak a number)
  return parts;
};

// a loop's frames as the engine holds the sample: its own rate up to 48 kHz, 48 above (Bank::addSample)
const kept = (/** @type {number} */ rate) => Math.min(rate, 48000) / rate;
// a folder of WAVs named by note (and dynamic): null when fewer than two hold a note
I.fromNamed = files => {
  const named = files.filter(f => I.noteIn(f.name) != null);
  if (named.length < 2) return null;
  /** @type {RawPart[]} */
  const parts = named.map(f => {
    const w = I.readWav(f.bytes);
    return { name: base(f.name).slice(0, 14).toUpperCase(), wav: f.bytes, root: /** @type {number} */ (I.noteIn(f.name)), dyn: I.velIn(f.name) || 0, rr: rrIn(f.name), tune: 0,
      loop: w && w.loop ? w.loop.map(x => Math.round(x * kept(w.rate))) : null, peak: w ? peakOf(w.data) : 0 };
  });
  return { name: nameOf(named), parts: level(zoneUp(parts)) };
};

// ======================================================================= SFZ
/** @param {string} v */
const sfzNote = v => { const n = parseInt(v, 10); return String(n) === String(v).trim() ? n : I.noteIn('x ' + v); };
I.fromSFZ = (text, files, name) => {
  const clean = String(text).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const byName = new Map(files.map(f => [base(f.name).toLowerCase() + '.' + (/\.([a-z0-9]+)$/i.exec(f.name) || ['', ''])[1].toLowerCase(), f]));
  /** @type {{ from: Record<string, string>, own: Record<string, string> }[]} */
  const regions = [];
  /** @type {Record<string, string>} */
  let control = {};
  /** @type {Record<string, string>} */
  let global = {};
  /** @type {Record<string, string>} */
  let group = {};
  /** @type {Record<string, string> | null} */
  let cur = null;
  /** @type {string | null} */
  let where = null;
  const opRe = /([A-Za-z_][A-Za-z0-9_]*)=([^\s<]*(?:\s+(?![A-Za-z_][A-Za-z0-9_]*=)[^\s<=]+)*)/g;
  for (const tok of clean.split(/(<[a-z_]+>)/)) {
    const h = /^<([a-z_]+)>$/.exec(tok);
    if (h) {
      where = h[1];
      if (where === 'region') { cur = {}; regions.push({ from: Object.assign({}, global, group), own: cur }); } else if (where === 'group') { group = {}; cur = null; } else if (where === 'global' || where === 'master') { global = where === 'global' ? {} : global; group = {}; cur = null; } else if (where === 'control') { control = {}; cur = null; }
      continue;
    }
    let m; opRe.lastIndex = 0;
    while ((m = opRe.exec(tok))) {
      const k = m[1].toLowerCase(), v = m[2].trim();
      (where === 'region' ? /** @type {Record<string, string>} */ (cur) : where === 'group' ? group : where === 'control' ? control : global)[k] = v;
    }
  }
  /** @type {RawPart[]} */
  const parts = [];
  for (const r of regions) {
    const o = Object.assign({}, r.from, r.own);
    if (!o.sample) continue;
    const path = ((control.default_path || '') + o.sample).replace(/\\/g, '/'), f = byName.get(path.replace(/^.*\//, '').toLowerCase());
    if (!f) continue;
    const key = o.key != null ? sfzNote(o.key) : null, lo = o.lokey != null ? sfzNote(o.lokey) : key, hi = o.hikey != null ? sfzNote(o.hikey) : key;
    const root = o.pitch_keycenter != null ? sfzNote(o.pitch_keycenter) : key != null ? key : lo != null ? lo : 60;
    const w = I.readWav(f.bytes), sc = w ? kept(w.rate) : 1;
    const loop = o.loop_start != null && o.loop_end != null && o.loop_mode !== 'no_loop' && o.loop_mode !== 'one_shot' ? [Math.round(+o.loop_start * sc), Math.round((+o.loop_end + 1) * sc)] : w && w.loop ? w.loop.map(x => Math.round(x * sc)) : null;
    parts.push({ name: base(f.name).slice(0, 14).toUpperCase(), wav: f.bytes, root: root == null ? 60 : root, lo: lo == null ? 0 : lo, hi: hi == null ? 127 : Math.max(lo || 0, hi),
      dyn: o.lovel != null ? +o.lovel : 0, rr: 1, tune: -((+o.tune || 0) + 100 * (+o.transpose || 0)), loop, peak: w ? peakOf(w.data) : 0 });
  }
  if (!parts.length) return null;
  return { name: (name || nameOf(parts.map(p => ({ name: p.name })))).slice(0, 14).toUpperCase(), parts: level(zoneUp(parts)) };
};

// ======================================================================= SoundFont 2
// its first preset (the lowest bank and number): each sample once (the zones that share it joined: their key ranges, the
// lowest velocity), the left of a stereo pair
I.fromSF2 = (bytes, name) => {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), tag = /** @param {number} o */ o => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  if (bytes.length < 12 || tag(0) !== 'RIFF' || tag(8) !== 'sfbk') return null;
  /** @type {Record<string, [number, number]>} */
  const chunks = {};
  /** @param {number} a @param {number} b */
  const walk = (a, b) => { for (let o = a; o + 8 <= b;) { const id = tag(o), n = dv.getUint32(o + 4, true); if (id === 'LIST') walk(o + 12, o + 8 + n); else chunks[id] = [o + 8, n]; o += 8 + n + (n & 1); } };
  walk(12, bytes.length);
  for (const k of ['smpl', 'phdr', 'pbag', 'pgen', 'inst', 'ibag', 'igen', 'shdr']) if (!chunks[k]) return null;
  /** @param {string} k @param {number} size */
  const recs = (k, size) => { const [o, n] = chunks[k], out = []; for (let i = 0; i + size <= n; i += size) out.push(o + i); return out; };
  /** @param {number} o @param {number} n */
  const str = (o, n) => { let s = ''; for (let i = 0; i < n && bytes[o + i]; ++i) s += String.fromCharCode(bytes[o + i]); return s.trim(); };
  const phdr = recs('phdr', 38).map(o => ({ name: str(o, 20), preset: dv.getUint16(o + 20, true), bank: dv.getUint16(o + 22, true), bag: dv.getUint16(o + 24, true) }));
  const pbag = recs('pbag', 4).map(o => dv.getUint16(o, true)), ibag = recs('ibag', 4).map(o => dv.getUint16(o, true));
  /** @param {string} k @returns {Gen[]} */
  const gens = k => recs(k, 4).map(o => ({ op: dv.getUint16(o, true), lo: bytes[o + 2], hi: bytes[o + 3], v: dv.getInt16(o + 2, true) }));
  const pgen = gens('pgen'), igen = gens('igen');
  const inst = recs('inst', 22).map(o => ({ name: str(o, 20), bag: dv.getUint16(o + 20, true) }));
  const shdr = recs('shdr', 46).map(o => ({ name: str(o, 20), start: dv.getUint32(o + 20, true), end: dv.getUint32(o + 24, true), ls: dv.getUint32(o + 28, true), le: dv.getUint32(o + 32, true),
    rate: dv.getUint32(o + 36, true), pitch: bytes[o + 40], corr: dv.getInt8(o + 41), type: dv.getUint16(o + 44, true) }));
  /** @param {number[]} bags @param {Gen[]} gen @param {number} a @param {number} b */
  const zones = (bags, gen, a, b) => { const out = /** @type {Zone[]} */ ([]); for (let z = a; z < b; ++z) { const g = /** @type {Zone} */ ({}); for (let k = bags[z]; k < bags[z + 1]; ++k) g[gen[k].op] = gen[k]; out.push(g); } return out; };
  const presets = phdr.slice(0, -1).map((p, i) => Object.assign(p, { end: phdr[i + 1].bag })).sort((a, b) => a.bank - b.bank || a.preset - b.preset);
  if (!presets.length) return null;
  const pr = presets[0], smpl = chunks.smpl[0];
  /** @param {Zone} g @param {number} op @param {number} lo @param {number} hi */
  const range = (g, op, lo, hi) => g[op] ? [Math.max(lo, g[op].lo), Math.min(hi, g[op].hi)] : [lo, hi];
  /** @type {Map<number, { s: typeof shdr[number], st: number, en: number, root: number, lo: number, hi: number, dyn: number, tune: number, loop: number[] | null }>} */
  const byKey = new Map();
  const pz = zones(pbag, pgen, pr.bag, pr.end), pglob = /** @type {Zone} */ (pz.length && !pz[0][41] ? pz[0] : {});
  for (const pg of pz) {
    if (!pg[41]) continue;
    const ins = inst[pg[41].v & 0xffff], next = inst[(pg[41].v & 0xffff) + 1];
    if (!ins || !next) continue;
    const iz = zones(ibag, igen, ins.bag, next.bag), iglob = /** @type {Zone} */ (iz.length && !iz[0][53] ? iz[0] : {});
    const [pkl, pkh] = range(Object.assign({}, pglob, pg), 43, 0, 127), [pvl, pvh] = range(Object.assign({}, pglob, pg), 44, 0, 127);
    for (const z of iz) {
      if (!z[53]) continue;
      const g = Object.assign({}, iglob, z), s = shdr[g[53].v & 0xffff];
      if (!s || s.type & 0x8000 || s.type === 4 || s.end <= s.start) continue; // (ROM samples; the right of a pair)
      const [kl, kh] = range(g, 43, pkl, pkh), [vl, vh] = range(g, 44, pvl, pvh);
      if (kl > kh || vl > vh) continue;
      const add = /** @param {number} op */ op => (g[op] ? g[op].v : 0);
      const st = s.start + add(0) + 32768 * add(4), en = s.end + add(1) + 32768 * add(12);
      const root = g[58] && g[58].v >= 0 ? g[58].v : s.pitch, key = g[53].v & 0xffff; // (a sample once: FluidR3's nine velocity zones are one sample through a filter)
      const loops = (add(54) & 1) === 1, ls = s.ls + add(2) + 32768 * add(45) - st, le = s.le + add(3) + 32768 * add(50) - st;
      const tune = -(s.corr + 100 * add(51) + add(52) + 100 * ((pg[51] || pglob[51] || { v: 0 }).v) + ((pg[52] || pglob[52] || { v: 0 }).v));
      const have = byKey.get(key);
      if (have) { have.lo = Math.min(have.lo, kl); have.hi = Math.max(have.hi, kh); have.dyn = Math.min(have.dyn, vl); continue; }
      byKey.set(key, { s, st, en, root: root > 127 ? 60 : root, lo: kl, hi: kh, dyn: vl, tune, loop: loops && ls >= 0 && le - ls >= 8 ? [ls, le] : null });
    }
  }
  /** @type {RawPart[]} */
  const parts = [];
  for (const z of byKey.values()) {
    const n = Math.min(z.en - z.st, Math.floor(z.s.rate * MAX_S)), pcm = new Int16Array(n);
    for (let i = 0; i < n; ++i) { const o = smpl + 2 * (z.st + i); pcm[i] = o + 1 < bytes.length ? dv.getInt16(o, true) : 0; }
    let pk = 0; for (let i = 0; i < n; ++i) pk = Math.max(pk, Math.abs(pcm[i]));
    const sc = kept(z.s.rate);
    parts.push({ name: z.s.name.slice(0, 14).toUpperCase(), wav: P().wav(pcm, z.s.rate), root: z.root, lo: z.lo, hi: z.hi, dyn: z.dyn, rr: 1, tune: z.tune,
      loop: z.loop && z.loop[1] <= n ? z.loop.map(x => Math.round(x * sc)) : null, peak: pk / 32768 });
  }
  if (!parts.length) return null;
  return { name: (name || pr.name || 'SOUNDFONT').toUpperCase().slice(0, 14).trim(), parts: level(zoneUp(parts)) };
};

// ======================================================================= dropped files -> an instrument, or null
/** @param {string} n */
const ext = n => (/\.([a-z0-9]+)$/i.exec(String(n || '')) || ['', ''])[1].toLowerCase();
I.plan = files => {
  const sf2 = files.find(f => ext(f.name) === 'sf2');
  if (sf2) return I.fromSF2(sf2.bytes, base(sf2.name).toUpperCase());
  const sfz = files.find(f => ext(f.name) === 'sfz');
  if (sfz) return I.fromSFZ(new TextDecoder().decode(sfz.bytes), files, base(sfz.name).toUpperCase());
  return I.fromNamed(files.filter(f => ['wav', 'wave', 'aif', 'aiff', 'flac'].includes(ext(f.name))));
};
// each part imported (in the RAM's room), then made its zone: {name, zones, layers, got, first} (got < parts: RAM full)
I.load = async plan => {
  const m = M();
  let got = 0, first = -1;
  for (const p of plan.parts) {
    const w = p.wav, i = await m.importSample(w.slice().buffer, p.name, true);
    if (typeof i !== 'number' || i < 0) break;
    await m.sampleZone(i, { group: plan.name, root: p.root, lo: p.lo, hi: p.hi, vel: p.vel, rr: p.rr || 1, tune: p.tune || 0, loop: p.loop || null, peak: p.peak == null ? undefined : p.peak }, true);
    if (first < 0) first = i;
    ++got;
  }
  if (m.refreshSamples) await m.refreshSamples();
  const zones = new Set(plan.parts.slice(0, got).map(p => p.lo + ':' + p.hi)).size, layers = Math.max(0, ...plan.parts.slice(0, got).map(p => p.vel));
  return { name: plan.name, zones, layers, got, first, of: plan.parts.length };
};
})();
