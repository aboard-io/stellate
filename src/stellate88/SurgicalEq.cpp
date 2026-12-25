#include "SurgicalEq.h"
#include "Model.h"
#include "Eq.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace {
constexpr double pi = 3.141592653589793;
constexpr int order = 10, quantum = 32;
using eq::Band;
double sq(double x) { return x * x; }
double ratio(double db) { return s88m::pow(10., db / 20); }
double norm(float p) { return std::clamp(double(p) * .01, 0., 1.); }
double freq(double p) { return 20 * s88m::pow(900., p); }
double width(double p) { return .35 * s88m::pow(20 / .35, p); }

// The design numbers reserve three adjacent orders for each cut.
// Only cuts need to consult the slope setting.
int designKind(float shapeKnob, float slopeKnob) {
    const int shape = int(norm(shapeKnob) * 6 + .5);
    if (shape == 3 || shape == 4)
        return (shape == 3 ? 3 : 6) + int(norm(slopeKnob) * 2 + .5);
    return shape < 3 ? shape : shape + 4;
}

constexpr double cosine[] = { 1, .951056516295154, .809016994374947,
    .587785252292473, .309016994374947, 0, -.309016994374947,
    -.587785252292473, -.809016994374947, -.951056516295154, -1 };
double svfInv(const Band& b) { return 1 / (1 + b.g * (b.g + b.k)); }
double flushZero(double x) { return std::abs(x) < 1e-25 ? 0 : x; }

struct Pair {
    double a, b;
    Pair(double w, double d) {
        const double wc = std::min(w, pi), dc = d + std::max(0., w - pi) * .5;
        const double r = wc * std::sqrt(std::abs(dc * dc - 1)), e = s88m::exp(-wc * dc);
        a = -2 * e * (dc <= 1 ? s88m::cos(r) : s88m::cosh(r));
        b = e * e;
    }
    double power(double c) const {
        return sq((1 + b) * c + a) + sq(1 - b) * (1 - c * c);
    }
};

struct Design {
    Band section[4];
    int count = 1;
    double fir[order + 1] = { 1 };
    bool correct = false;

    // Sample both analogue root pairs. The residual log magnitude is smooth even
    // for a very narrow peak. Interpolate it as a cosine series and exponentiate
    // its causal half to get a short minimum-phase correction with no lookahead.
    void match(const Pair& p, const Pair& z, double* error) {
        const double dc = 1 + p.a + p.b, ny = 1 - p.a + p.b;
        const double g = std::sqrt(dc / ny), k = 2 * (1 - p.b) / (ny * g);
        const double top = (1 - z.a + z.b) / ny;
        section[0] = { g, k, top, k * ((1 - z.b) / (1 - p.b) - top),
                       (1 + z.a + z.b) / dc - top };
        // Round the extension above the last audible node to avoid a cusp at Nyquist.
        error[order] += .62 * (error[order - 1] - error[order]);
        double lo = error[0], hi = error[0];
        for (int j = 1; j <= order; ++j) {
            lo = std::min(lo, error[j]);
            hi = std::max(hi, error[j]);
        }
        if (hi - lo < .001) {
            fir[0] = s88m::exp(.5 * (lo + hi));
            return;
        }
        correct = true;
        error[0] *= .5;
        error[order] *= .5;
        double c[order + 1];
        for (int i = 0; i <= order; ++i) {
            double sum = 0;
            for (int j = 0; j <= order; ++j) {
                const int n = i * j % (2 * order);
                sum += error[j] * cosine[std::min(n, 2 * order - n)];
            }
            c[i] = sum * (i && i < order ? 2 : 1) / order;
            if (!i) fir[0] = s88m::exp(c[0]);
            else for (int j = 1; j <= i; ++j) fir[i] += j * c[j] * fir[i - j] / i;
        }
    }

    void bell(double w, double q, double db) {
        const double A = ratio(db / 2);
        const Pair p(w, .5 / (q * A)), z(w, .5 * A / q);
        double error[order + 1];
        for (int j = 0; j <= order; ++j) {
            const double x = j * pi / (order * w), d = sq(1 - x * x);
            const double ideal = (d + sq(x * A / q)) / (d + sq(x / (A * q)));
            error[j] = .5 * s88m::log(ideal * p.power(cosine[j]) / z.power(cosine[j]));
        }
        match(p, z, error);
    }

    void shelf(int kind, double w, double q, double db) {
        const double a = ratio(kind == 10 ? db : db / 2), k = 1 / std::min(q, 1.5);
        const double sa = std::sqrt(a), v = kind == 10 ? 1 / a : 1;
        const Pair p(kind == 1 ? w / sa : w * sa, k * .5);
        const Pair z(kind == 1 ? w * sa : w / sa, k * .5);
        double error[order + 1];
        for (int j = 0; j <= order; ++j) {
            const double x = j * pi / (order * w), x2 = x * x;
            const double ideal = kind == 1
                ? (sq(a * a - a * x2) + sq(k * a * sa * x)) / (sq(1 - a * x2) + sq(k * sa * x))
                : v * v * (sq(1 - a * x2) + sq(k * sa * x)) / (sq(1 - x2 / a) + sq(k * x / sa));
            error[j] = .5 * s88m::log(ideal * p.power(cosine[j]) / z.power(cosine[j]));
        }
        match(p, z, error);
    }

    void make(int kind, double hz, double q, double db, double sr) {
        const double w = 2 * pi * hz / sr;
        if (!kind) return bell(w, q, db);
        if (kind == 1 || kind == 2 || kind == 10) return shelf(kind, w, q, db);
        const double g = s88m::tan(w / 2);
        if (kind >= 3 && kind <= 8) {
            count = 1 << ((kind - 3) % 3);
            for (int i = 0; i < count; ++i) {
                const double k = 2 * s88m::cos(pi * (2 * i + 1) / (4 * count));
                section[i] = kind < 6 ? Band{g, k, 1, -k, -1} : Band{g, k, 0, 0, 1};
            }
        } else if (kind == 9) section[0] = {g, 1 / q, 1, -1 / q, 0};
    }
};

struct Integrator {
    double x = 0, y = 0;
    double tick(double in, const Band& b, double inv) {
        const double v = (x + b.g * (in - y)) * inv;
        const double u = y + b.g * v;
        x = 2 * v - x;
        y = 2 * u - y;
        return b.m0 * in + b.m1 * v + b.m2 * u;
    }
    void flush() {
        x = flushZero(x);
        y = flushZero(y);
    }
};

struct Stereo { double l, r; };
Stereo select(Stereo s, int ch) {
    if (ch == 1) return { (s.l + s.r) * .5, 0 };
    if (ch == 2) return { (s.l - s.r) * .5, 0 };
    if (ch == 3) return { s.l, 0 };
    if (ch == 4) return { s.r, 0 };
    return s;
}
Stereo restore(Stereo s, int ch) {
    if (ch == 1) return { s.l, s.l };
    if (ch == 2) return { s.l, -s.l };
    if (ch == 4) return { 0, s.l };
    return s;
}
Stereo blend(Stereo a, Stereo b, double x) {
    return {a.l + (b.l - a.l) * x, a.r + (b.r - a.r) * x};
}

struct Path {
    int shape = -1, channel = 0;
    double hz = 0, q = 0, gain = 0;
    Design now, target;
    double inv[4] = { 1, 1, 1, 1 };
    Integrator memory[2][4];
    double past[2][order] = {};
    bool flat = true, moving = false;

    void prepareInv() {
        for (int i = 0; i < now.count; ++i) inv[i] = svfInv(now.section[i]);
    }
    void set(int kind, int ch, double f, double w, double db, double sr) {
        const bool first = shape < 0;
        shape = kind;
        channel = ch;
        if (!first && hz == f && q == w && gain == db) return;
        hz = f; q = w; gain = db;
        const bool idle = (kind < 3 || kind == 10) && !db;
        if (idle && flat) return;
        target = Design{};
        target.make(kind, f, w, db, sr);
        if (first) { now = target; prepareInv(); }
        else if (flat) {
            now.section[0].g = target.section[0].g;
            now.section[0].k = target.section[0].k;
            inv[0] = svfInv(now.section[0]);
        }
        moving = !first;
        flat = idle;
    }
    void step(double k) {
        auto glide = [k](double& v, double end) { v += (end - v) * k; };
        for (int j = 0; j < now.count; ++j) {
            auto& a = now.section[j];
            const auto& b = target.section[j];
            glide(a.g, b.g); glide(a.k, b.k); glide(a.m0, b.m0);
            glide(a.m1, b.m1); glide(a.m2, b.m2);
            inv[j] = svfInv(a);
        }
        now.correct |= target.correct;
        for (int j = 0; j <= (now.correct ? order : 0); ++j) glide(now.fir[j], target.fir[j]);
    }
    double filter(double v, int c) {
        for (int i = 0; i < now.count; ++i) v = memory[c][i].tick(v, now.section[i], inv[i]);
        double y = now.fir[0] * v;
        if (now.correct) {
            for (int j = order - 1; j >= 0; --j) {
                y += past[c][j] * now.fir[j + 1];
                past[c][j] = j ? past[c][j - 1] : v;
            }
        }
        return y;
    }
    Stereo run(Stereo in) {
        if (flat && !moving) return in;
        const auto x = select(in, channel);
        const auto d = restore({filter(x.l, 0) - x.l, channel ? 0 : filter(x.r, 1) - x.r}, channel);
        return {in.l + d.l, in.r + d.r};
    }
    void flush() {
        const int channels = channel ? 1 : 2;
        for (int c = 0; c < channels; ++c) {
            for (int i = 0; i < now.count; ++i) memory[c][i].flush();
            if (now.correct) for (int j = 0; j < order; ++j) past[c][j] = flushZero(past[c][j]);
        }
    }
    void finish() {
        flush();
        if (!moving) return;
        now = target;
        prepareInv();
        moving = false;
        if (flat) *this = Path{};
    }
};

double approach(double v, double end, double k) {
    return std::abs(v - end) < .00001 ? end : v + k * (end - v);
}
struct Node {
    Path path, old;
    double fade = 1, frequency = 0, gain = 0, wide = 0, depth = 0, peak = 0, nextPeak = 0;
    int hold = 0;
    double levelDb = -120;
    Integrator sense[2];
    bool active = false, leaving = false;
    void apply(Stereo* audio, int n, double sr) {
        if (!path.flat || path.moving || fade < 1) {
            const bool hadFade = fade < 1;
            for (int i = 0; i < n; ++i) {
                if (path.moving) path.step(1. / (n - i));
                auto y = path.run(audio[i]);
                if (fade < 1) {
                    fade = std::min(1., fade + 200 / sr);
                    y = blend(old.run(audio[i]), y, fade);
                }
                audio[i] = y;
            }
            if (hadFade) old.flush();
        }
        path.finish();
    }

    // Finish any crossover already in progress before fading to a dry path.
    // Once dry, retire the detector and resonators until the band returns.
    void bypass(Stereo* audio, int n, double sr) {
        if (!active) return;
        if (fade >= 1) {
            old = path;
            path = Path{};
            fade = 0;
            leaving = true;
        }
        apply(audio, n, sr);
        if (fade >= 1 && leaving) *this = Node{};
    }

    void run(const float* p, int kind, double sr, Stereo* audio, const Stereo* input,
             const float* key, int n, bool cold) {
        const int ch = int(norm(p[4]) * 4 + .5);
        const double range = (norm(p[6]) - .5) * 36;
        if (!active && !range && p[1] == 50 && (kind < 3 || kind == 10)) return;
        const bool changed = path.shape != kind || path.channel != ch;
        if (active && !range && !depth && !changed && frequency == norm(p[0])
            && gain == (norm(p[1]) - .5) * 36 && wide == norm(p[2]))
            return apply(audio, n, sr);
        // A large retune would carry the old resonator's energy up the
        // spectrum. Let its own state ring out during the crossover instead.
        const bool jump = active && std::abs(frequency - norm(p[0])) > .06;
        if (jump && fade < 1) return apply(audio, n, sr);
        const double glide = active && !jump ? 1 - s88m::exp(-n / (.004 * sr)) : 1;
        frequency = approach(frequency, norm(p[0]), glide);
        gain = approach(gain, (norm(p[1]) - .5) * 36, glide);
        wide = approach(wide, norm(p[2]), glide);
        double f = freq(frequency), q = width(wide);
        if (range || depth) {
            const Band pass{s88m::tan(pi * f / sr), 1 / q, 0, 1 / q, 0};
            const double inv = svfInv(pass);
            const bool external = key && p[9] >= 50;
            const int span = std::max(1, int(std::ceil(std::max(.006, .55 / f) * sr)));
            if (hold > span) hold = span;
            for (int j = 0; j < n; ++j) {
                const Stereo x = external ? Stereo{key[j], 0} : select(input[j], ch);
                double level = std::abs(sense[0].tick(x.l, pass, inv));
                if (!external && !ch)
                    level = std::max(level, std::abs(sense[1].tick(x.r, pass, inv)));
                nextPeak = std::max(nextPeak, level);
                peak = std::max(peak, level);
                if (--hold <= 0) {
                    peak = nextPeak;
                    nextPeak = 0;
                    hold = span;
                }
            }
            sense[0].flush();
            if (!external && !ch) sense[1].flush();
            peak = flushZero(peak);
            nextPeak = flushZero(nextPeak);
            const double threshold = norm(p[5]) * 60 - 60;
            levelDb = 20 * s88m::log10(std::max(peak, 1e-12));
            const double over = levelDb - threshold;
            const double goal = range * std::clamp(over / 6, 0., 1.);
            const double ms = std::abs(goal) > std::abs(depth)
                ? s88m::pow(100., norm(p[7])) : 10 * s88m::pow(100., norm(p[8]));
            depth = approach(depth, goal, 1 - s88m::exp(-1000 * n / (sr * ms)));
            if (!range && !depth) { peak = nextPeak = 0; hold = 0; sense[0] = sense[1] = {}; }
        }
        // Cuts move the edge by an octave per 12 dB, a notch changes width.
        const double db = gain + depth;
        if (kind >= 3 && kind <= 8)
            f = std::clamp(f * s88m::exp2((kind < 6 ? -db : db) / 12), 20., 18000.);
        if (kind == 9) q = std::clamp(q * s88m::exp2(db / 12), .1, 80.);
        if (fade >= 1 && (jump || changed || !active) && !cold) {
            old = path;
            path = Path{};
            fade = 0;
        }
        if (fade >= 1 || path.shape < 0 || !changed) path.set(kind, ch, f, q, db, sr);
        apply(audio, n, sr);
        active = range || depth || !path.flat || fade < 1;
    }
};
}

struct SurgicalEq::State {
    Node bands[8];
    Integrator monitor[2];
    int heard = -1;
    double wet = -1, solo = 0;
    bool quiet = true, idle = true;
    float trimKnob = 50;
    double trim = 1, target = 1, increment = 0;
    int remaining = 0;

    void setTrim(float value, double rate) {
        if (value == trimKnob) return;
        trimKnob = value;
        target = value == 50 ? 1 : ratio((norm(value) - .5) * 36);
        remaining = quiet ? 0 : std::max(1, int(.005 * rate));
        if (remaining) increment = (target - trim) / remaining;
        else trim = target;
    }
    void applyTrim(Stereo* audio, int n) {
        for (int i = 0; i < n; ++i) {
            if (remaining) trim = --remaining ? trim + increment : target;
            audio[i].l *= trim;
            audio[i].r *= trim;
        }
    }
};
SurgicalEq::SurgicalEq() : state(new State) {}
SurgicalEq::~SurgicalEq() = default;
void SurgicalEq::reset() { *state = State{}; }
float SurgicalEq::move(int b) const { return float(state->bands[b].depth); }
float SurgicalEq::level(int b) const {
    const auto& band = state->bands[b];
    return band.peak ? float(std::max(-120., band.levelDb)) : -120.f;
}
bool SurgicalEq::wet() const { return state->wet > 1e-6; }

void SurgicalEq::process(const InsertSlot& slot, double rate, float* left, float* right,
                         int frames, const float* key, int solo) {
    auto& s = *state;
    const double mix = slot.on && slot.type == INS_SURGICAL ? norm(slot.mix) : 0;
    if (s.wet < 0) s.wet = mix;
    if (mix == 0 && s.wet == 0 && solo < 0 && !s.solo) {
        if (!s.quiet) { reset(); s.wet = 0; }
        return;
    }
    // Neutral bells need neither slope nor bypass checks. Keep this path
    // separate from the list of active filters, even while music is playing.
    if (s.idle && solo < 0 && !s.solo && slot.p[surgical::trim] == 50 && s.trimKnob == 50
        && !s.remaining) {
        bool neutral = true;
        for (int b = 0; b < 8; ++b) {
            const float* p = slot.p + 10 * b;
            if (p[1] != 50 || p[6] != 50 || p[3] != 0) { neutral = false; break; }
        }
        if (neutral) { s.wet = mix; s.quiet = false; return; }
    }
    if (s.quiet && solo < 0 && !s.solo) {
        int i = 0;
        while (i < frames && !left[i] && !right[i] && !(key && key[i])) ++i;
        if (i == frames) { s.wet = mix; return; }
    }
    const float trim = slot.type == INS_SURGICAL ? slot.p[surgical::trim] : s.trimKnob;
    s.setTrim(trim, rate);
    // Resolve choices once per block. Idle bands cost nothing inside the quanta.
    int running[8], kinds[8], count = 0;
    for (int b = 0; b < 8; ++b) {
        const float* p = slot.p + 10 * b;
        const bool off = slot.p[surgical::bypass + b] >= 50;
        const int kind = off ? -1 : designKind(p[3], slot.p[surgical::slope + b]);
        const bool flat = p[1] == 50 && p[6] == 50 && (kind < 3 || kind == 10);
        if (!s.bands[b].active && (off || flat)) continue;
        running[count++] = b;
        kinds[b] = kind;
    }
    if (!count && solo < 0 && !s.solo && s.trim == 1 && !s.remaining) {
        s.idle = true;
        s.wet = mix;
        s.quiet = false;
        return;
    }
    for (int at = 0; at < frames; at += quantum) {
        const int n = std::min(frames - at, quantum);
        Stereo input[quantum], audio[quantum];
        bool silent = true;
        for (int j = 0; j < n; ++j) {
            audio[j] = input[j] = {left[at + j], right[at + j]};
            silent &= !input[j].l && !input[j].r && !(key && key[at + j]);
        }
        if (silent && s.quiet && solo < 0 && !s.solo) { s.wet = mix; continue; }
        const bool cold = s.quiet;
        s.idle = !count;
        s.quiet = false;
        for (int i = 0; i < count; ++i) {
            const int b = running[i];
            auto& band = s.bands[b];
            if (kinds[b] < 0 || band.leaving)
                band.bypass(audio, n, rate);
            else
                band.run(slot.p + 10 * b, kinds[b], rate, audio, input,
                         key ? key + at : nullptr, n, cold);
        }
        if (s.remaining || s.trim != 1) s.applyTrim(audio, n);
        if (!s.solo && solo != s.heard) {
            s.heard = solo;
            s.monitor[0] = s.monitor[1] = {};
        }
        Band pass;
        double passInv = 1;
        int channel = 0;
        if (s.heard >= 0) {
            const float* p = slot.p + 10 * s.heard;
            const int kind = designKind(p[3], slot.p[surgical::slope + s.heard]);
            double f = freq(norm(p[0]));
            if (kind >= 3 && kind <= 8) {
                const double db = (norm(p[1]) - .5) * 36 + s.bands[s.heard].depth;
                f = std::clamp(f * s88m::exp2((kind < 6 ? -db : db) / 12), 20., 18000.);
            }
            const double k = 1 / width(norm(p[2]));
            pass = {s88m::tan(pi * f / rate), k, 0, k, 0};
            passInv = svfInv(pass);
            channel = int(norm(p[4]) * 4 + .5);
        }
        const double step = 200 / rate;
        bool quiet = silent;
        for (int i = 0; i < n; ++i) {
            s.wet += std::clamp(mix - s.wet, -step, step);
            auto y = blend(input[i], audio[i], s.wet);
            if (s.heard >= 0) {
                const auto x = select(input[i], channel);
                s.solo = std::clamp(s.solo + (solo == s.heard ? step : -step), 0., 1.);
                const Stereo v{s.monitor[0].tick(x.l, pass, passInv),
                               channel ? 0 : s.monitor[1].tick(x.r, pass, passInv)};
                y = blend(y, restore(v, channel), s.solo);
            }
            quiet &= std::abs(audio[i].l) + std::abs(audio[i].r) < 1e-10;
            left[at + i] = float(y.l);
            right[at + i] = float(y.r);
        }
        if (s.heard >= 0) { s.monitor[0].flush(); if (!channel) s.monitor[1].flush(); }
        if (quiet && !s.solo && solo < 0) {
            for (auto& b : s.bands) quiet &= !b.depth && b.peak < 1e-6 && b.nextPeak < 1e-6;
            if (quiet) { reset(); s.wet = mix; s.setTrim(trim, rate); }
        }
    }
}
}
