#pragma once
#include "Take.h"
#include "Maths.h"
#include <functional>

namespace s88 {
struct FxCtx;
struct InsertSlot;
struct TapGrSink;
namespace intone {

struct Point {
    float semis = 0, sure = 0, loud = -120, chords = -1;
    float period = 0;
};
struct Note {
    long a, b;
    float was;
};
struct Curve {
    int hop;
    std::vector<Point> points;
    std::vector<Note> notes;
    std::vector<double> marks;
};
using Progress = std::function<void(int)>;

struct Ear {
    static constexpr int mask = 16383, choices = 6;
    float ring[mask + 1]{};
    int rate, hop, lowest = 50, half, pos = 0, left;
    Point last, peaks[choices];
    int count = 0;
    explicit Ear(int hz = 48000);
    void range(int hz);
    void hold(float mono) {
        ring[pos] = mono;
        pos = (pos + 1) & mask;
    }
    // A decision describes the sample half a window ago.
    bool push(float mono);
    float merit(int peak) const;

private:
    void analyse();
};
Curve listen(const Take&, Progress = {});

struct Pair {
    float l, r;
};

// Between two samples, by the curve through six. On a sample, that sample.
template <class At> Pair between(double t, At at) {
    int64_t i = int64_t(t);
    float u = float(t - double(i));
    if (u == 0) return at(i);
    float a = u + 2, b = u + 1, c = u - 1, d = u - 2, e = u - 3;
    float w[] = {b * u * c * d * e / -120, a * u * c * d * e / 24,  a * b * c * d * e / -12,
                 a * b * u * d * e / 12,   a * b * u * c * e / -24, a * b * u * c * d / 120};
    Pair sum{0, 0};
    for (int k = 0; k < 6; ++k) {
        Pair x = at(i + k - 2);
        sum.l += w[k] * x.l;
        sum.r += w[k] * x.r;
    }
    return sum;
}

// How far from a mark the middle of its period's energy lies. A grain cut
// around that middle keeps the whole pulse of the throat.
template <class Mono> float lean(double mark, float period, Mono mono) {
    const int n = std::max(8, int(period + .5f));
    const int64_t from = int64_t(mark) - n / 2;
    const double w = 6.283185307179586 / double(period), step = 2 * s88m::cos(w);
    double phase = w * (double(from) - mark);
    double c0 = s88m::cos(phase - w), c1 = s88m::cos(phase);
    double s0 = s88m::sin(phase - w), s1 = s88m::sin(phase);
    double re = 0, im = 0, sum = 1e-12;
    for (int i = 0; i < n; ++i) {
        float x = mono(from + i);
        double e = double(x) * x;
        re += e * c1;
        im += e * s1;
        sum += e;
        double c = step * c1 - c0, s = step * s1 - s0;
        c0 = c1;
        c1 = c;
        s0 = s1;
        s1 = s;
    }
    if (re * re + im * im < .01 * sum * sum) return 0;
    return float(s88m::atan2(im, re) / w);
}

// What to add to a mark. The first goes to the middle of its pulse. After
// that they step by the period, which keeps the pitch true, and are only
// eased back when they have wandered an eighth of a period off.
template <class Mono> float steer(bool locked, double mark, float period, Mono mono) {
    float off = lean(mark, period, mono), room = period / 4;
    return locked ? .05f * (off - std::clamp(off, -room, room)) : off;
}

// Grains one period either side of a mark in the source, laid down as far
// apart as the new pitch asks. Going down leaves a gap between them, as a
// slower throat does. Both channels use the same marks. The read speed
// inside a grain sets the throat independently.
class Shifter {
    struct Grain {
        double center, mark;
        float speed, width, gain;
    };
    Grain a{}, b{};
    bool active = false;
    float wet = 0;

    static float bell(double away, float width) {
        float u = 1 - std::min(1.f, float(away) / width);
        return u * u * (3 - 2 * u);
    }

public:
    template <class Read, class Nearest>
    Pair run(double out, double source, float period, float ratio, float throat, float mix, float slew, Read read,
             Nearest nearest) {
        Pair dry = read(source);
        bool voiced = period > 0;
        float target = voiced ? mix : 0;
        wet += std::clamp(target - wet, -slew, slew);
        if (wet <= 0) {
            active = false;
            return dry;
        }
        if (!active) {
            // The first grain is the sound as it is, so nothing jumps.
            b = {out, source, 1, 1, 1};
            active = true;
        }
        if (out >= b.center) {
            a = b;
            float span = voiced ? period / std::clamp(ratio, .25f, 4.f) : 1;
            float width = voiced ? std::min(span, period / std::max(1.f, throat)) : 1;
            a.width = width;
            double next = a.center + span;
            b = {next, voiced ? nearest(source + (next - out)) : source + 1, throat, width,
                 std::sqrt(span / width)};
        }
        float u = a.gain * bell(out - a.center, a.width);
        float w = b.gain * bell(b.center - out, b.width);
        Pair x = read(a.mark + (out - a.center) * a.speed);
        Pair y = read(b.mark + (out - b.center) * b.speed);
        return {dry.l + wet * (u * x.l + w * y.l - dry.l), dry.r + wet * (u * x.r + w * y.r - dry.r)};
    }
};

// Voice range: 0 for a finished recording, else how low the voice goes.
// A live voice is late by one period of the lowest note it may sing.
struct Range {
    int lowest;
    double late;
};
inline Range voiceRange(float knob) {
    constexpr int lowest[] = {50, 160, 100, 70};
    int k = std::clamp(int(knob + .5f), 0, 3);
    return {lowest[k], k ? 1. / lowest[k] : .055};
}

class Fix {
    Ear ear;
    Shifter sh;
    Point history[32]{};
    struct Sample {
        Pair x;
        int note;
    };
    std::vector<Sample> line;
    int64_t now = 0;
    double mark = 0;
    float pull = 0, held = 0, slow = 0, throat = 1, ratio = 1;
    float open = -1, hush = 1;
    int target = -1, lost = 0, late = 0, quiet = 0;
    bool locked = false, idle = false;
    Point point;

    Point steady(int64_t frame) const;
    void aim(const InsertSlot&, const FxCtx&, int follow);

public:
    // Two periods of grain travel, half a period to the nearest
    // mark and one hop of margin at 50 Hz. Live, one period.
    static int delay(double rate, float range = 0) {
        Range r = voiceRange(range);
        return int(rate * r.late + .5) + (range >= .5f ? 5 : 0);
    }
    explicit Fix(int rate);
    void reset();
    // The sink, while someone watches, is told the note heard and the note
    // given, at the moment the sound of it comes out.
    void process(const InsertSlot&, const FxCtx&, float*, float*, int, TapGrSink* = nullptr);
};
} // namespace intone
} // namespace s88
