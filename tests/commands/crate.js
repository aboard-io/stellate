'use strict';
// MILK CRATE, the sampling drum machine (ui/os/core/crate.js, ui/os/app/crate.js): what goes on a pad and comes off it, and ten
// seconds of room for all sixteen.
const fs = require('node:fs'), path = require('node:path');
/** @typedef {{ type: string, sample: string | number, fine: number }} Op
 * @typedef {{ name: string, ops: [Op, ...Op[]], strip: { level: number }, cut: number, filter: number }} Pad
 * @typedef {{ kit: Pad[] }} Track
 * @typedef {{ tracks: [Track, ...Track[]], scenes: { pats: number[] }[], sections: object[], scale?: string }} Song
 * @typedef {{ name: string }} Recording
 * @typedef {{ S88C: { exec(id: string, args: object): unknown, can(id: string, args: object): boolean },
 *   S88Doc: { load(s: Song): boolean, undo(): void, errors: string[], history: object[] }, S88App: { U: { track: number } },
 *   S88: { song: Song, samples: Recording[], newTrack(i: number, o: object): Track, patch(p: object): Pad },
 *   S88DrumMachines: { of(t: Track): { id: string } | null, called(m: object | null, t: Track, k: number): string },
 *   S88Crate: { HOLDS: number, used(kit: Pad[], l: Recording[]): number, secs(s: Recording | null): number, sampleOf(op: Op | undefined, l: Recording[]): Recording | null,
 *     convert(x: Float32Array, rate: number, o?: { slow?: boolean }): Int16Array }, S88Host: { say(s: string): void } }} Page
 * @typedef {{ (ok: unknown, why?: string): void, equal(a: unknown, b: unknown, why?: string): void }} Assert */
module.exports = (/** @type {object} */ _H, /** @type {Assert} */ assert) => {
  const of = (/** @type {string} */ name) => Reflect.get(globalThis, name);
  /** @type {Page} */ const page = Object.assign({}, { S88C: of('S88C'), S88Doc: of('S88Doc'), S88App: of('S88App'), S88: of('S88'), S88DrumMachines: of('S88DrumMachines'), S88Crate: of('S88Crate'), S88Host: of('S88Host') });
  const { S88C: C, S88Doc: doc, S88App: A, S88: M, S88DrumMachines: D, S88Crate: K, S88Host: Host } = page;
  /** @type {{ name: string, kit: object[] }[]} */ const kits = JSON.parse(fs.readFileSync(path.join(__dirname, '../../ui/presets/kits.json'), 'utf8'));
  const start = (name = 'Dust crate kit', scale = '') => {
    M.samples = JSON.parse(fs.readFileSync(path.join(__dirname, '../../ui/samples.json'), 'utf8'));
    const k = kits.find(x => x.name === name); if (!k) throw Error(name);
    /** @type {Song} */ const s = JSON.parse(JSON.stringify(M.song)), t = M.newTrack(0, { name: 'BEAT', mode: 3, kit: k.kit.map(M.patch) }); s.tracks = [t]; s.scenes = s.scenes.map(x => ({ ...x, pats: [0] })); s.sections = []; if (scale) s.scale = scale;
    assert(doc.load(s), doc.errors.at(-1)); A.U.track = 0; return D.of(M.song.tracks[0]);
  };
  const kit = () => M.song.tracks[0].kit, used = () => K.used(kit(), M.samples), pad = (/** @type {number} */ i) => { const p = kit()[i]; if (!p) throw Error('pad ' + i); return p; };
  /** what is said while F is done @param {() => void} f */
  const heard = f => {
    /** @type {string[]} */
    const l = [];
    const was = Host.say; Host.say = x => { l.push(x); }; try { f(); } finally { Host.say = was; }
    return l;
  };
  return {
    'crate: every kit of it is one, and fits its ten seconds'() {
      const l = kits.filter(k => / crate kit$/.test(k.name)); assert(l.length >= 16);
      for (const k of l) { assert.equal(start(k.name)?.id, 'crate', k.name); assert(used() > 4 && used() <= K.HOLDS, k.name + ' ' + used()); for (const p of kit()) assert(K.sampleOf(p.ops[0], M.samples), k.name + ' ' + p.name); }
    },
    'crate: a recording taken is on its pad, at the filter and the level that were there, and one undo puts back what was'() {
      start(); const was = JSON.stringify(M.song), n = doc.history.length, old = pad(1);
      C.exec('crate.empty', { pad: 1 }); assert.equal(pad(1).ops[0].type, 'OFF'); assert.equal(D.of(M.song.tracks[0])?.id, 'crate'); assert.equal(C.can('crate.empty', { pad: 1 }), false);
      C.exec('crate.take', { pad: 1, from: 'YARD GATE' }); const p = pad(1); assert.equal(p.ops[0].sample, 'YARD GATE'); assert.equal(D.called(D.of(M.song.tracks[0]), M.song.tracks[0], 1), 'GATE'); assert.equal(p.strip.level, old.strip.level); assert.equal(p.cut, old.cut); assert.equal(p.filter, old.filter);
      assert.equal(doc.history.length, n + 2); doc.undo(); doc.undo(); assert.equal(JSON.stringify(M.song), was);
    },
    'crate: what does not fit is refused, and says how much is left'() {
      start('Loft crate kit'); const was = JSON.stringify(M.song), l = heard(() => C.exec('crate.take', { pad: 2, from: 'DUST BREAK' })); assert.equal(JSON.stringify(M.song), was); assert(/2\.4/.test(l.join(' ')), l.join(' '));
      C.exec('crate.empty', { pad: 8 }); C.exec('crate.empty', { pad: 9 }); C.exec('crate.take', { pad: 2, from: 'DUST BREAK' }); assert.equal(pad(2).ops[0].sample, 'DUST BREAK');
    },
    'crate: one recording on many pads takes its room once'() {
      start(); const room = used(), a = K.secs(K.sampleOf(pad(7).ops[0], M.samples)); C.exec('crate.take', { pad: 7, from: 'DUST KICK' }); assert(Math.abs(room - used() - a) < 1e-9);
    },
    'crate: spread is the other eight pads in the scale of the song, the fifth as it was recorded'() {
      start('Brass crate kit', 'MINOR'); C.exec('crate.spread', { pad: 8 }); const l = kit().slice(0, 8); assert(l.every(p => p.ops[0].sample === 'BRASS NINTH'));
      assert.equal(pad(4).ops[0].fine, 0); for (let i = 1; i < 8; ++i) assert(pad(i).ops[0].fine > pad(i - 1).ops[0].fine); assert.equal(D.of(M.song.tracks[0])?.id, 'crate');
    },
    'crate: another machine has no crate, and says so'() {
      start(); const t = M.song.tracks[0]; assert.equal(C.can('crate.take', { pad: 99, from: 'DUST KICK' }), false); assert.equal(C.can('crate.take', { pad: 0, from: 'NO SUCH THING' }), false); assert(t);
    },
    'crate: a filter knob is its two outputs\', four pads at once, and the last two have none'() {
      start(); C.exec('track.knob', { t: 0, key: 'OUT 1 2.CUT', value: 0 }); const at = [0, 1, 8, 9]; kit().forEach((p, k) => assert.equal(p.cut === 40, at.includes(k), 'pad ' + k)); assert.equal(pad(6).filter, 0);
    },
    'crate: its converter keeps twelve bits at 26,040, drops what is silent, and at 45 takes three quarters of the room'() {
      const rate = 48000, x = Float32Array.from({ length: rate }, (_, i) => (i < 4800 ? 0 : .3 * Math.sin(i * .05) * Math.exp(-(i - 4800) / 9000))), a = K.convert(x, rate), b = K.convert(x, rate, { slow: true });
      assert(a.length > 15000 && a.length < 24000); assert(a.every(v => v % 16 === 0)); assert(Math.max(...a) > 30000); assert(Math.abs(b.length / a.length - .7407) < .01); assert.equal(K.convert(new Float32Array(900), rate).length, 0);
    },
  };
};
