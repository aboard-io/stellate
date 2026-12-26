// A private recording for this browser profile. Only the monitor bus hears it.
(function () {
'use strict';
const { S88: M, S88Web: web, S88App: A, S88Takes: takes } = window;
const math = A.referenceMath;
let match = true, storageIssue = '';

// A separate store, never enumerated by takes, song save, sync or export.
// Keep the original file when possible, a snapshot for a take that may go away.
async function local(mode, request) {
  const db = await new Promise((resolve, reject) => {
    const q = window.indexedDB.open('stellate88_reference', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('private');
    q.onerror = () => reject(q.error);
    q.onsuccess = () => resolve(q.result);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('private', mode), q = request(tx.objectStore('private'));
      tx.oncomplete = () => resolve(q.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
async function restore(ac, item) {
  const { file, channels, rate, name, loop, from, to } = item;
  if (file) return { name, file, loop, from, to, buffer: await ac.decodeAudioData(await file.arrayBuffer()) };
  const buffer = ac.createBuffer(channels.length, channels[0].length, rate);
  channels.forEach((samples, i) => buffer.copyToChannel(samples, i));
  return { name, buffer, loop, from, to };
}
function save({ file, name, buffer, loop, from, to }) {
  const item = { file, name, loop, from, to, rate: buffer.sampleRate };
  if (!file) item.channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  return local('readwrite', store => store.put(item, 'record'));
}

async function recording(ac, take) {
  const { id, rate, frames } = take;
  const buffer = ac.createBuffer(2, frames, rate);
  const l = buffer.getChannelData(0), r = buffer.getChannelData(1);
  function copy(data, at) {
    for (let i = 0; i < data.length / 2; i++) {
      l[at + i] = data[i * 2];
      r[at + i] = data[i * 2 + 1];
    }
  }
  if (takes.info(id)) await takes.read(id, copy);
  else for (let at = 0; at < frames; at += 65536) {
    copy(await takes.localPart(id, at / 65536), at);
  }
  return buffer;
}

async function analyze(buffer, from, to, valid) {
  const rate = buffer.sampleRate, meter = math.meter(rate, false);
  const l = buffer.getChannelData(0), r = buffer.getChannelData(buffer.numberOfChannels - 1);
  const end = Math.round(to * rate);
  for (let i = Math.round(from * rate); i < end; i += 4 * rate) {
    if (!valid()) return null;
    const j = Math.min(end, i + 4 * rate);
    meter.push(l.subarray(i, j), r.subarray(i, j));
    if (j < end) await new Promise(resolve => setTimeout(resolve, 0));
  }
  return meter.finish();
}

window.S88Rooms.referenceAudio = (g, picker, changed) => {
  if (M.plugin || web?.native || !web?.compare || !web.context()?.createBuffer) return null;
  const ac = web.context(), state = A.reference;
  // Only this visit needs decoded audio. The private store has the original.
  let record = null;
  let bus, src, generation = 0, loading = false, issue = '', pending;
  let offsets = [0, 0], on = false, alive = true, releasing = 0;
  const catalog = new Map();
  function refresh() {
    for (const t of M.takes || []) if (t.kind !== 'CUBE') catalog.set(t.id, t);
  }
  refresh();
  takes.kept().then(kept => {
    if (!alive) return;
    for (const [id, t] of kept) catalog.set(id, t);
    refresh();
    changed();
  });

  // Hold at the interpolated gain even on an immediate reversal.
  const aims = new Map();
  function fade(param, value) {
    if (aims.get(param) === value) return;
    aims.set(param, value);
    const t = ac.currentTime, v = param.value;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
    else { param.cancelScheduledValues(t); param.setValueAtTime(v, t); }
    param.linearRampToValueAtTime(value, t + 0.018);
  }
  function update() {
    const live = M.status?.mix?.lufsI;
    const song = state.current()?.lufsI ?? (live > -70 ? live : null);
    offsets = match && record ? math.match(song, record.reading.lufsI) : [0, 0];
    if (!bus || releasing) return;
    fade(bus.mine.gain, on ? 0 : 10 ** (offsets[0] / 20));
    fade(bus.reference.gain, on ? 10 ** (offsets[1] / 20) : 0);
  }
  function reset() {
    const wasOn = on;
    on = false;
    if (wasOn) state.hearingChanged?.();
    if (src) {
      src.stop(ac.currentTime + 0.02);
      src = null;
    }
    update();
    if (alive) changed();
  }
  function disconnect() {
    reset();
    if (!bus || releasing) return;
    fade(bus.mine.gain, 1);
    releasing = setTimeout(() => {
      bus.release();
      bus = null;
      releasing = 0;
      aims.clear();
    }, 30);
  }
  function connect() {
    if (!alive || !record || document.hidden) return;
    clearTimeout(releasing);
    releasing = 0;
    bus ||= web.compare(reset);
    update();
  }
  function compare({ on: want = !on }) {
    if (!record || !bus || loading || !g.playing()) return false;
    if (!want) { reset(); return true; }
    if (on) return true;
    const { buffer, from, to, loop } = record;
    const step = M.heardSteps(), map = M.tempoMap(M.song);
    const secs = map ? map.at(step) : step * 15 / M.song.bpm;
    const player = ac.createBufferSource();
    player.buffer = buffer;
    player.loop = true;
    player.loopStart = from;
    player.loopEnd = to;
    // Give each voice a release of its own on very fast A/B/A presses.
    const voice = ac.createGain();
    player.connect(voice).connect(bus.reference);
    player.onended = () => { voice.disconnect(); aims.delete(voice.gain); };
    player.start(0, loop ? from : Math.max(0, secs) % buffer.duration);
    src = { stop: t => { fade(voice.gain, 0); player.stop(t); } };
    on = true;
    state.hearingChanged?.();
    update();
    changed();
    return true;
  }

  async function load(get, keep = true) {
    const ticket = ++generation, valid = () => ticket === generation;
    loading = true;
    issue = '';
    reset();
    try {
      const item = await get();
      if (!valid()) return false;
      const { buffer, from = 0, to = buffer.duration } = item;
      if (buffer.numberOfChannels > 2) throw new Error();
      const reading = await analyze(buffer, from, to, valid);
      if (!valid()) return false;
      if (reading.lufsI == null) { issue = 'quiet'; return false; }
      const next = { ...item, from, to, reading };
      if (keep) {
        try { await save(next); storageIssue = ''; }
        catch { storageIssue = 'unsaved'; }
        if (!valid()) return false;
      }
      record = next;
      connect();
      return true;
    } catch {
      if (valid()) issue = 'unreadable';
      return false;
    } finally {
      if (valid()) { loading = false; update(); changed(); }
    }
  }
  if (!record) {
    local('readonly', store => store.get('record')).then(item => {
      if (alive && !generation && item) return load(() => restore(ac, item), false);
    }).catch(() => {
      if (alive && !generation) { storageIssue = 'unavailable'; changed(); }
    });
  }
  connect();
  return {
    catalog, refresh, update, reset, connect, disconnect,
    get record() { return record; }, get offsets() { return offsets; },
    get on() { return on; }, get matched() { return match; },
    get message() { return loading ? 'loading' : issue || storageIssue; },
    file(file) {
      if (!file) return;
      pending = file;
      return window.S88C.exec('reference.choose');
    },
    choose({ take }) {
      const file = pending;
      pending = null;
      if (take != null) return load(async () => {
        const t = catalog.get(take);
        return { name: t.name, buffer: await recording(ac, t) };
      });
      if (!file) { picker.click(); return true; }
      return load(async () => ({ name: file.name, file,
        buffer: await ac.decodeAudioData(await file.arrayBuffer()) }));
    },
    loop({ from, to }) {
      if (!record) return false;
      if (from == null && to == null) {
        return load(() => ({ buffer: record.buffer, name: record.name, file: record.file }));
      }
      if (!(from >= 0 && to - from >= 0.4 && to <= record.buffer.duration)) {
        issue = 'range';
        changed();
        return false;
      }
      return load(() => ({ ...record, from, to, loop: true }));
    },
    match({ on: value = !match }) { match = value; update(); changed(); },
    compare,
    async clear() {
      const ticket = ++generation;
      issue = '';
      loading = true;
      disconnect();
      try {
        await local('readwrite', store => store.delete('record'));
        storageIssue = '';
      } catch {
        storageIssue = storageIssue === 'unsaved' ? 'unavailable' : 'not-removed';
      }
      if (ticket !== generation) return false;
      loading = false;
      if (storageIssue === 'not-removed') connect();
      else record = null;
      if (alive) changed();
      return !record;
    },
    close() {
      alive = false;
      ++generation;
      disconnect();
      record = null;
    }
  };
};
})();
