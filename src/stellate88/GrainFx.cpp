// GRANULAR (docs/STELLATE88.md 71.1; FxLib.h): a track scattered into grains of its own last four seconds. The track
// (and what FEEDBACK returns) is written round a stereo ring; grains (Grains.h: their window, their stream, their pile's
// loudness) are begun DENSITY times a second, each reading the ring from POSITION back, at PITCH, for SIZE. SPREAD
// leaves their starts, their places and their sides to chance. FREEZE stops the writing: the grains go on reading what
// is there for as long as it holds. After the published accounts of granular synthesis on a live input.
//
// With SPREAD 0 and PITCH at none, two or more grains deep, the windows add to one and it is a clean delay of POSITION:
// everything it does to the sound is what the knobs ask for. A grain is kept clear of the place being written (it would
// read across the join of new and old), started further back if its pitch would carry it there. Seeded dice (FxCtx).
#include "FxLib.h"
#include "Grains.h"
#include <algorithm>
#include <cmath>
#include <vector>

namespace s88 {
namespace fxl {

namespace {
inline double u01(float p) { return double(clampf(p, 0, 100)) / 100; }
constexpr double HELD = 4;    // seconds of the track kept
constexpr int MAXG = 28;
constexpr double DEEP = 16;   // grains at once DENSITY may ask for (chance piles some more on)
constexpr float EDGE = 1.f / 64; // a grain's fade by the write head

class Granular final : public Fx {
public:
    void prepare(double rate) override {
        sr = rate;
        size = int(HELD * sr) + 16;
        ring.assign(size_t(size) * 2, 0.f);
        rampK = float(1 / (0.005 * sr));
        hpK = float(1 - s88m::exp(-2 * 3.14159265358979323846 * 60 / sr));
        glide = float(1 - s88m::exp(-1 / (0.03 * sr)));
        reset();
    }
    void reset() override {
        std::fill(ring.begin(), ring.end(), 0.f);
        for (Grain& g : cloud) g.len = 0;
        w = 0; live = 0; wait = 0; rec = 1; seeded = false; fresh = true;
        back[0] = back[1] = low[0] = low[1] = 0;
    }
    void process(const float p[4], float* xl, float* xr, float* yl, float* yr, int n, const FxCtx& c) override {
        if (!seeded) { dice.s = (c.seed * 2654435761u) | 1; seeded = true; }
        const double place = granularBack(p[0], sr), len = granularSize(p[1], sr);
        const double every = std::min(granularRate(p[2]) / sr, DEEP / len); // (grains a sample)
        const int semis = int(std::lround((clampf(p[3], 0, 100) - 50) * 0.48f));
        const double step = semis == 0 ? 1.0 : s88m::exp2(semis / 12.0);
        const float spread = float(u01(p[4])), fb = 0.95f * float(u01(p[5]));
        const bool frozen = p[6] >= 0.5f;
        const float loose = semis != 0 || frozen ? 1.f : std::min(1.f, spread * 4);
        const float over = float(len * every);
        const float want = grain::level(over * WIN.mean(), over * WIN.power(), loose);
        if (fresh) { gain = want; fbNow = fb; fresh = false; }
        for (int j = 0; j < n; ++j) {
            gain += (want - gain) * glide;
            fbNow += (fb - fbNow) * glide;
            // write, or let the last few milliseconds fade and stand still
            rec = frozen ? std::max(0.f, rec - rampK) : std::min(1.f, rec + rampK);
            const bool moving = rec > 0;
            if (moving) {
                ring[size_t(2 * w)] = (xl[j] + fbNow * back[0]) * rec;
                ring[size_t(2 * w + 1)] = (xr[j] + fbNow * back[1]) * rec;
                if (++w >= size) w = 0;
            }
            wait -= every;
            if (wait <= 0) {
                begin(place, len, step, spread, frozen);
                wait += grain::wait(spread, dice);
                if (wait <= 0) wait = 1e-6; // (one a sample at most)
            }
            float l = 0, r = 0;
            const double go = moving ? 1 : 0;
            for (int k = 0, left = live; k < MAXG && left > 0; ++k) {
                Grain& g = cloud[k];
                if (g.len <= 0) continue;
                --left; // (counted down apart from `live`: one that ends here must not hide the last)
                g.d += go;
                const double at = double(w) - g.d + (g.d > double(w) ? double(size) : 0.0);
                const int i = int(at);
                const float f = float(at - double(i));
                const float x = g.t * g.inv;
                float e = x < 0.5f ? grain::rise(x * 2) : grain::rise(2 - x * 2);
                const float room = float(std::min(g.d - 3, double(size - 4) - g.d)) * EDGE;
                if (room < 1) e *= room > 0 ? room : 0.f;
                const float *a, *b, *cc, *d;
                if (i >= 1 && i + 2 < size) { a = &ring[size_t(2 * i - 2)]; b = a + 2; cc = a + 4; d = a + 6; }
                else {
                    const auto q = [&](int z) { return &ring[size_t(2 * (z < 0 ? z + size : z >= size ? z - size : z))]; };
                    a = q(i - 1); b = q(i); cc = q(i + 1); d = q(i + 2);
                }
                l += grain::cubic(a[0], b[0], cc[0], d[0], f) * e * g.l;
                r += grain::cubic(a[1], b[1], cc[1], d[1], f) * e * g.r;
                g.d -= g.step;
                g.t += 1;
                if (g.t >= float(g.len)) { g.len = 0; --live; }
            }
            l *= gain; r *= gain;
            yl[j] = l; yr[j] = r;
            const float out[2] = { l, r };
            for (int q = 0; q < 2; ++q) {
                low[q] += (out[q] - low[q]) * hpK;
                if (std::fabs(low[q]) < 1e-20f) low[q] = 0;
                back[q] = grain::bound(out[q] - low[q]); // (what FEEDBACK returns: bounded, its lows let go)
            }
        }
    }

private:
    struct Grain { double d, step; float t, inv, l, r; int len; }; // (d: how far behind the write head it reads, samples)
    void begin(double place, double len, double step, float spread, bool frozen) {
        int k = 0;
        while (k < MAXG && cloud[k].len > 0) ++k;
        if (k == MAXG) return; // (no room: this one is not heard)
        Grain& g = cloud[k];
        g.len = int(len);
        g.t = 0; g.inv = 1.f / float(g.len);
        g.step = step;
        double d = place;
        if (spread > 0) d += double(spread) * double(dice.uni()) * (0.05 * sr + 0.5 * place);
        // (at another pitch, evenly begun grains would meet the last at a steady turn of phase, and what is heard is moved
        // to the nearest multiple of their rate: a few milliseconds' chance each, and it is in tune)
        if (std::fabs(step - 1) > 1e-9) d += 0.02 * sr * double(dice.uni());
        // clear of the head for its whole length: what it gains on the head, all it reads once that stands still
        const double gains = (frozen ? step : std::max(0.0, step - 1)) * double(g.len);
        g.d = frozen ? d + gains : std::max(d, gains);
        const double last = double(size) - 80 - (frozen ? 0.0 : std::max(0.0, 1 - step) * double(g.len));
        g.d = std::clamp(g.d + CLEAR, 0.0, last);
        const float pan = spread > 0 ? spread * dice.bi() : 0.f;
        g.l = std::sqrt(1 - pan); g.r = std::sqrt(1 + pan);
        ++live;
    }
    static constexpr double CLEAR = 68; // (past a grain's fade by the head)
    const grain::Window WIN = grain::Window::of(0.5f);
    double sr = 48000, wait = 0;
    std::vector<float> ring;
    int size = 0, w = 0, live = 0;
    Grain cloud[MAXG] = {};
    kind::Rng dice;
    float rec = 1, rampK = 0, hpK = 0, glide = 0, gain = 1, fbNow = 0, back[2] = {}, low[2] = {};
    bool seeded = false, fresh = true;
};
} // namespace

double granularBack(float p, double sr) { return 3 * u01(p) * u01(p) * sr; }
double granularSize(float p, double sr) { return std::max(16.0, 0.01 * s88m::pow(60.0, u01(p)) * sr); }
double granularRate(float p) { return s88m::pow(200.0, u01(p)); }
std::unique_ptr<Fx> makeGranular() { return std::unique_ptr<Fx>(new Granular()); }

} // namespace fxl
} // namespace s88
