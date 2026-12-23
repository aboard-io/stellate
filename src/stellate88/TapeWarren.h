// THE TAPE WARREN (docs/TAPE-WARREN.md): one closed loop of tape strung round a table, past things that wear it. The tape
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
#include <algorithm>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <vector>

namespace s88 {

constexpr int tapeHeads = 4, tapeThings = 16;
constexpr double tapeSecsMost = 240; // the longest loop: 45 m at 19 cm/s. A reel takes 13 bytes a frame (150 MB at 48 kHz)
constexpr int tapeCell = 64;         // the frames that share one patch of oxide (a quarter of a millimetre at 19 cm/s)

enum TapeHeadKind { TH_OFF, TH_PLAY, TH_REC, TH_ERASE, TH_LOSS };
enum TapeThingKind { TT_NONE, TT_POST, TT_PINE, TT_BIRCH, TT_OAK, TT_MAGNET };
enum TapeState { TS_EMPTY, TS_ARMED, TS_REC, TS_PLAY };
enum TapeAct { TA_RECORD, TA_DUB, TA_ERASE, TA_RESTART, TA_CLEAR, TA_LOAD, TA_ARM, TA_COUNT };

struct TapeHead {
    int kind = TH_OFF;
    float at = 0, level = 1, pan = 0; // at: how far round the path, 0..1
};
struct TapeThing {
    int kind = TT_NONE;
    float at = 0;
    float press = 0.5f, rough = 0.5f; // bark: how hard it leans on the tape, how sharp it is
    float turn = 0, spin = 0;         // which side of the log faces the tape (turns), and its motor (turns a minute)
    float strength = 0.5f, dist = 1, period = 4, swing = 3; // a magnet: its pull, cm from the tape, seconds a swing, cm each way
};
struct WarrenSettings {
    bool on = false, run = true, always = true, hold = false; // always: it turns with the song stopped too
    bool bars = true;       // its length keeps to the song's bars; else it runs by its own speed
    float speed = 19.05f;   // cm a second
    float level = 1, keep = 1, feed = 0, hiss = 0.2f; // keep: what a record head leaves of what was there; feed: the table's own sound back in
    float cut = 0.033f;     // the splice's length, seconds
    float armAt = -1;       // the sixteenth of the song a take is made at, every time it is passed (-1: by hand)
    uint32_t seed = 88;
    TapeHead heads[tapeHeads];
    TapeThing things[tapeThings];
};

struct TapeCell {
    float ox[2] = { 1, 1 };      // the oxide left, on each side of the tape
    float rough[2] = { 0, 0 };   // what the scraped face holds the head off by, in microns
    float weak[2] = { 1, 1 };    // how readily its oxide lets go (the coating's own)
    float dirt = 0, slip = 0;    // dirt, and how far this place has crept along the tape (frames)
    uint32_t epoch = 0;
};

// a loop of tape: what was recorded, what is on it now, and the state of every place
struct TapeReel {
    static TapeReel* make(long frames); // null: no memory. (off the audio thread)
    ~TapeReel();
    long n = 0;
    int cells = 0;
    int16_t* take = nullptr;  // the recording, never worn
    int16_t* mag = nullptr;   // what is on the tape
    int16_t* heard = nullptr; // what the head before heard of each place, for a loss head
    TapeCell* cell = nullptr;
    double steps = 0;         // its length in sixteenths (0: made by the clock)
    double speed = 19.05;     // the speed it was recorded at
    long splice = 0;
    double travel = 0;        // how far it has run since it was recorded, in frames
    double pos = 0;           // the place at the path's start
    double spun[tapeThings] = {}, swung[tapeThings] = {};
    uint32_t seed = 88;
    bool full = false;        // recorded all round
    std::atomic<unsigned> made { 0 }; // counts its takes and layers; saved: the last of them kept with the song (whoever saves it)
    unsigned saved = 0;
    // The whole reel is changed at once by a new epoch: a place of an earlier one is made what it should be when something
    // comes to it (TapeWarren::touch). lazy says what: 0 blank and new, 1 blank and as worn as it was, 2 as recorded
    uint32_t epoch = 1;
    int lazy = 0;
    double gone = 0;          // the oxide lost, in cells of one side
    // the reel as it is, for a save (its places not come to yet, as they will be)
    TapeCell cellNow(int c) const;
    float now(long frame, int ch) const;
    // The splice: what came just before the recording's start goes under its end, so the end runs on into the start.
    // A long cut (`cut` frames) carries a held sound over without a seam; a short one keeps a beat sharp.
    static constexpr long spliceMost = 1 << 17;
    static long spliceFrames(long n, long cut) { return std::max(2L, std::min({ n / 4, cut, spliceMost })); }
    void join(const float* before, long frames); // before: `frames` stereo frames, ending where the recording began
    void fresh();                                // unworn, as recorded. (off the audio thread: all of it at once)
    static float weakness(uint32_t seed, int c, int cells, int ch);
};

struct TapeStatus {
    int state = TS_EMPTY;
    long frames = 0, splice = 0;
    double steps = 0, laps = 0, speed = 0; // speed: as it moves now, cm/s
    float pos = 0, done = 0, input = 0, peak = 0, left = 1; // left: the oxide left of all there was
    float heads[tapeHeads] = {}, turns[tapeThings] = {}, swings[tapeThings] = {}, taking[tapeThings] = {};
    bool dub = false;
};

class TapeWarren {
public:
    struct Ctx {
        bool playing = false;
        double p0 = 0, sps = 1; // the song's place at the block's first sample (sixteenths), samples a sixteenth
        int n = 0;
        double sr = 48000;
    };
    void prepare(double sr, int maxBlock); // (off the audio thread)
    // RECORD, LOAD and ARM hand a reel over; the one before is done with once current() is the new one
    void act(int a, TapeReel* r = nullptr);
    void play(const Ctx& c, const WarrenSettings& s, float* outL, float* outR); // added in
    void record(const Ctx& c, const WarrenSettings& s, const float* inL, const float* inR);
    void status(TapeStatus& out) const;
    const TapeReel* current() const { return reel; }
    std::atomic<TapeReel*> holds { nullptr }, waits { nullptr }; // (what the audio thread still has)
    bool active() const { return reel != nullptr || next != nullptr; }
    // the tape in `bins` parts of 5 bytes: oxide left and right, roughness, dirt, level (0..255)
    void map(int bins, uint8_t* out) const; // (of the whole reel, from its first frame)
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
    long recPlace = 0, recLeft = 0, recStart = 0; // the capture: the place it writes next, the frames to go, where it began
    long cutN = 0;                                // the splice, in frames
    double cutAb = 0, cutAa = 0, cutBb = 0;       // how far the two sounds in it agree, as it goes
    int recFrom = -1;                             // the sample of this block it begins at
    double edgeLeft = 0;                          // while the recording's first edge has not been round
    int dip = 0, after = -1;     // the heads down, an act, and up again
    double rate = 0, motor = 0, posOld = 0;
    float inPk = 0, outPk = 0, level = 0;
    static constexpr long behind = 48;
    std::vector<float> ring, lap, fbL, fbR; // the input's last `pre` frames, those before a capture; the table's own sound this block
    uint32_t ringAt = 0;
    std::vector<double> stood[tapeHeads]; // where each head stood at each sample
    double stoodWas[tapeHeads] = {};
    bool stoodOk[tapeHeads] = {};
    float dc[2][2] = {}, inWas[2] = {};
    struct Reader {
        long base = -1; // the place of v[1]
        float v[4][2] = {}, air[4][2] = {}; // the signal, and the hiss and ticks beside it
    };
    struct HeadRt {
        double at = 0;
        bool placed = false;
        Reader now, old;
        int fade = 0;
        long run = 0; // the places read one after another (a head a loss head listens back to)
        float up = 1, gl = 0, gr = 0, pk = 0, lift = 0, rec = 0, moves = 0;
        double was = 0;
        bool moved = false;
    } H[tapeHeads];
    struct ThingRt { double at = 0; bool placed = false; long cell = -1; float press = 0, took = 0, pull = 0; } Th[tapeThings];

    void touch(int c);
    int cellOf(long i) const { const int c = int(i / tapeCell); return c < reel->cells ? c : reel->cells - 1; }
    void fill(int h, Reader& r, int slot, long place, const WarrenSettings& s, int before, bool ghost);
    void readAt(int h, Reader& r, double w, const WarrenSettings& s, int before, bool ghost, float& l, float& rr);
    void wear(const WarrenSettings& s, int k, long c);
    void begin(int i, const WarrenSettings& s);
    void jump(double to);
    void take(TapeReel* r); // the reel on the table is this one now
    static int first(const WarrenSettings& s) { for (int h = 0; h < tapeHeads; ++h) if (s.heads[h].kind == TH_PLAY) return h; return -1; }
    float slipAt(double u) const;
};

} // namespace s88
