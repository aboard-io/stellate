// Per-instrument resonator, before the desk. No room reflections here.
// The bridge sees the sum of the keys. A bank of damped rotating modes
// represents the open strings. Four short paths scatter energy through
// the body, with greater loss at high frequencies. No audio-thread allocation.
#pragma once
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {

class Soundboard {
    struct Mode {
        float x = 0, y = 0, pitch = -1000, c = 0, s = 0, decay = 0, input = 0;
    } modes[88];
    struct Path {
        float line[1536] = {}, low = 0, gain = 0;
        int length = 1, head = 0;
        float read(float lp) { low += lp * (line[head] - low); return low; }
        void put(float x) { line[head] = x; if (++head == length) head = 0; }
    } path[4];
    float lp = 0, stop = 0;
    int remaining = 0, tail = 0;
    double rate = 0;

public:
    void reset() {
        for (auto& m : modes) m.x = m.y = 0;
        for (auto& p : path) {
            std::fill_n(p.line, p.length, 0.f);
            p.low = 0; p.head = 0;
        }
        remaining = 0;
    }
    void prepare(double sr) {
        rate = sr;
        // Householder reflection has unit gain. Each round trip loses
        // 60 dB in 190 ms at DC. The low pass shortens the treble decay.
        constexpr double ms[] = { 2.39, 3.73, 5.17, 7.09 };
        for (int i = 0; i < 4; ++i) {
            Path& p = path[i];
            p.length = std::clamp(int(sr * ms[i] * 0.001 + 0.5), 1, 1536);
            p.gain = float(s88m::exp(-6.907755 * p.length / (sr * 0.19)));
        }
        lp = float(1 - s88m::exp(-24000 / sr));
        stop = float(s88m::exp(-6.907755 / (sr * 0.070)));
        tail = int(sr * 4);
        for (auto& m : modes) m.pitch = -1000;
        reset();
    }
    void silence() { if (remaining) reset(); }

    template<class Pitch>
    bool process(float* left, float* right, int n, bool input, const bool* open, Pitch pitch, float board, float strings) {
        if (input) remaining = tail;
        if (!remaining) return false;
        int live[88], count = 0;
        for (int k = 0; k < 88; ++k) {
            Mode& m = modes[k];
            if (!open[k] && std::fabs(m.x) + std::fabs(m.y) < 1e-9f) { m.x = m.y = 0; continue; }
            const float key = float(pitch(k + 21));
            if (key != m.pitch) {
                m.pitch = key;
                const double f = std::min(0.45 * rate, 440 * s88m::exp2((key - 69.) / 12));
                const double w = 6.283185307179586 * f / rate;
                m.c = float(s88m::cos(w)); m.s = float(s88m::sin(w));
                m.decay = float(s88m::exp(-6.907755 * (1 + f / 550) / (rate * 2.4)));
                m.input = 2 * (1 - m.decay);
            }
            live[count++] = k;
        }
        for (int i = 0; i < n; ++i) {
            const float x = (left[i] + right[i]) * 0.5f;
            float sum = 0;
            for (int j = 0; j < count; ++j) {
                const int k = live[j];
                Mode& m = modes[k];
                const float r = open[k] ? m.decay : stop;
                const float u = r * (m.c * m.x - m.s * m.y);
                m.y = r * (m.s * m.x + m.c * m.y);
                m.x = u + (open[k] ? m.input * x : 0);
                sum += m.x;
            }
            const float ring = sum * (strings * 0.005f);
            const float p = path[0].read(lp), q = path[1].read(lp), r = path[2].read(lp), s = path[3].read(lp);
            const float h = (p + q + r + s) * 0.5f;
            const float bridge = (x + ring) * 0.5f;
            path[0].put(bridge + (p - h) * path[0].gain);
            path[1].put(bridge + (q - h) * path[1].gain);
            path[2].put(-bridge + (r - h) * path[2].gain);
            path[3].put(bridge + (s - h) * path[3].gain);
            left[i] += ring + (p - r) * (board * 0.004f);
            right[i] += ring + (q + s) * (board * 0.004f);
        }
        remaining -= input ? 0 : n;
        if (remaining <= 0) reset();
        return true;
    }
};
} // namespace s88
