// The offline A/B monitor. Loaded on first comparison.
(function (root) {
'use strict';
/** @typedef {{meter:(rate:number,live:boolean)=>{push:(l:Float32Array,r:Float32Array)=>void,finish:()=>{lufsI:number}},match:(a:number,b:number)=>number[]}} Meter */
/** @typedef {{mine:GainNode,reference:GainNode,release:()=>void}} Bus */
const doc=root.document;
const M=()=>root.S88, A=()=>root.S88App;
/** @param {Meter} math @param {AudioBuffer[]} buffers */
function matchPair(math, buffers) {
  const levels = buffers.map(buffer => {
    const m = math.meter(buffer.sampleRate, false);
    m.push(buffer.getChannelData(0), buffer.getChannelData(1));
    return m.finish().lufsI;
  });
  return levels.every(Number.isFinite) ? math.match(Number(levels[0]), Number(levels[1])) : null;
}
// Render the same passage twice from rest, with the same takes, clock, and song seed.
// Throw away each rendering's own reported latency before metering or looping it.
/** @param {S88WebApi} web @param {BaseAudioContext} ac @param {RawSong} song @param {TakeFile[]} media
 * @param {number} bar @param {number} frames @param {()=>boolean} valid */
async function passage(web, ac, song, media, bar, frames, valid) {
  if(!web.offline) throw new Error("offline");
  const rate = ac.sampleRate, e = await web.offline(rate,song);
  try {
    if (!valid()) return null;
    for (const take of media) for (const [meta, pcm] of M().mediaPuts(take))
      if (e.call('audioPut', take.id, meta, pcm) !== take.id) throw new Error('audioPut');
    if (e.call('setSong', JSON.stringify(song), 1) !== true) throw new Error('setSong');
    const buffer = ac.createBuffer(2, frames, rate);
    let started = performance.now();
    /** @param {number} n @param {boolean} write */
    async function run(n, write) {
      for (let i = 0; i < n; i += 128) {
        const pair = e.process(Math.min(128, n - i));
        if (write) for (let ch = 0; ch < 2; ch++) {
          const channel=pair[ch];
          if (!channel) throw new Error('missing channel');
          buffer.getChannelData(ch).set(channel, i);
        }
        if (performance.now() - started > 10) {
          await new Promise(resolve => root.setTimeout(resolve, 0));
          if (!valid()) throw new Error('cancelled');
          started = performance.now();
        }
      }
    }
    await run(rate, false);
    const mix = e.status().mix;
    if (!mix || typeof mix!=='object' || !('latency' in mix) || typeof mix.latency!=='number') throw new Error('latency');
    const latency = mix.latency;
    if (!Number.isInteger(latency) || latency < 0) throw new Error('latency');
    e.call('transport', { mode: 'SONG', rec: false, metro: false });
    e.call('locate', { bar });
    e.call('play');
    await run(latency, false);
    await run(frames, true);
    return buffer;
  } finally { e.free(); }
}
/** the host's door (ui/os/host/browser.js): the song twice, as the engine is given it, from a bar for so long. on: which is heard
 * @param {{songs:string[],bar:number,secs:number,on:number}} o @param {(id:string, args?:Record<string,string>)=>void} status @param {Meter} math */
function monitor({ songs, bar, secs, on }, status, math) {
  const web = root.S88Web;
  let ac = web?.context?.();
  /** @type {Bus|null} */ let bus=null;
  /** @type {AudioBuffer[]|null} */ let pair=null;
  /** @type {number[]|null} */ let trim=null;
  /** @type {{source:AudioBufferSourceNode,gain:GainNode}[]} */ let voices=[];
  /** @type {number|undefined} */ let timer;
  /** @type {number|undefined} */ let release;
  let ticket = 0, closed = false;
  /** @param {AudioParam} param @param {number} value */
  const fade = (param, value) => {
    if(!ac) return;
    const t = ac.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
    else { const v = param.value; param.cancelScheduledValues(t); param.setValueAtTime(v, t); }
    param.linearRampToValueAtTime(value, t + 0.018);
  };
  function stop() {
    if (!ac || !bus || !voices.length) return;
    fade(bus.mine.gain, 1);
    for (const { source, gain } of voices) {
      fade(gain.gain, 0);
      source.stop(ac.currentTime + 0.025);
    }
    voices = [];
    release = root.setTimeout(() => { bus?.release(); bus = null; }, 40);
  }
  function flip() {
    if (!trim || !pair || !ac) return;
    const context=ac, gains=trim;
    status('fxface-matched', { a: Number(trim[0]).toFixed(1), b: Number(trim[1]).toFixed(1) });
    if (!A().playing() || doc.hidden) return stop();
    if (!voices.length) {
      clearTimeout(release);
      bus ||= web?.compare?.(stop)??null;
      if (!bus) { status('fxface-busy'); return; }
      const reference=bus.reference;
      reference.gain.value = 1;
      const when = ac.currentTime + 0.005;
      voices = pair.map(buffer => {
        const source = context.createBufferSource(), gain = context.createGain();
        gain.gain.value = 0;
        source.buffer = buffer;
        source.loop = true;
        source.connect(gain).connect(reference);
        source.onended = () => gain.disconnect();
        source.start(when);
        return { source, gain };
      });
      fade(bus.mine.gain, 0);
    }
    voices.forEach(({ gain }, i) => fade(gain.gain, on === i ? 10 ** (Number(gains[i]) / 20) : 0));
  }
  async function measure(/** @type {number} */ id) {
    const valid = () => !closed && id === ticket;
    try {
      if (M().plugin || !web?.offline || !web.compare || web.native) { status('fxface-web-only'); return; }
      if (!ac) { status('fxface-busy'); return; }
      const frames = Math.round(ac.sampleRate * Math.max(.5,Math.min(8,secs||4)));
      if (!songs[0] || !songs[1]) throw new Error('versions');
      const { song, media } = await root.S88L.songWithMedia(songs[0]);
      if (!valid()) return;
      if (media.length !== root.S88L.mediaOf(song).length) throw new Error('media');
      const other = JSON.parse(songs[1]);
      if (song.loops) other.loops = song.loops;
      if (song.tapeTable) other.tapeTable = song.tapeTable;
      const buffers = [];
      for (const version of [song, other]) {
        const result=await passage(web, ac, version, media, bar, frames, valid);
        if (!result || !valid()) return;
        buffers.push(result);
      }
      pair = buffers;
      trim = matchPair(math, buffers);
      if (!trim) { status('fxface-unmatched'); return; }
      flip();
    } catch { if (valid()) { stop(); status('fxface-busy'); } }
  }
  function changed() {
    stop();
    trim = pair = null;
    clearTimeout(timer);
    const id = ++ticket;
    status('fxface-working');
    timer = root.setTimeout(() => measure(id), 220);
  }
  changed();
  const poll = root.setInterval(() => {
    if (!ac && web?.context?.()) { ac = web.context(); changed(); }
    if (!A().playing() || doc.hidden) stop();
    else if (trim && !voices.length) flip();
  }, 100);
  return { changed(/** @type {string[]} */ next, /** @type {number} */ which) { songs = next; on = which; changed(); }, flip(/** @type {number} */ which) { on = which; flip(); }, close() { closed = true; clearInterval(poll); clearTimeout(timer); stop(); } };
}

const api={monitor,matchPair,passage};
root.S88FxCompare = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
