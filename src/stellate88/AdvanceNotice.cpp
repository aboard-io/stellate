// ADVANCE NOTICE, live, in C++ for the reasons in AdvanceNotice.h. A lossy codec spreads what it gets wrong evenly over a
// frame. A frame laid with a hit at its middle puts half of that before the hit, where there was nothing to hide it.
#include "AdvanceNotice.h"
#include "Model.h"
#include "Pdc.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace {
constexpr double TAU = 6.283185307179586;
constexpr int SHORTEST = 256, CHUNK = 96; // (a step of the work for each chunk of sound)
int slopeOf(int half) { return std::min(1024, half / 2 & ~1); }
int listening(double sr) { return 1024 + int(std::ceil(.036 * sr)); } // (how long after a hit it is known to be one)

// e^(i a), e^(i (a + d)), ... without a sine for each
struct Spin {
    double c, s, dc, ds;
    Spin(double angle, double each) : c(s88m::cos(angle)), s(s88m::sin(angle)), dc(s88m::cos(each)), ds(s88m::sin(each)) {}
    void go() { const double was = c; c = c * dc - s * ds; s = was * ds + s * dc; }
};
} // namespace

// ------------------------------------------------------------ how long, and how late
int notice::Tools::smooth(int half) {
    for (int n = half / 4; n > 1; --n) {
        int m = n;
        for (const int p : { 2, 3, 5, 7, 11 }) while (m % p == 0) m /= p;
        if (m == 1) return n * 4;
    }
    return 4;
}
int notice::Caster::ahead(int half) { return half / 2 + slopeOf(half) / 2; }
int notice::late(int lead, double sr) {
    // Every step has its chunk, and there is a third again for hits that come thick.
    return lead + std::max(Caster::ahead(lead), listening(sr)) + CHUNK * (Caster::steps(lead, sr) * 8 / 3 + 4);
}
int notice::lead(float early, double bpm, double sr) {
    double beats = std::clamp(double(early), 1.0, 64.0) / 16;
    for (;; beats /= 2) {
        const int half = Tools::smooth(std::max(64, 4 * int(std::lround(beats * 60 / std::max(BPM_MIN, bpm) * sr / 4))));
        if (late(half, sr) <= RING - 4096) return half;
    }
}

notice::Tools::Tools(int lead, double) : most(lead) {
    std::vector<int> want;
    for (int two = 64; two < lead; two *= 2)
        for (const int part : { 4, 5, 6, 7 })
            if (const int half = two * part; half >= SHORTEST && half < lead) want.push_back(half);
    want.push_back(lead);
    sizes.reserve(want.size());
    for (const int half : want) sizes.push_back({ half, FftPlan(half / 2) });
}
int notice::Tools::fit(int room) const {
    int best = 0;
    for (const Size& s : sizes) if (s.half <= room) best = s.half;
    return best;
}
const FftPlan* notice::Tools::plan(int half) const {
    for (const Size& s : sizes) if (s.half == half) return &s.fft;
    return nullptr;
}

// ------------------------------------------------------------ one shadow
notice::Caster::Caster(double rate) : sr(rate), wetHalf(Tools::smooth(4 * int(std::lround(rate * .012 / 4)))) {
    shortFft.init(wetHalf / 2);
    for (auto* v : { &u, &y, &wet }) v->assign(size_t(RING), 0.f);
    z.assign(size_t(RING), 0.0);
}
int notice::Caster::steps(int half, double rate) {
    const int wetHalf = Tools::smooth(4 * int(std::lround(rate * .012 / 4)));
    return 6 + (half / wetHalf + 2) / 4 + 1; // (one side)
}
void notice::Caster::begin(const Tools& t, int size, const How& h) {
    tools = &t;
    half = size;
    how = h;
    at = 0;
}

// 2 * half samples folded to half numbers, each half of the frame on itself
template <class Read> void notice::Caster::fold(int size, const Read& x) {
    const int q = size / 2;
    for (int i = 0; i < q; ++i) {
        u[size_t(i)] = float(-x(3 * q - 1 - i) - x(3 * q + i));
        u[size_t(q + i)] = float(x(i) - x(size - 1 - i));
    }
    for (int k = 0; k < q; ++k) {
        z[size_t(2 * k)] = double(u[size_t(2 * k)]);
        z[size_t(2 * k + 1)] = double(u[size_t(size - 1 - 2 * k)]);
    }
}
// The turn before the transform and after it: between them they make a cosine transform of a complex one
void notice::Caster::turn(int size, double scale) {
    const int q = size / 2;
    Spin w(TAU / 16 / size, TAU / 2 / size);
    for (int k = 0; k < q; ++k, w.go()) {
        const double re = z[size_t(2 * k)], im = z[size_t(2 * k + 1)];
        z[size_t(2 * k)] = (re * w.c + im * w.s) * scale;
        z[size_t(2 * k + 1)] = (im * w.c - re * w.s) * scale;
    }
}
// Each band in steps of its own size. keep: the numbers as they were written down, or only what is wrong with them
void notice::Caster::coarse(int size, float damage, bool keep) {
    const int q = size / 2, wide = std::max(8, int(std::lround(24.0 * 2 * size / sr)));
    // (in order: the even ones are the first of each pair, the odd ones the second, from the far end, turned over)
    for (int k = 0; k < q; ++k) {
        u[size_t(2 * k)] = float(z[size_t(2 * k)]);
        u[size_t(size - 1 - 2 * k)] = float(-z[size_t(2 * k + 1)]);
    }
    const double x = std::clamp(double(damage), 0.0, 100.0) / 100, grain = 3.2 * x * std::sqrt(x);
    for (int from = 0; from < size; from += wide) {
        const int to = std::min(size, from + wide);
        double e = 0;
        for (int k = from; k < to; ++k) e += double(u[size_t(k)]) * double(u[size_t(k)]);
        const double step = grain * std::sqrt(e / (to - from));
        for (int k = from; k < to; ++k) {
            const double v = double(u[size_t(k)]);
            const double near = step < 1e-9 ? v : std::copysign(std::floor(std::fabs(v) / step + .5) * step, v);
            u[size_t(k)] = float(keep ? near : near - v);
        }
    }
    for (int k = 0; k < q; ++k) {
        z[size_t(2 * k)] = double(u[size_t(2 * k)]);
        z[size_t(2 * k + 1)] = double(u[size_t(size - 1 - 2 * k)]);
    }
}
void notice::Caster::unfold(int size) {
    for (int k = 0; k < size / 2; ++k) {
        u[size_t(2 * k)] = float(z[size_t(2 * k)]);
        u[size_t(size - 1 - 2 * k)] = float(-z[size_t(2 * k + 1)]);
    }
}

template <class Read> bool notice::Caster::step(const Read& x) {
    const auto run = [&](const FftPlan* f) { f->runInterleaved(z.data(), false, false); };
    const int slope = slopeOf(half), flat = half + half / 2 - slope / 2, n = half;
    switch (at++) {
    case 0: { // the frame: it rises slowly, and is shut soon after the hit
        Spin up(TAU / 8 / half, TAU / 4 / half);
        for (int i = 0; i < half; ++i, up.go()) y[size_t(i)] = x(i) * float(up.s);
        const auto framed = [&](int i) -> float {
            if (i < half) return y[size_t(i)];
            if (i < flat) return x(i);
            return i < flat + slope ? x(i) * float(s88m::cos(TAU / 4 * (i - flat + .5) / slope)) : 0.f;
        };
        fold(half, framed);
        turn(half, 1);
        return false;
    }
    case 1: run(tools->plan(half)); return false;
    case 2:
        turn(half, 1);
        coarse(half, how.damage, false);
        turn(half, 1);
        return false;
    case 3: run(tools->plan(half)); return false;
    case 4: {
        turn(half, 2.0 / half);
        unfold(half);
        Spin up(TAU / 8 / half, TAU / 4 / half);
        std::vector<float>& out = wet; // (what is before the hit, and none of what is after)
        for (int i = 0; i < half; ++i, up.go()) {
            const float v = i < half / 2 ? u[size_t(half / 2 + i)] : -u[size_t(half / 2 + half - 1 - i)];
            out[size_t(i)] = v * float(up.s);
        }
        std::copy_n(out.data(), n, y.data());
        std::fill_n(wet.data(), n, 0.f);
        wetAt = -wetHalf;
        return false;
    }
    default: break;
    }
    // Written down badly a second time, four short frames in a step.
    const float water = std::clamp(how.water, 0.f, 100.f);
    if (water > 0 && wetAt < n) {
        for (int frame = 0; frame < 4 && wetAt < n; ++frame, wetAt += wetHalf) {
            const auto dry = [&](int i) { return i >= 0 && i < n ? y[size_t(i)] : 0.f; };
            const auto win = [&](int i) { return float(s88m::sin(TAU / 4 * (i + .5) / wetHalf)); };
            fold(wetHalf, [&](int i) { return win(i) * dry(wetAt + i); });
            turn(wetHalf, 1);
            run(&shortFft);
            turn(wetHalf, 1);
            coarse(wetHalf, 40 + water * .6f, true);
            turn(wetHalf, 1);
            run(&shortFft);
            turn(wetHalf, 2.0 / wetHalf);
            unfold(wetHalf);
            const int q = wetHalf / 2;
            const auto put = [&](int i, float v) { if (const int j = wetAt + i; j >= 0 && j < n) wet[size_t(j)] += v * win(i); };
            for (int i = 0; i < q; ++i) {
                put(i, u[size_t(q + i)]);
                put(wetHalf - 1 - i, -u[size_t(q + i)]);
                put(3 * q - 1 - i, -u[size_t(i)]);
                put(3 * q + i, -u[size_t(i)]);
            }
        }
        return false;
    }
    const float share = water / 100, tilt = (how.tone - 50) / 50 * 12;
    const float low = s88m::pow(10.f, -tilt / 20), high = s88m::pow(10.f, tilt / 20), k = float(1 - s88m::exp(-TAU * 900 / sr));
    const int shut = std::min(n >> 2, int(std::lround(.003 * sr)));
    float under = 0;
    for (int i = 0; i < n; ++i) {
        float v = y[size_t(i)] * (1 - share) + wet[size_t(i)] * share;
        under += k * (v - under);
        v = under * low + (v - under) * high;
        y[size_t(i)] = v * how.gain * std::min(1.f, float(n - 1 - i) / float(shut));
    }
    return true;
}

// ------------------------------------------------------------ in the track
AdvanceNotice::AdvanceNotice(double rate) : sr(rate), caster(rate) {
    for (int c = 0; c < 2; ++c) {
        in[c].assign(notice::RING, 0.f);
        shade[c].assign(notice::RING, 0.f);
    }
}
AdvanceNotice::~AdvanceNotice() {
    delete fresh.exchange(nullptr);
    delete spent.exchange(nullptr);
}
void AdvanceNotice::provision(const InsertSlot& s, double bpm) {
    const int lead = notice::lead(s.p[notice::EARLY], bpm, sr);
    delete spent.exchange(nullptr, std::memory_order_acq_rel); // (those the audio thread let go of)
    if (lead == made) return;
    made = lead;
    delete fresh.exchange(new notice::Tools(lead, sr), std::memory_order_acq_rel);
}
void AdvanceNotice::reset() {
    now = 0;
    cur = next = fade = 0;
    a = a2 = b = peak = top = 0;
    for (float& x : sum) x = 0;
    for (auto& band : bands) std::fill(std::begin(band), std::end(band), 0.f);
    std::fill(std::begin(grown), std::end(grown), 0.f);
    last = -1;
    head = waiting = side = cast = 0;
    busy = false;
}
float AdvanceNotice::mono(int64_t i) const {
    if (i < 0 || i >= now) return 0;
    const size_t k = size_t(i & (notice::RING - 1));
    return (in[0][k] + in[1][k]) / 2;
}

// As ui/clip-analysis.js finds the hits of a take, with only the past to compare a hit with
void AdvanceNotice::listen(const InsertSlot& s) {
    const int64_t hop = now / HOP - 1;
    const auto slot = [](int64_t h) { return size_t(h & (HOPS - 1)); };
    peak = std::max(peak * .99995f, sum[0] + sum[1] + sum[2]);
    const float floor = peak * 1e-5f + 1e-12f;
    const int back = std::max(2, int(std::lround(.012 * sr / HOP)));
    float all = 0;
    for (int k = 0; k < 3; ++k) {
        float was = 0;
        for (int j = 1; j <= back; ++j) if (hop - j >= 0) was = std::max(was, bands[k][slot(hop - j)]);
        bands[k][slot(hop)] = sum[k];
        all += std::max(0.f, s88m::log10((sum[k] + floor) / (was + floor)));
        sum[k] = 0;
    }
    grown[slot(hop)] = all;
    // (as many hops on as the whole of the hit's first 30 ms, and what is needed to find its beginning)
    const int64_t of = hop - 3 - int(std::ceil(.03 * sr / HOP));
    if (of >= 0) judge(s, of);
}
void AdvanceNotice::judge(const InsertSlot& s, int64_t hop) {
    const auto g = [&](int64_t h) { return h < 0 ? 0.f : grown[size_t(h & (HOPS - 1))]; };
    const int near = int(std::lround(.03 * sr / HOP)), wide = int(std::lround(.25 * sr / HOP));
    const float it = g(hop);
    if (it < .35f) return;
    for (int j = 1; j <= near; ++j) if (g(hop - j) >= it || g(hop + j) > it) return;
    float mean = 0;
    for (int j = -wide; j < near; ++j) mean += g(hop + j);
    if (it < mean / float(wide + near) * 2.5f) return;
    // back to where it begins
    const int64_t from = std::max<int64_t>(0, (hop - 3) * HOP), to = (hop + 3) * HOP;
    float quiet = 0, loud = 0;
    for (int64_t i = std::max<int64_t>(0, from - HOP * 2); i < from; ++i) quiet = std::max(quiet, std::fabs(mono(i)));
    for (int64_t i = from; i < to; ++i) loud = std::max(loud, std::fabs(mono(i)));
    if (loud <= quiet) return;
    int64_t at = from;
    while (at < to && std::fabs(mono(at)) < quiet + (loud - quiet) * .1f) ++at;
    const int64_t found = at;
    loud = 0;
    for (int64_t i = found; i < found + int(.03 * sr); ++i) loud = std::max(loud, std::fabs(mono(i)));
    while (at > found - int(std::lround(.006 * sr)) && at > 0 && std::fabs(mono(at)) > loud * .003f) --at;
    if (last >= 0 && at - last <= int64_t(.03 * sr)) return;
    // It has to be louder after than before: all of it, or what is bright in it
    float before[3] = {}, after[3] = {};
    const int r = int(std::lround(.015 * sr));
    for (int64_t i = std::max<int64_t>(2, at - r); i < at + r; ++i) {
        float* e = i < at ? before : after;
        const float x = mono(i), one = x - mono(i - 1), two = one - mono(i - 1) + mono(i - 2);
        e[0] += x * x;
        e[1] += one * one;
        e[2] += two * two;
    }
    bool rises = false;
    for (int k = 0; k < 3; ++k) rises = rises || (after[k] > 1e-9f && after[k] > before[k] * 2.24f);
    if (!rises || loud <= 0) return;
    // Soft is said beside the loudest of the last while.
    top = std::max(top, loud);
    const float soft = std::clamp(s.p[notice::SOFT], 0.f, 100.f);
    if (loud < top * s88m::pow(10.f, -soft / 100 * 48 / 20 - .001f)) return;
    const int64_t gap = last < 0 ? int64_t(notice::RING) : at - last;
    last = at;
    const float level = s.p[notice::LEVEL], damage = s.p[notice::DAMAGE];
    if (!tools || level <= 0 || damage <= 0 || waiting == QUEUE) return;
    // (EARLY may be moved by a lane: no farther back than the song's own, which the mixer waits for)
    const int half = tools->fit(int(std::min<int64_t>(gap, tools->longest())));
    if (half < SHORTEST) return;
    const float gain = s88m::pow(10.f, (level - 50) / 50 * 18 / 20 + .3f);
    queue[(head + waiting++) % QUEUE] = { at, half, { damage, s.p[notice::WATER], s.p[notice::TONE], gain } };
}

void AdvanceNotice::oneStep() {
    Hit& h = queue[head];
    if (!busy) {
        caster.begin(*tools, h.half, h.how);
        busy = true;
    }
    const auto& x = in[side];
    const auto read = [&](int i) {
        const int64_t j = h.at - h.half + i;
        return j < 0 || j >= now || j < now - notice::RING ? 0.f : x[size_t(j & (notice::RING - 1))];
    };
    if (!caster.step(read)) return;
    const float* y = caster.out();
    for (int i = 0; i < h.half; ++i)
        if (const int64_t j = h.at - h.half + i; j >= 0) shade[side][size_t(j & (notice::RING - 1))] += y[i];
    busy = false;
    if (++side < 2) return;
    side = 0;
    head = (head + 1) % QUEUE;
    --waiting;
    ++cast;
}
// New transforms. The old ones are let go of here and freed in provision, never on this thread
void AdvanceNotice::take() {
    if (spent.load(std::memory_order_acquire)) return;
    auto* t = fresh.exchange(nullptr, std::memory_order_acq_rel);
    if (!t) return;
    spent.store(tools.release(), std::memory_order_release);
    tools.reset(t);
    // (the hits that wait may want a length that is no longer there)
    for (int i = 0; i < waiting; ++i) {
        Hit& h = queue[(head + i) % QUEUE];
        h.half = std::max(tools->fit(h.half), tools->fit(SHORTEST));
    }
}
// One step, and more only if what is wanted by now is not done
void AdvanceNotice::work(int64_t due) {
    if (waiting && now >= queue[head].at + notice::Caster::ahead(queue[head].half)) oneStep();
    while (waiting && queue[head].at - queue[head].half <= due) oneStep();
}

void AdvanceNotice::process(const InsertSlot& s, float* L, float* R, int n, int late) {
    if (!busy) take();
    late = std::clamp(late, 0, notice::RING - 2048);
    if (now == 0) cur = next = late;
    else if (!fade && late != cur) { next = late; fade = PDC_FADE; }
    const float mix = std::clamp(s.mix, 0.f, 100.f) / 100;
    const float kLow = float(1 - s88m::exp(-TAU * 150 / sr)), kMid = float(1 - s88m::exp(-TAU * 2000 / sr));
    constexpr int64_t MASK = notice::RING - 1;
    float* io[2] = { L, R };
    for (int i = 0; i < n; ++i) {
        const size_t w = size_t(now & MASK);
        for (int c = 0; c < 2; ++c) {
            in[c][w] = std::isfinite(io[c][i]) ? io[c][i] : 0.f;
            shade[c][w] = 0;
        }
        const float x = (in[0][w] + in[1][w]) / 2;
        a += kLow * (x - a);
        a2 += kLow * (a - a2);
        b += kMid * (x - b);
        sum[0] += a2 * a2;
        sum[1] += (b - a2) * (b - a2);
        sum[2] += (x - b) * (x - b);
        ++now;
        if (now % HOP == 0) listen(s);
        if (now % CHUNK == 0) work(now - std::min(cur, next) + CHUNK);
        const auto then = [&](int c, int d) {
            const int64_t j = now - 1 - d;
            return j < 0 ? 0.f : in[c][size_t(j & MASK)] + mix * shade[c][size_t(j & MASK)];
        };
        const float g = fade ? float(PDC_FADE - fade + 1) / PDC_FADE : 0.f;
        for (int c = 0; c < 2; ++c) io[c][i] = fade ? then(c, cur) * (1 - g) + then(c, next) * g : then(c, cur);
        if (fade && --fade == 0) cur = next;
    }
}
} // namespace s88
