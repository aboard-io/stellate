// THE PATH as it runs (docs/CUBE.md part two; the data, Path, in Model.h): a point walking from place to place, worked
// out at the control rate as the MSEG is (Mseg.h), so a place is met to the block. A voice has one walker for each of
// its patch's paths, started with the note.
//
// The walk: seg is the place headed for, from where the leg began (a, the place left: from), t ms into the leg. Arriving
// at a place: if it is where a held note turns (the release point, or with none the last place), a loop point before it
// sends the walk back there over that place's time, else it holds. Let go with a release point: on from where it is to
// the place after it, then to the last, held there (the loop is over). Let go without one: nothing changes.
#pragma once
#include "Model.h"
#include <algorithm>

namespace s88 {

struct PathRt {
    int seg = 0, from = 0; // the place headed for, the place it left
    double t = 0;          // ms into the leg
    float f = 0;           // how far along it, 0..1
    float a[3] = {}, at[3] = {}; // where the leg began; where it is (0..127 an axis)
    bool rel = false, hold = true;
};

// a leg's time: the place's own ms, or its division at the tempo
inline double pathLegMs(const Path& P, int i, double bpm) {
    const Place& q = P.pl[size_t(std::clamp(i, 0, pathMax - 1))];
    return std::max(0.0, q.sync > 0 ? SYNC_BEATS[std::clamp(q.sync, 0, 12)] * 60000 / std::max(1.0, bpm) : double(q.time));
}
inline float pathEase(float x, int smooth) { return smooth ? x * x * (3 - 2 * x) : x; }

inline void pathStart(PathRt& r, const Path& P) {
    r = PathRt();
    if (P.n <= 0) return;
    for (int k = 0; k < 3; ++k) r.a[k] = r.at[k] = P.pl[0].p[k];
    r.seg = P.n > 1 ? 1 : 0;
    r.hold = P.n <= 1 || P.rel == 0; // (a release point on the first place: held there)
}

// advance ms; released: the key is up
inline void pathStep(PathRt& r, const Path& P, bool released, double ms, double bpm) {
    if (P.n <= 0) return;
    const bool hasRel = P.rel >= 0 && P.rel < P.n;
    if (released && !r.rel) {
        r.rel = true;
        if (hasRel) { // on from where it is, to the place after the release point (the last: to it)
            for (int k = 0; k < 3; ++k) r.a[k] = r.at[k];
            r.seg = std::min(P.rel + 1, P.n - 1);
            r.t = 0; r.f = 0;
            r.hold = false;
        }
    }
    double left = ms;
    for (int guard = 0; guard < 64 && !r.hold; ++guard) {
        const int i = std::clamp(r.seg, 0, P.n - 1);
        const Place& q = P.pl[size_t(i)];
        const double T = pathLegMs(P, i, bpm);
        if (r.t + left < T) {
            r.t += left;
            r.f = float(r.t / T);
            const float e = pathEase(r.f, q.smooth);
            for (int k = 0; k < 3; ++k) r.at[k] = r.a[k] + (q.p[k] - r.a[k]) * e;
            return;
        }
        left -= std::max(0.0, T - r.t);
        for (int k = 0; k < 3; ++k) r.a[k] = r.at[k] = q.p[k];
        r.from = i; r.t = 0; r.f = 0;
        // arrived at place i: where a held note turns (the release point; let go, or with none, the last place)
        const int turn = hasRel && !r.rel ? P.rel : P.n - 1;
        if (i == turn || i == P.n - 1) { // (the last place turns too: a note held again after it went past the release point)
            const bool loops = P.loop >= 0 && P.loop < turn && !(r.rel && hasRel);
            if (loops) r.seg = P.loop;
            else { r.seg = i; r.hold = true; }
        } else r.seg = i + 1;
        if (left <= 0) break;
    }
}

} // namespace s88
