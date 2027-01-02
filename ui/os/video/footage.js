// STELLATE 88 system software: footage. A film's pictures by their time: the library's clips (ui/clips/index.json) and
// the films a person brings in. A picture is asked for with at(), which never waits: it gives the nearest there is and
// sends for the right one, and the ones after it. exact() waits for the very one, which is what an export asks.
// - Frames come from the browser's VideoDecoder, by the file's own tables (os/video/mp4.js). A file it cannot read, or a
//   browser with no decoder, goes through a <video>, moved to each time.
// - A global decoder pool caps simultaneous VideoDecoders across all clips and closes idle decoders automatically.
// - What was decoded is kept while there is room (BYTES), the least lately seen going first. Decoding is off the page's
//   thread, and nothing here is on the sound's.
// - A person's film is kept in this browser (IndexedDB) by what is in it, and a song names it by that: 'own:1f3a…'. A song
//   saved as a file takes it along. Defines window.S88Footage. In the headless host there is a list and no pictures.
(function (root) {
  'use strict';
  const W = /** @type {any} */ (root);
  /** @typedef {{ image: any, w: number, h: number, i: number }} Shot a picture, as it is shown */
  /** @typedef {{ id: string, name: string, file?: string, poster?: string, w: number, h: number, fps: number,
   *   frames?: number, secs: number, sound?: boolean, type?: string, size?: number, made?: number, session?: boolean }} FilmCard */
  const small =
    typeof navigator !== 'undefined' &&
    (/** @type {any} */ (navigator).deviceMemory <= 4 ||
      /iPhone|iPad|Android/.test(navigator.userAgent || ''));
  const LONGEST = 1280,
    AHEAD = 10,
    FLIGHT = 24,
    IDLE_MS = 8000,
    FILE_MOST = 300 << 20;
  let READERS = small ? 3 : 6;
  let BYTES = (small ? 72 : 224) << 20;
  /** (what is asked for in one drawing is not thrown out by that drawing) */
  let tick = 0;
  const stats = {
    decoded: 0,
    kept: 0,
    bytes: 0,
    resets: 0,
    late: 0,
    shown: 0,
    openDecoders: 0,
    peakDecoders: 0,
    closedDecoders: 0,
    reusedDecoders: 0,
  };

  // ======================================================================= what is kept
  /** @type {Map<string, { shot: Shot, seen: number, bytes: number }>} */
  const kept = new Map();
  /** Keys pinned while an exact frame is being gathered, released once drawn. */
  const pinnedKeys = new Set();
  let exactDepth = 0;
  /** Evict least-recently-used unpinned frames until within BYTES. @param {string} skipKey */
  function prune(skipKey) {
    while (stats.bytes > BYTES && kept.size > 2) {
      let old = '',
        age = Infinity;
      for (const [k, x] of kept) {
        if (k === skipKey || pinnedKeys.has(k) || x.seen >= age) continue;
        age = x.seen;
        old = k;
      }
      if (!old) break;
      drop(old);
    }
  }
  function keep(/** @type {string} */ key, /** @type {Shot} */ shot) {
    const was = kept.get(key);
    if (was) drop(key);
    const bytes = shot.w * shot.h * 4;
    kept.set(key, { shot, seen: ++tick, bytes });
    stats.bytes += bytes;
    prune(key);
    stats.kept = kept.size;
  }
  function beginExact() {
    exactDepth++;
  }
  function endExact() {
    exactDepth = Math.max(0, exactDepth - 1);
    if (exactDepth === 0) {
      pinnedKeys.clear();
      prune('');
    }
  }
  function drop(/** @type {string} */ key) {
    const x = kept.get(key);
    if (!x) return;
    stats.bytes -= x.bytes;
    kept.delete(key);
    if (x.shot.image && x.shot.image.close) x.shot.image.close();
    stats.kept = kept.size;
  }
  function dropFilm(/** @type {string} */ ref) {
    const prefix = ref + '#';
    for (const k of [...kept.keys()]) if (k.startsWith(prefix)) drop(k);
  }
  const told = () => {
    if (typeof CustomEvent === 'function' && typeof W.dispatchEvent === 'function') {
      W.dispatchEvent(new CustomEvent('video-picture'));
    }
  };

  // ======================================================================= global decoder pool
  /** @type {Set<Reader>} */
  const allReaders = new Set();
  /** @type {(() => void)[]} */
  const slotWaiters = [];
  function wakeDecoderWaiters() {
    while (slotWaiters.length) {
      const fn = slotWaiters.shift();
      if (fn) fn();
    }
  }
  function waitDecoderSlot() {
    return new Promise(ok => {
      slotWaiters.push(() => ok(null));
    });
  }
  /** Close least-recently-used decoders across ALL films so hardware slots stay within READERS.
   * Reclaims idle decoders first, then speculative-lookahead decoders whose film has no active waiters.
   * @param {Reader | null} keepMe @param {number} limit */
  function reclaimDecoders(keepMe, limit) {
    if (stats.openDecoders <= limit) return;
    const idle = [...allReaders]
      .filter(r => r !== keepMe && r.dec && !r.busy)
      .sort((a, b) => a.used - b.used);
    for (const r of idle) {
      if (stats.openDecoders <= limit) return;
      r.close();
    }
    const spec = [...allReaders]
      .filter(r => r !== keepMe && r.dec && r.busy && r.film.waiting.length === 0)
      .sort((a, b) => a.used - b.used);
    for (const r of spec) {
      if (stats.openDecoders <= limit) return;
      r.close();
    }
  }

  // ======================================================================= one film
  /** a film's frame, upright and no larger than the picture needs, on a canvas of its own
   * @param {any} frame @param {number} w @param {number} h @param {number} turn */
  function upright(frame, w, h, turn) {
    const side = turn % 2 === 1,
      sw = side ? h : w,
      sh = side ? w : h,
      k = Math.min(1, LONGEST / Math.max(sw, sh));
    const cw = Math.max(1, Math.round(sw * k)),
      ch = Math.max(1, Math.round(sh * k));
    if (typeof OffscreenCanvas !== 'function' && typeof document === 'undefined') {
      // Headless Node test path when VideoFrame is a plain mock object.
      return { image: frame, w: cw, h: ch };
    }
    const c =
      typeof OffscreenCanvas === 'function'
        ? new OffscreenCanvas(cw, ch)
        : Object.assign(document.createElement('canvas'), { width: cw, height: ch });
    const g = /** @type {any} */ (c.getContext('2d', { alpha: false }));
    g.imageSmoothingQuality = 'high';
    g.translate(cw / 2, ch / 2);
    g.rotate((turn * Math.PI) / 2);
    g.drawImage(frame, (-w * k) / 2, (-h * k) / 2, w * k, h * k);
    const image = /** @type {any} */ (c).transferToImageBitmap
      ? /** @type {any} */ (c).transferToImageBitmap()
      : c;
    return { image, w: cw, h: ch };
  }

  /** one place in a film being read on from: a decoder, and what it is to bring next */
  class Reader {
    /** @param {Film} film @param {string} who */
    constructor(film, who) {
      this.film = film;
      this.who = who;
      this.used = 0;
      /** @type {any} */ this.dec = null;
      this.next = -1; // (the next frame to hand it, in the order they are coded)
      this.flight = 0;
      this.lo = 0;
      this.hi = -1;
      this.busy = false;
      this.closed = false;
      /** @type {any} */ this.idleTimer = null;
      allReaders.add(this);
    }
    /** frames lo to hi, by the order they are shown, wanted now @param {number} lo @param {number} hi */
    want(lo, hi) {
      this.used = ++tick;
      this.lo = lo;
      this.hi = hi;
      if (this.idleTimer) {
        clearTimeout(this.idleTimer);
        this.idleTimer = null;
      }
      if (!this.busy) this.run();
    }
    armIdle() {
      if (this.idleTimer || !this.dec) return;
      this.idleTimer = setTimeout(() => {
        this.idleTimer = null;
        if (!this.busy && this.dec) this.close();
      }, IDLE_MS);
      if (this.idleTimer && typeof this.idleTimer.unref === 'function') this.idleTimer.unref();
    }
    closeDec() {
      if (!this.dec) return;
      try {
        if (this.dec.state !== 'closed') this.dec.close();
      } catch (_) {}
      this.dec = null;
      this.next = -1;
      this.flight = 0;
      stats.openDecoders = Math.max(0, stats.openDecoders - 1);
      stats.closedDecoders++;
      wakeDecoderWaiters();
    }
    reset() {
      this.closeDec();
      reclaimDecoders(this, Math.max(0, READERS - 1));
      const f = this.film,
        m = /** @type {any} */ (f.mp4);
      stats.resets++;
      this.flight = 0;
      const dec = this.dec = new W.VideoDecoder({
        output: (/** @type {any} */ x) => {
          if (this.dec === dec) this.flight = Math.max(0, this.flight - 1);
          stats.decoded++;
          try {
            const t = x.timestamp / 1e6;
            // Ignore decoded pre-roll / post-edit dependency frames outside the visible timeline.
            if (f.times.length && (t < f.times[0] - 1e-5 || t > f.times[f.times.length - 1] + 1e-5)) return;
            const i = f.indexAt(t);
            if (((i >= this.lo && i <= this.hi) || f.isWanted(i)) && !kept.has(f.ref + '#' + i)) {
              f.take(i, x);
            }
          } finally {
            if (x.close) x.close();
          }
        },
        error: (/** @type {any} */ e) => {
          // (a browser takes a decoder back when nothing has used it for a while: it is only begun again. One that fails
          // over and over is a film it cannot read)
          if (this.dec !== dec) return; // (one that was let go has no say in the one that took its place)
          this.dec = null;
          stats.openDecoders = Math.max(0, stats.openDecoders - 1);
          stats.closedDecoders++;
          wakeDecoderWaiters();
          this.next = -1;
          this.flight = 0;
          if (!(e && e.name === 'QuotaExceededError') && ++f.falls > 3) f.trouble = String((e && e.message) || e);
        },
      });
      stats.openDecoders++;
      if (stats.openDecoders > stats.peakDecoders) stats.peakDecoders = stats.openDecoders;
      this.dec.configure({
        codec: m.codec,
        codedWidth: m.w,
        codedHeight: m.h,
        optimizeForLatency: true,
        ...(m.description ? { description: m.description } : {}),
      });
    }
    /** the first frame of lo to hi that is not kept (and not already skipped in this pass), or -1
     * @param {Set<number>} [done] */
    gap(done) {
      for (let i = this.lo; i <= this.hi; i++) {
        if (done && done.has(i)) continue;
        if (!kept.has(this.film.ref + '#' + i)) return i;
      }
      return -1;
    }
    async run() {
      this.busy = true;
      const f = this.film,
        codes = f.codes,
        at = f.place;
      let stuck = 0;
      /** @type {Set<number>} frames already decoded in this pass (guards against tight-BYTES eviction loops) */
      const seenHere = new Set();
      try {
        for (let i = this.gap(seenHere); i >= 0 && !f.trouble && !this.closed; i = this.gap(seenHere)) {
          const code = at[i],
            key = f.keyOf(code);
          // go on from where it is when the frame is ahead and no key frame stands nearer; else begin at the key before
          if (!this.dec || this.next < 0 || (code < this.next && !this.flight) || this.next < key) {
            this.closeDec();
            while (!this.closed && !f.trouble) {
              reclaimDecoders(this, Math.max(0, READERS - 1));
              if (stats.openDecoders < READERS) break;
              await waitDecoderSlot();
            }
            if (this.closed || f.trouble) break;
            this.reset();
            this.next = key;
            stuck = 0;
          } else if (code < this.next) {
            stuck++;
          } else {
            stats.reusedDecoders++;
          }
          // Include the highest coded index across lo..hi so B-frames coded after hi are fed in one pass.
          let maxCode = code;
          for (let k = this.lo; k <= this.hi; k++) if (at[k] > maxCode) maxCode = at[k];
          const to = Math.min(codes.length, maxCode + 1);
          const run = codes.slice(this.next, Math.min(to, this.next + 12));
          if (run.length && this.flight < FLIGHT) {
            const from = run[0].at,
              last = run[run.length - 1],
              end = last.at + last.size;
            // (one read for the run when its frames lie together, as they do but for the sound between them)
            const one =
              end - from < 24 << 20 && end > from ? await f.blob.slice(from, end).arrayBuffer() : null;
            if (this.closed) break;
            for (const s of run) {
              const data =
                one && s.at >= from && s.at + s.size <= end
                  ? new Uint8Array(one, s.at - from, s.size)
                  : new Uint8Array(await f.blob.slice(s.at, s.at + s.size).arrayBuffer());
              if (!this.dec || this.closed) break;
              this.dec.decode(
                new W.EncodedVideoChunk({
                  type: s.key ? 'key' : 'delta',
                  timestamp: Math.round(s.time * 1e6),
                  data,
                })
              );
              this.flight++;
              this.next++;
            }
          }
          await new Promise(ok => setTimeout(ok, 1));
          if (this.closed) break;
          if (kept.has(f.ref + '#' + i)) {
            seenHere.add(i);
            continue;
          }
          if (this.gap(seenHere) !== i) continue;
          // everything it needs has been handed over: what the decoder still holds is asked for, and it begins again after
          if (this.next >= to || stuck > 40) {
            if (this.dec) await this.dec.flush().catch(() => {});
            if (this.closed) break;
            this.next = -1;
            if (kept.has(f.ref + '#' + i)) {
              seenHere.add(i);
            } else if (++f.holes > 3) {
              f.trouble = 'A picture in it could not be read';
            }
          }
        }
      } catch (e) {
        this.closeDec();
        if (!this.closed && ++f.falls > 3) f.trouble = String((e && /** @type {any} */ (e).message) || e);
      }
      this.busy = false;
      reclaimDecoders(null, READERS);
      wakeDecoderWaiters();
      if (this.closed) return;
      if (f.trouble) return void f.fallBack();
      // (one place in a film may be asked for two pictures, now and a moment ago: the one it was called away from is still owed)
      if (this.gap() < 0) {
        const owed = f.owed();
        if (owed < 0) {
          f.falls = 0;
          this.armIdle();
          return;
        }
        this.lo = owed;
        this.hi = owed;
      }
      this.run();
    }
    close() {
      this.closed = true;
      if (this.idleTimer) {
        clearTimeout(this.idleTimer);
        this.idleTimer = null;
      }
      this.closeDec();
      allReaders.delete(this);
      this.film.readers.delete(this.who);
    }
  }

  class Film {
    /** @param {string} ref @param {FilmCard} card */
    constructor(ref, card) {
      this.ref = ref;
      this.card = card;
      this.state = 'opening';
      this.trouble = '';
      this.holes = 0;
      this.falls = 0;
      this.w = card.w || 640;
      this.h = card.h || 360;
      this.fps = card.fps || 30;
      this.secs = card.secs || 1;
      this.count = card.frames || Math.max(1, Math.round(this.secs * this.fps));
      /** @type {any} */ this.mp4 = null;
      /** @type {any} */ this.blob = null;
      /** @type {any[]} the frames as they are coded */ this.codes = [];
      /** @type {Int32Array | number[]} where among them each frame shown is */ this.place = [];
      /** @type {Float64Array | number[]} when each is shown */ this.times = [];
      /** @type {Map<string, Reader>} */ this.readers = new Map();
      /** @type {any} */ this.el = null;
      /** @type {string} */ this.blobUrl = '';
      /** @type {Promise<void> | null} */ this.opening = null;
      /** @type {(() => void) | null} */ this.cancelVideo = null;
      this.gen = 0;
      /** @type {[number, (s: Shot | null) => void][]} */ this.waiting = [];
      this.moving = false;
      /** @type {Set<number>} the pictures a still waits for */ this.stills = new Set();
      this.opened = this.startOpen();
    }
    startOpen() {
      const g = this.gen;
      this.state = 'opening';
      return this.open(g).catch(e => {
        if (this.gen !== g) return;
        this.state = 'lost';
        this.trouble = String((e && e.message) || e);
        this.settle();
        told();
      });
    }
    /** @param {number} g generation token invalidated by close() */
    async open(g) {
      this.blob = await bytesOf(this.ref, this.card);
      if (this.gen !== g) return;
      try {
        if (typeof W.VideoDecoder !== 'function') throw new Error('This browser has no decoder for a page');
        this.mp4 = await W.S88Mp4.read(this.blob);
        if (this.gen !== g) return;
        const m = this.mp4,
          ok = await W.VideoDecoder.isConfigSupported({
            codec: m.codec,
            codedWidth: m.w,
            codedHeight: m.h,
            ...(m.description ? { description: m.description } : {}),
          });
        if (this.gen !== g) return;
        if (!ok || !ok.supported) throw new Error('This browser does not read ' + m.codec);
        this.codes = m.samples;
        const vis = [];
        for (let i = 0; i < m.samples.length; i++) if (!m.samples[i].hidden) vis.push(i);
        vis.sort((a, b) => m.samples[a].time - m.samples[b].time);
        const n = vis.length;
        this.place = Int32Array.from(vis);
        const times = new Float64Array(n);
        for (let i = 0; i < n; i++) times[i] = m.samples[vis[i]].time;
        this.times = times;
        this.count = n;
        this.secs = m.secs;
        this.fps = this.count / Math.max(1 / 120, this.secs);
        [this.w, this.h] = m.turn % 2 ? [m.h, m.w] : [m.w, m.h];
        this.state = 'ready';
        this.settle();
      } catch (e) {
        if (this.gen !== g) return;
        this.trouble = String((e && /** @type {any} */ (e).message) || e);
        await this.plain(g);
      }
      if (this.gen === g) told();
    }
    /** the decoder cannot read it: a <video> goes on with it, for those who wait as well */
    async fallBack() {
      const g = this.gen;
      for (const r of [...this.readers.values()]) r.close();
      try {
        await this.plain(g);
      } catch (e) {
        if (this.gen !== g) return;
        this.state = 'lost';
        this.settle();
        return told();
      }
      if (this.gen === g && this.state === 'ready' && this.waiting.length) await this.seek(this.waiting[0][0]);
    }
    /** by a <video> instead: slower to move about in, but it reads all the browser can @param {number} [g] */
    async plain(g = this.gen) {
      if (this.gen !== g) return;
      if (this.opening) return this.opening;
      return (this.opening = this.openPlain(g));
    }
    /** @param {number} g */
    async openPlain(g) {
      if (this.gen !== g) return;
      if (typeof document === 'undefined') {
        throw new Error(this.trouble || 'This browser cannot read ' + (this.card.name || 'that film'));
      }
      if (!this.blob) {
        this.blob = await bytesOf(this.ref, this.card);
        if (this.gen !== g) return;
      }
      const v = (this.el = document.createElement('video'));
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      this.blobUrl = URL.createObjectURL(this.blob);
      v.src = this.blobUrl;
      try {
        await new Promise((ok, no) => {
          const tm = setTimeout(() => no(new Error('The film did not open. Try a shorter MP4 file')), 20000);
          const stop = () => {
            clearTimeout(tm);
            if (this.cancelVideo === stop) this.cancelVideo = null;
            ok(null);
          };
          this.cancelVideo = stop;
          v.onloadeddata = () => {
            clearTimeout(tm);
            if (this.cancelVideo === stop) this.cancelVideo = null;
            ok(null);
          };
          v.onerror = () => {
            clearTimeout(tm);
            if (this.cancelVideo === stop) this.cancelVideo = null;
            no(new Error('This browser cannot read ' + (this.card.name || 'that film')));
          };
        });
      } catch (e) {
        this.releaseVideo();
        throw e;
      }
      if (this.gen !== g) {
        this.releaseVideo();
        return;
      }
      if (!isFinite(v.duration)) {
        // (a recording a browser made does not say how long it is until its end is looked for)
        v.currentTime = 1e7;
        await new Promise(ok => {
          const tm = setTimeout(ok, 3000);
          const done = () => {
            clearTimeout(tm);
            v.ondurationchange = v.onseeked = null;
            if (this.cancelVideo === done) this.cancelVideo = null;
            ok(null);
          };
          this.cancelVideo = done;
          v.ondurationchange = v.onseeked = done;
        });
        if (this.gen !== g) {
          this.releaseVideo();
          return;
        }
        v.currentTime = 0;
      }
      this.secs = (isFinite(v.duration) && v.duration > 0 ? v.duration : this.secs) || 1;
      this.w = v.videoWidth || this.w;
      this.h = v.videoHeight || this.h;
      this.count = Math.max(1, Math.round(this.secs * this.fps));
      const times = new Float64Array(this.count);
      for (let i = 0; i < this.count; i++) times[i] = i / this.fps;
      this.times = times;
      this.state = 'ready';
      this.settle();
    }
    releaseVideo() {
      const cancel = this.cancelVideo;
      this.cancelVideo = null;
      if (cancel) cancel();
      if (this.blobUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
        URL.revokeObjectURL(this.blobUrl);
        this.blobUrl = '';
      }
      if (this.el) {
        try {
          this.el.onloadeddata = this.el.onerror = this.el.onseeked = this.el.ondurationchange = null;
          this.el.removeAttribute('src');
          this.el.load();
        } catch (_) {}
        this.el = null;
      }
      this.opening = null;
    }
    /** Close all decoders and video elements owned by this film and settle pending waiters. */
    close() {
      this.gen++;
      if (this.state === 'opening') this.state = 'closed';
      for (const r of [...this.readers.values()]) r.close();
      this.releaseVideo();
      const waiters = this.waiting.splice(0);
      for (const [, ok] of waiters) ok(null);
      this.stills.clear();
      wakeDecoderWaiters();
    }
    /** the key frame a coded frame leans on @param {number} code */
    keyOf(code) {
      while (code > 0 && !this.codes[code].key) code--;
      return code;
    }
    /** the highest visible frame index strictly before an exclusive source end time @param {number} [end] */
    limitAt(end) {
      const n = this.count;
      if (n <= 1) return 0;
      const EPS = 1e-6;
      if (end == null) return n - 1;
      if (!this.times.length) return Math.max(0, Math.min(n - 1, Math.ceil(end * this.fps - EPS) - 1));
      let lo = 0,
        hi = n - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (this.times[mid] < end - EPS) lo = mid;
        else hi = mid - 1;
      }
      return lo;
    }
    /** the frame shown at a time, strictly before exclusive end when given @param {number} t @param {number} [end] */
    indexAt(t, end) {
      const n = this.count;
      if (n <= 1) return 0;
      const EPS = 1e-6;
      const lim = this.limitAt(end);
      if (!this.times.length) return Math.max(0, Math.min(lim, Math.floor(t * this.fps + EPS)));
      let lo = 0,
        hi = lim;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (this.times[mid] <= t + EPS) lo = mid;
        else hi = mid - 1;
      }
      return lo;
    }
    /** @param {number} i */
    isWanted(i) {
      if (this.stills.has(i)) return true;
      for (const [w] of this.waiting) if (w === i) return true;
      return false;
    }
    /** @param {number} i @param {any} frame */
    take(i, frame) {
      const m = this.mp4,
        el = this.el;
      const w = el ? this.w : frame.displayWidth || m.w,
        h = el ? this.h : frame.displayHeight || m.h;
      const shot = { ...upright(frame, w, h, el ? 0 : m.turn), i };
      keep(this.ref + '#' + i, shot);
      this.settle();
      if (this.stills.delete(i)) told();
    }
    /** a picture that is waited for and is not here, or -1 */
    owed() {
      for (const [i] of this.waiting) if (!kept.has(this.ref + '#' + i)) return i;
      return -1;
    }
    /** those who wait for a picture that is here now are given it */
    settle() {
      const lost = this.state === 'lost';
      this.waiting = this.waiting.filter(([i, ok]) => {
        const x = kept.get(this.ref + '#' + i);
        if (!x && !lost) return true;
        ok(x ? x.shot : null);
        return false;
      });
      if (!this.waiting.length) wakeDecoderWaiters();
    }
    /** the one who asks has a place in the film of its own, so two cuts of one film do not pull it about
     * @param {string} who */
    reader(who) {
      let r = this.readers.get(who);
      if (!r) {
        reclaimDecoders(null, Math.max(0, READERS - 1));
        r = new Reader(this, who);
        this.readers.set(who, r);
      }
      return r;
    }
    /** @param {number} i @param {number} dir which way it is going @param {string} who */
    send(i, dir, who) {
      if (this.state !== 'ready') return;
      if (this.el) return void this.seek(i);
      if (!this.mp4) {
        const g = this.gen;
        this.plain(g).then(() => {
          if (this.gen === g && this.el) this.seek(i);
        }).catch(() => {});
        return;
      }
      // Bound lookahead window to fit comfortably inside the current frame cache budget.
      const k = Math.min(1, LONGEST / Math.max(1, this.w, this.h));
      const estBytes = Math.max(1, Math.round(this.w * k) * Math.round(this.h * k) * 4);
      const maxWin = Math.max(1, Math.min(AHEAD, Math.floor((BYTES * 0.45) / estBytes) - 1));
      const lo = dir < 0 ? Math.max(0, i - maxWin) : i,
        hi = dir < 0 ? i : Math.min(this.count - 1, i + maxWin);
      this.reader(who).want(lo, dir === 0 ? i : hi);
    }
    /** a <video> moved to the last frame asked for @param {number} i */
    async seek(i) {
      this.target = i;
      if (this.moving) return;
      this.moving = true;
      const g = this.gen;
      while (this.target != null && this.el && this.gen === g) {
        const k = /** @type {number} */ (this.waiting.length ? this.waiting[0][0] : this.target);
        if (!this.waiting.length || k === this.target) this.target = undefined;
        if (kept.has(this.ref + '#' + k)) {
          this.settle();
          continue;
        }
        const v = this.el;
        const wantT = Math.max(0, Math.min(Math.max(0, this.secs - 0.001), (k + 0.5) / this.fps));
        // Seeking to the already-current time does not fire 'seeked' in browsers; capture directly.
        if (!(Math.abs(v.currentTime - wantT) < 1e-4 && v.readyState >= 2)) {
          await new Promise(ok => {
            const tm = setTimeout(() => {
              v.onseeked = null;
              if (this.cancelVideo === done) this.cancelVideo = null;
              ok(null);
            }, 3000);
            const done = () => {
              clearTimeout(tm);
              v.onseeked = null;
              if (this.cancelVideo === done) this.cancelVideo = null;
              ok(null);
            };
            this.cancelVideo = done;
            v.onseeked = done;
            v.currentTime = wantT;
          });
        }
        if (this.el && this.gen === g) this.take(k, v);
        if (this.waiting.length) this.target = this.waiting[0][0];
      }
      this.moving = false;
    }
    /** the picture at a time, or the nearest there is; the right one is sent for. dir: the way it is playing
     * @param {number} t @param {number} [dir] @param {string} [who] @param {number} [end] @returns {Shot | null} */
    at(t, dir = 1, who = '', end) {
      if (this.state === 'closed') this.opened = this.startOpen();
      const lim = this.limitAt(end),
        i = this.indexAt(t, end),
        x = kept.get(this.ref + '#' + i);
      stats.shown++;
      if (x) {
        x.seen = ++tick;
        const on = i + dir * 4;
        if (dir && on >= 0 && on <= lim && !kept.has(this.ref + '#' + on)) this.send(i, dir, who);
        return x.shot;
      }
      stats.late++;
      this.send(i, dir, who);
      for (let k = 1; k <= lim && k < 90; k++) {
        const near =
          kept.get(this.ref + '#' + (i - k)) || (i + k <= lim ? kept.get(this.ref + '#' + (i + k)) : null);
        if (!near) continue;
        near.seen = ++tick;
        return near.shot;
      }
      return null;
    }
    /** is the very picture at this time here? asks for it when it is not @param {number} t @param {number} [end] */
    has(t, end) {
      if (this.state === 'closed') this.opened = this.startOpen();
      const i = this.indexAt(t, end),
        key = this.ref + '#' + i,
        here = this.state === 'lost' || kept.has(key);
      if (exactDepth > 0 && this.state !== 'lost') pinnedKeys.add(key);
      if (!here) {
        this.stills.add(i);
        this.send(i, 0, 'still');
      }
      return here;
    }
    /** the very picture at a time, waited for. null: the film is not here, or cannot be read
     * @param {number} t @param {number} [dir] @param {string} [who] @param {number} [end] @returns {Promise<Shot | null>} */
    async exact(t, dir = 1, who = 'exact', end) {
      if (this.state === 'closed') this.opened = this.startOpen();
      await this.opened;
      if (this.state !== 'ready') return null;
      const i = this.indexAt(t, end),
        key = this.ref + '#' + i,
        x = kept.get(key);
      if (exactDepth > 0) pinnedKeys.add(key);
      if (x) {
        x.seen = ++tick;
        return x.shot;
      }
      return new Promise(ok => {
        this.waiting.push([i, ok]);
        this.send(i, dir, who);
      });
    }
  }

  // ======================================================================= which film
  /** @type {FilmCard[]} */
  let list = [];
  /** @type {Promise<FilmCard[]> | null} */
  let asked = null;
  /** @type {Map<string, FilmCard>} */
  const own = new Map();
  /** @type {Map<string, { card: FilmCard, blob: Blob }>} in-memory blobs during validation or when IDB refuses room */
  const memBlobs = new Map();
  /** @type {Map<string, Film>} */
  const films = new Map();
  /** a clip as older songs name it: 'cat.png' is 'cat' @param {string} ref */
  const plainRef = ref => String(ref || 'cat').replace(/\.(png|mp4)$/, '');
  /** the library's cards, once they are here. Again if it failed */
  function library() {
    if (asked) return asked;
    asked = fetch('clips/index.json')
      .then(r => {
        if (!r.ok) throw new Error('The clips did not load');
        return r.json();
      })
      .then(l => (list = l));
    asked.catch(() => {
      asked = null;
    });
    return asked;
  }
  /** @param {string} ref @returns {FilmCard | undefined} */
  const cardOf = ref =>
    ref.startsWith('own:') ? own.get(ref.slice(4)) : list.find(c => c.id === plainRef(ref));

  /** the film's file: the library's from where the page is, a person's from this browser
   * @param {string} ref @param {FilmCard} card @returns {Promise<Blob>} */
  async function bytesOf(ref, card) {
    if (ref.startsWith('own:')) {
      const id = ref.slice(4);
      const mem = memBlobs.get(id);
      if (mem) {
        Object.assign(card, mem.card);
        return mem.blob;
      }
      const x = await tx('readonly', s => s.get(id));
      if (!x) throw new Error('Missing film in this browser. Drop the file in again');
      Object.assign(card, x.card);
      own.set(card.id, card);
      return x.blob;
    }
    if (!list.length) await library();
    const c = cardOf(ref);
    if (!c || !c.file) throw new Error('There is no clip called ' + ref);
    Object.assign(card, c);
    const r = await fetch('clips/' + c.file);
    if (!r.ok) throw new Error(c.name + ' did not load');
    return await r.blob();
  }
  /** a film by the name a song has for it, opened the first time @param {string} ref */
  function film(ref) {
    if (/^(?:scope|synth):\d+$/.test(ref)) {
      const play = (/** @type {number} */ secs) =>
        W.S88Footage.synth?.(+ref.slice(6), secs) || null;
      return /** @type {any} */ ({
        state: 'ready', secs: 0, card: { id: ref, name: ref, fps: 25 },
        has: () => true, at: play, exact: async (/** @type {number} */ t) => play(t)
      });
    }
    if (/^camera:/.test(ref || '')) return W.S88Footage.cameraFilm(ref); // (what a camera in the room films, drawn when it is asked for: ui/room/camera-film.js)
    const name = ref && ref.startsWith('own:') ? ref : plainRef(ref);
    let f = films.get(name);
    if (!f) {
      f = new Film(name, {
        ...(cardOf(name) || { id: name.replace(/^own:/, ''), name: '', w: 0, h: 0, fps: 0, secs: 0 }),
      });
      films.set(name, f);
    }
    return f;
  }

  // ======================================================================= a person's own
  const QUOTA_MSG = 'Not enough browser storage for this film. Remove older films or use a smaller file.';
  /** @param {any} err */
  function isQuotaError(err) {
    if (!err) return false;
    const name = String(err.name || '');
    const msg = String(err.message || err);
    return (
      name === 'QuotaExceededError' ||
      name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014 ||
      /quota|storage|room|space/i.test(msg)
    );
  }
  /** @type {Promise<IDBDatabase> | null} */
  let dbp = null;
  const db = () =>
    dbp ||
    (dbp = new Promise((ok, no) => {
      if (typeof indexedDB === 'undefined') {
        dbp = null;
        return no(new Error(QUOTA_MSG));
      }
      const r = indexedDB.open('stellate88_footage', 1);
      r.onupgradeneeded = () => {
        if (!r.result.objectStoreNames.contains('films')) {
          r.result.createObjectStore('films', { keyPath: 'id' });
        }
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => {
        dbp = null;
        no(isQuotaError(r.error) ? new Error(QUOTA_MSG) : r.error || new Error(QUOTA_MSG));
      };
    }));
  /** @param {IDBTransactionMode} mode @param {(s: IDBObjectStore) => IDBRequest} fn @returns {Promise<any>} */
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((ok, no) => {
      const t = d.transaction('films', mode),
        r = fn(t.objectStore('films'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => {
        const err = t.error || r.error;
        no(isQuotaError(err) ? new Error(QUOTA_MSG) : err || new Error(QUOTA_MSG));
      };
    });
  }
  /** a film's name for good, from what is in it: its length, and its first and last megabytes @param {Blob} blob */
  async function nameOf(blob) {
    const ends = new Blob([
      String(blob.size),
      blob.slice(0, 1 << 20),
      blob.slice(Math.max(0, blob.size - (1 << 20))),
    ]);
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', await ends.arrayBuffer()));
    return Array.from(d.slice(0, 8), n => n.toString(16).padStart(2, '0')).join('');
  }
  /** a film from a file, a drag or the camera roll: validated first, then kept in IndexedDB.
   * Throws in plain words when it cannot be read. session: true when this browser will not keep it past the page.
   * @param {Blob} blob @param {string} [title] @returns {Promise<FilmCard & { ref: string }>} */
  async function add(blob, title) {
    const id = await nameOf(blob),
      had = own.get(id),
      ref = 'own:' + id;
    if (had && films.get(ref)?.state === 'ready') return { ...had, ref };
    const name =
      String(title || /** @type {any} */ (blob).name || 'Film')
        .replace(/\.[^.]*$/, '')
        .slice(0, 28) || 'Film';
    /** @type {FilmCard} */
    const card = {
      id,
      name,
      w: 0,
      h: 0,
      fps: 30,
      secs: 0,
      type: blob.type || 'video/mp4',
      size: blob.size,
      made: Date.now(),
    };
    // Validate in memory before touching IndexedDB so bad files never waste storage or trigger quota errors.
    memBlobs.set(id, { card, blob });
    films.get(ref)?.close();
    films.delete(ref);
    const f = film(ref);
    await f.opened;
    if (f.state === 'lost') {
      const why = f.trouble || 'This browser cannot read that film';
      memBlobs.delete(id);
      f.close();
      films.delete(ref);
      own.delete(id);
      throw new Error(why);
    }
    Object.assign(card, {
      w: f.w,
      h: f.h,
      fps: Math.round(f.fps * 1000) / 1000,
      frames: f.count,
      secs: f.secs,
    });
    // (a film read by a <video> does not say whether it has a sound: it is looked for when it is asked for)
    card.sound = f.mp4 ? f.mp4.sound : true;
    try {
      await tx('readwrite', s => s.put({ id, card, blob }));
      memBlobs.delete(id);
    } catch {
      // A private window keeps no films, and a full one no more. It is held here while the page is open, so that the person
      // can go on, and it goes along in the song's file. session: whoever asked says so
      card.session = true;
    }
    own.set(id, card);
    f.card = card;
    return { ...card, ref };
  }
  /** Remove a stored film from this browser, freeing its storage and closing its decoders.
   * @param {string} idOrRef */
  async function remove(idOrRef) {
    const id = String(idOrRef || '').replace(/^own:/, '');
    const ref = 'own:' + id;
    const f = films.get(ref);
    if (f) {
      f.close();
      films.delete(ref);
    }
    dropFilm(ref);
    own.delete(id);
    memBlobs.delete(id);
    await tx('readwrite', s => s.delete(id)).catch(() => {});
  }
  /** Storage used by stored films and browser quota estimate. */
  async function usage() {
    const items = await mine();
    const bytes = items.reduce((sum, c) => sum + (Number(c.size) || 0), 0);
    let quota = 0,
      used = 0;
    try {
      if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        quota = est.quota || 0;
        used = est.usage || 0;
      }
    } catch (_) {}
    return {
      count: items.length,
      bytes,
      quota,
      available: quota > used ? quota - used : 0,
    };
  }
  /** the films brought into this browser, the newest first @returns {Promise<FilmCard[]>} */
  async function mine() {
    try {
      for (const x of await tx('readonly', s => s.getAll())) if (!own.has(x.id)) own.set(x.id, x.card);
    } catch {
      /* (nothing is kept here) */
    }
    return [...own.values()].sort((a, b) => (b.made || 0) - (a.made || 0));
  }
  /** a film's file, for its sound @param {string} ref */
  const blobOf = async ref => {
    const f = film(ref);
    await f.opened;
    return /** @type {Blob} */ (f.blob);
  };
  /** the person's films a song shows @param {any} song */
  function idsOf(song) {
    const out = new Set();
    const seen =
      JSON.stringify([
        song && song.film, song?.optics?.raster, song?.videoLab,
        (song?.tracks || []).filter((/** @type {any} */ t) => t.host?.id === 'tabletop')
          .map((/** @type {any} */ t) => t.host.state.things.map((/** @type {any} */ o) => o.video)),
        ((song && song.scenes) || []).map((/** @type {any} */ s) => s.picture),
        ((song && song.sections) || []).map((/** @type {any} */ s) => s.picture),
      ]) || '';
    for (const m of seen.matchAll(/"(?:clip:)?own:([0-9a-f]{16})"/g)) out.add(m[1]);
    return /** @type {string[]} */ ([...out]);
  }
  const b64 = async (/** @type {Blob} */ b) => {
    const u = new Uint8Array(await b.arrayBuffer());
    let s = '';
    for (let i = 0; i < u.length; i += 32766) s += btoa(String.fromCharCode(...u.subarray(i, i + 32766)));
    return s;
  };
  /** a song for a file, with the films it shows in it @param {any} song */
  async function pack(song) {
    const ids = idsOf(song),
      out = [];
    let size = 0;
    for (const id of ids) {
      const x =
        memBlobs.get(id) || (await tx('readonly', s => s.get(id)).catch(() => null));
      if (!x) continue; // (not here: the song goes without it, and says so where it is shown)
      size += x.blob.size;
      if (size > FILE_MOST)
        throw new Error(
          'The films are too large for one song file (300 MB). Keep them beside it, and bring them in again'
        );
      out.push({ card: x.card, data: await b64(x.blob) });
    }
    return out.length ? { ...song, footage: out } : song;
  }
  /** a song from a file: the films in it kept here (falls back to session memory if browser refuses room)
   * @param {any} song */
  async function unpack(song) {
    if (!song || !Array.isArray(song.footage)) return song;
    const { footage, ...rest } = song;
    let refused = false;
    for (const x of footage) {
      if (!x || !x.card || !/^[0-9a-f]{16}$/.test(x.card.id) || typeof x.data !== 'string') continue;
      const r = await fetch(
        'data:' + (/^video\/[\w.+-]+$/.test(x.card.type) ? x.card.type : 'video/mp4') + ';base64,' + x.data
      );
      const blob = await r.blob();
      if ((await nameOf(blob)) !== x.card.id) continue;
      try {
        await tx('readwrite', s => s.put({ id: x.card.id, card: x.card, blob }));
        memBlobs.delete(x.card.id);
      } catch (_) {
        // Keep in session memory so the song still opens, and tell the user why it will not survive reload.
        memBlobs.set(x.card.id, { card: x.card, blob });
        refused = true;
      }
      own.set(x.card.id, x.card);
      films.get('own:' + x.card.id)?.close();
      films.delete('own:' + x.card.id);
    }
    if (refused && W.S88Host && typeof W.S88Host.say === 'function') {
      W.S88Host.say(
        'Browser storage is full: these films play now, but will not stay after a reload. Remove older films or keep the song file.'
      );
    }
    return rest;
  }
  /** Close decoders for one film or all open films. @param {string} [ref] */
  function close(ref) {
    if (ref) {
      const name = ref.startsWith('own:') ? ref : plainRef(ref);
      films.get(name)?.close();
      return;
    }
    for (const f of films.values()) f.close();
  }
  /** the time in a film that a clip shows, and which way it is going. sec, beat: how long it has been there.
   * end is the exclusive upper bound of the clip's source range, enforced by footage.indexAt(t, end).
   * @param {any} obj @param {number} secs @param {number} sec @param {number} beat
   * @returns {{ at: number, dir: number, end: number } | null} null: it has ended */
  function clipTime(obj, secs, sec, beat) {
    const to = obj.to > (obj.from || 0) ? Math.min(obj.to, secs) : secs, from = Math.min(obj.from || 0, Math.max(0, to - 0.02));
    const span = Math.max(0.02, to - from);
    // (skip: what a cut before it has shown already, or a slip, in seconds of the film; skipB: beats skipped when fitted)
    const gone = (obj.fit > 0 ? (beat + (obj.skipB || 0)) / obj.fit * span : sec * (obj.rate || 1)) + (obj.skip || 0);
    // (pulled out past its beginning, a film that goes round has its end there, and one that does not has its first picture)
    const round = obj.loop === 'PING' ? span * 2 : span, turns = obj.loop === 'LOOP' || obj.loop === 'PING';
    let on = gone >= 0 ? gone : turns ? ((gone % round) + round) % round : 0, dir = 1;
    if (on >= span) {
      if (obj.loop === 'ONCE') return null;
      if (obj.loop === 'HOLD') on = span;
      else if (obj.loop === 'PING') {
        on %= span * 2;
        if (on >= span) {
          on = span * 2 - on;
          dir = -1;
        }
      } else on %= span;
    }
    on = Math.min(on, span);
    return obj.rev ? { at: from + span - on, dir: -dir, end: to } : { at: from + on, dir, end: to };
  }
  root.S88Footage = {
    library,
    cards: () => list,
    card: cardOf,
    film,
    add,
    remove,
    usage,
    mine,
    blobOf,
    idsOf,
    pack,
    unpack,
    close,
    beginExact,
    endExact,
    plainRef,
    clipTime,
    stats,
    /** (the tests: how much is kept) @param {number} n */
    room: n => {
      BYTES = n;
    },
    /** (the tests: max simultaneous decoders) @param {number} n */
    maxDecoders: n => {
      READERS = Math.max(1, n | 0);
      reclaimDecoders(null, READERS);
    },
    /** (the tests: reset cached films & DB handle) */
    _reset: () => {
      exactDepth = 0;
      pinnedKeys.clear();
      close();
      for (const k of [...kept.keys()]) drop(k);
      films.clear();
      own.clear();
      memBlobs.clear();
      list = [];
      asked = null;
      dbp = null;
      Object.assign(stats, {
        decoded: 0,
        kept: 0,
        bytes: 0,
        resets: 0,
        late: 0,
        shown: 0,
        openDecoders: 0,
        peakDecoders: 0,
        closedDecoders: 0,
        reusedDecoders: 0,
      });
    },
  };
  // (a song kept or saved as a disk takes its own films with it: os/core/lib.js)
  if (W.S88L) Object.assign(W.S88L, { filmsIn: pack, filmsOut: unpack });
})(/** @type {any} */ (typeof window !== 'undefined' ? window : globalThis));
