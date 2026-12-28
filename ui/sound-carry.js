// AN ENGINE'S WHOLE STATE, CARRIED TO ANOTHER (docs/SOUND-BUFFER.md): when the page opens its sound again with another buffer, or
// after a failure. What a song does not hold is here: the ROMs and cards, the recordings, and what was said to the engine since it
// started (the transport's mode, the place PLAY starts from, the metronome, the clock it follows).
//   changes(msg)       whether a message to the engine can change what it holds or plays
//   atWork(status)     what it is doing that a change would break, in a word, or ''
//   journal()          what was said that a new engine must be told: note(msg), again(status) -> messages
//   fill(ask, o)       the ROMs, the cards, and from an engine that still answers its recordings and its song
// Defines window.S88SoundCarry.
(root => {
'use strict';
const X = /** @type {any} */ ({}), PART = 65536;
const READS = new RegExp('^(status|getSong|budget|cpu|cards|net\\..*|audioList|audioPeaks|audioPcm|audioHash|audioClipboard|audioCubeStatus|audioCubePicture|resynthOf|' +
  'sungState|sungJobs|tableMap|tableBark|tabletopHits|fourthHits|getSamples|getSample|render|bake|words|lyricSplit|pron|spell|noteEval|builtCheck|rackLook|mangles|' +
  'voices|params|dests|smartMix)$');
X.changes = (/** @type {any} */ m) => m.type === 'call'
  ? !READS.test(m.cmd) && !((m.cmd === 'settings' || m.cmd === 'audioNext') && (m.args || [])[0] == null)
  : !/^(takePart|tap)/.test(m.type);

/** @param {any} st the engine's status (Studio::statusJson) */
X.atWork = st => {
  if (!st || !st.transport) return 'NOT SAID';
  const loops = (st.looper && st.looper.loops) || [], tape = st.tapeTable, rec = st.audioRec, out = st.masterLR || [];
  return st.transport.playing ? 'PLAYING' : st.voices > 0 || (st.heldNotes || []).some((/** @type {number[]} */ l) => l.length) ? 'NOTES'
    : rec && (rec.state || rec.armed) || st.resample ? 'RECORDING' : loops.some((/** @type {any} */ l) => l.state !== 'EMPTY') ? 'LOOPS'
    : tape && (tape.state !== 'EMPTY' || tape.tape) ? 'TAPE' : st.cube && st.cube.state ? 'CUBE' : st.remix && st.remix.state !== 'IDLE' ? 'REMIX'
    : out.some((/** @type {number} */ x) => x > 1e-4) ? 'SOUND' : ''; // (a tail, or a thing that sounds on its own)
};

const MERGED = /^(transport|settings|midiOut|mpe|loopIo)$/, LAST = /^(monitor|select|loopCc|loopSelect)$/, PLACE = /^(locate|launchScene|loopScene)$/;
X.journal = () => {
  const said = /** @type {Map<string, any>} */ (new Map());
  return {
    note(/** @type {any} */ m) {
      if (m.type === 'clock' && m.on !== undefined) said.set('clock', { type: 'clock', on: m.on });
      if (m.type !== 'call' || (m.args || [])[0] == null) return;
      const { type, cmd, args } = m;
      if (MERGED.test(cmd)) said.set(cmd, { type, cmd, args: [{ ...said.get(cmd)?.args[0], ...args[0] }] });
      else if (LAST.test(cmd)) said.set(cmd, { type, cmd, args });
      else if (PLACE.test(cmd)) said.set('place', { type, cmd, args });
    },
    /** in the order to say it in: the place first, as it turns the transport's mode; the mode itself as the engine last had it
     *  @param {any} [st] */
    again(st) {
      const t = st && st.transport, { transport, place, ...rest } = Object.fromEntries(said);
      const now = { ...transport?.args[0], ...(t ? { mode: t.mode, rec: +t.rec, metro: +t.metro } : {}) };
      return [...(place ? [place] : []), ...Object.values(rest), ...(Object.keys(now).length ? [{ type: 'call', cmd: 'transport', args: [now] }] : [])];
    }
  };
};

/** @typedef {(msg: any, transfer?: Transferable[]) => Promise<any>} Ask one engine's answers */
/** @param {Ask} to @param {{roms: any, cards: {name: string, json: string, blob: Blob}[], from?: Ask, still?: () => void}} o
 *  (still: throws when it is no use going on) */
X.fill = async (to, { roms, cards, from, still = () => {} }) => {
  const put = async (/** @type {any} */ m, /** @type {Transferable[]} */ t = []) => {
    const r = await to(m, t); still();
    if (r === false || r === -1 || (r && r.error)) throw new Error((r && r.error) || S88L10n.t('ui-sound-carry-value-was-refused-error', { value: String((m.cmd || m.type)) }));
    return r;
  };
  // (the files stay where they are, and the engine says what it wants of them; the small cards go whole)
  if (roms.lib) await put({ type: 'library', json: roms.lib.json, bytes: roms.lib.bytes });
  if (roms.tables) await put({ type: 'tables', json: roms.tables.json, bytes: roms.tables.bytes });
  for (const c of roms.pnet || []) { const bytes = c.buf.slice(0); await put({ type: 'card', name: c.name, json: '{}', bytes }, [bytes]); }
  for (const c of cards) await put({ type: 'card', name: c.name, json: c.json, bytes: c.blob.size });
  if (!from) return;
  const call = (/** @type {string} */ cmd, /** @type {unknown[]} */ ...args) => ({ type: 'call', cmd, args });
  // (samples recorded into the song's own memory have no way out whole: that engine stays)
  const own = ((await from(call('budget'))) || {}).items || [];
  if (own.some((/** @type {any} */ x) => /^(userSamples|longSamples)$/.test(x.kind))) throw new Error(S88L10n.t('ui-sound-carry-it-holds-samples-of-its-own-error'));
  for (const m of (await from(call('audioList'))) || []) {
    const meta = { name: m.name, bpm: m.bpm || 0, rate: m.rate, ...(m.pack ? { pack: 1 } : {}) };
    if (m.away) await put({ type: 'takePut', take: m.id, meta: { ...meta, frames: m.frames, away: 1 }, data: new Float32Array(0) }); // (the page has it)
    else if (m.kind === 'CUBE') await put(call('audioPut', m.id, { kind: m.kind, name: m.name, pts: m.pts, dims: m.dims }, await from(call('audioPcm', m.id))));
    else for (let k = 0; k * PART < m.frames; ++k) {
      const data = await from({ type: 'takePart', take: m.id, k }); if (!data) throw new Error(S88L10n.t('ui-sound-carry-a-recording-could-not-be-read-error'));
      await put({ type: 'takePut', take: m.id, meta: { ...meta, more: +!!k, open: +((k + 1) * PART < m.frames) }, data }, [data.buffer]);
    }
  }
  await put(call('audioNext', await from(call('audioNext'))));
  const song = await from(call('getSong')), text = typeof song === 'string' ? song : JSON.stringify(song);
  await put(call('setSong', text));
  await put({ type: 'settled' }); // (and the sounds it reads are in)
};
root.S88SoundCarry = X;
if (typeof module !== 'undefined') module.exports = X;
})(typeof window === 'undefined' ? globalThis : window);
