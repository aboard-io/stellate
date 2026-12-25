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

struct Pair {
    double a, b;
    Pair(double w, double d) {
        const double r = w * std::sqrt(std::abs(d * d - 1)), e = s88m::exp(-w * d);
        a = -2 * e * (d <= 1 ? s88m::cos(r) : s88m::cosh(r));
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
    void bell(double w, double q, double db) {
        const double A = ratio(db / 2);
        const Pair p(w, .5 / (q * A)), z(w, .5 * A / q);
        const double dc = 1 + p.a + p.b, ny = 1 - p.a + p.b;
        const double g = std::sqrt(dc / ny), k = 2 * (1 - p.b) / (ny * g);
        const double top = (1 - z.a + z.b) / ny;
        section[0] = { g, k, top, k * ((1 - z.b) / (1 - p.b) - top),
                       (1 + z.a + z.b) / dc - top };
        constexpr double cosine[] = { 1, .951056516295154, .809016994374947,
            .587785252292473, .309016994374947, 0, -.309016994374947,
            -.587785252292473, -.809016994374947, -.951056516295154, -1 };
        double error[order + 1], c[order + 1];
        for (int j = 0; j <= order; ++j) {
            const double x = j * pi / (order * w), d = sq(1 - x * x);
            const double ideal = (d + sq(x * A / q)) / (d + sq(x / (A * q)));
            error[j] = .5 * s88m::log(ideal * p.power(cosine[j]) / z.power(cosine[j]));
        }
        // Round the extension above the last audible node to avoid a cusp at Nyquist.
        error[order] += .62 * (error[order - 1] - error[order]);
        if (std::abs(error[0] - error[order]) < .0003) {
            fir[0] = s88m::exp(error[0]);
            return;
        }
        correct = true;
        error[0] *= .5;
        error[order] *= .5;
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

    void make(int kind, double hz, double q, double db, double sr) {
        const double w = 2 * pi * hz / sr;
        if (!kind) return bell(w, q, db);
        const double g = s88m::tan(w / 2);
        if (kind >= 3 && kind <= 8) {
            count = 1 << ((kind - 3) % 3);
            for (int i = 0; i < count; ++i) {
                const double k = 2 * s88m::cos(pi * (2 * i + 1) / (4 * count));
                section[i] = kind < 6 ? Band{g, k, 1, -k, -1} : Band{g, k, 0, 0, 1};
            }
        } else if (kind == 9) section[0] = {g, 1 / q, 1, -1 / q, 0};
        else {
            const double a = ratio(kind == 10 ? db : db / 2), k = 1 / std::min(q, 1.5);
            if (kind == 1) section[0] = {g / std::sqrt(a), k, 1, k * (a - 1), a * a - 1};
            else {
                const double v = kind == 10 ? 1 / a : 1;
                section[0] = {g * std::sqrt(a), k, a * a * v, k * (1 - a) * a * v, (1 - a * a) * v};
            }
        }
    }
};

struct Integrator {
    double x = 0, y = 0;
    double tick(double in, const Band& b) {
        const double v = (x + b.g * (in - y)) / (1 + b.g * (b.g + b.k));
        const double u = y + b.g * v;
        x = 2 * v - x;
        y = 2 * u - y;
        return b.m0 * in + b.m1 * v + b.m2 * u;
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
    Integrator memory[2][4];
    double past[2][order] = {};
    bool flat = true, moving = false;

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
        if (first) now = target;
        else if (flat) {
            now.section[0].g = target.section[0].g;
            now.section[0].k = target.section[0].k;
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
        }
        now.correct |= target.correct;
        for (int j = 0; j <= (now.correct ? order : 0); ++j) glide(now.fir[j], target.fir[j]);
    }
    double filter(double v, int c) {
        for (int i = 0; i < now.count; ++i) v = memory[c][i].tick(v, now.section[i]);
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
    void finish() {
        if (!moving) return;
        now = target;
        moving = false;
        if (flat) *this = Path{};
    }
};

double approach(double v, double end, double k) {
    return std::abs(v - end) < .00001 ? end : v + k * (end - v);
}
struct Node {
    Path path, old;
    double fade = 1, frequency = 0, gain = 0, wide = 0, depth = 0, peak = 0;
    Integrator sense[2];
    bool active = false;
    void apply(Stereo* audio, int n, double sr) {
        if (!path.flat || path.moving || fade < 1) for (int i = 0; i < n; ++i) {
            if (path.moving) path.step(1. / (n - i));
            auto y = path.run(audio[i]);
            if (fade < 1) {
                fade = std::min(1., fade + 200 / sr);
                y = blend(old.run(audio[i]), y, fade);
            }
            audio[i] = y;
        }
        path.finish();
    }

    void run(const float* p, double sr, Stereo* audio, const Stereo* input,
             const float* key, int n, bool cold) {
        const int kind = int(norm(p[3]) * 10 + .5), ch = int(norm(p[4]) * 4 + .5);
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
            const bool external = key && p[9] >= 50;
            peak *= s88m::exp(-n / (.006 * sr));
            for (int j = 0; j < n; ++j) {
                const Stereo x = external ? Stereo{key[j], 0} : select(input[j], ch);
                peak = std::max(peak, std::abs(sense[0].tick(x.l, pass)));
                if (!external && !ch) peak = std::max(peak, std::abs(sense[1].tick(x.r, pass)));
            }
            const double threshold = norm(p[5]) * 60 - 60;
            const double over = 20 * s88m::log10(std::max(peak, 1e-12)) - threshold;
            const double goal = range * std::clamp(over / 6, 0., 1.);
            const double ms = std::abs(goal) > std::abs(depth)
                ? s88m::pow(100., norm(p[7])) : 10 * s88m::pow(100., norm(p[8]));
            depth = approach(depth, goal, 1 - s88m::exp(-1000 * n / (sr * ms)));
            if (!range && !depth) { peak = 0; sense[0] = sense[1] = {}; }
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
    bool quiet = true;
};
SurgicalEq::SurgicalEq() : state(new State) {}
SurgicalEq::~SurgicalEq() = default;
void SurgicalEq::reset() { *state = State{}; }
float SurgicalEq::move(int b) const { return float(state->bands[b].depth); }

void SurgicalEq::process(const InsertSlot& slot, double rate, float* left, float* right,
                         int frames, const float* key, int solo) {
    auto& s = *state;
    const double mix = slot.on && slot.type == INS_SURGICAL ? norm(slot.mix) : 0;
    if (s.wet < 0) s.wet = mix;
    bool flat = solo < 0 && !s.solo;
    for (int b = 0; flat && b < 8; ++b) {
        const float* p = slot.p + 10 * b;
        flat = !s.bands[b].active && p[1] == 50 && p[6] == 50 && (p[3] < 25 || p[3] >= 95);
    }
    if (flat) { s.wet = mix; s.quiet = false; return; }
    for (int at = 0; at < frames; at += quantum) {
        const int n = std::min(frames - at, quantum);
        Stereo input[quantum], audio[quantum];
        bool silent = true;
        for (int j = 0; j < n; ++j) {
            audio[j] = input[j] = {left[at + j], right[at + j]};
            silent &= !input[j].l && !input[j].r && !(key && key[at + j]);
        }
        if (silent && s.quiet && solo < 0 && !s.solo) { s.wet = mix; continue; }
        for (int b = 0; b < 8; ++b)
            s.bands[b].run(slot.p + 10 * b, rate, audio, input, key ? key + at : nullptr, n, s.quiet);
        if (!s.solo && solo != s.heard) {
            s.heard = solo;
            s.monitor[0] = s.monitor[1] = {};
        }
        Band pass;
        int channel = 0;
        if (s.heard >= 0) {
            const float* p = slot.p + 10 * s.heard;
            const double k = 1 / width(norm(p[2]));
            pass = {s88m::tan(pi * freq(norm(p[0])) / rate), k, 0, k, 0};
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
                const Stereo v{s.monitor[0].tick(x.l, pass), s.monitor[1].tick(x.r, pass)};
                y = blend(y, restore(v, channel), s.solo);
            }
            quiet &= std::abs(audio[i].l) + std::abs(audio[i].r) < 1e-10;
            left[at + i] = float(y.l);
            right[at + i] = float(y.r);
        }
        if (quiet && !s.solo && solo < 0) {
            for (auto& b : s.bands) quiet &= !b.depth && b.peak < 1e-6;
            if (quiet) { reset(); s.wet = mix; }
        }
        if (!quiet) s.quiet = false;
    }
}
}
