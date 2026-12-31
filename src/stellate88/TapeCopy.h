// Loss Studio tape transport. Each sample has an address on the closed loop.
// No block-local RNG or delay state, so revisiting the first pass is exact.
#pragma once
#include "CopyWord.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {
struct TapeSettings {
    int stock = 0, speed = 750, bias = 0, wear = 15, drive = 25;
    int hiss = 10, wow = 10, flutter = 10, dropout = 0, seed = 88;
    int playback = 100; // percent of the song clock, independent of copy quality
};

class TapeCopy {
public:
    void prepare(const TapeSettings& t, long len, double sr, unsigned generation) {
        // The deck and oxide damage stay put. Slip and hiss change on each traversal.
        deck = mix(uint32_t(t.seed));
        pass = mix(deck ^ mix(generation + 1u));
        const double duration = double(len) / sr;
        const double speed = std::clamp(t.speed, 188, 3000) / 750.;
        const int stock = std::clamp(t.stock, 0, 2);
        const double stockLoss[] = {1., .72, .49};
        const double stockNoise[] = {1., .69, .45};
        const double headroom[] = {.72, .87, 1.};
        const double wear = t.wear * .01;
        const double bias = t.bias * .01;
        const double drag = stockLoss[stock] * (1 + wear * 2.2 + .45 * bias);
        // A wider effective head gap averages more of the magnetic pattern.
        // Blend adjacent triangular kernels. A triangle has no gain above
        // unity, even when the effective gap spans several recorded samples.
        const double width = std::clamp(1 + .34 * drag * sr / (48000. * speed), 1., 10.);
        radius = int(width);
        const auto triangle = [](int n, int i) { return double(std::max(0, n-i)) / (n*n); };
        for (int i = 0; i <= radius; ++i) {
            const double a = triangle(radius, i);
            weights[i] = a + (width-radius) * (triangle(radius+1, i)-a);
        }
        saturation = (t.drive * .01 * 3. + std::abs(bias) * .25) / headroom[stock];
        saturation *= saturation;
        noise = t.hiss * .000052 * stockNoise[stock] / std::sqrt(speed);
        wowCycles = std::max(1., std::round(duration * (.61 + .13 * speed)));
        flutterCycles = std::max(1., std::round(duration * (7.7 + speed * 3.)));
        wow = t.wow * .000023 * std::min(sr, double(len) / 2.);
        flutter = t.flutter * .0000019 * std::min(sr, double(len) / 2.);
        deckPhase = uniform(deck);
        slip = uniform(pass);
        spots = std::max(1L, std::lround(duration * 7.));
        damage = t.dropout * .01;
    }

    template<class T = int16_t, class Source>
    T sample(const Source& data, long len, long frame, int ch, double colour = 0) const {
        const double phase = double(frame) / double(len);
        // Both channels share one capstan. Integer cycles meet at the splice.
        const double pos = double(frame) +
            wow * (.8 * wave(phase * wowCycles + deckPhase) + .2 * wave(phase * (wowCycles + 1) + slip)) +
            flutter * wave(phase * flutterCycles + slip);
        const auto tap = [&](double p) {
            const long base = long(std::floor(p));
            const double frac = p - double(base);
            long i = base;
            if (i < 0 || i >= len) { i %= len; if (i < 0) i += len; }
            const double a = data[int(2 * i + ch)],
                         b = data[int(2 * (i+1 == len ? 0 : i+1) + ch)];
            return (a + frac * (b-a)) / 32768.;
        };
        double value = tap(pos) * weights[0];
        for (int i=1; i<=radius; ++i) value += weights[i] * (tap(pos-i) + tap(pos+i));
        // Symmetric soft saturation with unity small-signal gain.
        value /= std::sqrt(1 + (saturation + 9 * colour) * value * value);
        if (damage > 0) {
            const double cell = phase * double(spots);
            const auto mark = mix(deck ^ uint32_t(cell));
            if (uniform(mark) < damage) {
                const double distance = (cell - std::floor(cell) - .5) / (.025 + .15 * damage);
                const double depth = std::max(0., 1 - distance * distance);
                value *= 1 - (.7 + .29 * uniform(mix(mark))) * depth * depth;
            }
        }
        const uint32_t address = uint32_t(frame) * 2u + uint32_t(ch);
        value += noise * (uniform(mix(pass ^ address)) - uniform(mix(pass ^ (address + 0x80000000u))));
        return copyWord<T>(value * 32768.);
    }

private:
    static uint32_t mix(uint32_t x) {
        x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu;
        return x ^ (x >> 16);
    }
    static double uniform(uint32_t x) { return double(x) / 4294967296.; }
    static double wave(double p) {
        const double t = 4 * std::abs(p - std::floor(p) - .5) - 1;
        return t * (1.5 - .5 * t * t);
    }
    uint32_t deck = 0, pass = 0;
    long spots = 1;
    int radius = 1;
    double weights[11] {};
    double saturation = 0, noise = 0, damage = 0;
    double wow = 0, flutter = 0, wowCycles = 0, flutterCycles = 0, deckPhase = 0, slip = 0;
};
} // namespace s88
