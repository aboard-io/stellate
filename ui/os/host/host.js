// STELLATE 88 system software: the host (docs/STELLATE88.md 48). window.S88Host: what the machine's core (the song's
// kernel, the commands, the screen's state: everything that is not drawing) asks of whatever shows it. The core never
// calls a toolkit: it calls this, and each surface puts in its own. HI-RES and LO-RES (os/toolkit/kit.js) say a thing in the
// toast and ask in a dialog drawn on the canvas; the accessible surface says it in a live region and asks with real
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
//   download: name, bytes, mime -> bool        a file handed to the person (a browser's download, a share sheet)
//   script: src -> Promise<bool>               a vendored script brought in when it is first wanted (once); headless: none
//   mic: on -> Promise<bool>                   the microphone opened (true once it is listening) or closed; headless: none
//   micRead: -> {buf, rate}|null               the newest window of what it hears (a Float32Array at rate), or null
//   encoder: {w, h, fps, rate, scale} -> Promise<{why} | encoder>   a film's encoder (43.30; os/host/encoder.js is a
//                                              browser's, WebCodecs), or why there is none here. An encoder:
//     kind ('WEBM VP9 + OPUS')   frame(rgba, k)   audio(left, right)   ready() -> Promise (room for more: wait on it)
//     end(ms) -> Promise<{bytes, mime, ext, frames, packets}>   close()
// Putting one in
//   use: impl -> impl                          a surface's: any of the calls above, over what is in (the rest stay);
//                                              returns the ones it took the place of (a test puts them back)
//   said                                       (the headless host's) every message said, last at the end
(function () {
'use strict';
const Host = window.S88Host = /** @type {any} */ ({});
const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
let frameNo = 0;
Host.said = [];
/** @type {Record<string, (...a: any[]) => any>} */
const headless = {
  say: (/** @type {string} */ s) => { Host.said.push(String(s)); if (Host.said.length > 100) Host.said.shift(); },
  now: clock,
  confirm: () => {},
  prompt: () => {},
  frame: () => frameNo,
  hidden: () => false,
  gesture: () => null,
  go: (/** @type {string} */ page) => { Host.shown = page; },
  pickFile: () => Promise.resolve(null),
  download: () => false,
  script: () => Promise.resolve(false),
  mic: () => Promise.resolve(false),
  micRead: () => null,
  encoder: () => Promise.resolve({ why: 'No film encoder on this machine' }),
};
/** @type {Record<string, (...a: any[]) => any>} */
let impl = Object.assign({}, headless);
Host.use = (/** @type {any} */ o) => { const was = /** @type {Record<string, any>} */ ({}); for (const k of Object.keys(o || {})) was[k] = impl[k]; impl = Object.assign({}, impl, o || {}); return was; };
Host.headless = () => { impl = Object.assign({}, headless); };
Host.nextFrame = () => { frameNo++; }; // (a headless run's frame: what was kept for one is asked again)
for (const k of Object.keys(headless)) Host[k] = (/** @type {any[]} */ ...a) => impl[k](...a);
// the core's small arithmetic, here so no core file needs the toolkit for it
Host.clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => v < a ? a : v > b ? b : v;
})();
