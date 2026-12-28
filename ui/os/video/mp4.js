// STELLATE 88 system software: where the pictures are in an MP4 or a QuickTime file (ISO 14496-12), read from the file's
// own tables, so that a decoder can be handed exactly the frames a cut needs. Only the tables are read: a film of an hour
// stays on the disk. What it gives: the codec's name and its set-up bytes, the size as shown, the turn a phone wrote into
// it, and each frame's place, length, time and whether it stands alone. Defines window.S88Mp4.
(function (root) {
  'use strict';
  /** @typedef {{ at: number, size: number, dts: number, time: number, dur: number, key: boolean, hidden?: boolean }} Sample times in seconds */
  /** @typedef {{ codec: string, description?: Uint8Array, w: number, h: number, turn: number, secs: number, sound: boolean,
   *   truncated?: boolean, samples: Sample[] }} Mp4 */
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
      if (!Number.isFinite(size) || size < head) return;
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
      const head = new DataView(await file.slice(at, Math.min(file.size, at + 16)).arrayBuffer());
      if (head.byteLength < 8) break;
      const [x] = boxes(head, 0, head.byteLength);
      if (!x) break;
      let size = head.getUint32(0);
      if (size === 1 && head.byteLength >= 16) size = head.getUint32(8) * 4294967296 + head.getUint32(12);
      if (size === 0) size = file.size - at;
      if (x.name === 'moov') {
        if (size > MOST) throw new Error(S88L10n.t('ui-mp4-its-tables-are-too-large-error'));
        const end = Math.min(file.size, at + size);
        return new DataView(await file.slice(at, end).arrayBuffer());
      }
      if (!Number.isFinite(size) || size < 8 || at + size <= at) break;
      at += size;
    }
    throw new Error(S88L10n.t('ui-mp4-it-is-not-an-mp4-or-error'));
  }
  const hex = (/** @type {number} */ n) => n.toString(16).padStart(2, '0');

  /** the codec as WebCodecs names it, with its set-up bytes @param {DataView} v @param {number} a @param {number} b */
  function codecOf(v, a, b) {
    if (a + 8 > b) throw new Error(S88L10n.t('ui-mp4-it-names-no-codec-error'));
    const [entry] = boxes(v, a + 8, b);
    if (!entry || entry.from + 78 > entry.to) throw new Error(S88L10n.t('ui-mp4-it-names-no-codec-error'));
    const w = v.getUint16(entry.from + 24),
      h = v.getUint16(entry.from + 26);
    if (!w || !h) throw new Error(S88L10n.t('ui-mp4-its-picture-size-is-missing-error'));
    /** @type {Record<string, { from: number, to: number }>} */
    const extra = {};
    for (const x of boxes(v, entry.from + 78, entry.to)) extra[x.name] = x;
    const bytes = (/** @type {{ from: number, to: number }} */ x) =>
      new Uint8Array(v.buffer.slice(v.byteOffset + x.from, v.byteOffset + x.to));
    if (extra.avcC) {
      const d = bytes(extra.avcC);
      if (d.length < 4) throw new Error(S88L10n.t('ui-mp4-its-h-264-header-is-incomplete-error'));
      return { codec: 'avc1.' + hex(d[1]) + hex(d[2]) + hex(d[3]), description: d, w, h };
    }
    if (extra.hvcC) {
      const d = bytes(extra.hvcC);
      if (d.length < 13) throw new Error(S88L10n.t('ui-mp4-its-hevc-header-is-incomplete-error'));
      const dv = new DataView(d.buffer, d.byteOffset, d.byteLength),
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
      const d = bytes(extra.av1C);
      if (d.length < 3) throw new Error(S88L10n.t('ui-mp4-its-av1-header-is-incomplete-error'));
      const deep = d[2] & 64 ? '10' : '08',
        tier = d[2] & 128 ? 'H' : 'M';
      return {
        codec: 'av01.' + (d[1] >> 5) + '.' + String(d[1] & 31).padStart(2, '0') + tier + '.' + deep,
        w,
        h,
      };
    }
    if (extra.vpcC) {
      const d = bytes(extra.vpcC);
      if (d.length < 7) throw new Error(S88L10n.t('ui-mp4-its-vp9-header-is-incomplete-error'));
      const two = (/** @type {number} */ n) => String(n).padStart(2, '0');
      return { codec: 'vp09.' + two(d[4]) + '.' + two(d[5]) + '.' + two(d[6] >> 4), w, h };
    }
    throw new Error(S88L10n.t('ui-mp4-its-codec-name-is-not-one-error', { name: String(entry.name) }));
  }
  /** each frame's place in the file, its times and whether it stands alone, in the order they are coded
   * @param {DataView} v @param {Record<string, { from: number, to: number }>} t @param {number} scale @param {number} fileSize */
  function samplesOf(v, t, scale, fileSize) {
    if (!t.stts || !t.stsz || !t.stsc || (!t.co64 && !t.stco)) {
      throw new Error(S88L10n.t('ui-mp4-its-frame-tables-are-incomplete-error'));
    }
    const whole = (/** @type {string} */ name) =>
      t[name] && t[name].from + 8 <= t[name].to ? v.getUint32(t[name].from + 4) : 0;
    const fixed = whole('stsz'),
      n = t.stsz.from + 12 <= t.stsz.to ? v.getUint32(t.stsz.from + 8) : 0;
    /** @type {Sample[]} */
    const out = [];
    let time = 0;
    const sttsCount = whole('stts');
    for (let i = 0, a = t.stts.from + 8; i < sttsCount && a + 8 <= t.stts.to; i++, a += 8) {
      const many = v.getUint32(a),
        step = v.getUint32(a + 4);
      const dur = step / scale;
      for (let k = 0; k < many && out.length < n; k++) {
        let size = fixed;
        if (!size) {
          const szAt = t.stsz.from + 12 + out.length * 4;
          if (szAt + 4 > t.stsz.to) break;
          size = v.getUint32(szAt);
        }
        out.push({ at: 0, size, dts: time / scale, time: time / scale, dur, key: !t.stss });
        time += step;
      }
    }
    if (t.ctts && t.ctts.from + 8 <= t.ctts.to) {
      const cttsVer = v.getUint8(t.ctts.from);
      const cttsCount = whole('ctts');
      for (let i = 0, k = 0, a = t.ctts.from + 8; i < cttsCount && a + 8 <= t.ctts.to; i++, a += 8) {
        const many = v.getUint32(a),
          late = cttsVer === 0 ? v.getUint32(a + 4) : v.getInt32(a + 4);
        for (let q = 0; q < many && k < out.length; q++) out[k++].time += late / scale;
      }
    }
    if (t.stss && t.stss.from + 8 <= t.stss.to) {
      const stssCount = whole('stss');
      for (let i = 0; i < stssCount; i++) {
        const p = t.stss.from + 8 + i * 4;
        if (p + 4 > t.stss.to) break;
        const s = out[v.getUint32(p) - 1];
        if (s) s.key = true;
      }
    }
    const long = !!t.co64,
      place = long ? t.co64 : t.stco,
      runs = whole('stsc');
    const chunks = place.from + 8 <= place.to ? v.getUint32(place.from + 4) : 0;
    const entrySize = long ? 8 : 4;
    let k = 0,
      run = 0;
    for (let c = 1; c <= chunks && k < out.length; c++) {
      while (
        run + 1 < runs &&
        t.stsc.from + 8 + (run + 1) * 12 + 4 <= t.stsc.to &&
        v.getUint32(t.stsc.from + 8 + (run + 1) * 12) <= c
      ) {
        run++;
      }
      const stscOff = t.stsc.from + 8 + run * 12;
      if (stscOff + 8 > t.stsc.to) break;
      const each = v.getUint32(stscOff + 4),
        at = place.from + 8 + (c - 1) * entrySize;
      if (at + entrySize > place.to) break;
      let from = long ? v.getUint32(at) * 4294967296 + v.getUint32(at + 4) : v.getUint32(at);
      for (let q = 0; q < each && k < out.length; q++) {
        out[k].at = from;
        from += out[k++].size;
      }
    }
    // Truncated / broken end: stop at the first frame whose bytes are missing past fileSize.
    let valid = k;
    let truncated = valid < out.length;
    for (let i = 0; i < valid; i++) {
      const s = out[i];
      if (s.size <= 0 || s.at < 0 || s.at + s.size > fileSize) {
        valid = i;
        truncated = true;
        break;
      }
    }
    if (valid < out.length) out.length = valid;
    if (out.length && !out.some(s => s.key)) out[0].key = true;
    return { samples: out, truncated };
  }
  /** how far round a phone held it, in quarter turns, from the track's matrix
   * @param {DataView} v @param {{ from: number, to: number } | undefined} tkhd */
  function turnOf(v, tkhd) {
    if (!tkhd || tkhd.from >= tkhd.to) return 0;
    const at = tkhd.from + (v.getUint8(tkhd.from) === 1 ? 52 : 40);
    if (at + 8 > tkhd.to) return 0;
    const a = v.getInt32(at),
      b = v.getInt32(at + 4);
    if (a === 0 && b === 0) return 0;
    return ((Math.round(Math.atan2(b, a) / (Math.PI / 2)) % 4) + 4) % 4;
  }

  const u64 = (/** @type {DataView} */ v, /** @type {number} */ p) =>
    v.getUint32(p) * 4294967296 + v.getUint32(p + 4);
  const i64 = (/** @type {DataView} */ v, /** @type {number} */ p) =>
    v.getInt32(p) * 4294967296 + v.getUint32(p + 4);
  /** Parse a track's elst edit list. Supports a single rate-1 media edit (with optional tiny leading empty edit for
   * B-frame alignment); throws on multi-segment, rate-changed or large empty edits so footage.js uses browser fallback.
   * @param {DataView} v @param {{ from: number, to: number } | undefined} elst @param {number} movieScale @param {number} mediaScale */
  function editOf(v, elst, movieScale, mediaScale) {
    if (!elst || elst.from + 8 > elst.to) return null;
    const ver = v.getUint8(elst.from);
    const cnt = v.getUint32(elst.from + 4);
    if (!cnt) return null;
    if (!movieScale) throw new Error(S88L10n.t('ui-mp4-its-edit-list-is-read-by-error'));
    const stride = ver === 1 ? 20 : 12;
    /** @type {{ dur: number, mt: number, rate: number }[]} */
    const entries = [];
    for (let i = 0; i < cnt; i++) {
      const p = elst.from + 8 + i * stride;
      if (p + stride > elst.to) break;
      const segDur = ver === 1 ? u64(v, p) : v.getUint32(p);
      const rawMt = ver === 1 ? i64(v, p + 8) : v.getInt32(p + 4);
      const rateOff = p + (ver === 1 ? 16 : 8);
      const rate = v.getInt16(rateOff) + v.getInt16(rateOff + 2) / 65536;
      entries.push({
        dur: segDur / movieScale,
        mt: rawMt < 0 ? -1 : rawMt / mediaScale,
        rate,
      });
    }
    if (!entries.length) return null;
    if (entries.length === 1) {
      const e = entries[0];
      if (e.mt < 0 || Math.abs(e.rate - 1) > 1e-4) throw new Error(S88L10n.t('ui-mp4-its-edit-list-is-read-by-error'));
      return { lead: 0, start: e.mt, dur: e.dur > 0 ? e.dur : null };
    }
    if (entries.length === 2) {
      const [e0, e1] = entries;
      if (e0.mt < 0 && e0.dur <= 0.25 && e1.mt >= 0 && Math.abs(e1.rate - 1) <= 1e-4) {
        return { lead: e0.dur, start: e1.mt, dur: e1.dur > 0 ? e1.dur : null };
      }
    }
    throw new Error(S88L10n.t('ui-mp4-its-edit-list-is-read-by-error'));
  }

  /** @param {Blob} file @returns {Promise<Mp4>} */
  async function read(file) {
    const v = await tables(file);
    /** @type {Mp4 | null} */
    let film = null;
    let sound = false;
    let movieScale = 0;
    const [moov] = boxes(v, 0, v.byteLength);
    if (!moov) throw new Error(S88L10n.t('ui-mp4-it-is-not-an-mp4-or-error'));
    for (const x of boxes(v, moov.from, moov.to)) {
      if (x.name === 'mvhd' && x.from + 16 <= x.to) {
        const off = x.from + (v.getUint8(x.from) === 1 ? 20 : 12);
        if (off + 4 <= x.to) movieScale = v.getUint32(off) || 0;
      }
    }
    for (const x of boxes(v, moov.from, moov.to)) {
      if (x.name === 'mvex') throw new Error(S88L10n.t('ui-mp4-it-is-written-in-pieces-which-error'));
      if (x.name !== 'trak') continue;
      const t = under(v, x.from, x.to);
      if (!t.hdlr || !t.mdhd || !t.stsd) continue;
      if (t.hdlr.from + 12 > t.hdlr.to) continue;
      const kind = String.fromCharCode(...new Uint8Array(v.buffer, v.byteOffset + t.hdlr.from + 8, 4));
      if (kind === 'soun') sound = true;
      if (kind !== 'vide' || film) continue;
      const scaleOff = t.mdhd.from + (v.getUint8(t.mdhd.from) === 1 ? 20 : 12);
      const scale = scaleOff + 4 <= t.mdhd.to ? v.getUint32(scaleOff) || 1 : 1;
      const { samples, truncated } = samplesOf(v, t, scale, file.size);
      if (!samples.length) continue;
      const edit = editOf(v, t.elst, movieScale, scale);
      let secs = 1 / 120;
      if (edit) {
        const editStart = edit.start;
        const editEnd = edit.dur != null ? editStart + edit.dur : Infinity;
        const lead = edit.lead;
        let visCount = 0,
          lastVisIdx = -1,
          lastVis = 0,
          lastVisEnd = 0;
        for (let i = 0; i < samples.length; i++) {
          const s = samples[i];
          const vis =
            s.dur > 0
              ? s.time + s.dur > editStart + 1e-6 && s.time < editEnd - 1e-6
              : s.time >= editStart - 1e-6 && s.time < editEnd - 1e-6;
          if (!vis) {
            s.time = lead + (s.time - editStart);
            s.hidden = true;
            continue;
          }
          if (s.time < editStart) {
            s.dur = Math.max(0, Math.min(s.time + s.dur, editEnd) - editStart);
            s.time = lead;
          } else {
            s.time = lead + (s.time - editStart);
          }
          visCount++;
          lastVisIdx = i;
          if (s.time > lastVis) lastVis = s.time;
          const end = s.time + (s.dur > 0 ? s.dur : 0);
          if (end > lastVisEnd) lastVisEnd = end;
        }
        if (!visCount) throw new Error(S88L10n.t('ui-mp4-its-edit-list-is-read-by-error'));
        // Keep preceding decode dependencies; trim only trailing samples beyond the edited end.
        if (lastVisIdx + 1 < samples.length) samples.length = lastVisIdx + 1;
        const fallbackStep = visCount > 1 ? (lastVis - lead) / (visCount - 1) : 1 / 30;
        const naturalEnd = lastVisEnd > lastVis ? lastVisEnd : lastVis + fallbackStep;
        secs = Math.max(1 / 120, edit.dur != null ? Math.min(lead + edit.dur, naturalEnd) : naturalEnd);
      } else {
        // (the first frame shown is at nought, whatever the reordering of B frames put before it)
        let first = Infinity,
          last = 0,
          lastEnd = 0;
        for (const s of samples) if (s.time < first) first = s.time;
        for (const s of samples) {
          s.time -= first;
          if (s.time > last) last = s.time;
          const end = s.time + (s.dur > 0 ? s.dur : 0);
          if (end > lastEnd) lastEnd = end;
        }
        const fallbackStep = samples.length > 1 ? last / (samples.length - 1) : 1 / 30;
        secs = Math.max(1 / 120, lastEnd > last ? lastEnd : last + fallbackStep);
      }
      film = {
        ...codecOf(v, t.stsd.from, t.stsd.to),
        turn: turnOf(v, t.tkhd),
        secs,
        sound,
        truncated,
        samples,
      };
    }
    if (!film) throw new Error(S88L10n.t('ui-mp4-there-is-no-picture-in-it-error'));
    film.sound = sound;
    return film;
  }
  root.S88Mp4 = { read };
})(/** @type {any} */ (typeof window !== 'undefined' ? window : globalThis));
