// The multi-stage envelope (MSEG, docs/STELLATE88.md section 64) as it runs: up to 16 points with curves, a sustain
// point, a loop (REPEAT, ALTERNATE: back and forth, HOLD: through to the end and held there) and the output inverted.
// It is worked out at the control rate (a block of 16 samples), as the ADSR is, so a point is met to the block.
//
// The walk: seg is the point being headed for, from the level the last left (from), t ms into the leg. Arriving at a
// point: the sustain point holds while the key is down (no loop); the loop's end goes back to its start (REPEAT: at once,
// the leg into ls+1 starting at ls's level) or turns round (ALTERNATE: the legs walked backwards, each in its own time,
// to ls, then forwards again); the last point holds. Let go: on from the point after the sustain point (or after the
// loop's end), from where it is; with none after, the output falls away over relMs (the envelope's R), as the ADSR's
// release does. EnvRt runs either kind (the PARAPHONIC track's shared envelopes, section 65).
#pragma once
#include "Model.h"
#include "Maths.h"
#include <algorithm>

namespace s88 {

struct MsegRt {
    int seg = 0, dir = 1;      // the point headed for; 1 forwards, -1 backwards (ALTERNATE)
    float t = 0, from = 0;     // ms into the leg; the level it started from
    float raw = 0, out = 0;    // the level (0..1) and the output (inverted or not)
    bool rel = false, tail = false, hold = false, done = false;
};

/// Shape one segment of a multi-stage envelope.
/// @param x Fraction of the segment elapsed, from 0 to 1.
/// @param c Curve from −1 to 1. Zero is linear. Positive values start fast
/// and slow down. Negative values start slowly and accelerate.
/// @return Fraction of the level change to apply.
inline float msegCurve(float x, float c) {
    if (c > -1e-3f && c < 1e-3f) return x;
    const float k = c * 6;
    return float((1 - s88m::exp(-double(k) * x)) / (1 - s88m::exp(-double(k))));
}

// the level along the leg into point i (from `from`, the leg walked forwards or backwards), x 0..1
inline float msegLeg(const Mseg& m, const MsegRt& r, int i, float x) {
    // backwards (ALTERNATE's return): the leg out of point i+1 into i, walked the other way: its curve mirrored
    const float c = r.dir > 0 ? m.c[i] : -m.c[std::min(i + 1, m.n - 1)];
    return r.from + (m.l[i] - r.from) * msegCurve(std::clamp(x, 0.f, 1.f), c);
}

// how long the leg into point i takes (backwards, the leg it walks back along: the one out of i+1)
inline float msegLegMs(const Mseg& m, int i, int dir) { return std::max(0.f, dir > 0 ? m.t[i] : m.t[std::min(i + 1, m.n - 1)]); }

/// Advance the envelope by one control interval. Releasing a key resumes
/// the envelope from its current level toward the point after sustain or the
/// end of the loop. If no point follows, the release time controls the fade.
/// @param r Per-voice state. Each call updates it in place.
/// @param m Envelope points and loop settings.
/// @param released True once the key is up.
/// @param ms Elapsed time in milliseconds.
/// @param relMs Release time in milliseconds after the final point.
/// @param fast Use the 12 ms fade for a stolen voice.
/// @return Envelope level after inversion, or zero when the voice ends.
inline float msegStep(MsegRt& r, const Mseg& m, bool released, double ms, float relMs, bool fast) {
    if (r.done) return 0;
    if (fast && !r.tail) { r.tail = true; r.rel = true; }
    if (released && !r.rel) { // let go: on from the point after the sustain (or the loop's end), from where it is
        r.rel = true;
        r.hold = false;
        const int rs = m.sus >= 0 && m.loop != ML_HOLD ? m.sus + 1 : (m.loop == ML_REPEAT || m.loop == ML_ALTERNATE) ? m.le + 1 : r.seg >= m.n ? m.n : -1;
        if (rs > 0 && rs < m.n) { r.seg = rs; r.t = 0; r.from = r.raw; r.dir = 1; }
        else if (rs < 0 && r.seg < m.n) { /* no sustain, no loop: it runs on through its points */ }
        else r.tail = true;
    }
    if (r.tail) {
        const double rm = fast ? 12.0 : std::max(1.0, double(relMs));
        r.out -= r.out * float(1 - s88m::exp(-4.6 * ms / rm));
        if (r.out < 2e-4f) { r.out = 0; r.done = true; }
        return r.out;
    }
    float left = float(ms);
    for (int guard = 0; guard < 64 && !r.hold; ++guard) {
        const int i = r.seg;
        if (i < 0 || i >= m.n) { r.hold = true; break; }
        const float T = msegLegMs(m, i, r.dir);
        if (r.t + left < T) { r.t += left; r.raw = msegLeg(m, r, i, r.t / T); left = 0; break; }
        left -= std::max(0.f, T - r.t);
        r.raw = m.l[i];
        r.from = r.raw;
        r.t = 0;
        // arrived at point i: what next
        const bool looping = !r.rel && (m.loop == ML_REPEAT || m.loop == ML_ALTERNATE);
        if (looping && r.dir > 0 && i == m.le) {
            if (m.loop == ML_REPEAT) { r.seg = m.ls + 1; r.from = m.l[m.ls]; }
            else { r.dir = -1; r.seg = i - 1; }
        } else if (looping && r.dir < 0 && i == m.ls) { r.dir = 1; r.seg = i + 1; }
        else if (!r.rel && i == m.sus && m.loop == ML_NONE) { r.hold = true; }
        else if (r.dir < 0) r.seg = i - 1;
        else if (i + 1 >= m.n) { r.seg = m.n; if (r.rel) r.tail = true; else r.hold = true; }
        else r.seg = i + 1;
        if (left <= 0 && !r.tail) break;
        if (r.tail) break;
    }
    r.out = m.inv ? 1 - r.raw : r.raw;
    return r.out;
}

// an envelope of either kind, as a value and a stage: the ADSR (st 1 attack, 2 decay and sustain, 4 release, 0 done) or
// the MSEG. trigger() starts it again from where it is (a retrigger), release() lets it go
struct EnvRt {
    float v = 0;
    int st = 0;
    MsegRt mg;
    void trigger() { st = 1; const float o = mg.out; mg = MsegRt(); mg.from = mg.raw = o; mg.out = o; }
    void release() { if (st && st < 4) st = 4; }
    bool on() const { return st != 0; }
    float step(const Env& e, double ms) {
        if (st == 0) return v = 0;
        if (e.m.n > 0) {
            v = msegStep(mg, e.m, st == 4, ms, e.r, false);
            if (mg.done) { st = 0; v = 0; }
            return v;
        }
        if (st == 1) { v += float(ms / std::max(0.02, double(e.a))); if (v >= 1) { v = 1; st = 2; } }
        else if (st == 2) v += (e.s / 100 - v) * float(1 - s88m::exp(-4.6 * ms / std::max(0.02, double(e.d))));
        else if (st == 4) { v -= v * float(1 - s88m::exp(-4.6 * ms / std::max(0.02, double(e.r)))); if (v < 2e-4f) { v = 0; st = 0; } }
        mg.out = v;
        return v;
    }
};

} // namespace s88
