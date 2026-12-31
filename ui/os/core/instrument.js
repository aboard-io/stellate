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
const MAX_FRAMES = 12000000; // same upper bound as the WAV reader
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
  if (last && last[1] && last[3]) {
    const acc = last[2] === '#' || last[2] === 's' || last[2] === '♯' ? 1 : last[2] === 'b' || last[2] === '♭' ? -1 : 0;
    const n = (STEP[last[1].toUpperCase()] ?? 0) + acc + (parseInt(last[3], 10) + 1) * 12;
    return n >= 0 && n <= 127 ? n : null;
  }
  const nums = [...b.matchAll(/(?:^|[^0-9A-Za-z])([0-9]{1,3})(?=$|[^0-9A-Za-z])/g)].map(x => parseInt(x[1] || '', 10)).filter(x => x >= 12 && x <= 120);
  return nums[0] ?? null;
};
/** @type {Record<string, number>} */
const DYN = { ppp: 1, pp: 2, p: 3, mp: 4, mf: 5, f: 6, ff: 7, fff: 8 };
// a dynamic: v3, vel2, layer1, L4, or pp..fff as a word of its own; null for none
I.velIn = name => {
  const b = base(name);
  let m = /(?:^|[^A-Za-z])(?:v|vel|velocity|layer|l)[_-]?([0-9]{1,3})(?![0-9])/i.exec(b);
  if (m && m[1]) return parseInt(m[1], 10);
  m = /(?:^|[^A-Za-z])(ppp|pp|p|mp|mf|f|ff|fff)(?![A-Za-z])/.exec(b);
  return m && m[1] ? (DYN[m[1]] ?? null) : null;
};
/** @param {string} name */
const rrIn = name => { const m = /(?:^|[^A-Za-z])rr[_-]?([0-9]{1,2})(?![0-9])/i.exec(base(name)); return m && m[1] ? parseInt(m[1], 10) : 1; };
// the instrument's name: what the files' names share, less notes and dynamics (else the folder's), 14 letters
/** @param {{ name: string, path?: string | undefined }[]} files @param {string} [fallback] */
const nameOf = (files, fallback) => {
  const words = files.map(f => base(f.name).toUpperCase().replace(/[_\-.]+/g, ' ').split(' ').filter(w => w && !/^[A-G](#|S|B)?-?[0-9]$/.test(w) && !/^[0-9]+$/.test(w) && !/^(V|VEL|L|RR)[0-9]+$/.test(w) && !DYN[w.toLowerCase()]));
  const shared = (words[0] || []).filter(w => words.every(ws => ws.includes(w)));
  const dir = (files[0] && /([^\\/]+)[\\/][^\\/]+$/.exec(files[0].path || '') || [])[1];
  return (shared.join(' ') || (dir || '').toUpperCase() || fallback || 'INSTRUMENT').slice(0, 14).trim();
};

// ======================================================================= a WAV, read here (its level and its loop)
I.readWav = (bytes,compact=false) => {
  if (!bytes || bytes.length < 44) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  /** @param {number} o */
  const u8 = o => bytes[o] ?? 0;
  /** @param {number} o */
  const tag = o => String.fromCharCode(u8(o), u8(o + 1), u8(o + 2), u8(o + 3));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;
  /** @type {{ code: number, ch: number, rate: number, bits: number } | null} */
  let fmt = null;
  /** @type {[number, number] | null} */
  let data = null;
  /** @type {[number, number] | null} */
  let loop = null;
  /** @type {number | undefined} */
  let root;
  for (let o = 12; o + 8 <= bytes.length;) {
    const id = tag(o), n = dv.getUint32(o + 4, true), b = o + 8;
    if (b+n>bytes.length || id==='fmt ' && n<16) return null;
    if (id === 'fmt ') { fmt = { code: dv.getUint16(b, true), ch: dv.getUint16(b + 2, true), rate: dv.getUint32(b + 4, true), bits: dv.getUint16(b + 14, true) }; if (fmt.code === 0xfffe && n >= 26) fmt.code = dv.getUint16(b + 24, true); } // (extensible: its subformat)
    else if (id === 'data') data = [b, Math.min(n, bytes.length - b)];
    else if (id === 'smpl' && n>=36) {
      const note=dv.getUint32(b+12,true);
      if (note<=127) root=note;
      if (n>=60 && dv.getUint32(b+28,true)>0) loop=[dv.getUint32(b+44,true),dv.getUint32(b+48,true)+1];
    }
    o = b + n + (n & 1);
  }
  if (!fmt || !data || !fmt.ch || fmt.ch>2 || !fmt.bits || fmt.rate<1000 || fmt.rate>768000) return null;
  const code = fmt.code;
  const w = fmt.bits / 8, frames = Math.floor(data[1] / (w * fmt.ch));
  if (frames<1 || frames>MAX_FRAMES) return null;
  // During map planning retain just the original bytes and the header.
  // Decode one distinct file at a time when its channels enter the bank.
  const out = new Float32Array(compact?0:frames);
  const channels=!compact && fmt.ch===2?[new Float32Array(frames),new Float32Array(frames)]:null;
  if (!(code === 1 && (w === 1 || w === 2 || w === 3 || w === 4)) && !(code === 3 && w === 4)) return null;
  let peak=0;
  for (let i = 0; i < frames; ++i) {
    let sum = 0;
    for (let c = 0; c < fmt.ch; ++c) {
      const o = data[0] + (i * fmt.ch + c) * w;
      const sample = code === 3 ? dv.getFloat32(o, true) : w === 1 ? (u8(o) - 128) / 128 : w === 2 ? dv.getInt16(o, true) / 32768 : w === 3 ? ((u8(o) | u8(o + 1) << 8 | u8(o + 2) << 16) << 8 >> 8) / 8388608 : dv.getInt32(o, true) / 2147483648;
      if (!Number.isFinite(sample)) return null;
      peak=Math.max(peak,Math.abs(sample));
      const chBuf = channels?.[c];
      if (chBuf) chBuf[i]=sample;
      sum+=sample;
    }
    if (!compact) out[i] = sum / fmt.ch;
  }
  return { ...(root !== undefined ? { root } : {}), peak, frames, count:fmt.ch, rate: fmt.rate, data: out, channels, loop: loop && loop[1] - loop[0] >= 2 && loop[1] <= frames ? loop : null };
};
/** @param {Float32Array} d */
const peakOf = d => { let p = 0; for (let i = 0; i < d.length; ++i) p = Math.max(p, Math.abs(d[i] ?? 0)); return p; };

// ======================================================================= zones and layers
// each root's keys run halfway to the next root's (the lowest down to 0, the highest up to 127); a sample's own range
// when it has one. The layers: its distinct dynamics, soft to loud, numbered 1..
/** @param {RawPart[]} parts @returns {InstPart[]} */
const zoneUp = parts => {
  const roots = [...new Set(parts.filter(p => p.lo == null).map(p => p.root))].sort((a, b) => a - b);
  const dyns = [...new Set(parts.map(p => p.dyn))].sort((a, b) => a - b);
  return parts.map(p => {
    let lo = p.lo, hi = p.hi;
    if (lo == null) {
      const k = roots.indexOf(p.root);
      const prev = roots[k - 1] ?? 0, next = roots[k + 1] ?? 127;
      lo = k === 0 ? 0 : Math.floor((prev + p.root) / 2) + 1;
      hi = k === roots.length - 1 ? 127 : Math.floor((p.root + next) / 2);
    }
    return { ...p, lo, hi: hi ?? 127, vel: dyns.indexOf(p.dyn) + 1 };
  });
};
// the levels as recorded: each part's peak over the loudest's (an import is normalised, so this puts them back)
/** @param {InstPart[]} parts */
const level = parts => {
  const known = parts.filter(p => (p.peak ?? 0) > 0), top = known.length ? Math.max(...known.map(p => p.peak ?? 0)) : 0; // (the known: numbers)
  for (const p of parts) { const pk = p.peak ?? 0; p.peak = top > 0 && pk > 0 ? 0.95 * pk / top : null; } // (before this, every peak a number)
  return parts;
};

// a loop's frames as the engine holds the sample: its own rate up to 48 kHz, 48 above (Bank::addSample)
const kept = (/** @type {number} */ rate) => Math.min(rate, 48000) / rate;
// a folder of WAVs named by note (and dynamic): null when fewer than two hold a note
I.fromNamed = files => {
  /** @type {{ f: InstFile, root: number }[]} */
  const named = [];
  for (const f of files) { const root = I.noteIn(f.name); if (root != null) named.push({ f, root }); }
  if (named.length < 2) return null;
  /** @type {RawPart[]} */
  const parts = named.map(({ f, root }) => {
    const w = I.readWav(f.bytes,true);
    return { name: base(f.name).slice(0, 14).toUpperCase(), ...(f.bytes ? { wav: f.bytes } : {}), root, dyn: I.velIn(f.name) || 0, rr: rrIn(f.name), tune: 0,
      loop: w && w.loop ? w.loop.map(x => Math.round(x * kept(w.rate))) : null, peak: w ? (w.peak ?? 0) : 0 };
  });
  return { name: nameOf(named.map(x => x.f)), parts: level(zoneUp(parts)) };
};

// ======================================================================= SFZ
// SFZ has inclusive frame bounds. Keep them that way in the song so neither
// saving nor editing a loop moves the last frame.
/** @param {Uint8Array} bytes @returns {InstAssetMeta} */
function aiff(bytes) {
  const d = new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  /** @type {Map<number, number>} */
  const marks = new Map();
  let begin, end, rate, root, count, frames, bits, sound, stop;
  for (let o=12;o+8<=bytes.length;) {
    const n=d.getUint32(o+4), a=o+8, b=a+n;
    if (b>bytes.length) throw Error('Truncated AIFF');
    switch (d.getUint32(o)) {
    case 0x434f4d4d: // COMM
      if (n<18) throw Error('Short COMM');
      count=d.getUint16(a); frames=d.getUint32(a+2); bits=d.getUint16(a+6);
      rate=Math.round(d.getUint32(a+10)*2**(d.getUint16(a+8)-16383-31)); break;
    case 0x4d41524b: // MARK
      for (let k=a+2,i=0;i<d.getUint16(a) && k+7<=b;i++) {
        marks.set(d.getInt16(k),d.getUint32(k+2));
        k+=6+(((bytes[k+6] ?? 0)+2)&~1);
      }
      break;
    case 0x53534e44: // SSND
      if (n<8) throw Error('Short SSND');
      sound=a+8+d.getUint32(a); stop=b; break;
    case 0x494e5354: { // INST
      const b0 = bytes[a];
      if (n>=20 && b0 !== undefined && b0<128) root=b0;
      if (n>=20 && d.getUint16(a+8)) { begin=d.getInt16(a+10); end=d.getInt16(a+12); }
    }
    }
    o=b+(n&1);
  }
  /** @type {number | null} */
  let peak=null;
  if (frames && frames>MAX_FRAMES) throw Error('Recording too long');
  if (sound && stop && bits && frames && count && d.getUint32(8)===0x41494646 && [8,16,24,32].includes(bits)) {
    const width=bits/8;
    if (sound+frames*count*width>stop) throw Error('Short SSND');
    peak=0;
    for (let i=0;i<frames*count;i++) {
      const at=sound+i*width;
      let v=d.getInt8(at);
      for (let j=1;j<width;++j) v=v*256+(bytes[at+j] ?? 0);
      peak=Math.max(peak,Math.abs(v)/2**(bits-1));
    }
  }
  const bMark = begin !== undefined ? marks.get(begin) : undefined;
  const eMark = end !== undefined ? marks.get(end) : undefined;
  return {
    ...(root !== undefined ? { root } : {}),
    ...(rate !== undefined ? { rate } : {}),
    ...(count !== undefined ? { count } : {}),
    ...(frames !== undefined ? { frames } : {}),
    peak,
    loop: bMark !== undefined && eMark !== undefined ? [bMark, eMark] : null,
  };
}
// Preserve the source frame numbers through decodeAudioData's resampling.
/** @param {Uint8Array} bytes @returns {InstAssetMeta | null} */
function compressed(bytes) {
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  if (bytes.length<32) return null;
  let rate=0,frames,count;
  if (d.getUint32(0)===0x664c6143 && !((bytes[4] ?? 0)&127)) {
    rate=d.getUint32(18)>>>12;
    frames=((bytes[21] ?? 0)&15)*4294967296+d.getUint32(22);
    count=(((bytes[20] ?? 0)>>1)&7)+1;
    if (frames>MAX_FRAMES) throw Error('FLAC recording too long');
  }
  if (d.getUint32(0)===0x4f676753) {
    const p=27+(bytes[26] ?? 0);
    let skip=0;
    if (p+16<=bytes.length && bytes[p]===1 && d.getUint32(p+1)===0x766f7262) {
      rate=d.getUint32(p+12,true); count=bytes[p+11];
    } else if (p+12<=bytes.length && d.getUint32(p)===0x4f707573) {
      rate=48000; count=bytes[p+9]; skip=d.getUint16(p+10,true);
    }
    // The last page's granule gives the decoded length of a single stream.
    // A tiny compressed file can otherwise request a very large AudioBuffer.
    for (let at=0;at+27<=bytes.length;) {
      if (d.getUint32(at)!==0x4f676753 || d.getUint32(at+14)!==d.getUint32(14)) break;
      const end=at+27+(bytes[at+26] ?? 0);
      let next=end;
      for (let i=at+27;i<end;++i) next+=(bytes[i] ?? 0);
      if (next===bytes.length && ((bytes[at+5] ?? 0)&4))
        frames=d.getUint32(at+6,true)+4294967296*d.getUint32(at+10,true)-skip;
      at=next;
    }
  }
  return rate ? {
    rate,
    ...(frames !== undefined ? { frames } : {}),
    ...(count !== undefined ? { count } : {}),
    loop: null,
  } : null;
}
I.fromSFZ = (text,files,name,entry='main.sfz',ready) => {
  const F=window.S88SFZ, parsed=ready||F.parse(text,F.index(files),entry);
  const warnings = parsed.warnings || [];
  const control = parsed.control;
  const curves = parsed.curves;
  /** @type {Map<SfzFile | undefined, InstAsset>} */
  const cache=new Map();
  /** @type {RawPart[]} */
  const parts=[];
  const title=(name||'Instrument').slice(0,14).toUpperCase();
  /** @type {{ name: string; source: string; failure?: string; total?: number; notes?: string; control?: SamplerMap['control']; curves?: SamplerMap['curves']; warnings: string[] }} */
  const info={
    name:title,source:entry,
    ...(parsed.failure !== undefined ? { failure: parsed.failure } : {}),
    ...(parsed.count !== undefined ? { total: parsed.count } : {}),
    ...(parsed.notes !== undefined ? { notes: parsed.notes } : {}),
    ...(control !== undefined ? { control } : {}),
    ...(curves !== undefined ? { curves } : {}),
    warnings,
  };
  if (parsed.lazy) {
    // Resolve frame bounds only once the recording's sample rate is known.
    // Files, not their buffers, identify shared recordings in the plan.
    /** @type {RawPart[]} */
    const lazyParts = parsed.parts.map(p => ({
      ...(p.file ? { asset: p.file } : {}),
      region: p.region,
      root: typeof p.region.pitch_keycenter === 'number' ? p.region.pitch_keycenter : 60,
      dyn: typeof p.region.lovel === 'number' ? p.region.lovel : 0,
      lo: typeof p.region.lokey === 'number' ? p.region.lokey : 0,
      hi: typeof p.region.hikey === 'number' ? p.region.hikey : 127,
    }));
    return {...info,parts:zoneUp(lazyParts),lazy:true};
  }
  let decoded=0;
  for (const {file,region} of parsed.parts) {
    let asset=cache.get(file);
    if (!asset) {
      const wav=file?.bytes;
      if (wav && (decoded+=wav.length)>256*1024*1024) throw Error(F.tooLarge(decoded));
      try {
        const w=wav && I.readWav(wav,true);
        const meta=w || (wav && String.fromCharCode(...wav.subarray(0,4))==='FORM'?aiff(wav):wav?compressed(wav):null);
        if (meta?.rate && (meta.rate<1000 || meta.rate>768000)) throw Error('Invalid sample rate');
        if (wav && !meta && !/\.(flac|ogg|oga)$/i.test(file?.name || '')) throw Error('Unrecognized audio');
        asset={
          ...(wav ? { wav } : {}),
          meta,
          peak:meta?.peak??null,
          ...(file?.path || file?.name ? { path: file.path || file.name } : {}),
        };
      } catch (e) {
        const message=(file?.path||file?.name||'file')+' — '+String(e);
        info.failure??=message;
        warnings.push(message);
        asset={bad:true};
      }
      cache.set(file,asset);
    }
    if (asset.bad) continue;
    const {meta,wav,peak}=asset, sc=meta?.rate?kept(meta.rate):1;
    const {sample,...r}=region;
    if (sample==='*silence') r.sample=sample;
    if (r.pitch_keycenter==='sample') r.pitch_keycenter=meta?.root??60;
    const root=typeof r.pitch_keycenter === 'number' ? r.pitch_keycenter : 60;
    const lo=typeof r.lokey === 'number' ? r.lokey : 0;
    const hi=typeof r.hikey === 'number' ? r.hikey : 127;
    if (meta?.loop) {
      const [ls, le] = meta.loop;
      if (ls !== undefined) r.loop_start??=ls;
      if (le !== undefined) r.loop_end??=le-1;
    }
    r.loop_mode??=r.loop_end!=null?'loop_continuous':'no_loop';
    if (typeof r.loop_mode !== 'string' || !r.loop_mode.startsWith('loop_')) { delete r.loop_start; delete r.loop_end; }
    for (const k of ['offset','loop_start','offset_random']) {
      const rv = r[k];
      if (typeof rv === 'number') r[k]=Math.round(rv*sc);
    }
    for (const k of ['end','loop_end']) {
      const rv = r[k];
      if (typeof rv === 'number') r[k]=Math.round((rv+1)*sc)-1;
    }
    const rLoopStart = typeof r.loop_start === 'number' ? r.loop_start : 0;
    const rLoopEnd = typeof r.loop_end === 'number' ? r.loop_end : undefined;
    let loop=typeof r.loop_mode === 'string' && r.loop_mode.startsWith('loop_') && rLoopEnd!==undefined?[rLoopStart,rLoopEnd+1]:null;
    if (loop && ((loop[0] ?? 0)<0 || (loop[1] ?? 0)-(loop[0] ?? 0)<2)) { warnings.push('Invalid loop '+sample); r.loop_mode='no_loop'; loop=null; delete r.loop_start; delete r.loop_end; }
    const tuneVal = (typeof r.tune === 'number' ? r.tune : 0) + 100*(typeof r.transpose === 'number' ? r.transpose : 0);
    parts.push({name:base(file?.name||'silence').slice(0,14).toUpperCase(),...(wav ? { wav } : {}),root,lo,hi,region:r,
      dyn:typeof r.lovel === 'number' ? r.lovel : 0,rr:typeof r.seq_position === 'number' ? r.seq_position : 1,tune:-tuneVal,loop,peak:peak ?? null,asset});
  }
  return {...info,parts:zoneUp(parts)};
};

// ======================================================================= SoundFont 2
// its first preset (the lowest bank and number): shared PCM, separate velocity and key ranges
I.fromSF2 = (bytes, name) => {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  /** @param {number} o */
  const u8 = o => bytes[o] ?? 0;
  /** @param {number} o */
  const tag = o => String.fromCharCode(u8(o), u8(o + 1), u8(o + 2), u8(o + 3));
  if (bytes.length < 12 || tag(0) !== 'RIFF' || tag(8) !== 'sfbk') return null;
  /** @type {Record<string, [number, number]>} */
  const chunks = {};
  /** @param {number} a @param {number} b */
  const walk = (a, b, depth=0) => {
    if (depth>8 || b>bytes.length) throw Error('Invalid SoundFont list');
    for (let o=a;o+8<=b;) {
      const id=tag(o), n=dv.getUint32(o+4,true);
      if (o+8+n>b) throw Error('Truncated SoundFont');
      if (id==='LIST') walk(o+12,o+8+n,depth+1);
      else chunks[id]=[o+8,n];
      o+=8+n+(n&1);
    }
  };
  walk(12, bytes.length);
  for (const k of ['smpl', 'phdr', 'pbag', 'pgen', 'inst', 'ibag', 'igen', 'shdr']) if (!chunks[k]) return null;
  const smplChunk = chunks.smpl;
  if (!smplChunk) return null;
  /** @param {string} k @param {number} size */
  const recs = (k, size) => { const ch = chunks[k]; if (!ch) return []; const [o, n] = ch, out = []; if(n>size*65536) throw Error('SoundFont table too large'); for (let i = 0; i + size <= n; i += size) out.push(o + i); return out; };
  /** @param {number} o @param {number} n */
  const str = (o, n) => { let s = ''; for (let i = 0; i < n && u8(o + i); ++i) s += String.fromCharCode(u8(o + i)); return s.trim(); };
  const phdr = recs('phdr', 38).map(o => ({ name: str(o, 20), preset: dv.getUint16(o + 20, true), bank: dv.getUint16(o + 22, true), bag: dv.getUint16(o + 24, true) }));
  const pbag = recs('pbag', 4).map(o => dv.getUint16(o, true)), ibag = recs('ibag', 4).map(o => dv.getUint16(o, true));
  /** @param {string} k @returns {Gen[]} */
  const gens = k => recs(k, 4).map(o => ({ op: dv.getUint16(o, true), lo: u8(o + 2), hi: u8(o + 3), v: dv.getInt16(o + 2, true) }));
  const pgen = gens('pgen'), igen = gens('igen');
  const inst = recs('inst', 22).map(o => ({ name: str(o, 20), bag: dv.getUint16(o + 20, true) }));
  const shdr = recs('shdr', 46).map(o => ({ name: str(o, 20), start: dv.getUint32(o + 20, true), end: dv.getUint32(o + 24, true), ls: dv.getUint32(o + 28, true), le: dv.getUint32(o + 32, true),
    rate: dv.getUint32(o + 36, true), pitch: u8(o + 40), corr: dv.getInt8(o + 41), type: dv.getUint16(o + 44, true) }));
  /** @param {number[]} bags @param {Gen[]} gen @param {number} a @param {number} b */
  const zones = (bags, gen, a, b) => {
    if (b >= bags.length || b < a) throw Error('Invalid SoundFont zones');
    /** @type {Zone[]} */
    const out = [];
    for (let z = a; z < b; ++z) {
      /** @type {Zone} */
      const g = {};
      const k0 = bags[z], k1 = bags[z + 1];
      if (k0 === undefined || k1 === undefined || k1 > gen.length) throw Error('Invalid SoundFont zones');
      for (let k = k0; k < k1; ++k) { const gk = gen[k]; if (gk) g[gk.op] = gk; }
      out.push(g);
    }
    return out;
  };
  const presets = phdr.slice(0, -1).map((p, i) => Object.assign(p, { end: phdr[i + 1]?.bag ?? p.bag })).sort((a, b) => a.bank - b.bank || a.preset - b.preset);
  const pr = presets[0];
  if (!pr) return null;
  const smpl = smplChunk[0];
  /** @param {Zone} g @param {number} op @param {number} lo @param {number} hi @returns {[number, number]} */
  const range = (g, op, lo, hi) => g[op] ? [Math.max(lo, g[op].lo), Math.min(hi, g[op].hi)] : [lo, hi];
  /** @type {Map<number, { s: typeof shdr[number], region:Record<string,number|string>, st: number, en: number, root: number, lo: number, hi: number, dyn: number, tune: number, loop: [number, number] | null }>} */
  const byKey = new Map();
  let audioBytes=0, inspected=0;
  /** @type {Map<string, { wav: Uint8Array, peak: number }>} */
  const recordings = new Map();
  const pz = zones(pbag, pgen, pr.bag, pr.end);
  /** @type {Zone} */
  const pglob = pz[0] && !pz[0][41] ? pz[0] : {};
  for (const pg of pz) {
    const pg41 = pg[41];
    if (!pg41) continue;
    const ins = inst[pg41.v & 0xffff], next = inst[(pg41.v & 0xffff) + 1];
    if (!ins || !next) throw Error('Missing SoundFont instrument '+pg41.v);
    if ((inspected+=next.bag-ins.bag)>65536) throw Error('Too many SoundFont zones');
    const iz = zones(ibag, igen, ins.bag, next.bag);
    /** @type {Zone} */
    const iglob = iz[0] && !iz[0][53] ? iz[0] : {};
    const [pkl, pkh] = range(Object.assign({}, pglob, pg), 43, 0, 127), [pvl, pvh] = range(Object.assign({}, pglob, pg), 44, 0, 127);
    for (const z of iz) {
      if (!z[53]) continue;
      const g = Object.assign({}, iglob, z), g53 = g[53];
      if (!g53) continue;
      const s = shdr[g53.v & 0xffff];
      const [kl, kh] = range(g, 43, pkl, pkh), [vl, vh] = range(g, 44, pvl, pvh);
      if (kl > kh || vl > vh) continue; // outside the selected preset
      if (!s || s.type & 0x8000 || s.rate<1000 || s.rate>768000 || s.end <= s.start)
        throw Error('Unavailable SoundFont recording '+(s?.name||g53.v));
      const add = /** @param {number} op */ op => (g[op] ? g[op].v : 0);
      const st = s.start + add(0) + 32768 * add(4), en = s.end + add(1) + 32768 * add(12);
      const g58 = g[58];
      const root = g58 && g58.v >= 0 ? g58.v : s.pitch;
      const loops = (add(54) & 1) === 1, ls = s.ls + add(2) + 32768 * add(45) - st, le = s.le + add(3) + 32768 * add(50) - st;
      const tune = -(s.corr + 100 * add(51) + add(52) + 100 * ((pg[51] || pglob[51] || { v: 0 }).v) + ((pg[52] || pglob[52] || { v: 0 }).v));
      if (st<0 || en<=st || en>smplChunk[1]/2) throw Error('Invalid SoundFont bounds '+s.name);
      if (byKey.size>=window.S88SFZ.maxRegions) throw Error('SoundFont exceeds the region limit');
      const total=/** @param {number} op */ op=>add(op)+(pg[op]||pglob[op]||{v:0}).v;
      /** @type {Record<string,number|string>} */
      const region={lokey:kl,hikey:kh,lovel:vl,hivel:vh,pitch_keycenter:root>127?60:root,tune:-tune,
        loop_mode:loops?(add(54)===3?'loop_sustain':'loop_continuous'):'no_loop',
        volume:-total(48)/10,pan:total(17)/5,pitch_keytrack:g[56]?add(56):100};
      if (g[57]) region.group=region.off_by=add(57);
      if (!g[17] && (s.type===2 || s.type===4)) region.pan=s.type===2?-100:100;
      /** @type {[number, string][]} */
      const envOps = [[33,'delay'],[34,'attack'],[35,'hold'],[36,'decay'],[38,'release']];
      for (const [op,key] of envOps)
        if (g[op]||pg[op]||pglob[op]) region['ampeg_'+key]=2**(total(op)/1200);
      region.ampeg_sustain=100*10**(-total(37)/200);
      if (g[8]) region.cutoff=8.176*2**(total(8)/1200);
      byKey.set(byKey.size, {s,st,en,root:Number(region.pitch_keycenter),lo:kl,hi:kh,dyn:vl,tune,region,loop:loops && ls>=0 && le-ls>=8?[ls,le]:null});
    }
  }
  /** @type {RawPart[]} */
  const parts = [];
  for (const z of byKey.values()) {
    const n=z.en-z.st, sc=kept(z.s.rate);
    if (n>MAX_FRAMES) throw Error('SoundFont recording too long');
    const id=z.st+':'+z.en+':'+z.s.rate;
    let rec = recordings.get(id);
    if (!rec) {
      if ((audioBytes+=2*n)>window.S88SFZ.sourceLimit()) throw Error(window.S88SFZ.tooLarge(audioBytes));
      const pcm=new Int16Array(n);
      let pk=0;
      for (let i=0;i<n;++i) {
        const sample = dv.getInt16(smpl+2*(z.st+i),true);
        pcm[i]=sample;
        pk=Math.max(pk,Math.abs(sample));
      }
      rec = {wav:P().wav(pcm,z.s.rate),peak:pk/32768};
      recordings.set(id,rec);
    }
    if (z.loop && z.loop[1]<=n) { z.region.loop_start=Math.round(z.loop[0]*sc); z.region.loop_end=Math.round(z.loop[1]*sc)-1; }
    else z.region.loop_mode='no_loop';
    parts.push({ name: z.s.name.slice(0, 14).toUpperCase(), region:z.region, ...rec, root: z.root, lo: z.lo, hi: z.hi, dyn: z.dyn, rr: 1, tune: z.tune,
      loop: z.loop && z.loop[1] <= n ? z.loop.map(x => Math.round(x * sc)) : null });
  }
  if (!parts.length) return null;
  return { name: (name || pr.name || 'SOUNDFONT').toUpperCase().slice(0, 14).trim(), parts: level(zoneUp(parts)) };
};

// ======================================================================= dropped files -> an instrument, or null
/** @param {string} n */
const ext = n => (/\.([a-z0-9]+)$/i.exec(String(n || '')) || ['', ''])[1].toLowerCase();
I.plan = files => {
  const sf2 = files.find(f => ext(f.name) === 'sf2');
  if (sf2 && sf2.bytes) return I.fromSF2(sf2.bytes, base(sf2.name).toUpperCase());
  const sfz = files.find(f => ext(f.name) === 'sfz');
  if (sfz && sfz.bytes) return I.fromSFZ(new TextDecoder().decode(sfz.bytes), files, base(sfz.name).toUpperCase(), sfz.path||sfz.name);
  return I.fromNamed(files.filter(f => ['wav', 'wave', 'aif', 'aiff', 'flac'].includes(ext(f.name))));
};
// Keep all indices private until every selected recording has been read,
// zoned and checked, including the second channel of a stereo recording.
I.load = async (plan,managed=false) => {
  if (plan.failure) throw Error(plan.failure);
  const m=M();
  /** @type {Map<number, { meta?: InstAssetMeta | null; path: string }>} */
  const loaded=new Map();
  /** @type {SampleRegion[]} */
  const regions=[];
  const warnings=[...(plan.warnings||[])];
  let first=-1;
  /** @type {Map<InstAsset | Uint8Array | undefined, number[]>} */
  const groups=new Map();
  plan.parts.forEach((p,i)=>{
    const key=plan.lazy?p.asset:p.wav;
    let list = groups.get(key);
    if (!list) { list = []; groups.set(key, list); }
    list.push(i);
  });
  let bytes=0, largest=0;
  for (const [file,indices] of groups) {
    if (!file) continue;
    const firstIdx = indices[0];
    const meta=plan.lazy || firstIdx === undefined ? null : plan.parts[firstIdx]?.asset?.meta;
    const raw=file instanceof Uint8Array ? file.length : (file.size ?? 0);
    const size=meta?.frames && meta.rate ? Math.ceil(meta.frames*kept(meta.rate))*Math.min(2,meta.count||1)*2 : raw;
    bytes+=size;
    largest=Math.max(largest,size,raw);
  }
  /** @type {OfflineAudioContext|undefined} */
  let ctx;
  let path=plan.source||plan.name;
  /** @param {InstPart} p @param {Uint8Array} data @param {number|null|undefined} peak */
  const put=async (p,data,peak) => {
    const buffer=data.buffer instanceof ArrayBuffer && !data.byteOffset && data.length===data.buffer.byteLength?
      data.buffer:new Uint8Array(data).buffer;
    const i=await m.importSample(buffer,p.name || 'SAMPLE',true);
    if (i===-2) throw Error('Not enough sample RAM');
    if (!Number.isInteger(i) || i<0) throw Error('Cannot decode the recording');
    loaded.set(i,{...(p.asset?.meta !== undefined ? { meta: p.asset.meta } : {}),path});
    const ok=await m.sampleZone(i,{sfz:managed?1:0,group:plan.name,root:p.root,lo:p.lo,hi:p.hi,vel:p.vel,rr:p.rr||1,tune:p.tune||0,
      loop:p.loop||null,peak:peak??undefined},true);
    if (ok!==true) throw Error('Cannot set the sample zone');
    if (first<0) first=i;
    return i;
  };
  try {
    if (managed && !await P().sampleFits(bytes,largest,plan.parts.length)) throw Error('Not enough RAM');
    for (const [file,indices] of groups) {
      let parts=indices.map(i=>plan.parts[i]).filter(p => p !== undefined);
      const firstPart = parts[0];
      if (!firstPart) continue;
      const assetFile = file && !(file instanceof Uint8Array) ? file : undefined;
      path=assetFile?.path||assetFile?.name||firstPart.asset?.path||plan.source||firstPart.name||plan.name;
      if (plan.lazy) {
        try {
          if (assetFile?.read) await assetFile.read();
          /** @param {InstAsset | undefined} a @returns {a is SfzFile} */
          const asSfzFile = a => Boolean(a && typeof a.name === 'string' && typeof a.path === 'string' && typeof a.size === 'number' && typeof a.read === 'function');
          const sfzFile = asSfzFile(assetFile) ? assetFile : undefined;
          /** @type {SfzPart[]} */
          const sfzParts = parts.map(p => {
            /** @type {SfzRawRegion} */
            const reg = {};
            if (p.region) for (const [k, v] of Object.entries(p.region)) reg[k] = v;
            return sfzFile ? { file: sfzFile, region: reg } : { region: reg };
          });
          const resolved=I.fromSFZ('',[],plan.name,undefined,{ parts: sfzParts, warnings });
          if (!resolved || resolved.failure || resolved.parts.length!==indices.length)
            throw Error(resolved?.failure||'Cannot read all regions');
          parts=resolved.parts;
          const idx0 = indices[0];
          const p0 = parts[0];
          const orig0 = idx0 !== undefined ? plan.parts[idx0] : undefined;
          if (p0 && orig0) p0.vel=orig0.vel;
        } finally { if (assetFile) delete assetFile.bytes; }
      }
      const p=parts[0];
      if (!p) continue;
      const meta=p.asset?.meta??(managed && p.wav?I.readWav(p.wav,true):null);
      /** @type {{sample:number,right?:number}} */
      const ids={sample:-1};
      if (p.wav) {
        if (managed && window.S88SFZ.sourceLimit()<=64*1048576 &&
            (!(meta?.frames && meta.frames>0) || meta.frames>MAX_FRAMES || !(meta.count && meta.count>=1 && meta.count<=2)))
          throw Error('Cannot fit this recording safely in phone RAM');
        if (managed && meta?.frames && meta.rate) {
          const size=Math.ceil(meta.frames*kept(meta.rate))*Math.min(2,meta.count||1)*2;
          if (!await P().sampleFits(size,Math.max(size+44,p.wav.length),plan.parts.length)) throw Error('Not enough RAM');
        }
        // The bank reads stereo WAV directly, with one peak and no full float copy.
        /** @type {Float32Array[] | undefined} */
        let channels, rate=meta?.rate;
        if (p.asset && !p.asset.meta?.data && typeof OfflineAudioContext!=='undefined') {
          const hz=Math.min(48000,rate||48000);
          if (!ctx || ctx.sampleRate!==hz) ctx=new OfflineAudioContext(2,1,hz);
          const buf=await ctx.decodeAudioData(p.wav.slice().buffer);
          if (buf.length>MAX_FRAMES) throw Error('Recording too long');
          rate=buf.sampleRate;
          channels=Array.from({length:Math.min(2,buf.numberOfChannels)},(_,c)=>buf.getChannelData(c));
        }
        if (channels) {
          if (!channels.length || channels.length<(meta?.count??1)) throw Error('Missing channel');
          for (const [c,data] of channels.entries()) {
            const pcm=Int16Array.from(data,v=>Math.round(Math.max(-1,Math.min(1,v))*32767));
            ids[c?'right':'sample']=await put(p,P().wav(pcm,rate||48000),peakOf(data));
          }
        } else ids.sample=await put(p,p.wav,p.peak);
      } else if (p.region?.sample!=='*silence') throw Error('Missing recording');
      parts.forEach((part,j)=>{
        const targetIdx = indices[j];
        if (part.region && targetIdx !== undefined) regions[targetIdx]={...part.region,...ids};
      });
    }
    path=plan.source||plan.name;
    await m.refreshSamples?.();
    for (const [sample,item] of loaded) {
      path=item.path;
      const s=m.samples?.[sample], meta=item.meta;
      if (typeof m.refreshSamples==='function' && !s) throw Error('Recording missing after import');
      if (meta?.frames && meta.rate && s?.len!=null && s.len<Math.floor(meta.frames*kept(meta.rate)))
        throw Error('Recording shortened to fit RAM');
    }
  } catch (e) {
    if (managed && loaded.size && m.call) {
      try { await m.call('sampleGc',[...loaded.keys()]); await m.refreshSamples?.(); }
      catch { /* Keep the original file diagnostic. The editor also schedules collection. */ }
    }
    const reason=e instanceof Error?e.message:String(e);
    const detail=/\bRAM\b|memory|bad_alloc|WebAssembly\.Exception/i.test(reason)?window.S88SFZ.tooLarge(bytes):reason;
    throw Error(detail.startsWith(path+' — ')?detail:path+' — '+detail);
  }
  const zones=new Set(plan.parts.map(p=>p.lo+':'+p.hi)).size,layers=Math.max(0,...plan.parts.map(p=>p.vel));
  return {name:plan.name,zones,layers,got:plan.parts.length,first,of:plan.total??plan.parts.length,warnings,
    sampler:{regions,...(plan.notes?{notes:plan.notes}:{}),control:plan.control||{},curves:plan.curves||[]}};
};
})();
