// THE TAPE TABLE (docs/TAPE-TABLE.md): one closed loop of tape strung round a table, past things that wear it. The tape
// is a thing with a memory: every place along it keeps its own magnetism, oxide, roughness, stretch and dirt, and what
// stands in its path changes the place that is passing, and no other.
//   A place is a frame of the reel. The place under a point of the path is where the tape has run to, less the way there:
//   so a head further along hears the same place later, and the distance between two heads is a delay.
//   Replay is by the two laws of the subject (Wallace, The Reproduction of Magnetically Recorded Signals, 1951): a gap d
//   between tape and head loses exp(-k d), 54.6 dB x d / wavelength; oxide of thickness t gives 1 - exp(-k t).
//   Wear is by Archard's: what a pass takes goes with load and roughness; and a place that has begun to go, goes faster.
// play() turns the tape by a block and sums its heads; record() then writes the block's input where the record heads
// stood. Both on the audio thread, no allocation: a reel's memory is made by whoever hands it over. Pure:
// tests/s88tape.cpp drives it with no engine.
#pragma once
#include "TapeMotion.h"
#include "TapeAir.h"
#include "TapeWalk.h"
#include "TapeNight.h"
#include "TapeWind.h"
#include <algorithm>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <unordered_map>
#include <vector>

namespace s88 {

constexpr double tapeSecsMost = 3600; // the longest loop: 686 m at 19 cm/s. A reel takes 4.7 bytes a frame (13.5 MB a minute at 48 kHz)
constexpr int tapeCell = 64;         // the frames that share one patch of oxide (a quarter of a millimetre at 19 cm/s)

enum TapeState { TS_EMPTY, TS_ARMED, TS_REC, TS_PLAY };
enum TapeAct { TA_RECORD, TA_DUB, TA_ERASE, TA_RESTART, TA_CLEAR, TA_LOAD, TA_ARM, TA_LENGTH, TA_LATER, TA_CLEAN, TA_ROCK, TA_LETGO, TA_KNOCK, TA_NIGHT_DO, TA_NIGHT_RESET, TA_COUNT };

struct TableSettings {
    bool on = false, run = true, always = true, hold = false, back = false; // back: it runs the other way. always: it turns with the song stopped too
    bool bars = true;       // its length keeps to the song's bars; else it runs by its own speed
    float speed = 19.05f;   // cm a second
    float level = 1, keep = 1, feed = 0, hiss = 0.2f; // keep: what a record head leaves of what was there; feed: the table's own sound back in
    float cut = 0.033f;     // the splice's length, seconds
    float armAt = -1;       // the sixteenth of the song a take is made at, every time it is passed (-1: by hand)
    uint32_t seed = 88;
    TapeHead heads[tapeHeads];
    TapeThing things[tapeThings];
    TapePath path;           // (of the things, made with the settings)
    TapeFloor floor;
    TapeFlick flick[tapeFlicks]; // what a hand did to the marbles, and when: laps since the recording
    int flicks = 0;
    AirSettings air;        // loudspeakers and microphones round it (TapeAir.h; none: as if they were not there)
    std::shared_ptr<const WalkSet> walk; // who walks where (TapeWalk.h)
    NightSettings night;    // A very long goodnight (TapeNight.h)
};

// What a place sounds of: the recording itself, nothing, or what a head wrote over it here (TapeReel::mag). Bark and magnets
// write no sound, so a tape that only wears needs no second copy.
enum TapeFrom : uint32_t { TF_TAKE, TF_BLANK, TF_OWN };
struct TapeCell {
    float ox[2] = { 1, 1 };      // the oxide left, on each side of the tape
    float rough[2] = { 0, 0 };   // what the scraped face holds the head off by, in microns
    float pull[2] = { 1, 1 };    // what magnets have left of its level
    float dirt = 0, slip = 0;    // dirt, and how far this place has crept along the tape (frames)
    uint16_t weak[2] = { 0, 0 }; // how readily its oxide lets go, in 2000ths (the coating's own; 0: not asked yet)
    uint16_t crease = 0, wet = 0, print = 0, ripple = 0; int16_t tilt = 0; uint16_t rubbed = 0; // rubbed: how much of what it has lain against is printed on it. tilt: of the head that recorded it, in hundredths of a degree; in 65535ths: folded once; damp; the noise rusty iron printed; the waves of tin pressed into it
    uint32_t epoch : 30, from : 2;
    TapeCell() : epoch(0), from(TF_TAKE) {}
};

// A loop of tape: what was recorded, what is on it now, and the state of every place. In parts of 65536 frames, as a Take has
// them: the recording's parts are the saved take's own. Memory is made on the message thread (supply), a little ahead of the
// audio thread, which takes what it needs from `spare`.
struct TapeReel {
    static constexpr int partBits = 16, partCells = (1 << partBits) / tapeCell;
    static constexpr long partFrames = 1L << partBits, mask = partFrames - 1;
    using Page = std::shared_ptr<int16_t>;
    // null: no memory. all: room for the whole of it at once (else as it comes). (off the audio thread)
    static TapeReel* make(long frames, bool all = true);
    ~TapeReel();
    long n = 0, whole = 0;    // its length now; the recording's (shorter, its end hangs unused; longer, blank tape follows)
    int cells = 0;
    std::vector<int16_t*> take, mag, heard; // the recording, never worn; what heads wrote over it; what the head before heard, for a loss head
    std::vector<TapeCell*> cell;
    std::vector<uint8_t> sealed;            // (a part of the recording that is saved too: a layer goes on a copy)
    double steps = 0;         // its length in sixteenths (0: made by the clock)
    double wholeSteps = 0;    // and the recording's
    double speed = 19.05;     // the speed it was recorded at
    double travel = 0;        // how far it has run since it was recorded, in frames
    double pos = 0;           // the place at the path's start
    double phase = 0;         // the place there at the song's start, when it keeps to the bars
    double spun[tapeThings] = {}, swung[tapeThings] = {};
    TapeMotion motion;        // what rolls and pulls on it
    uint32_t seed = 88;
    bool full = false;        // recorded all round
    bool tilted = false;      // some of it on a tilted head
    float caked[tapeHeads][2] = {}; // the oxide on the heads it has run over, microns
    std::atomic<bool> dry { false };  // there was no more memory: the tape is blank from there
    std::atomic<unsigned> made { 0 }; // counts its takes and layers; saved: the last of them kept with the song (whoever saves it)
    unsigned saved = 0;
    // The whole reel is changed at once by a new epoch: a place of an earlier one is made what it should be when something
    // comes to it (TapeTable::touch). lazy says what: 0 blank and new, 1 blank and as worn as it was, 2 as recorded
    uint32_t epoch = 1, newAt = 1; // newAt: the last epoch that began unworn
    int lazy = 0;
    double gone = 0;          // the oxide lost, in cells of one side
    std::vector<float> goneIn; // (and by parts)
    // the length asked for, for TA_LENGTH
    long nextN = 0; double nextSteps = 0;
    // the reel as it is, for a save (its places not come to yet, as they will be)
    TapeCell cellNow(int c) const;
    float now(long frame, int ch) const;
    int16_t* at(std::vector<int16_t*>& v, long f) const { int16_t* p = v[size_t(f >> partBits)]; return p ? p + 2 * (f & mask) : nullptr; }
    const int16_t* sound(const TapeCell& q, long f) const { // where frame f of a place is kept (null: silent)
        const auto& v = q.from == TF_OWN ? mag : take;
        const int16_t* p = q.from == TF_BLANK ? nullptr : v[size_t(f >> partBits)];
        return p ? p + 2 * (f & mask) : nullptr;
    }
    static int cellsOf(long frames) { return int(std::max(4L, frames / tapeCell)); }
    bool room(long frames);                      // cells for a tape this long. (off the audio thread)
    bool supply();                               // spare parts for the audio thread. False: there is no more memory
    void share(size_t k, Page p) { own[p.get()] = p; take[k] = p.get(); sealed[k] = 1; }
    void lend(size_t k, Page p) { own[p.get()] = p; mag[k] = p.get(); }
    Page page(const int16_t* p) const { const auto it = own.find(p); return it != own.end() ? it->second : Page(); }
    int16_t* part(bool clean);                   // (the audio thread: one of them. clean: silent)
    void rest(int16_t* p) { if (p) idle.push_back(p); }
    // The splice: what came just before the recording's start goes under its end, so the end runs on into the start.
    // A long cut (`cut` frames) carries a held sound over without a seam; a short one keeps a beat sharp.
    static constexpr long spliceMost = 1 << 17;
    static long spliceFrames(long n, long cut) { return std::max(2L, std::min({ n / 4, cut, spliceMost })); }
    void join(const float* before, long frames); // before: `frames` stereo frames, ending where the recording began
    void fresh() { newAt = ++epoch; lazy = 2; gone = 0; std::fill(goneIn.begin(), goneIn.end(), 0.f); } // unworn, as recorded
    float weakness(int c, int ch) const;
private:
    static constexpr int spares = 12; // (8 s ahead at 48 kHz)
    std::atomic<int16_t*> spare[spares] = {};
    std::vector<int16_t*> idle;       // (the audio thread's own: parts it has done with)
    std::unordered_map<const int16_t*, Page> own;
};

struct TapeStatus {
    int state = TS_EMPTY;
    long frames = 0, whole = 0;
    double steps = 0, laps = 0, speed = 0; // speed: as it moves now, cm/s
    double pos = 0;
    float done = 0, input = 0, peak = 0, left = 1, later = 0; // left: the oxide left of all there was
    float heads[tapeHeads] = {}, headAt[tapeHeads] = {}, turns[tapeThings] = {}, swings[tapeThings] = {}, taking[tapeThings] = {};
    float moves[tapeThings][4] = {}; // a marble: x, y, how far it has rolled, how fast; another mover: the tape on, taken up, its phase, its stroke
    float rubbing[tapeRubs] = {}, rubs[tapeRubs] = {}; int rubN = 0; float sways[tapeHung] = {}; int hungN = 0; // tape against tape: what comes off, and how far they are held
    float knocks[tapeKnocks][3] = {}; // places where the tape swings: at, on, taken up
    float melt[tapeThings] = {};
    float works[tapeHeads][4] = {}; // a head's caked oxide on each side (microns), how far off the tape it is thrown, its oscillator
    double flicked = 0, floor = 0, leans = 0; // the flicks done; how long the floor has rocked
    float speakers[airSpeakers] = {}, mics[airMics] = {}; // the peaks in the air
    int walkers = 0;
    float walk[walkSlots][5] = {}; // who is not at home: which, where it is, the way it faces, 2 if it walks
    NightStatus night;
    bool dub = false, dry = false;
};

class TapeTable {
public:
    struct Ctx {
        bool playing = false;
        double p0 = 0, sps = 1; // the song's place at the block's first sample (sixteenths), samples a sixteenth
        int n = 0;
        double sr = 48000;
        uint64_t at = 0;              // the block's first sample, counted from when the engine began
        const TapeWind* wind = nullptr; // a Table has it standing on it: the air there, and the knocks
    };
    void prepare(double sr, int maxBlock); // (off the audio thread)
    // RECORD, LOAD and ARM hand a reel over; the one before is done with once current() is the new one
    void act(int a, TapeReel* r = nullptr, double x = 0); // x: LATER's laps; how far a hand pulls the tape (ROCK), cm along the path
    void play(const Ctx& c, const TableSettings& s, float* outL, float* outR); // added in
    void record(const Ctx& c, const TableSettings& s, const float* inL, const float* inR);
    void status(TapeStatus& out) const;
    const TapeReel* current() const { return reel; }
    std::atomic<TapeReel*> holds { nullptr }, waits { nullptr }; // (what the audio thread still has)
    bool active() const { return reel != nullptr || next != nullptr || air.busy(); }
    // the tape in `bins` parts of 5 bytes: oxide left and right, roughness, dirt, level (0..255)
    void map(int bins, uint8_t* out, double from = 0, double to = 1, bool video = false) const; // (of the reel from one place to another, 0..1)
    // the height of a bark round its log, 0..1, `side` 0 or 1
    static float bark(int kind, double turn, int side);
    static double lossFrames(double microns, double speed, double sr) { return microns * 1e-4 / speed * sr; } // a gap, in frames of tape

private:
    static constexpr int R = 32, tauSteps = 96, margin = 4096, fadeN = 480;
    static constexpr uint32_t pre = uint32_t(TapeReel::spliceMost);
    static constexpr double tauMost = 12;
    float kern[tauSteps][R + 1] = {};
    double sr = 48000;
    int maxBlock = 0;
    TapeReel* reel = nullptr;
    TapeReel* next = nullptr;
    int state = TS_EMPTY;
    bool dub = false, wasPlaying = false, aligned = false;
    float dubGain = 0;
    long recPlace = 0, recLeft = 0; // the capture: the place it writes next (from 0), the frames to go
    long cutN = 0;                                // the splice, in frames
    double cutAb = 0, cutAa = 0, cutBb = 0;       // how far the two sounds in it agree, as it goes
    int recFrom = -1;                             // the sample of this block it begins at
    double edgeLeft = 0;                          // while the recording's first edge has not been round
    int dip = 0, after = -1;     // the heads down, an act, and up again
    double rate = 0, motor = 0;  // motor: how fast it turns, 1 its own speed, -1 that backwards
    int sense = 1;               // which way it is asked to run
    bool about = false, crossed = false, settle = false; // it is turning about; it has come through nothing; it is to find the song's beat
    double gather = 0, gone = 0, rose = 0; // (how quickly it comes up to speed after, how far it has, and from where)
    bool hand = false, letgo = false; double handLeft = 0; // a hand on the tape, and how far it has still to pull it (frames)
    std::vector<int8_t> ways;    // (which way it ran at each sample of the block)
    int listens = -1;            // the head a loss head listens back to
    double laterLaps = 0, lateFrom = 0;
    bool passed = false, rephase = false;
    double ahead = 0;            // the frames of tape still to go by unheard (LATER)
    long keepsHeard = 0;         // how much of what a head heard is kept for the loss head after it
    std::vector<float> none, off; // (nothing in, and what is not heard, while it runs on)
    float inPk = 0, outPk = 0, level = 0;
    static constexpr long behind = 48;
    static constexpr int hurry = 256; // LATER: frames of tape a sample, when no head writes; else `blocks` of it a block
    static constexpr int blocks = 8;
    std::vector<float> ring, lap, fbL, fbR; // the input's last `pre` frames, those before a capture; the table's own sound this block
    uint32_t ringAt = 0;
    std::vector<double> stood[tapeHeads]; // where each head stood at each sample
    double stoodWas[tapeHeads] = {};
    bool stoodOk[tapeHeads] = {};
    float dc[2][2] = {}, inWas[2] = {};
    double sps = 6000; // samples a sixteenth, as the song has it now
    double turnsOf(const TapeThing& g, double sps) const;
    TapeAir air;
    TapeWalk walk;
    TapeNight night;
    TapeNight::SampleIn lastNightIn;
    std::vector<float> airL, airR, knockBuf, levelBuf;
    std::vector<double> travelBuf;
    bool nightWound = false, nightClock = false;
    uint64_t nightSample = 0;
    double nightP0 = 0;
    float away[tapeHeads] = {}; // how far each head stands from its place
    bool aired = false; // the microphones have something for this block's record head
    void breathe(const Ctx& c, const TableSettings& s, bool on, float* outL, float* outR, int sliceOff = 0);
    struct Reader {
        long base = -1; // the place of v[1]
        float v[4][2] = {}, air[4][2] = {}; // the signal, and the hiss and ticks beside it
        TapeHeadView view;                  // the tape round it as a head out of order hears it
    };
    struct HeadRt {
        double at = 0, oldU = 0; // oldU: the place it fades from
        bool placed = false;
        Reader now, old;
        int fade = 0;
        long run = 0; // the places read one after another (a head a loss head listens back to)
        TapeHeadWorks works;
        int passed = -1; // the patch it was over
        float up = 1, gl = 0, gr = 0, pk = 0, lift = 0, rec = 0, moves = 0;
        double was = 0;
        bool moved = false;
        float sh[4] = {}, slack = 0, lp[2] = {}, thin = 0; // how far on the tape is here, at the last four steps of the motion (frames)
    } H[tapeHeads];
    struct ThingRt { double at = 0; bool placed = false; long cell = -1; float press = 0, took = 0, pull = 0, shift = 0; } Th[tapeThings + tapeMore]; // (and a log's second meeting)
    struct RubRt { long a = -1, b = -1; float shiftA = 0, shiftB = 0, took = 0; } Rb[tapeRubs];
    static constexpr int every = 16; // samples a step of the motion
    int stepAt = 0;
    float whine[3] = {}, whineTo[3] = {}; // (glass, tin, tape on tape)
    double whineAt = 0, chafeAt = 0; int chafing = -1, airs = 0; float chafeHz = 1600;
    float whineHz = 1200;
    int glassy = -1, tinny = -1;

    struct Bed;
    struct Mirror;
    TapeCell& touch(int c);
    int16_t* write(int c, long i); // a place of the tape made ready to be written: its frame i (null: no memory for it)
    void turned(const TableSettings& s, int to); // the tape goes the other way from here
    void listen(const TableSettings& s);
    int way() const { return reel && reel->motion.way < 0 ? -1 : 1; }
    double drive(const Ctx& c, const TableSettings& s, int i, double r0, double steps, bool turning, bool capturing); // the motor and the hand: how far it runs in this sample
    void loose(HeadRt& h, double u) { h.old = h.now; h.now = Reader {}; h.oldU = u; h.fade = h.old.base >= 0 ? fadeN : 0; h.run = 0; }
    void later(const TableSettings& s, long frames, double r); // the tape runs on, seen only by what wears it
    void motion(const Ctx& c, const TableSettings& s, double dt, double cm, double song, bool heads, int i = 0); // (i: the sample of the block)
    void meet(const TableSettings& s); // the second meetings
    void past(const TableSettings& s, int k, bool wears, bool stands); // thing k: the places that went by it
    void rubbed(const TableSettings& s, bool wears); // the places where the tape lies on itself
    void rubOne(const TableSettings& s, int i, int a, int b);
    void turn(const Ctx& c, const TableSettings& s, float* outL, float* outR, bool heard, int sliceOff = 0, bool startedBlock = false);
    void put(const Ctx& c, const TableSettings& s, const float* inL, const float* inR);
    float seam(long i) const;
    void keepHeard(long i);
    int cellOf(long i) const { const int c = int(i / tapeCell); return c < reel->cells ? c : reel->cells - 1; }
    void fill(int h, Reader& r, int slot, long place, const TableSettings& s, int before, bool ghost);
    void readAt(int h, Reader& r, double w, const TableSettings& s, int before, bool ghost, float& l, float& rr);
    void wear(const TableSettings& s, int slot, long c);
    void begin(int i, const TableSettings& s);
    void jump(double to);
    void take(TapeReel* r); // the reel on the table is this one now
    static int first(const TableSettings& s) { for (int h = 0; h < tapeHeads; ++h) if (s.heads[h].kind == TH_PLAY) return h; return -1; }
    float slipAt(double u) const;
};

} // namespace s88
