// The vocal tract's shape in Story's two modes (spec section 21.3; the data: TractData.h, from tools/tract_fit.cpp):
// an area function from (q1, q2), the (q1, q2) plane's formants (the grid, at 17.5 cm), the (q1, q2) that has given
// formants (Newton's method on the grid), the vowel square's corners, and the directions in the plane that open the jaw
// (F1 up) and move the tongue forward (F2 up), for OPEN, TONGUE and the singer's F1 tuning.
#pragma once
#include "TractData.h"
#include <algorithm>
#include <cmath>
#include "Maths.h"

namespace s88 {
namespace tract {

constexpr int NS = 44;

// A(x) = pi/4 (OMEGA + q1 PHI1 + q2 PHI2)^2, cm2 (a vowel never narrower than 0.2 cm2: the consonants close it)
inline void areaFromQ(float q1, float q2, float* a) {
    for (int i = 0; i < NS; ++i) {
        const float d = std::max(0.5f, OMEGA[i] + q1 * PHI1[i] + q2 * PHI2[i]);
        a[i] = 0.78539816f * d * d;
    }
}

// the grid's formants at (q1, q2): F1 F2 F3 B1 B2 B3 (bilinear, clamped to the square)
inline void formantsAt(float q1, float q2, float* f6) {
    const float x = std::clamp((q1 - Q1_LO) / (Q1_HI - Q1_LO), 0.f, 1.f) * float(GRID - 1);
    const float y = std::clamp((q2 - Q2_LO) / (Q2_HI - Q2_LO), 0.f, 1.f) * float(GRID - 1);
    const int i = std::min(GRID - 2, int(x)), j = std::min(GRID - 2, int(y));
    const float u = x - float(i), v = y - float(j);
    for (int k = 0; k < 6; ++k) {
        const float a = FGRID[j][i][k] + (FGRID[j][i + 1][k] - FGRID[j][i][k]) * u;
        const float b = FGRID[j + 1][i][k] + (FGRID[j + 1][i + 1][k] - FGRID[j + 1][i][k]) * u;
        f6[k] = a + (b - a) * v;
    }
}

// the vowel square (0..127 each way) to (q1, q2) and back
inline void squareToQ(float x, float y, float& q1, float& q2) {
    q1 = Q1_LO + (Q1_HI - Q1_LO) * std::clamp(x / 127, 0.f, 1.f);
    q2 = Q2_LO + (Q2_HI - Q2_LO) * std::clamp(y / 127, 0.f, 1.f);
}
inline void qToSquare(float q1, float q2, float& x, float& y) {
    x = std::clamp((q1 - Q1_LO) / (Q1_HI - Q1_LO), 0.f, 1.f) * 127;
    y = std::clamp((q2 - Q2_LO) / (Q2_HI - Q2_LO), 0.f, 1.f) * 127;
}

// the (q1, q2) whose F1 and F2 (17.5 cm) are f1, f2, from a start near it (Newton's method in log frequency; a start of
// NAN: the grid's nearest point first). Returns the remaining error (log, rms of the two)
inline float qFromFormants(float f1, float f2, float& q1, float& q2) {
    const float l1 = s88m::log(std::max(50.f, f1)), l2 = s88m::log(std::max(100.f, f2));
    if (!(q1 == q1) || !(q2 == q2)) {
        float best = 1e9f;
        for (int j = 0; j < GRID; ++j) for (int i = 0; i < GRID; ++i) {
            const float d1 = s88m::log(FGRID[j][i][0]) - l1, d2 = s88m::log(FGRID[j][i][1]) - l2, e = d1 * d1 + d2 * d2;
            if (e < best) { best = e; q1 = Q1_LO + (Q1_HI - Q1_LO) * float(i) / float(GRID - 1); q2 = Q2_LO + (Q2_HI - Q2_LO) * float(j) / float(GRID - 1); }
        }
    }
    float e = 0;
    const float h1 = (Q1_HI - Q1_LO) / float(GRID - 1) * 0.5f, h2 = (Q2_HI - Q2_LO) / float(GRID - 1) * 0.5f;
    for (int it = 0; it < 8; ++it) {
        float f[6], a[6], b[6];
        formantsAt(q1, q2, f);
        formantsAt(q1 + h1, q2, a);
        formantsAt(q1, q2 + h2, b);
        const float r1 = s88m::log(f[0]) - l1, r2 = s88m::log(f[1]) - l2;
        e = std::sqrt(0.5f * (r1 * r1 + r2 * r2));
        if (e < 1e-4f) break;
        const float j11 = (s88m::log(a[0]) - s88m::log(f[0])) / h1, j12 = (s88m::log(b[0]) - s88m::log(f[0])) / h2;
        const float j21 = (s88m::log(a[1]) - s88m::log(f[1])) / h1, j22 = (s88m::log(b[1]) - s88m::log(f[1])) / h2;
        const float det = j11 * j22 - j12 * j21;
        float d1, d2;
        if (std::fabs(det) > 1e-6f) { d1 = (j22 * r1 - j12 * r2) / det; d2 = (-j21 * r1 + j11 * r2) / det; }
        else { d1 = j11 * r1 + j21 * r2; d2 = j12 * r1 + j22 * r2; } // (a gradient step where the plane folds)
        const float m = std::max(std::fabs(d1) / (4 * h1), std::fabs(d2) / (4 * h2));
        if (m > 1) { d1 /= m; d2 /= m; }
        q1 = std::clamp(q1 - d1, Q1_LO, Q1_HI);
        q2 = std::clamp(q2 - d2, Q2_LO, Q2_HI);
    }
    return e;
}

// the direction in the plane that moves F1 (k 0) or F2 (k 1) up and the other least: a unit step's change in q
inline void gradientOf(int k, float q1, float q2, float& g1, float& g2) {
    const float h1 = (Q1_HI - Q1_LO) / float(GRID - 1), h2 = (Q2_HI - Q2_LO) / float(GRID - 1);
    float f[6], a[6], b[6];
    formantsAt(q1, q2, f);
    formantsAt(std::min(Q1_HI, q1 + h1), q2, a);
    formantsAt(q1, std::min(Q2_HI, q2 + h2), b);
    g1 = (s88m::log(a[k]) - s88m::log(f[k])) / h1;
    g2 = (s88m::log(b[k]) - s88m::log(f[k])) / h2;
    const float n = std::sqrt(g1 * g1 + g2 * g2);
    if (n > 1e-6f) { g1 /= n; g2 /= n; } else { g1 = k ? 0.f : 1.f; g2 = k ? 1.f : 0.f; }
}

// The lip taper and the two flat-topped constrictions shared by moving mouths.
template<class Frame> inline void constrict(const Frame& F, float* a) {
    if (F.lips > 0) for (int j = tract::NS - 4; j < tract::NS; ++j) a[j] *= 1 - 0.85f * F.lips * float(j - (tract::NS - 5)) / 4;
    auto gesture = [&](float cx, float ca, float w, float wd) {
        if (w <= 1e-4f) return;
        for (int j = 0; j < tract::NS; ++j) {
            const float x = float(j) / float(tract::NS - 1), u = (x - cx) / wd;
            if (u <= -1 || u >= 1) continue;
            const float au = std::fabs(u), v = au < 0.45f ? 0.f : (au - 0.45f) / 0.55f, g = (1 - v * v) * (1 - v * v) * w; // (a flat top: the constriction reaches its area over a few points)
            a[j] -= g * (a[j] - std::min(a[j], ca));
        }
    };
    gesture(F.cx2, F.ca2, F.cw2, 0.08f);
    gesture(F.cx, F.ca, F.cw, F.cx > 0.97f ? 0.06f : 0.05f);
}

} // namespace tract
} // namespace s88
