// What hands have done to an instrument's body (docs/TABLE-THINGS.md, An instrument on the Table): given to its model as lengths,
// openings, masses and forces, through kind::Ctl::deeds. Each model reads what applies to it and ignores the rest. A null pointer
// is an instrument as it was made, and the model is then the one that the presets play, to the last bit (two builds held against each other: tools/engine-same.mjs).
#pragma once
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {
struct Deeds {
    static constexpr int MOST = 12, STEP = 16;
    // ---- a bore (Brass.cpp, Reed.cpp, Flue.cpp)
    // a place where its wall is not as it was made. A hole is a way out for what is slow (wc: under this it leaves, rad/s). What
    // stands in it (a dent, marbles, a rag) is air that has to squeeze: what is quick turns back (wc: over this it does), and a
    // share of it is lost in there
    struct Spot { enum What { NONE, HOLE, SQUEEZE, MASS } what = NONE; float at = 0.5f, wc = 0, lost = 0, share = 0; } spot[MOST];
    int spots = 0;
    // Ratios to the fitted horn. The ordinary track has no part map.
    struct Horn {
        double length = 1, rim = 1, loss = 1, pop = 1, width = 1;
    };
    const Horn* horn = nullptr;
    float deep = 0;        // cm of a pipe with finger holes that stand under water: a note whose open hole is down there ends in water (Reed.cpp)
    float slide = -1;      // semitones the slide is out, held there by a hand; under 0 the player moves it
    float shorter = 0;     // cm of the far end that water has filled
    float shut = 0;        // 0 the far end is open air, 1 a wall of water stands there
    bool stuck = false;    // and it is deeper than the breath can push: no air gets through at all
    float keep = 1;        // the share of the tubing that is there, counted from the mouth: under 1 a part was taken off
    float mouth = 0;       // and how wide the end then is, cm (its radius): 0 as it was made
    float mute = -1;       // MUTE's 0..1, or -1
    float cane = -1;       // how hard a single reed is, 0 soft .. 1 hard, where that is to be heard for itself (Reed.cpp); under 0: as REED has it
    float hiss = 1;        // how much is heard of the breath that leaks beside the lips
    // ---- what shakes the player: how far the lips are parted by it (mm), a value a sample
    const float* shake = nullptr;
    const float* far = nullptr; // and what sounds into the open end of the bore, a value a sample as well (Brass.cpp, Reed.cpp)
    const int* clock = nullptr; // (which sample of them it is now)
    // ---- wood, strings and skins (Bowed.cpp, Guitar.cpp and the drums say what each is to them)
    float air = 1;         // the air left in the body, 1 all of it
    float weight = 0;      // grams that lie on the plate or the skin
    float slack = 0;       // semitones the string has been let down (what plays it lowers the note itself): it is softer to the bow, and moves the body less
    float vent = 1;        // how much wider the way out of the body is than it was made: its air then rings higher (Guitar.cpp)
    float cut = 0;         // 0 the body is whole .. 1 it is sawn open: what is low goes round through the gap and is lost
    float aslant = 0;      // dB more of a pluck's pull goes along the top, where it rings long, than the player measured gave it (Guitar.cpp)
    float rough = 0;       // what is drawn over the string: 0 hair with rosin on it .. 1 bare wood

    // what it is made of, where that is not the usual (ui/table/materials.json, docs/MATERIALS.md)
    struct Other {
        float pitch = 1;       // how much higher the same shape sounds
        float weighs = 1;      // and how much heavier it is: a blow moves it less, and the air takes less of what it has
        float was = 0, wasUp = 0, now = 0, nowUp = 0; // what each loses, at 1 kHz and by how much more as it goes higher; of a string: what bends
        float stiff = 1;       // a string's stiffness against its pull
        bool is = false;
        // seconds to a thousandth, of what rang so long at hz: the part that the material took is the other's now, at the pitch it has now. The rest goes into the air and its cords
        double rings(double secs, double hz) const {
            const auto takes = [](double loss, double up, double f) { return loss * s88m::pow(f / 1000, up) * f / 2.2; }; // (6.9 / (pi f loss))
            const double all = 1 / std::max(1e-3, secs), own = std::min(.9 * all, takes(double(was), double(wasUp), hz));
            return std::min(30., 1 / ((all - own) / double(std::max(1.f, weighs)) + takes(double(now), double(nowUp), hz * double(pitch))));
        }
    } other;

    // a round hole of radius r mm through a wall t mm thick, into a bore of radius a mm: the inertia of the air in it
    static Spot hole(float at, float r, float a, float t) {
        const float te = (t + 1.5f * r) * 0.001f, k = r / a;
        return { Spot::HOLE, at, 343 * k * k / (2 * te), 0 };
    }
    // `open` of the area is left over a length of `cm`
    static Spot squeeze(float at, float cm, float open, float lost) {
        const float more = 1 / std::max(0.02f, open) - 1;
        return { Spot::SQUEEZE, at, std::min(2 * 343 / std::max(1e-4f, cm * 0.01f * more), 1e6f), lost };
    }
    // `grams` on a string that weighs so many to the metre and sounds hz over so many metres. at: from the bridge, a share of the whole
    static Spot mass(float at, float grams, float gramsToMetre, float metres, float hz, float lost) {
        return { Spot::MASS, at, 4 * gramsToMetre * metres * hz / std::max(.01f, grams), lost, grams / (gramsToMetre * metres) }; // (share: of what the whole string weighs. 2 Z / M, and Z is what a metre weighs times how fast its waves go)
    }
};

// THOSE PLACES ON A LINE that holds the trip out and back (Brass.cpp, Reed.cpp). Both kinds are the exact answer of a short wide opening (a
// mass of air across the bore) and of a short narrow one (a mass of air along it), so neither can add anything.
// On a string the line is its part from the bow to the finger and back, and what lies on it is a mass
struct Walls {
    struct Place { int what, at, back; float k, z, lost, g; } place[Deeds::MOST];
    int n;
    float leak, before; // what the holes let out, and the last sample's: what is heard of it is its rise
    // line: the trip, in samples. from: how far along the bore the line begins, and keep how much of the bore there is, both of the whole
    void set(const Deeds& d, double line, double from, double keep, double size, double fs) {
        for (int i = 0; i < d.spots && i < Deeds::MOST; ++i) {
            Place& q = place[i];
            const Deeds::Spot& p = d.spot[i];
            if (i >= n || q.what != p.what) { q.z = 0; q.g = 0; }
            q.what = double(p.at) > keep ? int(Deeds::Spot::NONE) : int(p.what); // (it is on the part that was taken off, or past the open end)
            const double at = std::clamp((double(p.at) - from) / std::max(.01, keep - from), .02, .98) * line / 2;
            q.at = std::max(3, int(at)); q.back = std::max(q.at + 2, int(line - at));
            const double x = s88m::tan(std::min(double(p.wc) * size / (2 * fs), 1.5)); // (bilinear)
            q.k = float(x / (1 + x)); q.lost = std::clamp(p.lost, 0.f, .9f);
        }
        n = std::min(d.spots, Deeds::MOST);
    }
    // the waves that go by, on the line itself. at(delay) is the sample so far back. end: 1 if the far end is a wall, -1 if it is open (the
    // line holds the trip back before it has been turned over)
    template <class At> void run(At&& at, float end) {
        leak = 0;
        for (int i = 0; i < n; ++i) {
            Place& q = place[i];
            if (q.what == Deeds::Spot::NONE) continue;
            q.g += (1 - q.g) * .002f;
            float &out = at(q.at), &in = at(q.back);
            const float a = out, r = end * in, x = q.what != Deeds::Spot::SQUEEZE ? a + r : a - r;
            const float v = q.k * (x - q.z), low = v + q.z; q.z = std::fabs(low + v) < 1e-20f ? 0.f : low + v; // (a one-pole low-pass, trapezoidal)
            if (q.what == Deeds::Spot::MASS) { const float m = a + r, e = (m - low) * q.g, left = 1 - q.lost * q.g; out = (a - e) * left; in = end * (r - e) * left; continue; } // (what is on a string moves with both sides of it)
            if (q.what == Deeds::Spot::HOLE) { const float e = -low * q.g; out = a + e; in = end * (r + e); leak -= e; }
            else { const float e = (x - low) * q.g, left = 1 - q.lost * q.g; out = (a - e) * left; in = end * (r + e) * left; }
        }
    }
    float heard() { const float x = leak - before; before = leak; return x; }
};
} // namespace s88
