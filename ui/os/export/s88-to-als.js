// Stellate 88 song -> Ableton Live 12 (.als) adapter over the restored donor-splicing engine
// (ui/os/export/als.js + live-devices.js + donor embeds). Runs identically in browsers (CompressionStream gzip)
// and Node (zlib gzip). Supports:
//   - all tracks, sections, scenes, patterns (unrolled/expanded SUBs via S88SubTypes.grown)
//   - 16-pad drum kits mapped onto Ableton2's Drum Rack (MIDI 36..51, C1..D#2)
//   - synth/filter/envelope parameters mapped to Live devices (Drift, Operator, Meld, StringStudio)
//   - inserts, sends, and master chain (Saturator, GlueCompressor, Limiter, Utility, Eq8)
//   - tempo curves (spliceTempoMap + scene launch tempos)
//   - pattern lanes & song.automation envelopes
//   - Free-Form clips when tr.free / tr.freeClips are present
// Defines S88ToAls.
(function (root) {
'use strict';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const live = bpm => clamp(bpm, 20, 999); // (the tempos of a Live set)
const r4 = x => Math.round(x * 1e4) / 1e4;
const DIVS = [2, 1, 0.5, 4 / 3, 2 / 3];

const getMod = (globalName, rel) => root[globalName] || (typeof require === 'function' ? require(rel) : null);
const nodeZlib = () => { try { return /** @type {any} */ (globalThis).process && typeof require === 'function' ? require('z' + 'lib') : null; } catch { return null; } };

const b64ToU8 = b64 => {
  const B = /** @type {any} */ (globalThis).Buffer; if (B) return new Uint8Array(B.from(b64, 'base64'));
  const bin = atob(b64), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

async function gzipBytes(u8) {
  const z = nodeZlib();
  if (z && z.gzipSync) return new Uint8Array(z.gzipSync(u8));
  if (typeof CompressionStream !== 'function') throw new Error('This browser lacks CompressionStream("gzip"), which is required to write an .als file.');
  const s = new Blob([u8]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

async function gunzipBytes(u8) {
  const z = nodeZlib();
  if (z && z.gunzipSync) return new Uint8Array(z.gunzipSync(u8));
  if (typeof DecompressionStream !== 'function') throw new Error('This browser lacks DecompressionStream("gzip"), which is required to read embedded Live donors.');
  const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

async function loadDonorXmls() {
  const dec = new TextDecoder();
  const unpack = async (gName, rel, b64Key, bytesKey) => {
    const mod = getMod(gName, rel);
    if (!mod) throw new Error('Missing donor module ' + gName);
    const gz = b64ToU8(mod[b64Key]);
    if (bytesKey && mod[bytesKey] && gz.length !== mod[bytesKey]) {
      throw new Error(gName + ' size mismatch: got ' + gz.length + ', expected ' + mod[bytesKey]);
    }
    return dec.decode(await gunzipBytes(gz));
  };
  const [donorXml, drumRack, fxRack, masterRack, fxRack2] = await Promise.all([
    unpack('S88AlsDonor', './donor.js', 'DONOR_GZIP_B64', 'DONOR_BYTES'),
    unpack('S88AlsDrumRack', './drumrack.js', 'RACK_GZIP_B64', 'RACK_GZIP_BYTES'),
    unpack('S88AlsFxRack', './fxrack.js', 'FXRACK_GZIP_B64', 'FXRACK_GZIP_BYTES'),
    unpack('S88AlsMasterRack', './masterrack.js', 'MASTERRACK_GZIP_B64', 'MASTERRACK_GZIP_BYTES'),
    unpack('S88AlsFxRack2', './fxrack2.js', 'FXRACK2_GZIP_B64', 'FXRACK2_GZIP_BYTES'),
  ]);
  return { donorXml, drumRack, fxRack, masterRack, fxRack2 };
}

// ======================================================================= mapping helpers
const cutToHz = cut => clamp(Math.round(20 * Math.pow(1000, clamp(cut == null ? 110 : cut, 0, 127) / 127) * 100) / 100, 20, 20000);
const resToQ = res => clamp(0.7 + (clamp(res == null ? 10 : res, 0, 127) / 127) * 10, 0.7, 12);
const msToSec = (ms, fallback = 0.01) => clamp((ms == null ? fallback * 1000 : ms) / 1000, 0.001, 20);

function chairAndInstrOf(tr) {
  if (tr.mode === 3) return { chair: 'drums', instr: 'drums' };
  const nm = String(tr.name || '').toLowerCase();
  const pn = String((tr.patch && tr.patch.name) || '').toLowerCase();
  const text = nm + ' ' + pn;
  if (/\b(bass|sub|808|acid|303|contrabass|upright)\b/.test(text) || tr.role === 'BASS') return { chair: 'bass', instr: /upright|contrabass/.test(text) ? 'contrabass' : 'synth_bass' };
  if (/\b(guitar|banjo|mandolin|sitar|koto|shamisen|oud|dulcimer|harp|violin|viola|cello|fiddle|erhu|strings|harpsi|clav)\b/.test(text)) {
    const m = text.match(/guitar|banjo|mandolin|sitar|koto|shamisen|oud|dulcimer|harp|violin|viola|cello|fiddle|erhu|strings|harpsichord|clavinet/);
    return { chair: 'comp', instr: m ? m[0] : 'strings' };
  }
  if (/\b(piano|rhodes|wurli|tine|ep\b|organ|vibe|vibraphone|marimba|glock|kalimba|bell|celesta|trumpet|trombone|tuba|horn|brass|sax|clarinet|oboe|flute|recorder|whistle|harmonica|accordion)\b/.test(text)) {
    const m = text.match(/piano|organ|vibraphone|marimba|glockenspiel|kalimba|trumpet|trombone|tuba|horn|brass|sax|clarinet|oboe|flute|recorder|whistle|harmonica|accordion/);
    return { chair: 'keys', instr: m ? m[0] : 'piano' };
  }
  if (/\b(pad|choir|vox|voice|singer|atmos|texture|glass|ambient|sweep|wash|drone|bed)\b/.test(text) || tr.role === 'PAD') {
    return { chair: 'pad', instr: /choir|vox|voice|singer/.test(text) ? 'choir' : 'pad' };
  }
  if (/\b(lead|melody|solo|scream|stab|arp|counter)\b/.test(text) || tr.mode === 1 || tr.role === 'LEAD') return { chair: 'lead', instr: 'synth' };
  return { chair: 'comp', instr: 'synth' };
}

function toneAndSynOf(tr) {
  const p = tr.patch || {};
  const op0 = (root.S88?.layers?.(p) || p.ops || [])[0] || {};
  const env = (p.menv && (p.menv.a > 0 || p.menv.r > 0)) ? p.menv : (op0.env || p.menv || {});
  const cut = cutToHz(p.cut);
  const q = resToQ(p.res);
  const atk = msToSec(env.a, 0.005);
  const rel = msToSec(env.r, 0.25);
  const dec = msToSec(env.d, 0.35);
  const sus = clamp((env.s == null ? 80 : env.s) / 100, 0, 1);
  const glide = p.glide > 0 ? clamp(p.glide / 127 * 0.5, 0.001, 2) : 0;
  return {
    tone: { cut, q, atk, rel, glide },
    syn: { set: { cutoff: cut, res: clamp((p.res || 0) / 127, 0, 0.9), attack: atk, decay: dec, sustain: sus, release: rel, glide } },
  };
}

// Map Stellate drum kit pads strictly to Live's 16-pad Drum Rack C1..D#2 (MIDI 36..51)
function drumRackMapOf(tr) {
  const kit = tr.kit || [];
  const used = new Set();
  const out = new Array(Math.max(16, kit.length)).fill(-1);
  const take = (i, k) => { out[i] = k; used.add(k); };
  const RULES = [
    [/kick|\bbd\b|bass ?drum/i, [36]],
    [/side ?stick|\brim|clave|fm\b/i, [37]],
    [/brush snare|snare 2/i, [40, 38]],
    [/snare|\bsd\b/i, [38, 40]],
    [/clap/i, [39]],
    [/floor tom|low tom/i, [41, 43]],
    [/mid tom/i, [43, 45]],
    [/hi.?tom|high tom|\btom\b/i, [45, 43, 41]],
    [/pedal.*hat/i, [44]],
    [/open.*hat|hat.*open/i, [46]],
    [/hat|\bhh\b/i, [42, 44]],
    [/crash|splash|china|gong/i, [49]],
    [/ride|bell/i, [51]],
    [/conga|bongo|perc|shaker|tamb|cowbell|clang/i, [47, 48, 50]],
  ];
  kit.forEach((pad, i) => {
    const nm = String((pad && pad.name) || '');
    for (const [re, cands] of /** @type {[RegExp, number[]][]} */ (RULES)) {
      if (re.test(nm)) {
        const hit = cands.find(k => !used.has(k));
        if (hit != null) { take(i, hit); return; }
      }
    }
  });
  for (let i = 0; i < out.length; i++) {
    if (out[i] >= 0) continue;
    let free = -1;
    for (let k = 36; k <= 51; k++) if (!used.has(k)) { free = k; break; }
    take(i, free >= 0 ? free : 36 + (i % 16));
  }
  return out;
}

// Map Stellate insert/send effect names to live-devices.js chip vocabulary
const FX_CHIP_MAP = [
  [/chorus|ensemble|bbd/i, 'chorus'],
  [/phaser/i, 'phaser'],
  [/flang/i, 'flanger'],
  [/trem/i, 'tremolo'],
  [/rotary|leslie/i, 'leslie'],
  [/wah/i, 'wah'],
  [/ring/i, 'ringmod'],
  [/sweep|multimode|filter/i, 'sweep'],
  [/echo|delay|ping-pong|tape echo/i, 'echo'],
  [/drive|crunch|amp|saturat|fuzz|dist|overdriv/i, 'crunch'],
];
/** the first bus holding a reverb, and the first holding an echo (-1: none) */
function returnsOf(song) {
  const at = re => (song.buses || []).findIndex(b => (b.inserts || []).some(x => x && x.on !== 0 && re.test(x.type)));
  return { rev: at(/HALL|PLATE|ROOM|GATED|SHIMMER|SPRING|VERB|CHAMBER|CATHEDRAL/i), del: at(/ECHO|PING-PONG|DELAY/i) };
}
// The parts of a Mod Lab in the order of its Part control (ui/spl/libraries/labs/modlab.spl), as the chips nearest to them
const MOD_CHIPS = ['', 'chorus', 'chorus', 'flanger', 'phaser', 'tremolo', 'tremolo', 'leslie', 'ringmod', '', '', 'leslie', 'sweep'];
/** the chips of a Mod Lab: eight parts of ten values each, from the tenth on @param {{ p?: number[] }} ins */
const modChips = ins => Array.from({ length: 8 }, (_, i) => MOD_CHIPS[Math.round((ins.p?.[9 + i * 10] ?? (i ? 0 : 8)) * 12 / 100)]).filter(Boolean);
function chipsFromInsertsAndSends(song) {
  const chips = [];
  const add = nm => {
    for (const [re, chip] of /** @type {[RegExp, string][]} */ (FX_CHIP_MAP)) {
      if (re.test(String(nm || '')) && !chips.includes(chip)) chips.push(chip);
    }
  };
  for (const x of [...(song.buses || []), ...(song.tracks || [])]) for (const ins of x.inserts || []) if (ins && ins.on !== 0 && ins.type && ins.type !== 'OFF') {
    if (ins.type === 'MODLAB') { for (const chip of modChips(ins)) if (!chips.includes(chip)) chips.push(chip); } else add(ins.type);
  }
  return chips.slice(0, 6); // keep chains musical & snappy
}

function masterFromMix(mix) {
  if (!mix) return null;
  const m = {};
  const grit = (mix.consoleDrive || 0) / 100 + (mix.tape || 0) / 100 * 0.8;
  m.drive = grit >= 0.7 ? 'crush' : grit >= 0.45 ? 'dirt' : grit >= 0.2 ? 'warm' : grit >= 0.05 ? 'hair' : 'none';
  if (mix.glue > 65 || (mix.comp && mix.glue > 40)) m.glue = 'tight';
  else if (mix.glue > 25 || mix.comp) m.glue = 'medium';
  else if (mix.glue > 0) m.glue = 'light';
  else m.glue = 'none';
  if (mix.limiter) {
    const ceil = mix.ceiling == null ? -1 : mix.ceiling;
    m.ceiling = ceil <= -2.5 ? 'soft' : ceil <= -1 ? 'std' : ceil <= -0.3 ? 'hot' : 'loud';
  } else m.ceiling = 'none';
  const w = mix.width == null ? 100 : mix.width;
  m.width = w <= 5 ? 'mono' : w < 70 ? 'narrow' : w > 145 ? 'huge' : w > 115 ? 'wide' : 'none';
  return m;
}

function evalLanePoints(lane, barPos) {
  const pts = (lane && lane.points) || [];
  if (!pts.length) return null;
  if (barPos <= pts[0].bar) return clamp(pts[0].val, 0, 1);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (barPos <= b.bar) {
      if (a.mode === 'HOLD' || b.bar <= a.bar) return clamp(a.val, 0, 1);
      const t = clamp((barPos - a.bar) / (b.bar - a.bar), 0, 1);
      const curve = a.curve || 0;
      const e = curve === 0 ? t : Math.pow(t, Math.pow(2, -curve * 2));
      return clamp(a.val + (b.val - a.val) * e, 0, 1);
    }
  }
  return clamp(pts[pts.length - 1].val, 0, 1);
}

// Extract free-form clips from tr.free or tr.freeClips
function freeClipsOf(tr) {
  if (Array.isArray(tr.freeClips)) return tr.freeClips;
  if (Array.isArray(tr.free)) return tr.free;
  if (tr.free && Array.isArray(tr.free.clips)) return tr.free.clips;
  return [];
}

/** Convert a Stellate 88 song into the Score shape consumed by S88Als.alsFromScore.
 * @param {any} song @param {{from?:number, to?:number, pluginFormat?:string, devices?:string, all?:boolean}} [opts] */
function toAlsScore(song, opts = {}) {
  const M = root.S88 || null;
  const Sub = getMod('S88SubTypes', '../doc/sub-types.js');
  const meter = song.meter && typeof song.meter === 'object' ? song.meter : { num: 4, den: 4 };
  const num = clamp(Math.round(meter.num) || 4, 1, 32);
  const den = [1, 2, 4, 8, 16].includes(Math.round(meter.den)) ? Math.round(meter.den) : 4;
  const meterAbc = num + '/' + den;
  const baseBpm = live(+(song.bpm || 120));
  const allSecs = song.sections || [];
  const totalArrBars = allSecs.reduce((a, x) => a + (x.bars || 4) * (x.repeat || 1), 0);

  // Check if any free-form clip extends beyond the arranged sections
  let maxFreeEndBar = totalArrBars;
  for (const tr of song.tracks || []) {
    for (const fc of freeClipsOf(tr)) {
      if (!fc || !Array.isArray(fc.notes)) continue;
      const startStep = fc.at != null ? fc.at : (fc.bar || 0) * 16;
      const endStep = fc.len ? startStep + fc.len : Math.max(startStep + 16, ...fc.notes.map(x => startStep + (x.s != null ? x.s : (x.t || 0) * 4) + (x.l != null ? x.l : (x.d || 0.25) * 4)));
      maxFreeEndBar = Math.max(maxFreeEndBar, Math.ceil(endStep / 16));
    }
  }

  const fromBar = opts.from != null ? Math.max(0, Math.floor(opts.from)) : 0;
  const toBar = opts.to != null ? Math.max(fromBar + 1, Math.floor(opts.to)) : Math.max(1, maxFreeEndBar);
  const left = [], all = [song.bpm || 120, ...(song.tempo || []).map(p => p.bpm)];
  if (Math.min(...all) < 20 || Math.max(...all) > 999) left.push('The tempo goes outside 20 to 999, so the .als set plays at 20 or 999 there');
  const tracks = song.tracks || [];
  const tempoMap = M && typeof M.tempoMap === 'function' ? M.tempoMap(song) : null;
  /** @type {Array<{ inserts?: Insert[]; joins?: LabJoin[] } | null | undefined>} */
  const strips=[...tracks,...(song.buses||[]),song.mix,...tracks.flatMap((/** @type {Track} */ t)=>t.kit?.map((/** @type {{ strip?: { inserts?: Insert[]; joins?: LabJoin[] } | null }} */ p)=>p?.strip)||[])];
  const direct=opts.devices && opts.devices!=='native';
  if (!direct && strips.some(s=>s?.joins && (s.joins.length!==Math.max(0,(s.inserts?.length||0)-1) ||
      s.inserts?.some((x,i)=>x.send || x.sendSteps?.length ||
        i && !s.joins?.some(j=>j.from===s.inserts?.[i-1]?.cell && j.to===x.cell)) ||
      s.joins.some(j=>j.kind!=='all' || j.level!==100 || j.levels?.length || j.levelDepth))))
    left.push('The set uses approximate effects. Render the audio to keep the grid routing.');
  const chips = chipsFromInsertsAndSends(song), returns = returnsOf(song);

  // Precompute per-track metadata & drum maps (keep every drum track distinct)
  let sawDrum = false;
  const trackMeta = tracks.map((tr, t) => {
    const isAudio = tr.mode === 4;
    const { chair, instr } = chairAndInstrOf(tr);
    const { tone, syn } = toneAndSynOf(tr);
    const dmap = tr.mode === 3 ? direct ? Array.from({length:16},(_,i)=>36+i) : drumRackMapOf(tr) : null;
    const strip = {
      level: clamp((tr.level == null ? 80 : tr.level) / 100, 0, 1.5),
      pan: clamp((tr.pan || 0) / 100, -1, 1),
      rev: clamp((((tr.sends || [])[returns.rev]) || 0) / 100, 0, 1),
      del: clamp((((tr.sends || [])[returns.del]) || 0) / 100, 0, 1),
    };
    const key = direct ? 't'+t : tr.mode === 3 ? (!sawDrum ? (sawDrum = true, 'drums') : ('drums_' + t)) : ('t' + t);
    return { t, tr, skip: isAudio || (!direct && !!tr.mute), key, chair, instr, tone, syn, dmap, strip };
  });

  // Build section windows (plus a trailing free-form window if free clips extend past arrangement)
  const windows = [];
  let cursorBar = 0;
  allSecs.forEach((sec, k) => {
    const bars = (sec.bars || 4) * (sec.repeat || 1);
    const s0 = cursorBar, s1 = cursorBar + bars;
    cursorBar = s1;
    if (s1 <= fromBar || s0 >= toBar) return;
    const sc = (song.scenes || []).find(x => x.id === sec.scene);
    windows.push({
      si: k,
      name: String((sc && sc.name) || ('Section ' + (k + 1))).slice(0, 24),
      secname: sc && sc.name ? String(sc.name).slice(0, 24) : '',
      s0, s1,
      aBar: Math.max(s0, fromBar),
      bBar: Math.min(s1, toBar),
      sc,
    });
  });
  if (maxFreeEndBar > cursorBar && toBar > cursorBar) {
    windows.push({
      si: windows.length,
      name: 'Free Form',
      secname: 'Free Form',
      s0: cursorBar, s1: maxFreeEndBar,
      aBar: Math.max(cursorBar, fromBar),
      bBar: Math.min(maxFreeEndBar, toBar),
      sc: null,
    });
  }

  let beatCursor = 0;
  const boxes = [];
  const laneSeen = new Map();

  for (const w of windows) {
    const bars = Math.max(1, w.bBar - w.aBar);
    const beats = bars * 4;   // (a bar of the arrangement is sixteen steps in every metre: the metre is how it is written down)
    // Per-box tempo for tempo curve support
    let secBpm = baseBpm;
    if (tempoMap) {
      const midStep = Math.round((w.aBar + bars / 2) * 16);
      const dt = tempoMap.at(midStep + 1) - tempoMap.at(midStep);
      if (dt > 1e-6) secBpm = live(15 / dt);
    }
    const k = Math.abs(secBpm - baseBpm) > 0.05 ? (baseBpm / secBpm) : 1;

    const lanes = [];
    const boxAuto = [];
    const cellauto = {};
    const addCellLane = (key, kind, points) => {
      if (!points || points.length < 2) return;
      if (kind === 'cutoff') { boxAuto.push({ param: 'cutoff', curve: 'exp', points }); return; }
      cellauto[key] = cellauto[key] || { lanes: {} };
      cellauto[key].lanes[kind] = { points };
    };

    for (const tm of trackMeta) {
      if (tm.skip) continue;
      const { t, tr, dmap } = tm;
      const D = DIVS[tr.div ?? 1] || 1, { timing, onThird, rounds } = getMod('S88Ring', './ring.js'), plays = timing(song, tr, D);
      const pi = w.sc && w.sc.pats ? w.sc.pats[t] : -1;
      const p = pi != null && pi >= 0 ? (tr.patterns || [])[pi] : null;
      const quiet = (w.sc && w.sc.padMute && w.sc.padMute[t]) || 0;
      const notes = [];
      const winStartStep = w.aBar * 16, winEndStep = w.bBar * 16;

      if (p) {
        const len = Math.max(1, p.len || 16);
        const secSteps = (w.s1 - w.s0) * 16;
        const grown = Sub && typeof Sub.grown === 'function' ? Sub.grown(song, t, p, w.si) : null;
        const emitNote = (x, s0) => {
          if (x.c === 4) return;
          if (dmap && ((quiet | (tr.padMute || 0)) >> (x.n % dmap.length) & 1)) return;
          const reps = Math.max(1, x.r || 1);
          for (let q = 0; q < reps; q++) {
            // (in or out by the step it is written on: an early one sounds before the section it belongs to. A roll's last is as long as the rest at least)
            if (w.s0 * 16 + s0 * D < winStartStep - 1e-6 || w.s0 * 16 + s0 * D >= winEndStep - 1e-6) continue;
            const long = reps > 1 ? q + 1 < reps ? 0.9 / reps : Math.max(0.9 / reps, (x.l || 1) - q / reps) : x.l || 1;
            const [at, dur] = plays((s0 + (x.o || 0) / 100 + q / reps) * D, long * D, reps > 1 && !onThird((s0 + (x.o || 0) / 100) * D)), heard = w.s0 * 16 + at, durSteps = Math.max(0.05, dur);
            // a scene's own clip has as much of the note as sounds within it, or none; the arrangement has the note where it is
            const absStep = clamp(heard, winStartStep, winEndStep - 0.05), ends = Math.min(heard + durSteps, winEndStep), full = Math.min(durSteps, toBar * 16 - heard);
            const midi = dmap ? dmap[((Math.round(x.n) % dmap.length) + dmap.length) % dmap.length] : clamp(Math.round(x.n), 0, 127);
            const vel = clamp(Math.round((x.v == null ? 100 : x.v) * (1 - q * 0.12)), 1, 127);
            // Scale by k so als.js paceView divides back down to exact musical beats
            notes.push({
              midi,
              beat: r4(((absStep - winStartStep) / 4) * k),
              dur: r4(Math.max(0.02, (ends - absStep) / 4) * k),
              ...(heard > winEndStep - 0.05 ? { past: 1 } : {}),
              ...(Math.abs(heard - absStep) > 1e-6 ? { plays: r4((heard - winStartStep) / 4 * k) } : {}),
              ...(full > ends - absStep + 1e-6 ? { rings: r4(Math.max(0.02, full / 4) * k) } : {}),   // (over an edge of the section: the arrangement's)
              vel,
            });
          }
        };
        const first = w.s0 * 16 / D;
        for (const [n, b] of rounds(tr, first, len, secSteps / D)) {
          const batch = grown?.at(n) || p.notes || [];
          for (const x of batch) {
            const own = !grown && dmap && (p.padSteps || [])[x.n] > 0 && p.padSteps[x.n] !== len;
            if (!own && x.s < len && b + x.s >= 0 && b + x.s < secSteps / D) emitNote(x, b + x.s);
          }
        }
        if (!grown && dmap && p.padSteps) {
          for (const x of p.notes || []) {
            const n = p.padSteps[x.n];
            if (n > 0 && n !== len && x.s < n) for (const [, b] of rounds(tr, first, n, secSteps / D)) if (b + x.s >= 0 && b + x.s < secSteps / D) emitNote(x, b + x.s);
          }
        }

        // Pattern automation lanes -> cellauto (als.js expects { lanes: { fader/pan/rev/del: { points } } }) & boxAuto (cutoff)
        for (const l of p.lanes || []) {
          if (l.on === 0 || !Array.isArray(l.vals) || !l.vals.length) continue;
          const pts = [];
          const totalL = Math.ceil((w.bBar - w.aBar) * 16 / D), into = Math.round((tr.clock === 'FREE' ? w.aBar : w.aBar - w.s0) * 16 / D);
          for (let s = 0; s < totalL; s++) {
            const v = l.vals[(into + s) % l.vals.length];
            if (v < 0) continue;
            const norm = clamp(v / 127, 0, 1);
            const at = Math.max(0, plays(s * D, 0)[0]), barPos = r4(at / 16);   // (a lane moves with its notes)
            if (l.dst === 'CUTOFF') pts.push([r4(at / 4), cutToHz(v)]);
            else if (l.dst === 'PAN') pts.push([barPos, r4(norm * 2 - 1)]);
            else if (l.dst === 'LEVEL') pts.push([barPos, r4((norm - 0.8) * 12)]); // dB offset around nominal
            else if (l.dst === 'SEND A') pts.push([barPos, r4(norm)]);
            else if (l.dst === 'SEND C') pts.push([barPos, r4(norm)]);
          }
          if (pts.length > 1) {
            const kind = l.dst === 'LEVEL' ? 'fader' : l.dst === 'PAN' ? 'pan' : l.dst === 'CUTOFF' ? 'cutoff' : l.dst === 'SEND A' ? 'del' : l.dst === 'SEND C' ? 'rev' : null;
            if (kind) addCellLane(tm.key, kind, pts);
          }
        }
      }

      // Free-form clips (tr.free / tr.freeClips) intersecting this window
      for (const fc of freeClipsOf(tr)) {
        if (!fc || !Array.isArray(fc.notes)) continue;
        const fcStartStep = fc.at != null ? fc.at : (fc.bar || 0) * 16;
        for (const x of fc.notes) {
          const absStep = fcStartStep + (x.s != null ? x.s : (x.t || 0) * 4);
          if (absStep < winStartStep - 1e-6 || absStep >= winEndStep - 1e-6) continue;
          const durSteps = x.l != null ? x.l : (x.d || 0.25) * 4;
          const midi = dmap ? dmap[((Math.round(x.n) % dmap.length) + dmap.length) % dmap.length] : clamp(Math.round(x.n), 0, 127);
          const vel = clamp(Math.round(x.v == null ? 100 : x.v), 1, 127);
          notes.push({
            midi,
            beat: r4(((absStep - winStartStep) / 4) * k),
            dur: r4(Math.max(0.02, Math.min(durSteps, winEndStep - absStep) / 4) * k),
            vel,
          });
        }
      }

      if (notes.length) {
        notes.sort((a, b) => a.beat - b.beat || a.midi - b.midi);
        const info = {
          name: tm.key,
          chair: tm.chair,
          instr: tm.instr,
          strip: tm.strip,
          ...(tr.mode === 3 ? {} : { tone: tm.tone, syn: tm.syn }),
          notes,
        };
        lanes.push(info);
        laneSeen.set(tm.key, info);
      }
    }

    // Song-level automation lanes mapped onto this box
    for (const lane of song.automation || []) {
      if (!lane || lane.on === 0 || lane.on === false || !lane.target || !Array.isArray(lane.points) || !lane.points.length) continue;
      const mod = lane.target.module, prm = lane.target.param;
      const mapped = prm === 'level' ? 'level' : prm === 'pan' ? 'pan' : (prm === 'cutoff' || prm === 'cut') ? 'cutoff' : mod || !/^send[A-P]$/.test(prm) ? null : prm.charCodeAt(4) - 65 === returns.del ? 'send.del' : prm.charCodeAt(4) - 65 === returns.rev ? 'send.rev' : null;
      if (!mapped) continue;
      const pts = [];
      for (let q = 0; q <= Math.round(beats); q++) {
        const val = evalLanePoints(lane, w.aBar + q / 4);
        if (val == null) continue;
        const scaled = mapped === 'cutoff' ? 20 * Math.pow(1000, val) : mapped === 'pan' ? val * 2 - 1 : val;
        pts.push([q, r4(scaled)]);
      }
      if (pts.length < 2) continue;
      if (mod === 'track' && lane.target.track != null) {
        const tm = trackMeta[lane.target.track];
        if (tm && !tm.skip) {
          const kind = mapped === 'level' ? 'fader' : mapped === 'pan' ? 'pan' : mapped === 'send.del' ? 'del' : mapped === 'send.rev' ? 'rev' : mapped;
          const mappedPts = kind === 'fader' ? pts.map(([b, v]) => [r4(b / 4), r4((v - 0.8) * 12)])
            : (kind === 'cutoff' ? pts : pts.map(([b, v]) => [r4(b / 4), v]));
          addCellLane(tm.key, kind, mappedPts);
        }
      } else if (mapped === 'cutoff' || mapped === 'level') {
        boxAuto.push({ param: mapped, curve: mapped === 'cutoff' ? 'exp' : 'lin', points: pts });
      }
    }

    if (lanes.length) {
      const box = {
        si: w.si,
        name: w.name,
        label: w.name,
        secname: w.secname || undefined,
        beat0: beatCursor,
        beats: beats * k,
        at: (w.aBar - fromBar) * 4,   // (where it is, by the tempo map; a section with nothing in it has no box)
        len: bars,
        k,
        lanes,
        ...(chips.length ? { fx: chips } : {}),
        ...(boxAuto.length ? { auto: boxAuto } : {}),
        ...(Object.keys(cellauto).length ? { cellauto } : {}),
      };
      boxes.push(box);
      beatCursor += beats * k;
    }
  }

  if (!direct && !boxes.length && !tracks.some((/** @type {Track} */ t)=>t.mode===4)) throw new Error('This song has no notes to export.');

  // Merge exact tempo curve events when song.tempo has multiple breakpoints inside sections
  const tempoSegs = [];
  if (tempoMap && ((song.tempo && song.tempo.length) || song.swell)) {
    let lastBpm = -1;
    let beatAt = 0;
    const totalSteps = (toBar - fromBar) * 16;
    for (let s = 0; s < totalSteps; ++s) {   // (each sixteenth: a pause is over in a beat)
      const absS = fromBar * 16 + s;
      const dt = tempoMap.at(absS + 1) - tempoMap.at(absS);
      const bpm = dt > 1e-6 ? r4(live(15 / dt)) : baseBpm;
      if (Math.abs(bpm - lastBpm) > 0.0005) {
        tempoSegs.push({ at: beatAt, bpm });
        lastBpm = bpm;
      }
      beatAt += 0.25;
    }
  }

  const score = {
    bpm: baseBpm,
    meterAbc,
    end: (toBar - fromBar) * 4,   // (the arrangement's, whether or not anybody plays there)
    boxes,
    master: masterFromMix(song.mix),
    left,
    tempoSegs: tempoSegs.length > 1 ? tempoSegs : null,
  };
  return score;
}

/** Build a complete Live 12 .als (gzipped XML bytes + raw XML + receipt) from a Stellate 88 song.
 * @param {any} song @param {Parameters<typeof import('./plugins.js').prepare>[1] & {all?:boolean, donors?:any}} [opts] */
async function exportAls(song, opts = {}) {
  const Als = getMod('S88Als', './als.js');
  if (!Als) throw new Error('S88Als is not loaded');
  const donors = opts.donors || await loadDonorXmls();
  /** @type {typeof import('./plugins.js')} */
  const api=getMod('S88SetPlugins','./plugins.js');
  if (opts.pluginFormat==='clap') throw Error('Choose AU or VST3 for .als');
  const plan=await api.prepare(song,opts);
  const channels={...plan,api,master:song.master,template:Reflect.get(globalThis,'S88AudioTemplate')};
  const set=plan.mode==='native'?null:channels;
  const score = toAlsScore({...song,tempo:plan.tempo,tracks:plan.tracks,buses:plan.buses}, {...opts,devices:plan.mode});
  score.left.push(...plan.left);
  if (set) for (const [i,strip] of [...plan.tracks,...set.buses].entries()) if (strip.out) {
    const source=strip.name || (i<plan.tracks.length ? 'Track '+(i+1) : 'Bus '+(i-plan.tracks.length+1));
    const bus=set.buses[strip.out-1];
    const target=bus?.name || 'Bus '+strip.out;
    const letter=String.fromCharCode(64+strip.out);
    score.left.push(source+' goes to Main because submix '+target+' is Return '+letter+'. '+
      'In Audio To, choose an audio track with Monitor set to In and copy the return effects there.');
  }
  const res = Als.alsFromScore(donors.donorXml, score, {
    set, files:channels, all: opts.all !== false,
    drumRack: donors.drumRack,
    fxRack: donors.fxRack,
    masterRack: donors.masterRack,
    fxRack2: donors.fxRack2,
  });
  let xml = res.xml;
  // (the scenes keep a speed each. The arrangement has the whole curve, whether or not its sections differ)
  if (score.tempoSegs) {
    xml = Als.spliceTempoMap(xml, score.tempoSegs);
  }
  const bytes = await gzipBytes(new TextEncoder().encode(xml));
  return {
    name: String(song.name || 'Untitled').replace(/[\/\\:*?"<>|]/g, ' ').trim() + '.als',
    xml,
    audio:plan.audio, bytes,
    tracks: res.tracks,
    clips: res.clips,
    sound: res.sound,
    notes: res.notes,
    left: score.left,
    score,
  };
}

const api = {
  loadDonorXmls,
  toAlsScore,
  exportAls,
  drumRackMapOf,
  chipsFromInsertsAndSends,
  returnsOf,
  cutToHz,
  gzipBytes,
  gunzipBytes,
};
root.S88ToAls = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
