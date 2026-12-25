// s88surgical. Keep the checks in release builds too.
#ifdef NDEBUG
#undef NDEBUG
#endif
#include "SurgicalEq.h"
#include "Model.h"
#include <algorithm>
#include <ctime>
#include <cstdio>
#include <cstring>
#include <cassert>
#include <cmath>

using namespace s88;

static InsertSlot flat() {
    InsertSlot s;
    s.type = INS_SURGICAL;
    for (int k = 0; k < insertCapacity; ++k) s.p[k] = insertUnset(s.type, k);
    return s;
}

static void bypass(double rate) {
    SurgicalEq eq;
    auto s = flat();
    s.p[70] = float(100 * std::log(200. / 20) / std::log(900.));
    s.p[71] = 0;
    s.p[76] = 30;
    s.p[87] = 100;
    float prev = 0, last = 0;
    for (int i = 0; i < int(rate); ++i) {
        if (i == int(rate / 4)) s.p[87] = 0;
        if (i == int(rate / 2)) s.p[87] = 100;
        if (i == int(rate * .75)) s.p[87] = 0;
        float dry = float(.2 * std::sin(2 * 3.141592653589793 * 200 * i / rate));
        float l = dry, r = -dry;
        eq.process(s, rate, &l, &r, 1, nullptr, -1);
        assert(l == -r);
        if (i > 1) assert(std::abs(l - 2 * last + prev) < .005);
        prev = last;
        last = l;
        if (i < rate * .24 || (i > rate * .52 && i < rate * .74)) {
            assert(l == dry && eq.move(7) == 0);
        }
        if (i > rate * .95) assert(std::abs(l) < .03);
    }
}

static void switchCuts() {
    SurgicalEq eq;
    auto s = flat();
    s.p[0] = float(100 * std::log(200. / 20) / std::log(900.));
    for (float edge : {50.f, 67.f}) {
        s.p[3] = edge;
        float last = 0, prev = 0;
        for (int block = 0; block < 120; ++block) {
            s.p[92] = float(block / 10 % 3 * 50);
            s.p[80] = block % 17 == 4 ? 100 : 0; // reverse before the fade ends
            float l[128], r[128];
            for (int j = 0; j < 128; ++j)
                l[j] = r[j] = float(.1 * std::sin((128 * block + j) * .026));
            eq.process(s, 48000, l, r, 128, nullptr, -1);
            for (float v : l) {
                if (block) assert(std::abs(v - 2 * last + prev) < .005);
                prev = last;
                last = v;
            }
        }
    }
}

static void displayOnly() {
    SurgicalEq a, b;
    auto s = flat();
    s.p[1] = 75;
    for (int i = 0; i < 64; ++i) {
        auto changed = s;
        changed.p[89] = changed.p[90] = 100;
        changed.p[91] = float(i % 4 * 33);
        changed.p[92] = 100; // no slope on a bell
        float l[128] = {.2f}, r[128] = {.1f}, x[128] = {.2f}, y[128] = {.1f};
        a.process(s, 48000, l, r, 128, nullptr, -1);
        b.process(changed, 48000, x, y, 128, nullptr, -1);
        for (int j = 0; j < 128; ++j) assert(l[j] == x[j] && r[j] == y[j]);
    }
}

static void detector() {
    SurgicalEq eq;
    auto s = flat();
    s.p[70] = float(100 * std::log(1000. / 20) / std::log(900.));
    s.p[76] = 25;
    s.p[75] = 50; // -30 dBFS
    for (int i = 0; i < 24000; ++i) {
        float l = 0, r = 0;
        float key = float(.1 * std::sin(2 * 3.141592653589793 * 1000 * i / 48000));
        eq.process(s, 48000, &l, &r, 1, &key, -1);
    }
    assert(std::abs(eq.level(7) + 20) < .01 && eq.level(0) == -120);
    assert(std::abs(eq.move(7) + 9) < .01);
}

static void trim() {
    SurgicalEq eq;
    auto s = flat();
    s.mix = 40;
    float last = .2f;
    for (int i = 0; i < 1600; ++i) {
        if (i == 300) s.p[88] = 100;
        if (i == 800) s.p[88] = 0;
        if (i == 1200) s.p[88] = 50;
        float l = .2f, r = -.1f;
        eq.process(s, 48000, &l, &r, 1, nullptr, -1);
        assert(std::abs(l - last) < .003 && r == -.5f * l);
        if (i == 700 || i == 1100 || i == 1500) {
            double wet = std::pow(10., (s.p[88] - 50) * .36 / 20);
            assert(std::abs(l - .2 * (.6 + .4 * wet)) < 1e-6);
        }
        last = l;
    }
}

// Measure in Hz, including the top octave where bilinear cuts used to warp.
// --curves also supplies the native parallel response to surgical-eq.test.mjs.
static void slopes(double rate, bool curves = false) {
    constexpr double pi = 3.141592653589793;
    for (int edge : {3, 6}) for (int slope = 0; slope < 3; ++slope)
    for (double fc : {1000., 12000., 18000.}) {
        SurgicalEq eq;
        auto s = flat();
        s.p[0] = float(100 * std::log(fc / 20) / std::log(900.));
        s.p[3] = edge == 3 ? 50 : 67;
        s.p[92] = float(slope * 50);
        constexpr int n = 8192;
        float l[n] = {1}, r[n] = {1};
        eq.process(s, rate, l, r, n, nullptr, -1);
        const double step = slope == 2 ? 2 : 4;
        for (double f : {fc, fc / step, std::min(18000., fc * step), 16800.}) {
            double x = 0, y = 0;
            const double w = 2 * pi * f / rate;
            for (int i = 0; i < n; ++i) {
                assert(l[i] == r[i] && std::isfinite(l[i]));
                x += l[i] * std::cos(i * w);
                y += l[i] * std::sin(i * w);
            }
            const double ratio = edge == 3 ? fc / f : f / fc;
            const double loss = 10 * std::log10(1 + std::pow(ratio, 4 << slope));
            const double tolerance = fc == 1000 && f <= 4000 ? (f == fc ? .01 : .03) : .1;
            if (loss < 80) assert(std::abs(20 * std::log10(std::hypot(x, y)) + loss) < tolerance);
            if (curves) std::printf("%.0f %d %.9g %.0f %.9g\n", rate, edge + slope, s.p[0], f,
                                    20 * std::log10(std::hypot(.5 + .5 * x, .5 * y)));
        }
    }
}

static void detectorReset() {
    for (int change = 0; change < 4; ++change) {
        SurgicalEq eq;
        auto s = flat();
        s.p[0] = 50;
        s.p[1] = 67;
        s.p[5] = 100; // below threshold, depth already zero
        s.p[6] = 25;
        s.p[9] = 0;
        float key[32] = {}, l[32] = {}, r[32] = {};
        r[31] = .5f;
        eq.process(s, 48000, l, r, 32, key, -1);
        assert(eq.level(0) > -120 && !eq.move(0));
        if (change == 0) s.p[6] = 50;
        if (change == 1) s.p[4] = 75;
        if (change == 2) s.p[9] = 100;
        if (change == 3) s.p[0] = 90;
        std::fill_n(r, 32, 0.f);
        eq.process(s, 48000, l, r, 32, key, -1);
        assert(eq.level(0) == -120);
        s.p[4] = s.p[9] = 0;
        s.p[6] = 25;
        std::fill_n(r, 32, 0.f);
        eq.process(s, 48000, l, r, 32, key, -1);
        assert(eq.level(0) == -120);
    }
}

static void removal() {
    SurgicalEq a, b;
    auto s = flat();
    s.p[1] = 75;
    for (int i = 0; i < 4; ++i) {
        float l[128] = {.2f}, r[128] = {}, x[128] = {.2f}, y[128] = {};
        a.process(i ? InsertSlot{} : s, 48000, l, r, 128, nullptr, -1);
        b.process(s, 48000, x, y, 128, nullptr, -1);
        for (int j = 0; j < 128; ++j) assert(l[j] == x[j] && r[j] == y[j]);
        s.mix = 0;
    }
}

static void flatDuringFade() {
    SurgicalEq eq;
    auto s = flat();
    s.p[1] = 50.00002f; // the next step to zero reaches flat in one quantum
    s.p[92] = 100;
    float last = .2f;
    for (int block = 0; block < 24; ++block) {
        if (block == 1) s.p[0] = 70;
        if (block == 2) s.p[1] = 50;
        if (block == 3) s.p[3] = 50;
        float l[32], r[32] = {};
        std::fill_n(l, 32, .2f);
        eq.process(s, 48000, l, r, 32, nullptr, -1);
        for (float v : l) { assert(std::abs(v - last) < .005); last = v; }
    }
    assert(std::abs(last) < .001);
}

static void firHistory() {
    SurgicalEq eq;
    auto s = flat();
    s.p[1] = 50 + 12.f / .36f;
    for (int block = 0; block < 120; ++block) {
        s.p[0] = block && block < 90 ? 51 : 56; // cross the correction boundary slowly
        float l[32] = {}, r[32] = {.1f}; // keep processing when the left has settled
        if (block < 3) std::fill_n(l, 32, .5f);
        eq.process(s, 48000, l, r, 32, nullptr, -1);
        if (block >= 90) for (float v : l) assert(std::abs(v) < 1e-10);
    }
}

static void lowRates() {
    for (double rate : {22050., 32000., 36000.})
    for (float shape : {50.f, 67.f, 83.f}) for (int solo : {-1, 0}) {
        SurgicalEq eq;
        auto s = flat();
        s.p[0] = s.p[92] = 100;
        s.p[3] = shape;
        s.p[6] = 25;
        float l[2048] = {.5f}, r[2048] = {};
        eq.process(s, rate, l, r, 2048, nullptr, solo);
        for (float v : l) assert(std::abs(v) < 2);
        assert(eq.level(0) < -100);
    }
}

// Sweep eight steep stereo cuts continuously, with no jumps between paths.
// Keep both channels sounding throughout so no quantum can go to sleep.
static void movingCuts(bool measure) {
    constexpr int size = 128;
    const int blocks = measure ? 2048 : 128;
    float left[size], right[size];
    for (int i = 0; i < size; ++i) {
        left[i] = float(.2 * std::sin(2 * 3.141592653589793 * i / size));
        right[i] = float(.1 * std::cos(2 * 3.141592653589793 * i / size));
    }
    for (float start : {45.f, 88.f}) {
        auto s = flat();
        for (int b = 0; b < 8; ++b) {
            s.p[10 * b + 3] = 67;
            s.p[92 + b] = 100;
        }
        double times[11];
        for (double& time : times) {
            SurgicalEq eq;
            float last = 0, prev = 0;
            const auto begin = std::clock();
            for (int i = 0; i < blocks; ++i) {
                float l[size], r[size];
                std::copy_n(left, size, l);
                std::copy_n(right, size, r);
                for (int b = 0; b < 8; ++b)
                    s.p[10 * b] = start + b + (i % 2 ? 2 : -2);
                eq.process(s, 48000, l, r, size, nullptr, -1);
                if (!measure) for (float v : l) {
                    if (i > 16) assert(std::abs(v - 2 * last + prev) < .005);
                    prev = last;
                    last = v;
                }
            }
            if (!measure) break;
            time = 1e9 * (std::clock() - begin) / (CLOCKS_PER_SEC * double(blocks * size));
        }
        if (measure) {
            std::sort(times, times + 11);
            std::printf("Eight moving 48 dB/oct stereo high cuts (knob %.0f): %.1f ns/frame\n", start, times[5]);
        }
    }
}

int main(int argc, char** argv) {
    if (argc == 2 && !std::strcmp(argv[1], "--bench")) { movingCuts(true); return 0; }
    if (argc == 2 && !std::strcmp(argv[1], "--curves")) {
        for (double rate : {44100., 48000., 96000., 192000.}) slopes(rate, true);
        return 0;
    }
    movingCuts(false);
    detectorReset();
    removal();
    flatDuringFade();
    firHistory();
    lowRates();
    trim();
    detector();
    switchCuts();
    displayOnly();
    for (double rate : {44100., 48000., 96000., 192000.}) {
        bypass(rate);
        slopes(rate);
    }
}
