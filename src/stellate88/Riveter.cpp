#include "Riveter.h"
#include "Maths.h"
#include "Tempo.h"
#include <cmath>
#include <cstring>

namespace s88::riveter {
float unset(int q) {
    constexpr float start[] = { 50, 0, 100, 0, 0, 0, 24, 57, 10, 0, 25, 100,
        19, 70, 25, 100, 50, 0, 38, 43, 80, 100, 50, 0, 56, 25, 40, 100, 50, 0 };
    constexpr float silent[] = { 50, 0, 50, 100, 50, 0 };
    return q < 0 || q >= count ? 0 : q < FIRST + 3 * EACH ? start[q] : silent[(q - FIRST) % EACH];
}

namespace {
constexpr double seconds = 16, extra = .21; // room beyond the last tap for a backwards splice
constexpr double spread[] = { .0073, .0113, .0179, .0263 };
int history(double sr) { return int(std::ceil((seconds + extra) * sr)) + 16; }
float clean(float a) { return std::fabs(a) > 1e-18f && std::fabs(a) < 1e6f ? a : 0.f; }
float ease(float u) { return u * u * (3 - 2 * u); }
struct Pair {
    float l = 0, r = 0;
    Pair operator+(Pair b) const { return { l + b.l, r + b.r }; }
    Pair operator*(float x) const { return { l * x, r * x }; }
    float peak() const { return std::max(std::fabs(l), std::fabs(r)); }
    Pair quiet() const { return { clean(l), clean(r) }; }
};
Pair blend(Pair a, Pair b, float u) { return a * (1 - u) + b * u; }
struct Glide {
    float now = 0, to = 0;
    void aim(float v, bool first) { to = v; if (first) now = v; }
    float next(float k) {
        if (now != to) {
            const float step = now + k * (to - now);
            now = step == now || std::fabs(to - now) < 1e-5f ? to : step;
        }
        return now;
    }
};

// Only one write per sample. Reset forgets where the line was written, without clearing megabytes.
struct Line {
    std::vector<Pair> data;
    int n = 0, w = 0, valid = 0;
    void write(Pair v) {
        data[size_t(w)] = v;
        if (++w == n) w = 0;
        if (valid < n) ++valid;
    }
    Pair read(int back) const {
        if (back > valid || back <= 0) return {};
        return data[size_t(w >= back ? w - back : w - back + n)];
    }
    Pair at(double d, bool up) const {
        const int i = int(d);
        const float f = float(d - i);
        if (!up) return f == 0 ? read(i) : blend(read(i), read(i + 1), f);
        // Half-band interpolation for upward shifts. The read head has at least eight samples in hand.
        const auto low = [&](int k) {
            const auto both = [&](int j) { return read(k - j) + read(k + j); };
            return read(k) * .5f + both(1) * .306f + both(3) * -.072f + both(5) * .018f + both(7) * -.002f;
        };
        return f == 0 ? low(i) : blend(low(i), low(i + 1), f);
    }
};

// A pitch head runs at a signed speed. When it runs out of line, join it to a second
// piece across 8 ms. Forwards, match the wave before the join, first coarsely, then
// to a sample. Both channels always jump together. Backwards, overlap longer slices.
struct Head {
    double delay = 0, speed = 1, offset = 0, old = 0;
    int left = 0;
    double match(const Line& line, double sr, int from) const {
        const int stride = std::max(1, int(sr / 6000)), a = int(delay + offset);
        int best = from;
        double score = -2;
        auto tryAt = [&](int j) {
            double xx = 1e-16, yy = 1e-16, xy = 0;
            for (int k = 0; k < 48; ++k) {
                const Pair x = line.read(a + k * stride), y = line.read(int(delay) + j + k * stride);
                xx += double(x.l) * x.l + double(x.r) * x.r;
                yy += double(y.l) * y.l + double(y.r) * y.r;
                xy += double(x.l) * y.l + double(x.r) * y.r;
            }
            const double s = xy / std::sqrt(xx * yy);
            if (s > score) { score = s; best = j; }
        };
        for (int j = 0; j < 108; ++j) tryAt(from + stride * j);
        const int near = best;
        for (int j = near - stride; j <= near + stride; ++j) tryAt(j);
        return best + offset - std::floor(offset);
    }
    Pair run(const Line& line, double sr, int fade) {
        if (speed == 1) return line.at(delay, false);
        const double step = 1 - speed;
        const bool up = speed > 1;
        if (!left && (up ? offset < fade + 9 : offset >= (speed < 0 ? .18 : .046) * sr)) {
            old = offset;
            offset = speed < 0 ? 0 : match(line, sr, int((up ? .031 : .003) * sr));
            left = fade;
        }
        Pair x = line.at(delay + offset, up);
        if (left) {
            x = blend(x, line.at(delay + old, up), ease(float(left) / float(fade)));
            old += step; --left;
        }
        offset += step;
        return x;
    }
};
struct Tap {
    Head current, prior;
    double delay = 0, speed = 1;
    int left = 0;
    Glide level, pan, filter, send;
    Pair low;
    float lamp = 0;
    void start(double sr) {
        current = { delay, speed, speed > 1 ? std::round(.04 * sr) : 0 };
        left = 0;
    }
    Pair read(const Line& line, double sr, int fade, int splice, bool tape, float glide) {
        if (!left && (current.speed != speed || (!tape && current.delay != delay))) {
            // Never retarget a head in a fade. Repeated drags coalesce at the next join.
            prior = current;
            if (current.speed != speed) start(sr);
            else current.delay = delay;
            left = fade;
        }
        if (tape && !left) {
            const double d = delay - current.delay;
            current.delay += std::fabs(d) < .001 ? d : d * glide;
        }
        Pair x = current.run(line, sr, splice);
        if (left) {
            x = blend(x, prior.run(line, sr, splice), ease(float(left) / float(fade)));
            --left;
        }
        return x;
    }
};
struct Scatter {
    int begin = 0, n = 0, pos = 0, valid = 0;
    Pair run(Line& line, Pair x) {
        Pair& cell = line.data[size_t(begin + pos)];
        const Pair delayed = valid < n ? Pair{} : cell;
        cell = (x + delayed * .68f).quiet();
        const Pair y = delayed + cell * -.68f;
        if (++pos == n) pos = 0;
        if (valid < n) ++valid;
        return y;
    }
};

class Riveter final : public fxl::Fx {
    Line line;
    Tap taps[TAPS];
    Scatter wash[4];
    Glide feedback, tone, drive, diffuse, duck, width;
    Pair loop;
    double sr = 48000, bpm = 0;
    SongGrid grid;
    int fade = 0, splice = 0, silent = 0;
    float last[count] = {}, glide = 0, tapeSpeed = 0, release = 0, envelope = 0;
    bool tape = false, ready = false;

    void aim(const float* p, const FxCtx& c) {
        const SongGrid g = c.grid ? *c.grid : SongGrid{};
        const double tempo = bpmIn(c.bpm);
        if (ready && tempo == bpm && g.bar == grid.bar && g.swing == grid.swing && g.shuffle == grid.shuffle &&
            g.swingDiv == grid.swingDiv && !std::memcmp(last, p, sizeof last)) return;
        if (!line.valid) ready = false;
        grid = g; bpm = tempo;
        std::copy_n(p, count, last);
        const auto unit = [&](int k) { return p[k] > 0 ? std::min(1., double(p[k]) * .01) : 0.; };
        const auto pick = [&](int k, int end) { return int(std::round(unit(k) * end)); };
        const auto pole = [&](double hz) { return float(1 - s88m::exp(-6.283185307 * hz / sr)); };
        const int length = pick(LENGTH, 6), snap = pick(GRID, 3), source = pick(FROM, 15);
        const double steps = length < 3 ? 4 * (length + 1) : (length - 2) * g.bar;
        const double span = beatFits(steps * 15 / bpm, seconds) * sr;
        const double gap[] = { 1./16, 1./24, 1.5/16, 0 };
        tape = pick(MOVE, 1);
        feedback.aim(float(.95 * unit(FEEDBACK)), !ready);
        tone.aim(pole(250 * s88m::pow(72., unit(TONE))), !ready);
        drive.aim(float(12 * unit(DRIVE)), !ready);
        diffuse.aim(float(unit(DIFFUSION)), !ready);
        duck.aim(float(unit(DUCK)), !ready);
        width.aim(float(unit(WIDTH)), !ready);
        for (int i = 0; i < TAPS; ++i) {
            Tap& t = taps[i];
            const int k = FIRST + i * EACH;
            double u = unit(k + TIME);
            if (gap[snap]) u = std::min(1., std::max(1., std::round(u / gap[snap])) * gap[snap]);
            if (pick(ORDER, 1)) u = std::min(1., 1 + gap[snap] - u);
            const double at = u * steps;
            if (snap != 1) u += unit(SWING) * (g.swayed(at) - at) / steps;
            t.delay = std::clamp(std::round(span * u), 1., sr * seconds);
            t.speed = (pick(k + PLAY, 1) ? -1 : 1) * s88m::exp2((pick(k + PITCH, 24) - 12) / 12.);
            const bool fresh = !ready || !t.level.now;
            if (fresh) { t.start(sr); t.low = {}; }
            t.level.aim(float(unit(k + LEVEL)), !ready);
            t.pan.aim(float(2 * unit(k + PAN) - 1), fresh);
            const double f = unit(k + FILTER);
            t.filter.aim(f >= 1 ? 1.f : pole(150 * s88m::pow(180., f)), fresh);
            t.send.aim(i == source ? 1.f : 0.f, !ready);
        }
        ready = true;
    }
public:
    void prepare(double rate) override {
        sr = rate;
        line.n = history(sr);
        int n = line.n;
        for (int i = 0; i < 4; ++i) {
            wash[i] = { n, int(std::round(sr * spread[i])) };
            n += wash[i].n;
        }
        line.data.resize(size_t(n));
        fade = int(.024 * sr); splice = int(.008 * sr);
        glide = float(1 - s88m::exp(-1 / (.004 * sr)));
        tapeSpeed = float(1 - s88m::exp(-1 / (.055 * sr)));
        release = float(s88m::exp(-1 / (.1 * sr)));
        reset();
    }
    void reset() override {
        ready = false; silent = line.w = line.valid = 0; loop = {}; envelope = 0;
        for (auto& t : taps) t = {};
        for (auto& a : wash) a.pos = a.valid = 0;
    }
    void missed() override { if (ready) reset(); }
    bool waiting() const override { return line.valid != 0; }
    int meters(float* out) const override {
        for (int i = 0; i < TAPS; ++i) out[i] = 100 * taps[i].lamp; // status rounds to tenths
        return TAPS;
    }
    void process(const float* p, float* xl, float* xr, float* yl, float* yr, int n, const FxCtx& c) override {
        aim(p, c);
        for (int j = 0; j < n; ++j) {
            const Pair dry = { clean(xl[j]), clean(xr[j]) };
            if (!line.valid && !dry.peak()) { yl[j] = yr[j] = 0; continue; }
            if (!ready) aim(p, c);
            envelope = std::max(dry.peak(), clean(envelope * release));
            Pair sum, back;
            float bound = 0;
            for (Tap& t : taps) {
                const float send = t.send.next(glide);
                t.lamp = clean(t.lamp * release);
                if (!t.level.now && !t.level.to) continue;
                const Pair x = t.read(line, sr, fade, splice, tape, tapeSpeed);
                t.low = blend(t.low, x, t.filter.next(glide)).quiet();
                const Pair y = t.low * t.level.next(glide);
                back = back + y * send;
                // Absolute coefficient sum of the half-band filter. Even while the
                // source moves, loop gain is at most Feedback for every waveform.
                const bool up = t.current.speed > 1 || (t.left && t.prior.speed > 1);
                bound += send * (up ? 1.296f : 1.f);
                const float pan = t.pan.next(glide);
                // Fold the far side across, retaining stereo at the centre.
                const float l = std::max(0.f, -pan), r = std::max(0.f, pan);
                const Pair out = { y.l * (1 - r) + y.r * l, y.r * (1 - l) + y.l * r };
                sum = sum + out;
                t.lamp = std::max(t.lamp, out.peak());
            }
            loop = blend(loop, back * (1 / std::max(1.f, bound)), tone.next(glide)).quiet();
            const float fb = feedback.next(glide), d = drive.next(glide);
            const auto bend = [&](float v) { return fb * v / std::sqrt(1 + d * v * v); };
            const auto limit = [](float v) { return std::clamp(clean(v), -2.f, 2.f); };
            const Pair written = { limit(dry.l + bend(loop.l)), limit(dry.r + bend(loop.r)) };
            line.write(written);
            Pair cloud = sum;
            for (auto& a : wash) cloud = a.run(line, cloud);
            sum = blend(sum, cloud, diffuse.next(glide));
            const float mid = (sum.l + sum.r) * .5f, side = (sum.l - sum.r) * .5f * width.next(glide);
            const float gain = 1 / (1 + 16 * duck.next(glide) * envelope);
            yl[j] = clean((mid + side) * gain); yr[j] = clean((mid - side) * gain);
            if (written.peak() > 1e-7f || sum.peak() > 1e-7f) silent = 0;
            else if (++silent > line.n) reset();
        }
    }
};
} // namespace
size_t bytes(double sr) {
    int n = history(sr);
    for (double t : spread) n += int(std::round(sr * t));
    return size_t(n) * sizeof(Pair);
}
} // namespace s88::riveter
namespace s88::fxl {
std::unique_ptr<Fx> makeRiveter() { return std::make_unique<riveter::Riveter>(); }
}
