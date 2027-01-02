// STELLATE 88 system software: the host (docs/STELLATE88.md 48). window.S88Host: what the machine's core (the song's
// kernel, the commands, the screen's state: everything that is not drawing) asks of whatever shows it. The core never
// calls a surface: it calls this, and each surface puts in its own. A page says a thing in a live region and asks with real
// buttons; a phone's native app with an alert and its own widgets. Until one is put in, the host does what a test or a
// headless run wants: it keeps what was said, answers every question no, and its clock is the system's.
//
// ============================================================================ the protocol
//   say: text                                  a short message for the person (a toast, a live region, a banner)
//   now: -> ms                                 the clock the core times things by
//   confirm: {title, text, ok}, yes            ask before an action; yes() if they agree (nothing if not)
//   prompt: {title, text, value, max, upper}, answer   ask for a line of text; answer(text) if they give one
//   frame: -> any                              changes once a frame (a surface's redraw): what may be kept for one
//   hidden: -> bool                             nobody can see it now (a browser's tab behind another): previews stop
//   gesture: -> string|null                    the gesture going on (a drag), so its many edits undo as one
//   go: page                                   the surface shows a page (MODULATE opens MOD); headless, it is kept (shown)
//   pickFile: exts -> Promise<{name, bytes}|null>   a file the person picks (a browser's file picker, a phone's)
//   copy: text -> Promise<bool>                 words put on the clipboard
//   copied: -> Promise<text | null>               the words that are on it
//   download: name, bytes, mime -> bool        a file handed to the person (a browser's download, a share sheet)
//   kept: name -> text|null                   a small text kept here under a name, as keep left it (the browser's own store)
//   keep: name, text|null -> bool              one kept, or (null) thrown away; false when there is no room
//   script: src -> Promise<bool>               a vendored script brought in when it is first wanted (once); headless: none
//   mic: on -> Promise<bool>                   the microphone opened (true once it is listening) or closed; headless: none
//   micRead: -> {buf, rate}|null               the newest window of what it hears (a Float32Array at rate), or null
//   click: high                                a click of a count, before anything plays (high: a bar's first beat); headless: none
//   soundDevices: -> Promise<{inputs, outputs}|null>   what sound can come in by and go out by, each {id, name}; headless: none
//   soundOutput: id -> Promise<bool>           the sound goes out by that one ('': the system's own)
//   soundBuffer: way, playing -> bool          how much sound is kept ready: AUTO, LIVE or SONGS (ui/sound-buffer.js)
//   midiInputs: changed -> Promise<{id, name}[]|null>   the MIDI keyboards, once the person allows them (null: not allowed, or none
//                                              can be had); changed(list) when one is plugged in or out
//   midiHear: id|null, heard                   one of them plays heard(status, key, velocity, ms) and not the song; null: none
//   encoder: {w, h, fps, rate, scale} -> Promise<{why} | encoder>   a film's encoder (os/host/encoder.js is a
//                                              browser's, WebCodecs), or why there is none here. An encoder:
//     kind ('WEBM VP9 + OPUS')   frame(rgba, k)   audio(left, right)   ready() -> Promise (room for more: wait on it)
//     end(ms) -> Promise<{bytes, mime, ext, frames, packets}>   close()
// Putting one in
//   use: impl -> impl                          a surface's: any of the calls above, over what is in (the rest stay);
//                                              returns the ones it took the place of (a test puts them back)
//   said                                       (the headless host's) every message said, last at the end
(function () {
'use strict';
const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
let frameNo = 0;
/** @type {string[]} */
const said = [];
/** @type {Map<string, string>} what a headless run keeps */
const kept = new Map();
/** @type {S88HostHandlers} */
const headless = {
  say: s => { said.push(String(s)); if (said.length > 100) said.shift(); },
  now: clock,
  confirm: () => {},
  prompt: () => {},
  frame: () => frameNo,
  hidden: () => false,
  gesture: () => null,
  go: page => { Host.shown = page; },
  pickFile: () => Promise.resolve(null),
  copy: () => Promise.resolve(true),
  copied: () => Promise.resolve(null),
  download: () => false,
  kept: name => kept.get(name) ?? null,
  keep: (name, text) => { if (text == null) kept.delete(name); else kept.set(name, String(text)); return true; },
  script: () => Promise.resolve(false),
  mic: () => Promise.resolve(false),
  click: () => {},
  soundDevices: () => Promise.resolve(null),
  soundOutput: () => Promise.resolve(false),
  soundBuffer: () => false,
  midiInputs: () => Promise.resolve(null),
  midiHear: () => {},
  micRead: () => null,
  pictures: () => null,
  picturePanel: () => {},
  encoder: () => Promise.resolve({ why: 'No film encoder on this machine' }),
};
/** @type {readonly (keyof S88HostHandlers)[]} */
const KEYS = [
  'say', 'now', 'confirm', 'prompt', 'frame', 'hidden', 'gesture', 'go',
  'pickFile', 'copy', 'copied', 'download', 'kept', 'keep', 'script', 'mic', 'micRead', 'click', 'soundDevices', 'soundOutput', 'soundBuffer', 'midiInputs', 'midiHear', 'pictures', 'picturePanel', 'encoder',
];
/** @type {S88HostHandlers} */
let impl = { ...headless };
/** @template {keyof S88HostHandlers} K @param {Partial<S88HostHandlers>} o @param {Partial<S88HostHandlers>} was @param {K} k */
const swap = (o, was, k) => {
  if (!Object.prototype.hasOwnProperty.call(o, k)) return;
  const next = o[k];
  if (next === undefined) return;
  was[k] = impl[k];
  impl[k] = next;
};
/** @type {S88HostApi} */
const Host = {
  said,
  say: s => impl.say(s),
  now: () => impl.now(),
  confirm: (q, yes) => impl.confirm(q, yes),
  prompt: (q, answer) => impl.prompt(q, answer),
  frame: () => impl.frame(),
  hidden: () => impl.hidden(),
  gesture: () => impl.gesture(),
  go: page => impl.go(page),
  pickFile: exts => impl.pickFile(exts),
  copy: text => impl.copy(text),
  copied: () => impl.copied(),
  download: (name, bytes, mime) => impl.download(name, bytes, mime),
  kept: name => impl.kept(name),
  keep: (name, text) => impl.keep(name, text),
  script: src => impl.script(src),
  mic: on => impl.mic(on),
  click: high => impl.click(high),
  soundDevices: () => impl.soundDevices(),
  soundOutput: id => impl.soundOutput(id),
  soundBuffer: (way, playing) => impl.soundBuffer(way, playing),
  midiInputs: changed => impl.midiInputs(changed),
  midiHear: (id, heard) => impl.midiHear(id, heard),
  micRead: () => impl.micRead(),
  pictures: () => impl.pictures(),
  picturePanel: (slot, focus) => impl.picturePanel(slot, focus),
  encoder: o => impl.encoder(o),
  use: o => {
    /** @type {Partial<S88HostHandlers>} */
    const was = {};
    if (!o) return was;
    for (const k of KEYS) swap(o, was, k);
    return was;
  },
  headless: () => { impl = { ...headless }; },
  nextFrame: () => { frameNo++; }, // (a headless run's frame: what was kept for one is asked again)
  // the core's small arithmetic, here for every core file
  clamp: (v, a, b) => v < a ? a : v > b ? b : v,
};
window.S88Host = Host;
})();
