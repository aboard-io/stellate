// A NEW SIZE IS ANSWERED IN THE NEXT FRAME. A browser tells a ResizeObserver of a new size in the middle of laying the page out.
// What lays it out again there makes further sizes, and the browser gives up with the notice "ResizeObserver loop completed with
// undelivered notifications". So here, for every observer of the page and of the libraries in it: they are told once the layout is
// done, before the next frame is drawn, and only of a thing whose size is another than the last they were told of.
// It is loaded before any other script: ui/index.html, ui/room.html, and a plug-in's page (plugins/page.mjs).
(function (root) {
'use strict';
const Native = root.ResizeObserver;
if (!Native) return;

/** @param {ResizeObserverEntry} e */
const sizeOf = e => {
  const { width, height } = e.contentRect, b = e.borderBoxSize?.[0];
  return [width, height, b?.inlineSize, b?.blockSize].join(' ');
};

root.ResizeObserver = class ResizeObserver {
  /** the last size each thing was told of @type {WeakMap<Element, string>} */
  #told = new WeakMap();
  /** what is to be told in the next frame @type {Map<Element, ResizeObserverEntry>} */
  #waits = new Map();
  #frame = 0;
  /** @type {globalThis.ResizeObserver} */ #native;

  /** @param {ResizeObserverCallback} then */
  constructor(then) {
    const tell = () => {
      this.#frame = 0;
      const news = [...this.#waits.values()].filter(e => this.#told.get(e.target) !== sizeOf(e));
      this.#waits.clear();
      for (const e of news) this.#told.set(e.target, sizeOf(e));
      if (news.length) then.call(this, news, this);
    };
    this.#native = new Native(entries => {
      for (const e of entries) this.#waits.set(e.target, e);
      this.#frame ||= root.requestAnimationFrame(tell);
    });
  }
  /** @param {Element} e @param {ResizeObserverOptions} [o] */
  observe(e, o) {
    this.#told.delete(e);
    this.#native.observe(e, o);
  }
  /** @param {Element} e */
  unobserve(e) {
    this.#waits.delete(e);
    this.#native.unobserve(e);
  }
  disconnect() {
    this.#waits.clear();
    root.cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#native.disconnect();
  }
};

// The notice says that the rest is told a frame later. Nothing has gone wrong: no part of the page takes it for an error, such as
// the one that stops what is being heard after a fault (ui/os/app/audition.js)
root.addEventListener('error', e => {
  if (!/^ResizeObserver loop/.test(e.message)) return;
  e.stopImmediatePropagation();
  e.preventDefault();
}, true);
})(window);
