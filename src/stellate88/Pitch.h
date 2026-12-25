#pragma once
#include "Take.h"
#include <functional>

namespace s88 {
struct FxCtx;
struct InsertSlot;
namespace pitch {

struct Point {
    float semis = 0, sure = 0, loud = -120, chords = 0;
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
    int rate, hop, half, pos = 0, left;
    Point last, peaks[choices];
    int count = 0;
    explicit Ear(int hz = 48000);
    // A decision describes the sample half a window ago.
    bool push(float mono);

private:
    void analyse();
};
Curve listen(const Take&, Progress = {});

struct Pair {
    float l, r;
};

// Between successive synthesis epochs, the falling half of one grain
// overlaps the rising half of its neighbour. Both channels use the same
// marks. The read speed inside a grain sets the throat independently.
class Shifter {
    struct Grain {
        double center, mark;
        float speed;
    };
    Grain a{}, b{};
    bool active = false;
    float wet = 0;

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
            b = {out, nearest(source), throat};
            active = true;
        }
        if (out >= b.center) {
            a = b;
            double span = voiced ? period / std::clamp(ratio, .5f, 4.f) : 1;
            double next = a.center + span;
            b = {next, voiced ? nearest(source + (next - out)) : source + 1, throat};
        }
        float u = float((out - a.center) / (b.center - a.center));
        float w = u * u * (3 - 2 * u);
        Pair left = read(a.mark + (out - a.center) * a.speed);
        Pair right = read(b.mark + (out - b.center) * b.speed);
        return {dry.l + wet * (left.l + w * (right.l - left.l) - dry.l),
                dry.r + wet * (left.r + w * (right.r - left.r) - dry.r)};
    }
};

class Fix {
    Ear ear;
    Shifter sh;
    Point history[16]{};
    struct Sample {
        Pair x;
        int note;
    };
    std::vector<Sample> line;
    int64_t now = 0;
    double mark = 0;
    float pull = 0, held = 0, throat = 1, ratio = 1;
    Point point;

public:
    // Two periods of grain travel, half a period to the nearest
    // mark and one hop of margin at 50 Hz.
    static int delay(double rate) { return int(rate * .055 + .5); }
    explicit Fix(int rate) : ear(rate), line(size_t(rate / 5 + 32)) {}
    void reset();
    void process(const InsertSlot&, const FxCtx&, float*, float*, int);
};
} // namespace pitch
} // namespace s88
