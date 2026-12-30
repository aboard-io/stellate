// @handbook abl-notes
// ABL requires integer pitches. Two notes at the same pitch must have a gap
// between them. Check repeated notes after rounding the pitches. Two distinct
// inputs can land on the same key. The exporter reserves 1/192 of a beat
// between successive notes at that pitch.
// @endhandbook
(function (/** @type {typeof globalThis & {S88Abl?: object}} */ root) {
'use strict';

/**
 * @typedef {{n:number,t:number,d:number,v:number}} ClipNote
 * @typedef {{bars:number,beats:number,notes:ClipNote[],exact:boolean}} Clip
 * @typedef {{num:number,den:number}|string} Meter
 * @typedef {{role:string,beats:number,tracks:ClipNote[][]}} Section
 * @typedef {{bpm:number,key:number,mode:string,meter:Meter,sections:Section[]}} Score
 * @typedef {{n:number,s:number,c?:number,r?:number,o?:number,l?:number,v?:number,t?:number,d?:number}} SourceNote
 * @typedef {{at?:number,bar?:number,notes:SourceNote[]}} FreeClip
 * @typedef {{name?:string,mode:number,patch?:{name?:string,ops?:{type:string}[]},role?:string,kit?:{name?:string}[],mute?:boolean,clock?:string,div?:number,padMute?:number,patterns?:{name?:string,len:number,notes:SourceNote[]}[],freeClips?:FreeClip[],free?:FreeClip[]|{clips:FreeClip[]}}} SourceTrack
 * @typedef {{name?:string,bpm?:number,key?:number,scale?:string,meter?:Meter,tracks:SourceTrack[],sections:{bars?:number,repeat?:number,scene:string|number}[],scenes?:{name:string,id:string|number,pats?:number[],padMute?:number[]}[]}} SourceSong
 * @typedef {{tracks:{name:string,devices:object[],clipSlots:object[],color:number,isSelected:boolean,mixer?:{speakerOn:boolean,'solo-cue':boolean}}[],scenes:{name:string,color:number}[],tempo:number,rootNote:number,scale:string,timeSignature:{upper:number,lower:number}}} Donor
 */
/** @template T @param {T[]} items @param {number} index @returns {T} */
function at(items, index) {
  const item = items[index];
  if (item === undefined) throw new RangeError('Missing ABL item at ' + index);
  return item;
}

const MAX_LOOP_BARS = 16;
const MIN_DUR = 1 / 32;
const GAP = 1 / 192;
/** @param {number} x */
const r6 = x => Math.round(x * 1e6) / 1e6;
/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** @param {ClipNote} e */
const key = e => e.n + "@" + r6(e.t) + ":" + r6(e.d) + ":" + e.v;

// ABL scale names (verified from 2f69d9e3b:nukernel/export/move.js).
/** @type {Record<string,string>} */
const SCALE = {
  ionian: "Major", major: "Major",
  aeolian: "Minor", minor: "Minor",
  dorian: "Dorian",
  mixo: "Mixolydian", mixolydian: "Mixolydian",
  phrygian: "Phrygian",
  lydian: "Lydian",
  locrian: "Locrian",
  harmonic: "Harmonic Minor", "harmonic minor": "Harmonic Minor", "harmonic min": "Harmonic Minor",
  melodic: "Melodic Minor", "melodic minor": "Melodic Minor",
  "penta major": "Major Pentatonic", "major pentatonic": "Major Pentatonic",
  "penta minor": "Minor Pentatonic", "minor pentatonic": "Minor Pentatonic",
  blues: "Minor Blues", "minor blues": "Minor Blues",
  "whole tone": "Whole Tone",
  chromatic: "Chromatic",
  hijaz: "Phrygian Dominant", "phrygian dominant": "Phrygian Dominant",
  shur: "Phrygian",
  rast: "Mixolydian",
  slendro: "Major Pentatonic",
  pelog: "In-Sen",
};

const ABL_SCALES = [
  "Major", "Minor", "Dorian", "Mixolydian", "Lydian", "Phrygian",
  "Locrian", "Whole Tone", "Minor Pentatonic", "Major Pentatonic", "Harmonic Minor",
  "Harmonic Major", "Melodic Minor", "Phrygian Dominant", "Super Locrian", "Lydian Augmented",
  "Dorian #4", "Minor Blues", "Bhairav", "Hungarian Minor", "8-Tone Spanish", "Hirajoshi",
  "In-Sen", "Iwato", "Kumoi", "Chromatic"
];

/** @param {string} mode */
const scaleOf = mode => SCALE[String(mode || "").toLowerCase()] || null;

/** @param {Meter} meter */
function timeSigOf(meter) {
  if (meter && typeof meter === "object") {
    return { upper: clamp(Math.round(meter.num) || 4, 1, 32), lower: [1, 2, 4, 8, 16].includes(Math.round(meter.den)) ? Math.round(meter.den) : 4 };
  }
  if (meter === "three") return { upper: 3, lower: 4 };
  if (meter === "six") return { upper: 6, lower: 8 };
  const m = typeof meter === "string" && meter.match(/^(\d+)\/(\d+)$/);
  if (m) return { upper: Number(m[1]), lower: Number(m[2]) };
  return { upper: 4, lower: 4 };
}

/** @param {ClipNote[]} notes */
function noOverlaps(notes) {
  /** @type {Map<number,ClipNote[]>} */
  const lanes = new Map();
  for (const x of notes) {
    const n = Math.round(x.n);
    if (n < 0 || n > 127 || !(x.d > 0)) continue;
    const item = { n, t: Math.max(0, r6(x.t)), d: Math.max(MIN_DUR / 2, r6(x.d)), v: clamp(Math.round(x.v || 100), 1, 127) };
    const list = lanes.get(n) || [];
    list.push(item); lanes.set(n, list);
  }
  /** @type {ClipNote[]} */
  const out = [];
  for (const lane of lanes.values()) {
    lane.sort((a, b) => a.t - b.t || b.d - a.d);
    /** @type {ClipNote[]} */
    const kept = [];
    for (const x of lane) {
      const last = kept[kept.length - 1];
      if (last && x.t - last.t < MIN_DUR) { if (x.v > last.v) kept[kept.length - 1] = x; }
      else kept.push(x);
    }
    kept.forEach((x, i) => {
      if (i + 1 === kept.length) { out.push(x); return; }
      const room = r6(at(kept, i + 1).t - x.t - GAP);
      if (room <= 0) return;
      out.push(x.d <= room ? x : { ...x, d: room });
    });
  }
  return out.sort((a, b) => a.t - b.t || a.n - b.n);
}

/** @type {[string,RegExp][]} */
const LANE_RULES = [
  ["k", /kick|bd\b|bass ?drum/i],
  ["s", /snare|sd\b/i],
  ["c", /clap/i],
  ["o", /hi-?hat.*open|open.*hat|\boh\b/i],
  ["h", /hi-?hat|hat|\bhh\b|\bch\b/i],
  ["p", /rim|stick/i],
  ["r", /ride/i],
  ["x", /crash|cymbal|impact/i],
  ["t", /tom.*(hi|high)|high.*tom/i],
  ["m", /tom.*mid|mid.*tom/i],
  ["l", /tom.*lo|low.*tom|floor/i],
];
/** @type {Record<string,number>} */
const LANE_FALLBACK = { k: 36, s: 38, c: 37, h: 42, o: 46, f: 42, p: 44, r: 49, x: 48, t: 47, m: 47, l: 45 };

/** @param {Donor} song */
function kitMap(song) {
  /** @type {Record<string,number|undefined>} */
  const map = {};
  /** @type {{name:string,note:number,choke?:number}[]} */
  const pads = [];
  /** @param {unknown} o */
  const walk = o => {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) { o.forEach(walk); return; }
    const zone = Reflect.get(o, 'drumZoneSettings');
    if (zone && zone.receivingNote != null) {
      const uris = JSON.stringify(o).match(/"(?:sampleUri|uri|path)"\s*:\s*"([^"]+)"/g) || [];
      const name = decodeURIComponent((uris[0] || "").split("/").at(-1)?.replace(/"$/, "") || "");
      pads.push({ note: zone.receivingNote, name, choke: zone.chokeGroup });
      return;
    }
    Object.values(o).forEach(walk);
  };
  walk(at(song.tracks, 0).devices);
  for (const [lane, re] of LANE_RULES)
    for (const p of pads) if (map[lane] == null && re.test(p.name) && !Object.values(map).includes(p.note)) map[lane] = p.note;
  const toms = pads.filter(p => /tom/i.test(p.name) && !Object.values(map).includes(p.note)).map(p => p.note);
  for (const lane of ["l", "m", "t"]) if (map[lane] == null && toms.length) map[lane] = toms.shift();
  if (map.f == null) map.f = map.h;
  if (map.p == null) map.p = map.s;
  if (map.r == null) map.r = map.h;
  if (map.x == null) map.x = map.o;
  for (const k of Object.keys(LANE_FALLBACK)) if (map[k] == null) map[k] = map.t || LANE_FALLBACK[k];
  return { map, pads };
}

/** @param {ClipNote[]} notes @param {number} bars @param {number} beatsPerBar */
function loopOf(notes, bars, beatsPerBar) {
  if (!notes.length) return { bars: 0, beats: 0, notes: [], exact: true };
  for (let L = 1; L <= Math.min(bars, MAX_LOOP_BARS); L++) {
    if (bars % L) continue;
    const span = L * beatsPerBar, win = new Map();
    for (const x of notes) {
      const w = Math.floor(x.t / span + 1e-9);
      const k = key({ n: x.n, t: x.t - w * span, d: x.d, v: x.v });
      if (!win.has(w)) win.set(w, []);
      win.get(w).push(k);
    }
    const first = (win.get(0) || []).slice().sort().join("|");
    let ok = true;
    for (let w = 0; w < bars / L && ok; w++) ok = (win.get(w) || []).slice().sort().join("|") === first;
    if (ok) {
      return {
        bars: L, beats: span, exact: true,
        notes: notes.filter(x => x.t < span - 1e-9).map(x => ({ n: x.n, t: x.t, d: Math.min(x.d, span - x.t), v: x.v }))
      };
    }
  }
  const L = Math.min(bars, MAX_LOOP_BARS), span = L * beatsPerBar;
  return {
    bars: L, beats: span, exact: L === bars,
    notes: notes.filter(x => x.t < span - 1e-9).map(x => ({ n: x.n, t: x.t, d: Math.min(x.d, span - x.t), v: x.v }))
  };
}

/** @param {Clip} c */
const clipId = c => c.bars + "/" + c.notes.map(key).sort().join("|");

/** @param {Clip} a @param {Clip} b */
function similarity(a, b) {
  if (!a || !b) return 0;
  const A = new Set(a.notes.map(key)), B = new Set(b.notes.map(key));
  let i = 0; for (const k of A) if (B.has(k)) i++;
  const u = A.size + B.size - i;
  return u ? i / u : 1;
}

/** @param {Score} song */
function plan(song) {
  const m = song.meter;
  const beatsPerBar = (m && typeof m === "object") ? (4 * (m.num || 4) / (m.den || 4))
    : m === "three" ? 3 : m === "six" ? 3
    : (typeof m === "string" && /^\d+\/\d+$/.test(m)) ? (4 * Number(m.split("/")[0]) / Number(m.split("/")[1])) : 4;
  const secs = song.sections.map(s => {
    const bars = Math.max(1, Math.round(s.beats / beatsPerBar));
    const clips = s.tracks.map(notes => {
      const c = loopOf(notes, bars, beatsPerBar);
      return c.bars ? Object.assign(c, { id: clipId(c) }) : null;
    });
    return { role: s.role, bars, clips };
  });
  /** @type {(s:typeof secs[number])=>string} */
  const tupleOf = s => s.clips.map(c => (c ? c.id : "-")).join("§");
  /** @type {typeof secs} */
  const uniq = [], weight = new Map();
  secs.forEach(s => {
    const k = tupleOf(s);
    if (!weight.has(k)) { weight.set(k, 0); uniq.push(s); }
    weight.set(k, weight.get(k) + s.bars);
  });
  const rows = uniq.slice(0, 8);
  /** @type {((Clip & {id:string}) | null)[][]} */
  const columns = [[], [], [], []];
  rows.forEach((s, r) => { for (let t = 0; t < 4; t++) at(columns, t)[r] = s.clips[t] || null; });
  const rowOf = new Map(rows.map((s, r) => [tupleOf(s), r]));
  let approx = 0;
  const entries = secs.map(s => {
    const r = rowOf.get(tupleOf(s));
    const pads = s.clips.map((clip, t) => {
      if (r != null) return clip ? r : (at(columns, t).some(c => !c) ? at(columns, t).findIndex(c => !c) : null);
      if (!clip) { const e = at(columns, t).findIndex(c => !c); return e >= 0 ? e : null; }
      const same = at(columns, t).findIndex(cc => cc && cc.id === clip.id);
      if (same >= 0) return same;
      approx++;
      let best = -1, bestSim = -1;
      at(columns, t).forEach((cc, c) => { if (cc) { const sim = similarity(cc, clip); if (sim > bestSim) { bestSim = sim; best = c; } } });
      return best >= 0 ? best : null;
    });
    if (r != null) s.clips.forEach((clip, t) => { if (!clip && pads[t] !== r && at(columns, t)[r] == null) pads[t] = r; });
    const loopBars = Math.max(1, ...pads.map((c, t) => (c == null ? 0 : at(columns, t)?.[c]?.bars ?? 0)));
    const fits = s.bars % loopBars === 0;
    return { role: s.role, bars: s.bars, beats: s.bars * beatsPerBar, row: r, pads, loopBars, mode: fits ? "longest" : "custom", repeats: fits ? s.bars / loopBars : 1, customBars: fits ? 1 : Math.max(1, Math.round(s.bars * beatsPerBar / 4)) };
  });
  const scenes = rows.map((s, i) => ({ name: String(s.role || ("Scene " + (i + 1))).slice(0, 24) }));
  return { columns, scenes, entries, approx, omittedScenes: Math.max(0, uniq.length - 8) };
}

const TRACK_NAMES = ["Drums", "Bass", "Keys", "Lead"];

/** @param {Donor} template @param {Score} song @param {ReturnType<typeof plan>} pl */
function writeSet(template, song, pl) {
  /** @type {Donor} */
  const S = JSON.parse(JSON.stringify(template));
  S.tempo = Math.round(clamp(song.bpm || 120, 20, 999) * 100) / 100;
  if (Number.isFinite(song.key)) S.rootNote = ((Math.round(song.key) % 12) + 12) % 12;
  const sc = scaleOf(song.mode);
  if (sc) S.scale = sc;
  S.timeSignature = timeSigOf(song.meter);

  S.tracks.forEach((track, t) => {
    track.isSelected = t === 0;
    if (TRACK_NAMES[t]) track.name = TRACK_NAMES[t];
    if (track.mixer) { track.mixer.speakerOn = true; track.mixer["solo-cue"] = false; }
    track.clipSlots = track.clipSlots.map((_slot, c) => {
      const clip = pl.columns[t]?.[c];
      if (!clip) return { hasStop: true, clip: null };
      const beats = r6(Math.max(0.25, clip.beats));
      const notes = noOverlaps(clip.notes.map(x => ({ n: Math.round(x.n), t: r6(x.t), d: r6(x.d), v: x.v })))
        .filter(x => x.t < beats - 1e-6)
        .map(x => ({ noteNumber: x.n, startTime: x.t, duration: r6(Math.max(MIN_DUR / 2, Math.min(x.d, beats - x.t))), velocity: x.v, offVelocity: 0.0 }));
      return {
        hasStop: true,
        clip: {
          isPlaying: c === 0,
          name: (pl.scenes[c]?.name) || "",
          color: track.color,
          isEnabled: true,
          region: { start: 0.0, end: beats, loop: { start: 0.0, end: beats, isEnabled: true } },
          grooveId: null,
          stepEditorScrollPosition: 0.0,
          notes,
          envelopes: [],
        }
      };
    });
  });
  S.scenes = S.scenes.map((sc, c) => ({ name: (pl.scenes[c]?.name) || "", color: sc.color }));

  const songMode = {
    entries: pl.entries.map(e => ({ pads: e.pads, repeats: e.repeats, barLengthMode: e.mode, customBars: e.customBars })),
    tailBars: 0,
  };
  return { song: S, songMode };
}

/** @param {Donor} t */
const hasKit = t => !!t && Array.isArray(t.tracks) && JSON.stringify(at(t.tracks, 0).devices || []).indexOf("drumZoneSettings") >= 0;
/** @param {Donor} t */
const donorOk = t => {
  try {
    return !!t && Array.isArray(t.tracks) && t.tracks.length === 4 &&
      t.tracks.every(tr => Array.isArray(tr.clipSlots) && tr.clipSlots.length === 8 && Array.isArray(tr.devices));
  } catch { return false; }
};

/** @param {Uint8Array<ArrayBuffer>} u8 */
async function gunzipBytes(u8) {
  try {
    if ('process' in globalThis && typeof require === 'function') {
      const zlib = require('z' + 'lib');
      if (zlib && typeof zlib === 'object' && 'gunzipSync' in zlib && typeof zlib.gunzipSync === 'function') {
        return new Uint8Array(zlib.gunzipSync(u8));
      }
    }
  } catch { /* browser */ }
  if (typeof DecompressionStream !== 'function') throw new Error('This browser lacks DecompressionStream("gzip") needed for portable controller export.');
  const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

/** Load the embedded portable controller donor Song.abl JSON. */
async function donorJson() {
  const D = ('S88AblDonor' in root && root.S88AblDonor) || (typeof require === 'function' ? require('./abl-donor.js') : null);
  if (!D || typeof D !== 'object' || !('ABL_DONOR_GZIP_B64' in D) || typeof D.ABL_DONOR_GZIP_B64 !== 'string'
      || !('ABL_DONOR_GZIP_BYTES' in D)) throw new Error('ABL donor (S88AblDonor) is not loaded');
  const bin = atob(D.ABL_DONOR_GZIP_B64);
  const gz = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) gz[i] = bin.charCodeAt(i);
  if (gz.length !== D.ABL_DONOR_GZIP_BYTES) throw new Error('Embedded ABL donor is truncated');
  return JSON.parse(new TextDecoder().decode(await gunzipBytes(gz)));
}

const DIVS = [2, 1, 0.5, 4 / 3, 2 / 3];

/** @param {SourceTrack} tr */
function bucketForTrack(tr) {
  if (tr.mode === 3) return 0; // Drums
  const nm = String(tr.name || "").toLowerCase() + " " + String((tr.patch && tr.patch.name) || "").toLowerCase();
  if (/\b(bass|sub|subkick|acid|upright|contrabass)\b/.test(nm) || tr.role === "BASS") return 1; // Bass
  if (/\b(lead|melody|vocal|voice|singer|sax|flute|trumpet|solo|whistle|scream)\b/.test(nm) || tr.mode === 1 || tr.role === "LEAD") return 3; // Lead
  return 2; // Keys / Harmony / Pads / Chords
}

/** Map a Stellate drum pad pitch onto the portable 16-pad rack (receivingNote 36..51). */
/** @param {string|undefined} padName @param {number} padIdx @param {Set<number>} used */
function padToAblNote(padName, padIdx, used) {
  const n = String(padName || "").toLowerCase();
  let want = -1;
  if (/kick|bd|bass drum/.test(n)) want = 36;
  else if (/rim|stick|clave/.test(n)) want = 37;
  else if (/snare|sd\b/.test(n)) want = 38;
  else if (/clap/.test(n)) want = 39;
  else if (/open.*hat|hat.*open|\boh\b/.test(n)) want = 46;
  else if (/pedal.*hat/.test(n)) want = 44;
  else if (/hat|\bhh\b/.test(n)) want = 42;
  else if (/crash|splash|china|gong/.test(n)) want = 49;
  else if (/ride|bell/.test(n)) want = 51;
  else if (/low.*tom|floor/.test(n)) want = 41;
  else if (/mid.*tom/.test(n)) want = 43;
  else if (/hi.*tom|high.*tom|tom/.test(n)) want = 45;
  else if (/conga|bongo|perc|shaker|tamb/.test(n)) want = 47;
  if (want >= 36 && want <= 51 && !used.has(want)) { used.add(want); return want; }
  const fallback = 36 + (padIdx % 16);
  if (!used.has(fallback)) { used.add(fallback); return fallback; }
  for (let p = 36; p <= 51; p++) if (!used.has(p)) { used.add(p); return p; }
  return clamp(want >= 36 ? want : fallback, 36, 51);
}

/** Adapt a Stellate 88 song into a portable controller Set (4 tracks x 8 scenes).
 * @param {SourceSong} song @param {Donor} donor @param {{from?:number, to?:number}} [opts] */
function fromS88Song(song, donor, opts = {}) {
  if (!donorOk(donor)) throw new Error("ABL donor must have 4 tracks x 8 clip slots");
  if (!hasKit(donor)) throw new Error("ABL donor's first track has no drum kit");
  const Sub = root.S88SubTypes || null;
  const meter = song.meter && typeof song.meter === "object" ? song.meter : { num: 4, den: 4 };
  const beatsPerBar = 4 * (meter.num || 4) / (meter.den || 4);
  const allSecs = song.sections || [];
  const barRangeFrom = opts.from != null ? Math.max(0, Math.floor(opts.from)) : 0;
  const barRangeTo = opts.to != null ? Math.floor(opts.to) : Infinity;

  // Assign ABL kit pitches per drum track so hits always trigger a populated pad (36..51)
  const drumNoteMaps = (song.tracks || []).map(tr => {
    if (tr.mode !== 3) return null;
    /** @type {Set<number>} */
    const used = new Set();
    const kit = tr.kit || [];
    return Array.from({ length: Math.max(16, kit.length) }, (_, i) => padToAblNote(kit[i]?.name, i, used));
  });

  /** @type {string[]} */
  const left = [];
  const ablTracks = (song.tracks || []).map((tr, t) => {
    if (tr.mode === 4) left.push((tr.name || "Track " + (t + 1)) + " (audio recording omitted)");
    if (tr.mute) return -1;
    return tr.mode === 4 ? -1 : bucketForTrack(tr);
  });

  let cursorBar = 0;
  /** @type {Section[]} */
  const sections = [];
  allSecs.forEach((sec, k) => {
    const bars = (sec.bars || 4) * (sec.repeat || 1);
    const sStart = cursorBar, sEnd = cursorBar + bars;
    cursorBar = sEnd;
    if (sEnd <= barRangeFrom || sStart >= barRangeTo) return;
    const clipStart = Math.max(sStart, barRangeFrom), clipEnd = Math.min(sEnd, barRangeTo);
    const spanBars = Math.max(1, clipEnd - clipStart);
    const sc = (song.scenes || []).find(x => x.id === sec.scene);
    /** @type {ClipNote[][]} */
    const lanes = [[], [], [], []];

    (song.tracks || []).forEach((tr, t) => {
      const bucket = ablTracks[t] ?? -1;
      if (bucket < 0) return;
      const D = DIVS[tr.div ?? 1] || 1;
      const dmap = drumNoteMaps[t];
      const pi = sc && sc.pats ? sc.pats[t] : -1;
      const p = pi != null && pi >= 0 ? (tr.patterns || [])[pi] : null;
      const quiet = (sc && sc.padMute && sc.padMute[t]) || 0;
      const secOffSteps = (clipStart - sStart) * 16;
      const spanSteps = spanBars * 16;

      if (p) {
        const len = Math.max(1, p.len || 16);
        const totalSteps = Math.ceil((bars * 16) / D);
        const grown = Sub && typeof Sub.grown === "function" ? Sub.grown(song, t, p, k) : null;
        // (a track with a clock of its own, FREE, may be part way through its pattern as the section begins)
        const first = tr.clock === 'FREE' ? Math.round(sStart * 16 / D) : 0;
        for (let n = Math.floor(first / len), b = n * len - first; b < totalSteps; ++n, b += len) {
          const batch = grown?.at(n) || p.notes || [];
          for (const x of batch) {
            if (x.c === 4 || b + x.s < 0) continue;
            if (dmap && ((quiet | (tr.padMute || 0)) >> (x.n % dmap.length) & 1)) continue;
            const reps = Math.max(1, x.r || 1);
            for (let q = 0; q < reps; q++) {
              const st = (b + x.s + (x.o || 0) / 100 + q / reps) * D;
              if (st < secOffSteps - 1e-6 || st >= secOffSteps + spanSteps - 1e-6) continue;
              const lSteps = (reps > 1 ? Math.max(0.9 / reps, q + 1 < reps ? 0 : (x.l || 1) - q / reps) : x.l || 1) * D;
              const pitch = dmap ? at(dmap, ((Math.round(x.n) % dmap.length) + dmap.length) % dmap.length) : clamp(Math.round(x.n), 0, 127);
              at(lanes, bucket).push({
                n: pitch,
                t: r6((st - secOffSteps) / 4),
                d: r6(Math.max(MIN_DUR, Math.min(lSteps, secOffSteps + spanSteps - st) / 4)),
                v: clamp(Math.round((x.v == null ? 100 : x.v) * (1 - q * 0.12)), 1, 127),
              });
            }
          }
        }
      }

      // Free-form clips (tr.free / tr.freeClips) intersecting this section
      const freeList = Array.isArray(tr.freeClips) ? tr.freeClips : Array.isArray(tr.free) ? tr.free : (tr.free && Array.isArray(tr.free.clips) ? tr.free.clips : []);
      for (const fc of freeList) {
        if (!fc || !Array.isArray(fc.notes)) continue;
        const fcStartStep = (fc.at != null ? fc.at : (fc.bar || 0) * 16);
        for (const x of fc.notes) {
          const st = fcStartStep + (x.s != null ? x.s : (x.t || 0) * 4);
          const relSt = st - clipStart * 16;
          if (relSt < -1e-6 || relSt >= spanSteps - 1e-6) continue;
          const durBeats = x.d != null ? x.d : ((x.l || 1) / 4);
          const pitch = dmap ? at(dmap, ((Math.round(x.n) % dmap.length) + dmap.length) % dmap.length) : clamp(Math.round(x.n), 0, 127);
          at(lanes, bucket).push({
            n: pitch,
            t: r6(relSt / 4),
            d: r6(Math.max(MIN_DUR, Math.min(durBeats, (spanSteps - relSt) / 4))),
            v: clamp(Math.round(x.v == null ? 100 : x.v), 1, 127),
          });
        }
      }
    });

    sections.push({
      role: (sc && sc.name) || ("Scene " + (k + 1)),
      beats: spanBars * beatsPerBar,
      tracks: lanes,
    });
  });

  if (!sections.length) throw new Error("The song has no sections to export to portable controller");
  const ablSong = {
    title: String(song.name || "Untitled"),
    bpm: song.bpm || 120,
    key: song.key || 0,
    mode: song.scale || "MAJOR",
    meter,
    sections,
  };
  const pl = plan(ablSong);
  if (pl.omittedScenes > 0) left.push(pl.omittedScenes + " extra scene(s) folded via Song Mode (ABL holds 8 clip slots per track)");
  const { song: abl, songMode } = writeSet(donor, ablSong, pl);
  return {
    name: String(song.name || "Untitled").replace(/[\/\\:*?"<>|]/g, "-"),
    song: abl,
    songMode,
    plan: pl,
    left,
  };
}

/** High-level helper: export a Stellate 88 song to a portable controller Song.abl JSON string & bytes. */
/** @param {SourceSong} song @param {{from?:number,to?:number,donor?:Donor}} [opts] */
async function exportAbl(song, opts = {}) {
  const donor = opts.donor || await donorJson();
  const res = fromS88Song(song, donor, opts);
  const text = JSON.stringify(res.song, null, 2);
  const bytes = new TextEncoder().encode(text);
  return { ...res, text, bytes };
}

const api = {
  SCALE, ABL_SCALES, scaleOf, timeSigOf,
  noOverlaps, kitMap, loopOf, plan, writeSet,
  hasKit, donorOk, donorJson, fromS88Song, exportAbl,
};
root.S88Abl = api;
if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
