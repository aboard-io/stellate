// Track-local bridge and body. The input is the sum of the sounding keys.
// Only struck keys need a complete course. The pedal can expose the
// fundamental of every other string without building 88 full courses.
#pragma once
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {

class Soundboard {
    struct Mode {
        float x = 0, y = 0, c = 0, s = 0, decay = 0, drive = 0;
        void tune(double rate_, double hz, double t60, float gain) {
            const double w = 6.283185307179586 * hz / rate_;
            c = float(s88m::cos(w)); s = float(s88m::sin(w));
            decay = float(s88m::exp(-6.907755 / (rate_ * t60)));
            drive = 2 * (1 - decay) * gain;
        }
        float tick(float in, float damp) {
            const float r = (damp) != 0 ? damp : decay;
            const float u = r * (c * x - s * y);
            y = r * (s * x + c * y);
            return x = u + drive * in;
        }
        bool quiet() const { return std::fabs(x) + std::fabs(y) < 1e-9f; }
    };
    struct Course {
        Mode center, low, high, second, third;
        float pitch = -1000;
        int wires = 1;
        bool struck = false;
        void tune(double rate_, int note, float key) {
            pitch = key;
            const double f = std::min(0.45 * rate_, 440 * s88m::exp2((key - 69.) / 12));
            // Approximate scale breaks. The larger the wire, the fewer
            // wound strings on its key. A prompt mode and slower unisons
            // give a changing decay slope as their relative phases drift.
            wires = note < 31 ? 1 : note < 44 ? 2 : 3;
            const double time = 3.8 / (1 + f / 490);
            const double split = std::min(0.00155 * f, 0.85);
            center.tune(rate_, f, time * 0.65, 1);
            low.tune(rate_, f - split, time * 1.35, 0.78f);
            high.tune(rate_, f + 0.81 * split, time * 1.12, 0.72f);
            // Wound bass strings need partials even on single-wire keys.
            const double stiff = 0.00022 + 0.00016 * (f / 440) * (f / 440);
            second.tune(rate_, 2 * f * (1 + 1.5 * stiff), time * 0.76, f * 2.1 < rate_ * 0.45 ? 0.68f : 0);
            third.tune(rate_, 3 * f * (1 + 4 * stiff), time * 0.56, f * 3.3 < rate_ * 0.45 ? 0.46f : 0);
        }
        bool quiet() const {
            return center.quiet() && second.quiet() && third.quiet() && (!struck || (low.quiet() && high.quiet()));
        }
    } courses[88];
    struct Path {
        float line[1536] = {}, low = 0, gain = 0;
        int length = 1, head = 0;
        float read(float lp_) { low += lp_ * (line[head] - low); return low; }
        void put(float x) { line[head] = x; if (++head == length) head = 0; }
    } path[4];
    float lp = 0, stop = 0;
    int remaining = 0, tail = 0;
    double rate = 0;
    // Short, nonperiodic motion after contact. Follow the actual sample
    // energy, so a missing, silent or muted oscillator adds no hiss.
    float impact = 0, fall = 0, energy = 0, follow = 0, fast = 0, slow = 0, dark = 0, roll = 0;
    uint32_t seed = 1;

    float residual(float x) {
        if (impact < 1e-5f) {
            if ((impact) != 0) impact = energy = fast = slow = 0;
            return 0;
        }
        seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5;
        energy += follow * (std::fabs(x) - energy);
        const float noise = (float(seed >> 8) * (1.f / 8388608.f) - 1) * energy * impact;
        fast += dark * (noise - fast);
        slow += roll * (fast - slow);
        impact *= fall;
        return fast - slow;
    }

public:
    // (PIANO, docs/PIANO.md: the open strings that were not struck ring at their second and third partials too, not
    // only their fundamentals. Off, as it was, for every other patch)
    bool partials = false;
    void reset() {
        for (auto& c : courses) c = {};
        for (auto& p : path) {
            std::fill_n(p.line, p.length, 0.f);
            p.low = 0; p.head = 0;
        }
        impact = energy = fast = slow = 0;
        seed = 1;
        remaining = 0;
    }
    void prepare(double sr) {
        rate = sr;
        // Householder reflection has unit gain. The low pass shortens
        // treble decay on each pass through the body.
        constexpr double ms[] = { 2.39, 3.73, 5.17, 7.09 };
        for (int i = 0; i < 4; ++i) {
            Path& p = path[i];
            p.length = std::clamp(int(sr * ms[i] * 0.001 + 0.5), 1, 1536);
            p.gain = float(s88m::exp(-6.907755 * p.length / (sr * 0.33)));
        }
        lp = float(1 - s88m::exp(-24000 / sr));
        stop = float(s88m::exp(-6.907755 / (sr * 0.095)));
        fall = float(s88m::exp(-1 / (sr * 0.115)));
        follow = float(1 - s88m::exp(-1 / (sr * 0.018)));
        dark = float(1 - s88m::exp(-4200 / sr));
        roll = float(1 - s88m::exp(-400 / sr));
        tail = int(sr * 5);
        reset();
    }
    void silence() { if (remaining || (impact) != 0) reset(); }

    void strike(int note, float velocity, float noise) {
        if (note < 21 || note > 108) return;
        courses[note - 21].struck = true;
        impact = std::max(impact, noise * 0.01f * velocity * std::clamp((float(108 - note)) / 48.f, 0.15f, 1.3f));
    }

    template<class Pitch>
    bool process(float* left, float* right, int n, bool input, const bool* open, Pitch pitch, float board, float strings) {
        if (input) remaining = tail;
        if (!remaining) return false;
        int live[88], count = 0;
        for (int k = 0; k < 88; ++k) {
            Course& c = courses[k];
            if (!open[k] && c.quiet()) { if (c.pitch != -1000) c = {}; continue; }
            const float key = float(pitch(k + 21));
            if (key != c.pitch) c.tune(rate, k + 21, key);
            live[count++] = k;
        }
        for (int i = 0; i < n; ++i) {
            const float x = (left[i] + right[i]) * 0.5f;
            const float wash = residual(x);
            float sum = 0, side = 0;
            for (int j = 0; j < count; ++j) {
                const int k = live[j];
                Course& c = courses[k];
                const float in = open[k] ? x + wash : 0, damp = open[k] ? 0 : stop;
                const float mid = c.center.tick(in, damp);
                if (!c.struck) { sum += partials ? mid + c.second.tick(in, damp) + c.third.tick(in, damp) : mid; continue; }
                const float low = c.wires >= 2 ? c.low.tick(in, damp) : 0;
                const float high = c.wires == 3 ? c.high.tick(in, damp) : 0;
                sum += (mid + low + high) * (c.wires == 3 ? 0.56f : c.wires == 2 ? 0.75f : 1.f);
                sum += c.second.tick(in, damp) + c.third.tick(in, damp);
                side += (low - high) * 0.42f;
            }
            const float ring = sum * (strings * 0.005f);
            const float width = side * (strings * 0.005f);
            const float p = path[0].read(lp), q = path[1].read(lp), r = path[2].read(lp), s = path[3].read(lp);
            const float h = (p + q + r + s) * 0.5f;
            const float bridge = (x + ring) * 0.5f + wash * 3.f;
            path[0].put(bridge + (p - h) * path[0].gain);
            path[1].put(bridge + (q - h) * path[1].gain);
            path[2].put(-bridge + (r - h) * path[2].gain);
            path[3].put(bridge + (s - h) * path[3].gain);
            left[i] += ring + width + (p - r) * (board * 0.004f);
            right[i] += ring - width + (q + s) * (board * 0.004f);
        }
        remaining -= input ? 0 : n;
        if (remaining <= 0) reset();
        return true;
    }
};
} // namespace s88
