// THE TABLE itself, as the things on it see it (docs/TABLE.md): time, wind with shelter, knocks through the wood, and the
// loose bodies. A step is 16 samples; every step is taken in the same order, so a take is the same in blocks of any size.
#pragma once
#include "Dials.h"
#include "../TapeWind.h"

namespace s88 {
namespace tabletop {

// a thing as the song has it: where it stands, which way it looks, its dials as they are meant (not 0..100)
struct Put {
    const Kind* kind = nullptr;
    float x = 0, y = 0, turn = 0;
    float dial[MOST_DIALS] = {};
};

// the song's loop of tape for this block, for the one thing that is its box (Tape.h): what the heads play, and what is led to it
struct Reel {
    const float *l = nullptr, *r = nullptr;
    float *inL = nullptr, *inR = nullptr;
    TapeWind* wind = nullptr;
    uint64_t first = 0;              // the block's first sample, counted from when the engine began
    float peak = 0;
};

struct Knock { int due = 0, to = -1; float how = 0; int deep = 0; };

class World {
public:
    // ---- time
    double sr = 48000;
    float dt = float(STEP / 48000.);     // seconds a step takes
    long now = 0;                        // steps since the round began (or, with the song stopped, since it was)
    double pos16 = 0, inc16 = 0;         // the song's place at this step, and how far it goes in a sample. With the song
                                         // stopped it goes on by itself: what keeps to bars reads this
    bool running = false;                // the song is
    bool silent = false;                 // catching up: movement only, nobody is listening
    int note = -1;                       // the last note struck on the track
    int key = 0; uint32_t scale = 0xAB5; // the song's key and scale, for easy resting places
    uint32_t seed = 1;
    float cloth = 0;                     // 1: a cloth is on the table, and no knock goes through it

    // ---- who is there
    int things = 0;
    Put put[MOST_THINGS];
    Loose loose[MOST_LOOSE];

    // whose turn it is, and in play() how far into the step's 16 samples the sound has got
    int self = 0, into = 0;
    const Put& me() const { return put[self]; }
    float dial(int k) const { return put[self].dial[k]; }

    // the same number for the same place in the same song, whoever asks and whenever. 0..1
    float dice(uint32_t n) const { return some(seed * 7919u + uint32_t(self) * 104729u + n); }
    static float some(uint32_t x) {
        x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16;
        return float(x >> 8) * (1.f / 16777216.f);
    }
    // -1..1, going smoothly from one of its places to the next
    float drift(uint32_t what, double t) const {
        const double f = std::floor(t);
        const float a = dice(what + uint32_t(int64_t(f) & 0xffff)), b = dice(what + uint32_t((int64_t(f) + 1) & 0xffff));
        const float u = float(t - f), w = u * u * (3 - 2 * u);
        return (a + (b - a) * w) * 2 - 1;
    }

    // ---- air: the wind at a place, from everything that blows, less what stands between. for_: whose own body does not
    //      shelter it. Slow eddies come off whatever stands in it, seen by whoever asks through drift()
    Vec wind(Vec p, int for_ = -1) {
        const int was = self;
        Vec sum;
        for (int i = 0; i < things; ++i) {
            if (!thing[i] || i == for_) continue;
            self = i;
            Vec w = thing[i]->blows(*this, { p.x - put[i].x, p.y - put[i].y, p.z });
            if (dot(w, w) < 1) continue;
            float open = 1;
            for (int j = 0; j < things; ++j) if (j != i && j != for_ && put[j].kind) open *= 1 - 0.8f * covers(i, p, j);
            sum = sum + w * open;
        }
        self = was;
        return sum;
    }

    // ---- wood: a blow on the table where the thing stands. The rest feel it, later and less the farther off they are,
    //      and each time it is passed on it is halved. Three times is the end of it
    void knock(float how, int passed = 0) { knockAt(me().x, me().y, how, self, passed); }
    void knockAt(float x, float y, float how, int from, int passed = 0) {
        how = std::min(how, 1.f) * (1 - cloth) * (passed ? 0.5f : 1.f);
        if (passed >= 3 || how < 0.004f) return;
        thump += how;
        for (int i = 0; i < things; ++i) {
            if (i == from || !thing[i]) continue;
            const float d = std::sqrt((put[i].x - x) * (put[i].x - x) + (put[i].y - y) * (put[i].y - y));
            const float felt = how * s88m::exp(-d / 70);
            if (felt < 0.004f || nKnocks >= MOST_KNOCKS) continue;
            knocks[nKnocks++] = { 1 + int(d / 60000 / dt), i, felt, passed + 1 }; // (600 m a second)
        }
    }
    int deep = 0;                        // how often the knock now being told of was passed on: knock(how, w.deep)

    // ---- water: so many grams of it, come down at a place on the table. Whatever stands there gets it, and not what pours.
    //      false if it only wets the table
    bool pour(float x, float y, float grams) {
        const int was = self;
        bool met = false;
        for (int i = 0; i < things && !met; ++i) {
            if (i == was || !thing[i]) continue;
            const float r = 0.5f * std::max(put[i].kind->w, put[i].kind->d), dx = put[i].x - x, dy = put[i].y - y;
            if (dx * dx + dy * dy > r * r) continue;
            self = i;
            thing[i]->wetted(*this, grams);
            met = true;
        }
        self = was;
        return met;
    }

    // ---- what falls: gives it away for good. False where sixteen are already loose
    bool letGo(const Loose& b) {
        for (Loose& q : loose) if (!q.on) { q = b; q.on = 1; q.from = self; q.still = 0; return true; }
        return false;
    }
    // and takes back the one it let go
    bool takeBack(Loose& b) {
        for (Loose& q : loose) if (q.on && q.from == self) { b = q; q.on = 0; return true; }
        return false;
    }

    // ---- a hit that can be printed as a note
    // when: samples into this step
    void hit(int note_, float how, float when = 0) {
        if (silent || nHits >= MOST_HITS) return;
        hits[nHits++] = { self, note_, std::clamp(how, 0.f, 1.f), pos16 + double(when) * inc16 };
    }

    // ---- the table's own, below here
    const Reel* reel = nullptr;      // null where the song has no tape, or nobody is listening
    int reelAt = 0;                  // how far into the block this is
    void toTape(Vec wind_, float shake) { if (reel && !silent) reel->wind->put(reel->first + uint64_t(reelAt), wind_.x, wind_.y, shake); }
    static constexpr int MOST_KNOCKS = 64, MOST_HITS = 32;
    struct Hit { int thing, note; float how; double pos16; } hits[MOST_HITS];
    Knock knocks[MOST_KNOCKS];
    int nKnocks = 0, nHits = 0;
    float thump = 0;
    Thing* thing[MOST_THINGS] = {};

private:
    // how much of the way from thing i to p goes through thing j: 0 none, 1 through its middle
    float covers(int i, Vec p, int j) const {
        const Put &a = put[i], &b = put[j];
        if (p.z > b.kind->h + 6) return 0;
        const float r = 0.5f * std::min(b.kind->w, b.kind->d), dx = p.x - a.x, dy = p.y - a.y, l2 = dx * dx + dy * dy;
        if (l2 < 1) return 0;
        const float f = ((b.x - a.x) * dx + (b.y - a.y) * dy) / l2;
        if (f <= 0.02f || f >= 0.98f) return 0;
        const float ox = a.x + f * dx - b.x, oy = a.y + f * dy - b.y;
        return std::clamp(1.5f - std::sqrt(ox * ox + oy * oy) / std::max(1.f, r), 0.f, 1.f);
    }
};

} // namespace tabletop
} // namespace s88
