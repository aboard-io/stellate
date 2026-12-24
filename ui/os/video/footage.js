// STELLATE 88 system software: footage. A film's pictures by their time: the library's clips (ui/clips/index.json) and
// the films a person brings in. A picture is asked for with at(), which never waits: it gives the nearest there is and
// sends for the right one, and the ones after it. exact() waits for the very one, which is what an export asks.
// - Frames come from the browser's VideoDecoder, by the file's own tables (os/video/mp4.js). A file it cannot read, or a
//   browser with no decoder, goes through a <video>, moved to each time.
// - What was decoded is kept while there is room (BYTES), the least lately seen going first. Decoding is off the page's
//   thread, and nothing here is on the sound's.
// - A person's film is kept in this browser (IndexedDB) by what is in it, and a song names it by that: 'own:1f3a…'. A song
//   saved as a file takes it along. Defines window.S88Footage. In the headless host there is a list and no pictures.
(function () {
  'use strict';
  const W = /** @type {any} */ (window);
  /** @typedef {{ image: any, w: number, h: number, i: number }} Shot a picture, as it is shown */
  /** @typedef {{ id: string, name: string, file?: string, poster?: string, w: number, h: number, fps: number,
   *   frames?: number, secs: number, sound?: boolean, type?: string, size?: number, made?: number }} FilmCard */
  const small =
    typeof navigator !== 'undefined' &&
    (/** @type {any} */ (navigator).deviceMemory <= 4 ||
      /iPhone|iPad|Android/.test(navigator.userAgent || ''));
  const LONGEST = 1280,
    AHEAD = 10,
    FLIGHT = 24,
    READERS = small ? 3 : 6,
    FILE_MOST = 300 << 20;
  let BYTES = (small ? 72 : 224) << 20;
  /** (what is asked for in one drawing is not thrown out by that drawing) */
  let tick = 0;
  const stats = { decoded: 0, kept: 0, bytes: 0, resets: 0, late: 0, shown: 0 };

  // ======================================================================= what is kept
  /** @type {Map<string, { shot: Shot, seen: number, bytes: number }>} */
  const kept = new Map();
  function keep(/** @type {string} */ key, /** @type {Shot} */ shot) {
    const was = kept.get(key);
    if (was) drop(key);
    const bytes = shot.w * shot.h * 4;
    kept.set(key, { shot, seen: ++tick, bytes });
    stats.bytes += bytes;
    while (stats.bytes > BYTES && kept.size > 2) {
      let old = '',
        age = Infinity;
      for (const [k, x] of kept) {
        if (x.seen >= age) continue;
        age = x.seen;
        old = k;
      }
      if (old === key) break;
      drop(old);
    }
    stats.kept = kept.size;
  }
  function drop(/** @type {string} */ key) {
    const x = kept.get(key);
    if (!x) return;
    stats.bytes -= x.bytes;
    kept.delete(key);
    if (x.shot.image.close) x.shot.image.close();
  }
  const told = () => {
    if (typeof CustomEvent === 'function') window.dispatchEvent(new CustomEvent('video-picture'));
  };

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
    /** @param {Film} film */
    constructor(film) {
      this.film = film;
      this.used = 0;
      /** @type {any} */ this.dec = null;
      this.next = -1; // (the next frame to hand it, in the order they are coded)
      this.flight = 0;
      this.lo = 0;
      this.hi = -1;
      this.busy = false;
    }
    /** frames lo to hi, by the order they are shown, wanted now @param {number} lo @param {number} hi */
    want(lo, hi) {
      this.used = ++tick;
      this.lo = lo;
      this.hi = hi;
      if (!this.busy) this.run();
    }
    reset() {
      if (this.dec && this.dec.state !== 'closed') this.dec.close();
      const f = this.film,
        m = /** @type {any} */ (f.mp4);
      stats.resets++;
      this.flight = 0;
      this.dec = new W.VideoDecoder({
        output: (/** @type {any} */ x) => {
          this.flight--;
          stats.decoded++;
          const i = f.indexAt(x.timestamp / 1e6);
          try {
            if (i >= this.lo && i <= this.hi && !kept.has(f.ref + '#' + i)) f.take(i, x);
          } finally {
            x.close();
          }
        },
        error: (/** @type {any} */ e) => {
          // (a browser takes a decoder back when nothing has used it for a while: it is only begun again. One that fails
          // over and over is a film it cannot read)
          this.dec = null;
          this.next = -1;
          this.flight = 0;
          if (!(e && e.name === 'QuotaExceededError') && ++f.falls > 3) f.trouble = String((e && e.message) || e);
        },
      });
      this.dec.configure({
        codec: m.codec,
        codedWidth: m.w,
        codedHeight: m.h,
        optimizeForLatency: true,
        ...(m.description ? { description: m.description } : {}),
      });
    }
    /** the first frame of lo to hi that is not kept, or -1 */
    gap() {
      for (let i = this.lo; i <= this.hi; i++) if (!kept.has(this.film.ref + '#' + i)) return i;
      return -1;
    }
    async run() {
      this.busy = true;
      const f = this.film,
        codes = f.codes,
        at = f.place;
      let stuck = 0;
      try {
        for (let i = this.gap(); i >= 0 && !f.trouble; i = this.gap()) {
          const code = at[i],
            key = f.keyOf(code);
          // go on from where it is when the frame is ahead and no key frame stands nearer; else begin at the key before
          if (!this.dec || this.next < 0 || (code < this.next && !this.flight) || this.next < key) {
            this.reset();
            this.next = key;
            stuck = 0;
          } else if (code < this.next) stuck++;
          const to = Math.min(codes.length, Math.max(at[this.hi], code) + 1);
          const run = codes.slice(this.next, Math.min(to, this.next + 12));
          if (run.length && this.flight < FLIGHT) {
            const from = run[0].at,
              last = run[run.length - 1],
              end = last.at + last.size;
            // (one read for the run when its frames lie together, as they do but for the sound between them)
            const one =
              end - from < 24 << 20 && end > from ? await f.blob.slice(from, end).arrayBuffer() : null;
            for (const s of run) {
              const data =
                one && s.at >= from && s.at + s.size <= end
                  ? new Uint8Array(one, s.at - from, s.size)
                  : new Uint8Array(await f.blob.slice(s.at, s.at + s.size).arrayBuffer());
              if (!this.dec) break;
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
          if (this.gap() !== i) continue;
          // everything it needs has been handed over: what the decoder still holds is asked for, and it begins again after
          if (this.next >= to || stuck > 40) {
            if (this.dec) await this.dec.flush().catch(() => {});
            this.next = -1;
            if (this.gap() === i && ++f.holes > 3) f.trouble = 'A picture in it could not be read';
          }
        }
      } catch (e) {
        this.dec = null;
        this.next = -1;
        if (++f.falls > 3) f.trouble = String((e && /** @type {any} */ (e).message) || e);
      }
      this.busy = false;
      if (f.trouble) return void f.fallBack();
      // (one place in a film may be asked for two pictures, now and a moment ago: the one it was called away from is still owed)
      if (this.gap() < 0) {
        const owed = f.owed();
        if (owed < 0) return void (f.falls = 0);
        this.lo = owed;
        this.hi = owed;
      }
      this.run();
    }
    close() {
      if (this.dec && this.dec.state !== 'closed') this.dec.close();
      this.dec = null;
      this.next = -1;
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
      /** @type {number[]} where among them each frame shown is */ this.place = [];
      /** @type {number[]} when each is shown */ this.times = [];
      /** @type {Map<string, Reader>} */ this.readers = new Map();
      /** @type {any} */ this.el = null;
      /** @type {Promise<void> | null} */ this.opening = null;
      /** @type {[number, (s: Shot | null) => void][]} */ this.waiting = [];
      this.moving = false;
      /** @type {Set<number>} the pictures a still waits for */ this.stills = new Set();
      this.opened = this.open().catch(e => {
        this.state = 'lost';
        this.trouble = String((e && e.message) || e);
        this.settle();
        told();
      });
    }
    async open() {
      this.blob = await bytesOf(this.ref, this.card);
      try {
        if (typeof W.VideoDecoder !== 'function') throw new Error('This browser has no decoder for a page');
        this.mp4 = await W.S88Mp4.read(this.blob);
        const m = this.mp4,
          ok = await W.VideoDecoder.isConfigSupported({
            codec: m.codec,
            codedWidth: m.w,
            codedHeight: m.h,
            ...(m.description ? { description: m.description } : {}),
          });
        if (!ok.supported) throw new Error('This browser does not read ' + m.codec);
        this.codes = m.samples;
        this.place = m.samples
          .map((/** @type {any} */ _, /** @type {number} */ i) => i)
          .sort(
            (/** @type {number} */ a, /** @type {number} */ b) => m.samples[a].time - m.samples[b].time
          );
        this.times = this.place.map(i => m.samples[i].time);
        this.count = this.times.length;
        this.secs = m.secs;
        this.fps = this.count / this.secs;
        [this.w, this.h] = m.turn % 2 ? [m.h, m.w] : [m.w, m.h];
        this.state = 'ready';
        this.settle();
      } catch (e) {
        this.trouble = String((e && /** @type {any} */ (e).message) || e);
        await this.plain();
      }
      told();
    }
    /** the decoder cannot read it: a <video> goes on with it, for those who wait as well */
    async fallBack() {
      try {
        await this.plain();
      } catch (e) {
        this.state = 'lost';
        this.settle();
        return told();
      }
      if (this.state === 'ready' && this.waiting.length) await this.seek(this.waiting[0][0]);
    }
    /** by a <video> instead: slower to move about in, but it reads all the browser can */
    async plain() {
      if (this.opening) return this.opening;
      return (this.opening = this.openPlain());
    }
    async openPlain() {
      const v = (this.el = document.createElement('video'));
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.src = URL.createObjectURL(this.blob);
      await new Promise((ok, no) => {
        v.onloadeddata = ok;
        v.onerror = () => no(new Error('This browser cannot read ' + (this.card.name || 'that film')));
        setTimeout(() => no(new Error('The film did not open')), 20000);
      });
      if (!isFinite(v.duration)) {
        // (a recording a browser made does not say how long it is until its end is looked for)
        v.currentTime = 1e7;
        await new Promise(ok => {
          v.ondurationchange = v.onseeked = ok;
        });
      }
      this.secs = v.duration || this.secs;
      this.w = v.videoWidth;
      this.h = v.videoHeight;
      this.count = Math.max(1, Math.round(this.secs * this.fps));
      this.times = Array.from({ length: this.count }, (_, i) => i / this.fps);
      this.state = 'ready';
      this.settle();
    }
    /** the key frame a coded frame leans on @param {number} code */
    keyOf(code) {
      while (code > 0 && !this.codes[code].key) code--;
      return code;
    }
    /** the frame shown at a time @param {number} t */
    indexAt(t) {
      const n = this.count;
      if (!this.times.length) return Math.max(0, Math.min(n - 1, Math.floor(t * this.fps + 1e-6)));
      let lo = 0,
        hi = n - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (this.times[mid] <= t + 1e-4) lo = mid;
        else hi = mid - 1;
      }
      return lo;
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
    }
    /** the one who asks has a place in the film of its own, so two cuts of one film do not pull it about
     * @param {string} who */
    reader(who) {
      let r = this.readers.get(who);
      if (!r) {
        r = new Reader(this);
        this.readers.set(who, r);
        if (this.readers.size > READERS) {
          const [name, old] = [...this.readers]
            .filter(x => x[1] !== r)
            .sort((a, b) => a[1].used - b[1].used)[0];
          if (!old.busy) {
            old.close();
            this.readers.delete(name);
          }
        }
      }
      return r;
    }
    /** @param {number} i @param {number} dir which way it is going @param {string} who */
    send(i, dir, who) {
      if (this.state !== 'ready') return;
      if (this.el) return void this.seek(i);
      const lo = dir < 0 ? Math.max(0, i - AHEAD) : i,
        hi = dir < 0 ? i : Math.min(this.count - 1, i + AHEAD);
      this.reader(who).want(lo, dir === 0 ? i : hi);
    }
    /** a <video> moved to the last frame asked for @param {number} i */
    async seek(i) {
      this.target = i;
      if (this.moving) return;
      this.moving = true;
      while (this.target != null) {
        const k = /** @type {number} */ (this.waiting.length ? this.waiting[0][0] : this.target);
        if (!this.waiting.length || k === this.target) this.target = undefined;
        if (kept.has(this.ref + '#' + k)) {
          this.settle();
          continue;
        }
        const v = this.el;
        await new Promise(ok => {
          v.onseeked = ok;
          v.currentTime = Math.min(this.secs - 0.001, (k + 0.5) / this.fps);
          setTimeout(ok, 3000);
        });
        this.take(k, v);
        if (this.waiting.length) this.target = this.waiting[0][0];
      }
      this.moving = false;
    }
    /** the picture at a time, or the nearest there is; the right one is sent for. dir: the way it is playing
     * @param {number} t @param {number} [dir] @param {string} [who] @returns {Shot | null} */
    at(t, dir = 1, who = '') {
      const i = this.indexAt(t),
        x = kept.get(this.ref + '#' + i);
      stats.shown++;
      if (x) {
        x.seen = ++tick;
        const on = i + dir * 4;
        if (dir && on >= 0 && on < this.count && !kept.has(this.ref + '#' + on)) this.send(i, dir, who);
        return x.shot;
      }
      stats.late++;
      this.send(i, dir, who);
      for (let k = 1; k < this.count && k < 90; k++) {
        const near = kept.get(this.ref + '#' + (i - k)) || kept.get(this.ref + '#' + (i + k));
        if (!near) continue;
        near.seen = ++tick;
        return near.shot;
      }
      return null;
    }
    /** is the very picture at this time here? asks for it when it is not @param {number} t */
    has(t) {
      const i = this.indexAt(t),
        here = this.state === 'lost' || kept.has(this.ref + '#' + i);
      if (!here) {
        this.stills.add(i);
        this.send(i, 0, 'still');
      }
      return here;
    }
    /** the very picture at a time, waited for. null: the film is not here, or cannot be read
     * @param {number} t @param {number} [dir] @param {string} [who] @returns {Promise<Shot | null>} */
    async exact(t, dir = 1, who = 'exact') {
      await this.opened;
      if (this.state === 'lost') return null;
      const i = this.indexAt(t),
        x = kept.get(this.ref + '#' + i);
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
      const x = await tx('readonly', s => s.get(ref.slice(4)));
      if (!x) throw new Error('This film is not in this browser');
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
  /** @type {Promise<IDBDatabase> | null} */
  let dbp = null;
  const db = () =>
    dbp ||
    (dbp = new Promise((ok, no) => {
      const r = indexedDB.open('stellate88_footage', 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('films', { keyPath: 'id' });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => {
        dbp = null;
        no(r.error || new Error('This browser keeps nothing'));
      };
    }));
  /** @param {IDBTransactionMode} mode @param {(s: IDBObjectStore) => IDBRequest} fn @returns {Promise<any>} */
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((ok, no) => {
      const t = d.transaction('films', mode),
        r = fn(t.objectStore('films'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => no(t.error || new Error('This browser is out of room for films'));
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
  /** a film from a file, a drag or the camera roll: kept here, and its card. Throws, in words, when it cannot be read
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
    await tx('readwrite', s => s.put({ id, card, blob }));
    films.delete(ref);
    const f = film(ref);
    await f.opened;
    if (f.state === 'lost') {
      const why = f.trouble;
      await tx('readwrite', s => s.delete(id));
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
    await tx('readwrite', s => s.put({ id, card, blob }));
    own.set(id, card);
    f.card = card;
    return { ...card, ref };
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
        song && song.film,
        ((song && song.scenes) || []).map((/** @type {any} */ s) => s.picture),
        ((song && song.sections) || []).map((/** @type {any} */ s) => s.picture),
      ]) || '';
    for (const m of seen.matchAll(/"own:([0-9a-f]{16})"/g)) out.add(m[1]);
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
      const x = await tx('readonly', s => s.get(id)).catch(() => null);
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
  /** a song from a file: the films in it kept here @param {any} song */
  async function unpack(song) {
    if (!song || !Array.isArray(song.footage)) return song;
    const { footage, ...rest } = song;
    for (const x of footage) {
      if (!x || !x.card || !/^[0-9a-f]{16}$/.test(x.card.id) || typeof x.data !== 'string') continue;
      const r = await fetch(
        'data:' + (/^video\/[\w.+-]+$/.test(x.card.type) ? x.card.type : 'video/mp4') + ';base64,' + x.data
      );
      const blob = await r.blob();
      if ((await nameOf(blob)) !== x.card.id) continue;
      await tx('readwrite', s => s.put({ id: x.card.id, card: x.card, blob }));
      own.set(x.card.id, x.card);
      films.delete('own:' + x.card.id);
    }
    return rest;
  }
  window.S88Footage = {
    library,
    cards: () => list,
    card: cardOf,
    film,
    add,
    mine,
    blobOf,
    idsOf,
    pack,
    unpack,
    plainRef,
    stats,
    /** (the tests: how much is kept) @param {number} n */
    room: n => {
      BYTES = n;
    },
  };
  // (a song kept or saved as a disk takes its own films with it: os/core/lib.js)
  if (W.S88L) Object.assign(W.S88L, { filmsIn: pack, filmsOut: unpack });
})();
