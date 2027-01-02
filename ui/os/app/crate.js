// STELLATE 88 core: WHAT GOES IN THE CRATE (docs/RACK-MACHINES.md; os/core/crate.js has the sums). MILK CRATE's pads are recordings:
// crate.take puts one on a pad through the machine's converter, one of the library's, one of your own, or the last of what the song
// played; crate.empty takes it off; crate.spread plays it from the other eight pads, each a step of the song's scale. It holds ten
// seconds, and what does not fit is refused: at 45 a recording goes in faster and is tuned down again, and takes three quarters of them.
(function () {
'use strict';
const { S88: M, S88App: A, S88Ops: O, S88C: C, S88Host: Host, S88D: D } = /** @type {any} */ (window), K = () => /** @type {any} */ (window).S88Crate;
const msg = /** @type {any} */ (window).S88L10n.t, isCrate = (/** @type {any} */ c) => /** @type {any} */ (window).S88DrumMachines.of(c.tr)?.id === 'crate';
const padded = (/** @type {any} */ c, /** @type {any} */ a) => isCrate(c) && Number.isInteger(a.pad) && a.pad >= 0 && a.pad < K().PADS, full = (/** @type {any} */ c, /** @type {any} */ a) => padded(c, a) && !!K().sampleOf(c.tr.kit[a.pad].ops[0], M.samples);
const no = (/** @type {any} */ c, /** @type {any} */ a) => !isCrate(c) ? msg('crate-none') : !padded(c, a) ? msg('crate-pad') : '';
const group = (/** @type {any} */ name) => D.sampleGroups().find((/** @type {any} */ g) => g.group === name);
const one = (/** @type {number} */ v) => (Math.round(v * 10) / 10).toFixed(1), put = (/** @type {any} */ c, /** @type {number} */ k, /** @type {any} */ p) => O.replaceSound(['tracks', c.t, 'kit', k], M.patch(O.clone(p)));
/** the seconds left in KIT with pad K to be written over: what only that pad plays goes with it @param {any[]} kit @param {number} k */
const left = (kit, k) => K().HOLDS - K().used(kit.filter((_, i) => i !== k), M.samples);
/** a recording put on a pad, or why not @param {any} c @param {number} pad @param {any} s @param {string | number} what @param {string} name */
const place = (c, pad, s, what, name) => {
  const room = left(c.tr.kit, pad), long = K().secs(s), here = K().held(c.tr.kit.filter((/** @type {any} */ _, /** @type {number} */ i) => i !== pad), M.samples).some((/** @type {any[]} */ x) => x[0] === s);
  if (!here && long > room + .005) { Host.say(msg('crate-full', { long: one(long), left: one(Math.max(0, room)) })); return null; }
  return [put(c, pad, K().pad(c.tr.kit[pad], what, name))];
};
/** the last BARS of what the song played, as a recording @param {any} c @param {number} bars */
const tape = async (c, bars) => { const secs = Math.min(30, bars * 240 / (c.s.bpm || 120)), i = M.grabTape ? await M.grabTape(secs, secs) : -1; return i >= 0 ? M.samples[i] || null : null; };
C.defs('drumSteps', [
  { id: 'crate.take', later: true, args: { pad: 'int', from: 'str?', bars: 'int?', slow: 'bool?' }, writes: ['tracks.*.kit'], icon: 'rec', label: () => msg('crate-take'), tip: () => msg('crate-take-tip'),
    when: (/** @type {any} */ c, /** @type {any} */ a) => padded(c, a) && (a.from ? !!group(a.from) : a.bars >= 1 && a.bars <= 8), whyNot: (/** @type {any} */ c, /** @type {any} */ a) => no(c, a) || msg(a.from ? 'crate-no-recording' : 'crate-from'),
    gen: (/** @type {any} */ c, /** @type {any} */ r) => { const l = D.sampleGroups().filter((/** @type {any} */ g) => g.cat === 'CRATE'); return isCrate(c) && l.length ? { pad: Math.floor(r() * 16), from: l[Math.floor(r() * l.length)].group } : null; },
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      const g = a.from && group(a.from), s = g && M.samples[g.best];
      if (s && s.cat === 'CRATE' && !a.slow) return place(c, a.pad, s, D.sampleValue(g), s.name.replace(/^\S+ /, '')); // (it has been through the converter)
      return (async () => {
        const src = s || await tape(c, a.bars); if (!src) { Host.say(msg('crate-silent')); return null; }
        const data = src.data || (M.sampleData && !src.user ? await M.sampleData(src) : null) || (await M.getSample(M.samples.indexOf(src)))?.data, pcm = data && K().convert(data, src.rate, { slow: !!a.slow, secs: K().MOST * (a.slow ? K().FAST : 1) });
        if (!pcm || !pcm.length) { Host.say(msg('crate-silent')); return null; }
        const rate = Math.round(K().CLOCK / (a.slow ? K().FAST : 1)), name = String(s ? s.group : msg('crate-tape')).slice(0, 20) + (a.slow ? ' 45' : ''), room = left(c.tr.kit, a.pad), long = pcm.length / K().CLOCK;
        if (long > room + .005) { Host.say(msg(a.slow ? 'crate-full' : 'crate-full-45', { long: one(long), left: one(Math.max(0, room)) })); return null; }
        const wav = /** @type {any} */ (window).S88PNG.wav(pcm, rate), i = await M.importSample(wav.buffer.byteLength === wav.byteLength ? wav.buffer : new Uint8Array(wav).buffer, name);
        return i >= 0 && M.samples[i] ? place(c, a.pad, M.samples[i], i, name.slice(0, 16)) : null;
      })();
    } },
  { id: 'crate.empty', args: { pad: 'int' }, writes: ['tracks.*.kit'], icon: 'trash', label: () => msg('crate-empty'), tip: () => msg('crate-empty-tip'), when: full, whyNot: (/** @type {any} */ c, /** @type {any} */ a) => no(c, a) || msg('crate-is-empty'),
    gen: (/** @type {any} */ c, /** @type {any} */ r) => (isCrate(c) ? { pad: Math.floor(r() * 16) } : null), run: (/** @type {any} */ c, /** @type {any} */ a) => [put(c, a.pad, { ...c.tr.kit[a.pad], name: msg('crate-nothing'), ops: [{ type: 'OFF' }] })] },
  { id: 'crate.spread', args: { pad: 'int' }, writes: ['tracks.*.kit'], icon: 'piano', label: () => msg('crate-spread'), tip: () => msg('crate-spread-tip'), when: full, whyNot: (/** @type {any} */ c, /** @type {any} */ a) => no(c, a) || msg('crate-is-empty'),
    gen: (/** @type {any} */ c, /** @type {any} */ r) => (isCrate(c) ? { pad: Math.floor(r() * 16) } : null),
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      // (four steps down and three up: the fifth pad of the bank is the recording as it was)
      const from = c.tr.kit[a.pad], bank = a.pad < 8 ? 8 : 0, scale = M.scaleSteps(c.s.scale || 'MINOR') || M.SCALES.MINOR, n = scale.length, step = (/** @type {number} */ i) => scale[((i % n) + n) % n] + 12 * Math.floor(i / n), base = from.ops[0].fine || 0;
      return Array.from({ length: 8 }, (_, i) => { const was = c.tr.kit[bank + i], op = { ...from.ops[0], fine: Math.max(-1200, Math.min(1200, base + step(i - 4) * 100)) }; return put(c, bank + i, { ...was, name: (from.name + ' ' + (i + 1)).slice(0, 16), strip: { ...was.strip, level: from.strip?.level ?? 100 }, ops: [op] }); });
    } },
]);
})();
