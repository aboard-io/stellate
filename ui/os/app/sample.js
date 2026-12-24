// STELLATE 88 core: SAMPLE, the sampler (docs/STELLATE88.md 18) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const L = window.S88L;
const P = window.S88PNG;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const clamp = Host.clamp;
const A = window.S88App;
/** @type {Map<string, SamplePeaks>} */
const peaks = new Map();
 // a cache of the waveforms' peaks (not state)
/** @param {number} i @param {number} cols @returns {SamplePeaks | null} */
function peakOf(i, cols) {
  const k = i + ':' + cols, s = M.samples[i]; if (!s || !s.data) return null;
  const had = peaks.get(k); if (had && had.len === s.data.length) return had;
  const d = s.data, out = /** @type {SamplePeaks} */ (new Float32Array(cols * 2)), per = Math.max(1, Math.floor(d.length / cols));
  for (let c = 0; c < cols; ++c) { let lo = 0, hi = 0; for (let j = c * per; j < Math.min(d.length, (c + 1) * per); j += Math.max(1, per >> 6)) { const v = d[j]; if (v < lo) lo = v; if (v > hi) hi = v; } out[c * 2] = lo; out[c * 2 + 1] = hi; }
  out.len = d.length; peaks.set(k, out); return out;
}
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
// what the list shows now
const listNow = () => { const groups = D.sampleGroups(), q = (U.sample.q || '').toUpperCase().trim(); return q ? groups.filter(g => g.group.toUpperCase().includes(q) || g.cat.includes(q)) : groups.filter(g => g.cat === U.sample.cat); };
const groupNamed = (/** @type {string | number | null | undefined} */ name) => D.sampleGroups().find(g => g.group === name);
const target = () => A.drum() ? 'PAD ' + (U.pad + 1) : 'OPERATOR ' + 'ABCD'[U.op];
/** where a command puts a sample: the track, the pad and the layer in hand, or the ones it names @param {CommandArgs} a */
const place = a => { const t = a.t ?? U.track, tr = M.song.tracks[t]; return { t, tr, drum: !!tr && tr.mode === 3, pad: a.pad ?? U.pad, op: a.op ?? U.op }; };
/** the same in words: another track is named @param {CommandArgs} a */
const placeName = a => { const p = place(a); return a.t == null && a.pad == null && a.op == null || !p.tr ? target() : p.drum ? p.tr.name + ' PAD ' + (p.pad + 1) : p.tr.name; };
// the zone of an instrument that plays a note (a velocity of 2 where there are layers)
const zoneFor = (/** @type {SampleGroup} */ g, /** @type {number} */ note) => { const S = M.samples; const inR = g.idx.filter(i => S[i] && (S[i].lo == null || (S[i].lo <= note && S[i].hi >= note)) && (S[i].rr || 1) === 1); return inR.length ? inR[Math.floor(inR.length / 2)] : g.best; };
// the preview: the zone, as it is, from the library's own bytes (no track's sound changes); a new one stops the last
/** @type {AudioBufferSourceNode | null} */
let voice = null;
L.preview = (i, note) => {
  L.logCall(['preview', i, note]);
  try { if (voice) { voice.stop(); voice = null; } } catch (e) { voice = null; }
  const s = M.samples[i]; if (!s || !s.data || typeof AudioContext === 'undefined' && typeof webkitAudioContext === 'undefined') return false;
  try {
    // (the native machine's context has no buffers: it throws below, and nothing plays)
    const ctx = /** @type {AudioContext} */ ((window.S88Web && window.S88Web.context && window.S88Web.context()) || L.previewCtx || (L.previewCtx = new (window.AudioContext || window.webkitAudioContext)()));
    if (ctx.state !== 'running' && ctx.resume) ctx.resume();
    const n = Math.min(s.data.length, (s.rate || 32000) * 4), buf = ctx.createBuffer(1, n, s.rate || 32000);
    buf.getChannelData(0).set(s.data.subarray(0, n));
    const src = ctx.createBufferSource(), amp = ctx.createGain(); src.buffer = buf; src.playbackRate.value = Math.pow(2, (note - (s.root || 60)) / 12) || 1;
    amp.gain.value = 0.8; src.connect(amp); amp.connect(ctx.destination); src.start(); voice = src; return true;
  } catch (e) { return false; }
};
// a sound made on the screen (THE BLOCKS' HEAR, 4): its channels at its rate, played as the preview is (it stops the one
// before; the native machine's context has none)
// Schedule short blocks on the audio clock. Keep DSP state between blocks
// and bound both latency and work after a suspended tab resumes.
L.streamTest=(next,rate)=>{
  try {
    const ctx=/** @type {AudioContext} */ (window.S88Web?.context?.() || L.previewCtx ||
      (L.previewCtx=new (window.AudioContext || window.webkitAudioContext)()));
    if (ctx.state!=='running') void ctx.resume();
    let at=ctx.currentTime, first=true;
    function pump() {
      // Render at most one buffer per turn. A complex chip can take longer
      // than a UI frame, so measure the lead again after the work finishes.
      if (at<ctx.currentTime+.056) {
        const channels=next(1024);
        if (!channels) return;
        const buf=ctx.createBuffer(2,1024,rate);
        channels.forEach((channel,i)=>buf.getChannelData(i).set(channel));
        const src=ctx.createBufferSource();
        src.buffer=buf; src.connect(ctx.destination);
        at=Math.max(at,ctx.currentTime+(first ? .020 : .003));
        first=false;
        src.start(at);
        at+=buf.duration;
      }
      setTimeout(pump,Math.max(0,Math.min(24,1000*(at-ctx.currentTime-.052))));
    }
    pump();
    return true;
  } catch { return false; }
};
L.playBuffer = (chs, rate) => {
  L.logCall(['playBuffer', chs.length, chs[0] ? chs[0].length : 0, rate]);
  try { if (voice) { voice.stop(); voice = null; } } catch (e) { voice = null; }
  if (!chs.length || typeof AudioContext === 'undefined' && typeof webkitAudioContext === 'undefined') return false;
  try {
    const ctx = /** @type {AudioContext} */ ((window.S88Web && window.S88Web.context && window.S88Web.context()) || L.previewCtx || (L.previewCtx = new (window.AudioContext || window.webkitAudioContext)()));
    if (ctx.state !== 'running' && ctx.resume) ctx.resume();
    const buf = ctx.createBuffer(chs.length, chs[0].length, rate);
    chs.forEach((c, k) => buf.getChannelData(k).set(c));
    const src = ctx.createBufferSource(), amp = ctx.createGain(); src.buffer = buf; amp.gain.value = 0.8; src.connect(amp); amp.connect(ctx.destination); src.start(); voice = src; return true;
  } catch (e) { return false; }
};
const audition = (/** @type {SampleGroup} */ g) => { const note = U.sample.last || 60, z = zoneFor(g, note); U.sample.audition = g.group; L.preview(z, note); };
/** @param {SampleGroup | null | undefined} g @param {CommandArgs} [a] t, pad and op, where not the ones in hand @returns {Op[]} */
function use(g, a = {}) {
  if (!g) return [];
  const at = place(a), { t, tr, drum } = at, pad = Math.min(at.pad, (tr.kit || []).length - 1);
  const base = drum ? ['tracks', t, 'kit', pad] : ['tracks', t, 'patch'], k = drum ? a.op || 0 : at.op, pt = O.get(M.song, base);
  if (!pt || !pt.ops[k]) return [];
  const ops = [O.set(base.concat('ops', k, 'type'), 'SAMPLE'), O.set(base.concat('ops', k, 'sample'), D.sampleValue(g))];
  if (drum) ops.push(O.set(base.concat('ops', k, 'keytrack'), 0), O.set(base.concat('name'), g.group.slice(0, 10)));
  // (62.5) an imported sample takes the song's IMPORT ERA as it goes on
  const ie = clamp((M.song.importEra || 0) | 0, 0, ERAS.length), sm = M.samples[g.best];
  if (ie > 0 && sm && sm.user) ops.push(...eraOps(base, k, ERAS[ie - 1]));
  Host.say(g.group + ' is on ' + placeName(a));
  return ops;
}
A.useSample = (/** @type {SampleGroup | null | undefined} */ g) => window.S88Doc.dispatch(use(g), { label: 'USE SAMPLE' });
const pickGroup = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const l = listNow(); return l.length ? { group: l[rnd(r, l.length)].group } : null; };
// CHOP (section 31): the zone the waveform shows is the one chopped; by its transients, by the song's grid (a slice every
// so many sixteenths at the tempo) or into equal parts. Its slices go TO KEYS (the operator plays the slice under each key,
// from its ROOT up, at their own pitch) or TO PADS (a kit, a slice a pad)
/** @type {ChopBy[]} */
const CHOP_BY = [{ id: 'TRANSIENTS', tip: 'Chop where each hit starts' }, { id: 'GRID 1/4', n: 4, tip: 'A slice every beat, at the song\'s tempo' },
  { id: 'GRID 1/8', n: 2, tip: 'A slice every eighth, at the song\'s tempo' }, { id: 'GRID 1/16', n: 1, tip: 'A slice every sixteenth, at the song\'s tempo' },
  { id: '4 PARTS', parts: 4, tip: 'Four equal slices' }, { id: '8 PARTS', parts: 8, tip: 'Eight equal slices' }, { id: '16 PARTS', parts: 16, tip: 'Sixteen equal slices' },
  { id: '32 PARTS', parts: 32, tip: 'Thirty-two equal slices' }];
A.CHOP_BY = CHOP_BY;
const chopOf = (/** @type {string | number} */ how) => how === 'AUTO' ? CHOP_BY[0] : typeof how === 'number' ? CHOP_BY.find(x => x.parts === how) : CHOP_BY.find(x => x.id === how);
const selGroup = () => groupNamed(U.sample.sel);
// the zone the waveform shows (and CHOP chops): the one that plays the note last played
const shownZone = () => { const g = selGroup(); return g ? zoneFor(g, U.sample.last || 60) : -1; };
A.sampleZoneShown = shownZone;
const slicesNow = () => { const s = M.samples[shownZone()]; return s && Array.isArray(s.slices) && s.slices.length > 1 ? s.slices : null; };
// what an operator stores for the chopped zone: an instrument's one recording by its name, a zone of several by its number
const zoneValue = (/** @type {SampleGroup} */ g, /** @type {number} */ si) => g.idx.length > 1 ? si : D.sampleValue(g);
C.defs('sample', [
  { id: 'sample.search', args: { value: 'str' }, label: 'SEARCH THE LIBRARY', noIcon: 'text', tip: 'Search by name', get: () => U.sample.q || '', gen: (c, r) => ({ value: ['FLUTE', 'PIANO', 'KICK', ''][rnd(r, 4)] }), run: (c, a) => { U.sample.q = String(a.value || ''); } },
  { id: 'sample.clearSearch', needs: () => (U.sample.q ? null : ['sample.search', { value: 'FLUTE' }]), args: {}, label: 'CLEAR THE SEARCH', icon: 'del', when: () => !!U.sample.q, tip: 'Clear the search', gen: () => ({}), run: () => { U.sample.q = ''; } },
  { id: 'sample.resample', args: {}, label: 'RESAMPLE', short: 'RESAMPLE', icon: 'rec', tip: 'Record two bars of the master into a new sample, from the next bar', gen: () => ({}), run: () => { if (M.startResample) { M.startResample(-1, 2); Host.say('Resampling two bars from the next bar'); } else Host.say('Resampling is not available here'); } },
  { id: 'sample.cat', args: { cat: 'str' }, label: 'A CATEGORY', icon: 'folder', tip: (c, a) => D.sampleGroups().filter(g => g.cat === a.cat).length + ' instruments', gen: (c, r) => { const cs = D.sampleCats(); return { cat: cs[rnd(r, cs.length)] }; }, run: (c, a) => { U.sample.cat = a.cat; U.sample.q = ''; } },
  { id: 'sample.audition', args: { group: 'str' }, label: 'LISTEN', icon: 'speaker', when: (c, a) => !!groupNamed(a.group), tip: (c, a) => { const g = groupNamed(a.group); return g ? 'Listen to ' + g.group : ''; },
    gen: pickGroup, run: (c, a) => { U.sample.sel = a.group; audition(/** @type {SampleGroup} */ (groupNamed(a.group))); } },
  { id: 'sample.use', args: { group: 'str?', t: 'int?', pad: 'int?', op: 'int?' }, label: 'USE', short: 'USE', icon: 'link', when: (c, a) => !!groupNamed(a.group || U.sample.sel) && !!place(a).tr && place(a).tr.mode !== 4, tip: (c, a) => 'Put ' + (a.group || U.sample.sel || 'it') + ' on ' + placeName(a), gen: pickGroup, run: (c, a) => use(groupNamed(a.group || U.sample.sel), a) },
  { id: 'sample.play', args: {}, label: 'PLAY ON THE TRACK', short: 'PLAY', icon: 'play', when: () => !!groupNamed(U.sample.sel), tip: () => 'Put it on ' + target() + ' and play it', gen: () => ({}),
    run: c => { const g = /** @type {SampleGroup} */ (groupNamed(U.sample.sel)), s = M.samples[g.best] || {}, n = A.drum() ? 36 + U.pad : (s.root || 60); const ops = use(g); setTimeout(() => { M.liveNoteOn(c.t, n, 110); setTimeout(() => M.liveNoteOff(c.t, n), 600); }, 0); return ops; } },
  { id: 'sample.chopBy', args: { value: 'int' }, label: 'CHOP BY', noIcon: 'a choice', tip: (c, a) => (CHOP_BY[a.value != null ? a.value : U.sample.chopBy | 0] || CHOP_BY[0]).tip, get: () => clamp(U.sample.chopBy | 0, 0, CHOP_BY.length - 1),
    gen: (c, r) => ({ value: rnd(r, CHOP_BY.length) }), run: (c, a) => { U.sample.chopBy = clamp(a.value | 0, 0, CHOP_BY.length - 1); } },
  { id: 'sample.chop', args: { how: 'str?' }, label: 'CHOP', short: 'CHOP', icon: 'fx:CHOPPER', when: (c, a) => !!selGroup() && !!chopOf(a.how != null ? a.how : CHOP_BY[U.sample.chopBy | 0].id),
    tip: (c, a) => (chopOf(a.how != null ? a.how : CHOP_BY[U.sample.chopBy | 0].id) || CHOP_BY[0]).tip, gen: (c, r) => ({ how: CHOP_BY[rnd(r, CHOP_BY.length)].id }),
    run: (c, a) => {
      const by = /** @type {ChopBy} */ (chopOf(a.how != null ? a.how : CHOP_BY[U.sample.chopBy | 0].id)), si = shownZone();
      const p = by.n ? M.chop(si, 'GRID', c.s.bpm || 120, by.n) : M.chop(si, by.parts || 'TRANSIENTS');
      return Promise.resolve(p).then(sl => { const n = sl ? sl.length : 0; Host.say(n > 1 ? n + ' slices. TO KEYS or TO PADS plays them' : 'No slices found here'); return null; });
    } },
  { id: 'sample.toKeys', args: {}, label: 'TO KEYS', short: 'TO KEYS', icon: 'piano', when: c => !c.drum && !!slicesNow() && !!(c.tr.patch || {}).ops, needs: () => ['sample.chop', { how: '8 PARTS' }],
    tip: () => 'Play the slices on ' + target() + ', one a key from C4 up', gen: () => ({}),
    run: c => {
      const g = selGroup(), si = shownZone(), sl = slicesNow(), k = U.op, base = ['tracks', c.t, 'patch', 'ops', k], op = (c.tr.patch.ops || [])[k];
      if (!g || !sl || !op) return [];
      Host.say(sl.length + ' slices on ' + target() + ', from C4 up');
      return [O.set(base, Object.assign(A.clone(op), { type: 'SAMPLE', sample: zoneValue(g, si), slices: sl.slice(0, 33), slice: -2, keytrack: 0, rrMode: 0, root: 60, start: 0, rev: 0 }))];
    } },
  { id: 'sample.toKit', args: {}, label: 'TO PADS', short: 'TO PADS', icon: 'mDRUMS', when: () => !!slicesNow(), needs: () => ['sample.chop', { how: '8 PARTS' }], tip: "Make the slices this track's kit, a slice a pad", gen: () => ({}),
    run: c => { if (!M.slicesToKit) return Host.say('Not available here'); const si = shownZone(); return Promise.resolve(M.slicesToKit(c.t, si)).then(ok => { if (ok) Host.say('The slices are now the kit of ' + A.tr().name); return null; }); } },
  { id: 'tape.grab', args: { back: 'num', len: 'num' }, label: 'KEEP A PIECE OF THE TAPE', icon: 'rec', tip: 'The last 30 seconds of the mix. Drag across to keep a piece as a sample', when: (c, a) => a.len > 0.05 && a.back > 0, gen: (c, r) => ({ back: 2 + rnd(r, 20), len: 1 + rnd(r, 2) }),
    run: (c, a) => Promise.resolve(M.grabTape ? M.grabTape(a.back, a.len) : -1).then(i => { if (i >= 0 && M.samples[i]) { U.sample.cat = 'USER'; U.sample.sel = M.samples[i].name; Host.say('Kept ' + a.len.toFixed(1) + ' s as ' + M.samples[i].name); } return null; }) },
]);
// ---- the vintage sample path (section 62): how the operator reads between frames (INTERP), the codec its sample was
// stored in (CODEC: coded and decoded at load), a crossfade over the loop (XFADE), an era's settings at once (ERA), and
// the loop finder. The operator's own settings (op.interp, op.codec, op.xfade), so the song carries them
/** @type {{ id: string, tip: string }[]} */
const INTERPS = [{ id: 'NONE', tip: 'The nearest frame, held: hard aliasing' }, { id: 'LINEAR', tip: 'A straight line between frames' },
  { id: 'CUBIC', tip: 'A smooth curve through four frames' }, { id: 'GAUSS', tip: 'A soft bell over four frames: the top rolled off' },
  { id: 'SINC', tip: 'The cleanest: all of the treble, no false tones. Costs more' }];
/** @type {{ id: string, tip: string }[]} */
const CODECS = [{ id: 'NONE', tip: 'As recorded' }, { id: 'BLOCK 4', tip: 'Four-bit codes in 9-byte blocks, a shift and a predictor each' },
  { id: 'ADPCM 4', tip: 'Four-bit codes on an adaptive step' }, { id: 'MU-LAW 8', tip: 'A byte a frame, fine steps near silence' }, { id: 'LINEAR 8', tip: 'A byte a frame, even steps' }];
// an era: the operator's INTERP and CODEC with the voice's BITS, RATE (0 FULL, 1 32K, 2 22K, 3 11K) and LAW
/** @type {{ id: string, tip: string, interp: number, codec: number, bits: number, rate: number, law: number }[]} */
const ERAS = [{ id: 'CLEAN', tip: 'Cubic, as recorded, 16 bits at full rate', interp: 2, codec: 0, bits: 16, rate: 0, law: 0 },
  { id: '8-BIT COMPUTER', tip: 'A late-80s home computer: 8 bits at 22K, no smoothing', interp: 0, codec: 4, bits: 8, rate: 2, law: 0 },
  { id: '16-BIT CONSOLE', tip: 'An early-90s console: block-coded at 32K, the soft bell', interp: 3, codec: 1, bits: 16, rate: 1, law: 0 },
  { id: '12-BIT SAMPLER', tip: 'An early drum sampler: 12 bits at 22K, no smoothing', interp: 0, codec: 0, bits: 12, rate: 2, law: 0 }];
// the operator the page works on (the selected one, or the pad's) when it is a SAMPLE, with its path and patch
const sampleOp = () => {
  const t = U.track, tr = A.tr(), drum = tr.mode === 3, pad = Math.min(U.pad, (tr.kit || []).length - 1);
  const base = drum ? ['tracks', t, 'kit', pad] : ['tracks', t, 'patch'], k = drum ? 0 : U.op, pt = O.get(M.song, base), op = pt && pt.ops && pt.ops[k];
  return op && op.type === 'SAMPLE' ? { base, k, op, patch: pt } : null;
};
A.sampleOp = sampleOp;
const interpOf = (/** @type {Operator | null | undefined} */ op) => op && op.interp != null ? clamp(op.interp | 0, 0, 4) : 2;
const eraOf = (/** @type {{ op: Operator, patch: Patch } | null} */ x) => x ? ERAS.findIndex(e => e.interp === interpOf(x.op) && e.codec === ((x.op.codec || 0) | 0) && e.bits === (x.patch.bits == null ? 16 : x.patch.bits) && e.rate === ((x.patch.rate || 0) | 0) && e.law === ((x.patch.law || 0) | 0)) : -1;
const eraOps = (/** @type {(string | number)[]} */ base, /** @type {number} */ k, /** @type {typeof ERAS[number]} */ e) => [O.set(base.concat('ops', k, 'interp'), e.interp), O.set(base.concat('ops', k, 'codec'), e.codec), O.set(base.concat('bits'), e.bits), O.set(base.concat('rate'), e.rate), O.set(base.concat('law'), e.law)];
// (62.5) a sample's loop as the song plays it: a library sample's moved by the song (song.sampleLoops), else its own
A.sampleLoopOf = s => { const m = s && !s.user && s.name && M.song && M.song.sampleLoops ? M.song.sampleLoops[s.name] : null;
  if (m && m.length >= 2) return { loop: m[0] | 0, loopEnd: m[1] | 0 };
  return { loop: s && s.loop != null && s.loop >= 0 ? s.loop : -1, loopEnd: s && s.loopEnd != null && s.loopEnd > 0 ? s.loopEnd : -1 }; };
const opSet = (/** @type {string} */ key, /** @type {number} */ v) => { const x = sampleOp(); return x ? [O.set(x.base.concat('ops', x.k, key), v)] : []; };
// the loop finder: upward zero crossings near the loop's start and near its end, each pair scored by how alike the frames
// around them are (so the turn round lands where the wave would have gone); the best first
/** @param {ArrayLike<number>} d @param {number} [start] @param {number} [end] @param {number} [n] @returns {{ start: number, end: number, score: number }[]} */
A.loopFind = (d, start, end, n = 4) => {
  const len = d.length; if (len < 256) return [];
  const s0 = start != null && start >= 0 && start < len ? start : Math.floor(len * 0.3), e0 = end != null && end > s0 + 64 && end <= len ? end : len - 1;
  const win = Math.max(256, Math.floor(len / 64)), W = 32;
  const ups = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ at) => { const out = []; for (let i = Math.max(W + 1, a); i < Math.min(len - W, b); ++i) if (d[i - 1] < 0 && d[i] >= 0) out.push(i);
    return out.sort((x, y) => Math.abs(x - at) - Math.abs(y - at)).slice(0, 40); };
  const S = ups(s0 - win, s0 + win, s0), E = ups(e0 - win, e0 + 1, e0), out = [];
  for (const a of S) for (const b of E) {
    if (b - a < 64) continue;
    let e = 0, p = 0;
    for (let k = -W; k < W; ++k) { const x = d[a + k] - d[b + k]; e += x * x; p += d[a + k] * d[a + k] + d[b + k] * d[b + k]; }
    out.push({ start: a, end: b, score: e / Math.max(1e-9, p) });
  }
  return out.sort((x, y) => x.score - y.score).slice(0, n);
};
// a frame snapped to the nearest upward zero crossing
/** @param {ArrayLike<number>} d @param {number} i */
A.snapZero = (d, i) => { for (let r = 0; r < d.length; ++r) for (const j of [i - r, i + r]) if (j > 0 && j < d.length && d[j - 1] < 0 && d[j] >= 0) return j; return i; };
// a loop suggestion put on the shown zone: the user's own samples move in the RAM; a library sample's moves for this song
// (song.sampleLoops, 62.5: the ROM keeps its own)
const loopTo = (/** @type {number} */ k) => {
  const si = shownZone(), s = M.samples[si], l = U.sample.loops || [], q = l[k];
  if (!s || !q) return null;
  U.sample.loopAt = k;
  const secs = (/** @type {number} */ f) => (f / (s.rate || 32000)).toFixed(3), said = 'Loop ' + (k + 1) + ' of ' + l.length + ': ' + secs(q.start) + ' to ' + secs(q.end) + ' S';
  if (!s.user) { Host.say(said + ' in this song'); return [M.song.sampleLoops ? O.set(['sampleLoops', s.name], [q.start, q.end]) : O.set(['sampleLoops'], { [s.name]: [q.start, q.end] })]; }
  if (!M.sampleZone) { Host.say(said); return null; }
  return Promise.resolve(M.sampleZone(si, { loop: [q.start, q.end] })).then(ok => { Host.say(ok ? 'Loop ' + (k + 1) + ' of ' + l.length + ': ' + secs(q.start) + ' to ' + secs(q.end) + ' S' : 'The loop did not take'); return null; });
};
C.defs('sample', [
  { id: 'sample.interp', args: { value: 'int' }, label: 'INTERPOLATION', short: 'INTERP', noIcon: 'a choice', when: () => !!sampleOp(), whyNot: () => 'A SAMPLE operator',
    tip: (c, a) => (INTERPS[a.value != null ? clamp(a.value | 0, 0, 4) : interpOf((sampleOp() || {}).op)] || INTERPS[2]).tip, get: () => interpOf((sampleOp() || {}).op),
    opts: () => INTERPS.map(x => ({ label: x.id, tip: x.tip })), needs: () => ['op.kind', { k: U.op | 0, type: 'SAMPLE' }],
    gen: (c, r) => ({ value: rnd(r, INTERPS.length) }), run: (c, a) => opSet('interp', clamp(a.value | 0, 0, 4)) },
  { id: 'sample.codec', args: { value: 'int' }, label: 'CODEC', short: 'CODEC', noIcon: 'a choice', when: () => !!sampleOp(), whyNot: () => 'A SAMPLE operator',
    tip: (c, a) => (CODECS[a.value != null ? clamp(a.value | 0, 0, 4) : ((sampleOp() || { op: {} }).op.codec || 0) | 0] || CODECS[0]).tip, get: () => clamp(((sampleOp() || { op: {} }).op.codec || 0) | 0, 0, 4),
    opts: () => CODECS.map(x => ({ label: x.id, tip: x.tip })), needs: () => ['op.kind', { k: U.op | 0, type: 'SAMPLE' }],
    gen: (c, r) => ({ value: rnd(r, CODECS.length) }), run: (c, a) => opSet('codec', clamp(a.value | 0, 0, 4)) },
  { id: 'sample.era', args: { value: 'int' }, label: 'ERA', short: 'ERA', noIcon: 'a choice', when: () => !!sampleOp(), whyNot: () => 'A SAMPLE operator',
    tip: (c, a) => a.value != null ? (ERAS[clamp(a.value | 0, 0, ERAS.length - 1)] || ERAS[0]).tip : 'An era\'s interpolation, codec, bits and rate at once', get: () => Math.max(0, eraOf(sampleOp())),
    opts: () => ERAS.map(x => ({ label: x.id, tip: x.tip })), needs: () => ['op.kind', { k: U.op | 0, type: 'SAMPLE' }],
    gen: (c, r) => ({ value: rnd(r, ERAS.length) }),
    run: (c, a) => { const x = sampleOp(), e = ERAS[clamp(a.value | 0, 0, ERAS.length - 1)]; if (!x) return [];
      Host.say(e.id + ' on ' + target());
      return eraOps(x.base, x.k, e); } },
  { id: 'sample.importEra', args: { value: 'int' }, label: 'IMPORT ERA', short: 'IMPORT ERA', noIcon: 'a choice', get: () => clamp((M.song.importEra || 0) | 0, 0, ERAS.length),
    tip: (c, a) => { const v = a.value != null ? clamp(a.value | 0, 0, ERAS.length) : clamp((M.song.importEra || 0) | 0, 0, ERAS.length); return v ? 'Imports go on as ' + ERAS[v - 1].id : 'Imports go on as they are'; },
    opts: () => [{ label: 'NONE', tip: 'Imports go on as they are' }].concat(ERAS.map(x => ({ label: x.id, tip: 'Imports go on as ' + x.id }))),
    gen: (c, r) => ({ value: rnd(r, ERAS.length + 1) }), run: (c, a) => { const v = clamp(a.value | 0, 0, ERAS.length); Host.say(v ? 'Imports: ' + ERAS[v - 1].id : 'Imports: as they are'); return [O.set(['importEra'], v)]; } },
  { id: 'sample.loopFind', args: {}, label: 'FIND LOOP', short: 'FIND LOOP', icon: 'loop', when: () => { const s = M.samples[shownZone()]; return !!(s && s.data && s.data.length >= 256); },
    whyNot: () => 'A sample on the waveform', tip: 'Loop points at zero crossings where the wave matches', gen: () => ({}),
    run: () => { const si = shownZone(), s = M.samples[si]; if (!s || !s.data) return null;
      const lp = A.sampleLoopOf(s); U.sample.loops = A.loopFind(s.data, lp.loop >= 0 ? lp.loop : undefined, lp.loopEnd > 0 ? lp.loopEnd : undefined); U.sample.loopsOf = si;
      if (!U.sample.loops.length) { Host.say('No loop points found here'); return null; }
      return loopTo(0); } },
  { id: 'sample.loopNext', args: {}, label: 'NEXT LOOP', short: 'NEXT', icon: 'right', when: () => (U.sample.loops || []).length > 1 && U.sample.loopsOf === shownZone(), needs: () => ['sample.loopFind', {}],
    whyNot: () => 'FIND LOOP first', tip: 'The next loop points the finder suggests', gen: () => ({}), run: () => loopTo(((U.sample.loopAt | 0) + 1) % (U.sample.loops || []).length) },
]);
A.VINTAGE = { INTERPS, CODECS, ERAS };

// what the page's drawing reads
A.sampleParts = { peakOf, listNow, zoneFor, audition, CHOP_BY };
})();
