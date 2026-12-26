// The engine's oscillator library (docs/STELLATE88.md section 31): an OSC's waves past the classic ones, as single cycles
// worked out when a song first has the wave (need: off the audio thread) and kept band-limited as octave mip levels (level l keeps harmonics 1..512 >> l), so no wave
// folds over on the high keys (a level is eight times as many points as harmonics at least, so the linear read's images
// stay 60 dB down). A wave is a row of frames; an OSC's SHAPE (its `pos`) moves along the row between them.
// ORGAN's frames are a cycle of its 16' (half the note's rate: the 16' and 5 1/3' drawbars sit under the note).
#pragma once
#include "Model.h"
#include <algorithm>
#include <atomic>
#include <memory>
#include <vector>

namespace s88 {

struct OscLib {
    static constexpr int H0 = 512, N0 = 4096, levels = 10;
    static int size(int l) { return std::max(512, N0 >> l); }
    static int offset(int l) { int o = 0; for (int k = 0; k < l; ++k) o += size(k); return o; }
    static constexpr int perFrame = 4096 + 2048 + 1024 + 512 * 7;
    int count[W_COUNT] = {};                    // each library wave's frames
    std::atomic<const float*> rows[W_COUNT] {}; // and those frames, perFrame each; none until it is needed
    mutable std::atomic<uint32_t> asked { 0 };  // waves a voice wanted that were not there (a bit each from W_LIB0): silent, and made at the next needAsked
    void need(int w);
    void needAsked() { if (const uint32_t a = asked.exchange(0)) for (int w = W_LIB0; w <= W_LIB1; ++w) if ((a >> (w - W_LIB0)) & 1) need(w); }
    OscLib();
    // the level for a phase step (cycles a sample): every harmonic it keeps under Nyquist
    static int levelFor(double inc) {
        const double h = 0.5 / std::max(inc, 1e-9);
        int l = 0;
        while (l < levels - 1 && (H0 >> l) > h) ++l;
        return l;
    }
    static float at(const float* row, int frame, int l, double p) { // linear, phase in [0, 1)
        const int n = size(l);
        const float* t = row + size_t(frame) * perFrame + offset(l);
        const double x = p * n;
        int i = int(x);
        const float f = float(x - i);
        i &= n - 1;
        return t[i] + (t[(i + 1) & (n - 1)] - t[i]) * f;
    }
    // a wave at shape (0..1 along its frames)
    float wave(int w, int l, double p, float shape) const {
        const float* row = rows[w].load(std::memory_order_acquire);
        if (row == nullptr) { asked.fetch_or(1u << (w - W_LIB0), std::memory_order_relaxed); return 0; }
        const int n = count[w];
        if (n <= 1) return at(row, 0, l, p);
        const float x = std::clamp(shape, 0.f, 1.f) * float(n - 1);
        const int i = std::min(n - 2, int(x));
        const float f = x - float(i), a = at(row, i, l, p);
        return f > 0 ? a + (at(row, i + 1, l, p) - a) * f : a;
    }
    // a frame's level 0 (tests)
    const float* frame0(int w, int i) { need(w); return rows[w].load() + size_t(std::clamp(i, 0, std::max(0, count[w] - 1))) * perFrame; }
};
OscLib& oscLib();

// SUPERSAW: the seven saws' offsets from the note at full detune (the late-90s virtual-analog spread, from published measurements)
extern const double SUPERSAW_OFF[7];

} // namespace s88
