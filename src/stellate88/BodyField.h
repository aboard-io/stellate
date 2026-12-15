// Building blocks for what rings around an instrument's own sound (docs/PIANO.md 9.9). Any kind or the rack may use
// them; PianoField.h is the first:
//   ModalBank  a bank of resonators, each a complex one-pole (a mode: its pole, its drive, its gains to left and right),
//              all driven by one input. Run on the modes that are live only, packed in lanes of eight, at a reduced
//              rate (a third of 48 kHz: modes up to about 6 kHz). The caller says which modes are live and sets
//              their poles (Zambon, Lehtonen and Bank 2008: a bank of second-order resonators for the strings the
//              pedal opens; Bank et al. 2010: driven one way from the struck strings, so stable for any coupling)
//   NearField  a body's near field in stereo: a few early reflections a channel (a lid, a rim, a floor), each
//              darkened by its own one-pole, from both channels in its own mix, so left and right differ; and a few
//              short body modes, their own balance in each channel. The reflections are high-passed before they are
//              added, so they add nothing below about 200 Hz (four one-poles at 300 Hz: in the bass they would add
//              up in phase, a rumble). The reflections and
//              modes then pass two short all-passes a channel, their delays apart, which turn each partial's phase by
//              a different amount left and right and leave its level: the channels decorrelate a little. The dry
//              sound passes untouched (its attack is not smeared). No reverb
#pragma once
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {
namespace field {

constexpr double TAU = 6.283185307179586;

template <int MAXM> struct ModalBank {
    // every mode's state and its numbers, in place (index = the caller's mode number)
    float zr[MAXM] = {}, zi[MAXM] = {}, pr[MAXM] = {}, pi[MAXM] = {}, g[MAXM] = {}, gl[MAXM] = {}, gr[MAXM] = {};
    // the live ones, packed: their numbers, and a copy of their state run in lanes of eight
    int live[MAXM] = {}, nLive = 0;
    alignas(16) float lzr[MAXM + 8], lzi[MAXM + 8], lpr[MAXM + 8], lpi[MAXM + 8], lg[MAXM + 8], lgl[MAXM + 8], lgr[MAXM + 8];
    // a mode's pole from its frequency and loss (1/s of amplitude) at the bank's rate
    void tune(int m, double hz, double loss, double rate) {
        const double r = s88m::exp(-loss / rate), w = TAU * hz / rate;
        pr[m] = float(r * s88m::cos(w)); pi[m] = float(r * s88m::sin(w));
    }
    // the drive for a coupling c (1/s): at the mode's own frequency it answers c / loss of what drives it
    static float drive(double couple, double rate) { return float(2 * couple / rate); }
    void clear(int m) { zr[m] = zi[m] = 0; }
    bool quiet(int m, float floor) const { return std::fabs(zr[m]) + std::fabs(zi[m]) < floor; }
    // the live set: the caller's list. Packs their state (and pads to a lane of eight with silent modes)
    void gather(const int* ms, int n) {
        nLive = n;
        for (int j = 0; j < n; ++j) {
            const int m = live[j] = ms[j];
            lzr[j] = zr[m]; lzi[j] = zi[m]; lpr[j] = pr[m]; lpi[j] = pi[m]; lg[j] = g[m]; lgl[j] = gl[m]; lgr[j] = gr[m];
        }
        for (int j = n; j < ((n + 7) & ~7); ++j) lzr[j] = lzi[j] = lpr[j] = lpi[j] = lg[j] = lgl[j] = lgr[j] = 0;
    }
    void scatter() {
        for (int j = 0; j < nLive; ++j) { const int m = live[j]; zr[m] = kind_snap(lzr[j]); zi[m] = kind_snap(lzi[j]); }
    }
    // one sample of the live modes: x in, the sum to l and r
    void tick(float x, float& l, float& r) {
        float al[8] = {}, ar[8] = {};
        const int n = (nLive + 7) & ~7;
        for (int j = 0; j < n; j += 8)
            for (int k = 0; k < 8; ++k) {
                const int i = j + k;
                const float a = lzr[i] * lpr[i] - lzi[i] * lpi[i] + lg[i] * x, b = lzr[i] * lpi[i] + lzi[i] * lpr[i];
                lzr[i] = a; lzi[i] = b;
                al[k] += a * lgl[i]; ar[k] += a * lgr[i];
            }
        l = ((al[0] + al[1]) + (al[2] + al[3])) + ((al[4] + al[5]) + (al[6] + al[7]));
        r = ((ar[0] + ar[1]) + (ar[2] + ar[3])) + ((ar[4] + ar[5]) + (ar[6] + ar[7]));
    }
    static float kind_snap(float v) { return v < 1e-15f && v > -1e-15f ? 0.f : v; }
};

struct NearField {
    static constexpr int TAPS = 5, LEN = 1024, MODES = 4; // (LEN: 8 ms whole at 96 kHz; shorter in proportion above)
    float line[2][LEN] = {};
    int at = 0, len = LEN;
    struct Tap { int d = 1; float g = 0, lp = 1, y = 0, own = 1, other = 0; } tap[2][TAPS];
    static constexpr int HP = 4; // (one-pole high-passes in a row on the reflections)
    float hpA = 0, hx[2][HP] = {}, hy[2][HP] = {};
    struct Mode { float a1 = 0, a2 = 0, g = 0, y1 = 0, y2 = 0, gl = 0, gr = 0; } mode[MODES];
    // the two channels' own all-passes (two each, their delays apart): every partial's phase turned by its own amount
    // in each channel, its level not at all, so left and right part a little (the decorrelation)
    static constexpr int AP = 2, APLEN = 160;
    float ap[2][AP][APLEN] = {};
    int apLen[2][AP] = {}, apAt[2][AP] = {};
    float apG = 0.5f;
    float mx1 = 0, mx2 = 0, dry = 1;
    // the reflections: ms delays, gains, darkening (the one-pole's corner, Hz) and each one's mix of the two channels,
    // left then right; the body modes: Hz, Q, gain, and their balance left and right
    struct Reflection { double ms, gain, hz, own; };
    struct BodyMode { double hz, q, gain, left, right; };
    void prepare(double sr, const Reflection (&refl)[2][TAPS], const BodyMode (&modes)[MODES], double hpHz) {
        static constexpr double AP_MS[2][AP] = { { 0.31, 0.83 }, { 0.47, 0.67 } };
        for (int c = 0; c < 2; ++c) for (int k = 0; k < AP; ++k) apLen[c][k] = std::clamp(int(AP_MS[c][k] * 1e-3 * sr + 0.5), 1, APLEN);
        len = std::min(LEN, std::max(16, int(sr * 0.0085)));
        const double fit = std::min(1.0, (len - 2) / (sr * 0.0085));
        for (int c = 0; c < 2; ++c)
            for (int i = 0; i < TAPS; ++i) {
                Tap& t = tap[c][i];
                const Reflection& r = refl[c][i];
                t.d = std::clamp(int(r.ms * 1e-3 * sr * fit + 0.5), 1, len - 1);
                t.g = float(r.gain);
                t.lp = float(1 - s88m::exp(-TAU * std::min(r.hz, 0.45 * sr) / sr));
                t.own = float(r.own); t.other = float(1 - std::fabs(r.own)) * (i & 1 ? -1.f : 1.f);
            }
        hpA = float(s88m::exp(-TAU * hpHz / sr));
        for (int k = 0; k < MODES; ++k) {
            const BodyMode& b = modes[k];
            const double w = TAU * std::min(b.hz, 0.45 * sr) / sr, rr = s88m::exp(-w / (2 * b.q));
            mode[k].a1 = float(2 * rr * s88m::cos(w)); mode[k].a2 = float(-rr * rr);
            mode[k].g = float((1 - rr * rr) / 2 * b.gain); mode[k].gl = float(b.left); mode[k].gr = float(b.right);
        }
        reset();
    }
    void reset() {
        for (auto& c : line) std::fill_n(c, LEN, 0.f);
        for (auto& c : tap) for (auto& t : c) t.y = 0;
        for (int c = 0; c < 2; ++c) for (int k = 0; k < HP; ++k) hx[c][k] = hy[c][k] = 0;
        for (auto& m : mode) m.y1 = m.y2 = 0;
        for (auto& c : ap) for (auto& a : c) std::fill_n(a, APLEN, 0.f);
        for (auto& c : apAt) for (int& a : c) a = 0;
        mx1 = mx2 = 0;
        at = 0;
    }
    // the gain each reflection has now (the caller's: a lid opening or shutting), and its darkening
    void set(int c, int i, double gain, double hz, double sr) { tap[c][i].g = float(gain); tap[c][i].lp = float(1 - s88m::exp(-TAU * std::min(hz, 0.45 * sr) / sr)); }
    // in place on a block; true while anything rings
    bool process(float* left, float* right, int n) {
        float peak = 0;
        for (int i = 0; i < n; ++i) {
            const float L = left[i], R = right[i];
            line[0][at] = L; line[1][at] = R;
            float add[2] = { 0, 0 };
            for (int c = 0; c < 2; ++c) {
                const float* own = line[c];
                const float* oth = line[1 - c];
                for (int k = 0; k < TAPS; ++k) {
                    Tap& t = tap[c][k];
                    int j = at - t.d; if (j < 0) j += len;
                    const float x = t.own * own[j] + t.other * oth[j];
                    t.y = BodyFieldSnap(t.y + t.lp * (x - t.y));
                    add[c] += t.g * t.y;
                }
                // (four one-pole high-passes: the reflections, which add up in phase in the bass, add nothing there)
                float h = add[c];
                for (int k = 0; k < HP; ++k) { const float y = hpA * (hy[c][k] + h - hx[c][k]); hx[c][k] = h; hy[c][k] = BodyFieldSnap(y); h = y; }
                add[c] = h;
            }
            const float m = 0.5f * (L + R);
            float ml = 0, mr = 0;
            for (Mode& b : mode) {
                const float y = b.g * (m - mx2) + b.a1 * b.y1 + b.a2 * b.y2;
                b.y2 = b.y1; b.y1 = y;
                if (std::fabs(b.y1) + std::fabs(b.y2) < 1e-11f) b.y1 = b.y2 = 0; // (a float two-pole can hold a tiny limit cycle)
                ml += y * b.gl; mr += y * b.gr;
            }
            mx2 = mx1; mx1 = m;
            float o[2] = { add[0] + ml, add[1] + mr }; // (the wet alone: the dry's own attack is not smeared)
            for (int c = 0; c < 2; ++c)
                for (int k = 0; k < AP; ++k) { // (out = -g in + held, held = in + g out)
                    float& h = ap[c][k][apAt[c][k]];
                    const float y = h - apG * o[c];
                    h = BodyFieldSnap(o[c] + apG * y);
                    if (++apAt[c][k] >= apLen[c][k]) apAt[c][k] = 0;
                    o[c] = y;
                }
            left[i] = dry * L + o[0];
            right[i] = dry * R + o[1];
            peak = std::max(peak, std::fabs(add[0]) + std::fabs(add[1]) + std::fabs(ml) + std::fabs(mr) + std::fabs(o[0]) + std::fabs(o[1]));
            if (++at == len) at = 0;
        }
        return peak > 1e-9f;
    }
    static float BodyFieldSnap(float v) { return v < 1e-15f && v > -1e-15f ? 0.f : v; } // (well under any sound: the tail ends in zeros)
};

} // namespace field
} // namespace s88
