// ADD: additive synthesis in full (Kinds.h). A bank of sine partials, each with its own envelope. DRAWN: sixteen
// partials at the levels drawn; TILT gives each its own envelope (left: the high partials swell in late, a brass
// attack; right: they die first, a struck string) and STRETCH pulls them apart. RESYNTH: the operator's sample is
// analysed into its harmonics as it plays (a windowed transform at each harmonic of the sample's own pitch, a frame
// every 1024 samples), and the bank plays them at the note's pitch: the pitch and the time through the sample are
// apart, and MORPH goes from the drawn partials to the sample's.
// RESYNTH kept (spec 57.8): analyseResynth measures the sample once, each partial found where it lies near its harmonic
// (so an inharmonic sample keeps its ratios), its level frame by frame, and the noise the partials leave; the operator
// keeps that (Op::rs, the song's "rs") and plays from it, the sample no longer read. An operator without it analyses
// as it plays, as before.
#include "Kinds.h"
#include "Model.h"
#include "Samples.h"
#include <algorithm>
#include <vector>

namespace s88 {
namespace kind {
namespace {

constexpr int NP = numPartials, FRAME = 1024, WIN = 768;
struct Add {
    float re[NP], im[NP], c[NP], s[NP]; // each partial a point going round: its sine is im
    float amp[NP], step[NP], env[NP], found[NP];
    double age, pos;  // samples since the note; RESYNTH: the place in the sample (frames)
    double hzWas;
    int n, wait;
    bool resynth;
    // (57.8) the kept analysis: pos in ms of the sample; the noise's level now and its step, and its dice
    bool kept;
    float nz, nzStep;
    Rng rng;
};

// the sample's harmonics where it stands: a Hann window of WIN frames, each harmonic's level
void analyse(Add& a, const Sample& sm, double pos) {
    const FrameRef d = sm.data->data();
    const long len = long(sm.length());
    const double w0 = 2 * PI * sampleHz(sm) / double(sm.rate);
    const long at = long(pos) - WIN / 2;
    const float wc = float(s88m::cos(2 * PI / WIN)), ws = float(s88m::sin(2 * PI / WIN));
    for (int h = 0; h < NP; ++h) {
        const double w = w0 * (h + 1);
        if (w >= PI * 0.98) { a.found[h] = 0; continue; }
        const float c = float(s88m::cos(w)), s = float(s88m::sin(w));
        float x = 1, y = 0, hx = 1, hy = 0, sr = 0, si = 0;
        for (int i = 0; i < WIN; ++i) {
            const long j = at + i;
            const float v = j >= 0 && j < len ? d[j] * (0.5f - 0.5f * hx) : 0.f;
            sr += v * x;
            si += v * y;
            const float nx = x * c - y * s; y = x * s + y * c; x = nx;
            const float mx = hx * wc - hy * ws; hy = hx * ws + hy * wc; hx = mx;
        }
        a.found[h] = std::sqrt(sr * sr + si * si) * (4.f / WIN);
    }
}

void set(Mem m, const Ctl& c) {
    Add& a = state<Add>(m);
    const Op& o = *c.op;
    const int n = c.n > 0 ? c.n : 1;
    const float tilt = (c.pos - 0.5f) * 2, stretch = 0.004f * c.posY * c.posY;
    const double ms = a.age * 1000 / c.sr;
    float sum = 0;
    for (int h = 0; h < NP; ++h) sum += o.partials[size_t(h)];
    const float norm = 1 / (sum > 100 ? sum : 100.f);
    const Resynth* rs = a.kept ? o.rs.get() : nullptr;
    float keptAt[NP] = {}, nzWant = 0;
    if (rs != nullptr) { // (57.8) the kept frames, between the two either side of the place; held at the last
        const double last = double(rs->frames - 1) * double(rs->hop), x = a.pos < last ? a.pos / double(rs->hop) : double(rs->frames - 1);
        const int i0 = int(x), i1 = i0 + 1 < rs->frames ? i0 + 1 : i0;
        const float fr = float(x - double(i0));
        double e = 0;
        for (int h = 0; h < NP; ++h) {
            keptAt[h] = (rs->amp[size_t(i0)][size_t(h)] + (rs->amp[size_t(i1)][size_t(h)] - rs->amp[size_t(i0)][size_t(h)]) * fr) * 0.01f * rs->gain;
            e += double(keptAt[h]) * double(keptAt[h]) * 0.5;
        }
        const double q = double(rs->noise) * 0.01; // (the share of the sound the partials did not explain, as a level)
        nzWant = float(std::sqrt(e) * q / std::sqrt(std::max(0.05, 1 - q * q)) * 1.5) * c.posZ;
        a.pos += double(n) * 1000 / c.sr * double(clip(o.dens, 0, 100)) / 50;
        if (a.pos > last) a.pos = last;
    } else if (a.resynth && c.smp != nullptr && c.smp->length() > WIN) {
        const Sample& sm = *c.smp;
        const double len = double(sm.length());
        if (--a.wait <= 0) { analyse(a, sm, a.pos); a.wait = FRAME / n > 1 ? FRAME / n : 1; }
        a.pos += double(n) * sm.rate / c.sr * double(clip(o.dens, 0, 100)) / 50;
        const bool loops = sm.loop >= 0 && sm.loopEnd > sm.loop + 1;
        if (loops && a.pos >= sm.loopEnd) a.pos = sm.loop + std::fmod(a.pos - sm.loopEnd, double(sm.loopEnd - sm.loop));
        if (a.pos > len - WIN / 2) a.pos = len - WIN / 2; // (its end: the last moment held)
    }
    const bool turn = c.hz != a.hzWas;
    a.hzWas = c.hz;
    a.n = 0;
    for (int h = 0; h < NP; ++h) {
        const float k = float(h + 1), x = float(h) / float(NP - 1);
        const float kr = rs != nullptr ? rs->ratio[size_t(h)] : k; // (57.8: where the partial was found)
        const double f = c.hz * double(kr) * std::sqrt(1.0 + double(stretch) * double(kr * kr));
        // the partial's own envelope
        if (tilt > 0) {
            const double tau = double(o.env.d) / (1 + 3 * double(tilt * x));
            a.env[h] += ((1 - tilt * std::sqrt(x)) - a.env[h]) * float(1 - s88m::exp(-4.6 * n / (tau * c.sr / 1000 > 1 ? tau * c.sr / 1000 : 1)));
        } else if (tilt < 0) {
            const double rise = double(-tilt * x) * (40 + 4 * double(o.env.a) + 600 * double(-tilt));
            a.env[h] = rise > 0 && ms < rise ? float(ms / rise) : 1.f;
        } else a.env[h] = 1;
        float level = o.partials[size_t(h)] * norm;
        if (rs != nullptr) level += (keptAt[h] * 1.5f - level) * c.posZ;
        else if (a.resynth) level += (a.found[h] * 1.5f - level) * c.posZ;
        if (f > 0.45 * c.sr) level = 0;
        else a.n = h + 1;
        a.step[h] = (level * a.env[h] - a.amp[h]) / float(n);
        if (turn) { const double w = 2 * PI * f / c.sr; a.c[h] = float(s88m::cos(w)); a.s[h] = float(s88m::sin(w)); }
        const float mag = a.re[h] * a.re[h] + a.im[h] * a.im[h]; // (kept on the circle)
        const float fix = (3 - mag) * 0.5f;
        a.re[h] *= fix;
        a.im[h] *= fix;
    }
    if (rs != nullptr) a.nzStep = (nzWant - a.nz) / float(n);
    a.age += n;
}
void begin(Mem m, const Ctl& c, bool resynth) {
    Add& a = state<Add>(m);
    a.resynth = resynth;
    a.kept = resynth && c.op->rs != nullptr && c.op->rs->frames > 0;
    a.hzWas = -1;
    for (int h = 0; h < NP; ++h) { a.re[h] = 1; a.im[h] = 0; a.env[h] = c.pos > 0.5f ? 1.f : 0.f; }
    if (a.kept) { a.pos = double(clip(c.op->start, 0, 100)) / 100 * double(c.op->rs->frames - 1) * double(c.op->rs->hop) * 0.95; a.rng.s = c.seed | 1; a.nz = 0; }
    else if (resynth && c.smp != nullptr) a.pos = double(clip(c.op->start, 0, 100)) / 100 * double(c.smp->length()) * 0.95 + WIN / 2;
    set(m, c);
    for (int h = 0; h < NP; ++h) { a.amp[h] = a.step[h]; a.step[h] = 0; } // (the first block starts where it is, no ramp from nothing)
    if (a.kept) { a.nz += a.nzStep * float(c.n > 0 ? c.n : 1); a.nzStep = 0; }
    a.age = 0;
}
void startDrawn(Mem m, const Ctl& c) { begin(m, c, false); }
void startResynth(Mem m, const Ctl& c) { begin(m, c, true); }

float tick(Mem m, float) {
    Add& a = state<Add>(m);
    float out = 0;
    if (a.kept) { out += a.nz * a.rng.bi() * 1.7320508f; a.nz += a.nzStep; } // (57.8: the noise the partials left, white, as loud as it was)
    for (int h = 0; h < a.n; ++h) {
        out += a.amp[h] * a.im[h];
        a.amp[h] += a.step[h];
        const float x = a.re[h] * a.c[h] - a.im[h] * a.s[h];
        a.im[h] = a.re[h] * a.s[h] + a.im[h] * a.c[h];
        a.re[h] = x;
    }
    return out;
}

// (57.8) one partial's level in a Hann window of w frames centred at `at`: a sine of amplitude A reads A
double levelAt(FrameRef d, long len, long at, int w, double om) {
    double sr = 0, si = 0;
    const double c = s88m::cos(om), s = s88m::sin(om), wc = s88m::cos(2 * PI / w), ws = s88m::sin(2 * PI / w);
    double x = 1, y = 0, hx = 1, hy = 0;
    const long from = at - w / 2;
    for (int i = 0; i < w; ++i) {
        const long j = from + i;
        const double v = j >= 0 && j < len ? double(d[j]) * (0.5 - 0.5 * hx) : 0.0;
        sr += v * x;
        si += v * y;
        const double nx = x * c - y * s; y = x * s + y * c; x = nx;
        const double mx = hx * wc - hy * ws; hy = hx * ws + hy * wc; hx = mx;
    }
    return std::sqrt(sr * sr + si * si) * 4 / w;
}

} // namespace

void analyseResynth(const Sample& sm, Resynth& out) {
    out = Resynth {};
    if (!sm.data || sm.length() < 16) return;
    const FrameRef d = sm.data->data();
    const long len = long(sm.length());
    const double sr = double(sm.rate), f0 = sampleHz(sm);
    // the window: four periods of the sample's pitch (512 to 4096 frames), so its harmonics stand apart
    int w = 512;
    while (w < 4096 && w < 4 * sr / f0) w *= 2;
    // the frames: at most rsMaxFrames, evenly from the start to the end, a quarter of a window apart at least
    const double hop = std::max(double(w) / 4, double(len - 1) / (rsMaxFrames - 1));
    out.frames = std::min(rsMaxFrames, int(double(len - 1) / hop) + 1);
    out.hop = float(hop * 1000 / sr);
    // where each partial lies: the strongest of 25 places from 0.3 below its harmonic to 0.3 above, over the four
    // loudest frames, then between the places by a parabola (the strongest at an end of them: its harmonic, the peak
    // being another's)
    std::vector<std::pair<double, int>> loud;
    for (int f = 0; f < out.frames; ++f) {
        const long c = long(std::lround(f * hop));
        double e = 0;
        for (long j = std::max(0L, c - w / 2); j < std::min(len, c + w / 2); ++j) e += double(d[j]) * d[j];
        loud.push_back({ e, f });
    }
    std::sort(loud.begin(), loud.end(), [](const auto& p, const auto& q) { return p.first > q.first; });
    const int nl = std::min(4, int(loud.size()));
    for (int h = 0; h < numPartials; ++h) {
        const double k = h + 1;
        out.ratio[size_t(h)] = float(k);
        if (2 * PI * f0 * (k + 0.3) / sr >= PI * 0.98) continue;
        constexpr int NC = 25;
        double m[NC];
        for (int i = 0; i < NC; ++i) {
            const double r = k - 0.3 + 0.6 * i / (NC - 1);
            m[i] = 0;
            for (int q = 0; q < nl; ++q) m[i] += levelAt(d, len, long(std::lround(loud[size_t(q)].second * hop)), w, 2 * PI * f0 * r / sr);
        }
        int b = 0;
        for (int i = 1; i < NC; ++i) if (m[i] > m[b]) b = i;
        if (b == 0 || b == NC - 1) continue;
        double r = k - 0.3 + 0.6 * b / (NC - 1);
        { const double den = m[b - 1] - 2 * m[b] + m[b + 1]; if (std::fabs(den) > 1e-12) r += 0.5 * (m[b - 1] - m[b + 1]) / den * 0.6 / (NC - 1); }
        out.ratio[size_t(h)] = float(std::round(r * 1000) / 1000);
    }
    // each partial's level a frame at a time; the noise: what lies between the partials (the median of the levels
    // half way between each two, a noise's level there as a Rayleigh's median is), against the partials' energy, in
    // the frames whose window lies in the sample (all of them when none does)
    double most = 0, eAll = 0, eLeft = 0, hann2 = 0;
    for (int i = 0; i < w; ++i) { const double hw = 0.5 - 0.5 * s88m::cos(2 * PI * i / w); hann2 += hw * hw; }
    std::vector<std::array<double, numPartials>> lv(size_t(out.frames));
    for (int f = 0; f < out.frames; ++f) {
        const long c = long(std::lround(f * hop));
        double ep = 0;
        for (int h = 0; h < numPartials; ++h) {
            const double om = 2 * PI * f0 * double(out.ratio[size_t(h)]) / sr;
            const double v = om < PI * 0.98 ? levelAt(d, len, c, w, om) : 0;
            lv[size_t(f)][size_t(h)] = v;
            most = std::max(most, v);
            ep += v * v / 2;
        }
        const bool inside = c - w / 2 >= 0 && c + w / 2 <= len, any = len >= w;
        if (inside || !any) {
            std::vector<double> mid;
            for (int h = 0; h + 1 < numPartials; ++h) {
                const double om = PI * f0 * double(out.ratio[size_t(h)] + out.ratio[size_t(h + 1)]) / sr;
                if (om < PI * 0.98) mid.push_back(levelAt(d, len, c, w, om));
            }
            if (!mid.empty()) {
                std::nth_element(mid.begin(), mid.begin() + long(mid.size() / 2), mid.end());
                const double sd = mid[mid.size() / 2] * w / 4 / (0.8326 * std::sqrt(hann2)); // (the noise's own level, a sample)
                eAll += ep + sd * sd;
                eLeft += sd * sd;
            }
        }
    }
    out.gain = float(most > 1e-9 ? most : 1);
    out.noise = float(eAll > 1e-12 ? std::round(std::sqrt(std::min(1.0, eLeft / eAll)) * 1000) / 10 : 0);
    for (int f = 0; f < out.frames; ++f)
        for (int h = 0; h < numPartials; ++h) out.amp[size_t(f)][size_t(h)] = float(std::round(lv[size_t(f)][size_t(h)] / double(out.gain) * 1000) / 10);
}

const Model DRAWN = { "DRAWN", startDrawn, set, tick };
const Model RESYNTH = { "RESYNTH", startResynth, set, tick };
} // namespace kind
} // namespace s88
