// STELLATE 88 system software: where the pictures are in an MP4 or a QuickTime file (ISO 14496-12), read from the file's
// own tables, so that a decoder can be handed exactly the frames a cut needs. Only the tables are read: a film of an hour
// stays on the disk. What it gives: the codec's name and its set-up bytes, the size as shown, the turn a phone wrote into
// it, and each frame's place, length, time and whether it stands alone. Defines window.S88Mp4.
(function () {
  'use strict';
  /** @typedef {{ at: number, size: number, dts: number, time: number, key: boolean }} Sample times in seconds */
  /** @typedef {{ codec: string, description?: Uint8Array, w: number, h: number, turn: number, secs: number, sound: boolean,
   *   samples: Sample[] }} Mp4 */
  /** a table no larger than this: more is not a table */
  const MOST = 64 << 20;
  const HOLDS = ['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts'];

  /** the boxes from a to b of some bytes @param {DataView} v @param {number} a @param {number} b */
  function* boxes(v, a, b) {
    while (a + 8 <= b) {
      let size = v.getUint32(a),
        head = 8;
      const name = String.fromCharCode(
        v.getUint8(a + 4),
        v.getUint8(a + 5),
        v.getUint8(a + 6),
        v.getUint8(a + 7)
      );
      if (size === 1 && a + 16 <= b) {
        size = v.getUint32(a + 8) * 4294967296 + v.getUint32(a + 12);
        head = 16;
      }
      if (size === 0) size = b - a;
      if (size < head) return;
      yield { name, from: a + head, to: Math.min(b, a + size), next: a + size };
      a += size;
    }
  }
  /** every box under one, by its name: the last of each @param {DataView} v @param {number} a @param {number} b */
  function under(v, a, b, out = /** @type {Record<string, { from: number, to: number }>} */ ({})) {
    for (const x of boxes(v, a, b)) {
      out[x.name] = x;
      if (HOLDS.includes(x.name)) under(v, x.from, x.to, out);
    }
    return out;
  }
  /** the film's tables, wherever in the file they are @param {Blob} file */
  async function tables(file) {
    let at = 0;
    while (at + 8 <= file.size) {
      const head = new DataView(await file.slice(at, at + 16).arrayBuffer());
      const [x] = boxes(head, 0, 16);
      if (!x) break;
      let size = head.getUint32(0);
      if (size === 1 && head.byteLength >= 16) size = head.getUint32(8) * 4294967296 + head.getUint32(12);
      if (size === 0) size = file.size - at;
      if (x.name === 'moov') {
        if (size > MOST) throw new Error('Its tables are too large');
        return new DataView(await file.slice(at, at + size).arrayBuffer());
      }
      if (size < 8) break;
      at += size;
    }
    throw new Error('It is not an MP4 or a QuickTime film');
  }
  const hex = (/** @type {number} */ n) => n.toString(16).padStart(2, '0');

  /** the codec as WebCodecs names it, with its set-up bytes @param {DataView} v @param {number} a @param {number} b */
  function codecOf(v, a, b) {
    const [entry] = boxes(v, a + 8, b);
    if (!entry) throw new Error('It names no codec');
    const w = v.getUint16(entry.from + 24),
      h = v.getUint16(entry.from + 26);
    /** @type {Record<string, { from: number, to: number }>} */
    const extra = {};
    for (const x of boxes(v, entry.from + 78, entry.to)) extra[x.name] = x;
    const bytes = (/** @type {{ from: number, to: number }} */ x) =>
      new Uint8Array(v.buffer.slice(x.from, x.to));
    if (extra.avcC) {
      const d = bytes(extra.avcC);
      return { codec: 'avc1.' + hex(d[1]) + hex(d[2]) + hex(d[3]), description: d, w, h };
    }
    if (extra.hvcC) {
      const d = bytes(extra.hvcC),
        dv = new DataView(d.buffer),
        space = ['', 'A', 'B', 'C'][d[1] >> 6];
      let flags = dv.getUint32(2),
        back = 0;
      for (let i = 0; i < 32; i++) {
        back = ((back << 1) | (flags & 1)) >>> 0;
        flags >>>= 1;
      }
      const held = [];
      for (let i = 6; i < 12; i++) held.push(d[i]);
      while (held.length && !held[held.length - 1]) held.pop();
      const codec =
        'hvc1.' +
        space +
        (d[1] & 31) +
        '.' +
        back.toString(16) +
        '.' +
        (d[1] & 32 ? 'H' : 'L') +
        d[12] +
        held.map(n => '.' + n.toString(16)).join('');
      return { codec, description: d, w, h };
    }
    if (extra.av1C) {
      const d = bytes(extra.av1C),
        deep = d[2] & 64 ? '10' : '08',
        tier = d[2] & 128 ? 'H' : 'M';
      return {
        codec: 'av01.' + (d[1] >> 5) + '.' + String(d[1] & 31).padStart(2, '0') + tier + '.' + deep,
        w,
        h,
      };
    }
    if (extra.vpcC) {
      const d = bytes(extra.vpcC),
        two = (/** @type {number} */ n) => String(n).padStart(2, '0');
      return { codec: 'vp09.' + two(d[4]) + '.' + two(d[5]) + '.' + two(d[6] >> 4), w, h };
    }
    throw new Error('Its codec, ' + entry.name + ', is not one read here');
  }
  /** each frame's place in the file, its times and whether it stands alone, in the order they are coded
   * @param {DataView} v @param {Record<string, { from: number, to: number }>} t @param {number} scale */
  function samplesOf(v, t, scale) {
    const whole = (/** @type {string} */ name) => (t[name] ? v.getUint32(t[name].from + 4) : 0);
    const fixed = whole('stsz'),
      n = t.stsz ? v.getUint32(t.stsz.from + 8) : 0;
    /** @type {Sample[]} */
    const out = [];
    let time = 0;
    for (let i = 0, a = t.stts.from + 8; i < whole('stts'); i++, a += 8) {
      const many = v.getUint32(a),
        step = v.getUint32(a + 4);
      for (let k = 0; k < many && out.length < n; k++) {
        const size = fixed || v.getUint32(t.stsz.from + 12 + out.length * 4);
        out.push({ at: 0, size, dts: time / scale, time: time / scale, key: !t.stss });
        time += step;
      }
    }
    for (let i = 0, k = 0, a = t.ctts ? t.ctts.from + 8 : 0; i < whole('ctts'); i++, a += 8) {
      const many = v.getUint32(a),
        late = v.getInt32(a + 4);
      for (let q = 0; q < many && k < out.length; q++) out[k++].time += late / scale;
    }
    for (let i = 0; i < whole('stss'); i++) {
      const s = out[v.getUint32(t.stss.from + 8 + i * 4) - 1];
      if (s) s.key = true;
    }
    const long = !!t.co64,
      place = long ? t.co64 : t.stco,
      runs = whole('stsc');
    const chunks = v.getUint32(place.from + 4);
    let k = 0,
      run = 0;
    for (let c = 1; c <= chunks; c++) {
      while (run + 1 < runs && v.getUint32(t.stsc.from + 8 + (run + 1) * 12) <= c) run++;
      const each = v.getUint32(t.stsc.from + 8 + run * 12 + 4),
        at = place.from + 8 + (c - 1) * (long ? 8 : 4);
      let from = long ? v.getUint32(at) * 4294967296 + v.getUint32(at + 4) : v.getUint32(at);
      for (let q = 0; q < each && k < out.length; q++) {
        out[k].at = from;
        from += out[k++].size;
      }
    }
    return out;
  }
  /** how far round a phone held it, in quarter turns, from the track's matrix
   * @param {DataView} v @param {{ from: number }} tkhd */
  function turnOf(v, tkhd) {
    const at = tkhd.from + (v.getUint8(tkhd.from) === 1 ? 52 : 40),
      a = v.getInt32(at),
      b = v.getInt32(at + 4);
    return ((Math.round(Math.atan2(b, a) / (Math.PI / 2)) % 4) + 4) % 4;
  }

  /** @param {Blob} file @returns {Promise<Mp4>} */
  async function read(file) {
    const v = await tables(file);
    /** @type {Mp4 | null} */
    let film = null;
    let sound = false;
    const [moov] = boxes(v, 0, v.byteLength);
    for (const x of boxes(v, moov.from, moov.to)) {
      if (x.name === 'mvex') throw new Error('It is written in pieces, which are read by the browser');
      if (x.name !== 'trak') continue;
      const t = under(v, x.from, x.to);
      if (!t.hdlr || !t.mdhd || !t.stsd) continue;
      const kind = String.fromCharCode(...new Uint8Array(v.buffer, t.hdlr.from + 8, 4));
      if (kind === 'soun') sound = true;
      if (kind !== 'vide' || film) continue;
      const scale = v.getUint32(t.mdhd.from + (v.getUint8(t.mdhd.from) === 1 ? 20 : 12)) || 1;
      const samples = samplesOf(v, t, scale);
      if (!samples.length) continue;
      // (the first frame shown is at nought, whatever the reordering of B frames or an edit list put before it)
      let first = Infinity,
        last = 0;
      for (const s of samples) first = Math.min(first, s.time);
      for (const s of samples) {
        s.time -= first;
        last = Math.max(last, s.time);
      }
      const step = samples.length > 1 ? last / (samples.length - 1) : 1 / 30;
      film = {
        ...codecOf(v, t.stsd.from, t.stsd.to),
        turn: turnOf(v, t.tkhd),
        secs: last + step,
        sound,
        samples,
      };
    }
    if (!film) throw new Error('There is no picture in it');
    film.sound = sound;
    return film;
  }
  window.S88Mp4 = { read };
})();
