// STELLATE 88 bridge: window.S88 (M below) backed by the engine. One engine, two backends: inside an app its host
// provides it (window.__S88_APP__); in a browser ui/web-backend.js does (window.S88Web: the same C++ engine as
// WebAssembly in an AudioWorklet). The screen (ui.js) is written against M and never sees which.
//
// Load order (index.html): model.js, web-backend.js (browser only), bridge.js, stellate.js, then the screen (os/*.js).
// The plugin's window is 1024x640 logical pixels, resizable at that aspect (the screen draws crisp at any size).
//
// ============================================================================ the native protocol
// One native function, "s88": its first argument the command, the rest its arguments. Engine commands are
// answered by Studio::call (src/stellate88/Commands.cpp) in both backends; the platform's by the host in the
// plugin and by web-backend.js in a browser.
//
// The song and the transport
//   setModelFit(physId, values) -> {ok, id}  override up to eight physical model values, or pass "reset" alone to restore defaults
//   setSong(json, fresh?) -> bool     1 opens a song, 0 keeps the performance. Omission means edit.
//   replaceSong(json, fresh?) -> bool         the whole song, taken at the next bar while playing (the arrangement's place kept)
//   Only true accepts either command. The Wasm memory check can return {error} before Studio sees it.
//   editSong([[path, value] or [path], ...]) -> bool  any change to the song, put in or taken out where it is
//   knobSteps(type) -> [knob, ...]           which knobs of an effect, by its number, go to a new place at once; the others glide (Turning.h)
//   setValues([[path, value], ...]) -> bool  values already in the song changed (patches alone: read again cheaply)
//   getSong() -> json text            the song with the patterns playing now
//   ownSong(json or null) -> bool     the plugin: the song without what is only heard (a rack that is looked at, a pattern that is
//                                    tried), which the host saves; null: there is nothing in it that is only heard
//   pageSong(json, songVersion) -> bool   the plugin: the page's own song, whole, which the host saves beside the played one: the labs, the
//                                    film, a studio as one track. False: the engine has notes that this page has not seen
//   getPageSong() -> json text       {song, sent?}: that song, and what the engine had when it came, if it has changed since; or null
//   backToOwn() -> bool               the engine's song is that one again: a page begins, and the one that asked for more has gone
//   status() -> json text             the status (below), on demand
//   play()   stop()   allOff()   allOffSoft()
//   transport({mode: 'PATTERN'|'SONG', rec, metro, quant}) -> true
//   fill(bool)   modWheel(0..1)   select(t)
//   monitor({mono}) -> {mono}         MONO (section 35): the master folded to mono where it leaves, a listen (not the song's)
//   settings({follow, syncToHost, selected, pdc}?) -> {follow, syncToHost, selected, pdc, mode, rec, metro, quant, maxTracks, plugin, wrapper}
//   midiOut({clock, offsets}?) -> {clock, offsets}   MIDI out (section 60): the ports the clock goes to (bit p-1 port p) and
//                                    each port's offset in ms (the plugin delays by it; a browser times by its own)
//   cpu() -> {ready, seconds, blockMs, blocks, late, total, peak, voices[], inserts[], strips, groups, sends, master,   MEMORY's CPU (Prof.h):
//            slots, slotsPeak, pool, sampleRate, engine}                    the last second's work, ms, by part
//   budget() -> {pool, slots, costs: {OSC: 1 ...}, rom, romUsed, ram, ramUsed, kinds,   the ISD-88's budget (section 22)
//     items: [{kind, name, bytes, store}], cards: [{name, bytes, sets, samples, used}], unloaded: [{id, name, bytes}]}   the MEMORY page's (section 45)
// Notes (t: track 0..7; on a drum track note is the pad 0..7)
//   noteOn(t, note, vel)   noteOff(t, note)          a sound, as is (previews)
//   pitchBend(t, semitones, note?)                   bend the whole track or one held key, from -96 to +96 semitones
//   liveNoteOn(t, note, vel)   liveNoteOff(t, note)  played: through the track's mangles, recorded when recording
//   keyIn(t, key, vel, rvel)                         a key of the screen's keyboard (vel 0: up): through the song's KEY
//                                                    ZONES (section 59), else live on track t as liveNoteOn
//   say(t)                                           the track's whole lyric
// Patterns, scenes, perform
//   queuePattern(t, p)                               from the next bar (now when stopped; over SONG: PATTERN from the bar)
//   launchScene(id or index) -> bool                 song v3: the scene's patterns (its rests silent) from the next bar, then it loops
//   locate(section index | {bar, preview?}) -> bool            the song from there (playing: from the next bar; stopped: from PLAY)
//                                                    preview: optional SPL transition steps for this arrival only
//   loopScene(on)                                    on: loop the scene playing (from the bar); off: back to the song, where it is
//   motion(param, points, 'ONCE'|'LOOP'|'PINGPONG')  a perform gesture played in musical time (until motionStop); a point
//                                                    is {t (steps), v} or [ms, v] (as captured: ms at the song's tempo)
//   motionStop(param)                                (param -1: every motion)
//   recordLane(t, p, dst, vals, play) -> op          the op that writes a lane into pattern p ({op:'set'|'splice', path, ...})
//   render(t, p, bars?) -> [notes]                   what pattern p plays from its launch, mangles, lanes and follow included: the same
//                                                    code and dice as playback (the piano roll's ghost notes); bars 0: its cycle
//   words(t, p, {from}?) -> [{w, kind, ph, src, unknown, word, wph, onset, stress, lead, ev, from?}]  what each note of
//                                                    pattern p sings (spec 21.x): its syllable (kind 0 sings, 1 carries the
//                                                    vowel on, 2 a breath), its sounds (ARPAbet), where they came from (D the
//                                                    dictionary, R the letter rules, L Latin, J Japanese, S the song's own, N the
//                                                    note's own), its word and the word's sounds, its consonants' ms before the
//                                                    beat, and its phoneme events [phone, stress, flags, start ms, dur ms]; a
//                                                    track that sings another's words: theirs by time (from: that track)
//   lyricSplit(text, lang) -> [{w, ph, src, unknown, word, wph}]   typed text as syllables, a note each (LYRIC)
//   pron(word, lang) -> {word, ph, src, alts, rules}  a word's sounds as sung here, the dictionary's every one, the rules'
//   spell(chord, prevNotes?, low?) -> [bass, ...]    a chord's notes, voice-led from the previous ones (M.spellChord is the same)
//   scala(options) -> {tuning, notes} or {problem}   Surge SCL/KBM import and keyboard pitches
//   smartMix(opts?) -> {ops, report}                 SMART MIX, from each part's notes and role (src/stellate88/SmartMix.h):
//                                                    nothing rendered, measured or simulated; a millisecond or two. Every
//                                                    factory sound is levelled alike, so a part's level is reckoned by rule
//                                                    from its fader, its velocities, its notes at once and its register; the
//                                                    tracks go to their roles' places, song.mix.gain to the target. opts:
//                                                    {target: -14 (LUFS), profile: {roleTargets: {DRUMS..: dB} (the places),
//                                                    roleDb | roleTargetsDb: {drums, bass, keys, pad, lead, voice: dB}
//                                                    (offsets on them: the band's B.MIX_PROFILES), drums: dB, eq, dyn}, song: a
//                                                    song (JSON) to work on instead of the one playing (BUILD's, before the
//                                                    screen takes it)}. ops: [{op:'set', path:['tracks', t, 'level'], value},
//                                                    ..., {op:'set', path:['mix','gain'] (or ['mix'] when the song has none),
//                                                    value}]: apply them as ONE undo step (the screen's Doc.dispatch, label
//                                                    'SMART MIX'); none when the mix is already there. report: {tracks: [{t,
//                                                    name, role, levelBefore, levelAfter, moved (dB), loudness and
//                                                    loudnessAfter (by rule, while it plays), target, range ('C2-G3': its
//                                                    notes' 10th to 90th percentile), lowest, poly (notes at once; a kit's
//                                                    hits a beat), activity (0..1), velLo, velHi, why: 'within'|'up'|'down'|
//                                                    'at the top'|'muted'|'silent'}], master: {before, after, gainBefore,
//                                                    gainAfter, limited: false, target}, seconds, eq: {lowEnd: [names],
//                                                    under60, mud: {parts, dipped}}}. The EQ and the inserts (SmartEq.h, 17.3):
//                                                    ops on ['tracks', t, 'eq'] (the strip EQ whole, cut its LOW CUT) and
//                                                    ['tracks', t, 'inserts'] (the list whole); each track's report has eq:
//                                                    [{what: 'LOW CUT'|'LOW'|'MID'|'HIGH', from, to, why, kept?}] and inserts:
//                                                    [{slot, type, what: 'set'|'added', from, to, why}]. opts.eq, .inserts,
//                                                    .levels: 0 leaves that part alone
//   smartMixHeard({song, ...}) -> {ops, report}      SMART MIX by ear (SmartListen.h): the engine renders the song to
//                                                  itself and is left holding it, so only an engine of its own (the
//                                                  export worker's), never the one being listened to
//   tableAct(act, x?) -> bool or 'FULL'              the Tape Table: RECORD, DUB, ERASE, RESTART, CLEAR, LATER, CLEAN,
//                                                  ROCK or LETGO; 'FULL': no memory for the tape
//   tablePut(media, before, steps) -> bool           a take put on the table from frame `before` (what came before it is
//                                                  spliced to its end), `steps` long in the song (0: free)
//   tableSnapshot(1?) -> tape, 'MORE' or 'FULL'      the worn tape written, for song.tapeTable.tape; 1: a little at a
//                                                  time, 'MORE' until it is done
//   tableMap(bins, from, to, video?) -> base64       the tape between two places (0..1: all of it), 5 bytes a bin: oxide
//                                                  left and right, roughness, dirt, level
//   tableBark(kind, points) -> [0..1, ...]           the height of a log's bark round it, one side and then the other
//   adoptFollow(song) -> song                        the song with its pitched tracks following the chords wherever
//                                                    their notes can be written against the home chord and still play the same
//   ramp(param, value, smooth) -> bool               param: index or id ('t1_level', 't3_mute'); smooth: M.SMOOTH name or index (omitted: song.perform.smooth)
//   stutter(on, len, mix)                            the old master stutter, now a held TRANSITION STUTTER: len an M.STUTTER_LENS index, mix 0..100
//   remix(mode, {length, quant, mix, target, seed, slice, curve, hold, amount, edit}) -> true
//                                                    DSP-88 TRANSITION: mode an M.REMIX_MODES name (or index); every option
//                                                    an M.REMIX_* name (or index), mix 0..100, target -1 (master) or a
//                                                    track, hold 1: runs until remixStop; amount 0..100 (CHOPPER's),
//                                                    edit an M.REMIX_EDITS name (SPLICER's). quant END (missing: song.remix's,
//                                                    then END): the length before the scene's end, up to it; held, at once.
//   remixStop(now)                                   a held one ends at the next grid point (now: at once, crossfaded)
//   bake(t, p) -> [notes]                            (the old name of render's notes: the screen asks render)
//   mangles() -> M.MANGLES   params() -> M.PARAMS   dests() -> M.DESTS (everything modulatable)    the engine's tables (model.js has the same)
//   limits() -> {limits, use, presets: what the song may use and does (SongLimits.h)}    limits(a preset's name | {...} | null: none)
//   mpe() -> {lower, upper: the member channels, bend, masterBend}    mpe({...}): set (Mpe.h)
//   voices() -> M.VOICES (every factory voice, every value: tests/s88voicedesign.cpp holds model.js to it)
// Capture and samples
//   startResample(track (-1 = master), bars)   finishResample()   grabTape(secsBack, secsLen) -> index
//   chop(sampleIndex, 'TRANSIENTS'|parts|'GRID', bpm, sixteenths) -> slices   slicesToKit(t, sampleIndex) -> bool
//   importSample(base64 of a file, name) -> index (-1 if it can't be read)    importPcm(base64 float32 interleaved, rate, name, channels?, wrap?) -> index
//   importWav(base64 of a WAV or AIFF, name) -> index, kept at its own rate (-1: neither; the platform decodes it, importPcm)
//   getSamples() -> [{index, name, group, cat, vel, rr, rate, root, loop, len, user, slices, lo, hi, tune, loopEnd}]
//   sampleBegin(frames, rate) -> ticket    samplePart(ticket, frame, base64 stereo PCM16) -> bool
//   sampleEnd(ticket, rate, name, wrap) -> sample index    sampleEnd(ticket) cancels the upload
//   sampleFit(bytes, scratch, largestBlock) -> bool    sampleGc(indices) -> number of SFZ samples freed
//   sampleZone(i, {group, root, lo, hi, vel, rr, tune, loop, peak}) -> true: an imported sample made an instrument's zone
//   getSample(i, startFrame?, frameCount?) -> {...that, pcm, right?: base64 of signed 16-bit little-endian channels}
// The AUDIO track (docs/STELLATE88.md section 44): takes and cubes kept by id in the engine's media store
//   audioImport(base64 of a file, name) -> id (-1: not a WAV or AIFF; the platform decodes it: the browser's decoder,
//                                     the host's readers)   audioImportPcm(base64 float32 interleaved, rate, channels, name) -> id
//   audioReserve() -> take id for a recording streamed to browser storage
//   audioList() -> [{id, kind, name, frames, bytes, rate, bpm, used, loaded, pts, dims}]
//   audioPeaks(id, from, to, cols) -> [lo, hi, ...]    audioPcm(id, from, to) -> base64 (a take: float32, stereo; a cube: 16-bit)
//   audioPut(id, {name, bpm, rate, more, open} or {kind: 'CUBE', name, pts, dims}, base64) -> id (0: a new id)    audioHash(id) -> a hash of its sound
//   audioEdit(id, op, from, to, {gain, effect, track, at}) -> the new take's id (-1 refused)    audioClipboard() -> frames
//   audioRecord(t, inBar, outBar (-1: STOP), countBars) -> bool   audioRecStop()   audioGc(ids kept) -> how many went
//   audioNext(id) -> the id the next take gets, at least that (each browser tab numbers its own takes)
//   audioInput(on) -> bool             (the microphone into the engine: false when there is none, or the person says no)
// THE LOOPER (docs/STELLATE88.md section 60): four loops on the transport, recorded from the input
//   loop(k, act) -> bool   act: REC PLAY DUB STOP CYCLE (the footswitch) UNDO REDO CLEAR HALF DOUBLE REVERSE
//   loopCapture(mask) -> arm the selected empty track loops together
//   loopSnapshot() -> saved loop data or FULL when the current take exceeds storage
//   loopSet(k, 'level' 0..200 | 'fade' 0..100 | 'track' -1..15, value)   loopSelect(k)   loopCc(cc, -1 none)   loopLearn(on)
//   loopKeep(k, t, bar) -> the take's id (-1): the loop a take, a clip on AUDIO track t
//   loopIo({io, trim, monitor}) -> {io, trim, monitor}: the round trip (samples reported), its hand trim (ms), MONITOR (61.5)
// RESAMPLE TO CUBE (section 46): a track's sound, or a take's region, as a cube (8 x 4 x 8 frames of 1024 points)
//   audioCube(t, name) -> bool (started)   audioCubeStatus() -> {state 0 idle, 1 rendering; done, of; id (0 none, -1 failed)}
//   audioCubeCancel()   audioCubeTake(id, from, to, name) -> the cube's id (-1)   audioCubePicture(id) -> [base64 int8 x 256]
// ADD RESYNTH kept (spec 57.8): resynthOf(group) -> { hop, g, n, r, a } (the sample's partials, a frame at a time), null
// THE GM CARD (docs/STELLATE88.md section 58): a card of samples, put in from ui/cards/NAME.json + .bin (the browser
// fetches them, ui/web-backend.js; the plugin and the native machine read them: Studio::readAsset)
//   card(name, on) -> {in, name, samples, bytes, programs: [{p, name, group, family, mode, env}], drums: {group, name,
//                     notes, env}} | {error}       cards() -> {NAME: that}     gmProgram(t, p) -> bool (p 128: the drum kit)
//   (a MIDI program change on a track's channel puts that program on it, the card in: the song comes back changed)
//   singer() -> {cards, tracks, singers, read}   loaded numbers and the singers requested on each singing track
//   sungFind({media, from, len}) -> {ok, notes: [{a, b, was}], curve, sure, chords} | {error}   what is sung in a take
//   sungState() -> {ready, making: [media, ...]}   whether the retuned takes are made
// The Table and the racks
//   tabletopHits(table, slot, from, to, bpm, note or -1) -> [at, note, how hard, ...]   what a thing on the Table will strike
//   tabletopHand(t, slot, thing, 'PLUCK', 'FINGER' or 'HIT', key (HIT: which part), how far along 0..1, how hard 0..1) -> bool   a hand on the strings of a thing on the Table
//   tabletopThrow(t, slot, which, from [x, y, z], how fast [x, y, z], how it turns [x, y, z], how it lies [x, y, z, w], which of the song's it was or -1) -> its number
//   tabletopLies(t, slot, number) -> null while it flies, [] when it is gone, or [on which slot, x, y, z, how it lies x, y, z, w]
//   tabletopWorn(t, slot, thing) -> [what, which, how, ...]   how worn a piano is by now
//   tabletopBroken(t, slot, thing) -> [form, parts, bonds, bonds, about, x, y, z, qx, qy, qz, qw, ...]   what of it is broken by now
//   fourthHits(hand, from, to) -> [at, meant, how, wheel, pin, lane, kind, ...]         what the Fourth Hand will do (kind 7, 8: over, MEANT of what began. 9, 10: a clutch slips, and holds)
//   handOn(t) -> bool                                 a hand plays the track by an effect's own controls: what a stopped song hushes is heard, as after a note
//   fourthTouch(t, slot or module, arbor or -1, radians, mm out) -> bool                           a finger on one of its wheels
//   insertListen(owner, slot, place, on, which) -> bool   hear what one insert does (place 0: a track's, 1: a group's, 2: a pad's, SLOT its pad and WHICH its insert, 3: the master's)
//   rackLook(serial, t, op, size, asks) -> true   asks what a rack's lamps read: it comes with the status, as `rack` (RackLook.h)
//   tapWatch(place, index, slot, kind) -> {id, error?}   watch the sound at one place, for a scope or a meter
//   tapStop(id) -> bool   tapStopAll()   tapPack(id?) -> base64: what is watched, or one of them
// The library (plugin: ~/Music/STELLATE 88/; browser: IndexedDB)
//   listSongs() -> [{name, modified, png}]   saveSong(name, pngBase64) -> bool   createSong(name, pngBase64) -> bool (exclusive)   loadSong(name) -> pngBase64   deleteSong(name)
//   listPresets(kind) -> [{name, modified, json}]   savePreset(kind, name, json) -> bool   deletePreset(kind, name)
//   exportFile(name, base64, mime) -> path|name ('' if cancelled)   (a save dialog / a download)
//   importFile(['png', 'wav', ...]) -> {name, base64} | null           (an open dialog / a file input)
//   importFiles(['wav', 'sfz', ...]) -> [{name, base64}] | null       (several at once: an instrument's files)
// The keyboard and the clipboard (app: its host; browser: navigator.clipboard)
//   clipboardSet(text) -> bool   clipboardGet() -> text | null   the system's clipboard (M.clipboard: the text fields' cut, copy, paste)
//   keyFocus(on) -> bool          a text field is open (on) or closed: the editor takes the keyboard's focus from the host
// The microcode's tests (section 49): one run of a program, as the core's interpreter runs it
//   microRun(prog, inL, inR, knobs4, rate) -> [L, R]   noteEval(design, inputs, salt, key, steps, chord) -> the notes it makes
//   voiceRun(prog, phase, rate | rates, knobs4) -> L, a sample at a time at a voice's rate (LIVE, spec 52), or null
//   microVerify(prog) -> {ok, cost, error, latency}   the program as the engine verifies it (its price, its frame's latency)
//   microRest(prog) -> {ok, can, why, key, settles, free, runs, still, pos, kept, of}   may this program rest when nothing comes in
//   restingNow(t) -> [slot, ...]   the inserts asleep now          restOn(on)   whether anything may rest at all
//   builtCheck(desc) -> {ok, error, slots}            a BUILT instrument checked as the engine will build it (Built.h)
// ====END
//
// Event "s88status", about 30 times a second, JSON text:
//   { tracks: n, meters: [n + 1] (the tracks, then the master; peaks, decaying), activity: [n][8] (voice levels), heldNotes: [n][] (gated MIDI pitches),
//     pool: [n] (each track's slots in use), slots, slotsMax (the machine's, and the pool), stolen: [n] (notes the budget took), prog: [n], transport: {playing, posSteps, bar, rec, mode, metro, bpm}, fill,
//     playStep: [n], playPass: [n] (the pass of the pattern playing, for its SUBs), playBefore: [n] (its passes in the song's earlier sections), cur: [n] (pattern playing), queued: [n] (-1 or the pattern waiting for the bar),
//     tablePos: [n] (each track's first TABLE operator on its most recent voice: [x, y, z], 0..127 along each axis (as pos) of
//       its set's lattice; before a note, where pos/posY/posZ put it; null on a track without a TABLE operator),
//     cubePos: [n][4] (each cube operator's place on the newest voice, [x, y, z] 0..127, or null),
//     pathPos: [n][4] (each path of the sound on the newest voice: [x, y, z (0..127), the place it left, the place it heads
//       for, 0..1 along the leg], or null: docs/CUBE.md part two),
//     lfoPos: [n][4] (each LFO's place in its cube on the newest voice, [x, y, z] 0..127 with its SHAPE routes added: a CUBE
//       LFO's, a closed-form shape's in LFO SHAPES; null for a generator: docs/CUBE.md, the LFO cube),
//     filtPos: [n] (where the newest voice's filter is: [cut, res, env] in the patch's units, CUT and RES with their routes
//       and lanes; null with no voice or no filter),
//     eq: [n] (each strip EQ as heard, a lane applied: [low, mid, midF, high] 0..127; null when flat or off),
//     playPos: [n] (where the sounding voices read, for a cursor over a waveform or a cube: up to four voices, the most
//       recent first, each SAMPLE or TABLE operator: {op, voice, kind: 'SAMPLE', sample (its name), pos 0..1 through the
//       zone or slice, loop [a, b] in the same or null, rev} or {op, voice, kind: 'TABLE', pos 0..1 along X, frame (a
//       row's fractional frame; a cube: tablePos)}; null when nothing sounds),
//     chordProg and chordIndex (active sequence and entry, both -1 when stopped or empty),
//     scenePending (-1 or the scene waiting for the bar), section (the song's section playing, -1 looping a scene), scene (the
//     scene playing: the section's, or the one looping), loopScene (true: looping a scene, false: playing the song),
//     stutter (the TRANSITION armed or running), reduction (limiter dB),
//     speechNow: {k, word, f1, f2, t}, resample: 0 idle | 1 waiting for the bar | 2 recording,
//     samplesVersion, songVersion, params: [273] (M.PARAMS order: a track's LEVEL PAN CUTOFF RES DRIVE ENV DECAY AGE
//     SEND A B C and EQ LOW MID MIDF HIGH, for 16 tracks, then MASTER, RETURN A-C, STUTTER, STUTTER LEN, TRANSITION MODE, LEN, MIX, each GROUP's five, the master EQ's four),
//     tape: [256] (sometimes), tapeSecs,
//     mix: { MXA-88, for the MIX page (src/stellate88/Mix.h MixStatus)
//       bands: [n][5] dB (SUB <120, LOW 120-500, MID 500-2k, PRESENCE 2k-6k, AIR >6k; -100 silent), role: [n] M.ROLES name
//       (resolved, never AUTO), comp: [n] drive/resonance compensation dB, lufsM, lufsS, lufsI (momentary, short-term,
//       integrated since play), truePeak (dBTP, held 3 s), limiter (dB), glue: [3] (dB per band), bus (the bus compressor's, dB), tape (saturation,
//       dB under the signal), latency (samples: the PDC's delay and the limiter's lookahead, as the host is told),
//       pdc: {on, total (the delay the PDC adds now), tracks: [n], buses: [n] (each one's latency), rate} (samples; section 69),
//       the MXA-88 desk (section 35): corr (the output's phase correlation, -1..+1), mid, side (dB), masterEq (the
//       master EQ working), userLevels: [[track, slot, program, input peak, output peak]] for running USER inserts,
//       dyn: [n] (each strip's dynamics now, dB of reduction), buses: [{peak, dyn}] (the
//       GROUPs' meters), pads: [n][8] (each split pad strip's meter, 0 when it is not split) },
//     remix: (the TRANSITION) { state 'IDLE'|'ARMED'|'RUNNING'|'ENDING', mode (the one sounding; AUTO's pick) | null, target,
//       progress 0..1, transition (it ends with the scene), startIn (armed: sixteenths until it starts), left (sixteenths until it ends) } }
//
// ============================================================================ M, for the screen
// Everything model.js defines (tables, constructors, M.MANGLES, M.INSERT_TYPES, M.PARAMS ...), plus:
//   track.inserts          Ordered processor chain ({type, p, mix, mode, on}).
//   M.ready                Promise: the song, settings and samples are in. Await it before drawing.
//   M.backend              'app' | 'web'        M.plugin  true inside the plugin
//   M.call(cmd, ...args)   the native function, a Promise
//   M.song                 the song. It is never written in: a change is another song, which shares what is the same with this
//                          one (ui/os/doc/ops.js), then M.commit() (sent at most 20 times a second)
//   M.commit()             send the song      M.updateFx(k), M.applyLevels(): the same
//   M.loadSong(json)       replace the song and send it      M.newSong()  the demo song      M.songJSON()
//   M.onSongChanged(song)  set by the screen: the engine changed the song (recorded notes, slicesToKit)
//   M.onGrown(mb)          set by the screen: the engine has taken more memory for the song, so many MB in all (M.grown; Heap.h)
//   M.onLeft(list)         set by the screen: what the engine has no memory for (Reckon.h: [{kind, what, where, say}]), and plays without
//   M.onRecord()           set by the screen: notes were recorded       M.onStatus(st)  every status
//   M.onSamplesChanged()   set by the screen: the sample list changed
// Live state (updated from the status)
//   M.meters               Float32Array(17): [0..15] the tracks, [16] the master     M.masterMeter (the same as [16])
//   M.masterLR             [left, right]: the master's two sides, each its own peak
//   M.mts                  the DAW's tuning's name while MTS-ESP plays it (the plugin, where the song has none), or ''
//   M.activity[t]          Float32Array(8) voice levels      M.pool  Int32Array(8)  each track's slots in use (M.status.slots, slotsMax, stolen: section 22)
//   M.transport            {playing, posSteps, bar, bpm} read only; mode, rec, metro, quant settable (sent)
//   M.fill, M.modWheel     settable (sent)                   M.speechNow, M.singer, M.rec (resample), M.tape
//   M.trackState[t]        {queued, pass}                    M.scenePending   M.stutterOn   M.status (the last)
//   M.tablePos[t]          [x, y, z] 0..127 or null: where track t's TABLE operator reads in its set (the cube view's point)
//   M.eqNow[t]             [low, mid, midF, high] 0..127 or null (flat): track t's strip EQ as heard, a lane applied (14.1)
//   M.playPos[t]           null or [{op, voice, kind: 'SAMPLE' | 'TABLE', sample, pos, loop, rev, frame}]: where track t's sounding voices read
//   song.tracks[t].playStep, .cur                            written in place from the status
// Transport and notes
//   M.start() (the browser's audio, on a click; the plugin's is always on)   M.started()   M.sampleRate()   M.stepSamples()
//   M.play()  M.stop()  M.noteOn(t, n, v)  M.noteOff(t, n)  M.pitchBend(t, semis, note?)  M.liveNoteOn(t, n, v)  M.liveNoteOff(t, n)  M.keyIn(t, n, v)  M.allOff()  M.allOffSoft()
//   M.say(t)  M.select(t)  M.settings(o)  M.queuePattern(t, p)  M.recordLane(t, value)
// Scenes, perform
//   M.launchScene(id|i)    the scene from the next bar, then it loops (song v3: its rests are silent)
//   M.locate(sectionOrBar) M.loopScene(on)   the song from a section ({bar: n} for a bar); loop the scene playing, or back to the song
//   M.motion(param, points, play) M.motionStop(param)   a perform gesture in musical time (points [{t: steps, v}])
//   M.recordLane(t, p, dst, vals, play) -> op   the op writing a lane (applied with M.applyOp when the screen has one, else here)
//   M.render(t, p, bars?) -> [notes]            the pattern's output (ghost notes)     M.spell(chord, prev, low) -> notes
//   M.smartMix(opts?) -> {ops, report}  SMART MIX (above): the screen applies ops as one undo step and shows the report
//   M.ramp(param, value, smooth?)   param: index or id; smooth: M.SMOOTH name (default song.perform.smooth)
//   M.stutter(on, len?, mix?)       hold: on true, let go: on false
//   M.paramIndex(id) or (t, key)    a parameter's index: 't2_cutoff', or (1, 'CUTOFF'); (-1, 'MASTER') for the master's (model.js)
//   track.decay                     the DECAY macro (0..100, 50 as written): host parameter T<n> DECAY
// Tracks and scenes are edited by the screen's kernel, as undoable ops (os/doc/edits.js), and sent with the song
// Mangles
//   GROOVE mangles: p.genre names a Stellate genre; the bridge writes its drum lanes into p.lanes when it sends the song
// Capture and samples
//   M.startResample(track, bars)  M.finishResample()  M.grabTape(back, len)  M.tapeEnvelope(cols)
//   M.chop(si, how)  M.slicesToKit(t, si)  M.importSample(arrayBuffer, name)  M.getSample(i)  M.samples
// The library and files
//   M.files.listSongs()  .saveSong(name, png)  .loadSong(name)  .deleteSong(name)
//   M.files.listPresets(kind)  .savePreset(kind, name, json)  .deletePreset(kind, name)
//   M.files.exportFile(name, base64, mime)  .importFile(exts)
//   M.enableMidi()         a browser only: Web MIDI keyboards play the selected track (the plugin gets MIDI from the host)
//   M.midiPorts()  M.midiSetup({out, offset, clock, src, clockIn})  M.midiClock()   MIDI out and the clock (section 60):
//                          the browser's devices; the setup (the clock's ports and the offsets go to the engine, midiOut;
//                          src 1: MIDI clock in leads in a browser, the host in the plugin); the clock in's {lock, bpm, playing}
//   M.midiSysex(bytes, port)  M.onMidiSysex   system-exclusive out and in (section 70: FM voices and banks)
// =========================================================================================
(function () {
'use strict';
const app = window.__S88_APP__ && window.__S88_APP__.backend;
const web = !app && window.S88Web;
if (!app && !web) return;
/** @type {S88Model} */
const M = window.S88, log = window.S88Faults || console;
if (window.S88Web) M.sampleHost = window.S88Web;
M.plugin = !!app;
M.backend = app ? 'app' : 'web';

// ------------------------------------------------------------------ calling native
/** @type {EngineCall} */
let call;
if (app) {
  const calls = new Map();
  let nextId = 1e9; // clear of the host's own
  app.addEventListener('s88complete', (/** @type {{ promiseId: number, result: any }} */ { promiseId, result }) => {
    const done = calls.get(promiseId);
    if (done) { calls.delete(promiseId); done(result); }
  });
  call = (cmd, ...args) => new Promise((resolve, reject) => {
    const id = nextId++;
    // Only an app wraps the score, to avoid repeatedly escaping its JSON in the event.
    calls.set(id, cmd === 'getSong' || cmd === 'getPageSong' ? (/** @type {string} */ encoded) => {
      try { resolve(new TextDecoder().decode(fromBase64(encoded))); }
      catch (error) { reject(error); }
    } : resolve);
    app.emitEvent('s88invoke', { name: 's88', params: [cmd, ...args], resultId: id });
  });
} else call = /** @type {S88WebApi} */ (web).call; // (no app: the web's, checked above)
/** @type {(name: string, fn: (e: any) => void) => void} */
const onEvent = (name, fn) => (app || /** @type {S88WebApi} */ (web)).addEventListener(name, fn);
// Check both the named methods and direct M.call users (film, loops,
// Tape Table). The note and video editors locally bake a missing render.
const invoke = call;
call = (cmd, ...args) => {
  // (a command is only tried: nothing is heard of it)
  if (M.onlyTried?.(cmd)) return Promise.resolve(null);
  if ((M.refusedSong !== undefined || restoring) && ['setSong','replaceSong','ownSong','pageSong','setValues','editSong'].includes(cmd))
    return Promise.resolve(false);
  if (privatePlayback()) {
    if (cmd === 'transport' && args[0]?.rec) {
      M.stopPreview?.();
      M.flush();
    }
    if (cmd === 'loopKeep') return Promise.resolve(-1);
    if (['render','bake','getSong','recordLane'].includes(cmd)) return Promise.resolve(null);
    if (['audioRecord','audioCube','startResample','slicesToKit','loopCapture'].includes(cmd)
        || (cmd === 'loop' && ['REC','DUB','CYCLE'].includes(args[1]))
        || (cmd === 'tableAct' && ['RECORD','DUB'].includes(args[0])))
      return Promise.resolve(false);
    if (cmd === 'smartMix' && args[0]?.song == null)
      args[0] = { ...args[0],song:M.songForEngine() };
  }
  if (cmd === 'grabTape' && !cleanTape(args[0],args[1])) return Promise.resolve(-1);
  return invoke(cmd,...args);
};
M.call = call;
// the system's clipboard and the keyboard: in an app its host's (SystemClipboard; the editor grabs the keyboard's focus
// from the host while a field is open, as hosts keep keys for themselves), in the native machine SDL's (its host.js)
M.clipboard = app ? { write: s => call('clipboardSet', String(s)), read: () => call('clipboardGet') } : /** @type {S88WebApi} */ (web).clipboard || null;
M.keyFocus = app ? on => call('keyFocus', !!on) : /** @type {S88WebApi} */ (web).keyFocus || null;

// ------------------------------------------------------------------ the song
/** @type {ReturnType<typeof setTimeout> | null} */
let commitTimer = null;
let lastCommit = 0, songVersion = -1, samplesVersion = -1, restored = -1;
// GROOVE mangles name a genre; the engine plays its drum lanes, written into p.lanes from the Stellate genres as the
// song is sent (never into the song itself: the screen's song changes only by its ops)
/** @type {Map<string, string | null>} */
const lanesCache = new Map();
/** a GROOVE's genre's drum lanes, as text @param {string} name @returns {string | null | undefined} */
function lanesOf(name) {
  const B = M.band; if (!B || !B.genre || !name) return null;
  if (!lanesCache.has(name)) { const g = B.genre(name); lanesCache.set(name, g && g.drums ? (typeof g.drums === 'string' ? g.drums : Object.entries(g.drums).map(([L, steps]) => L + steps).join('')) : null); }
  return lanesCache.get(name);
}
/** @type {(k: string, v: any) => any} */
const withGrooves = (k, v) => {
  if (k === 'kindWas' || k === 'preset' && v && v.sum !== undefined || k === 'mixWas' || k === 'midiKnobs' || k === 'shaped' || (k === 'chalk' || k === 'lock') && v && typeof v === 'object' || (k === 'mic' && v && v.name !== undefined && v.near !== undefined)) return undefined; // (a track's other kinds, and the mix before its console: the screen's alone)
  if (v && v.type === 'GROOVE' && v.p && typeof v.p === 'object' && !Array.isArray(v)) { const name = v.p.genre || v.p.text, lanes = lanesOf(name); if (lanes) return Object.assign({}, v, { p: Object.assign({}, v.p, { lanes, lanesOf: name }) }); }
  return v;
};
// the song as the engine reads it (version 5)
// (a track whose instrument is a studio of several parts, as the tracks that play it: os/core/hosts.js)
// The engine sees the operator bindings of a fitted control. A hand edits
// its public address, so withdraw that lane from live playback until undo or stop.
const heldModels = new Map();
M.modelEdits = (ops, undo) => {
  if (!T.playing) return;
  const lanes = M.song.automation || [];
  for (const op of ops) {
    const [root,t,patch,inst,controls,key] = op.path;
    if (root !== 'tracks' || patch !== 'patch' || inst !== 'instrument' || controls !== 'controls') continue;
    for (const lane of lanes) {
      const target = lane.target;
      if (!lane.id || lane.on === 0 || lane.on === false || target.track !== t || !target.param.startsWith('model:')) continue;
      if (key != null && target.param !== 'model:' + key) continue;
      if (undo) heldModels.delete(lane.id);
      else heldModels.set(lane.id,lane);
    }
  }
  for (const [id,lane] of heldModels) if (!lanes.includes(lane)) heldModels.delete(id);
};
function releaseModels() {
  if (!heldModels.size) return;
  heldModels.clear();
  M.commit();
}
const playedSong = (/** @type {any} */ whole, live = false) => {
  const current = whole === M.song;
  // A bar tempo lands in one block. An ordinary fader edit glides for
  // two seconds. This constant map exists only in the live playback copy.
  if (current && T.playing && M.tappedBpm && whole.bpm === M.tappedBpm && !whole.tempo?.length) {
    whole = { ...whole, tempo:[{ bar:0, bpm:whole.bpm }] };
  }
  if (M.txPlayed) whole = M.txPlayed(whole);
  if (M.playFrozen) whole = M.playFrozen(whole);
  if (/** @type {any} */ (M).envPlayed) whole = /** @type {any} */ (M).envPlayed(whole); // (an envelope in beats: os/core/envelope-kinds.js)
  if (M.vowelPlayed) whole = M.vowelPlayed(whole);
  const H = /** @type {any} */ (M).hosts;
  const tempo = window.S88Automation?.tempoLine(whole);
  if (tempo) whole = { ...whole, tempo };
  const plan = M.stickyPlan?.(whole);
  let autos = window.S88Automation?.forEngine(whole, H && ((/** @type {any} */ x) => H.expand(x, false)), plan) || [];
  if (plan) whole = { ...whole, tracks: plan.tracks };
  if (live) {
    if (current && T.playing && heldModels.size)
      autos = autos.filter((/** @type {{id:string}} */ row) => !heldModels.has(row.id));
    M.lanesPlayed = autos;
  }
  const withLanes = (/** @type {any} */ x) => autos.length ? { ...x, autos } : x;
  // (what the labs are set to is the screen's alone: a knob turned there sends the engine nothing)
  const s = whole?.labs || whole?.score || whole?.drawings || whole?.videoLab ? { ...whole } : whole;
  if (whole?.drawings) delete s.drawings;
  if (whole?.videoLab) delete s.videoLab;
  if (whole?.labs) delete s.labs;
  if (whole?.score) delete s.score;
  // A video edit (especially a 64-frame print) should never reload the audio engine.
  if (s?.film) {
    const { film, ...music } = s;
    if (film.linked) {
      music.scenes = s.scenes.map((/** @type {any} */ {picture, ...sc}) => sc);
      music.sections = s.sections.map((/** @type {any} */ {picture, entrance, ...sec}) => sec);
    }
    return withLanes(H ? H.expand(music,current) : music);
  }
  return withLanes(H ? H.expand(s,current) : s);
};
M.songForEngine = (source=M.song) => JSON.stringify(playedSong(source), withGrooves);
// what the engine has: the song as last sent. It is that song itself, since none is ever written in, so what is still the same
// object in the next one is not looked at, and what one value costs here is the way to it. An edit to patches alone goes as setValues, its changed values
// ([path, value] pairs: a slider on SOUND, TABLE or MOD), not the whole song: the browser's engine reads a song in its
// audio thread, and a whole song every 50 ms of a drag was heard as glitches.
// the engine keeps them in its copy and reads nothing else again (a VIDEO fader's drag chopped the music)
/** @type {any} */
let sent = null;
/** the song that was sent, as the screen has it, and who is who in it (M.whos) @type {{ song: Song, whos: any } | null} */
let sentOf = null;
/** which document the engine has (M.standing) @type {number | undefined} */
let sentDoc;
/** Keep subsequent edits off the old song until the whole score is accepted.
 * @type {{fresh: boolean, edited: boolean} | null} */
let opening = null;
// a mix move (a fader, a send, an insert's knob) goes as a value too
const MIX_TRK_SCALAR = new Set(['level', 'pan', 'width', 'mute', 'solo', 'phase']);
const MIX_GRP_SCALAR = new Set(['level', 'pan', 'vca', 'mute', 'solo']);
const MIX_TOP_SCALAR = new Set(['master', 'bpm', 'swing']);
const MIX_BUS_SCALAR = new Set(['consoleDrive', 'consoleOn', 'gain', 'monoBass', 'monoHz', 'width', 'comp', 'glue', 'tape', 'limiter', 'ceiling', 'bits', 'dither', 'bus', 'busThr', 'busRatio', 'busAtk', 'busRel', 'busMake', 'busMix', 'busHp']);
const isMixPath = (/** @type {(string | number)[]} */ path) => {
  const n = path.length;
  if (path[0] === 'tapeTable') return path[1] !== 'tape'; // (a head slid, a log leaned in)
  if (n === 1) return MIX_TOP_SCALAR.has(String(path[0]));
  if (n === 2 && path[0] === 'mix') return MIX_BUS_SCALAR.has(String(path[1]));
  if (n === 3 && path[0] === 'mix' && path[1] === 'eq') return true;
  if (path[0] === 'mix' && path[1] === 'inserts' && typeof path[2] === 'number') // (the master's inserts, as a track's)
    return n === 4 ? path[3] === 'mix' || path[3] === 'on' : n === 5 && path[3] === 'p' && typeof path[4] === 'number';
  if (path[0] === 'tracks' && typeof path[1] === 'number') {
    const k = String(path[2]);
    if (n === 3) return MIX_TRK_SCALAR.has(k);
    if (n === 4) return k === 'sends' || k === 'eq';
    if (n === 5) return k === 'inserts' && (path[4] === 'mix' || path[4] === 'on' || path[4] === 'drone' || path[4] === 'tabletop' || path[4] === 'fourth'); // (the Drone Lab's whole state, the Table's, the Fourth Hand's, as text)
    if (n === 6) return k === 'inserts' && path[4] === 'p' && typeof path[5] === 'number';
  }
  if (path[0] === 'buses' && typeof path[1] === 'number') {
    const k = String(path[2]);
    if (n === 3) return MIX_GRP_SCALAR.has(k);
    if (n === 4) return k === 'sends' || k === 'eq';
    if (n === 5) return k === 'inserts' && (path[4] === 'mix' || path[4] === 'on');
    if (n === 6) return k === 'inserts' && path[4] === 'p' && typeof path[5] === 'number';
  }
  return false;
};
/** X with VALUE at PATH: a new object as far as the path goes, and the rest the same ones
 * @param {any} x @param {(string | number)[]} path @param {any} value @param {number} [i] @returns {any} */
const placed = (x, path, value, i = 0) => {
  if (i === path.length) return value;
  const k = path[i];
  if (k === undefined) return x;
  const to = Array.isArray(x) ? x.slice() : { ...x };
  to[k] = placed(to[k], path, value, i + 1);
  return to;
};
/** what the engine plays now, written in the song: by the document, where there is one @param {{ path: (string | number)[], value?: any }[]} ops */
const write = ops => {
  if (M.onEngineOps) { M.onEngineOps(/** @type {EngineOp[]} */ (ops)); return; }
  M.song = ops.reduce((s, { path, value }) => placed(s, path, value), M.song);
};
/** the same all the way down (what is undefined is not there, as in the text that is sent) @type {(x: any, y: any) => boolean} */
const alike = (x, y) => {
  if (x === y) return true;
  if (!x || !y || typeof x !== 'object' || typeof y !== 'object' || Array.isArray(x) !== Array.isArray(y)) return false;
  if (Array.isArray(x)) return x.length === y.length && x.every((v, i) => alike(v, y[i]));
  for (const k in x) if (x[k] !== undefined && !alike(x[k], y[k])) return false;
  for (const k in y) if (y[k] !== undefined && x[k] === undefined) return false;
  return true;
};
/** what is another value in B, song A having been sent. CURS is given the patterns that the engine plays already: they are not sent
 * @type {(a: any, b: any, curs?: [(string | number)[], any][]) => [(string | number)[], any][] | null} */
const patchEdits = (a, b, curs) => {
  if (!a || !b || a.v !== M.SONG_VERSION || !Array.isArray(a.tracks) || !Array.isArray(b.tracks) || a.tracks.length !== b.tracks.length) return null;
  /** @type {[(string | number)[], any][]} */
  const out = [];
  /** @type {(x: any, y: any, path: (string | number)[], inPatch: boolean) => boolean} */
  const walk = (x, y, path, inPatch) => {
    if (out.length > 64) return false;
    if (x === y) return true;
    // a rack's design, and the set printed from it: what changed in it, and a part of it whole where its shape did (a
    // cable). A whole song for each step of a rack's knob held the audio thread longer than a block lasts
    if (path.length === 2 && (path[0] === 'micro' || path[0] === 'tables')) {
      const from = out.length; if (part(x, y, path)) return true;
      out.length = from; out.push([path.slice(), y]); return out.length <= 64;
    }
    // a pattern drawn in: that pattern whole (a whole song for each note put down was 5 to 10 ms on the audio thread)
    if (path.length === 4 && path[0] === 'tracks' && path[2] === 'patterns' && x && y) { if (!alike(x, y)) out.push([path.slice(), y]); return out.length <= 64; }
    // a track's pattern now (cur) as the screen copied it from the engine: the engine has it already (a whole song
    // sent back for it was 9 ms on the audio thread, on every page change while playing)
    if (path.length === 3 && path[0] === 'tracks' && path[2] === 'cur' && M.status && Array.isArray(M.status.cur) && M.status.cur[Number(path[1])] === y) { curs?.push([path.slice(), x]); return true; }
    const tx = typeof x, ty = typeof y;
    if (x === null || y === null || tx !== 'object' || ty !== 'object') {
      if (tx === 'number' && ty === 'number' || tx === 'string' && ty === 'string' || tx === 'boolean' && ty === 'boolean') {
        if (!inPatch && !isMixPath(path)) return false;
        out.push([path.slice(), y]);
        return true;
      }
      return false;
    }
    if (Array.isArray(x) !== Array.isArray(y)) return false;
    if (Array.isArray(x)) { if (x.length !== y.length) return false; for (let i = 0; i < x.length; ++i) { path.push(i); const ok = walk(x[i], y[i], path, inPatch); path.pop(); if (!ok) return false; } return true; }
    const kx = Object.keys(x), ky = Object.keys(y);
    if (kx.length !== ky.length) return false;
    for (const k of ky) {
      if (!(k in x)) return false;
      path.push(k);
      const ok = walk(x[k], y[k], path, inPatch || (path.length === 3 && path[0] === 'tracks' && (k === 'patch' || k === 'kit')));
      path.pop();
      if (!ok) return false;
    }
    return true;
  };
  /** @type {(x: any, y: any, path: (string | number)[]) => boolean} */
  const part = (x, y, path) => {
    if (x === y) return true; if (out.length > 48) return false;
    const deep = x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y), keys = deep ? Object.keys(y).filter(k => y[k] !== undefined) : [];
    if (!deep || keys.length !== Object.keys(x).filter(k => x[k] !== undefined).length || keys.some(k => x[k] === undefined)) { if (path.length === 2) return false; out.push([path.slice(), y]); return true; }
    return keys.every(k => { path.push(Array.isArray(y) ? +k : k); const ok = part(x[k], y[k], path); path.pop(); return ok; });
  };
  return walk(a, b, [], false) && out.length <= 64 ? out : null;
};
/** @type {any} */ (M).editsBetween = patchEdits; // (for the tests)
// any other change: the places it is at ([path, value], or [path] for what is gone), for the engine's editSong. Null when
// most of the song is new, or when a recording may come with it
/** @type {(a: any, b: any) => any[][] | null} */
const songEdits = (a, b) => {
  if (!a || !b || (a.v || 0) < 4 || a.v !== b.v) return null;
  /** @type {any[][]} */ const out = [];
  /** @type {(x: any, y: any, path: (string | number)[]) => void} */
  const walk = (x, y, path) => {
    if (x === y) return;
    const deep = x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y);
    if (!deep || (Array.isArray(y) && x.length !== y.length)) { out.push([path, y]); return; }
    if (Array.isArray(y)) { for (let i = 0; i < y.length; ++i) walk(withGrooves('', x[i]), withGrooves('', y[i]), path.concat(i)); return; }
    for (const k of new Set(Object.keys(x).concat(Object.keys(y)))) {
      const p = withGrooves(k, x[k]), q = withGrooves(k, y[k]); if (q !== undefined) walk(p, q, path.concat(k)); else if (p !== undefined) out.push([path.concat(k)]);
    }
  };
  walk(a, b, []); if (out.length > 400 || out.some(e => e[0][0] === 'loops' || e[0][0] === 'tapeTable' || (e[0].length === 1 && e[0][0] === 'tracks'))) return null;
  return JSON.parse(JSON.stringify(out, withGrooves));
};
/** @type {any} */ (M).placesBetween = songEdits; // (for the tests)
// A status queued before this edit still has the previous parameter values.
let sentRevision = 0, receivedRevision = 0, wholeRevision = 0;
/** the first status after the engine has an edit may have been made before it: its values are not the engine's own changes */
let early = false, answeredAt = 0;
/** @param {string} cmd @param {unknown} data */
function sendEdit(cmd, data, fresh = false) {
  const revision = ++sentRevision;
  const whole = cmd === 'setSong' || cmd === 'replaceSong';
  if (whole) wholeRevision = revision;
  const answered = () => {
    receivedRevision = Math.max(receivedRevision, revision);
    early = true;
    answeredAt = performance.now();
    statusOf()?.answered();
    lookAgain();
  };
  // Observe the same reply as the sender. An extra await here would leave
  // the score pending through the next command's reply (for example play).
  const reply = whole ? call(cmd, data, +fresh) : call(cmd, data);
  void reply.then(answered, answered);
  return reply;
}
// Keep reads closed until the engine acknowledges the restoration, even
// when a room closes between the request and the reply.
let sentPreview = false, restoreRevision = 0;
const privatePlayback = () => sentPreview || receivedRevision < restoreRevision || M.previewing?.();

// The rolling tape contains the master's last 30 seconds, even after
// the pane closes. Only expose audio written since the restoration.
const tapeClock = () => web ? web.context()?.currentTime ?? 0 : performance.now()/1000;
let cleanSince = -Infinity;
/** @param {number} back @param {number} length */
function cleanTape(back, length) {
  if (privatePlayback()) return false;
  const clean = tapeClock()-cleanSince;
  return clean >= 30 || (back <= clean && length <= back);
}
// ---- the host saves its song at any time, and asks the engine for it. What is only heard (a rack that is looked at, a pattern or
// a value that is tried, the song before a change) is no part of it. So the song without that is sent first, and is taken back
// when the two are one again. (A browser's page saves its song itself)
/** what the engine was told of it: the text, or null @type {string | null} */ let ownText = null;
/** @type {any} */ let ownOf = null;
/** @param {any} source what is heard */
function tellOwn(source) {
  if (M.refusedSong !== undefined || !app) return;
  if (!M.ownSong || source === M.song && !M.heardOnly?.()) return;
  const song = M.ownSong();
  if (ownText !== null && song === ownOf) return;
  const text = M.songForEngine(song);
  ownOf = song;
  if (text === ownText) return;
  ownText = text;
  call('ownSong', text).then(ok => { if (ok === false && ownText === text) { ownText = null; log.error('the song to save was refused'); } });
}
/** all that is heard is the song's own, and the engine has it */
function ownAgain() {
  if (ownText === null || !songItself || M.heardOnly?.()) return;
  ownText = ownOf = null;
  void call('ownSong', null);
}
// ---- the engine has the song as it is played: a studio as its several tracks, and nothing of the labs, the film or a track's other
// kinds. So the page's own song goes to the plug-in too, whole, for the host to save beside that, a moment after the last change
/** what the plug-in was given last @type {string | null} */ let pageText = null;
/** @type {ReturnType<typeof setTimeout> | null} */ let pageTimer = null;
let pageSince = 0;
function tellPage() {
  if (pageTimer) clearTimeout(pageTimer);
  pageTimer = null;
  if (restoring || M.refusedSong !== undefined || !app || !M.ownSong || !M.onHostSong) return;
  if (commitTimer || unheard()) { pageSoon(); return; } // (the engine's song and this are to be the same one)
  const text = JSON.stringify(M.ownSong());
  if (text === pageText) return;
  pageText = text;
  void call('pageSong', text, songVersion).then(ok => { if (ok === false && pageText === text) { pageText = null; pageSoon(); } });
}
/** it is a long text: told when the hand has rested, or after three seconds of it */
function pageSoon() {
  if (!app) return;
  if (pageTimer) clearTimeout(pageTimer); else pageSince = performance.now();
  pageTimer = setTimeout(tellPage, Math.max(0, Math.min(400, pageSince + 3000 - performance.now())));
}
/** An app is about to close: it gets what the page has not told it yet */
M.tellHost = () => { M.flush(); tellPage(); };
/** the song that the host kept with GOT, the engine's: the page's own, with what the engine has done since; or null
 * @param {any} got @returns {Promise<any>} */
async function pagesOwn(got) {
  const text = app && await invoke('getPageSong');
  if (!text || text === 'null') return null;
  const original = M.openingText;
  M.openingText = text;
  const kept = JSON.parse(text);
  if (kept?.refused) {
    M.openingText = original ?? text;
    throw new Error('The engine refused the session');
  }
  const { song, sent: then } = kept || {}, H = /** @type {any} */ (M).hosts;
  M.openingText = JSON.stringify(song) ?? text;
  if (M.songInputError(song)) throw new Error('Unreadable page song');
  if (!got) return song;
  let own = song;
  if (then) {
    // (the page may still be loading)
    if (!M.follow && typeof document !== 'undefined' && document.readyState === 'loading') await new Promise(done => document.addEventListener('DOMContentLoaded', done, { once: true }));
    if (!M.follow) throw new Error('Cannot reconcile the saved song');
    if (H) H.expand(song, true); // (which of the engine's tracks are parts of which studio)
    const strip = (/** @type {any} */ x) => H ? H.strip(x, song) : x;
    own = M.follow(strip(then), strip(got), song, (/** @type {any[]} */ path) => path);
  }
  // (these are the engine's to say)
  const tracks = own.tracks.map((/** @type {any} */ tr, /** @type {number} */ t) => ({ ...tr, cur: got.tracks[t]?.cur ?? tr.cur }));
  own = { ...own, tracks };
  if (got.loops) own.loops = got.loops;
  if (own.tapeTable && got.tapeTable?.tape) own.tapeTable = { ...own.tapeTable, tape: got.tapeTable.tape };
  return own;
}
/** was the open song what was sent last? (Not a preview of it, nor the one it is compared with) */ let songItself = true;
let restoring = false, openPending = false;
// A document revision alone (for example undo) is not an open.
M.openPerformance = () => {
  if (restoring) return;
  // A hand on the incoming document can move before its reply arrives.
  heldModels.clear();
  openPending = true;
  M.replaceAtBar = false;
};
/** @param {boolean} [heard] the notes that the engine recorded are fetched already */
const sendSong = heard => {
  if (restoring || M.refusedSong !== undefined) { commitTimer = null; return; }
  // An explicit resend, bar replacement or preview needs the whole score
  // now. It supersedes the outstanding request and carries its open flag.
  if (opening && !openPending && sent && !M.replaceAtBar && !privatePlayback()) {
    opening.edited = true;
    commitTimer = null;
    return;
  }
  if (!heard && overNotes()) { void notesFirst(); return; }
  sendPlayed();
  ownAgain();
  pageSoon();
};
const sendPlayed = () => {
  commitTimer = null; lastCommit = performance.now();
  // a whole song in while it plays (COMPOSE's MIX IN, its UNDO): the engine takes it at the next bar, the place kept
  const atBar = M.replaceAtBar && !sentPreview && !M.previewing?.();
  M.replaceAtBar = false;
  const monitor = M.monitorSong?.();
  const source = monitor ?? M.previewPattern?.(M.song) ?? M.song;
  songItself = source === M.song;
  tellOwn(source);
  const wasPreview = sentPreview;
  sentPreview = !monitor && source !== M.song;
  if (wasPreview && !sentPreview) {
    // A recording might have changed notes outside the expected delta.
    sent = null;
    restoreRevision = sentRevision + 1;
  }
  // (another document goes whole, and never as a difference: what was recorded into the last one is not to stay in it)
  const of = M.standing?.().song;
  const fresh = openPending || !!opening?.fresh;
  openPending = false;
  if (fresh || of !== sentDoc) sent = null;
  /** @type {[(string | number)[], any][]} */ const curs = [];
  const song = playedSong(source, true), edits = atBar ? null : patchEdits(sent, song, curs);
  sentOf = source === M.song ? { song: /** @type {Song} */ (M.song), whos: M.whos?.() } : null;
  if (edits) {
    // (a pattern that was not sent is still the difference it was)
    sent = curs.reduce((s, [path, was]) => placed(s, path, was), song);
    if (!edits.length) return;
    sendEdit('setValues', edits.map(e => e[0].length === 4 && e[0][2] === 'patterns' ? [e[0], JSON.parse(JSON.stringify(e[1], withGrooves))] : e)).then(ok => { if (ok === false || ok === 'false') { sent = null; M.commit(); } });
    return;
  }
  const places = atBar ? null : songEdits(sent, song);
  if (places) {
    if (places.length) void sendEdit('editSong', places).then(ok => { if (ok === false || ok === 'false') { sent = null; M.commit(); } });
    sent = song;
    return;
  }
  const text = JSON.stringify(song, withGrooves);
  sentDoc = of;
  const request = opening = { fresh, edited: false };
  const sentFull = sendEdit(atBar ? 'replaceSong' : 'setSong', text, fresh);
  const failed = () => {
    if (opening !== request) return;
    opening = null;
    if (!openPending && atBar && of === M.standing?.().song) M.replaceAtBar = true;
    if (fresh) openPending = true;
    sentDoc = undefined;
    sent = null;
  };
  void sentFull.then(ok => {
    if (opening !== request) return;
    if (ok !== true && ok !== 'true') {
      failed();
      if (/** @type {any} */ (ok)?.error)
        M.onLeft?.([{ kind: 'song', what: '', where: '', say: '' }], true);
    } else {
      opening = null;
      if (fresh) {
        M.looper.inputMissing = false;
        // The sounding deck stays on screen until the engine takes the bar.
        if (!atBar) {
          if (micOpen && capturingLoop()) awaitingLoop = true;
          Object.assign(M.looper, { monitor: false, learn: false, sel: 0,
            loops: Array.from({ length: 4 }, emptyLoop) });
        }
      }
      if (request.edited) { M.commit(); M.flush(); }
    }
    if (wasPreview && !sentPreview) cleanSince = tapeClock();
  }, failed);
  sent = song && song.v === M.SONG_VERSION ? song : null;
};
// ---- notes that are recorded are in the engine first. What is sent there takes the place of what it has, so they are fetched
// before a song, or a pattern, is sent over them
let recordedAt = -Infinity;
/** @type {Promise<unknown> | null} */ let fetching = null;
/** may the engine have notes that the song has not yet? (Also when they have been asked for, and are on their way) */
const unheard = M.unheard = () => !!T.rec || !!fetching || performance.now() - recordedAt < 300;
const overNotes = () => {
  if (openPending || opening || !unheard() || !sent || !sentOf || M.replaceAtBar || privatePlayback() || M.monitorSong?.() || sentDoc !== M.standing?.().song) return false;
  const song = playedSong(M.song), places = patchEdits(sent, song) || songEdits(sent, song);
  return !places || places.some(([path]) => path[0] === 'tracks' && (path.length < 3 || path[2] === 'patterns'));
};
let fetchingNotes = false;
async function notesFirst() {
  if (fetchingNotes) return;
  fetchingNotes = true;
  if (commitTimer) clearTimeout(commitTimer);
  // (what changes meanwhile goes with this: M.commit waits)
  commitTimer = setTimeout(() => {}, 0);
  try { await fetchSong('RECORDED'); } catch (e) { log.error('what was recorded did not come from the engine', e); }
  finally { fetchingNotes = false; sendSong(true); }
}
// the next song sent goes in at the next bar while playing (replaceSong), not at once (setSong)
M.replaceAtBar = false;
M.replaceSoon = () => { M.replaceAtBar = true; };
// the whole song sent again, as to an engine that has nothing (the browser's, made again after a failure: web-backend.js revive)
M.resendSong = () => { sent = null; M.commit(); };
M.flush = () => { if (commitTimer) { clearTimeout(commitTimer); sendSong(); } };
M.commit = () => {
  if (commitTimer) return;
  const wait = Math.max(0, 50 - (performance.now() - lastCommit));
  commitTimer = setTimeout(sendSong, wait);
};
const loadSong = M.loadSong, newSong = M.newSong;
M.loadSong = json => {
  if (loadSong(json) === false) return false;
  M.openPerformance();
  M.acceptSong();
  M.commit();
  return true;
};
M.newSong = () => {
  newSong();
  M.openPerformance();
  M.acceptSong(); M.commit(); return M.song;
};
// the engine's song (recorded notes, slices to a kit): what the engine has done to the song it was sent is done to the song that
// there is now, as ops of the screen's kernel. So what the screen has changed meanwhile stays, and what the engine is never sent
// is no difference. One after another: the next begins from what the last one found
/** @param {string} [why] */
function fetchSong(why) {
  const next = fetching ? fetching.then(() => fetchNow(why)) : fetchNow(why);
  const mine = fetching = next.catch(() => {}).then(() => { if (fetching === mine) fetching = null; });
  return next;
}
/** @param {string} [why] */
async function fetchNow(why) {
  if (privatePlayback() || M.monitorSong?.()) return;
  const H = /** @type {any} */ (M).hosts, strip = (/** @type {any} */ x, /** @type {any} */ song) => H ? H.strip(x, song) : x;
  // (which document it is asked for: for another one it is nothing. ui/os/doc/store.js)
  const revision = sentRevision, of = M.standing?.().song;
  if (sent && sentDoc !== of) return;
  // (where it is not known what it was sent, it is taken to be the song there is)
  const known = sent && sentOf, base = known ? sentOf : M.song ? { song: M.song, whos: M.whos?.() } : null;
  const was = known ? JSON.stringify(sent, withGrooves) : base && M.songForEngine(base.song);
  const json = await call('getSong');
  // (with no song here yet there is no other document it could be for: M.standing itself may have come only since it was asked)
  if (privatePlayback() || M.monitorSong?.() || revision < restoreRevision || (M.song && M.standing?.().song !== of)) return;
  if (!why) { await receiveSong(json || 'null', false); return; }
  if (!json || json === 'null') return; // (it has none yet)
  if (M.refusedSong !== undefined) return;
  const got = typeof json === 'string' ? JSON.parse(json) : json;
  delete got.autos; // (made of the song's lanes for the engine alone)
  if (!M.onEngineSong || !M.song) return;
  const { follow } = M;
  if (!base || !follow) { M.onEngineSong(strip(got, M.song), why); return; } // (its own song, when the program starts)
  const before = JSON.parse(String(was));
  delete before.autos;
  // (which pattern plays is told by the status)
  before.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ t) => { if (got.tracks[t]) got.tracks[t].cur = tr.cur; });
  const mine = strip(before, base.song), its = strip(got, base.song);
  // (what it was sent since has not taken these away again, unless that was a whole song: they are not sent back to it)
  if (sent && sentOf && wholeRevision <= revision) {
    const there = pathTo(base.whos, sentOf.whos);
    sent = follow(before, got, sent, there);
    sentOf = { song: follow(mine, its, sentOf.song, there), whos: sentOf.whos };
  }
  M.onEngineSong(follow(mine, its, M.song, pathTo(base.whos, M.whos?.())), why);
  tellOwn(M.song); // (what was recorded is the song's own)
}
/** The host has given the engine another song, with a session it opened: the page has it too, as a song that is opened. What was
 * looked at in the last one is gone with it */
async function hostOpened() {
  if (commitTimer) clearTimeout(commitTimer);
  commitTimer = null; sent = null; ownText = ownOf = pageText = null;
  openPending = false; opening = null;
  restoring = true;
  try {
    const text = await invoke('getSong');
    await receiveSong(text || 'null', true);
  } finally { restoring = false; }
}
/** Preserve the input before removing playback data or filling defaults.
 * @param {string} text @param {boolean} session */
async function receiveSong(text, session) {
  M.openingText = typeof text === 'string' ? text : JSON.stringify(text);
  try {
    const got = JSON.parse(M.openingText);
    if (got !== null && M.songInputError(got)) throw new Error('Unreadable song');
    if (got) delete got.autos;
    const song = await pagesOwn(got) || got;
    if (!song) { delete M.openingText; return; }
    if (session) {
      if (!M.readSong) throw new Error('Session reader unavailable');
      const checked = M.readSong(song);
      M.stopPreview?.();
      if (!M.onHostSong?.(checked)) throw new Error('Session refused');
      delete M.openingText;
    } else {
      if (!loadSong(song)) throw new Error('Song refused');
      M.onSongChanged?.(M.song);
    }
  } catch {
    M.refuseSong(M.openingText);
    delete M.openingText;
  }
}
/** where a place in the song is now: its track and its pattern may have been moved since, or taken away (null). FROM, TO: who was
 * who then, and is now @param {any[]} [from] @param {any[]} [to] @returns {(path: any[]) => any[] | null} */
const pathTo = (from, to) => path => {
  if (!from || !to || path[0] !== 'tracks' || path.length < 2 || !from[path[1]]) return path;
  const was = from[path[1]], t = to.findIndex(x => x.id === was.id), p = path[2] === 'patterns' && path.length > 3 ? was.patterns[path[3]] : undefined;
  if (t < 0) return null;
  if (p === undefined) return ['tracks', t, ...path.slice(2)];
  const k = to[t].patterns.indexOf(p);
  return k < 0 ? null : ['tracks', t, 'patterns', k, ...path.slice(4)];
};
/** the notes that the engine has and the song has not yet: waited for, before what they were played on goes */
M.recorded = () => fetchSong('RECORDED');

// ------------------------------------------------------------------ live state
const MAXT = M.MAX_TRACKS || 16;
M.meters = new Float32Array(MAXT + 1);
M.masterMeter = 0;
M.masterLR = [0, 0]; // the master's left and right peaks (the master meter is the louder)
M.mts = '';
M.activity = Array.from({ length: MAXT }, () => new Float32Array(8));
M.pool = new Int32Array(MAXT);
M.playSteps = new Int32Array(MAXT).fill(-1);
M.POOL = 128;
M.speechNow = { f1: 500, f2: 1500, k: '', t: -1, word: '', area: [], velum: 0, voice: 0 }; // (area: the singer's tract now, 14.4)
M.singer = 0; M.glfo = 0;
M.trackState = Array.from({ length: MAXT }, () => ({ k: 0, pass: 0, before: 0, queued: -1 }));
M.voices = []; // the voices live in the engine; see activity and pool
M.rec = null;
M.scenePending = -1;
M.stutterOn = false;
M.tablePos = Array.from({ length: MAXT }, () => null);
M.cubePos = Array.from({ length: MAXT }, () => null); // (docs/CUBE.md) [t][k]: [x, y, z] 0..127, where operator k of track t reads its cube now, or null
M.pathPos = Array.from({ length: MAXT }, () => null); // (docs/CUBE.md part two) [t][n]: [x, y, z, from, to, f] where path n of track t's newest voice is, or null
M.lfoPos = Array.from({ length: MAXT }, () => null); // (docs/CUBE.md, the LFO cube) [t][k]: [x, y, z] where LFO k of track t reads its set now, or null
M.filtPos = Array.from({ length: MAXT }, () => null); // (the filter cube) [t]: [cut, res, env] where track t's newest voice's filter is, or null
M.eqNow = Array.from({ length: MAXT }, () => null);
M.playPos = Array.from({ length: MAXT }, () => null);
M.drvRow = Array.from({ length: MAXT }, () => null); // the music driver (sections 24, 38): [arp, wave, pulse, filter row, pad, ticks, wave, width] its newest voice plays, or null
M.chipTick = Array.from({ length: MAXT }, () => null); // CHIP (section 63): [ticks, pad] of its newest chip voice, or null
M.tape = { buf: null, pos: 0, len: 0, envelope: new Float32Array(256), secs: 0 };
M.status = null;
/** @type {{ playing: boolean, mode: string, rec: boolean, metro: boolean, quant: number, posSteps: number, bar: number, bpm: number, [k: string]: any }} */
const T = { playing: false, mode: 'PATTERN', rec: false, metro: false, quant: 100, posSteps: 0, bar: 0, bpm: 120 };
M.transport = /** @type {Transport} */ ({});
for (const k of ['playing', 'posSteps', 'bar', 'bpm']) Object.defineProperty(M.transport, k, { get: () => T[k], enumerable: true });
// what was just asked of the engine holds until its status can have heard of it: one sent before that says what was.
// (not the mode: scenes and places in the song put that where they need it)
/** @type {Record<string, { v: any, until: number }>} */
const asked = {};
for (const k of ['mode', 'rec', 'metro', 'quant'])
  Object.defineProperty(M.transport, k, {
    get: () => T[k], enumerable: true,
    set: v => {
      T[k] = v;
      if (k !== 'mode') asked[k] = { v, until: performance.now() + 250 };
      call('transport', { [k]: v });
    },
  });
let fill = false, modWheel = 0;
Object.defineProperty(M, 'fill', { get: () => fill, set: v => { fill = !!v; call('fill', fill); } });
Object.defineProperty(M, 'modWheel', { get: () => modWheel, set: v => { modWheel = v; call('modWheel', v); } });
// MONO (section 35): a listen on the master, the engine's (never in the song: a mono check is not a mix)
let monoMon = false;
Object.defineProperty(M, 'monoMonitor', { get: () => monoMon, set: v => { monoMon = !!v; call('monitor', { mono: monoMon ? 1 : 0 }); } });
// PDC (section 69): the delay compensation, the engine's (a listen, not the song's); kept on this screen between runs
// (the plugin keeps its own in the host's state)
const PDC_KEY = 's88.pdc';
let pdcOn = true;
Object.defineProperty(M, 'pdc', { get: () => pdcOn, set: v => { pdcOn = !!v; call('settings', { pdc: pdcOn ? 1 : 0 }); try { if (!app && typeof localStorage !== 'undefined') localStorage.setItem(PDC_KEY, pdcOn ? '1' : '0'); } catch (e) { /* kept for this run */ } } });
// how far behind the transport what is heard is (the PDC's delay), in sixteenths: the picture waits for the sound
M.lateSteps = () => { const p = M.status && M.status.mix && M.status.mix.pdc; return p && p.total > 0 ? p.total / M.stepSamples() : 0; };
// where the song is as heard (the transport less the PDC's delay, not before 0): the position, the playheads
M.heardSteps = () => { const p = T.posSteps || 0, l = M.lateSteps(); return l > 0 && p > 0 ? Math.max(0, p - l) : p; };

// where a host parameter lives in the song, as a path (a drum track's patch-level ones are its patch's, as paramSet has it)
/** @type {(s: Song, i: number) => (string | number)[]} */
const paramPath = (_s, i) => { const q = M.PARAMS[i]; return q ? (q.track != null ? ['tracks', q.track] : []).concat(q.at) : []; };
M._globalLfoGuardUntil = M._globalLfoGuardUntil || new Map();
/** @param {number[] | undefined} p */
function applyParams(p) { // host automation and perform ramps: ops for the screen's kernel (no undo step), or in place
  const s = M.song; if (!s || !p) return;
  const guard = M._globalLfoGuardUntil;
  const now = guard && guard.size ? performance.now() : 0;
  /** @type {EngineOp[]} */
  const ops = [];
  for (let i = 0; i < p.length && i < M.NUM_PARAMS; ++i) {
    const q = M.PARAMS[i];
    if (!q) continue;
    if (q.track != null && !s.tracks[q.track]) continue;
    if (q.track != null && (s.tracks[q.track]?.host || { id: 'rack' }).id !== 'rack') continue; // (a studio's parts: their levels are worked out from the track's, never the other way)
    // A print has neutral patch and EQ values. Never write them back over the source.
    if (q.track != null && s.tracks[q.track]?.freeze &&
        !['level','pan','sends'].includes(String(q.at[0]))) continue;
    if (M.paramGet(s, i) === p[i]) continue;
    const path = paramPath(s, i);
    if (guard && guard.size) {
      const key = path.join('.');
      const until = guard.get(key);
      if (until != null) {
        if (until > now) continue;
        guard.delete(key);
      }
    }
    let o = /** @type {any} */ (s), ok = true;
    for (let k = 0; k < path.length - 1; ++k) { const seg = path[k]; if (seg === undefined) { ok = false; break; } o = o == null ? null : o[seg]; if (o == null || typeof o !== 'object') { ok = false; break; } }
    if (ok) ops.push({ op: 'set', path, value: p[i] });
  }
  if (!ops.length) return;
  write(ops);
}

/** what each member was when it was last looked at. (From ui/status.js one that has not changed is the same object) @type {Record<string, any>} */
const had = {};
const news = (/** @type {EngineStatus} */ st, /** @type {string} */ k) => { const v = /** @type {any} */ (st)[k]; if (had[k] === v) return false; had[k] = v; return true; };
let owed = /** @type {Set<string>} */ (new Set()), paramsOf = /** @type {any} */ (null), looks = /** @type {ReturnType<typeof setTimeout> | null} */ (null);
/** The engine says only what changes. What could not be taken when it came (an edit was on its way, or a press had just said otherwise)
 *  is looked at once more */
function lookAgain(ms = 0) {
  if (looks || !M.status || !statusOf()) return; // (a plug-in sends all of it, all the time: the last one there is may be from before the answer)
  looks = setTimeout(() => {
    looks = null; const now = statusOf(); if (!now) return;
    now.look();
    if (!now.fresh()) { if (now.runs()) lookAgain(40); return; } // (a sound that stands makes no status: the next one there is brings it)
    if (M.status) onStatus(M.status, true);
  }, ms);
}
/** The status comes by shared memory, and the engine's answers by messages: so what is read just after an answer can be from before it, with
 *  the values of the song that was. Nothing is written in the song from such a one. (Nothing of the kind in the plug-in, which has one way) */
const statusOf = () => /** @type {any} */ (window).S88Web?.statusOrder;
/** by track: the pattern the song had at the last report, and until when a choice made since is kept @type {{ cur: number | undefined, until: number }[]} */
const chosen = [], CHOICE = 1000;
/** @param {string | EngineStatus} raw @param {boolean} [again] the last one, looked at once more */
function onStatus(raw, again = false) {
  /** @type {EngineStatus} */
  const st = typeof raw === 'string' ? JSON.parse(raw) : raw;
  M.status = st;
  const n = st.tracks || 8;
  M.meters.fill(0);
  for (let t = 0; t < n; ++t) M.meters[t] = st.meters[t] ?? 0;
  M.meters[MAXT] = M.masterMeter = st.meters[n] ?? 0;
  M.mts = st.mts || '';
  M.masterLR[0] = st.masterLR ? st.masterLR[0] : M.masterMeter; M.masterLR[1] = st.masterLR ? st.masterLR[1] : M.masterMeter;
  if (news(st, 'activity')) st.activity.forEach((a, t) => {
    if (!M.activity[t] || M.activity[t].length !== a.length) M.activity[t] = new Float32Array(a.length);
    M.activity[t].set(a);
  });
  M.pool.fill(0);
  st.pool.forEach((v, t) => { M.pool[t] = v; });
  Object.assign(T, st.transport);
  for (const k in asked) {
    const a = asked[k];
    if (a && performance.now() < a.until) T[k] = a.v;
    else delete asked[k];
  }
  if (!T.playing) releaseModels();
  if (Object.keys(asked).length) lookAgain(260);
  // A host can arm recording without going through the transport setter.
  if (M.previewing?.() && (T.rec || st.resample || st.audioRec?.state
      || st.audioRec?.armed || st.tapeTable?.dub || capture(st.tapeTable?.state)
      || st.looper?.loops?.some(/** @param {LoopState} l */ l => capture(l.state) || capture(l.pend)))) {
    M.stopPreview?.();
    M.flush();
  }
  fill = st.fill;
  Object.assign(M.speechNow, st.speechNow);
  M.singer = Math.max(0, Math.min(1, (st.speechNow.f1 - 250) / 500)) * 2 - 1;
  // where each track's pattern is (not the song's: M.playSteps), and the pattern the engine plays (the song's, as an op)
  for (let t = 0; t < MAXT; ++t) { const ps = st.playStep[t]; M.playSteps[t] = t < n && ps !== undefined && ps >= 0 ? ps : -1; }
  // The audition can override the current pattern even on a real track.
  const fresh = statusOf()?.fresh() ?? true;
  if (M.song && fresh && !privatePlayback()) {
    /** @type {EngineOp[]} */
    const ops = [];
    // A pattern chosen here since the last report stands until the engine says it too: a report on its way then, or one from an engine that
    // is behind, still has the one that was left. An engine that has another reason for its own is heard after CHOICE ms
    const now = performance.now(); let waits = false;
    M.song.tracks.forEach((tr, t) => {
      if (tr.freeze || t >= n) return;
      const curT = st.cur[t];
      const c = chosen[t] || (chosen[t] = { cur: tr.cur, until: 0 });
      if (c.cur !== tr.cur) { c.cur = tr.cur; c.until = now + CHOICE; }
      if (curT === tr.cur) { c.until = 0; return; }
      if (now < c.until) { waits = true; return; }
      if (curT !== undefined && tr.patterns[curT]) { c.cur = curT; c.until = 0; ops.push({ op: 'set', path: ['tracks', t, 'cur'], value: curT }); }
    });
    if (waits) lookAgain(120);
    if (ops.length) write(ops);
  }
  st.queued.forEach((q, t) => { const ts = M.trackState[t]; if (ts) ts.queued = q; });
  for (let t = 0; t < MAXT; ++t) { const ts = M.trackState[t]; if (ts) { ts.pass = st.playPass && t < n ? st.playPass[t] || 0 : 0; ts.before = st.playBefore && t < n ? st.playBefore[t] || 0 : 0; } } // (the pass a SUB counts: section 19)
  for (let t = 0; t < MAXT; ++t) M.tablePos[t] = st.tablePos && t < n ? st.tablePos[t] ?? null : null;
  for (let t = 0; t < MAXT; ++t) M.cubePos[t] = st.cubePos && t < n ? st.cubePos[t] ?? null : null;
  for (let t = 0; t < MAXT; ++t) M.pathPos[t] = st.pathPos && t < n ? st.pathPos[t] ?? null : null;
  for (let t = 0; t < MAXT; ++t) M.lfoPos[t] = st.lfoPos && t < n ? st.lfoPos[t] ?? null : null;
  for (let t = 0; t < MAXT; ++t) M.filtPos[t] = st.filtPos && t < n ? st.filtPos[t] ?? null : null;
  for (let t = 0; t < MAXT; ++t) M.eqNow[t] = st.eq && t < n ? st.eq[t] ?? null : null;
  for (let t = 0; t < MAXT; ++t) M.playPos[t] = st.playPos && t < n ? st.playPos[t] : null;
  for (let t = 0; t < MAXT; ++t) M.drvRow[t] = st.drvRow && t < n ? st.drvRow[t] : null;
  for (let t = 0; t < MAXT; ++t) M.chipTick[t] = st.chipTick && t < n ? st.chipTick[t] : null;
  M.scenePending = st.scenePending;
  M.stutterOn = !!st.stutter;
  M.rec = st.resample ? { armed: st.resample === 1, on: st.resample === 2 } : null;
  if (st.tape && news(st, 'tape')) { M.tape.envelope = Float32Array.from(st.tape); M.tape.secs = st.tapeSecs || 0; M.tape.len = Math.round(M.tape.secs * M.sampleRate()); }
  // (while the original is heard beside a changed song, the engine's values are the original's: they are not written here)
  if (news(st, 'params') || paramsOf !== M.song) owed.add('params');
  if (st.looper && news(st, 'looper')) owed.add('looper');
  if (st.tapeTable && news(st, 'tapeTable')) owed.add('tape');
  if (again && performance.now() - answeredAt > 250) early = false; // (none has come: nothing changed)
  const settled = fresh && !early && !commitTimer && sentRevision === receivedRevision && !privatePlayback();
  if (settled && !M.monitorSong?.() && owed.delete('params')) { applyParams(st.params); paramsOf = M.song; }
  if (!fresh || early) lookAgain(80); // (looked at again: the engine says a thing once)
  if (!again) early = false;
  if (T.rec) recordedAt = performance.now();
  if (songVersion >= 0 && st.songVersion !== songVersion && !privatePlayback())
    fetchSong('RECORDED').then(() => { M.onRecord && M.onRecord(); });
  songVersion = st.songVersion;
  const given = st.restored ?? -1;
  if (restored >= 0 && given > restored) void hostOpened();
  restored = given;
  if (st.cube) Object.assign(M.cubeJob, st.cube);
  if (st.looper && !opening) {
    const lp = st.looper; M.looper.sel = lp.sel; M.looper.cc = lp.cc; M.looper.learn = !!lp.learn; if (Array.isArray(lp.loops)) M.looper.loops = lp.loops;
    M.looper.monitor = !!lp.monitor; M.looper.io = lp.io | 0; M.looper.trim = lp.trim | 0; M.looper.late = lp.late | 0;
    // A queued status from the previous song must never erase incoming takes.
    if (settled && !openPending && !lp.outgoing && owed.delete('looper') && M.onLoops) M.onLoops();
  }
  if (st.tapeTable) {
    M.tapeTable = st.tapeTable;
    M.tapeTable.when = performance.now();
    if (settled && owed.delete('tape') && M.onTapeTable) M.onTapeTable();
  }
  if (st.audioRec) { Object.assign(M.audioRec, st.audioRec); if (st.audioRec.media !== mediaVersion) { mediaVersion = st.audioRec.media; refreshTakes(); } }
  if (!again && fresh) micStatus(st);
  if (samplesVersion >= 0 && st.samplesVersion !== samplesVersion) refreshSamples();
  syncCards();
  samplesVersion = st.samplesVersion;
  if (st.left || M.left?.length) { M.left = st.left || []; M.onLeft?.(M.left); }
  if ((st.grown || 0) !== (M.grown || 0)) { M.grown = st.grown || 0; if (M.grown) M.onGrown?.(M.grown); }
  M.onStatus && M.onStatus(st);
  for (const f of M.statusTo) f(st);
}
M.statusTo = new Set(); // (who else hears each status. A room's window takes itself off as it goes: ui/kit/rack-lamps.js)
onEvent('s88status', raw => onStatus(raw));

// ------------------------------------------------------------------ the AUDIO track (docs/STELLATE88.md section 44)
// The takes are the engine's, by id (its media store); the screen keeps their list (audioList) and asks for pictures.
//   M.audioRec   the recorder, as the status says it: {state 0 off, 1 counting in, 2 recording; track, in, frames,
//                input (the input's peak), armed, media (the store's version)}
//   M.takes      [{id, kind, name, frames, bytes, rate, bpm, used, loaded}], refreshed when the store changes
//   M.audioPeaks(id, from, to, cols) -> [lo, hi, ...]; M.audioEdit(id, op, from, to, opts) -> the new take's id (-1)
//   M.audioImport(b64, name) -> id (-1); M.audioRecord(t, inBar, outBar, countBars); M.audioRecStop()
//   M.audioInput(on): the microphone; M.audioGc(ids)
//   M.audioOut(ids) -> [{id, kind, name, bpm, pts, dims, pcm}] (a song file's); M.audioIn(list) -> {old id: new id}
M.audioRec = { state: 0, track: -1, in: 0, frames: 0, input: 0, armed: false, media: -1 };
M.takes = [];
let mediaVersion = -1;
async function refreshTakes() { const l = await call('audioList'); M.takes = Array.isArray(l) ? l : []; M.onTakes && M.onTakes(); if (M.onTakesDrawn && (!window.S88Later || window.S88Later.ran('daw-clips.js'))) M.onTakesDrawn(); }
M.refreshTakes = refreshTakes;
M.sungFind = opts => call('sungFind', opts);
M.sungState = () => call('sungState', {});
onEvent('sungProgress', json => M.onSungProgress?.(JSON.parse(json)));
M.audioPeaks = (id, from, to, cols) => call('audioPeaks', id, from, to, cols);
M.audioImport = (b64, name) => call('audioImport', b64, name || 'TAKE');
M.audioEdit = (id, op, from, to, opts) => { M.flush(); return call('audioEdit', id, op, from, to, opts || {}); };
M.audioRecord = async (t, inBar, outBar, count) => {
  M.flush();
  return call('audioRecord', t, inBar, outBar ?? -1, count ?? 1);
};
M.audioRecStop = () => call('audioRecStop');
M.audioInput = (on, device) => call('audioInput', !!on, device);

// One browser stream. A saved IN is a routing choice, never permission.
// A view can leave while permission is pending. A recorder takes over from
// its start command on the first fresh status that reports that recorder.
const capture = (/** @type {string | null} */ x) => x === 'ARMED' || x === 'REC' || x === 'DUB';
const capturingLoop = () => M.looper.loops.some((l,k) => !M.song?.loss?.[k]?.on && (capture(l.state) || capture(l.pend)));
let micOpen = false, manual = false, starting = 0, awaitingTake = false, awaitingLoop = false;
/** @type {Promise<boolean> | null} */
let asking = null;
/** @type {{t:number, visible:()=>boolean, monitor:string | undefined, id:number | undefined} | null} */
let listener = null;
const songNumber = () => M.standing?.().song;
let micSong = songNumber();
/** @param {string} [device] */
async function openMic(device) {
  if (M.mic.busy()) return false;
  if (micOpen) return true;
  if (!asking) asking = Promise.resolve(M.audioInput(true, device)).then(Boolean, () => false).then(ok => {
    asking = null;
    micOpen = ok;
    return ok;
  });
  return asking;
}
/** @param {EngineStatus} st */
function micStatus(st) {
  if (st.audioRec) awaitingTake = false;
  if (st.looper && !opening) awaitingLoop = false;
  if (micOpen || listener) M.mic.check();
}
M.mic = {
  ...M.mic,
  inputBusy: () => micOpen || !!asking,
  check(ops = []) {
    if (micSong !== songNumber()) {
      micSong = songNumber();
      listener = null;
      manual = false;
    }
    if (listener) {
      const { t, id, visible, monitor } = listener, tr = M.song.tracks[t];
      // A same-slot replacement can inherit the old document id, even its IN.
      const replaced = ops.some(op => {
        const p = op.path;
        if (p[0] !== 'tracks') return false;
        if (p.length === 2) return p[1] === t;
        if (p.length !== 1) return false;
        return op.op === 'set' || op.op === 'splice' && op.at <= t && t < op.at + op.n;
      });
      if (replaced || !visible() || tr?.mode !== 4 || tr.monitor !== monitor || M.whos?.()[t]?.id !== id) listener = null;
    }
    if (!micOpen || manual || listener || starting || awaitingTake || awaitingLoop) return;
    if (M.audioRec.state || M.audioRec.armed || M.looper.monitor) return;
    if (capturingLoop()) return;
    micOpen = false;
    void M.audioInput(false);
  },
  listening: t => micOpen && listener?.t === t,
  leave() { listener = null; this.check(); },
  async listen(t, visible, enable, device) {
    this.check();
    const view = listener = { t, visible, monitor: M.song.tracks[t]?.monitor, id: M.whos?.()[t]?.id };
    const ok = await openMic(device);
    this.check();
    if (listener !== view) return null;
    if (!ok) { this.leave(); return false; }
    if (enable) {
      view.monitor = 'IN';
      enable();
      this.check();
    }
    return listener === view || null;
  },
  async manual(on) {
    this.check();
    manual = on;
    if (on && !await openMic()) manual = false;
    this.check();
    return manual;
  },
  async start(kind, start, t) {
    const song = songNumber(), track = t == null ? null : M.song.tracks[t];
    ++starting;
    try {
      const ok = await openMic();
      if (song !== songNumber() || t != null && track !== M.song.tracks[t]) return 'cancelled';
      if (!ok) return 'denied';
      const accepted = !!await start();
      if (accepted && kind === 'take') awaitingTake = true;
      if (accepted && kind === 'loop') awaitingLoop = true;
      return accepted;
    } finally {
      --starting;
      this.check();
    }
  }
};
M.audioGc = ids => call('audioGc', ids || []);
// THE LOOPER (section 60): M.looper as the status says it ({sel, cc, learn, loops: [{state, pend, frames, steps, pos,
// level, fade, peak, track, rev, undo, redo, ready}]}); M.loop(k, act), M.loopSet(k, key, v), M.loopSelect(k),
// M.loopCc(cc), M.loopLearn(on), M.loopKeep(k, t, bar) (the song sent first: the engine adds the clip to it)
/** @returns {LoopState} */
const emptyLoop = () => ({ state: 'EMPTY', pend: null, frames: 0, steps: 0, pos: 0, level: 100, fade: 100, peak: 0, track: -1, rev: false, undo: false, redo: false, ready: false });
M.looper = { sel: 0, cc: 80, learn: false, loops: [emptyLoop(), emptyLoop(), emptyLoop(), emptyLoop()], monitor: false, io: 0, trim: 0, late: 0 };
// THE TAPE TABLE (docs/TAPE-TABLE.md): M.tapeTable as the status says it ({state EMPTY ARMED REC PLAY, dub, laps, speed, pos,
// done, left, later, whole, dry, heads, turns, swings, taking, moves, knocks, melt, flicked, rocked, tape}); M.onTapeTable: the commands', each status. M.tableSnapshot():
// the tape as worn as it is, kept as a take, to be saved with the song (its song.tapeTable.tape)
M.tapeTable = { state: 'EMPTY', dub: false, frames: 0, steps: 0, laps: 0, speed: 0, pos: 0, done: 0, input: 0, peak: 0, left: 1, later: 0, whole: 0, dry: false, heads: [0, 0, 0, 0], turns: [], swings: [], taking: [], moves: [], knocks: [], melt: [], works: [], flicked: 0, rocked: 0, when: 0 };
M.onTapeTable = null;
M.tableSnapshot = async song => {
  if (!song || !song.tapeTable) return;
  M.flush();
  let tape; do tape = await call('tableSnapshot', 1); while (tape === 'MORE'); // (a little at a time, so the music goes on)
  if (tape === 'FULL') { const e = new Error('Free audio memory to save the tape.'); e.name = 'LoopStorageError'; throw e; }
  if (tape && tape.media > 0) { song.tapeTable = Object.assign({}, song.tapeTable, { tape }); await refreshTakes(); }
};
M.loopSnapshot = async () => {
  M.flush();
  const loops = await call('loopSnapshot');
  if (loops === 'FULL') {
    const error = new Error('Free audio memory to save the loop comparisons.');
    error.name = 'LoopStorageError';
    throw error;
  }
  await refreshTakes();
  return loops;
};
M.loop = (k, act) => { M.flush(); return call('loop', k, act); }; // (the edits first: a loop records by the sends, length and grid the song has)
M.loopSet = (k, key, v) => call('loopSet', k, key, v);
M.loopSelect = k => call('loopSelect', k);
M.loopCc = cc => call('loopCc', cc);
M.loopLearn = on => call('loopLearn', on ? 1 : 0);
M.loopKeep = (k, t, bar) => { M.flush(); return call('loopKeep', k, t, bar); };
// (61.5) MONITOR, the round trip (io: samples the shell reports) and its hand trim (ms); M.onLoops: the screen's, each status
M.loopIo = o => call('loopIo', o || {});
M.onLoops = null;
// RESAMPLE TO CUBE (section 46): M.cubeJob as the status says it; M.audioCube(t, name) -> the cube's id when it is done
// (-1: refused or no room), asking until it is: each ask renders a slice too (paced by the engine's answer: the browser's
// worklet answers between its blocks), so it goes on where nothing calls idle()
M.cubeJob = { state: 0, done: 0, id: 0 };
M.audioCube = async (t, name) => {
  M.flush();
  if (!(await call('audioCube', t, name || ''))) return -1;
  for (let i = 0; i < 200000; ++i) {
    const st = await call('audioCubeStatus');
    if (st && typeof st === 'object') { Object.assign(M.cubeJob, st); if (st.state === 0) { await refreshTakes(); return st.id > 0 ? st.id : -1; } }
  }
  return -1;
};
M.audioCubeCancel = () => call('audioCubeCancel');
M.audioCubeTake = async (id, from, to, name) => { const c = await call('audioCubeTake', id, from, to, name || ''); await refreshTakes(); return c; };
M.audioCubePicture = id => call('audioCubePicture', id);
// ADD RESYNTH's analysis kept (spec 57.8): the sample group's, measured once by the engine, for the operator's `rs`
M.resynthOf = group => call('resynthOf', group);
// takes as a song's file carries them (44.12): a take's sound in pieces of 65536 frames, each its base64; a cube's whole.
// M.mediaPuts(m): the audioPut calls that put one back, [meta, base64] each, in order, all under the id the first gives
M.audioOut = async ids => {
  const out = [];
  for (const id of ids) {
    const t = M.takes.find(x => x.id === id); if (!t) continue;
    if (t.kind === 'CUBE') { const pcm = await call('audioPcm', id); if (pcm) out.push({ id, kind: t.kind, name: t.name, pcm, pts: t.pts, dims: t.dims }); continue; }
    const pcm = [], step = t.pack ? 65536 : 16384;
    for (let f = 0; f < t.frames; f += step) {
      const part = await call('audioPcm', id, f, Math.min(t.frames, f + step), t.pack ? 16 : 32);
      if (typeof part !== 'string') throw Error(part?.error || 'Could not read ' + t.name);
      pcm.push(part);
    }
    out.push({ id, kind: t.kind, name: t.name, bpm: t.bpm || 0, rate: t.rate, ...(t.pack ? { pack: 1, bits: 16 } : {}), ...(t.mono ? { mono: 1 } : {}), pcm });
  }
  return out;
};
M.mediaPuts = ({ id: _, pcm, ...meta }) => (Array.isArray(pcm) ? pcm.map((p, k) => [{ ...meta, ...(k ? { more: 1 } : {}), ...(k + 1 < pcm.length ? { open: 1 } : {}) }, p]) : [[meta, pcm]]);
M.audioIn = async list => {
  /** @type {Record<number, number>} */
  const map = {};
  for (const m of list || []) {
    if (!m || !m.pcm) continue;
    let id = 0; for (const [meta, pcm] of M.mediaPuts(m)) if (id >= 0) id = await call('audioPut', id, meta, pcm);
    if (id > 0) map[m.id] = id;
  }
  await refreshTakes();
  return map;
};

// ------------------------------------------------------------------ samples
/** @type {(b64: string) => ArrayBuffer} */
const fromBase64 = b64 => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; ++i) u[i] = s.charCodeAt(i); return u.buffer; };
/** @type {(buf: ArrayBuffer | ArrayLike<number>) => string} */
const toBase64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, /** @type {any} */ (u.subarray(i, i + 0x8000))); return btoa(s); };
M.toBase64 = toBase64; M.fromBase64 = fromBase64;
// The bank takes interleaved signed 16-bit frames, in order. Publish only
// after all blocks have arrived, including a possible short last block.
M.putStereo = async (frames, rate, name, wrap, read, signal, quiet) => {
  const ticket = await call('sampleBegin', frames, rate);
  if (!(ticket > 0)) throw Error(ticket?.error || 'No room for the whole sample');
  try {
    for (let at = 0; at < frames; at += 32768) {
      const n = Math.min(32768, frames - at);
      const x = await read(at, n);
      signal?.throwIfAborted();
      if (x.length !== 2*n) throw Error('Incomplete stereo sample');
      const part = toBase64(new Uint8Array(x.buffer, x.byteOffset, x.byteLength));
      const ok = await call('samplePart', ticket, at, part);
      if (ok !== true) throw Error(ok?.error || 'Could not copy the sample');
    }
    signal?.throwIfAborted();
    const sample = await call('sampleEnd', ticket, rate, name, +wrap);
    if (!Number.isInteger(sample) || sample < 0) throw Error(sample?.error || 'Could not finish the sample');
    if (!quiet) await refreshSamples();
    return sample;
  } catch (e) {
    await call('sampleEnd', ticket);
    throw e;
  }
};
M.getSample = async i => {
  // Keep both the JSON answer and the temporary PCM buffers bounded.
  const size = 32768;
  let r = await call('getSample', i, 0, size);
  if (!r) return null;
  const check = () => {
    if (r?.error || typeof r?.pcm !== 'string') throw Error(r?.error || 'Could not read the sample');
  };
  check();
  const {pcm, right, ...meta} = r;
  const data = new Float32Array(meta.len), other = right ? new Float32Array(meta.len) : null;
  for (let at = 0; at < data.length; at += size) {
    if (at) { r = await call('getSample', i, at, size); check(); }
    const read = (/** @type {Float32Array} */ out, /** @type {string} */ text) => {
      if (typeof text !== 'string') throw Error('Missing sample channel');
      const part = new Int16Array(fromBase64(text));
      if (part.length !== Math.min(size, data.length - at)) throw Error('Incomplete sample');
      for (let j = 0; j < part.length; j++) out[at+j] = part[j] / 32767;
    };
    read(data, r.pcm);
    if (other) read(other, r.right);
  }
  return { ...meta, data, ...(other ? {right:other} : {}) };
};
let lastSampleCount = 0;
// a card's sample from the bytes the browser fetched (mu-law, a byte a frame: tools/make_gm_card.py): the k-th of the
// card's samples in the engine's list is the k-th of its file's (Bank::loadCard keeps their order); else null
const MULAW = Float32Array.from({ length: 256 }, (_, c) => { const u = ~c & 255, e = (u >> 4) & 7, v = ((((u & 15) << 3) + 0x84) << e) - 0x84; return (u & 128 ? -v : v) / 32768; });
/** @param {string} card @param {number} k @param {number} len @returns {(() => Promise<Float32Array>) | null} what reads it */
const cardSample = (card, k, len) => {
  const c = M.cardBytes[card], z = c && c.samples[k];
  if (!z || z.len !== len || z.offset + len > c.blob.size) return null;
  return async () => Float32Array.from(new Uint8Array(await c.blob.slice(z.offset, z.offset + len).arrayBuffer()), x => MULAW[x]);
};
// The song and offline export expect synchronous access to user audio.
// Keep the shorts, expanding only the recordings currently on screen.
/** @type {Map<Int16Array, Float32Array>} */
const displayedPcm=new Map();
/** @param {Int16Array} pcm */
function displayChannel(pcm) {
  if (!displayedPcm.has(pcm)) {
    const oldest = displayedPcm.keys().next().value;
    if (displayedPcm.size>=4 && oldest) displayedPcm.delete(oldest);
    displayedPcm.set(pcm,Float32Array.from(pcm,x=>x/32767));
  }
  return displayedPcm.get(pcm);
}
/** @param {Sample} meta @param {Int16Array} pcm @param {Int16Array | null} right @returns {Sample} */
function compactRecording(meta,pcm,right) {
  return {...meta, get data() { return displayChannel(pcm) ?? null; },
    get right() { return right ? displayChannel(right) : undefined; }};
}
async function refreshSamples() { // the library comes from samples.json/wav; samples made on the machine from getSample
  const list = await call('getSamples');
  /** @type {Record<string, number>} */
  const nth = {}; // (each card's samples counted as they come)
  for (const m of list) {
    const have = M.samples[m.index], k = m.card ? (nth[m.card] = (nth[m.card] == null ? -1 : nth[m.card]) + 1) : -1;
    if (m.user && m.cat==='SFZ') {
      if (!have || have.cat!==m.cat || have.name!==m.name || have.len!==m.len) {
        // Keep JSON readback bounded too, including the final recording
        // when the rest of the bank is already resident.
        const pcm=new Int16Array(m.len), right=m.channels===2?new Int16Array(m.len):null;
        for (let at=0;at<m.len;) {
          const count=Math.min(right?32768:65536,m.len-at);
          const part=await call('getSample',m.index,at,count);
          if (!part?.pcm) throw Error(m.name+' — Cannot read the recording');
          const chunk=new Int16Array(fromBase64(part.pcm));
          if (chunk.length!==count && !(at===0 && chunk.length===m.len)) throw Error(m.name+' — Incomplete recording');
          pcm.set(chunk,at);
          if (right) {
            const other=new Int16Array(fromBase64(part.right));
            if (other.length!==chunk.length) throw Error(m.name+' — Incomplete right channel');
            right.set(other,at);
          }
          at+=chunk.length;
        }
        M.samples[m.index]=compactRecording(m,pcm,right);
      }
      continue;
    }
    if (!have || ((m.card || have.cardIn) && (have.name !== m.name || have.cardIn !== m.card)) || (m.user && (!have.user || have.data?.length !== m.len))) {
      const cd = m.card ? cardSample(m.card, k, m.len) : null; // (a card's, from the file the page has: no copy through the engine)
      if (cd) { M.samples[m.index] = M.recording({ len: m.len, name: m.name, group: m.group, vel: m.vel, rr: m.rr, cat: m.cat, rate: m.rate, root: m.root, loop: m.loop, slices: m.slices, user: false, lo: m.lo, hi: m.hi, tune: m.tune, loopEnd: m.loopEnd, card: m.card, cardIn: m.card }, cd); continue; }
      const s = await M.getSample(m.index);
      if (!s) throw Error('Could not read sample ' + m.name);
      M.samples[m.index] = { name: s.name, group: s.group, vel: s.vel, rr: s.rr, cat: s.cat, len: s.data.length, data: s.data, ...(s.right ? {right:s.right} : {}), rate: s.rate, root: s.root, loop: s.loop, slices: s.slices, user: s.user,
        lo: s.lo, hi: s.hi, tune: s.tune, loopEnd: s.loopEnd, card: s.card, cardIn: s.card };
    } else have.slices = m.slices;
  }
  if (list.length<lastSampleCount) displayedPcm.clear();
  M.samples.length = list.length;
  if (lastSampleCount && list.length > lastSampleCount && list[list.length - 1].user) M.lastBounce = list.length - 1;
  lastSampleCount = list.length;
  M.onSamplesChanged && M.onSamplesChanged();
}

// ------------------------------------------------------------------ THE GM CARD (section 58)
// M.cards: the cards of samples in the machine, as the engine says ({GM: {in, programs, drums, samples, bytes}});
// M.card(name, on) puts one in or takes it out. The song asks for each card by its own bit in song.machine (THE GM CARD
// machine.gm; THE ARCHIVE CARD, section 76, machine.archive): syncCards (each status) puts one in or takes it out to
// match, once a change (a failure is said, M.cardError, and not tried again until the song asks again)
/** @type {Record<string, any>} */
M.cards = {};
M.cardError = '';
/** the cards of samples the song can ask for: a card's name -> its bit in song.machine */
M.CARD_BITS = { GM: 'gm', ARCHIVE: 'archive' };
let cardBusy = false;
/** @type {Record<string, number>} */
const cardTried = {};
M.card = async (name, on) => {
  cardBusy = true;
  try {
    const r = await call('card', name, on ? 1 : 0);
    M.cardError = r && r.error ? String(r.error) : '';
    const all = await call('cards');
    M.cards = all && typeof all === 'object' ? all : {};
    await refreshSamples();
    M.onCardsChanged && M.onCardsChanged(name, r);
    return r;
  } finally { cardBusy = false; }
};
M.cardIn = (name = 'GM') => !!(M.cards[name] && M.cards[name].in);
function syncCards() {
  if (cardBusy) return;
  for (const [name, bit] of Object.entries(M.CARD_BITS)) {
    const want = M.song && M.song.machine && /** @type {Record<string, unknown>} */ (M.song.machine)[bit] ? 1 : 0;
    if (want === (M.cardIn(name) ? 1 : 0)) { cardTried[name] = -1; continue; }
    if (cardTried[name] === want) continue; // (tried, and it failed: M.cardError says why)
    cardTried[name] = want;
    M.card(name, want).catch(e => { M.cardError = String(e && e.message || e); });
    return; // (one at a time)
  }
}

// ------------------------------------------------------------------ transport and notes
M.started = () => { if (M.plugin || !web) return true; const c = web.context(); return !c || c.state === 'running'; };
M.start = () => { if (web) web.start(); return true; };
/** a room's window: a press in it starts the sound as one on the page does */
M.wakeFrom = w => { if (web && web.wakeFrom) web.wakeFrom(w); };
let rate = 48000;
M.sampleRate = () => rate;
M.stepSamples = () => M.sampleRate() * 60 / (T.bpm || M.song.bpm || 120) / 4;
// (stopped from now, as `asked` says: a play in the same moment must not find the song still playing, and so do nothing)
M.play = () => { M.flush(); delete asked.playing; return call('play'); };
M.stop = () => { T.playing = false; releaseModels(); asked.playing = { v: false, until: performance.now() + 250 }; return call('stop'); };
// (a studio of several parts takes the note in each: os/core/hosts.js. What the first says is the answer)
/** @type {(cmd: string, t: number, note: number, vel?: number, ...more: number[]) => any} */
const toParts = (cmd, t, note, vel, ...more) => { const H = /** @type {any} */ (M).hosts, list = H ? H.keysOf(t, note, vel) : [[t, note, vel]]; let r; list.forEach((/** @type {any[]} */ [i, n, v], /** @type {number} */ k) => { const x = vel === undefined ? call(cmd, i, n) : call(cmd, i, n, vel === 0 ? 0 : v, ...more); if (!k) r = x; }); return r; };
M.noteOn = (t, note, vel = 100) => toParts('noteOn', t, note, vel);
M.noteOff = (t, note) => toParts('noteOff', t, note);
M.pitchBend = (t, semis = 0, note) => call('pitchBend', t, semis, note);
M.liveNoteOn = (t, note, vel = 100) => { const r = toParts('liveNoteOn', t, note, vel); M.playedKey?.(t, note, vel); return r; };
M.liveNoteOff = (t, note) => { const r = toParts('liveNoteOff', t, note); M.playedKey?.(t, note, 0); return r; };
M.keyIn = (t, key, vel = 100, captured = false) => {
  const r = toParts('keyIn', t, key, vel, 64);
  if (!captured) M.playedKey?.(t, key, vel, true);
  return r;
};
M.allOff = () => call('allOff');
M.allOffSoft = () => call('allOffSoft');
M.say = t => call('say', t);
M.select = t => { if (web && web.keysMoved) web.keysMoved(t, !!(M.song.zones && M.song.zones.length)); return call('select', t); };
/** which track a MIDI keyboard plays: T, or by channel. Asked before every message (ui/midi-io.js handOver) */
M.keysPlay = (t, byChannel = false) => { if (web) web.keysPlay(t, byChannel, !!(M.song.zones && M.song.zones.length)); };
M.settings = o => call('settings', o || null);
M.enableMidi = () => (web ? web.enableMidi() : Promise.resolve(false));
/** the keyboards are let go: nothing they send is heard */
M.disableMidi = () => { M.keysUp?.(); if (web) web.disableMidi(); };
M.midiPorts = () => (web && web.midiPorts ? web.midiPorts() : { inputs: [], outputs: [] });
M.midiSetup = c => {
  const clock = (c.clock || []).reduce((m, on, p) => m | (on ? 1 << p : 0), 0), offsets = (c.offset || []).map(x => Math.round(+x || 0));
  if (web && web.midiSetup) return web.midiSetup(c); // (it tells the engine too)
  if (app && c.src != null) call('settings', { syncToHost: c.src === 1 ? 1 : 0 });
  if (app) return call('midiOut', { clock, offsets });
  return call('midiOut', { clock, offsets, clockIn: c.src === 1 ? 1 : 0 }); // (the native machine: the engine reads MIDI clock in, 60.4)
};
M.midiClock = () => (web && web.midiClock ? web.midiClock() : M.status && /** @type {any} */ (M.status).clockIn || null);
// system-exclusive (spec 70): a voice or a bank out to port 1..4's device (none: every output), how many it went to;
// M.onMidiSysex, set by the screen, gets each that comes in
M.midiSysex = (b, port) => (web && web.midiSysex ? web.midiSysex(b, port || 0) : 0);
M.onMidiSysex = null;
M.queuePattern = (t, p) => {
  if (!T.playing && M.song.tracks[t].cur !== p) { write([{ path: ['tracks', t, 'cur'], value: p }]); M.commit(); }
  return call('queuePattern', t, p);
};

// ------------------------------------------------------------------ scenes and perform
M.launchScene = i => { // song v3: by id or index; the engine plays the scene from the bar and loops it
  const s = M.song, idx = typeof i === 'string' ? (s.scenes || []).findIndex(x => x.id === i) : i, sc = (s.scenes || [])[idx]; if (!sc) return;
  M.flush(); // edits first, so the engine has the scene
  const v2 = /** @type {Scene & { on?: number[] }} */ (sc);
  /** @type {EngineOp[]} */ const ops = [];
  const put = (/** @type {(string | number)[]} */ path, /** @type {number} */ value, /** @type {any} */ was) => { if (was !== value) ops.push({ op: 'set', path, value }); };
  if (v2.on) v2.on.forEach((on, t) => { if (s.tracks[t] && on != null) put(['tracks', t, 'mute'], on ? 0 : 1, s.tracks[t].mute); }); // (a version 2 scene)
  if (!T.playing) (sc.pats || []).forEach((p, t) => { if (s.tracks[t] && p != null && p >= 0 && s.tracks[t].patterns[p]) put(['tracks', t, 'cur'], p, s.tracks[t].cur); });
  put(['curScene'], idx, s.curScene);
  if (ops.length) write(ops);
  T.mode = 'PATTERN';
  return call('launchScene', sc.id != null ? sc.id : i);
};
M.locate = x => { T.mode = 'SONG'; return call('locate', x); };
M.loopScene = on => { T.mode = on ? 'PATTERN' : 'SONG'; return call('loopScene', !!on); };
M.motion = (param, points, play = 'ONCE') => call('motion', param, points, play);
M.motionStop = param => call('motionStop', param == null ? -1 : param);
M.render = async (t, p, bars = 0) => { M.flush(); return call('render', t, p, bars); };
M.smartMix = async (opts = {}) => {
  M.flush();
  return call('smartMix', opts);
};
M.spell = (chord, prev, low) => call('spell', chord, prev || [], low == null ? 48 : low);
M.ramp = (param, value, smooth) => call('ramp', param, value, smooth == null ? (M.song.perform && M.song.perform.smooth) || 'STEP' : smooth);
M.remix = (mode, opts) => call('remix', mode == null ? ((M.song.remix && M.song.remix.mode) || 'STUTTER') : mode, opts || {});
M.remixStop = now => call('remixStop', !!now);
M.stutter = (on, len, mix) => call('stutter', !!on, len == null ? ((M.song.perform && M.song.perform.stutterLen) | 0) || 2 : len, mix == null ? 100 : mix);
// a recorded perform gesture: the engine makes the op writing the lane; the screen's kernel applies it (M.applyOp), or, without
// one, it is applied here (set or splice at its path) and committed
M.recordLane = async (t, p, dst, vals, play = 'LOOP') => {
  const op = await call('recordLane', t, p, dst, vals, play);
  if (!op || !op.op) return null;
  if (M.applyOp) M.applyOp(op);
  else {
    let { value } = op;
    if (op.op !== 'set') {
      /** @type {any} */ let list = M.song; for (const k of op.path) list = list?.[k];
      value = (list || []).slice(); value.splice(op.at, op.n, ...op.items);
    }
    write([{ path: op.path, value }]);
    M.commit();
  }
  return op;
};
M.updateFx = () => M.commit();
M.applyLevels = () => M.commit();

// ------------------------------------------------------------------ capture
M.startResample = (track = -1, bars = 2) => call('startResample', track, bars);
M.finishResample = () => call('finishResample');
M.grabTape = (secsBack, secsLen) => call('grabTape', secsBack, secsLen);
M.tapeEnvelope = cols => { // the 256 peaks the engine sends, resampled to cols
  const e = M.tape.envelope, out = new Float32Array(cols);
  for (let c = 0; c < cols; ++c) { const a = Math.floor(c * 256 / cols), b = Math.max(a + 1, Math.floor((c + 1) * 256 / cols)); for (let i = a; i < b; ++i) out[c] = Math.max(out[c], e[i]); }
  return out;
};
M.chop = async (si, how, bpm, n) => { const sl = await call('chop', si, how, bpm, n); if (M.samples[si]) M.samples[si].slices = sl; return sl; };
M.slicesToKit = async (t, si) => {
  if (privatePlayback() || M.monitorSong?.()) return false;
  M.flush();
  const ok = await call('slicesToKit', t, si);
  if (ok) await fetchSong('SLICES TO KIT');
  return ok;
};
M.importSample = async (arrayBuffer, name, quiet) => { const i = await call('importSample', toBase64(arrayBuffer), name); if (i >= 0 && !quiet) await refreshSamples(); return i; };
// an imported sample made a zone of an instrument (ui/os/core/instrument.js): {group, root, lo, hi, vel, rr, tune, loop, peak}
M.sampleZone = async (i, o, quiet) => { const ok = await call('sampleZone', i, o); if (ok) { M.samples[i] = /** @type {any} */ (null); /* (fetched again below) */ if (!quiet) await refreshSamples(); } return ok; };
M.refreshSamples = () => refreshSamples();

// ------------------------------------------------------------------ the library and files
M.files = {
  listSongs: () => call('listSongs'),
  saveSong: (name, png) => call('saveSong', name, png),
  loadSong: name => call('loadSong', name),
  deleteSong: name => call('deleteSong', name),
  listPresets: kind => call('listPresets', kind),
  savePreset: (kind, name, json) => call('savePreset', kind, name, typeof json === 'string' ? json : JSON.stringify(json)),
  deletePreset: (kind, name) => call('deletePreset', kind, name),
  exportFile: (name, base64, mime) => call('exportFile', name, base64, mime),
  importFile: exts => call('importFile', exts || []),
};

// ------------------------------------------------------------------ hosted plugins & I/O patchbay (graceful on pre-merge WASM)
const safeHostCall = async (/** @type {string} */ cmd, /** @type {any} */ arg, /** @type {any} */ fallback, /** @type {((err: unknown) => unknown) | undefined} */ onError = undefined) => {
  if (!M.plugin) return fallback;
  try {
    const r = await call(cmd, arg);
    if (r != null) return r;
    if (typeof onError === 'function') return onError(new Error(cmd + ' returned no result'));
    return fallback;
  } catch (e) {
    if (typeof onError === 'function') return onError(e);
    if (fallback && typeof fallback === 'object' && !Array.isArray(fallback)) {
      const msg = e instanceof Error && e.message ? e.message : (cmd + ' failed');
      if (Array.isArray(fallback.errors)) {
        return { ...fallback, errors: [...fallback.errors, { slotId: '*', name: 'Plugin host', error: msg }] };
      }
      if ('ok' in fallback) return { ...fallback, ok: false, error: msg };
    }
    return fallback;
  }
};
/** @typedef {{ type?: string; slotId?: string; paramId?: number; name?: string; value?: number; state?: string; progress?: number; track?: number; slot?: number }} PluginHostEvent */
/** @typedef {{ range?: string; from?: number; to?: number; fromBar?: number; toBar?: number; format?: string; rate?: number; tail?: number; mix?: boolean; stems?: boolean; bext?: boolean; stemsThroughMaster?: boolean }} HostExportAudioOpts */
/** @type {Set<(ev: PluginHostEvent) => void>} */
const pluginListeners = new Set();
if (app) {
  app.addEventListener('s88plugin', (/** @type {string | PluginHostEvent | null | undefined} */ raw) => {
    /** @type {PluginHostEvent | null} */
    let ev = null;
    if (typeof raw === 'string') { try { ev = JSON.parse(raw); } catch { return; } }
    else if (raw && typeof raw === 'object') ev = raw;
    if (!ev) return;
    for (const fn of pluginListeners) { try { fn(ev); } catch (e) { log.error('s88plugin listener', e); } }
  });
}
M.hosting = false; // driven by native host capability flag in settings (Mac standalone enables hosting)
M.host = {
  canExportAudio: false,
  onEvent: (/** @type {(ev: PluginHostEvent) => void} */ fn) => { pluginListeners.add(fn); return () => pluginListeners.delete(fn); },
  scanPlugins: (/** @type {string[]} */ dirs = []) => safeHostCall('host.scanPlugins', { dirs }, []),
  listPlugins: () => safeHostCall('host.listPlugins', null, []),
  loadPlugin: (/** @type {any} */ spec) => safeHostCall('host.loadPlugin', spec, { ok: false, state: spec && spec.frozenMediaId ? 'Frozen' : 'Missing', error: 'Native plugin host unavailable in browser' }),
  getParams: (/** @type {string} */ slotId) => safeHostCall('host.getParams', { slotId }, []),
  openEditor: (/** @type {string} */ slotId) => safeHostCall('host.openEditor', { slotId }, { ok: false, error: 'Native editor unavailable in browser' }),
  closeEditor: (/** @type {string} */ slotId) => safeHostCall('host.closeEditor', { slotId }, { ok: true }),
  reloadPlugin: (/** @type {string} */ slotId) => safeHostCall('host.reloadPlugin', { slotId }, { ok: false, error: 'Native worker unavailable in browser' }),
  freezeSlot: (/** @type {number} */ track, /** @type {number} */ slot, isInstrument = false) => safeHostCall('host.freezeSlot', { track, slot, isInstrument: +isInstrument }, { ok: false, track, slot, error: 'Freezing a plug-in is not built yet' }),
  freezeTrack: (/** @type {number} */ track) => safeHostCall('host.freezeTrack', { track }, { ok: false, track, error: 'Freezing a plug-in is not built yet' }),
  exportAudio: (/** @type {HostExportAudioOpts | undefined} */ opts) => safeHostCall('host.exportAudio', opts || {}, { ok: false, error: 'Native offline export unavailable in browser' }),
  cancelExport: () => safeHostCall('host.cancelExport', null, false),
  captureStates: () => safeHostCall('host.captureStates', null, { refs: {}, plugins: {}, errors: [] },
    (/** @type {unknown} */ e) => ({ refs: {}, plugins: {}, errors: [{ slotId: '*', name: 'Plugin host', error: e instanceof Error && e.message ? e.message : 'Host state capture failed' }] })),
  loadStateBlob: (/** @type {string} */ ref) => safeHostCall('host.loadStateBlob', ref, ''),
  saveStateBlob: (/** @type {string} */ b64) => safeHostCall('host.saveStateBlob', b64, ''),
  markStateUntrusted: (/** @type {string[]} */ refs) => safeHostCall('host.markStateUntrusted', { refs }, { ok: true }),
  heldStates: () => safeHostCall('host.heldStates', null, { untrusted: [], declined: [] }),
  approveStates: (/** @type {string[]} */ refs, /** @type {boolean} */ allow) => safeHostCall('host.approveStates', { refs, allow: +!!allow }, { ok: true, allow: !!allow }),
};
M.io = {
  devices: () => safeHostCall('io.devices', null, { inputs: [], outputs: [], sampleRates: [44100, 48000, 96000], bufferSizes: [64, 128, 256, 512, 1024], config: null }),
  configure: (/** @type {any} */ cfg) => safeHostCall('io.configure', cfg, { ok: true, config: cfg }),
  pingHardware: (/** @type {number} */ sendBus, /** @type {number} */ returnBus) => safeHostCall('io.pingHardware', { sendBus, returnBus }, { ok: true, sendBus, returnBus, latencySamples: 0, latencyMs: 0, simulated: true }),
};

// ------------------------------------------------------------------ engine taps (M.watch)
// Contract: M.watch(place, kind, fn, { hz = 30 }) -> stop()
// One reused payload object per watcher; `live` false after 200 ms without data; at most 8 active. Pictures of the same
// thing (an effect's face over its strip) share one.
{
  const TAP_MAX = 8;
  const TAP_FULL = 'At most eight taps can be watched at once.';
  const TAP_KINDS = { gain: 0, level: 1, spectrum: 2, hits: 3, pitch: 4, drone: 5, voices: 6, wave: 7, rack: 8, units: 9, trace: 10 };
  // What an instrument says of itself: every reading is whole and takes the place of the last. drone: { lfo: where each of the 12 is
  // in its cycle for each of the 4 voices, 0..1, bands: the peak through each of the 13 }. voices: { slots: [note or -1, 1 while its
  // key is down, level] for each. wave: { wave: the newest 1024 points, 12000 a second, the oldest first }
  // trace: { count: new points, rows: [outL, outR, inL, inR] } at the same rate, including two seconds of history.
  // rack: { frame: what `rackLook` asked for, as src/stellate88/RackLook.h lays it out }
  const tapNow = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
  /** @type {Map<number, any>} */
  const watchersByLocal = new Map();
  /** @type {Map<number, any>} */
  const watchersByEngine = new Map();
  let nextLocalId = 1;
  let tapWired = false;
  /** @type {ReturnType<typeof setInterval> | null} */
  let staleTimer = null;

  const parsePlace = /** @type {any} */ (M).tapPlace = (/** @type {any} */ pl) => {
    if (!pl || typeof pl !== 'object') throw new Error('Tap place must be an object describing a track, bus, or master.');
    if (pl.thing != null) return [2, pl.t | 0, 4 * pl.thing + (pl.end | 0)];
    if (pl.master) return [3, 0, pl.slot ?? -1];
    if (pl.bus === -1) return [3, 0, pl.slot == null ? -1 : pl.slot | 0]; // (the master, and an effect in its row)
    if (pl.bus != null) return [1, pl.bus | 0, pl.slot == null ? -1 : pl.slot | 0];
    if (pl.t != null) return [0, pl.t | 0, pl.slot == null ? -1 : pl.slot | 0];
    throw new Error('Tap place must name t, bus, or master.');
  };

  const views = (/** @type {Float32Array} */ buf) =>
    Array.from({ length: buf.length + 1 }, (_, n) => buf.subarray(0, n));
  const makePayload = (/** @type {number} */ kind) => {
    if (kind === 0) {
      const buf = new Float32Array(1024 * 3);
      return { buf, grViews: views(buf), payload: { at: 0, live: false, gr: buf.subarray(0, 0), bands: 1 } };
    }
    if (kind === 1) {
      const inB = new Float32Array(1024), outB = new Float32Array(1024), keyB = new Float32Array(1024);
      return { inB, outB, keyB,
        inViews: views(inB), outViews: views(outB), keyViews: views(keyB),
        payload: { at: 0, live: false, in: inB.subarray(0, 0), out: outB.subarray(0, 0), key: /** @type {Float32Array | null} */ (null) } };
    }
    if (kind === 2) {
      const inB = new Float32Array(96).fill(-120), outB = new Float32Array(96).fill(-120);
      return { inB, outB, payload: { at: 0, live: false, in: inB, out: outB } };
    }
    if (kind === 4) {
      const heardB = new Float32Array(1024), givenB = new Float32Array(1024);
      return { heardB, givenB, heardViews: views(heardB), givenViews: views(givenB),
        payload: { at: 0, live: false, heard: heardB.subarray(0, 0), given: givenB.subarray(0, 0) } };
    }
    if (kind === 5) { const buf = new Float32Array(61); return { buf, payload: { at: 0, live: false, lfo: buf.subarray(0, 48), bands: buf.subarray(48) } }; }
    if (kind === 6) { const buf = new Float32Array(96).fill(-1); return { buf, payload: { at: 0, live: false, slots: buf } }; }
    if (kind === 10) {
      const buf = new Float32Array(4 * 32768);
      const rows = Array.from({ length: 4 }, (_, i) => buf.subarray(i * 32768, (i + 1) * 32768));
      return { buf, payload: { at: 0, live: false, rows, count: 0 } };
    }
    if (kind === 7) { const buf = new Float32Array(1024); return { buf, payload: { at: 0, live: false, wave: buf } }; }
    if (kind === 8) { const buf = new Float32Array(2 + 3 * 128); return { buf, payload: { at: 0, live: false, frame: buf } }; }
    if (kind === 9) { const buf = new Float32Array(1000); return { buf, payload: { at: 0, live: false, frame: buf, count: 0 } }; }
    const pool = Array.from({ length: 2048 }, () => ({ at: 0, level: 0 }));
    return { pool, payload: { at: 0, live: false, hits: /** @type {{ at: number, level: number }[]} */ ([]) } };
  };

  /** @type {DataView | undefined} */
  let cachedView;
  const dispatchPacket = (/** @type {Uint8Array} */ bytes, /** @type {number} */ len) => {
    if (!bytes || len < 24 || watchersByEngine.size === 0) return;
    if (!cachedView || cachedView.buffer !== bytes.buffer || cachedView.byteOffset !== bytes.byteOffset)
      cachedView = new DataView(bytes.buffer, bytes.byteOffset);
    const dv = cachedView;
    const now = tapNow();
    let off = 0;
    while (off + 24 <= len) {
      const id = dv.getUint32(off, true);
      const kind = bytes[off + 4];
      const bands = bytes[off + 5] || 1;
      const flags = bytes[off + 6];
      const fresh = (flags & 1) !== 0;
      const hasKey = (flags & 2) !== 0;
      const count = dv.getUint32(off + 8, true);
      const padded = dv.getUint32(off + 12, true);
      const at = dv.getFloat64(off + 16, true);
      const pOff = off + 24;
      off = pOff + padded;
      if (off > len) break;
      const w = watchersByEngine.get(id);
      if (!w || w.stopped || w.kind !== kind) continue;
      if (!fresh) continue;
      w.lastFresh = now;
      const pay = w.state.payload;
      pay.at = at;
      pay.live = true;
      if (kind === 0) {
        const total = Math.min(bands * count, w.state.buf.length);
        for (let i = 0; i < total; ++i) w.state.buf[i] = dv.getFloat32(pOff + i * 4, true);
        pay.gr = w.state.grViews[total];
        pay.bands = bands;
      } else if (kind === 1) {
        const n = Math.min(count, w.state.inB.length);
        for (let i = 0; i < n; ++i) {
          w.state.inB[i] = dv.getFloat32(pOff + i * 4, true);
          w.state.outB[i] = dv.getFloat32(pOff + (count + i) * 4, true);
        }
        pay.in = w.state.inViews[n];
        pay.out = w.state.outViews[n];
        if (hasKey) {
          for (let i = 0; i < n; ++i) w.state.keyB[i] = dv.getFloat32(pOff + (count * 2 + i) * 4, true);
          pay.key = w.state.keyViews[n];
        } else pay.key = null;
      } else if (kind === 2) {
        const n = Math.min(96, count);
        for (let i = 0; i < n; ++i) {
          w.state.inB[i] = dv.getFloat32(pOff + i * 4, true);
          w.state.outB[i] = dv.getFloat32(pOff + (n + i) * 4, true);
        }
      } else if (kind === 4) {
        const n = Math.min(count, w.state.heardB.length);
        for (let i = 0; i < n; ++i) {
          w.state.heardB[i] = dv.getFloat32(pOff + i * 4, true);
          w.state.givenB[i] = dv.getFloat32(pOff + (count + i) * 4, true);
        }
        pay.heard = w.state.heardViews[n];
        pay.given = w.state.givenViews[n];
      } else if (kind === 5 || kind === 6 || kind === 8 || kind === 9) {
        const n = Math.min(count, w.state.buf.length); if (kind === 9) pay.count = n;
        for (let i = 0; i < n; ++i) w.state.buf[i] = dv.getFloat32(pOff + i * 4, true);
      } else if (kind === 10) {
        if (count > 1024 || count * 16 > padded) continue;
        pay.count = count;
        for (let k = 0; k < 4; ++k) {
          const row = pay.rows[k];
          row.copyWithin(0, count);
          for (let i = 0; i < count; ++i) row[row.length-count+i] = dv.getFloat32(pOff + (k*count+i)*4, true);
        }
      } else if (kind === 7) { // (what is new comes in at the end)
        const buf = w.state.buf, n = Math.min(count, buf.length), from = count - n;
        buf.copyWithin(0, n);
        for (let i = 0; i < n; ++i) buf[buf.length - n + i] = dv.getFloat32(pOff + (from + i) * 4, true);
      } else if (kind === 3) {
        const n = Math.min(count, w.state.pool.length);
        pay.hits.length = n;
        for (let i = 0; i < n; ++i) {
          const slot = w.state.pool[i];
          slot.at = dv.getFloat64(pOff + i * 16, true);
          slot.level = dv.getFloat32(pOff + i * 16 + 8, true);
          pay.hits[i] = slot;
        }
      }
      if (kind === 3 || w.intervalMs <= 1000 / 30 || now - w.lastEmit >= w.intervalMs - 1) {
        w.lastEmit = now;
        try { w.fn(pay); } catch (e) { log.error('who listens to the engine', e); }
      }
    }
  };

  const checkStale = () => {
    watchersByLocal.forEach(checkWatcher);
  };
  const checkWatcher = (/** @type {any} */ w) => {
      const now = tapNow();
      if (w.stopped) return;
      const pay = w.state.payload;
      if (pay.live && now - w.lastFresh >= 200) {
        pay.live = false;
        if (w.kind === 0) pay.gr = w.state.grViews[0];
        else if (w.kind === 1) { pay.in = w.state.inViews[0]; pay.out = w.state.outViews[0]; pay.key = null; }
        else if (w.kind === 3) pay.hits.length = 0;
        else if (w.kind === 4) { pay.heard = w.state.heardViews[0]; pay.given = w.state.givenViews[0]; }
        else if (w.kind >= 5) w.state.buf.fill(w.kind === 6 ? -1 : 0);
        try { w.fn(pay); } catch (e) { log.error('who listens to the engine', e); }
      }
  };

  const syncStaleTimer = () => {
    if (watchersByLocal.size > 0 && !staleTimer) staleTimer = setInterval(checkStale, 50);
    else if (watchersByLocal.size === 0 && staleTimer) { clearInterval(staleTimer); staleTimer = null; }
  };

  const wireTaps = () => {
    if (tapWired) return;
    tapWired = true;
    if (web && typeof web.onTapBytes === 'function') {
      web.onTapBytes(dispatchPacket);
    } else {
      const bytes = new Uint8Array(8 * (24 + 2048 * 16));
      onEvent('s88tap', (/** @type {string} */ b64) => {
        if (!b64 || watchersByEngine.size === 0) return;
        const raw = atob(b64);
        if (raw.length > bytes.length) return;
        for (let i = 0; i < raw.length; ++i) bytes[i] = raw.charCodeAt(i);
        dispatchPacket(bytes, raw.length);
      });
    }
  };

  /** what is watched, by place, kind and pace: who listens, and how to stop @type {Map<string, { fns: Set<any>, stop: () => void }>} */
  const shared = new Map();
  M.watch = (place, kind, fn, opts) => {
    if (typeof fn !== 'function') throw new Error('Tap watcher requires a callback function.');
    const at = parsePlace(place), kd = /** @type {Record<string, number>} */ (TAP_KINDS)[String(kind)];
    if (kd == null) throw new Error('Unknown tap kind: use gain, level, spectrum, hits, pitch, drone, voices, wave, trace, units or rack.');
    const hz = Math.max(1, Math.min(30, Number(opts && opts.hz != null ? opts.hz : 30) || 30));
    const key = [...at, kd, hz].join('/'), one = { fn };
    let all = shared.get(key);
    if (!all) {
      /** @type {Set<{ fn: any }>} */
      const fns = new Set();
      const tell = (/** @type {any} */ d) => fns.forEach(q => { try { q.fn(d); } catch (e) { log.error('who listens to the engine', e); } });
      all = { fns, stop: watchOne(at, kd, tell, hz) };
      shared.set(key, all);
    }
    const mine = all;
    mine.fns.add(one);
    return () => {
      if (!mine.fns.delete(one) || mine.fns.size) return;
      shared.delete(key);
      mine.stop();
    };
  };
  const watchOne = (/** @type {number[]} */ [pk, idx, slot], /** @type {number} */ kd, /** @type {any} */ fn, /** @type {number} */ hz) => {
    if (watchersByLocal.size >= TAP_MAX) throw new Error(TAP_FULL);
    wireTaps();
    const localId = nextLocalId++;
    const w = { localId, engineId: -1, kind: kd, fn, hz, intervalMs: 1000 / hz, lastFresh: 0, lastEmit: -1e9, stopped: false, state: makePayload(kd) };
    watchersByLocal.set(localId, w);
    syncStaleTimer();
    let generation = 0;
    const hidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';
    const release = (/** @type {number} */ id) => {
      if (web && web.tapStop) web.tapStop(id);
      else call('tapStop', id).catch(() => {});
    };
    const pause = () => {
      ++generation;
      if (w.engineId >= 0) {
        watchersByEngine.delete(w.engineId);
        release(w.engineId);
        w.engineId = -1;
      }
      w.lastFresh = -Infinity;
      checkWatcher(w);
    };
    const start = async () => {
      if (hidden() || w.stopped) return;
      const attempt = ++generation;
      const res = await (web && web.tapWatch
        ? web.tapWatch(pk, idx, slot, kd, hz)
        : call('tapWatch', pk, idx, slot, kd));
      const id = res?.id ?? -1;
      if (id < 0) return;
      if (attempt !== generation) return release(id);
      w.engineId = id;
      watchersByEngine.set(id, w);
    };
    const visibility = () => {
      if (hidden()) pause();
      else if (w.engineId < 0) start().catch(e => log.error('listening to the engine', e));
    };
    // (another engine is heard, a larger buffer's or one made again after a failure: it is asked in turn)
    const again = () => { ++generation; watchersByEngine.delete(w.engineId); w.engineId = -1; start().catch(e => log.error('listening to the engine', e)); };
    if (web) web.addEventListener('s88renewed', again);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', visibility);
    visibility();
    return () => {
      if (w.stopped) return;
      w.stopped = true;
      watchersByLocal.delete(localId);
      if (web && web.removeEventListener) web.removeEventListener('s88renewed', again);
      if (typeof document !== 'undefined') document.removeEventListener?.('visibilitychange', visibility);
      pause();
      syncStaleTimer();
    };
  };
}

// ------------------------------------------------------------------ start
// (each step written to the start-up log, ui/model.js's S88Boot: the start-up screen shows it as it happens)
M.ready = (async () => {
  const B = window.S88Boot, native = !!(web && web.native);
  // the plugin's engine and the native machine's are there already (the host built them): attached when they answer
  // (the native machine's audio output is its own line, the Snd88's: src/machine/Stellate88.cpp)
  if (app || native) B.begin('engine', 'ENGINE');
  if (app) B.begin('audio', 'AUDIO OUT');
  // A silent script borrows sample metadata only when the script asks.
  const data = typeof document !== 'undefined' && document.body?.dataset;
  const studio = data && (data.studio || data.script);
  // In a browser the library (the screen's copy of the ROMs) streams in behind: the machine starts without it
  const lazy = !!(web && !web.native && web.banks), lib = studio ? null : lazy ? M.loadSamples() : M.loadLibrary();
  // (in a browser the song is seen before the engine has come: what the engine says of itself is taken when it does)
  if (lazy && lib && web.firstSong) {
    M.libraryLoaded = false;
    await receiveSong(await web.firstSong(), false);
    M.openPerformance();
    call('settings').then(heard).then(() => Promise.all([lib, web.banks?.()])).then(refreshSamples).then(() => { M.libraryLoaded = true; if (M.onLibrary) M.onLibrary(); })
      .then(() => window.S88Loading?.quiet()).then(() => M.loadTables()).then(() => M.onTables?.()).catch(e => log.error('the samples and wave tables', e));
    return M;
  }
  const [settings] = await Promise.all([call('settings'), lib]);
  heard(settings);
  if (M.hosting) await stillHeld();
  if (studio) return M; // The studio supplies its own initial song and requested sound banks.
  // (the window was closed while something was looked at)
  if (app) await call('backToOwn');
  await fetchSong();
  await refreshSamples();
  M.libraryLoaded = true;
  return M;
  /** the plug-in states that a stranger's file brought before the app was closed are still not let in */
  async function stillHeld() {
    const { untrusted = [], declined = [] } = await M.host.heldStates();
    const pending = M.pendingStateApproval ||= new Set(), no = M.declinedStateRefs ||= new Set();
    for (const ref of declined) no.add(ref);
    for (const ref of untrusted) if (!no.has(ref)) pending.add(ref);
  }
  /** the engine's settings @param {any} settings */
  function heard(settings) {
    if (!settings || typeof settings !== 'object') throw new Error('the engine did not answer');
    if (app || native) B.done('engine', (app ? 'PLUGIN, ' + String(settings.wrapper || 'HOST').toUpperCase() : 'NATIVE') + ', ATTACHED');
    if (app) B.done('audio', 'THE HOST' + (settings.sampleRate > 0 ? ', ' + (settings.sampleRate | 0) + ' HZ' : ''), { rate: settings.sampleRate | 0 });
    // the sound chips answered (the engine's settings): how many ISD-88s it holds, the DSP-88's effects, the MXA-88
    B.note('isd', 'ISD-88 x' + (settings.maxTracks || M.MAX_TRACKS), (M.OPTYPES.length - 1) + ' OPERATOR KINDS');
    // (a browser loads THE SINGERs' cards itself, and says how it went: web-backend.js)
    if (app || native) call('singer').then(r => {
      if (!r?.cards) return;
      M.SINGERS.forEach((_,id) => {
        M.singerCards[id] = { state:r.cards.includes(id) ? 'in' : 'missing', why:'' };
      });
      M.onSingerCard?.('in');
    }, () => {});
    B.note('dsp', 'EFFECTS', (M.FX_TYPES.length - 1) + ' EFFECTS, ' + (M.INSERT_TYPES.length - 1) + ' INSERTS');
    B.note('mxa', 'MXA-88', 'MIX AND MASTER');
    T.mode = settings.mode; T.rec = settings.rec; T.metro = settings.metro; T.quant = settings.quant;
    if (settings.sampleRate) rate = settings.sampleRate;
    M.pluginSettings = settings;
    M.hosting = !!settings.hosting;
    M.host.supportsParamTouch = !!app && M.hosting;
    M.host.canExportAudio = !!settings.exportAudio;
    pdcOn = settings.pdc !== false;
    try { if (!app && typeof localStorage !== 'undefined' && localStorage.getItem(PDC_KEY) === '0') M.pdc = false; } catch (e) { /* on, as ever */ }
    if ((settings.songVersion | 0) < 5) B.fail('song', 'the engine reads songs of version ' + (settings.songVersion | 0) + ', the screen writes version 5', 'update the plugin');
  }
})();
})();
