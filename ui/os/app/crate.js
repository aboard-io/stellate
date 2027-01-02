// STELLATE 88 core: WHAT GOES IN THE CRATE (docs/RACK-MACHINES.md; os/core/crate.js has the sums). MILK CRATE's pads are recordings:
// crate.take puts one on a pad through the machine's converter, one of the library's, one of your own, or the last of what the song
// played; crate.empty takes it off; crate.spread plays it from the other eight pads, each a step of the song's scale. It holds ten
// seconds, and what does not fit is refused: at 45 a recording goes in faster and is tuned down again, and takes three quarters of them.
(function () {
'use strict';
const { S88: M, S88Ops: O, S88C: C, S88Host: Host, S88D: D } = window, K = () => window.S88Crate;
const msg = window.S88L10n.t;
/** @returns {S88DrumMachinesApi} */
const machines = () => window.S88DrumMachines;
/** @param {CommandCtx} c */
const isCrate = c => machines().of(c.tr)?.id === 'crate';
/** the pads of the track in front @param {CommandCtx} c @returns {CratePad[]} */
const kitOf = c => c.tr.kit || [];
/** @param {CommandCtx} c @param {CommandArgs} a */
const padded = (c, a) => isCrate(c) && Number.isInteger(a.pad) && a.pad >= 0 && a.pad < K().PADS;
/** @param {CommandCtx} c @param {CommandArgs} a */
const full = (c, a) => padded(c, a) && !!K().sampleOf(kitOf(c)[a.pad]?.ops?.[0], M.samples);
/** @param {CommandCtx} c @param {CommandArgs} a */
const no = (c, a) => !isCrate(c) ? msg('crate-none') : !padded(c, a) ? msg('crate-pad') : '';
/** @param {string} name */
const group = name => D.sampleGroups().find(g => g.group === name);
/** @param {number} v */
const one = v => (Math.round(v * 10) / 10).toFixed(1);
/** @param {CommandCtx} c @param {number} k @param {CratePad} p */
const put = (c, k, p) => O.replaceSound(['tracks', c.t, 'kit', k], M.patch(O.clone(p)));
/** the seconds left in KIT with pad K to be written over: what only that pad plays goes with it @param {CratePad[]} kit @param {number} k */
const left = (kit, k) => K().HOLDS - K().used(kit.filter((_, i) => i !== k), M.samples);
/** a recording put on a pad, or why not @param {CommandCtx} c @param {number} pad @param {Sample} s @param {string | number} what @param {string} name */
const place = (c, pad, s, what, name) => {
  const room = left(kitOf(c), pad), long = K().secs(s), here = K().held(kitOf(c).filter((_, i) => i !== pad), M.samples).some(x => x[0] === s);
  if (!here && long > room + .005) { Host.say(msg('crate-full', { long: one(long), left: one(Math.max(0, room)) })); return null; }
  return [put(c, pad, K().pad(kitOf(c)[pad], what, name))];
};
/** the last BARS of what the song played, as a recording @param {CommandCtx} c @param {number} bars */
const tape = async (c, bars) => { const secs = Math.min(30, bars * 240 / (c.s.bpm || 120)), i = M.grabTape ? await M.grabTape(secs, secs) : -1; return i >= 0 ? M.samples[i] || null : null; };
C.defs('drumSteps', [
  { id: 'crate.take', later: true, args: { pad: 'int', from: 'str?', bars: 'int?', slow: 'bool?' }, writes: ['tracks.*.kit'], icon: 'rec', label: () => msg('crate-take'), tip: () => msg('crate-take-tip'),
    when: (c, a) => padded(c, a) && (a.from ? !!group(a.from) : a.bars >= 1 && a.bars <= 8), whyNot: (c, a) => no(c, a) || msg(a.from ? 'crate-no-recording' : 'crate-from'),
    gen: (c, r) => { const l = D.sampleGroups().filter(g => g.cat === 'CRATE'); return isCrate(c) && l.length ? { pad: Math.floor(r() * 16), from: l[Math.floor(r() * l.length)]?.group } : null; },
    run: (c, a) => {
      const g = a.from ? group(a.from) : undefined, s = g && M.samples[g.best];
      if (g && s && s.cat === 'CRATE' && !a.slow) return place(c, a.pad, s, D.sampleValue(g), s.name.replace(/^\S+ /, '')); // (it has been through the converter)
      return (async () => {
        const src = s || await tape(c, a.bars); if (!src) { Host.say(msg('crate-silent')); return null; }
        /** @type {Float32Array | null | undefined} */
        const data = src.data || (typeof M.sampleData === 'function' && !src.user ? await M.sampleData(src) : null) || (await M.getSample(M.samples.indexOf(src)))?.data;
        const pcm = data && K().convert(data, src.rate, { slow: !!a.slow, secs: K().MOST * (a.slow ? K().FAST : 1) });
        if (!pcm || !pcm.length) { Host.say(msg('crate-silent')); return null; }
        const rate = Math.round(K().CLOCK / (a.slow ? K().FAST : 1)), name = String(s ? s.group : msg('crate-tape')).slice(0, 20) + (a.slow ? ' 45' : ''), room = left(kitOf(c), a.pad), long = pcm.length / K().CLOCK;
        if (long > room + .005) { Host.say(msg(a.slow ? 'crate-full' : 'crate-full-45', { long: one(long), left: one(Math.max(0, room)) })); return null; }
        const wav = window.S88PNG.wav(pcm, rate), i = await M.importSample(new Uint8Array(wav).buffer, name), got = M.samples[i];
        return i >= 0 && got ? place(c, a.pad, got, i, name.slice(0, 16)) : null;
      })();
    } },
  { id: 'crate.empty', args: { pad: 'int' }, writes: ['tracks.*.kit'], icon: 'trash', label: () => msg('crate-empty'), tip: () => msg('crate-empty-tip'), when: full, whyNot: (c, a) => no(c, a) || msg('crate-is-empty'),
    gen: (c, r) => (isCrate(c) ? { pad: Math.floor(r() * 16) } : null), run: (c, a) => [put(c, a.pad, { ...kitOf(c)[a.pad], name: msg('crate-nothing'), ops: [{ type: 'OFF' }] })] },
  { id: 'crate.spread', args: { pad: 'int' }, writes: ['tracks.*.kit'], icon: 'piano', label: () => msg('crate-spread'), tip: () => msg('crate-spread-tip'), when: full, whyNot: (c, a) => no(c, a) || msg('crate-is-empty'),
    gen: (c, r) => (isCrate(c) ? { pad: Math.floor(r() * 16) } : null),
    run: (c, a) => {
      // (four steps down and three up: the fifth pad of the bank is the recording as it was)
      const from = kitOf(c)[a.pad], first = from?.ops?.[0]; if (!from || !first) return null;
      const bank = a.pad < 8 ? 8 : 0, scale = M.scaleSteps(c.s.scale || 'MINOR') || M.SCALES.MINOR || [0], n = scale.length, step = (/** @type {number} */ i) => (scale[((i % n) + n) % n] ?? 0) + 12 * Math.floor(i / n), base = first.fine || 0;
      return Array.from({ length: 8 }, (_, i) => { const was = kitOf(c)[bank + i], op = { ...first, fine: Math.max(-1200, Math.min(1200, base + step(i - 4) * 100)) }; return put(c, bank + i, { ...was, name: (from.name + ' ' + (i + 1)).slice(0, 16), strip: { ...was?.strip, level: from.strip?.level ?? 100 }, ops: [op] }); });
    } },
]);
})();
