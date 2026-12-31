// The STELLATE 88's message-thread side: it owns the song (as JSON, the same document the screen
// edits), the sample bank and the Engine, and turns edits into Snapshots for the audio thread.
// No JUCE here either, so tests can drive it headless.
#pragma once
#include "Engine.h"
#include "Audio.h"
#include "SungTake.h"
#include "Json.h"
#include "Pieces.h"
#include <array>
#include <functional>
#include <map>
#include <memory>
#include <string>
#include <vector>

namespace s88 {

class Studio {
public:
    Studio();
    ~Studio();

    Engine& engine() { return *eng; }

    // setup
    bool loadLibrary(const std::string& json, const uint8_t* wav, size_t size); // samples.json + samples.wav
    bool loadTables(const std::string& json, const uint8_t* wav, size_t size);  // tables.json + tables.wav (optional)
    void prepare(double sampleRate, int maxBlock);

    // Resolve on the control thread. The song snapshot owns each slot until retirement.
    std::function<std::shared_ptr<ExternalHostSlot>(const std::string&, const PluginSlotSpec&)> resolvePlugin;

    std::function<void(Snapshot&, const Json&)> bindControls;

    // the song
    bool setSong(const std::string& json, bool fresh = false, bool reset = true); // from the screen or a saved state
    Json change(Json song); // (Studio.cpp)
    bool setSong(Json song, bool fresh = false, bool reset = true);
    /// Schedule a song change at the first sample of the next bar. Split the
    /// audio block at that sample and let existing notes ring out. Preserve
    /// the arrangement position unless it falls beyond the new song, in
    /// which case restart at the beginning. A newer request replaces a
    /// pending one. With playback stopped, apply the change immediately.
    /// @return False if the song is invalid or cannot be loaded.
    bool replaceSong(Json song, bool fresh = false);
    // edits to values already in the song: [[path, value], ...] (a path: keys and indexes from the song's root). An edit
    // to tracks' patches alone (a slider on SOUND, TABLE, MOD) reads only those patches again, a fraction of a whole
    // setSong (the browser's engine runs in the audio thread: a whole song every 50 ms of a drag was heard). False if a
    // path is not there (nothing changed then: send the song)
    bool setValues(const Json& edits);
    bool editSong(const Json& edits); // (any change: [[path, value]] put there, [[path]] taken out)
    const Json& song() const { return doc; }
    std::string songJson(bool withRuntime) const; // withRuntime: the patterns and mutes playing now
    // The song may have something in it that is only heard: a rack that is looked at, a pattern that is tried. The page
    // then says what the song is without it, and that is what a host saves. Null: the song is all there is of it. A page
    // that says nothing more (its window was closed) leaves it here
    bool ownSong(Json song);
    Json savedSong() const;                       // for the host: the song without what is only heard, as it plays now
    bool backToOwn();                             // what was only heard goes: a page begins, and the one that asked for it has gone
    bool restoreSong(const std::string& json);    // a saved state in, whatever a page was looking at; status tells the page
    // The page's own song. The engine is sent what is played: a studio as the tracks that play it, a rack as its patches,
    // and nothing of what the labs are set to, the film, or a track's other kinds. So the page gives the whole of its song
    // too, as a text that nothing here reads but for the takes in it. A host saves the two together
    bool pageSong(std::string text, int seen);    // SEEN: the songVersion the page has. An older one is refused: notes are missing in it
    std::string pageSong() const;                 // {"song": the text, "sent": the engine's song when it came, if that has changed since}, {refused:true}, or null
    const std::string& pageText() const { return ownPage; }
    std::string pageSent() const;                 // the engine's song when the page's came, or nothing when it is the same still
    void restorePage(std::string text, std::string sent); // after restoreSong
    std::set<int> pageMedia() const;              // the takes that only the page's song has
    int songVersion() const { return songVer; }   // bumped when the song changes here (recording, chop to kit)
    int samplesVersion() const { return samplesVer; }

    // host parameters: called when the song moves one (so the host's control follows)
    std::function<void(int, float)> onParamFromSong;
    bool paramFromHost(int i, float v); // the host moved one: write it into the song

    // transport and notes (any of engine.js's calls the screen makes)
    bool command(const Command& c) { return eng->command(c); } // (false: the queue is full, and it is not in it)
    void setTransport(int mode, int rec, int metro, int quant);
    bool launchScene(int i); // the scene's patterns (its rests silent), from the next bar (now when stopped); then it loops
    // {len, notes}: what pattern p of track t plays from its launch, mangles and lanes included (bars, or its cycle)
    Json render(int t, int p, int bars);
    Json wordsOf(int t, int p, const Json& opts); // what each note of a pattern sings (spec 21.x)
    // an op for the screen to apply: a lane on pattern p of track t (its dst's lane replaced, or a new one)
    Json recordLane(int t, int p, const Json& dst, const Json& vals, const Json& play);

    /// Dispatch a command from the Studio bridge to the engine.
    /// @param cmd Command name from `ui/bridge.js`, for example `setSong`.
    /// @param args JSON array containing the arguments after the command name.
    /// @param handled Output flag. If false, the engine did not handle the
    /// command. The host handles files, dialogs and audio decoding.
    /// @return Command result as JSON. Check `handled` even when the result is null.
    Json call(const std::string& cmd, const Json& args, bool& handled);
    Json paramsJson() const;
    int mode = 0, rec = 0, metro = 0, quant = 100;
    bool monitorMono = false; // MONO (section 35): the master folded to mono where it leaves; a listen, not saved

    // capture
    bool startResample(int track, int bars);
    void finishResample();
    int grabTape(double secsBack, double secsLen);
    // how: 0 at the transients, else so many even parts; with bpm > 0, a slice every `sixteenths` at that tempo (section 31)
    std::vector<int> chop(int si, int how, double bpm = 0, double sixteenths = 0);
    bool slicesToKit(int t, int si);
    int importSample(const float* mono, size_t n, double rate, const std::string& name, const float* right = nullptr, bool wrap = false);
    // ---- the budget's memory (section 22), tallied in one place: ROM holds the library and the table sets; RAM the
    // samples made on the machine (2 bytes a frame), the song's drawn tables (256 bytes a frame) and its cubes
    MemoryTally memory() const;
    std::vector<LeftOut> leftOut() const; // what there is no memory for (Reckon.h): the song plays without it
    size_t ramRoom() const { return size_t(memory().room(MEM_RAM) / 2); } // sample frames that still fit
    // the frames a new sample kept at this rate may take: what RAM has, at most ten minutes
    size_t sampleRoom(double rate = 32000) const;
    Json budgetJson() const;
    Json limitsJson() const;             // song.limits, what is used of each, the presets (SongLimits.h)
    bool setLimits(const Json& what);    // a preset's name, or the limits to set
    // ---- the AUDIO track and the hard-disk recorder (section 44): the takes and cubes the machine holds, by id
    const MediaStore& media() const { return med; }
    MediaStore& mediaForRestore() { return med; } // (a saved state's takes back, with their ids; then publish)
    // a take (Take.h: in floating point, at its own rate) added: its id, or -1 (null: none)
    int addTake(TakePtr take, const std::string& name, double bpm = 0);
    int importAudio(const uint8_t* file, size_t n, const std::string& name);                                 // WAV, AIFF; -1 neither
    int importAudioPcm(const float* x, size_t frames, int ch, double rate, const std::string& name);         // decoded by the platform
    // an edit of take id over frames [from, to): the new take's id (COPY: id itself; -1 refused: nothing there, no room).
    // opts: {gain (dB), effect: {type, p, mix, mode} | {eq: {...}}, track (whose slot's seed), at (sixteenths: where it sits)}
    int editAudio(int id, int op, long from, long to, const Json& opts);
    long cubeRoom() const;       // bytes free where cubes go
    std::set<int> unloaded() const; // the song's cubes that do not fit the machine (later ones first out)
    // record a take on AUDIO track t: counted in (bars), punched in at bar `in`, out at `out` (-1: until stopped)
    // (at the engine's rate, an hour at most: 44.12)
    bool recordAudio(int t, int in, int out, int count);
    // ---- the takes' own doors (StudioTakes.cpp, 44.12): a take's frames in, a piece at a time. meta: {name, bpm, rate;
    // more: this piece goes on from the last; open: another follows}. id 0: a new one. Its id, or -1 (no room, no such take open)
    int takePut(int id, const Json& meta, const float* x, size_t frames);
    SungStore sung;
    void sungMade(int ticket, const SungStore::Sound& made); // a fixed take from another thread, put in the song
    void sungNow(bool now); // now: each edit is finished before it returns, and what was waiting is finished here
    long takeRoom() const; // bytes free for them
    long takesUsed() const; // and what they have
    int mediaVersion() const { return mediaVer; }
    // ---- THE LOOPER (section 60): loop k told what to do (a LoopAct's name); its buffers made the first time it records
    // (loopSecs of stereo at the engine's rate, its undo beside it). KEEP: loop k as a take, a clip on AUDIO track t at
    // `bar` (its tempo the loop's: locked, it keeps its bars); the take's id, or -1 (no such loop, no AUDIO track, no room)
    bool loopAct(int k, const std::string& act);
    int keepLoop(int k, int t, int bar);
    // (61.5) the loops saved with the song: each loop whose frames settled since last time a take in the media store (its
    // own id, kept from save to save); song.loops as they are now (the screen writes them into its song; the plugin's
    // state saves them); the takes they are (kept as the song's)
    // ---- THE TAPE TABLE (StudioTape.cpp): RECORD, OVERDUB, ERASE, RESTART, CLEAR; a take of the media store put on it, its
    // first `before` frames what came just before it (the splice's other half); how it is now, kept with the song (its
    // take when there is a new one; saving: the worn tape too), and song.tapeTable.tape as that is
    int tableAct(const std::string& act, double x = 0); // (LATER: x laps gone by unheard.) -1: there is no memory for the tape
    bool tablePut(int media, long before, double steps);
    bool syncTable(bool saving = false); // false: no room for the worn tape
    int saveWorn(int cells);             // the worn tape, a little at a time: 1 while there is more
    bool wornFull() const { return tapeFull; }
    Json tableTape() const;
    std::set<int> tableTakes() const { std::set<int> s; for (int m : { tapeMedia, tapeWorn }) if (m > 0) s.insert(m); return s; }
    void syncLoops(bool saving = false);
    Json loopsJson() const;
    std::set<int> loopTakes() const;
    /// Start one resampling job for a POLY or MONO track. A separate engine
    /// plays eight keys at four velocities, holding each for three seconds at
    /// 48 kHz. It uses a clean converter and bypasses sends and master effects.
    /// Each call to `idle()` advances the job off the audio thread. In a
    /// browser this happens between render blocks. The completed cube stores
    /// eight pitch-synchronous frames of 1,024 points for each note.
    /// @param t Zero-based track index.
    /// @param name Name for the new cube.
    /// @return False for an invalid track, a busy renderer or insufficient memory.
    bool startCube(int t, const std::string& name);
    void cancelCube();
    /// Build a cube immediately from one recorded note. Supply at least 50 ms
    /// of pitched audio. The same note fills X. Lower velocities on Y roll off
    /// high harmonics. The eight times on Z move closer for short selections.
    /// @param id Media identifier of the take.
    /// @param from First frame, inclusive.
    /// @param to End frame, exclusive. A value at or before `from` selects
    /// the rest of the take. Analysis uses at most ten seconds.
    /// @param name Name for the new cube.
    /// @return New media ID, or −1 for unavailable audio, too few frames,
    /// undetectable pitch or insufficient room.
    int cubeFromTake(int id, long from, long to, const std::string& name);
    Json cubeStatus() const; // {state: 0 idle, 1 rendering; done: notes of 32; id: the last cube made (0 none, -1 failed)}
    static int cubeKey(int x); // the key frame x is rendered at (where the preset's KEY route puts it)
    static constexpr int cubeVels[4] = { 16, 48, 88, 127 };
    const TakePtr& audioClipboard() const { return clipboard; }
    const Bank& bank() const { return bnk; }
    Bank& bankForRestore() { return bnk; }
    void samplesChanged() { ++samplesVer; publish(); }
    // ---- THE GM CARD (section 58): a card of samples put in from its files (cards/gm.json + cards/gm.bin) and taken out.
    // readAsset: the platform's reader of a file of ui/ by its path there (the plugin's resources, the native machine's
    // disk); the browser has none and hands the bytes to loadCard itself (ui/web-backend.js)
    std::function<bool(const std::string& path, std::vector<uint8_t>& out)> readAsset;
    bool loadSinger(const uint8_t* data, size_t size); // A numbered singer card
    int loadCard(const std::string& name, const std::string& json, const uint8_t* data, size_t size); // samples added
    bool dropCard(const std::string& name);
    bool cardIn(const std::string& name) const { return bnk.hasCard(name); }
    Json cardsJson() const; // {GM: {in, name, samples, bytes, programs: [{p, name, group, family, mode}], drums: {group, notes}}}
    // track t plays GM program p (0..127; 128: the drum kit) from the card: its sound's operator A the program's samples,
    // the rest off. False: no card, no such track, or a DRUMS or AUDIO track (a MIDI program change asks for it too)
    bool gmProgram(int t, int p, bool publishNow = true);
    Json gmPatch(int p, const Json& from) const; // the sound gmProgram writes, from the track's sound as it was

    // call ~30 times a second on the message thread: garbage, recorded notes, finished resamples
    void idle();
    std::string statusJson(bool withTape) const { std::string o; statusInto(o, withTape); return o; }
    void statusInto(std::string& o, bool withTape) const; // (o's own room used again)
    // the same as numbers: what has changed since the last (StudioStatus.cpp has how it is laid out), or null: nothing has
    const uint32_t* statusPacket(bool withTape);
    // whether nothing would come of making more sound: the transport stands, no voice, no machine that goes by itself, no work begun. The
    // caller has heard silence for longer than any echo waits, and wakes the engine for whatever it is told (docs/REST.md)
    bool resting() const;

    bool publish(bool atBar = false, bool fresh = false);
    bool openSong(Json song, bool fresh, bool atBar, bool reset);
    unsigned performance = 0;
    // A bare initial setSong can be a live input processor. Only Stop
    // arms a bare reload, even if the audio thread has yet to see Stop.
    bool openNextSong = false;
    struct SampleUpload {
        int ticket = 0, frames = 0, rate = 0;
        std::vector<int16_t> left, right;
    } upload;
    int uploadId = 0;

    // the big files a piece at a time (Pieces.h, StudioPieces.cpp)
    void requestPieces() { pieces.on = true; }
    bool netAgain(const std::string& card);       // a net that could not come can now: false, no net's name
    std::string need(bool includePending = false); // new requests, optionally including pieces already in flight
    uint8_t* pieceRoom(int id, size_t bytes);     // where a piece goes
    bool piecesDone();                            // those put in are taken up
    bool lacked = false;                          // the command just given wants a sample that is on its way: it is to be given again
    bool waiting() const { return !pieces.out.empty(); } // (some are on their way)

    int takeAway(int id, const Json& meta);       // a long take that stays with the page (StudioStreams.cpp)
    bool away(int id) const { return streams.count(id) > 0; }

private:
    bool editAdmitted(const Json& edits);
    Pieces pieces;
    // the long takes whose parts come and go: when each was last wanted, and which could not come
    struct Stream { std::shared_ptr<Take> take; std::vector<int> seen, lost; bool whole = false; int until = 0; };
    std::map<int, Stream> streams;
    ClipPlan plan;
    std::vector<TakeSpan> heads;                         // where the song's clips of them begin
    int ticks = 1, goingTo = -1, goingAt = -1;           // idle's; and the bar that it was sent to last, and when
    void streamsOf(const Song& s);
    void stream();
    bool haveTake(int id);
    bool partRoom(Piece& p);
    bool partCame(Piece& p, bool lost);
    void lookUp(Snapshot& s);
    Need pieceNeed(const Piece& p) const;
    void refusePiece(const Piece& p, const Need& need);
    // ---- the memory there is (Heap.h)
    std::vector<LeftOut> lacks;    // what was asked for and refused here (the engine has its own list)
    bool lack(const char* kind, const std::string& what = "", const std::string& where = ""); // said once; false
    void lacksNo(const char* kind) { lacks.erase(std::remove_if(lacks.begin(), lacks.end(), [&](const LeftOut& l) { return l.kind == kind; }), lacks.end()); }
    size_t songBytes = 0;          // what an edit makes: the song read again, and a copy of it
    bool editFits();
    bool songFits(const SongNeed& n);
    bool opened(const Json& song);
    void handsAt(const Json& edits);
    std::vector<TurnKey> turns;
    std::vector<LanePlace> hands; // (for the next song that is handed over)
    void handOver(std::unique_ptr<Snapshot> s); // to the engine; what it has no more use for, given back
    int tries = 0;                 // how often what was left out is still asked for again (idle), since a person changed the song
    void askAgain();
    size_t leftAll() const;        // what all that was left out takes together
    bool growing() const;          // the memory can be made larger yet, and will be: nothing is said to be left out until it was
public:
    bool cardRoom(const std::string& name, size_t bytes, size_t piece);
    bool makeRoom(size_t bytes, size_t piece); // for a text that comes in: what no song has any use for goes, and then the memory is made larger
private:
    void letGo();
    uint32_t lastTurn = 0;                               // the last song made ready
    std::vector<std::weak_ptr<const uint32_t>> songs;    // and those made ready that are still held
    bool have(int sample);
    Json sampleMeta(int i) const;
    void applyRecord(const RecordEvent& e);
    void writeNote(const RecordEvent& e, Json& pattern);
    void addClip(int t, const Json& clip);
    std::map<std::array<int, 5>, std::array<std::vector<std::pair<float, float>>, XD_COUNT>> gestures; // the notes being recorded: track, pattern, step, note, finger -> their own expression (Mpe.h)
    std::map<std::array<int, 4>, std::vector<std::pair<int, bool>>> fingers; // the fingers that made the notes at one place, in the notes' order, and which are still down
    std::unique_ptr<Engine> eng;
    Json doc;
    std::unique_ptr<Song> last; // what the last publish read (setValues starts from it)
    std::map<std::string, Json> cardMeta; // the cards of samples put in: what each said of itself (its programs)
    std::set<std::string> cardsUsed; // the ROM cards a sound of the song reads, found as it is handed to the engine (budgetJson)
    void noteCardsUsed(const Song& resolved);

    Bank bnk;
    Json refusedHost; // A readable host state that cannot be played. Keep its fields until a successful open.
    Json ownDoc; // (ownSong; null: the document is all there is)
    std::string ownPage, ownPageOf; // (pageSong: its text, and the song that was here when it came)
    Json playingNow(Json song) const;
    // what the engine writes into the song (notes, takes, a parameter) goes into the one a host saves too, where both had the same there
    template <class Write> void inBoth(const std::vector<Json>& path, Write&& write);
    int songVer = 0, samplesVer = 0, restoredVer = 0;
    std::unique_ptr<std::vector<float>> rsBuf;
    bool rsActive = false;
    MediaStore med;
    TakePtr clipboard;
    std::unique_ptr<TakeSink> arSink;
    WarpPools warpPools;
    std::map<int, std::pair<Media, std::unique_ptr<TakeWriter>>> takesOpen;
    void takeOnTrack(int id, int t, int in, double bpm); // (a recorded take, as a clip)
    int mediaVer = 0;
    void takeRecorded(); // (idle: a finished take onto its track as a clip)
    std::unique_ptr<uint64_t[]> loopMem[numLoops], lossMem[numLoops], lossOld[numLoops]; // (THE LOOPER's buffers: Looper::plainBytes, and pageBytes; each made once)
    long loopCap[numLoops] = {}, lossCap[numLoops] = {}, lossShort[numLoops] = {}; // (in frames; lossShort: the length its pages were last too short for)
    void lossPages(int k, long len);
    void lendPages(int k);
    bool loopGoing[numLoops] = {}; // (a cleared loop's memory is on its way back)
    void loopRest(int k, const LoopStatus& l);
    int loopMedia[numLoops] = {};          // (61.5) each loop's take in the media store (0: none), as the song has it
    unsigned failedLoopVer[numLoops] = {}; // avoid retrying an oversized take every idle tick
    unsigned loopVer[numLoops] = {};       // the loop's version that take holds
    struct Passes {
        int first = 0, latest = 0, count = 0;
        unsigned revision = 0;
        double phase = 0;
        bool loading = false, full = false;
        void write(Json& o) const;
    } passes[numLoops];
    void syncPasses(int k, const LoopStatus& l, bool saving);
    bool loopMonitor = false;
    std::vector<std::pair<unsigned, std::unique_ptr<TapeReel>>> tapeReels; // (each with the number of the command that took it)
    unsigned tapeSeq = 0;
    int tapeMedia = 0, tapeWorn = 0;       // the takes that hold the tape as recorded and as it is
    double tapeKept = -1;                  // how far it had run when the worn one was written
    struct WornSave { explicit WornSave(int rate) : out(rate, true) {} TapeReel* of = nullptr; TakeWriter out; int cells = 0, cell = 0; size_t part = 0; std::vector<int> parts; };
    std::unique_ptr<WornSave> tapeSave;
    bool tapeFull = false;
    long tapeAsked = 0; int tapeWait = 0;  // the length asked for, and for how long it has been that
    double tableCm() const;
    long tableFrames(double& steps, double& speed) const; // the loop the settings ask for
    long tableLength(TapeReel& r, double& steps) const;   // how long a recorded one should be now
    void sendReel(int act, std::unique_ptr<TapeReel> r, double x = 0);
    void tableFromSong(const Json& old);
    struct LoopLoad { unsigned seq = 0; int k = 0; std::unique_ptr<std::vector<int16_t>> pcm; std::unique_ptr<float[]> at; std::unique_ptr<LossRecall> recall; };
    std::vector<LoopLoad> loopLoading;     // saved loops handed to the engine, freed once it has copied them
    unsigned loopLoadSeq = 0, loopSong = 0;
    bool loopBuffers(int k, double secs = 0); // loop k's buffers, made the first time, and its copy's when the song has one on it
    void loopsFromSong(const Json& old);   // song.loops (setSong): a loop the engine does not have, back; one taken out, gone
    struct CubeJob;
    std::unique_ptr<CubeJob> cubeJob;
    int cubeLast = 0;
    template <class Out> void tell(Out& o) const; // (the one walk over the status)
    struct Said;
    std::shared_ptr<Said> said;                   // (the status as it was last told in numbers)
    int cubing() const;                           // (the notes done of a cube being made; -1: none is)
    std::map<int, WaveSet> cubeSets; // the song's cubes' sets by media id, made once (their mips built off the audio thread)
    void stepCube();
    void addCubes(Song& s, const std::set<int>& out); // song.cubes as table sets (found by name, as drawn ones are)
};

} // namespace s88
