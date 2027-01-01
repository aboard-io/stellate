// The STELLATE 88 sound engine: numTracks tracks (8 voices x 4 operators each), the
// sequencer, the DSP-88 effects, the master, and capture (tape, resample).
//
// Threads: the message thread builds Snapshots (song + sample bank) and hands them over with
// setSnapshot(); the audio thread picks them up at the start of a block and passes the old ones
// back for deletion (collectGarbage()). Commands go the same way through a lock-free FIFO.
// process() never allocates, locks or frees.
#pragma once
#include "BowedModels.h"
#include "ConsoleColor.h"
#include "AudioGraph.h"
#include "ExternalNode.h"
#include "Audio.h"
#include "Looper.h"
#include "TapeTable.h"
#include "Touch.h"
#include "LossReturn.h"
#include "ClockIn.h"
#include "Converter.h"
#include "Prof.h"
#include "Fx.h"
#include "Insert.h"
#include "Turning.h"
#include "InsertPlace.h"
#include "LabGrid.h"
#include "Drone.h"
#include "Tabletop.h"
#include "FourthHand.h"
#include "Part.h"
#include "OrganConsole.h"
#include "Reckon.h"
#include "LossInserts.h"
#include "Master.h"
#include "Spatial.h"
#include "Stage.h"
#include "Built.h"
#include "Net.h"
#include "Wood.h"
#include "Led.h"
#include "Mix.h"
#include "Remix.h"
#include "RackOuts.h"
#include "Buses.h"
#include "Mangles.h"
#include "Model.h"
#include "Samples.h"
#include "Taps.h"
#include "VoicePool.h"
#include "RackLook.h"
#include <atomic>
#include <cstdint>
#include <functional>
#include <memory>
#include <mutex>
#include <vector>

namespace s88 {
namespace singer { class Line; struct Pace; }
namespace kind { struct Lfo; struct Ctl; struct Laid; }
struct VoiceBlock;
class Choir;
struct LiveRt;

struct Snapshot {
    // Optional host bindings, built and retired with this exact song. The
    // callback may only write prepared scalar destinations on the audio thread.
    std::function<void()> applyControls;
    Song song;
    Bank bank;
    // Pinned until this exact snapshot retires, even when a later edit
    // removes the pipes while this one waits for the bar.
    std::shared_ptr<OrganConsole::Room> organRooms[numTracks];
    // a song that replaces the one playing (Studio::replaceSong, COMPOSE's MIX IN and its UNDO): playing, it takes over
    // at the next bar, the arrangement's place kept (docs/STELLATE88.md 34); stopped, at once
    bool atBar = false;
    unsigned performance = 0; // a new performance, including a reload of the same title
    std::vector<LanePlace> hands; // the settings that a hand has just been at (Lanes.h: they are its own until the song stops)
    std::vector<TurnKey> turned; // the settings of a sound that a hand has just moved: the engine takes them there from where they are (Turning.h)
    Need coming;         // the sounds that are on their way to it (Pieces.h): their room is left for them
    uint64_t serial = 0; // (the engine's: the parts made for it are taken up with it, Part.h)
};

// Single-producer single-consumer FIFO of trivially copyable items.
template <typename T, size_t N>
class Fifo {
public:
    bool push(const T& v) {
        const size_t w = wr.load(std::memory_order_relaxed), next = (w + 1) % N;
        if (next == rd.load(std::memory_order_acquire)) return false;
        buf[w] = v;
        wr.store(next, std::memory_order_release);
        return true;
    }
    size_t room() const { return (rd.load(std::memory_order_acquire) + N - 1 - wr.load(std::memory_order_relaxed)) % N; } // (the writer's)
    size_t available() const { // reader's snapshot of the published prefix
        return (wr.load(std::memory_order_acquire) + N - rd.load(std::memory_order_relaxed)) % N;
    }
    const T* front() const { // reader only, valid until pop
        const size_t r = rd.load(std::memory_order_relaxed);
        return r == wr.load(std::memory_order_acquire) ? nullptr : &buf[r];
    }
    bool pop(T& v) {
        const size_t r = rd.load(std::memory_order_relaxed);
        if (r == wr.load(std::memory_order_acquire)) return false;
        v = buf[r];
        rd.store((r + 1) % N, std::memory_order_release);
        return true;
    }

private:
    T buf[N] {};
    std::atomic<size_t> wr { 0 }, rd { 0 };
};

// a Command::Loop's b past the acts: its buffers (pcm: Looper::bytes(cap)), its level and FADE (x), the track it
// plays through (c, -1 the master), the loop the footswitch works (a), the footswitch's MIDI CC (c, -1 none), LEARN it,
// MONITOR (c), a loop saved with the song back (pcm: cap frames at the engine's rate; x its steps, u its version, d bit 0
// stopped; its place in Command::buf[0], as a float: sixteenths round its length)
enum { LOOP_BUFFERS = 100, LOOP_LEVEL, LOOP_FADE, LOOP_TRACK, LOOP_SELECT, LOOP_CC, LOOP_LEARN, LOOP_MONITOR, LOOP_LOAD, LOOP_CAPTURE, LOOP_PAGES };

struct Command {
    enum Type : uint8_t {
        Play, Stop, NoteOn, NoteOff, LiveNoteOn, LiveNoteOff, Queue, Say, AllOff, AllOffSoft,
        SetMode, SetRec, SetMetro, SetQuant, SetFill, SetModWheel, SetBend, StartResample, FinishResample, SetCur,
        LaunchScene,  // a: scene, pats: its patterns (-1 unchanged), c: the tracks whose mute it sets, b: their mutes before (held to the bar)
        Ramp,         // a: perform target (paramIndex), b: smoothing (SMOOTH_NAMES, -1 the song's), x: value
        Stutter,      // a: on, b: length (STUTTER_STEPS index), x: mix 0..1
        ClearLive,    // every live note, the ARPs' held notes and latches
        Locate,       // a: the song bar to play from (in the song: there and then; stopped: when PLAY is pressed), b: its step, c: the step to leave at, + 1
        LoopScene,    // a: on (loop the scene playing, from the bar) or off (back to the song, where it is)
        MotionBegin,  // a: perform target, b: play (0 ONCE 1 LOOP 2 PINGPONG), c: points to come
        MotionPoint,  // a: target, b: index, c: t in thousandths of a step, x: the value
        MotionGo,     // a: target: from now
        MotionStop,   // a: target (-1: all)
        Remix,        // (TRANSITION) a: mode, b: length, c: quant (END: to the scene's end), x: mix 0..1, d: target + 1 | hold << 8 | slice << 12 | curve << 16 | amount << 20 | edit << 27, u: seed
        RemixStop,    // a: 1 now, 0 at the next grid point (a held remix)
        SetMonitor,   // a: bit 0 MONO (section 35: the master folded to mono where it leaves, for listening; not the song's)
        AudioRec,     // section 44: a: the AUDIO track, b: punch in (bar), c: punch out (bar; -1 until stopped), d: count-in bars; sink, cap (frames)
        AudioRecStop, // the recording ends here (the transport plays on)
        KeyIn,        // a key of the screen's keyboard (section 59): b the key, c its velocity (0: up), d the release velocity; a the track it plays without a zone
        Table,        // THE TAPE TABLE: a its TapeAct; reel, seq: the tape handed over, and its number (tableSeen)
        Loop,         // THE LOOPER (section 60): a the loop, b a LoopAct, or LOOP_* below: c, x its value; pcm, cap its buffers
        Mpe,          // a, b: the lower and upper zones' member channels; c, d: their bend range and the masters', semitones (Mpe.h)
        SetMix,       // Zero-alloc real-time mixer/scalar edit: a = MixField, b/c/d = indices, x = value
        FourthTouch,  // a finger on the Fourth Hand of a track's slot: c the arbor or -1, d hundredths of a mm out, x radians
        TableHand,    // a hand on a thing of the Table: a track, b its insert and the thing's slot << 8, c tabletop::Touch, d key << 10 | thousandths along, x how hard
        InsertListen, // a: track or group, b: slot or pad, c: place, d: on
    } type = Play;
    int a = 0, b = 0, c = 0, d = 0;
    uint32_t u = 0;
    float x = 0;
    float* buf = nullptr;
    size_t cap = 0;
    TapeReel* reel = nullptr;
    int16_t* pcm = nullptr; // (Loop: its buffers)
    class TakeSink* sink = nullptr; // (AudioRec: or where a take in floating point goes, Take.h)
    int8_t pats[numTracks] = {};
    const LossRecall* recall = nullptr; // LOOP_LOAD, owned until loopLoads advances
    TxProgram preview{}; // Locate only, consumed on arrival at the bar
};

enum MixField : int {
    MIX_MASTER = 0,
    MIX_BPM,
    MIX_SWING,
    MIX_TRK_LEVEL,
    MIX_TRK_PAN,
    MIX_TRK_WIDTH,
    MIX_TRK_MUTE,
    MIX_TRK_SOLO,
    MIX_TRK_PHASE,
    MIX_TRK_SEND,
    MIX_TRK_VEC_ON,
    MIX_TRK_VEC_X,
    MIX_TRK_VEC_Y,
    MIX_TRK_VEC_ORBIT,
    MIX_TRK_EQ,      // c: 0=on, 1=low, 2=lowF, 3=mid, 4=midF, 5=midQ, 6=high, 7=highF, 8=cut, 9=mid2, 10=mid2F, 11=mid2Q, 12=top
    MIX_TRK_INS_MIX, // c: insert idx
    MIX_TRK_INS_ON,  // c: insert idx
    MIX_TRK_INS_P,   // c: insert idx, d: param idx
    MIX_BUS_LEVEL,
    MIX_BUS_PAN,
    MIX_BUS_VCA,
    MIX_BUS_FBLOOP,
    MIX_BUS_MUTE,
    MIX_BUS_SOLO,
    MIX_BUS_SEND,
    MIX_BUS_INS_MIX,
    MIX_BUS_INS_ON,
    MIX_BUS_INS_P,
    MIX_MST_INS_MIX, MIX_MST_INS_ON, MIX_MST_INS_P, // (the master's; b: 0)
    MIX_TRK_DEPTH, MIX_BUS_DEPTH, MIX_TRK_HEIGHT, MIX_BUS_HEIGHT, MIX_STAGE, // (the stage's: c: 0 size, 1 walls, 2 ear, 3 mix, 4 level, 5 aspect)
    MIX_MATERIAL,
    MIX_CONSOLE_DRIVE, MIX_CONSOLE_ON,
    MIX_MASTER_EQ, // c: 0=on, 1=low, 2=lowF, 3=mid, 4=midF, 5=midQ, 6=high, 7=highF, 8=cut, 9=mid2, 10=mid2F, 11=mid2Q, 12=top
    MIX_GAIN,
    MIX_MONO_BASS,
    MIX_MONO_HZ,
    MIX_COMP,
    MIX_GLUE,
    MIX_BUS,       // c: BusSettings::set's
    MIX_TAPE,
    MIX_LIMITER,
    MIX_CEILING,
    MIX_BITS,
    MIX_DITHER,
    MIX_WIDTH,
    MIX_BUS_EQ,    // c: as the master's
};

void applyMixField(Song& S, int field, int b, int c, int d, float x);

// Notes recorded on the audio thread, for the message thread to write into the song.
struct RecordEvent { bool on = true; int t = 0, pat = 0, s = 0, n = 0, v = 100, o = 0, l = 1, rv = 64; int prog = -1; int dim = -1; float x = 0, at = 0; int src = 0; }; // (src: whose finger, 0 the screen's, 1 to 16 a channel's: two on one key at one step are two notes; rv: the note-off's velocity, section 57.7; prog >= 0: a MIDI program change for the track, section 58; dim >= 0: the note's own BEND, PRESSURE or SLIDE, at steps into it: Mpe.h)

// A MIDI message for the engine, at a sample offset in the block.
struct MidiEvent { int offset = 0; uint8_t status = 0, d1 = 0, d2 = 0; };

struct Status {
    int nTracks = 8;
    float meters[numTracks + 1] = {}; // tracks, then the master at [numTracks] (the louder side)
    float masterLR[2] = {};          // the master's left and right, each its own peak (the same decay)
    bool hostTuned = false;          // MTS-ESP: the DAW's tuning is playing (2b.4)
    bool hostClock = false;          // an outside clock leads (the host's, or MIDI clock in: section 60)
    char hostTuning[32] = {};        // ... its scale's name
    // Room animation sees fewer frames than the instrument. Keep the last
    // attacks, including re-strikes and notes released between two reports.
    static constexpr int recent = 16;
    uint32_t attackCount[numTracks] = {};
    uint8_t attackNote[numTracks][recent] = {};
    uint8_t heldNotes[numTracks][2 * numVoices] = {}; // main and layer voices, MIDI note + 1 (zero means released)
    float activity[numTracks][numVoices] = {};
    int pool[numTracks] = {};  // the slots each track's voices take now (section 22)
    int voices = 0;            // the notes sounding (their fades not counted)
    int slots = 0, slotsMax = operatorsFree; // the whole machine's, and the pool
    uint32_t stolen[numTracks] = {}; // each track's notes taken by the budget, counted (a change: the screen flashes it)
    int snd[numTracks] = {};  // the sound each track plays now
    bool playing = false, rec = false, fill = false, metro = false;
    int mode = 0; // 0 PATTERN, 1 SONG
    double posSteps = 0, bpm = 120;
    int autos = 0;             // the song's automation: its lanes, which of them move something, and to where
    uint64_t autosOn = 0;
    float autosAt[LANES_MOST] = {};
    int bar = 0;
    int stepHits[numTracks] = {};
    int playStep[numTracks] = {}, cur[numTracks] = {}, queued[numTracks] = {};
    int playPass[numTracks] = {}; // the pass of the pattern playing (its SUBs' variants: section 19)
    int playBefore[numTracks] = {}; // and its passes in the song's earlier sections (a LIFE SUB's: 19.2)
    char speechK[4] = {}, speechWord[32] = {};
    float speechF1 = 500, speechF2 = 1500;
    float speechArea[44] = {}, speechVelum = 0, speechVoice = 0; // the singer's tract now (14.4: areas in cm2, glottis to lips), the velum, the voicing
    int speechT = -1;
    uint32_t speechN = 0; // syllables started (a new word, or one sung on legato): tests read each one
    uint32_t speechNt[numTracks] = {}; char speechWordT[numTracks][16] = {}; // (and each track's: a choir's parts start together)
    int resample = 0; // 0 idle, 1 armed (waiting for the bar), 2 recording
    // ---- the AUDIO track's recorder (section 44): 0 idle, 1 counting in, 2 recording; its track, punch in (bar), frames so far, input peak
    int audioRec = 0, audioRecTrack = -1, audioRecIn = 0;
    long audioRecFrames = 0;
    float inPeak = 0;
    // ---- THE LOOPER (section 60): each loop; the one the footswitch works, its MIDI CC (-1 none), LEARN waiting
    unsigned loopSong = 0;
    unsigned waitingSong = 0; // performance actually waiting for the next bar in this block
    LoopStatus loops[numLoops];
    TapeStatus table;
    int loopSel = 0, loopCc = 80;
    bool loopLearn = false, loopMonitor = false;
    // ---- MIDI clock in, the engine's (section 60.4: the native machine): leading, locked, its tempo
    bool clockIn = false, clockInLock = false;
    float clockInBpm = 0;
    float reduction = 0;
    int healed = 0;        // blocks whose mix went NaN or infinite, zeroed with the effects reset (Process.cpp)
    bool stutter = false;  // the TRANSITION (the REMIX in the code) is armed or running
    RemixStatus remix;     // ---- DSP-88 TRANSITION
    int scenePending = -1; // a scene launched, waiting for the bar
    int chordProg = -1, chordIndex = -1; // the sequence and entry in use by the DSP, independent of editor selection
    int section = -1, scene = -1; // the section playing (in the song) and its scene, or the scene looping
    // each track's first TABLE operator on its most recent voice: where it reads in the set (0..127 per axis, as pos)
    bool tableOn[numTracks] = {};
    float tablePos[numTracks][3] = {};
    float cubePos[numTracks][4][3] = {}; // (docs/CUBE.md) each operator's place in its cube, 0..127 an axis, as its newest voice reads it
    bool cubeOn[numTracks][4] = {};     //   (set for a TABLE operator a voice is playing)
    // (docs/CUBE.md, the LFO cube) each LFO's place in its set on the newest voice, X and Y 0..127, its SHAPE routes
    // added: a CUBE LFO's, or a closed-form shape's in LFO SHAPES; lfoOn false for a generator (S&H, DRAWN ...)
    struct Performance {
        struct Contact {int8_t hand, finger, course, fret; uint8_t key;};
        Contact contacts[numVoices];
        int count=0;
        float bow=0, air=0, pressure=0, phrase=0;
    } performance[numTracks] = {};
    float lfoPos[numTracks][4][3] = {};
    // (the filter cube) where the newest voice's filter is: CUT and RES with their routes and lanes, ENV, in the patch's
    // units; filtOn false with no voice or no filter
    float filtPos[numTracks][3] = {};
    bool filtOn[numTracks] = {};
    bool lfoOn[numTracks][4] = {};
    float lfoNow[numTracks][4][2] = {}; // each LFO on the newest voice: where it is in its cycle (0..1), its value (-1..1); lfoRun: a voice is playing
    bool lfoRun[numTracks] = {};
    WeatherReport weather[numTracks];
    drone::Report drone[numTracks]; // (the Drone Lab on a track, while it sounds: Drone.h)
    tabletop::Report tabletop;      // (the Table, on the first track that has one: Tabletop.h)
    int tabletopTrack = -1;
    fourth::Report fourth[numTracks]; // (the Fourth Hand on a track: FourthHand.h)
    // (docs/CUBE.md part two) each of a track's paths on its newest voice: x, y, z (0..127), the place it left, the place
    // it heads for, how far along (0..1); pathOn: the sound has that path and a voice has played it
    float pathPos[numTracks][numPaths][6] = {};
    bool pathOn[numTracks][numPaths] = {};
    // where the sounding voices read (the screen's cursor over a waveform or a cube): up to four voices, the most recent
    // first, each SAMPLE or TABLE operator. SAMPLE: pos 0..1 through its zone or slice, the loop in the same, rev.
    // TABLE: pos 0..1 along X, frame the fractional frame of a row (a cube: tablePos)
    struct PlayPos { int8_t op = 0, kind = 0, voice = 0; bool rev = false; int smp = -1; float pos = 0, frame = 0, loopA = -1, loopB = -1; };
    static constexpr int maxPlayPos = 8;
    PlayPos playPos[numTracks][maxPlayPos];
    int nPlayPos[numTracks] = {};
    // ---- the music driver (section 24): the row each table of the newest driven voice plays (-1 none yet, -2 ended), its pad
    bool drvOn[numTracks] = {};
    int drvRow[numTracks][4] = {}, drvPad[numTracks] = {};
    int drvTick[numTracks] = {}, drvWave[numTracks] = {}, drvPw[numTracks] = {};
    int chipTick[numTracks] = {}, chipPad[numTracks] = {}; // ---- CHIP (section 63): the newest chip voice's ticks (-1 none), its pad // its ticks so far; the WAVE table's wave and the PULSE width now (-1: the operators' own)
    bool eqOn[numTracks] = {};      // the strip EQ is working (not flat)
    float eqNow[numTracks][4] = {}; // its LOW, MID, MID FREQ, HIGH as heard now (a lane applied), 0..127
    MixStatus mix;         // ---- MXA-88: the trim and bands per track, the master's meters (Mix.h)
    // ---- the DSP-88 (section 3.1, 22.8): its load (cycles a sample), the inserts it could not load
    int dspLoad = 0, dspBypassed = 0;
    // The positions actually sent to watched, modulated inserts, one row per watched place.
    struct InsertNow { LoopPicture picture; bool loop; int track, slot, count; float mix, p[insertCapacity + 16]; } insertNow[8] = {};
    int insertNowCount = 0;
    // ---- PDC (section 69): each track's latency through its pads and inserts (samples), each bus's (its latest
    // track's and its own inserts'), the delay the PDC adds to the output now (0 when off), and whether it is on
    int pdcTrack[numTracks] = {}, pdcBus[numBuses] = {}, pdcTotal = 0;
    bool pdcOn = true;
    bool lowLatencyOn = false;
    double lowLatencyLimitMs = 0.0;
};

// For tests: the notes the engine starts, in order (pos16 is the transport's, -1 for a live note while stopped)
struct NoteLogEntry { double pos16; int t, n, v, flags; int layer = -1; }; // layer: a MANGLE operator's layer (-1 the track's own)
// ... and the player's stroke for each (Touch.h), with the sample it began on
struct StrokeLogEntry { uint64_t at; int t, n; touch::Stroke hit; };

// the strips of pads 9 to 16 of a track (Engine::padMore): what pads 1 to 8 have in the engine's own arrays
struct PadMore {
    struct Lane { StripEq eq; TrackStrip strip; isd::Converter conv; float dc[4] = {}; };
    Lane at[maxPads - minPads];
    std::vector<float> buf, key; // (maxPads - minPads) * 2 * maxBlock: their voices when split; * maxBlock: when keyed, mono
    int conv = -1;               // the converter model they run (-1: not set yet)
};

/// Render songs and live input. Prepare the engine before starting the audio thread.
/// Send edits through `command` and replace songs with `setSnapshot`. Call
/// `collectGarbage` on the message thread to release retired snapshots.
class Engine {
    friend struct SpaceTest;
public:
    Engine();
    ~Engine();

    /// Allocate buffers on the message thread before rendering.
    /// @param sampleRate Frames per second.
    /// @param maxBlock Largest frame count the host will send to `process`.
    void prepare(double sampleRate, int maxBlock);
    void setSnapshot(std::unique_ptr<Snapshot> s);
    // a TRANSITION of so many sixteenths is about to be asked for. True: the song is to be handed over again first, for its ring
    bool remixLonger(double len16) { if (len16 <= remixAsked) return false; remixAsked = len16; return true; }
    bool leftFits() const { return !left_.empty() && leftNeed_.fits(); } // (some of it could be had now)
    size_t leftAll() const { return leftSum_ > 0 ? leftSum_ + leftBrief_ : 0; } // what all of it takes together
    bool alone(); // the song before has gone, with all it had. (Where every call is on one thread)
    const std::vector<LeftOut>& leftOut() const { return left_; } // what that song asks for and has not got: no memory (Reckon.h)
    void singersReset();
    int singerReadings() const; // how many times a track's phrases have been worked out
    int singersKept() const;    // how many singers' lines there are
    void prepareSingers();   // THE SINGER's card has come, or the rate changed (not on the audio thread while it plays)
    void collectGarbage();
    void turned(const Song& S, const Command& c); // (Parts.cpp)
    bool command(const Command& c) {
        if (c.type == Command::Loop) return deckCommands.push({c, publishedDeck, sentCommands});
        if (!commands.push(c)) return false;
        ++sentCommands;
        return true;
    }
    bool popRecord(RecordEvent& e) { return records.pop(e); }
    // the last block's status (not for the audio thread): a copy; on one thread the status itself, as it is until the next block
    using StatusLook = std::conditional_t<ONE_THREAD, const Status&, Status>;
    StatusLook status() const;
    double sampleRate() const { return sr; }
    std::vector<double> tabletopBroken(int track, int insert, int slot); // and what of it is broken (Unit::broken)
    std::vector<float> tabletopWorn(int track, int insert, int slot); // how worn a thing on the Table is by now (Put::worn, in threes)
    uint32_t tabletopThrow(int track, int insert, int what, tabletop::Pose at, tabletop::Vec v, tabletop::Vec spin, int one); // (Tabletop.h: toss)
    tabletop::Unit::Lain tabletopLies(int track, int insert, uint32_t toss);
    // ---- the message thread, of the song handed over last: a track's row of inserts, where they stand (InsertPlace.h)
    int insertCount(int t) const { return int(rows.track[size_t(t)].size()); }
    const InsertPlace* insertPlace(int t, int k) const { const Row& r = rows.track[size_t(t)]; return k >= 0 && k < int(r.size()) ? r[size_t(k)].get() : nullptr; }
    bool insertResting(int t, int k) const { const InsertPlace* q = insertPlace(t, k); const InsertProc* p = q != nullptr ? q->proc.get() : nullptr; return p != nullptr && p->resting(); }
    bool cpu(CpuReport& out) const { return prof.read(out); } // MEMORY's CPU (Prof.h): the last second's report
    // the output's latency, to report to the host: the PDC's delay now (section 69) and the limiter's lookahead (MXA-88)
    int latencySamples() const { return pdcTotal.load(std::memory_order_relaxed) + master.latency(); }
    int externalSlotLatency(int track, int slotIdx, bool isInstrument) const;
    bool pdcSong(const Song& S) const; // a song with any insert that reports latency (its lines are made)
    // ---- PDC (section 69): on (the paths lined up) or off (each as late as its inserts make it); a listen, not the song's
    std::atomic<bool> pdcOn { true };
    // ---- Low Latency Mode: bypass high-latency inserts/plugins on armed tracks during live tracking
    std::atomic<bool> lowLatencyOn { false };
    std::atomic<double> lowLatencyLimitMs { 0.0 };
    void setLowLatencyMode(bool on, double limitMs) {
        lowLatencyLimitMs.store(std::max(0.0, limitMs), std::memory_order_relaxed);
        lowLatencyOn.store(on, std::memory_order_relaxed);
    }
    int lowLatencyLimitSamples() const {
        if (!lowLatencyOn.load(std::memory_order_relaxed)) return PDC_CAP;
        const double ms = lowLatencyLimitMs.load(std::memory_order_relaxed);
        if (ms <= 0.0) return PDC_CAP;
        return std::clamp(int(std::lround(ms * 0.001 * sr)), 0, PDC_CAP - 1);
    }
    // ---- Parallel DAG track rendering (single-threaded on __EMSCRIPTEN__)
    void setParallelTracks(bool on, int extraWorkers = 0);
    void setAudioWorkgroup(void* osWorkgroup) { graph.setAudioWorkgroup(osWorkgroup); }
    void setAudioWorkgroupSync(WorkgroupSyncFn fn, void* ctx) { graph.setAudioWorkgroupSync(fn, ctx); }
    void notifyAudioWorkgroupChanged() { graph.notifyAudioWorkgroupChanged(); }
    size_t feedUmp(const uint32_t* words, size_t wordCount);
    bool parallelTracks() const { return parallelOn.load(std::memory_order_acquire); }
    int parallelWorkerCount() const { return graph.workerCount(); }
    // ---- Hosted external plugin slots (CLAP/AU/VST3 + Auto-Freeze stem fallback)
    void setExternalInsertSlot(int t, int k, std::shared_ptr<ExternalHostSlot> slot);
    void setExternalInstrumentSlot(int t, std::shared_ptr<ExternalHostSlot> slot);
    // Owning accessors for the control thread only.
    std::shared_ptr<ExternalHostSlot> externalInsertSlot(int t, int k) const;
    std::shared_ptr<ExternalHostSlot> externalInstrumentSlot(int t) const;

    // resample handshake: when finished, the message thread takes the buffer
    bool resampleDone(size_t& len, int& track);
    // ---- the AUDIO track's recorder (section 44): the input (the plugin's side input, the app's, the browser's microphone),
    // set before each process() (nullptr: silence); and when a take is done, its frames (at the engine's rate), track
    // and punch-in bar, for the message thread (the buffer is the one it gave)
    // is it played as it is made? Then no block may take long, and a Table comes to where the song has jumped in a few of them. If not (an export), all of it at once
    void live(bool is) { listened = is; }
    void setInput(const float* L, const float* R, const float* side = nullptr) {
        inL = L; inR = R; inputKey = side;
    }
    bool audioRecDone(size_t& frames, int& track, int& inBar);
    std::vector<uint32_t> audioRecPasses() const { return { ar.pass.begin(), ar.pass.begin() + ar.passes }; } // (once it is done)
    bool audioRecBent() const { return arBent.load(std::memory_order_acquire); } // (it was played to a tempo curve)
    // ---- THE LOOPER (section 60): a free loop's tempo, once (the message thread writes it into the song); loop k's
    // frames as it plays now (stereo floats at the engine's rate) and its length in sixteenths, for KEEP
    bool looperTempo(double& b) { const double v = loopTempoOut.exchange(0); if (v <= 0) return false; b = v; return true; }
    bool lossCopy(int k, unsigned revision, bool first, std::vector<float>& out) const;
    bool loopCopy(int k, std::vector<float>& out, double& steps, bool latest = false) const;
    // the interface's round trip the looper records earlier by (section 61.5): what the shell reports (samples: a
    // browser's base and output latency and its microphone's, the native machine's device buffers; the plugin has none
    // to read) and the hand trim (ms, + earlier, - later)
    std::atomic<int> ioLatency { 0 }, loopTrimMs { 0 };
    int loopLate() const { const double t = loopTrimMs.load(std::memory_order_relaxed) * sr / 1000; return ioLatency.load(std::memory_order_relaxed) + int(t < 0 ? t - 0.5 : t + 0.5); }
    TapeTable& tapeTable() { return table; }
    std::atomic<unsigned> tableSeen { 0 }; // (the last tape command taken)
    std::atomic<unsigned> loopLoads { 0 }; // the saved loops taken (the studio frees each one's frames after)

    // tape: the last 30 s of the master, mono
    size_t tapeLength() const { return tapeLen.load(std::memory_order_acquire); }
    void readTape(double secsBack, double secsLen, std::vector<float>& out) const;
    void tapeEnvelope(float* out, int cols) const;

    // settings (any thread)
    std::atomic<bool> follow { true }, syncToHost { true };
    std::atomic<bool> byChannel { true }; // false: every channel plays the selected track (a page with one keyboard)
    std::atomic<int> poolOverride { 0 }; // tests and tools: a pool of this many slots (0: the song's)
    // the operator slots the voices share, and the notes at once (0: as many as there are voices): SongLimits.h
    int poolSize() const {
        const int o = poolOverride.load(std::memory_order_relaxed);
        return o > 0 ? o : cur == nullptr ? operatorsFree : operatorPool(cur->song);
    }
    int voiceLimit() const { return cur == nullptr ? 0 : cur->song.limits.voices; }
    // a drum struck this hard by a hand (a key, a pad, a MIDI note) is an accented note, as a pattern's `a` is: 1..127, 0 none.
    // The Mac drum machines set it (plugins/PluginShell.cpp); a pattern's notes are accented by the pattern alone
    std::atomic<int> hardAccent { 0 };
    // everything silent from the next block on, before that block's commands: asked for from any thread (command() is one thread's)
    void hush() { hushWanted.store(true, std::memory_order_release); }
    std::atomic<int> selected { 0 };
    // the last key down (section 59, KEY ZONES' LEARN): its count << 12 | its source (0 the screen, 1..16 a MIDI channel) << 7 | the key
    std::atomic<int> keySeen { 0 };
    std::atomic<uint32_t> mpeNow { 48u << 8 | 2u << 16 }; // the zones: lower | upper << 4 | bend range << 8 | the masters' << 16

    // audio thread
    void setParam(int i, float v); // host parameter, applied over the song (and ends a ramp on it)
    // perform ramps and the stutter report the values they set: the message thread takes them for the song and the host
    bool takeParam(int i, float& v);
    // Optional host output for mechanical strikes, in frames from process start.
    void* strikeTarget = nullptr;
    void (*strikeOut)(void*, int, int, float) = nullptr;
    void setHostClock(bool playing, double bpm, double pos16); // call before process() each block
    // ---- STEMS (docs/machine/export.md): while buf is set, each block of up to `stride` frames also leaves, as pairs of
    // planar channels: every track after its fader, every bus after its own, and last the mix before
    // the master's fader and section. nullptr: none (as always while playing live)
    static constexpr int stemCount = numTracks + numBuses + 1;
    /// Capture track and bus outputs after their faders, plus the stereo mix
    /// before the master fader and processing. Set this up off the audio thread.
    /// @param buf Caller-owned array of `stemCount * 2 * stride` floats. Keep
    /// it alive until capture stops. Pass `nullptr` to stop.
    /// @param stride Frames reserved per channel. Use at least the maximum
    /// render block size. The two channels in each pair occupy separate planes.
    /// @param raw Capture track and bus signals before their inserts and EQ.
    void setStems(float* buf, int stride, bool raw = false);
    void clearHostClock() { host.valid = false; }
    // ---- MIDI out (section 60, MidiOut.cpp): what the tracks play, as they play it (after the mangles, the chords and
    // the follow: track.midiPort, midiOutCh, midiLocal), and the clock. The block process() last made, its offsets in
    // that block's frames, in order. Ports 1..4 (A..D): the browser sends each to a device, the plugin all to the host
    struct MidiOut { int offset = 0; uint8_t port = 0, n = 0; uint8_t b[3] = {}; };
    // A plug-in can stream straight into a time-ordered host buffer, including
    // bursts larger than the page's fixed-size packet. Borrowed during process().
    struct MidiSink { virtual void event(const MidiOut&) = 0; };
    void setMidiSink(MidiSink* sink) { midiSink = sink; }
    static constexpr int maxMidiOut = 1024;
    int midiOut(const MidiOut*& ev) const { ev = mout; return nMout; }
    std::atomic<int> clockOutMask { 0 }; // bit p-1: port p gets the MIDI clock (24 a beat), start, stop, continue, song position
    std::atomic<int> outOffsetMs[4] {};   // each port's offset, ms (later: positive; the plugin delays by it, the browser times by it)
    // (60.3) each port's delay in samples at sr for offsets ms: a negative offset delays everything else instead (the
    // ports, and the audio by the lead returned, which the plugin reports to its host as latency)
    static int midiPortDelays(const int ms[4], double sr, int out[4]) {
        int lo = 0;
        for (int p = 0; p < 4; ++p) lo = ms[p] < lo ? ms[p] : lo;
        for (int p = 0; p < 4; ++p) { const double d = double(ms[p] - lo) * sr / 1000; out[p] = int(d + 0.5); }
        const double l = double(-lo) * sr / 1000;
        return int(l + 0.5);
    }
    // (60.4) MIDI clock in read by the engine: the clock's messages among process()'s MIDI lead the tempo and the place,
    // as a host's clock does. The native machine turns it on (midiOut {clockIn}); a browser reads it in its worklet
    std::atomic<bool> clockInOn { false };
    // ---- MTS-ESP (2b.4): the DAW's tuning, each key's frequency (nullptr: none), and its scale's name; the audio
    // thread, before process(), each block. It plays where neither the song nor the track has a tuning of its own
    // (the local tuning wins, as MTS-ESP asks), and never on a DRUMS track.
    void setHostTuning(const double* hz, const char* name = nullptr);
    int reg(int t, int note) const; // the half step nearest to what a key sounds at: which recording, string or fret it is. The key itself where an octave is twelve
    bool microtonal(int t) const;
    const float* keyTable(int t) const; // the 128 pitches of track t's keys when it is not in equal temperament at A 440, or null
    double keyPitch(int t, double n) const; // a key's pitch on track t, as a fractional note: its tuning, the DAW's, or n
    /// Write one block to the main stereo pair without locking or allocating.
    /// @param mainL Left output with room for `n` samples.
    /// @param mainR Right output with room for `n` samples.
    /// @param trackOuts Optional left and right buffers per track, in track order.
    /// @param n Frames in this block, at most `maxBlock`.
    /// @param midi Events for this block, with frame offsets relative to its start.
    /// @param numMidi Number of events in `midi`.
    void process(float* mainL, float* mainR, float* const* trackOuts, int n, const MidiEvent* midi = nullptr, int numMidi = 0);

    // direct calls for the audio thread or a headless test (not thread safe against process())
    enum NoteFlags { NOTE_SLIDE = 1, NOTE_ACCENT = 2, NOTE_PHRASE = 4, NOTE_JOIN = 3 /* (bits 3 and 4: ScorePlayer.h Join) */, NOTE_PLUCKED = HAND_PLUCKED << NOTE_JOIN, NOTE_MUTED = HAND_MUTED << NOTE_JOIN /* (pizz.; a mute on its bridge) */, NOTE_POSTED = 128 /* (a live event's alone) */ }; // a pattern note's g and a; PHRASE: a sung note after a rest (BREATH SYNC)
    // snd: the track's sound (-1: the one it is on); u: the syllable it sings (in track ut's words; -1 the vowel before
    // carried on; -2 the pattern's next, a live note); lead: its consonants' ms before the beat (spec 21.x)
    // Whose a note is. The sequencer (and a live echo or arpeggio) gives each note a number as its key down and its key up are
    // queued, the voice it starts carries it, and a key up lets go only the voice with its own number. A hand on a key (the
    // screen's, MIDI's, an MPE channel's) has one made of its channel and its note, so two channels on one key are two notes;
    // a direct stroke is HAND, a machine on another track is POST. A free clip's are its engine's own (FreeForm.h)
    static constexpr uint32_t HAND = 0, ANYONE = 0xFFFFFFFFu, KEY = 0x80000000u, POST = KEY | 0x1000u; // posted, outside the 17 keyboard routes
    static constexpr uint32_t keyStroke(int src, int note) { return KEY | uint32_t(src & 31) << 7 | uint32_t(note & 127); }
    static constexpr bool byHand(uint32_t own) { return own == HAND || (own >= KEY && own < FreeFormEngine::STROKE); }
    static constexpr int channelOf(uint32_t own) { return own >= KEY && byHand(own) ? int(own >> 7) & 31 : 0; }
    // from: where it was written, if it was; upVel: how its key comes up; src: the channel whose expression it follows
    struct Stroke { uint32_t own = 0; double from = 0; uint8_t upVel = 64; bool written = false; uint8_t src = 0; bool hers = true; }; // (hers: THE SINGER, where she sings, has been told of it)
    int noteOn(int t, int note, int vel, int flags = 0, int snd = -1, int u = -2, int ut = -1, int lead = -1);
    void noteOff(int t, int note, int rvel = 64, uint32_t own = HAND); // rvel: the release velocity (section 57.3)
    float laneOut(int t, int dst) const; // tests: a lane's value on track t now (LaneDst; < 0 none), its shape applied
    double transport16() const { return pos16; } // tests: the transport, in sixteenths
    double pitchNow(int t, int note) const;      // tests: where the voice that plays a key is now, in semitones; -1 there is none
    void setLane(int t, int dst, float v); // a lane's value on track t as the sequencer would set it (LaneDst; < 0 none): SMART MIX's meter
    // a note on a MANGLE operator's layer j of track t (docs/STELLATE88.md 1): its own voices (always polyphonic), its patch
    int noteOnLayer(int t, int j, int note, int vel, int flags = 0, int snd = -1, int u = -2, int ut = -1, int lead = -1);
    void noteOffLayer(int t, int j, int note, int rvel = 64, uint32_t own = HAND);
    int handFlags(int t, int vel) const; // NOTE_ACCENT when a drum is struck as hard as hardAccent
    int liveNoteOn(int t, int note, int vel, int src = 0); // (src: the keyboard, 0 the screen's, 1 to 16 a MIDI channel)
    void liveNoteOff(int t, int note, int rvel = 64, int src = 0);
    void recordOff(int t, int note, int rvel = 64, int src = 0);
    uint32_t glides(int t) const; // notes on track t that have started (or moved) with a glide since the engine started
    void play();
    void stop();
    void say(int t);
    void allOff();
    void allOffSoft(bool keepHands = false);
    void queuePattern(int t, int p);
    void launchScene(int i, const int8_t* pats, int setMask, int mutesBefore); // pats: -1 unchanged, -2 silent
    void launchScene(int i); // song version 3: scene i's patterns (its rests silent), from the next bar
    // stopped: where PLAY starts; playing: the song from there at the next bar, or at the step `leave` (-1: the bar)
    void locate(int bar, int step = 0, int leave = -1);
    void loopScene(bool on);
    void ramp(int target, float value, int smooth);
    void stutter(bool on, int len, float mix); // the old STUTTER: a held REMIX STUTTER, len a STUTTER_STEPS index
    void remixStart(const RemixOpts& o) { remixer.trigger(o); }
    void remixStop(bool now) { if (now) remixer.stop(); else remixer.release(); }
    void clearLive();
    std::vector<NoteLogEntry>* noteLog = nullptr; // tests: reserve() it first; the engine stops at capacity
    std::vector<StrokeLogEntry>* strokeLog = nullptr; // (the same)
    // tests that read only the notes: the sequencer runs and every note is triggered (and logged), but no voice is
    // rendered and nothing mixed; the output is silence. Voices never end, so the pool steals as it fills: a test of
    // the pool, or of the sound, leaves it off
    bool notesOnly = false;
    void setSimd(bool on) { simdOn = on; } // the SIMD voice engine on (default) or the scalar reference
    void setMode(int m) { mode = m; }
    void setRec(bool r) { rec = r; }
    void setFill(bool f) { fill = f; }
    const Snapshot* current() const { return cur; }
    // In a worklet commands run between blocks. The newest snapshot may
    // still be waiting for its first block or the next bar.
    Song* betweenBlocks() {
        if (!ONE_THREAD) return nullptr;
        auto* s=pending.load();
        if (!s) s=waiting?waiting:cur;
        return s?&s->song:nullptr;
    }
    TapBank& taps() { return tapBank; }
    const TapBank& taps() const { return tapBank; }
    RackLook& lamps() { return rackLook; } // (what a rack's lamps ask: RackLook.h)
    // tests (section 69): slot k of track t (t < 0: bus -1 - t) made a pure delay of `samples` (INS_TEST_DELAY) in
    // the song playing, its lines made as setSnapshot makes them (not thread safe against process()); the PDC's delay now
    void testLatency(int t, int k, int samples);
    // tests: one NaN written into track t's buffer in the next block, as a voice gone wrong would (or, late, as its
    // inserts or EQ would): the audit's
    void testPoison(int t, bool late = false) { poison = late ? -2 - t : t; }
    // tests: the queue of live notes filled with key ups an hour off, but for so many places
    void testFill(int spare);
    int pdcDelay() const { return pdcTotal.load(std::memory_order_relaxed); }

    struct Voice;
    struct TrackRt;

    ExprValues newestNote(int t) const; // what the last note started on a track is doing (Expr.h); the audio thread's
private:
    Prof prof; // MEMORY's CPU (Prof.h)
    // Hands.cpp: PLAYS INTO. noteOn and noteOff take a track's note to the instrument it plays; press and lift are the
    // instrument's own (Engine.cpp)
    int8_t playsOn[numTracks];         // the track whose instrument each track plays: itself, or another
    uint32_t hands[numTracks] = {};  // the tracks that play each instrument, itself among them (0: only itself)
    bool shared(int t) const { return hands[playsOn[t]] != 0; }
    void link(const Song& S);
    bool handMuted(int t) const;     // this track's notes are not to sound (its MUTE, another's SOLO)
    void quietHands();
    void letGo(int t);               // every key it holds on the instrument comes up
    bool playersOn(int t) const;
    int timesDown(int t, int note) const;
    bool sharesKeys(int t, int lay) const;
    int handOn(int s, int lay, int note, int vel, int flags, int snd, int u, int ut, int lead);
    void handOff(int s, int lay, int note, int rvel, uint32_t own = ANYONE);
    Stroke striking;                // the stroke that is starting now (a hand's, but while a numbered one starts)
    uint32_t strokes = 0;           // (the last number given)
    uint32_t nextStroke() { if (++strokes >= KEY) strokes = 1; return strokes; }
    void struckNow(Voice& v);
    static void owned(Voice& v, const Stroke& s); // the voice is that stroke's now
    void ownPedals(int t);
    void sharePedals(int t);
    int press(int t, int note, int vel, int flags, int snd, int u, int ut, int lead);
    struct Due;
    // (own: only that stroke's voice, or any on the key; left: and those whose own key is up already; posted: only a key that a thing on another track pressed)
    // by: only what that track put there, on an instrument several play
    void lift(int t, int note, int rvel, uint32_t own = ANYONE, bool left = false, bool posted = false, int by = -1);
    bool struckOver(const Due& off); // an end whose stroke is over already
    void retire(int t, int lay, int note); // a key struck again by the sequence: the stroke before it is let go
    void postOn(int t, int note, int vel);   // a key pressed by a thing that stands on another track (Near::strike), and let go
    void postOff(int t, int note);
    const Voice* heldByHand(int t, int note) const; // (the voice a hand holds there, the post's aside)
    bool othersKey(int s, int lay, int note, uint32_t own) const; // (another hand of this track has the same key down)
    int pressLayer(int t, int j, int note, int vel, int flags, int snd, int u, int ut, int lead);
    void liftLayer(int t, int j, int note, int rvel, uint32_t own = ANYONE, bool left = false);
    // Engine.cpp (the voices)
    void renderTrackVoices(int t, int i0, int i1, bool tail = true);
    static int woodOps(const Patch& P); // 0: no bowed string sounds; 1: the patch is one; 2: there are others beside it
    bool renderWood(int t, int i0, int i1);
    void trackTail(int t, int i0, int i1, bool any); // (the voices' DC blocker and the track's converter, after its voices)
    // ---- CHIP (63.1): the CONSOLE bus. The voices of its tracks put what goes into the console's two DACs here (each
    // track's, numTracks * maxBlock), not through their own mix; consoleBus() runs the one mixer on their sum and gives
    // each track its share, before the track's DC blocker and converter
    std::vector<float> busP, busT;
    float busDc[numTracks][2] = {};
    bool busAny[numTracks] = {};
    bool trackAny[numTracks] = {};
    void consoleBus(int i0, int i1);
    void paraShared(int t, int i0, int i1); // PARAPHONIC (section 65): the shared filter and VCA
    // ---- the MXA-88 desk (section 35): which pads of each DRUMS track play into their own strips (split), and which
    // tracks and pads a COMPRESSOR or NOISE GATE listens to (keys), worked out each block
    void deskMasks();
    // the key tap a slot listens to (section 35; ENGINE-REVIEW change 8): track tr's voices whole (pad -1), or one of its
    // pads'. A COMPRESSOR or NOISE GATE may take a pad; a VOCODER's modulator (and a USER program's second input) is always the whole track. false: no key.
    // deskMasks fills the taps by this and the desk reads them by it, so what is filled is what is read
    bool keyTap(const InsertSlot& s, int& tr, int& pad) const;
    const float* keyTapBuf(int tr, int pad) const { return pad < 0 ? &keyBuf[size_t(tr * maxBlock)] : padKey(tr, pad); }
    float renderPadVoice(Voice& v, int t, int i0, int i1);
    // a pad's strip machinery and buffers: pads 1 to 8 from the engine's own, 9 to 16 from the track's PadMore. A pad
    // from 8 up is only ever asked for where padsMade says it is there (padSplit and padKeyMask hold no other)
    int padsMade(int t) const { return padMore[t].get() != nullptr ? maxPads : minPads; }
    PadMore::Lane& padLane(int t, int p) { return padMore[t].get()->at[p - minPads]; }
    StripEq& padEq(int t, int p) { return p < minPads ? padEqs[t][p] : padLane(t, p).eq; }
    TrackStrip& padStrip(int t, int p) { return p < minPads ? padStrips[t][p] : padLane(t, p).strip; }
    isd::Converter& padConv(int t, int p) { return p < minPads ? padConvs[t][p] : padLane(t, p).conv; }
    float* padDcOf(int t, int p) { return p < minPads ? padDc[t][p] : padLane(t, p).dc; }
    float* padOut(int t, int p) { return p < minPads ? &padBuf[size_t((t * minPads + p) * 2 * maxBlock)] : &padMore[t].get()->buf[size_t((p - minPads) * 2 * maxBlock)]; }
    float* padKey(int t, int p) { return p < minPads ? &keyPadBuf[size_t((t * minPads + p) * maxBlock)] : &padMore[t].get()->key[size_t((p - minPads) * maxBlock)]; }
    const float* padKey(int t, int p) const { return const_cast<Engine*>(this)->padKey(t, p); }
    void readyPads(PadMore& m, int t); // (off the audio thread: its lanes and buffers at the engine's rate and block)
    Voice& voiceAt(int t, int vi); // vi 0..7 the track's voices, numVoices.. its layers' (docs/STELLATE88.md 1)
    void scheduleNote(int t, int lay, const NoteList& bar, int i, long k0, int snd, bool singing, int from, double* lastFollow);
    void voicePulse(int t, float decay);
    void voiceShow(int t);
    void show();
    void releaseTrack(int t, bool hard);
    // Sequencer.cpp
    void sequenceTo(double p1, double limitNominal);
    void buildTrackBar(int t, long k0);
    void scheduleStep(int t, long k);
    int soundAt(int t, long k) const; // the sound track t's step k plays (section 22; -1: the one it is on)
    void sceneArrives();
    void applyLanes(int t, int pat, int local, int pass, double at = 0, double len = 1);
    void lanePedals(int t);
    void shapeLanes(int t, double pos16); // a track's shaped lanes (not STEP) where its step is now
    void applyLaneDecay(int t);
    // Live.cpp
    // (lay: a MANGLE operator's layer, -1 the track's own: its chain is the track's live mangles, then the layer's)
    void liveIn(int t, int note, int vel, uint64_t at, int src = 0);
    void liveUp(int t, int note, uint64_t at, int rvel = 64, int src = 0);
    void liveInTo(int t, int lay, int note, int vel, uint64_t at, int src);
    void liveUpTo(int t, int lay, int note, uint64_t at, int rvel, int src);
    void emitLive(int t, int lay, NoteList& list, int fromStage, uint64_t at, int key, int src);
    void arpTicks(int n);
    void arpTicksOf(int t, int lay, double c0, double c1);
    void fourthAhead(const Due* due, int nd, int nFf, double p0, int n); // the Fourth Hands' works go on, and what they play on other tracks is pressed (FourthHand.h)
    static uint16_t fourthChord(const void* engine, double pos16, int& root);
    float rod[numTracks] = {};           // where their rod is, -1 to 1: a source of the track it is on, as an LFO is
    struct Posted { const void* whose = nullptr; uint32_t round = 0; int16_t to = 0; uint8_t note = 0; } posted[256]; // the keys they hold on other tracks
    struct PostAsk { const void* whose; int in, turn; int16_t to; uint8_t note, vel; } postAsk[512];
    uint32_t fourthRound = 0;
    void pushLive(uint64_t at, uint8_t type, int t, int note, int vel, int flags, int lay = -1, uint32_t own = HAND, int src = 0);
    void liveCtx(int t, MangleCtx& c) const;
    const std::vector<MangleDef>& liveMangles(int t) const;
    const OpLayer* liveLayer(int t, int lay) const; // the layer live notes play (the track's current sound's)
    int liveCount(int t, int lay) const;
    const MangleDef& liveStage(int t, int lay, int i, MangleCtx& c) const; // (sets c.mode, c.layer for the stage)
    LiveRt& liveRt(int t, int lay);
    void clearLayersLive(int t);
    // Perform.cpp
    void runRamps(int n);
    void hush(int n);
    double hushFor = 1e12;   // samples since something last came to a strip
    void lanesBegin();       // from silence: a fade in begins where its line does, and not on its way there from the fader
    LaneRun lanes;           // the song's automation (Lanes.h)
    double laneBar(double p16) const; // where the song is, in its bars, for its lanes: -1 nowhere
    long songBar(double p16) const; // (the same as a whole bar, and where nothing plays the clock's own)
    void smoothBlock(int n);
    void runMotions(int n);
public:
    bool hushed() const { return hushFor > 10 * sr; } // nothing has come to a fader for so long: an echo under one that is down is still an echo
    bool moving() const { // a setting on its way by itself: a ramp, a motion
        for (int i = 0; i < numPerformTargets; ++i) if (ramps[i].on || motions[i].on) return true;
        return lanes.moving();
    }
private:
    int blockLen = 1;
    Turning turning;         // the settings a hand is turning (Turning.h)
    float masterPrev = -1;
    // Process.cpp
    void mix(float* mainL, float* mainR, float* const* trackOuts, int n);
    double clock16() const { return playing ? pos16 : free16; }
    // the song in quarter notes at a sample of the block being made (free running while it is stopped)
    double beatAt(uint64_t sample) const {
        const double k = double(int64_t(sample - sampleClock));
        return (!playing ? free16 + k / s16() : warpOn ? warp.pos(warpX + k) : spanP0 + k / s16()) / 4;
    }
    void swapIn();
    bool adopt(Snapshot* p, bool rebase); // the snapshot in (false: no room to retire the old; try again next block)
    void rebaseAt(double edge, long bar); // the arrangement from `bar` (of the song now in) at the transport's `edge`
    Snapshot* waiting = nullptr;          // a replaceSong song waiting for the bar (the audio thread's)
    void runCommand(const Command& c);
    int screenNote(int t, int n) const; // a screen's live note: on a drum track, the pad a keyboard's note plays (36 + pad)
    void handleMidi(const MidiEvent& e);
    void releaseWaiting(int t);
    void resetControllers(int t);
    void stopControllers(int t);
    void openPerformance();
    // ---- per-note expression (Mpe.h)
    bool mpeMessage(int ch, int type, int d1, int d2);
    void mpeSetup(int lower, int upper, float bend, float masterBend);
    void mpeSay();
    void keyExpr(int src, int t, int note, int dim, float v);
    void recordExpr(int src, int t, int note, int dim, float v, bool first);
    void exprStart(Voice& v, bool legato);
    void exprStep(Voice& v, int n);
    void exprSources(const Voice& v, float* src) const;
    ExprValues noteValues(const Voice& v) const; // (Expr.h) the same as a player reads them
    MpeState mpe;
    // ---- MIDI out (MidiOut.cpp)
    MidiSink* midiSink = nullptr;
    MidiOut mout[maxMidiOut];
    int nMout = 0, outBase = 0, procDepth = 0, outLate = 0;  // (outBase: where a piece of a long block starts in the whole; outLate: the PDC's delay, the events out that much later, section 69)
    uint8_t outHeld[numTracks][128] = {};        // a note sent and not let go: its port (0: none), and its channel
    uint8_t outHeldCh[numTracks][128] = {};
    // whose it is: the hands on it (a bit each, by channel), and the numbered strokes, the newest last. It is let go when nobody
    // has it. Kept here and not read off the voices: with LOCAL OFF there are none, one may be stolen, and one may ring on
    // under the pedal with its key up. (More at once than there is room for: the oldest is forgotten)
    uint32_t outHand[numTracks][128] = {};
    static constexpr int maxOutStrokes = 6;
    struct OutStroke { uint32_t own = HAND; int8_t by = -1; double from = -1; }; // (by, from: a written one's track and place)
    OutStroke outStroke[numTracks][128][maxOutStrokes];
    uint8_t outStrokes[numTracks][128] = {};
    int16_t outCcSent[numTracks][11] = {};       // each control's value sent + 1 (0: none yet): the lanes, [8] the mod wheel, [9] the bend >> 1, [10] the pressure
    // a zone's THRU (section 59/60.5): each key as played, out on the zone's port and its track's channel; what each key
    // down sent, so its key up and its pressure go where it went
    struct ThruKey { uint8_t n = 0; uint8_t port[maxZones], ch[maxZones], note[maxZones]; };
    ThruKey thruKeys[17][128];
    void thruDown(int src, int key, int vel);
    void thruUp(int src, int key, int rvel);
    void thruMsg(int ch, uint8_t status, uint8_t d1, uint8_t d2); // a channel's message to the THRU zones that listen on it
    void outPolyPressure(int t, int note, int v);  // a key's pressure, after its note went out
    ClockIn clkIn;
    bool clkInWas = false;
    uint64_t clkInFrames = 0;
    void clockInBlock(const MidiEvent* midi, int numMidi, int n);
    uint8_t outPortWas[numTracks] = {};
    bool clkWas = false; double clkExpect = 0;
    void outEmit(int port, int off, uint8_t a, uint8_t b, uint8_t c, int n);
    bool outNoteOn(int t, int note, int vel);    // false: LOCAL OFF, the track's own voice stays silent
    void outNoteOff(int t, int note, int rvel, uint32_t own = ANYONE);
    void outLetGo(int t, bool keepHands = false); // every key a track has down on other gear, where it went down
    OutStroke* outFind(int t, int key, uint32_t own); // that stroke, if it still has the key down there
    void outForget(int t, int key, OutStroke* s);
    void outNotesOff(bool keepHands = false);
    void outControls(int t);                     // the bend, the mod wheel and the lanes, where they moved
    void outClock(double p0, double p1, double sps, int n);
    void outFinish();                            // the whole block's events in order
    // ---- KEY ZONES (section 59, Live.cpp): where a key goes. src 0 the screen's keys (as channel 1), 1..16 a MIDI
    // channel. A key down is sent to the zones that take it, else where it went before zones (the tracks on its channel,
    // the selected track; the screen's: track fallback); its key up goes where its key down went, whatever changed since
    struct KeyRoute { uint8_t n = 0; int8_t t[maxZones + numTracks]; uint8_t note[maxZones + numTracks]; };
    KeyRoute keyRoutes[17][128];
    int channelTracks(int ch, int* out) const;      // the tracks a channel's messages reach without zones
    void zoneRoute(int src, int key, int vel, KeyRoute& r) const;
    void plainRoute(int src, int key, int fallback, KeyRoute& r) const;
    void keyDown(int src, int key, int vel, int fallback = -1);
    void keyUp(int src, int key, int rvel, int fallback = -1);
    // glideFrom: the pitch to glide from (a fractional note, tuned: Track::tuned), or < 0 for none
    void start(int t, int vi, int note, int vel, const Patch& P, bool drum, bool sayAll = false, int flags = 0, double glideFrom = -1, float neck = -1);
    const Patch& primeVoice(Voice& v, const Patch& base, int t); // (Dests.h: a voice's moved copy as its note starts)
    void hears(kind::Ctl& c, const Voice& v) const; // KindVoice.cpp
    bool breathGoesOn(const Voice& v, const Patch& P, int flags) const; // (Synth.cpp)
    bool keeps(const Voice& v, const Patch& P, int snd, int flags) const; // Patch::keep: a voice still sounding, to be played again as it stands
    // the hand's way to the note v has just been given (SlideHand.h), from the pitch `from`; plucked: a new note, not a slur
    void moveHand(Voice& v, const Patch& P, double from, bool plucked);
    void strikeAgain(Voice& v, int note, int vel, const Patch& P, int flags, bool glide);
    static int keyAt(const Voice& v, const Patch& P); // (its place in the stack)
    static double overKey(const Voice& v); // (unit::Block::over)
    static int keyOf(const Voice& v, const Patch& P); // of the keys held on a one-voice track, the one that sounds (Patch::priority)
    void retarget(Voice& v, int note, int vel, const Patch& P, int flags, bool glide); // a legato note or a slide on a sounding voice
    void release(Voice& v, bool fast);
    void makeRoom(int t, int need, int keep);
    int slotsInUse(int t, int keep) const; // the pool's slots the sounding voices take (but voice keep of track t)
    float audibility(const Voice& v) const;
    void handsOff(Voice& v); // (a stroke's blows still to come: not from a voice on its way out)
    kind::Laid* drumsOf(const Voice& v, int op, uint64_t now); // the pair of drums an operator's strokes are laid on (KindVoice.cpp)
    Voice* steal(Voice& v); // a sounding voice about to be reused fades out from a copy (a ghost) over 4 ms
    const Patch& patchOf(const Voice& v) const;      // the voice's patch (its own moved copy when a route or lane moves a general destination)
    const Patch& basePatchOf(const Voice& v) const;  // the song's
    float renderVoice(Voice& v, int i0, int i1, float* place = nullptr);
    bool voiceControl(Voice& v, int i, VoiceBlock& b);       // Synth.cpp: a control block (false: the voice ended)
    void hardRestart(int t, int lay = -1); // (lay: a MANGLE operator's layer's voices, docs 30)                                // a driver's hard restart: the track's held notes let go fast (section 24)
    float renderScalar(Voice& v, const VoiceBlock& b, int i, float* place = nullptr);
    struct Neural9 {
        Engine& engine;
        float renderGroup(Voice* const* vs, int nv, int i0, int i1);
    };
    void voiceFlush(Voice& v);
    ExprValues expression(const Voice& v) const; // (Expr.h)
    float leaning(int track, double pos) const; // (ScorePlayer.h: pos, a place in the song)
    double scorePlace(double pos16) const; // where in the song the transport's sixteenth is, on the pass it is in
    float scoring() const; // how much of the score player there is now: 0 none, 1 natural
    struct Throw throwFor(int track, int flags = 0) const; // (Touch.h)
    const struct Chest& windOf(int track, uint64_t now); // (the one bellows of a track's free reeds)
    static float fingersOf(const Patch& P); // seconds over which a chord's fingers land, at PLAYER 50; 0 none
    int struckAs(int t, int note, int vel, const Patch& P, int pg, int flags) const; // the velocity as the player strikes it, for MIDI out
    void tell(kind::Ctl& c, const Op& o, const Voice& v) const;
    void kindStart(struct OpState& s, const Op& o, const Voice& v, int note, float vel, uint32_t seed, uint64_t now); // KindVoice.cpp (section 57): a kind's note and control block
    void kindBlock(struct OpState& s, const Op& o, const Voice& v, double hz, int n, float pos, float posY, float posZ, int nu, float det, uint64_t now, double key, bool fed);
    kind::Lfo* kindLfo(const struct OpState& s, const Op& o, const Voice& v); // (70.1: the instrument's one LFO, FM6 and FM4)
#ifdef S88_PORTABLE_SILVERFISH
    // One track with no split pads. Avoid dynamic TLS on the host's render thread.
    float* currentVoiceOut() const { return nullptr; }
    std::vector<std::unique_ptr<VoiceBlock>>& currentVblocks() { return vblocks; }
#else
    float* currentVoiceOut() const { return tlsVoiceOut; }
    std::vector<std::unique_ptr<VoiceBlock>>& currentVblocks() { return tlsVblocks ? *tlsVblocks : vblocks; }
#endif
    VoiceBlock& blockScratch() { return *currentVblocks().back(); }
    bool laneable(const Voice& v) const; // VoiceSimd.cpp: this voice can run in a lane now
    bool simdOn = true; // the SIMD voice engine (off: the scalar reference, for tests)
    void sequence(double p1);
    void relocate(double pos16);
    double stepPos(int t, long k) const;
    SongGrid gridOf(const Track* tr) const; // where the song is, for an effect that goes by its steps
    double swung(double at) const; // a place in sixteenths, with the song's swing
    bool even(const Track& tr) const; // nothing sways it
    double swayed(const Track& tr, double at) const;
    double place(const Track& tr, double at) const;
    double writtenAt(int t, double pos) const;
    int writtenKey(int t, long k, int off, int n) const; // (Live.cpp: what a track writes for a key to be heard on its step k)
    bool patternFor(int t, long k, int& pat, int& local) const;
    void schedule(double pos, uint8_t type, int t, int note, int vel, int flags = 0);
    void renderSpan(int i0, int i1);
    // ---- Free-Form linear tracks (Audio & MIDI) running simultaneously alongside session tracks
    FreeFormEngine freeForm;
    std::array<FreeMidiEvent, 256> ffMidiBuf {};
    double ffSec0 = 0, ffSec1 = 0, ffBeat0 = 0, ffBeat1 = 0;
    // ---- the AUDIO track (section 44): its clips over a span; the song's place (sixteenths from its first bar) at a
    // transport position (in a scene's loop: under the first section that plays it), and where that place next jumps
    void renderClips(int t, int i0, int i1);
public:
    void clipsAhead(double secs, int bar, const struct ClipPlan& next, std::vector<struct TakeSpan>& out) const; // (StudioStreams.cpp)
private:
    double songSteps(int t, double p16, double& wrap) const;
    const float* inL = nullptr; const float* inR = nullptr;
    const float* inputKey = nullptr; // optional mono key from an effect host
    bool listened = false;           // (live)
    struct AudioRecSt { int state = 0, track = -1, inBar = 0, outBar = -1; class TakeSink* sink = nullptr; size_t cap = 0, len = 0; double countLeft = 0, countPos = 0; bool bent = false; double was = -1; int passes = 0; std::array<uint32_t, 256> pass {}; } ar; // (pass: the frame at which each time round a loop began, after the first)
    std::atomic<bool> arDone { false };
    std::atomic<size_t> arLen { 0 };
    std::atomic<int> arTrack { -1 }, arIn { 0 };
    std::atomic<bool> arBent { false }; // (the take was made under a tempo curve)
    float inPk = 0;
    // ---- THE LOOPER (section 60): its loops; the master's share of them (loops through no track); a free loop's tempo
    // held until the song has it (bpmHold), and told to the message thread
    Looper looper;
    TapeTable table;
    std::vector<float> tableIn, tableOut;
    TapeWind tapeWind;               // (what the Table does to the tape that stands on it)
    tabletop::Reel reel;             // the tape of this block, for the Table. tableOn: that Table, or null
    std::vector<float> reelIn;
    const tabletop::Spec* tableOn = nullptr;
    void turnKnobs();                // before a block's voices: the knobs of racks in the room that a rod turns, as its machine had them at the end of the last block
    void playTable(int n);           // the heads, before the tracks: a Table may have the tape on it
    void sendTable(int n, float* const* sl, float* const* sr2);
    void recordTable(int n, const float* mainL, const float* mainR);
    LossReturn lossReturn;
    std::vector<float> loopBuf, lossBuf;
    struct ReturnGain { float l = 1, r = 1; };
    float sendGain[numTracks][numLoops] {};
    double lossStart = 0, lossSps = 1;
    bool loopWantPlay = false;
    double bpmHold = 0;
    std::atomic<double> loopTempoOut { 0 };
    int loopSel = 0, loopCc = 80, loopCcVal = 0;
    bool loopLearn = false;
    void loopAct(int k, int a); // (an act, the transport started for it, a free loop's tempo taken)
    void resetLoops();
    double spanP0 = 0, spanSps = 1; // (the block's first sixteenth and its samples per sixteenth: shaped lanes read the time)
    double s16() const { return sr * 60.0 / bpm / 4; }
    // the tempo of the clock that leads us, the host's or MIDI's; 0: the song's own
    double outsideBpm() const { return host.valid && syncToHost.load(std::memory_order_relaxed) ? bpmIn(host.bpm) : 0; }
    // ---- the tempo curve (Tempo.h): this block's clock where the song bends its tempo. warpX: the sample of the song it
    // starts on (whole, but for a swell whose tempo is being changed). Everything timed in it reads the map, so nothing
    // depends on where the blocks fall; bpm is then the block's average, for what takes one number
    TempoClock warp;
    bool warpOn = false, warpSeat = false, warpTail = false; // (seat: stand on a whole sample next; tail: gliding home, stopped)
    double warpX = 0, bpmBase = 120;                          // (the tempo a swell without points leans on)
    bool warpClock(TempoClock& w) const;  // the clock at pos16 (false: the steady one)
    double warpHere(const TempoClock& w) const; // pos16 as its sample
    void warpAgain();                     // the clock on the song just put in, whose map it follows from now on
    void warpOff();
    void warpBlock(int n);                // warpOn, warpX and bpm for a block of n
    void writtenTempo();                  // bpmSong for this block
    int warpFrame(double pos) const;      // the block's frame a place falls on: the first at or after it
    double bpmNear(double pos) const { return warpOn ? sr * 15 / warp.samples16(pos) : bpm; }
    double before16(double pos, double secs) const; // how many sixteenths before pos so many seconds are
    // each track's own random stream (2026-12-09): one track's notes or sound never move another's draws
    uint32_t rnd(int t);
    uint32_t throwOf(Voice& v); // a sounding voice's own: the track's dice, unless its take is over (they are the new one's now)
    void seedStreams(uint32_t songSeed); // the streams from the song seed (made, opened and at PLAY)
    float frand(int t) { return float(rnd(t) >> 8) / float(1 << 24); }      // 0..1
    float srand(int t) { return frand(t) * 2 - 1; }                         // -1..1

    double sr = 48000;
    int maxBlock = 0;
    Snapshot* cur = nullptr;
    std::atomic<Snapshot*> pending { nullptr };
    graph::Registry netPools;   // (NET: its voices, the same way; Net.h)
    built::Registry builtPools; // (BUILT: the modelled instruments' voices, made by setSnapshot off the audio thread)
    Fifo<Snapshot*, 64> retired;
    Fifo<Command, 1024> commands;
    // A saved take or pedal command for the next bar must wait for its
    // document without holding up transport commands. Keep their FIFO order
    // within a song by counting the ordinary commands ahead of each one.
    struct DeckCommand { Command cmd; unsigned song, before; };
    Fifo<DeckCommand, 1024> deckCommands;
    unsigned publishedDeck = 0, sentCommands = 0, readCommands = 0;
    std::atomic<bool> hushWanted { false };
    Fifo<RecordEvent, 4096> records;

    // runtime
    VoicePool<Voice> voices; // numTracks * numVoices places, then as many for the MANGLE operators' layers (voiceAt)
    static size_t placeOf(const Voice& v); // its index in voices
    // what a voice borrows while it sounds (Lender.h; Room.cpp: how many of each a song has made for it)
    struct Room { int voices = 0, mems = 0, mics = 0, moveds = 0, curves = 0, racks = 0, choirs = 0, voxes = 0, throats = 0, words = 0, lyrics = 0; const Patch* moved = nullptr; };
    Room roomFor(const Song& s) const;
    Room roomNow; // (the message thread's: what the song handed over last needs)
    void provide(const Room& r); // so many of each, at least
    Need roomNeed(const Room& r) const; // what that takes, beside what is made
    bool fitRoom(Room& r) const;        // cut down to what there is memory for (Heap.h). True: it was
    std::vector<LeftOut> left_;
    double remixAsked = 0; // (the longest TRANSITION asked for by hand, in sixteenths: the song may have none so long)
    Need leftNeed_, coming_; // (the least that any of those takes; and the sounds that are on their way)
    void leave(LeftOut what, const Need& n) { if (left_.empty() || n.bytes < leftNeed_.bytes) leftNeed_ = n; leftSum_ += n.bytes; leftBrief_ = std::max(leftBrief_, n.brief); left_.push_back(std::move(what)); }
    size_t leftSum_ = 0, leftBrief_ = 0;
    static void needWaves(const Song& s);
    void reclaim(const Room& r); // and no more, but for those in use
    bool seat(int place, bool countMiss = true);        // a voice at this place, made ready if there is none (false: there are no more)
    void letGo(Voice& v);        // everything it has borrowed, back
    void voicesUp(bool any);     // fours of voices at rest go back to the pool: those of the song before, or any
    void tidy();
    void spareMems();            // a few strings and models kept free, the quietest notes let go in good time (Room.cpp)
    void carryStrike(Voice& v, Voice* old);
    int ringing(int t, int layer, int pg, int note, const Patch& p);
    void giveWay(Voice& v, double ms); // it fades out where it is
    void cutShort(Voice& v);     // it stops here and now: only its last sample dies away
    bool lendMem(Voice& v, struct OpState& s); // a string's or a model's memory for an operator as its note starts: if none is free, the quietest voice's
    void sing(Voice& v, int k, bool released, const struct ChoirSetup& cs);
    bool songGone = false;       // (the message thread's: what a song before this one had may still be held here and there)
    uint32_t rounds = 0;
    void tablesFor(int tracks);
    bool forget();               // (that, let go: Room.cpp. False: a note still sounds that may be of it)
    struct Lenders;              // (EngineImpl.h)
    std::unique_ptr<Lenders> lent;
    std::vector<Voice> ghosts; // numTracks * numGhosts
    std::vector<std::unique_ptr<VoiceBlock>> vblocks; // control blocks worked out ahead (VoiceSimd.cpp), the last for the reference
    std::vector<TrackRt> trk;
    KeyExprs keyExprs; // (every track's keys' own BEND, PRESSURE and SLIDE: Mpe.h)
    alignas(16) float guitarWas[4096] = {}; // a guitar string as it stood when it was plucked again (Engine.cpp noteOn)
    uint64_t ageCount = 0;  // (one more with every note: which is the newer. It only goes up)
    uint32_t seeds[numTracks] = {}; // rnd(t)'s streams, each from the track's number (Engine())
    double bpm = 120;
    double bpmSong = 120, songFrom = 0, playedFrom = 0; // the tempo as written: what an effect's time in beats is reckoned by (writtenTempo)
    double bpmGoal = 120, bpmRate = 0; // a tempo change while playing: the goal, and the glide toward it (BPM a sample)
    bool playing = false, rec = false, fill = false, metro = false;
    int mode = 0;
    int quant = 100;
    double pos16 = 0;      // transport position, in sixteenths (from play, or from the host's song start)
    double barNext = 0;    // next beat boundary to handle (in beats)
    float modWheelUi = 0, glfo = 0, singer = 0;
    double glfoPh = 0;
    bool anySolo = false;
    int click = 0, clickAt = 0, recStartAt = -1;
    // the metronome's clicks, each at its sample on the engine's clock: heard the PDC's delay after the beat (section 69)
    struct ClickQ { uint64_t at = 0; int kind = 0; };
    ClickQ clickQ[8];
    int nClickQ = 0;
    struct Host { bool valid = false, playing = false; double bpm = 120, pos16 = 0; } host;
    bool hostTuned = false, hostMicrotonal = false; std::array<float, 128> hostTune {}; char hostTuneName[32] = {}; // (MTS-ESP: setHostTuning)
    bool hostWasPlaying = false;
    double expectedPos = -1;
    // How far the place has gone back since PLAY, sixteenths, all told. A place in the song and this together only ever go on, so a
    // host that loops and a song that comes round are the same passage of time to a player's dice (Touch.h). cameTo: how far
    // the song had come when it went back; under 0 nothing plays
    double wentBack = 0, cameTo = -1;
    float params[numParams] = {};
    bool paramSet[numParams] = {};

    // pat: a STEP's pattern; an ON's sound + 1 (0: the track's). u, ut, lead: a sung note's syllable, the track whose
    // words it is in, its consonants' lead (NoteEv). chord: a STEP's (root | tones << 4)
    // layer: an ON or OFF for a MANGLE operator's layer (-1 the track's own)
    struct Pending { double pos; uint8_t type; int8_t t; uint8_t note, vel, flags; int16_t pat = 0, local = 0; int32_t pass = 0; int16_t u = -1, lead = -1; int8_t ut = -1, layer = -1; uint16_t chord = 0xFFFF; float len = 0; int16_t x = -1; int32_t before = 0; double from = 0; uint32_t own = 0; uint8_t upVel = 64; uint32_t seq = 0; double step = -1e300; bool hers = false, isDown = false; float place = -1; /* in the score, a pass's own (nextPlace) */ }; // (len: a STEP's length, in sixteenths; own, from, upVel: an ON's Stroke; an OFF's own, and where its ON is; seq: its place as queued, which orders events at one position: a step's lanes, then its notes as written)
    static constexpr int maxPending = 4096;
    Pending pend[maxPending];
    int numPending = 0;
    uint32_t queueCount = 0; // (Pending::seq)
    struct Due { int off; uint8_t type; int8_t t; uint8_t note, vel, flags; double pos; int16_t pat, local; int32_t pass; int16_t u, lead; int8_t ut, layer; uint16_t chord; float len; uint32_t seq; int16_t x; int32_t before; double from; uint32_t own; uint8_t upVel; bool hers; float place; };
    Due due[maxPending];
    uint16_t dueSlots[maxPending], dueOrder[maxPending], dueFrom[maxPending]; // (inOrder's)
    void inOrder(Due* d, int n);

    // buffers
    static constexpr int haegeumBody = kind::BOWED_ALL;
    std::unique_ptr<wood::Voicing> woods[kind::BOWED_ALL + 1]; // a body for each bowed string (Kinds.h bowedOf, Wood.h)
    std::vector<float> woodBuf;   // a track's bowed operators, each to its own body, when it has more than one sound (Wood.h)
    std::vector<float> bridgeBuf; // dry excitation for the grand under movable mics
    std::vector<float> trackBuf;  // numTracks * 2 * maxBlock
    std::vector<float> recMono;   // maxBlock
    Part<BusRun> busRuns[numBuses]; // the buses the song has (Buses.h)
    Part<BusLates> busLates;        // and what waits on its way to one, in a song with latency
    std::vector<float> nowhere;     // 2 * maxBlock: what goes to a bus that is not made yet
    float* busIn(int b) { BusRun* r = busRuns[b].get(); return r != nullptr ? r->in.data() : nowhere.data(); } // played into it, L and R
    // each bus's input for what is sent to it, from sample i0 of the block (nullptr: no such bus)
    void sendsAt(float** l, float** r, int i0 = 0) { for (int k = 0; k < numBuses; ++k) { BusRun* q = cur != nullptr && k < cur->song.nBuses ? busRuns[k].get() : nullptr; l[k] = q != nullptr ? q->in.data() + 2 * maxBlock + i0 : nullptr; r[k] = q != nullptr ? l[k] + maxBlock : nullptr; } }
    // where a strip leaves for: out (0 the master) and the buses it sends to (a bit each), and what it writes to there: straight in,
    // or to what waits. from: what place it is in time with
    struct Aim { float *l = nullptr, *r = nullptr; float *sl[numBuses] = {}, *sr[numBuses] = {}; };
    Aim aim(int from, int out, float* mainL, float* mainR);
    void arrive(int place, float* l, float* r, float* sentL, float* sentR, int n); // what waited for a place, into it
    TrackTrim trim;  // ---- MXA-88 (Mix.h, Master.h)
    Master master;
    float peaks[numTracks] = {};
    // ---- the inserts: a place for each effect the song has (InsertPlace.h), and no more. The song that plays points at them;
    // rows is the message thread's list of the newest song's, by which the next one's find where they stood
    struct Row : std::vector<std::shared_ptr<InsertPlace>> {
        std::shared_ptr<GridMemory> memory;
        std::shared_ptr<GridFade> transition;
        InsertRow::Departures leaving; // also needed by a second edit during a fade
    };
    struct Rows { Row track[numTracks], group[numBuses], loop[numLoops], master, pad[numTracks][maxPads]; } rows;
    unsigned seatedPerformance = 0; // producer's latest row, even before adoption
    void seat(Song& S, bool atOnce, bool opening = false);
    ExternalHostSlot* outsideOf(const InsertSlot& s) const;
    ExternalHostSlot* instrumentOf(int t) const;
    void publishExternal(ExternalSlot& place, std::shared_ptr<ExternalHostSlot> slot);
    void seatRow(Row& row, int n, const std::function<std::pair<int, uint64_t>(int)>& what, bool atOnce, bool fade = false);
    template <class F> static void eachInsert(Song& S, F f); // every row of the song: its slots (Parts.cpp)
    void resetPads(int t) { Track& tr = cur->song.tracks[size_t(t)]; if (tr.mode == MODE_DRUMS) for (int g = 0; g <= int(tr.sounds.size()); ++g) for (Patch& p : tr.kitOf(g)) resetRow(p.strip.inserts); }
    static bool resetRow(InsertRow& r) {
        if (r.memory) r.memory->reset();
        if (r.transition) *r.transition={};
        for (InsertSlot& s : r) if (InsertProc* p = procOf(s)) p->reset(); return true; }
    InsertProc* insertOf(int t, int k) { return cur != nullptr && t >= 0 && t < cur->song.nTracks && cur->song.tracks[size_t(t)].inserts.has(k) ? procOf(cur->song.tracks[size_t(t)].inserts[size_t(k)]) : nullptr; }
    struct Outside { int t, k; std::shared_ptr<ExternalHostSlot> slot; };
    std::vector<Outside> outsideWaits; // (a plug-in named before its slot is there)
    // STOP pressed (AllOff): a track's USER inserts (designs: THE STUDIOS' oscillators sound with no note) quiet and
    // cleared until the track starts a note, or PLAY; the groups' until any track does
    bool insHush[numTracks] = {};
    bool busHush = false;
    void hushInserts(bool mute = true);
    StripEq eqs[numTracks]; // MXA-88 strip EQ (14.1), after the inserts
    isd::Ladder ladders[numTracks];    // each chip's converter (Converter.h): its ladder's own errors
    isd::Ladder ladders8[numTracks];   // and as 8-BIT's
    int convMode[numTracks];                 // (-1: none yet) each track's converter last block (a change wakes it clean)
    isd::Converter convs[numTracks];   // after the voices (and their DC blocker), before the inserts
    consoleColor::Ramp consoleRamp;
    std::vector<float> consoleControl;
    TrackStrip strips[numTracks];
    Part<StageSource> stagers[numTracks + numBuses]; // THE STAGE (Stage.h): the tracks and the buses that can stand on it, a kit's drums, and the room
    Part<StagePads> stagePads[numTracks];
    Part<StageVoices> stageVoices[numTracks]; // Individual voice 3D placement inside the Space Cube (2..8 voices per track)
    Part<StageRoom> stageRoom;
    double stageSec = 0.0; // free-running seconds clock for Space Cube 3D LFOs
    double stageBeatsNow = 0.0, stageSecNow = 0.0;
    std::vector<float> voiceFeed;
    bool earlyStage = false;
    void beginStage(int n);
    struct TractPicture {
        float area[44] = {}, velum = 0, voice = 0, f1 = 500, f2 = 1500;
        char phone[4] = {};
        bool ready = false;
    } picture[numTracks];
    void restTract();
    void publishTract();
    Part<Spatial> places[numTracks]; // PLACE (section 67): a track's place around the listener, if it is put in one
    LedFilter led;             // the output's LED low-pass (section 68)
    OutputLimit outLimit;      // the output at song.limits' rate and bits
    // ---- the MXA-88 desk (section 35)
    // ---- the Loss Studio's loops' inserts (LossInserts.h): run over each generation as it is copied
    LossInserts lossChain[numLoops];
    int tapFrames = 0; // Valid extent of the previous mix block
    std::vector<float> subTapBuf;              // (numBuses + numTracks) * maxBlock: post-EQ mono audio tap feeding Neural9 busIn
    std::vector<float> busChBuf;               // numTracks * 2048: shared track-bus stereo EnsembleChorus ring for BFX tracks
    int busChWp[numTracks] = {};
    double busChPh[numTracks][3] = {};
    // pads 9 to 16 of a track whose kit has them: made off the audio thread for a song whose kit does
    // (setSnapshot), so a song of 8 pads has neither their memory nor their time
    Part<PadMore> padMore[numTracks];
    // a rack's AUX OUTs (RackOuts.h): the track's buses, made when its song first sends one to a bus; which go to one
    // this block (a bit each); each one's delay into its bus
    // THE SINGER (SingerTrack.cpp): a line for each track she sings
    struct Singers;
    struct SingersGone { void operator()(Singers* s) const; };
    static std::unique_ptr<Singers, SingersGone> makeSingers();
    const std::unique_ptr<Singers, SingersGone> singers = makeSingers();
    struct SongClock;
    void provisionSingers(Song& s);
    singer::Line* lineOf(int t) const;
    singer::Line* singerOn(int t) const;
    singer::Line* lineBeside(int t, int p) const;
    bool hers(const Voice& v, const Patch& P, const Op& o) const;
    double singerAhead(int t, double tempo) const;
    float singerPitch(int t, int note, const Op& o) const;
    double clockOf(double pos) const;       // the sample a place in the song is at, near enough to now
    void singerSong(int t, int from, int snd, double at, double step, double len, double D, const int* chord, int notes, int vel, int lead, const Word* w, bool slides);
    int singerPress(int t, int note, int vel);
    void singerLift(int t, int note);
    void singerRelease(int t, bool now);
    void unschedule(int t, double step);
    void singAgain(int t, double from);
    void singAgain();
    void singOn();
    bool tempoSteps = false; // the song's tempo changes at a bar at once (no curve)
    bool sungIn = false;     // PLAY from inside a song, for a file: her first word there has its consonants before it
    void singersStop();
    void singersLetGo(); // lines that no song needs any more (with collectGarbage: not on the audio thread)
    void singersHeed();
    bool singerFilter(const Voice& v, int i, const VoiceBlock& b);
    bool renderSinger(int t, int i0, int i1);
    bool renderSingers(int t, int p, int i0, int i1);
    tabletop::VoiceCues singerCues(int t, int n) const;
    const Word* sungWord(int t);      // the syllable a note sings (Synth.cpp)
    Part<RackOuts> rackOuts[numTracks];
    Part<std::vector<float>> tableSplice, tableAir; // THE TAPE TABLE's, for a song that has one (TapeTable::lend)
    Part<RemixRing> remixRing;                      // what a TRANSITION plays from, as long as the song's tempo asks
    Part<std::vector<float>> paraLines[numTracks]; // a PARAPHONIC track's two shared filters': what their combs run on
    int auxRoute[numTracks] = {};
    // (the song may have changed since the block began: a bus it still has, 1.., or 0)
    int auxBus(int t, int p) const { const Song& S = cur->song; const int g = (auxRoute[t] >> p) & 1 ? S.tracks[size_t(t)].auxOut[p] : 0; return g >= 1 && g <= S.nBuses ? g : 0; }
    Part<PdcLine> pdcAux[numTracks][auxOuts];
    // an operator that goes to a bus by itself (Op::out; OpOuts)
    int opRoute[numTracks] = {};
    Part<OpOuts> opOuts[numTracks];
    float* opSide(int t, int g) { return &opOuts[t]->buf[size_t(g * 2 * maxBlock)]; } // (only where opRoute says it goes)
    Part<PdcLine> pdcOp[numTracks][numBuses];
    void mixOps(int t, const float* color, int n);
    void readyOuts(RackOuts& a, int t);
    RackOuts::Voice* auxVoice(const Voice& v);      // a voice's part of them (nullptr: its track has none)
    bool auxTail(int t, int i0, int i1);            // their high-pass and converter; true while the main output has the end of a cut note
    void mixAux(int t, const float* color, int n); // into their buses
    StripEq padEqs[numTracks][8];
    TrackStrip padStrips[numTracks][8];
    isd::Converter padConvs[numTracks][8];      // a split pad's own converter (the chip's ladder: its individual output)
    float padDc[numTracks][8][4] = {};         // and its DC blocker (x1 L R, y1 L R)
    std::vector<float> padBuf;                 // numTracks * 8 * 2 * maxBlock: the split pads' voices
    std::vector<float> keyBuf;                 // numTracks * maxBlock: a keyed track's voices, mono (a COMPRESSOR's, a NOISE GATE's, a VOCODER's key)
    std::vector<float> keyPadBuf;              // numTracks * 8 * maxBlock: a keyed pad's voices, mono
    std::vector<float> keyScratch;             // 2 * maxBlock: a keyed pad's voice, on its way into its track
    std::vector<float> silence;   // maxBlock of it: the key of a voice that is muted
    std::vector<float> ownKey;                 // maxBlock: a slot's own signal as its key (when it high-passes it)
    int padSplit[numTracks] = {}, padKeyMask[numTracks] = {};
    // ---- the whole tracks in a rack (Track::joins, Track::lent; UnitTrack.cpp)
    struct Near final : unit::Neighbours {
        Engine& e;
        explicit Near(Engine& of) : e(of) {}
        const float* sound(int track, int pad, int side) const override;
        void strike(int track, int pad, int at, bool down) override;
        void held(int track, uint64_t* keys) const override;
    } near { *this };
    bool anyLent = false, anyStruck = false; // (of the song: with none, nothing here is done)
    bool lends(int t) const { return anyLent && (cur->song.tracks[size_t(t)].lent || cur->song.tracks[size_t(t)].joins >= 0); }
    void lendTrack(int t, int i0, int i1); // a span of its pads' strips, as soon as they are played: a rack may hear them in it
    void joinTracks(int n);
    int room = -1;          // the track whose Table others stand at (docs/ROOM.md), or -1: it goes first, and they get what their microphones hear
    bool shut(int t) const; // muted, or left out by a solo
    // ---- the solos: a track's or a bus's lets through what it plays, and all that is on its way to it and from it. A sound is let
    // from a to b when nothing is soloed, when a is let through (soloed, or playing into what is, or a bus that such a one feeds), or
    // when b is soloed or leads to what is
    void soloPlan();
    bool trackThru[numTracks] = {}, trackLeads[numTracks] = {}, busThru[numBuses] = {};
    bool soloPath[busPlaces] = {}, soloLeads[busPlaces] = {}; // by place: what is there plays into one soloed; it does, or sends to one
    bool lets(bool thru, int place) const { return !anySolo || thru || soloLeads[place]; }
    float trackMoved(int t, int d, float own) const; // a track destination's value now
    uint32_t trackKeyMask = 0;
    static inline thread_local float* tlsVoiceOut = nullptr; // where a voice plays (nullptr: its track)
    static inline thread_local std::vector<std::unique_ptr<VoiceBlock>>* tlsVblocks = nullptr;
    AudioGraph graph;
    std::atomic<bool> parallelOn { false };
    std::array<std::vector<std::unique_ptr<VoiceBlock>>, kMaxDagWorkers + 1> workerVblocks;
    std::array<ExternalSlot, numTracks> extInstSlots {};
    std::array<ExternalHostSlot*, numTracks> blockInstruments {}; // borrowed during renderEpoch
    std::atomic<bool> extAny { false };
    std::atomic<uint64_t> renderEpoch { 0 }; // odd while rendering
    struct RetiredSlot { uint64_t epoch; std::shared_ptr<ExternalHostSlot> slot; };
    std::vector<RetiredSlot> retiredSlots;
    int64_t extPlayFrame = 0;
    double extBlockP0 = 0.0;
    static constexpr int kMaxExtMidi = 256;
    static constexpr int kMaxExtParams = 64;
    struct ExtParamEvent {
        int32_t offset = 0;
        int32_t slot = 0;
        uint32_t paramId = 0;
        float value = 0.f;
        uint8_t isInst = 0;
    };
    // The score sends on channel one. Other channels belong to live input.
    struct ExtPerformance {
        uint8_t keys[128] = {}; // bit 0 live, bit 1 score
        struct Control { int value = 0; bool written = false; };
        Control cc[128], bend{8192};
        ExtPerformance() { cc[11].value = 127; }
    };
    struct ExtBlockQueue {
        ExtPerformance performance;
        unsigned used = 0, silence = 0;
        ExternalMidiMsg midi[kMaxExtMidi] {};
        int nMidi = 0;
        ExtParamEvent params[kMaxExtParams] {};
        int nParams = 0;
    };
    std::array<ExtBlockQueue, numTracks> extEv {};
    void extPushMidi(int t, int offset, uint8_t status, uint8_t d1, uint8_t d2, bool score = false);
    void extPushParam(int t, int slot, bool isInst, int offset, uint32_t paramId, float value);
    void extCollectAutomation(const Song& S, int n, double p0, double p1);
    ExternalTransport extTransport(int64_t samplePos, int n) const;
    void extRunInstruments(int start, int end);
    void workerBlocks();
    bool monitorMono = false;
    float* stemBuf = nullptr; // (STEMS: the caller's)
    std::unique_ptr<PdcLine> stemLate[numTracks + numBuses]; // (one that leaves early for a bus with something late in it, in time with the rest)
    void stemInTime(int k, int from, int n) { if (stemBuf != nullptr && stemLate[k]) if (float* l = stem(k, 0, n)) stemLate[k]->run(l, stem(k, 1, n), n, pdc.total - pdc.wants[from]); }
    bool rawStems = false;
    void rawStem(int k, const float* l, const float* r, int n, int late) {
        if (float* a = stem(k, 0, n)) {
            float* b = stem(k, 1, n);
            std::copy_n(l, n, a); std::copy_n(r, n, b);
            if (stemLate[k]) stemLate[k]->run(a, b, n, std::max(0, pdc.total - late));
        }
    }
    int stemStride = 0;
    float* stem(int k, int ch, int n) { return stemBuf != nullptr && n + outBase <= stemStride ? stemBuf + size_t(k * 2 + ch) * size_t(stemStride) + outBase : nullptr; }
    // ---- PDC (section 69): the delays that line the paths up, made off the audio thread when a song first has an
    // insert with latency (setSnapshot), then kept. Before each track's strip; what waits between two places (busLates); each keyed slot's KEY (InsertPlace::key); a DRUMS track's kit (its own voices at [t][maxPads], each split pad at [t][p]); the loops to the master
    PdcSlot lossTap[numTracks], lossPlayback;
    Part<PdcLine> pdcTrack[numTracks], pdcVoiceSend[numTracks];
    Part<PdcLine> pdcPad[numTracks][maxPads + 1], pdcLoop;
    std::vector<float> insertDry; // shared scratch for monitoring and delayed bypass
    std::vector<float> pdcKeyBuf;  // 2 * maxBlock: a KEY (and a VOCODER's modulator) delayed for the slot that hears it
    int poison = -1; // (tests: testPoison)
    void healVoices(int t);
    void healAll(bool opening = false);
    std::atomic<int> pdcTotal { 0 }; // the delay the PDC adds to the output now (samples)
    int pdcMost(const Song& S) const;  // the latest any path of it can be
    // ---- the parts made for the song (Part.h, Engine.cpp): every slot's visited with what the song has there
    template <class F> void eachPart(Song& S, F f);
    void dropParts(Song& S, bool atOnce);
    void leaveOut(Song& S);
    void makeParts(Song& S);
    void lendLines();                  // (Parts.cpp)
    void takeParts();                  // (the audio thread) the newest song is the one playing: its parts in, the last one's out
    template <class T> bool take(Part<T>& p, bool hold = false);
    template <class T, class F> bool take(Part<T>& p, bool hold, F follow);
    bool takeLines();
    void readyParts();
    std::atomic<uint64_t> newest { 0 }; // the song handed over last (Snapshot::serial)
    uint64_t partsDone = 0;             // (the audio thread's) the song whose parts are all in
    Fifo<Spent, 64> spent;             // (on their way to be freed)
    bool runs(const InsertSlot& s) const { InsertProc* p = procOf(s); return p != nullptr && p->inPath(s, playing); }
    bool trackInsertRuns(const InsertSlot& s) const;
    bool padRuns(int t, const InsertSlot& s) const { return s.type != INS_OFF && runs(s) && !(insHush[t] && s.type == INS_USER); }
    uint32_t padDice(int t, int p, int k) const { return hash32(cur->song.seed, uint32_t(t), 0x9AD0u + uint32_t(p) + 0x100u * uint32_t(k)); }
    int padLate(int t, const InsertRow& r) const { return r.latency([&](const InsertSlot& s) {
        return padRuns(t,s) ? insertLatency(s,cur->song,sr) : 0;
    }); }
    void pdcPlan(const Song& S); // (Process.cpp, at the block's start: pdc)
    // this block's plan: each track's latency through its pads and inserts (trackLat), the place its strip is in time with
    // (trackFor) and the delay before its strip (trackComp); when each place wants its sound (wants: 0 the master, 1.. a bus), and
    // each bus's place and latency; the output's. on: the lines are made and run (each written, even at no delay); comp: PDC is on
    // (off: each line glides to none)
    struct PdcPlan { bool on = false, comp = false; int padLat[numTracks] = {}, trackLat[numTracks] = {}, trackComp[numTracks] = {}, trackFor[numTracks] = {}, auxComp[numTracks][auxOuts] = {}, wants[busPlaces] = {}, busFor[numBuses] = {}, busLat[numBuses] = {}, total = 0, master = 0; };
    PdcPlan pdc;
    // the meters as heard (Pdc.h MeterLag): each track's, its split pads', its inserts' reduction, each bus's reduction
    static constexpr int lagK = numTracks * (2 + maxPads) + numBuses;
    Part<MeterLag<lagK>> meterLag;
    void lagMeters(int n);
    float padPeaks[numTracks][maxPads] = {}, busPeaks[numBuses] = {};
    Remix remixer;           // ---- DSP-88 REMIX (Remix.h), in the old stutter's place
    int autoTxSec = -1;      // the transition track: the section whose TRANSITION was last armed (-1: none, stopped)
    double autoTxAt = -1;    // where that section was entered (sixteenths): a section the loop returns to arms again
    bool hostStutter = false; // the STUTTER parameter's last state (its edges trigger and release the REMIX)

    // live notes: delayed and generated events, in samples
    struct LiveEv { uint64_t at; uint8_t type; int8_t t; uint8_t note, vel, flags; int8_t layer = -1; uint32_t own = HAND; uint8_t src = 0; };
    static constexpr int maxLive = 2048;
    LiveEv liveQ[maxLive];
    int numLive = 0;
    uint64_t sampleClock = 0; // audio thread
    uint64_t performanceOrigin = 0; // free-running oscillators start at document open, before PLAY
    std::atomic<uint64_t> publishedClock { 0 }; // last completed block for pool retirement
    uint32_t diceAt(int t, uint32_t count, uint32_t salt) const; // (Synth.cpp: a gesture's, by its place in the song)
    void freshTake(); // (Sequencer.cpp: a performance begins, here or in a host)
    void endTake();   // and one ends: nothing that begins goes on from it (Sequencer.cpp)
    uint64_t cardOrigin = 0; // the sample PLAY was pressed on: the voice cards' slow drift runs from it (a song replays the same)
    int blockPos = 0;      // the sample in the block being handled (MIDI, events)
    double free16 = 0;     // the step clock while the transport is stopped (live ARPs, inserts)
    std::unique_ptr<NoteList> scratch, scratch2, liveList;

    // scenes: the one looping (and the bar it started on); where PLAY starts in the song
    int loopSceneIdx = -1;
    long sceneOrigin = 0;
    double playUntil = 0; // PLAY for a render: nothing written at this place or after it is played, however early (0: on and on)
    int startBar = 0, startStep = 0; // (and the step in it: a song in 3/4 has bars of twelve)
    int sceneFor(long bar, long& sceneBar) const; // the scene whose chords play at a bar (song or loop), the bar into it
    // where the scene playing ends, on the transport (sixteenths; -1 stopped): a TRANSITION runs up to it (Remix.h)
    double sceneEnd16() const;
    int scenePending = -1;
    double sceneAt = -1, sceneModeAt = -1;
    // a locate while playing waits for the bar: at songAt (the clock now) the song goes on from songTo
    double songAt = -1, songTo = 0;
    TxProgram queuedPreview, arrivingPreview;
    void enterLocatedBar();
    void songHandover(); // at the block's start: the bar has come, the song from songTo

    // perform ramps on the host parameters (and the mutes)
    struct Ramp { bool on = false; float from = 0, to = 0; double t0 = 0, t1 = 0; bool stepped = false; };
    Ramp ramps[numPerformTargets];
    // perform motions: a captured gesture (t in steps, value) played ONCE, LOOP or PINGPONG in musical time
    struct Motion { bool on = false, ready = false; int n = 0, play = 0; float t[64] = {}, v[64] = {}; double t0 = 0; };
    Motion motions[numPerformTargets];
    std::atomic<float> paramOut[numPerformTargets];
    std::atomic<bool> paramDirty[numPerformTargets];

    // capture
    std::vector<int16_t> tape; // (what was just heard, in 16 bits as a sample is kept: TAPE)
    size_t tapePos = 0;
    std::atomic<size_t> tapeWrite { 0 }, tapeLen { 0 };
    struct Resample { int state = 0; int track = -1; float* buf = nullptr; size_t cap = 0, len = 0; } rs;
    std::atomic<bool> rsDone { false };
    std::atomic<size_t> rsLen { 0 };
    std::atomic<int> rsTrack { -1 };

    // status: a triple buffer, written by the audio thread, read by the message thread (on one thread there is only st)
    TapBank tapBank;
    mutable RackLook rackLook;                      // (what it has seen is no part of the sound)
    void lookBegin();                               // whether a rack is watched, and which voice is its lamps'
    RackLook* looksAt(const Voice& v, int op) const; // rackLook for that voice and its operator, else null
    Status st;
    bool shown = true;                              // (one thread: st says where the voices are now)
    mutable Status sbuf[ONE_THREAD ? 1 : 3];
    int sBack = 0;
    mutable int sFront = ONE_THREAD ? 0 : 1;
    mutable std::atomic<int> sLatest { 2 };
    mutable std::mutex statusMutex; // between readers only; the audio thread never takes it
};

} // namespace s88
