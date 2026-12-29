// THE LOOPER (docs/STELLATE88.md section 61): four loops on the transport, played live. A loop is recorded from the
// input (the microphone, the plugin's side input, the app's line in), its length a whole number of bars that it sets
// on the bar lines (or, the transport stopped and nothing looped yet, its own length: the tempo follows it), then played
// in sync with the song (its place is the song's place, so a jump or a tempo change keeps it on the bar) and overdubbed
// layer on layer, the layer under it faded by its FADE each pass. UNDO and REDO of the last layer, CLEAR, HALF and
// DOUBLE, REVERSE; a level each, and the fader it follows or straight to the master.
// UNDO is a stack of up to 8 layers in the one undo buffer a loop has (as many layers as fit its length: a 30 s loop
// one, a 4 s loop seven). MONITOR: the external input at unity. A loop saved with the song comes
// back through load().
// The buffers are the studio's (made off the audio thread); here nothing allocates. Pure: tests/s88looper.cpp drives
// it with no engine.
#pragma once
#include "LossMemory.h"
#include <cstddef>
#include <cstdint>

namespace s88 {

constexpr int numLoops = 4;
constexpr int loopUndoLayers = 8; // the deepest UNDO (fewer for a long loop: the layers share one loop-long buffer)
constexpr double loopSecs = 30; // the longest loop, in seconds at the engine's rate (each loop's buffers: Looper::bytes)

enum LoopState { LP_EMPTY, LP_ARMED, LP_REC, LP_PLAY, LP_DUB, LP_STOP };
// what a loop is told. CYCLE is the footswitch: REC, then PLAY, then OVERDUB and PLAY in turn (STOP: PLAY)
enum LoopAct { LA_REC, LA_PLAY, LA_DUB, LA_STOP, LA_CYCLE, LA_UNDO, LA_REDO, LA_CLEAR, LA_HALF, LA_DOUBLE, LA_REVERSE, LA_ORIGINAL, LA_REPHASE, LA_STOP_LOSS, LA_COUNT };
constexpr int LA_ARM_BAR = LA_COUNT; // internal group punch, never a single-loop command
extern const char* const LOOP_ACT_NAMES[LA_COUNT]; // "REC" .. "STOP_LOSS"
extern const char* const LOOP_STATE_NAMES[6];      // "EMPTY" .. "STOP"
int loopActIndex(const char* name);

// what a loop is, for the screen
struct LoopStatus {
    int state = LP_EMPTY, pend = -1; // pend: the state it goes to at the next bar line (-1 none)
    long frames = 0;                 // its length in frames (recording: so far)
    double steps = 0;                // its length on the song, in sixteenths
    float lfoPhase = 0, lfoValue = 0;
    unsigned generation = 0, copyRevision = 0;
    float copyPeak = 0;
    float inputPeak = 0;
    float pos = 0;                   // where it plays, 0..1
    float level = 1, fade = 1, peak = 0;
    int track = -1;                  // the track it plays through (-1: the master)
    bool armBar = false;
    bool rev = false, canUndo = false, canRedo = false, ready = false; // ready: its buffers are there
    int layers = 0;                  // the layers UNDO can take off now
    double at = 0;                   // where its frame 0 falls, round its length (sixteenths): saved with it
    unsigned ver = 0;                // counts each change of its frames (the studio saves it with the song when it moves)
};

class Looper {
public:
    struct Loop {
        int state = LP_EMPTY, pend = -1;
        long len = 0, cap = 0;    // frames now, and room
        double steps = 0;         // its length in sixteenths
        double start16 = 0;       // the song's place its frame 0 plays on
        double recAt = 0;         // the bar line its recording started on (its frame 0's place, less the input's lateness)
        float level = 1, fade = 1, peak = 0;
        float gainL = -1, gainR = -1, listen = 0, live = 0;
        float wet = -1, monitorL = -1, monitorR = -1;
        float lastL = 0, lastR = 0;
        float playedL = 0, playedR = 0, release = 0;
        int track = -1;
        bool rev = false, free = false, oneBar = false; // free: recorded with the transport stopped (sets the tempo)
        bool canUndo = false, canRedo = false; // (from the stack below, for the screen and the tests)
        // the UNDO stack: nSlots layers fit its undo buffer (slot i at frames i * len); lay0 the oldest kept, nApplied on,
        // nRedo taken off and waiting; baseOn: UNDO under the layers empties it (the first recording); baseUndone: it did
        int nSlots = 1, lay0 = 0, nApplied = 0, nRedo = 0, dubSlot = 0, jobSlot = 0;
        bool baseOn = false, baseUndone = false;
        unsigned ver = 0;
        double headRate = 1, headOffset = 0;
        bool waitStart = false;  // free, done: its place is the transport's when it starts
        long job = -1;           // UNDO or REDO swapping the layer back, from this frame on (a few blocks)
        float inputPeak = 0;
        LossMemory memory;
        int captureSteps = 0;
        bool internal = false, armBar = false;
        float pos = 0;
        int16_t* buf = nullptr;  // stereo, interleaved
        int16_t* undo = nullptr; // what each frame the layer touched held before it
        uint64_t* touched = nullptr; // each layer slot's: a bit a frame it wrote (words() a slot)
        size_t words() const { return size_t(cap) / 64 + 1; }
    };
    // the bytes loop k's buffers take for cap frames (one block: the loop, its undo, each layer's touched frames' bits, first pass and two copy pages)
    static size_t bytes(long cap) { return plainBytes(cap) + pageBytes(cap); }
    static size_t plainBytes(long cap) { return size_t(cap) * 8 + size_t(loopUndoLayers) * (size_t(cap) / 64 + 1) * 8; } // the loop and its undo alone
    static size_t pageBytes(long cap) { return size_t(cap) * 12; } // and what a LOSS copy writes on, 2 1/2 times that: for a loop that has one
    // its buffers: mem of bytes(cap), 8-byte aligned (the studio's, made before); pages false: of plainBytes, and the
    // copy's pages are given by themselves when a song first puts a copy on the loop (setPages, pageBytes)
    // mem null: a loop that is empty lets them go (its status says ready: false)
    void setBuffers(int k, void* mem, long cap, bool pages = true);
    void setPages(int k, void* mem, long frames); // (frames: the longest loop they do for)
    // the engine's clock for this block
    struct Ctx {
        bool playing = false; // the transport
        double p0 = 0;        // its place at the block's first sample (sixteenths)
        double sps = 1;       // samples a sixteenth
        int n = 0;
        double sr = 48000;
        double late16 = 0;    // (section 69) how late the input is against the song, in sixteenths: the output's delay
                              // (PDC) and the interface's round trip (its input and output latency, and the hand trim),
                              // so what is played to what is heard is written where it was heard (negative: early)
        // With a wet pair, render both returns from the same read head.
        // Without one, process just the selected group into outL/outR.
        float *wetL = nullptr, *wetR = nullptr;
        bool lossPass = false;
        double busLate16 = 0;
        float *monitorL = nullptr, *monitorR = nullptr; // a post-fader input already in master time
        struct Bus {
            bool active = false, monitor = false, silent = false;
            float gainL = 1, gainR = 1;
            CopySettings copy;
            int grid = 16, length = 16;
            const float* left = nullptr;
            const float* right = nullptr;
        } bus[numLoops];
        int sel = 0;          // the selected loop (MONITOR's route)
    };
    // a loop told what to do (the audio thread, at a block's start). playing: the transport; canFree: it is stopped and
    // the tempo is ours to set (no host clock leads). Returns true when the transport should start (REC while stopped)
    bool act(int k, int a, bool playing, bool canFree, double sr, bool internal = false, int inputSteps = 0);
    void setLevel(int k, float v) { if (ok(k)) L[k].level = v < 0 ? 0 : v > 2 ? 2 : v; }
    void setFade(int k, float v) { if (ok(k)) L[k].fade = v < 0 ? 0 : v > 1 ? 1 : v; }
    // MONITOR has its own gain, independent of the playback route.
    void setMonitor(bool on) { monitor = on; }
    bool monitoring() const { return monitor; }
    void setTrack(int k, int t) { if (ok(k)) L[k].track = t < -1 ? -1 : t; }
    // a free loop finished: the tempo it asks for (0 none), taken once; the transport starts at `at` (sixteenths)
    double takeTempo() { const double b = tempoReq; tempoReq = 0; return b; }
    void transportStarted(double at);
    void transportStopped(double at, double sps); // a first recording ends on the last bar line it passed; overdubs end
    // the block: each loop's input recorded, its output added into outL[k], outR[k] (a private return)
    void process(const Ctx& c, const float* inL, const float* inR, float* const* outL, float* const* outR);
    bool active() const; // anything to do in a block
    bool hasContent() const;
    void status(LoopStatus* out) const;
    const Loop& loop(int k) const { return L[k]; }
    LossMemory& memory(int k) { return L[k].memory; } // (a loop's inserts: Engine, LossInserts.h)
    int track(int k) const { return L[k].track; }
    void reset(); // every loop empty (the buffers kept)
    // a loop saved with the song, back: frames of stereo 16-bit at the engine's rate (copied in), steps long, its frame 0
    // at `at` round its length; stopped or playing; ver its version (the studio's). False when it does not fit
    bool load(int k, const int16_t* pcm, long frames, double steps, double at, bool stopped, unsigned ver, const LossRecall* recall = nullptr);
    // a loop's frames as they play now, forwards (REVERSE applied): stereo floats; false when there is nothing to copy
    bool copy(int k, float* out, long maxFrames, long& frames, bool latest = false) const;

private:
    Loop L[numLoops];
    double tempoReq = 0, rate = 48000;
    bool monitor = false;
    bool ok(int k) const { return k >= 0 && k < numLoops; }
    void startDub(Loop& l);
    void endRec(Loop& l, long frames, double steps, int next);
    void finishFree(Loop& l, double sr);
    void runJob(Loop& l);
    void resetUndo(Loop& l, bool base);
    static void flags(Loop& l);
};

} // namespace s88
