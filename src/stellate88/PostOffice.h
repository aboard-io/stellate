// THE POST OFFICE (docs/POST-OFFICE.md): a delay whose every note is a letter. A note coming in is weighed (how loud
// it is beside the last few), addressed (its pitch beside the last few), put in one of eight by four pigeonholes and
// delivered on the song's sixteenths. Six things may go wrong, each with one cause in the sound; MISTAKES says how
// many of the causes are acted on. No dice and no clock but the song's place, so a take is the same in blocks of any
// size, live and exported. The memory is made in prepare(); process() takes none and no lock.
#pragma once
#include "FxLib.h"
#include <cstdint>
#include <vector>

namespace s88 {

// a note left next door (FxCtx::next): a key for the engine to press on another track, `in` samples from this block's
// first, and let go `len` samples later
struct PostedNote { int to = -1, note = 0, vel = 0; double in = 0, len = 0; };
struct PostedNotes {
    static constexpr int MOST = 8;
    int n = 0;
    PostedNote at[MOST];
    void add(const PostedNote& p) { if (n < MOST) at[n++] = p; }
};

namespace post {
enum Mistake { SAW, RETURN, NEXTDOOR, SNAIL, CLOSING, LOST, MISTAKES, NONE = -1 };
enum Act { BELL, PUT, MOVE, PUT_SNAIL, DO, ACTS }; // (what a hand does: holes as row * 8 + col)
constexpr int COLS = 8, ROWS = 4, LETTERS = 40, OUT = 24, FULL_SNAIL = 48;
constexpr double LOST_BARS = 64;
constexpr int SWITCHES = 7, KNOBS = SWITCHES + MISTAKES; // (its settings: the switches from the eighth)
const char* mistakeName(int id);
int mistakeIndex(const char* name); // -1: none of that name
double holeSteps(float round);     // how many sixteenths a hole is: 1, 2, 4 or 8
int holesFor(double weight, float sorting); // how many holes' wait a weight (0..1) is given

// what the page draws, copied whole at the end of a block
struct Report {
    bool on = false, shut = false, lost = false, snailOut = true;
    double now = 0, hole = 2;
    int n = 0;
    struct Item { int id = 0; double due = 0; int8_t row = 0, times = 0, flags = 0; float weight = 0, eaten = 0; } items[LETTERS];
    int snailRow = 3, snailCol = 0, ate = 0;
    float snailSize = 0;
    struct Doing { int what = NONE; double since = 0, length = 0; } frith, len;
    int weighed = 0;            // the last letter weighed: its number, when, its weight
    double weighedAt = -1e9, rungAt = -1e9;
    float weight = 0;
    int bar = 0;                // the bar the lost letter was posted in
    double quiet = 0;           // sixteenths since anything came in: the last collection is at 16
};
} // namespace post

class PostOffice final : public fxl::Fx {
public:
    void prepare(double rate) override;
    void reset() override;
    // p: ROUND, SORTING, AGAIN, STAMP, WEAR, MISTAKES, NEXT DOOR (0: off, else a track from 1), then a switch for each mistake
    void process(const float* p, float* xl, float* xr, float* yl, float* yr, int n, const FxCtx& c) override;
    void act(int what, int a, int b) override; // (the audio thread's, between blocks)
    const post::Report* report() const override { return &said; }
    bool waiting() const override { return busy || said.n > 0 || lostState == 2; } // (letters in the wall)

private:
    struct Letter {
        int id = 0;               // 0: nobody's
        int64_t from = 0, to = 0; // its place on the tape, in samples since the start; to: 0 while it is still being written
        double posted = 0, due = 0, began = 0, span = 0; // (began: when it first came in; span: how long it plays when turned round)
        float peak = 0, gain = 1, weight = 0, eaten = 0;
        int note = -1, row = 0, times = 0;
        bool back = false, sawn = false, door = false, last = false, bitten = false, byPost = false, bell = false;
    };
    struct Delivery {
        bool on = false, back = false, sawn = false, kept = false;
        int64_t at = 0, end = 0, from = 0;
        int age = 0, most = 0, fade = 0;
        double due = 0;
        float l = 0, r = 0, lp[2] = {}, k = 1, hp = 0, hk = 0, grit = 1, level = 1, thud = 0, thudPh = 0, fall = 0, saw = 1;
        uint32_t dust = 1;
    };

    void tick(const float* p, double t, const FxCtx& c, int i); // a sixteenth begins
    void begin(double t, const FxCtx& c, int i);                // a letter arrives
    void weigh(const float* p, double t);                       // and is on the scales 35 ms later
    void deliver(Letter& l, const float* p, double t);
    void scraps(double t);
    Letter* room();
    Letter* newest();
    Delivery* hands();
    void copy(double due, int row);
    bool allow(int id, bool his, const float* p, double t);     // is this cause acted on
    void start(int id, double t, double length);
    void turn(Letter& l, double t);
    void ends(int64_t at);
    void close(double t);
    void find(double t);
    void postSnail(double t);
    void soonest();
    double holeDue(int col, double t) const;
    // is it still on the tape, and will it be, so many sixteenths from now
    bool still(const Letter& l, double steps = 0) const { return double(written - l.from) + steps * sps < double(size) - sr; }
    void say(double t);

    double sr = 48000, sps = 6000, now = 0, expect = 0, hole = 2, next = 1e18;
    std::vector<int16_t> tape, keep;
    int64_t size = 0, written = 0;
    Letter letters[post::LETTERS], last;
    Delivery out[post::OUT];
    int number = 0;
    bool fresh = true, busy = false; // (busy: a delivery is out)
    int64_t lastTick = 0;
    // the ear
    float fast = 0, slow = 0, hiFast = 0, hiSlow = 0, was = 0;
    float kF = 0, kR = 0, kS = 0, kSr = 0, kL = 0, kT = 0, kH = 0.9f, gH = 1;
    int since = 0, weighing = 0, weighIn = 0, quietFor = 0;
    float open = 0; // (the peak of the letter being written)
    double loud = -20, lowNote = 60, highNote = 60;
    int heard = 0, today = 0; // (letters in all, and since the shutter last went up)
    double quietSince = 0;
    // the staff
    float credit[post::MISTAKES] = {};
    int pend = post::NONE, forced = -1;
    post::Report::Doing frith, len;
    double frithFree = 0, lenFree = 0;
    bool shut = false, bellNote = false;
    // the snail
    int sRow = 3, sCol = 0, ate = 0, wants = 0; // (wants: the letter it is on its way to)
    int64_t meals[4] = {};
    int nMeals = 0;
    double snailBack = -1e9;
    // the letter behind the wall
    int lostState = 0; // 0 none yet, 1 fallen, 2 on its way
    double lostAt = 0, lostDue = 1e18, foundAt = -1e9;
    int64_t lostFrom = 0, kept = 0, keptMost = 0;
    int lostBar = 0;
    float lostGain = 1;
    // the bell
    float bellPh[3] = {}, bellAmp[3] = {}, bellInc[3] = {}, bellK[3] = {};
    double rungAt = -1e9;
    int bellAsk = 0;
    int lastId = 0; double lastAt = -1e9; float lastWeight = 0;
    int askDo = post::NONE, askPut = -1, askMove[2] = { -1, -1 };
    post::Report said;
};

} // namespace s88
