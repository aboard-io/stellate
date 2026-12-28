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
let tried = 0;
L.preview = (i, note) => {
  L.logCall(['preview', i, note]);
  const mine = ++tried, s = M.samples[i];
  if (s && !s.data && M.sampleData) { // (its frames are read from the file first; another tried meanwhile is the one that sounds)
    M.sampleData(s).then(d => { if (d && mine === tried) sound(s, d, note); }, () => {});
    try { if (voice) voice.stop(); } catch (e) { /* over */ } voice = null;
    return true;
  }
  return !!s && !!s.data && sound(s, s.data, note);
};
/** @param {Sample} s @param {Float32Array} data @param {number} note */
const sound = (s, data, note) => {
  try { if (voice) { voice.stop(); voice = null; } } catch (e) { voice = null; }
  if (typeof AudioContext === 'undefined' && typeof webkitAudioContext === 'undefined') return false;
  try {
    // (the native machine's context has no buffers: it throws below, and nothing plays)
    const ctx = /** @type {AudioContext} */ ((window.S88Web && window.S88Web.context && window.S88Web.context()) || L.previewCtx || (L.previewCtx = new (window.AudioContext || window.webkitAudioContext)()));
    if (ctx.state !== 'running' && ctx.resume) ctx.resume();
    const n = Math.min(data.length, (s.rate || 32000) * 4), buf = ctx.createBuffer(1, n, s.rate || 32000);
    buf.getChannelData(0).set(data.subarray(0, n));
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
const audition = (/** @type {SampleGroup} */ g) => { const note = U.sample.last || 60, z = zoneFor(g, note); L.preview(z, note); };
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
  Host.say(S88L10n.t('ui-sample-group-is-on-value-notice', { group: String(g.group), value: String(placeName(a)) }));
  return ops;
}
const pickGroup = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const l = listNow(); return l.length ? { group: l[rnd(r, l.length)].group } : null; };
// CHOP (section 31): the zone the waveform shows is the one chopped; by its transients, by the song's grid (a slice every
// so many sixteenths at the tempo) or into equal parts. Its slices go TO KEYS (the operator plays the slice under each key,
// from its ROOT up, at their own pitch) or TO PADS (a kit, a slice a pad)
/** @type {ChopBy[]} */
const CHOP_BY = [{ id: 'TRANSIENTS', tip: S88L10n.t('ui-sample-chop-where-each-hit-starts-tip') }, { id: 'GRID 1/4', n: 4, tip: S88L10n.t('ui-sample-a-slice-every-beat-at-the-tip') },
  { id: 'GRID 1/8', n: 2, tip: S88L10n.t('ui-sample-a-slice-every-eighth-at-the-tip') }, { id: 'GRID 1/16', n: 1, tip: S88L10n.t('ui-sample-a-slice-every-sixteenth-at-the-tip') },
  { id: '4 PARTS', parts: 4, tip: S88L10n.t('ui-sample-four-equal-slices-tip') }, { id: '8 PARTS', parts: 8, tip: S88L10n.t('ui-sample-eight-equal-slices-tip') }, { id: '16 PARTS', parts: 16, tip: S88L10n.t('ui-sample-sixteen-equal-slices-tip') },
  { id: '32 PARTS', parts: 32, tip: S88L10n.t('ui-sample-thirty-two-equal-slices-tip') }];
A.CHOP_BY = CHOP_BY;
const chopOf = (/** @type {string | number} */ how) => how === 'AUTO' ? CHOP_BY[0] : typeof how === 'number' ? CHOP_BY.find(x => x.parts === how) : CHOP_BY.find(x => x.id === how);
const selGroup = () => groupNamed(U.sample.sel);
// the zone the waveform shows (and CHOP chops): the one that plays the note last played
const shownZone = () => { const g = selGroup(); return g ? zoneFor(g, U.sample.last || 60) : -1; };
const slicesNow = () => { const s = M.samples[shownZone()]; return s && Array.isArray(s.slices) && s.slices.length > 1 ? s.slices : null; };
// what an operator stores for the chopped zone: an instrument's one recording by its name, a zone of several by its number
const zoneValue = (/** @type {SampleGroup} */ g, /** @type {number} */ si) => g.idx.length > 1 ? si : D.sampleValue(g);
C.defs('sample', [
  { id: 'sample.resample', args: {}, copyKeys: 'lLt', icon: 'rec', gen: () => ({}), run: () => { if (M.startResample) { M.startResample(-1, 2); Host.say(S88L10n.t('ui-sample-resampling-two-bars-from-the-next-notice')); } else Host.say(S88L10n.t('ui-sample-resampling-is-not-available-here-notice')); } },
  { id: 'sample.audition', args: { group: 'str' }, copyKeys: 'l', icon: 'speaker', when: (c, a) => !!groupNamed(a.group), tip: (c, a) => { const g = groupNamed(a.group); return g ? S88L10n.t('command-sample-audition-tip', { group: String(g.group) }) : ''; },
    gen: pickGroup, run: (c, a) => { U.sample.sel = a.group; audition(/** @type {SampleGroup} */ (groupNamed(a.group))); } },
  { id: 'sample.use', args: { group: 'str?', t: 'int?', pad: 'int?', op: 'int?' }, copyKeys: 'lL', icon: 'link', when: (c, a) => !!groupNamed(a.group || U.sample.sel) && !!place(a).tr && place(a).tr.mode !== 4, tip: (c, a) => S88L10n.t('command-sample-use-tip', { value: String((a.group || U.sample.sel || 'it')), value2: String(placeName(a)) }), gen: pickGroup, run: (c, a) => use(groupNamed(a.group || U.sample.sel), a) },
  { id: 'sample.play', args: {}, copyKeys: 'ls', icon: 'play', when: () => !!groupNamed(U.sample.sel), tip: () => S88L10n.t('command-sample-play-tip', { value: String(target()) }), gen: () => ({}),
    run: c => { const g = /** @type {SampleGroup} */ (groupNamed(U.sample.sel)), s = M.samples[g.best] || {}, n = A.drum() ? 36 + U.pad : (s.root || 60); const ops = use(g); setTimeout(() => { M.liveNoteOn(c.t, n, 110); setTimeout(() => M.liveNoteOff(c.t, n), 600); }, 0); return ops; } },
  { id: 'sample.chopBy', args: { value: 'int' }, copyKeys: 'l', noIcon: 'a choice', tip: (c, a) => (CHOP_BY[a.value != null ? a.value : U.sample.chopBy | 0] || CHOP_BY[0]).tip, get: () => clamp(U.sample.chopBy | 0, 0, CHOP_BY.length - 1),
    gen: (c, r) => ({ value: rnd(r, CHOP_BY.length) }), run: (c, a) => { U.sample.chopBy = clamp(a.value | 0, 0, CHOP_BY.length - 1); } },
  { id: 'sample.chop', args: { how: 'str?' }, copyKeys: 'lL', icon: 'fx:CHOPPER', when: (c, a) => !!selGroup() && !!chopOf(a.how != null ? a.how : CHOP_BY[U.sample.chopBy | 0].id),
    tip: (c, a) => (chopOf(a.how != null ? a.how : CHOP_BY[U.sample.chopBy | 0].id) || CHOP_BY[0]).tip, gen: (c, r) => ({ how: CHOP_BY[rnd(r, CHOP_BY.length)].id }),
    run: (c, a) => {
      const by = /** @type {ChopBy} */ (chopOf(a.how != null ? a.how : CHOP_BY[U.sample.chopBy | 0].id)), si = shownZone();
      const p = by.n ? M.chop(si, 'GRID', c.s.bpm || 120, by.n) : M.chop(si, by.parts || 'TRANSIENTS');
      return Promise.resolve(p).then(sl => { const n = sl ? sl.length : 0; Host.say(n > 1 ? S88L10n.t('ui-sample-n-slices-to-keys-or-to-notice', { n: String(n) }) : S88L10n.t('ui-sample-no-slices-found-here-notice')); return null; });
    } },
  { id: 'sample.toKeys', args: {}, copyKeys: 'lL', icon: 'piano', when: c => !c.drum && !!slicesNow() && !!(c.tr.patch || {}).ops, needs: () => ['sample.chop', { how: '8 PARTS' }],
    tip: () => S88L10n.t('command-sample-to-keys-tip', { value: String(target()) }), gen: () => ({}),
    run: c => {
      const g = selGroup(), si = shownZone(), sl = slicesNow(), k = U.op, base = ['tracks', c.t, 'patch', 'ops', k], op = (c.tr.patch.ops || [])[k];
      if (!g || !sl || !op) return [];
      Host.say(S88L10n.t('ui-sample-length-slices-on-value-from-c4-notice', { length: String(sl.length), value: String(target()) }));
      return [O.set(base, Object.assign(A.clone(op), { type: 'SAMPLE', sample: zoneValue(g, si), slices: sl.slice(0, 33), slice: -2, keytrack: 0, rrMode: 0, root: 60, start: 0, rev: 0 }))];
    } },
  { id: 'sample.toKit', args: {}, copyKeys: 'lLt', icon: 'mDRUMS', when: () => !!slicesNow(), needs: () => ['sample.chop', { how: '8 PARTS' }], gen: () => ({}),
    run: c => { if (!M.slicesToKit) return Host.say(S88L10n.t('ui-sample-not-available-here-notice')); const si = shownZone(); return Promise.resolve(M.slicesToKit(c.t, si)).then(ok => { if (ok) Host.say(S88L10n.t('ui-sample-the-slices-are-now-the-kit-notice', { name: String(A.tr().name) })); return null; }); } },
  { id: 'tape.grab', args: { back: 'num', len: 'num' }, copyKeys: 'lt', icon: 'rec', when: (c, a) => a.len > 0.05 && a.back > 0, gen: (c, r) => ({ back: 2 + rnd(r, 20), len: 1 + rnd(r, 2) }),
    run: (c, a) => Promise.resolve(M.grabTape ? M.grabTape(a.back, a.len) : -1).then(i => { if (i >= 0 && M.samples[i]) { U.sample.cat = 'USER'; U.sample.sel = M.samples[i].name; Host.say(S88L10n.t('ui-sample-kept-value-s-as-name-notice', { value: String(a.len.toFixed(1)), name: String(M.samples[i].name) })); } return null; }) },
]);
// ---- the vintage sample path (section 62): how the operator reads between frames (INTERP), the codec its sample was
// stored in (CODEC: coded and decoded at load), a crossfade over the loop (XFADE), an era's settings at once (ERA), and
// the loop finder. The operator's own settings (op.interp, op.codec, op.xfade), so the song carries them
/** @type {{ id: string, tip: string }[]} */
const INTERPS = [{ id: 'NONE', tip: S88L10n.t('ui-sample-the-nearest-frame-held-hard-aliasing-tip') }, { id: 'LINEAR', tip: S88L10n.t('ui-sample-a-straight-line-between-frames-tip') },
  { id: 'CUBIC', tip: S88L10n.t('ui-sample-a-smooth-curve-through-four-frames-tip') }, { id: 'GAUSS', tip: S88L10n.t('ui-sample-a-soft-bell-over-four-frames-tip') },
  { id: 'SINC', tip: S88L10n.t('ui-sample-the-cleanest-all-of-the-treble-tip') }];
/** @type {{ id: string, tip: string }[]} */
const CODECS = [{ id: 'NONE', tip: S88L10n.t('ui-sample-as-recorded-tip') }, { id: 'BLOCK 4', tip: S88L10n.t('ui-sample-four-bit-codes-in-9-byte-tip') },
  { id: 'ADPCM 4', tip: S88L10n.t('ui-sample-four-bit-codes-on-an-adaptive-tip') }, { id: 'MU-LAW 8', tip: S88L10n.t('ui-sample-a-byte-a-frame-fine-steps-tip') }, { id: 'LINEAR 8', tip: S88L10n.t('ui-sample-a-byte-a-frame-even-steps-tip') }];
// an era: the operator's INTERP and CODEC with the voice's BITS, RATE (0 FULL, 1 32K, 2 22K, 3 11K) and LAW
/** @type {{ id: string, tip: string, interp: number, codec: number, bits: number, rate: number, law: number }[]} */
const ERAS = [{ id: 'CLEAN', tip: S88L10n.t('ui-sample-cubic-as-recorded-16-bits-at-tip'), interp: 2, codec: 0, bits: 16, rate: 0, law: 0 },
  { id: '8-BIT COMPUTER', tip: S88L10n.t('ui-sample-a-late-80s-home-computer-8-tip'), interp: 0, codec: 4, bits: 8, rate: 2, law: 0 },
  { id: '16-BIT CONSOLE', tip: S88L10n.t('ui-sample-an-early-90s-console-block-coded-tip'), interp: 3, codec: 1, bits: 16, rate: 1, law: 0 },
  { id: '12-BIT SAMPLER', tip: S88L10n.t('ui-sample-an-early-drum-sampler-12-bits-tip'), interp: 0, codec: 0, bits: 12, rate: 2, law: 0 }];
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
// a loop suggestion put on the shown zone: the user's own samples move in the RAM; a library sample's moves for this song
// (song.sampleLoops, 62.5: the ROM keeps its own)
const loopTo = (/** @type {number} */ k) => {
  const si = shownZone(), s = M.samples[si], l = U.sample.loops || [], q = l[k];
  if (!s || !q) return null;
  U.sample.loopAt = k;
  const secs = (/** @type {number} */ f) => (f / (s.rate || 32000)).toFixed(3), said = 'Loop ' + (k + 1) + ' of ' + l.length + ': ' + secs(q.start) + ' to ' + secs(q.end) + ' S';
  if (!s.user) { Host.say(S88L10n.t('ui-sample-said-in-this-song-notice', { said: String(said) })); return [M.song.sampleLoops ? O.set(['sampleLoops', s.name], [q.start, q.end]) : O.set(['sampleLoops'], { [s.name]: [q.start, q.end] })]; }
  if (!M.sampleZone) { Host.say(said); return null; }
  return Promise.resolve(M.sampleZone(si, { loop: [q.start, q.end] })).then(ok => { Host.say(ok ? S88L10n.t('ui-sample-loop-value-of-length-value2-to-notice', { value: String((k + 1)), length: String(l.length), value2: String(secs(q.start)), value22: String(secs(q.end)) }) : S88L10n.t('ui-sample-the-loop-did-not-take-notice')); return null; });
};
C.defs('sample', [
  { id: 'sample.interp', args: { value: 'int' }, copyKeys: 'ls', noIcon: 'a choice', when: () => !!sampleOp(), whyNot: () => S88L10n.t('command-sample-interp-why-1'),
    tip: (c, a) => (INTERPS[a.value != null ? clamp(a.value | 0, 0, 4) : interpOf((sampleOp() || {}).op)] || INTERPS[2]).tip, get: () => interpOf((sampleOp() || {}).op),
    opts: () => INTERPS.map(x => ({ label: x.id, tip: x.tip })), needs: () => ['op.kind', { k: U.op | 0, type: 'SAMPLE' }],
    gen: (c, r) => ({ value: rnd(r, INTERPS.length) }), run: (c, a) => opSet('interp', clamp(a.value | 0, 0, 4)) },
  { id: 'sample.codec', args: { value: 'int' }, copyKeys: 'lL', noIcon: 'a choice', when: () => !!sampleOp(), whyNot: () => S88L10n.t('command-sample-codec-why-1'),
    tip: (c, a) => (CODECS[a.value != null ? clamp(a.value | 0, 0, 4) : ((sampleOp() || { op: {} }).op.codec || 0) | 0] || CODECS[0]).tip, get: () => clamp(((sampleOp() || { op: {} }).op.codec || 0) | 0, 0, 4),
    opts: () => CODECS.map(x => ({ label: x.id, tip: x.tip })), needs: () => ['op.kind', { k: U.op | 0, type: 'SAMPLE' }],
    gen: (c, r) => ({ value: rnd(r, CODECS.length) }), run: (c, a) => opSet('codec', clamp(a.value | 0, 0, 4)) },
  { id: 'sample.era', args: { value: 'int' }, copyKeys: 'lL', noIcon: 'a choice', when: () => !!sampleOp(), whyNot: () => S88L10n.t('command-sample-era-why-1'),
    tip: (c, a) => a.value != null ? (ERAS[clamp(a.value | 0, 0, ERAS.length - 1)] || ERAS[0]).tip : S88L10n.t('command-sample-era-tip'), get: () => Math.max(0, eraOf(sampleOp())),
    opts: () => ERAS.map(x => ({ label: x.id, tip: x.tip })), needs: () => ['op.kind', { k: U.op | 0, type: 'SAMPLE' }],
    gen: (c, r) => ({ value: rnd(r, ERAS.length) }),
    run: (c, a) => { const x = sampleOp(), e = ERAS[clamp(a.value | 0, 0, ERAS.length - 1)]; if (!x) return [];
      Host.say(S88L10n.t('ui-sample-id-on-value-notice', { id: String(e.id), value: String(target()) }));
      return eraOps(x.base, x.k, e); } },
  { id: 'sample.importEra', args: { value: 'int' }, copyKeys: 'lL', noIcon: 'a choice', get: () => clamp((M.song.importEra || 0) | 0, 0, ERAS.length),
    tip: (c, a) => { const v = a.value != null ? clamp(a.value | 0, 0, ERAS.length) : clamp((M.song.importEra || 0) | 0, 0, ERAS.length); return v ? S88L10n.t('command-sample-import-era-tip', { id: String(ERAS[v - 1].id) }) : S88L10n.t('command-sample-import-era-tip-2'); },
    opts: () => [{ label: S88L10n.t('ui-sample-none-label'), tip: S88L10n.t('ui-sample-imports-go-on-as-they-are-tip') }].concat(ERAS.map(x => ({ label: x.id, tip: S88L10n.t('ui-sample-imports-go-on-as-id-tip', { id: String(x.id) }) }))),
    gen: (c, r) => ({ value: rnd(r, ERAS.length + 1) }), run: (c, a) => { const v = clamp(a.value | 0, 0, ERAS.length); Host.say(v ? S88L10n.t('ui-sample-imports-id-notice', { id: String(ERAS[v - 1].id) }) : S88L10n.t('ui-sample-imports-as-they-are-notice')); return [O.set(['importEra'], v)]; } },
  { id: 'sample.loopFind', args: {}, copyKeys: 'lLt', icon: 'loop', when: () => { const s = M.samples[shownZone()]; return !!s && (s.len ?? s.data?.length ?? 0) >= 256; },
    whyNot: () => S88L10n.t('command-sample-loop-find-why-1'), gen: () => ({}),
    run: async () => { const si = shownZone(), s = M.samples[si], data = s && (s.data || await M.sampleData(s)); if (!data) return null;
      const lp = A.sampleLoopOf(s); U.sample.loops = A.loopFind(data, lp.loop >= 0 ? lp.loop : undefined, lp.loopEnd > 0 ? lp.loopEnd : undefined); U.sample.loopsOf = si;
      if (!U.sample.loops.length) { Host.say(S88L10n.t('ui-sample-no-loop-points-found-here-notice')); return null; }
      return loopTo(0); } },
  { id: 'sample.loopNext', args: {}, copyKeys: 'lst', icon: 'right', when: () => (U.sample.loops || []).length > 1 && U.sample.loopsOf === shownZone(), needs: () => ['sample.loopFind', {}],
    whyNot: () => S88L10n.t('command-sample-loop-next-why-1'), gen: () => ({}), run: () => loopTo(((U.sample.loopAt | 0) + 1) % (U.sample.loops || []).length) },
]);
A.VINTAGE = { INTERPS, CODECS, ERAS };

})();
