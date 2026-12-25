// A private buffer for this tab. The only connection is to the monitor bus.
(function () {
'use strict';
const { S88: M, S88Web: web, S88App: A, S88Takes: takes } = window;
const math = A.referenceMath;
let record = null, match = true;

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
    on = false;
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
    update();
    changed();
    return true;
  }

  async function load(get) {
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
      record = { ...item, from, to, reading };
      connect();
      return true;
    } catch {
      if (valid()) issue = 'unreadable';
      return false;
    } finally {
      if (valid()) { loading = false; update(); changed(); }
    }
  }
  connect();
  return {
    catalog, refresh, update, reset, connect, disconnect,
    get record() { return record; }, get offsets() { return offsets; },
    get on() { return on; }, get matched() { return match; },
    get message() { return loading ? 'loading' : issue; },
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
      return load(async () => ({ name: file.name,
        buffer: await ac.decodeAudioData(await file.arrayBuffer()) }));
    },
    loop({ from, to }) {
      if (!record) return false;
      if (from == null && to == null) {
        return load(() => ({ buffer: record.buffer, name: record.name }));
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
    clear() {
      ++generation;
      loading = false;
      issue = '';
      record = null;
      disconnect();
    },
    close() {
      alive = false;
      ++generation;
      disconnect();
    }
  };
};
})();
