// STELLATE 88 in a browser: Web MIDI's side of MIDI out and clock in (docs/STELLATE88.md 60). The engine (the
// worklet) makes each block's MIDI out, its frames counted; this sends each message to the device its port (A..D) is
// set to, at the time its frame is heard, moved by the port's offset. MIDI in: a channel's messages play (as before);
// the clock's (tick, start, continue, stop, song position) go to the worklet, each at its frame, when the clock source
// is MIDI. web-backend.js makes one; tests/midi.test.mjs makes one with a pretend Web MIDI.
//   S88MidiIO.create({ post(msg), call(cmd, ...args), midi(status, d1, d2), frameOf(ms), msOf(frame), now() })
//     post: a message to the worklet; call: an engine command; midi: a channel message in; frameOf: the audio frame
//     at a time of performance.now()'s; msOf: when a frame is heard, on that clock; now: that clock
//   -> { attach(access), ports(), setup(cfg), fromWorklet(msg), input(id, bytes, ms), clock(), sysex(bytes, port) }
//     (spec 70: a system-exclusive message in goes to o.sysex(bytes), when given; sysex sends one to port 1..4's
//     device, or to every output when no port is set)
(function (root) {
'use strict';
const PORTS = 4;
// A piano lesson can monitor one port without also triggering the open song.
const practiceInputs = new Set();
// WHO THE KEYBOARD PLAYS. Another track is chosen while a pedal is down or the wheel is bent: the old one gets both at rest,
// the new one gets them as they are. A key that is down stays with the track it was struck on: the engine sees to that.
/** controllers and their rest: the wheel, the volume pedal, sustain, sostenuto, soft */
const REST = new Map([[1, 0], [11, 127], [64, 0], [66, 0], [67, 0]]);
/** @param {(status: number, d1: number, d2: number) => void} midi @param {(t: number, byChannel: boolean) => void} choose */
function handOver(midi, choose) {
  /** what is not at rest, by the message that says it @type {Map<string, { now: number[], rest: number[] }>} */
  const held = new Map();
  /** @type {Map<number, number[]>} */ const keys = new Map();
  let who = '', apart = false;
  return {
    /** a message as it goes to the engine */
    heard(/** @type {number} */ st, /** @type {number} */ d1, /** @type {number} */ d2) {
      const kind = st & 0xf0, id = (st & 15) * 128 + d1;
      if (kind === 0x90 && d2) keys.set(id, [0x80 | st & 15, d1, 64]);
      else if (kind === 0x90 || kind === 0x80) keys.delete(id);
      const rest = kind === 0xe0 ? [st, 0, 64] : kind === 0xd0 ? [st, 0, 0]
        : kind === 0xb0 && REST.has(d1) ? [st, d1, /** @type {number} */ (REST.get(d1))] : null;
      if (!rest) return;
      const name = st + (kind === 0xb0 ? ' ' + d1 : ''), now = [st, d1, d2];
      if (now.every((v, i) => v === rest[i])) held.delete(name); else held.set(name, { now, rest });
    },
    /** APART: the channel or a zone says who plays, not what is chosen, so nothing is handed over */
    to(/** @type {number} */ t, byChannel = apart, zoned = false) {
      const next = t + (byChannel ? ' by channel' : '');
      if (next === who) return;
      const over = !zoned && !(byChannel && apart);
      apart = byChannel;
      if (who && over) for (const x of held.values()) midi(x.rest[0], x.rest[1], x.rest[2]);
      choose(t, byChannel);
      who = next;
      if (over) for (const x of held.values()) midi(x.now[0], x.now[1], x.now[2]);
    },
    /** a keyboard has played, so another track chosen anywhere takes over from the old one at once */
    moved(/** @type {number} */ t, zoned = false) { if (who) this.to(t, apart, zoned); },
    /** the engine is a new one: it is told again */
    forget() { who = ''; },
    /** every key and pedal let go */
    off() {
      for (const k of keys.values()) midi(k[0], k[1], k[2]);
      for (const x of held.values()) midi(x.rest[0], x.rest[1], x.rest[2]);
      keys.clear();
      held.clear();
    },
  };
}
/** @param {any} o */
function create(o) {
  /** @type {any} */ let access = null;
  const cfg = { out: ['', '', '', ''], offset: [0, 0, 0, 0], clock: [0, 0, 0, 0], src: 0, clockIn: '' };
  /** @type {{ lock: boolean, bpm: number, playing: boolean } | null} */ let clockIn = null;
  const list = (/** @type {any} */ m) => { const out = /** @type {{ id: string, name: string }[]} */ ([]); if (m) m.forEach((/** @type {any} */ p) => out.push({ id: String(p.id), name: String(p.name || p.id) })); return out; };
  /** a message from a device: its bytes, its time (performance.now()'s) @param {string} id @param {ArrayLike<number>} d @param {number} ms */
  function input(id, d, ms) {
    const s = d[0] | 0;
    if (practiceInputs.has(id) && (s & 0xe0) === 0x80) return;
    if (s === 0xF0) { if (o.sysex) o.sysex(Uint8Array.from(d)); return; }
    if (s >= 0x80 && s < 0xF0) { o.midi(s, d[1] | 0, d[2] | 0); return; }
    if (cfg.src !== 1 || (cfg.clockIn && cfg.clockIn !== id)) return;
    if (s === 0xF8 || s === 0xFA || s === 0xFB || s === 0xFC || s === 0xF2) o.post({ type: 'clock', msgs: [[s, d[1] | 0, d[2] | 0, o.frameOf(ms)]] });
  }
  /** @param {any} a */
  function attach(a) {
    access = a;
    const hook = (/** @type {any} */ p) => { p.onmidimessage = (/** @type {any} */ e) => input(String(p.id), e.data, typeof e.timeStamp === 'number' && e.timeStamp > 0 ? e.timeStamp : o.now()); };
    a.inputs.forEach(hook);
    a.onstatechange = (/** @type {any} */ e) => { const p = e.port; if (p && p.type === 'input' && p.state === 'connected') hook(p); };
  }
  /** the setup: each port's device and offset (ms), the ports the clock goes to, the clock's source (0 the machine's,
   *  1 MIDI in) and the input it is read from ('' any) @param {any} c */
  function setup(c) {
    for (let p = 0; p < PORTS; ++p) {
      if (c.out && c.out[p] != null) cfg.out[p] = String(c.out[p]);
      if (c.offset && c.offset[p] != null) cfg.offset[p] = Math.max(-500, Math.min(500, Number(c.offset[p]) || 0));
      if (c.clock && c.clock[p] != null) cfg.clock[p] = c.clock[p] ? 1 : 0;
    }
    if (c.clockIn != null) cfg.clockIn = String(c.clockIn);
    const was = cfg.src;
    if (c.src != null) cfg.src = c.src === 1 ? 1 : 0;
    o.call('midiOut', { clock: cfg.clock.reduce((m, on, p) => m | (on ? 1 << p : 0), 0), offsets: cfg.offset.map(x => Math.round(x)) });
    if (cfg.src !== was || c.src != null) { o.post({ type: 'clock', on: cfg.src === 1 }); if (cfg.src !== 1) clockIn = null; }
    return cfg;
  }
  /** a message from the worklet: a block's MIDI out, or the clock in's state @param {any} d */
  function fromWorklet(d) {
    if (d.type === 'clockin') { clockIn = { lock: !!d.lock, bpm: +d.bpm || 0, playing: !!d.playing }; return; }
    if (d.type !== 'midiout' || !access) return;
    const ev = d.ev, now = o.now();
    for (let i = 0; i + 2 < ev.length; i += 3) {
      const port = (ev[i + 1] >> 8) & 255, n = ev[i + 1] & 255, b = ev[i + 2];
      const id = cfg.out[port - 1], out = id ? access.outputs.get(id) : null;
      if (!out) continue;
      const bytes = [(b >> 16) & 255, (b >> 8) & 255, b & 255].slice(0, Math.max(1, Math.min(3, n)));
      const at = o.msOf(d.frame + ev[i]) + cfg.offset[port - 1];
      try { out.send(bytes, Math.max(now, at)); } catch (e) { /* the device went away */ }
    }
  }
  /** a system-exclusive message out (a voice or a bank, spec 70): to a port's device, or to every output; how many
   *  it went to @param {ArrayLike<number>} bytes @param {number} [port] */
  function sysex(bytes, port) {
    if (!access) return 0;
    const id = port ? cfg.out[port - 1] : '', outs = /** @type {any[]} */ ([]);
    if (id) { const p = access.outputs.get(id); if (p) outs.push(p); } else access.outputs.forEach((/** @type {any} */ p) => outs.push(p));
    let n = 0; for (const p of outs) { try { p.send(Array.from(bytes)); n++; } catch (e) { /* no sysex on it, or gone */ } }
    return n;
  }
  return {
    attach, input, setup, fromWorklet, sysex,
    ports: () => ({ inputs: access ? list(access.inputs) : [], outputs: access ? list(access.outputs) : [] }),
    clock: () => clockIn,
    config: () => cfg,
  };
}
const api = { create, handOver, PORTS, practiceInputs };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.S88MidiIO = api;
})(/** @type {any} */ (typeof globalThis !== 'undefined' ? globalThis : this));
